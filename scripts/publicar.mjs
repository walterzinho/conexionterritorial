#!/usr/bin/env node
/**
 * Publica en el portal las notas del Sheet que estén marcadas como aprobadas.
 *
 *   node scripts/publicar.mjs                 # simulación: muestra qué haría
 *   node scripts/publicar.mjs --aplicar       # escribe las notas y marca Publicado
 *   node scripts/publicar.mjs --fila 12       # prueba una fila concreta (sin importar el flag)
 *   node scripts/publicar.mjs --salida .borrador   # escribe en otra carpeta
 *
 * Reglas:
 *  - Solo entra lo que tenga `Aprobado Para Publicar = TRUE` y no esté ya `Publicado`.
 *  - Imagen obligatoria: si la fila no trae «Imagen archivo» o el archivo no está en
 *    `imagenes-entrada/`, la nota NO se publica: queda pendiente con aviso hasta que tenga foto
 *    (solo `--forzar` la publica sin foto, para casos excepcionales).
 *  - Categoría: la primera de la columna, traducida con src/data/categorias-sheet.json.
 *    Si no hay traducción, la fila se salta y se avisa (no se inventan secciones).
 *  - Es idempotente: el archivo se llama igual que el slug, así que repetirlo no duplica.
 */
import { readFile, writeFile, mkdir, copyFile, stat, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { leerCuenta, valores, escribir, columna } from './lib/sheets.mjs';
import { optimizarImagen } from './lib/imagenes.mjs';
import { llevaMarcaDeAgua } from './lib/marca-agua.mjs';

const ID = '1pWKYSQ8GOKqUb7v0fRKzT3sPRu9R03qns9663H_vi_4';
const HOJA = 'Portal Noticias';
const SITE_URL = 'https://www.vocescampesinas.co';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

const args = process.argv.slice(2);
const opcion = (nombre) => {
  const con = args.find((a) => a.startsWith(`--${nombre}=`));
  if (con) return con.slice(nombre.length + 3);
  const i = args.indexOf(`--${nombre}`);
  if (i < 0) return null;
  const siguiente = args[i + 1];
  return siguiente && !siguiente.startsWith('--') ? siguiente : true;
};

const APLICAR = args.includes('--aplicar');
const FORZAR = args.includes('--forzar');
const FILA = opcion('fila') ? Number(opcion('fila')) : null;
const LIMITE = opcion('limite') ? Number(opcion('limite')) : 20;
const SALIDA_ESPECIAL = opcion('salida');
const SALIDA = path.resolve(RAIZ, String(SALIDA_ESPECIAL ?? 'src/content/noticias'));
// En simulación solo se escribe si se pidió una carpeta de salida explícita (para revisar el .md).
const ESCRIBIR_MD = APLICAR || Boolean(SALIDA_ESPECIAL);

const avisos = [];
const publicadas = [];

const sinAcentos = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slugify = (s) =>
  sinAcentos(String(s ?? ''))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

/** Serial de Excel o texto → 'YYYY-MM-DD' */
function normalizarFecha(valor) {
  if (typeof valor === 'number' && valor > 20000 && valor < 60000) {
    const ms = Date.UTC(1899, 11, 30) + valor * 86400000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  const txt = String(valor ?? '').trim();
  let m = txt.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = txt.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return new Date().toISOString().slice(0, 10);
}

const verdadero = (v) => ['true', 'verdadero', 'si', 'sí', '1', 'x'].includes(String(v ?? '').trim().toLowerCase());

/**
 * Contenido de la celda → markdown del cuerpo.
 * - Los párrafos de prosa con saltos de línea simples se unen con espacio (como se escriben en la celda).
 * - Las líneas de lista (`- `, `* `, `• `, `1. `) se conservan una por línea: si se unieran con espacio,
 *   las cuatro variedades de papa de la nota de Suba salían como un solo párrafo con guiones.
 * - Las líneas de título (`## …`) quedan como bloque propio.
 */
function cuerpoDesdeSheet(valor) {
  const lineas = String(valor ?? '').replace(/\r\n/g, '\n').split('\n');
  const esItem = (l) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(l);
  const esTitulo = (l) => /^\s*#{1,6}\s+/.test(l);
  const bloques = [];
  let tipo = null; // 'prosa' | 'lista'
  let buffer = '';
  const vaciar = () => {
    const t = buffer.trim();
    if (t) bloques.push(t);
    buffer = '';
    tipo = null;
  };
  for (const cruda of lineas) {
    const l = cruda.replace(/\s+$/, '');
    if (!l.trim()) {
      vaciar();
      continue;
    }
    if (esTitulo(l)) {
      vaciar();
      bloques.push(l.trim());
      continue;
    }
    if (esItem(l)) {
      if (tipo !== 'lista') vaciar();
      tipo = 'lista';
      buffer += (buffer ? '\n' : '') + l.trim();
      continue;
    }
    if (tipo === 'lista') vaciar();
    tipo = 'prosa';
    buffer = buffer ? `${buffer} ${l.trim()}` : l.trim();
  }
  vaciar();
  return bloques.join('\n\n');
}
const comillas = (s) => `"${String(s ?? '').replace(/"/g, '\\"')}"`;

const cuenta = await leerCuenta();
const mapaCategorias = JSON.parse(await readFile(path.join(RAIZ, 'src/data/categorias-sheet.json'), 'utf8'));
const taxonomias = JSON.parse(await readFile(path.join(RAIZ, 'src/data/taxonomias.json'), 'utf8'));
const etiquetaDe = {
  // Etiquetas fijas de las secciones: una sección puede estar vacía hoy (personajes)
  // y aun así tiene que poder recibir notas.
  soycampesino: '#SoyCampesino',
  produccion: 'Producción',
  ganaderia: 'Ganadería',
  'medio-ambiente': 'Medio ambiente',
  personajes: 'Personajes',
  musicografias: 'Musicografías',
  eventos: 'Eventos',
  programacion: 'Programación',
  tecnologia: 'Tecnología',
  especiales: 'Especiales',
  opinion: 'Opinión',
  editorial: 'Editorial',
  ...Object.fromEntries(taxonomias.categorias.map((c) => [c.slug, c.label])),
};

// Guardia contra republicar: lo que ya está en el sitio (o ya tiene URL en el Sheet)
// no se vuelve a escribir, aunque alguien marque la fila por error.
const palabras = (s) =>
  new Set(
    sinAcentos(String(s ?? '').toLowerCase())
      .match(/[a-z]{4,}/g) ?? []
  );
const parecido = (a, b) => {
  const inter = [...a].filter((w) => b.has(w)).length;
  const union = a.size + b.size - inter;
  return union ? inter / union : 0;
};
const yaEnElSitio = [];
for (const archivo of await readdir(path.join(RAIZ, 'src/content/noticias'))) {
  if (!archivo.endsWith('.md')) continue;
  const texto = await readFile(path.join(RAIZ, 'src/content/noticias', archivo), 'utf8');
  const titulo = texto.match(/^title:\s*"?(.*?)"?$/m)?.[1] ?? '';
  yaEnElSitio.push({ slug: archivo.replace(/\.md$/, ''), palabras: palabras(titulo) });
}

const filas = await valores(cuenta, ID, `'${HOJA}'!A1:Z600`); // hasta Z: la X es «Destacado»
const [cabecera, ...cuerpo] = filas;
const col = Object.fromEntries(cabecera.map((h, i) => [String(h).trim(), i]));
const falta = ['Código', 'Título SEO', 'Slug', 'Contenido Artículo', 'Categoría', 'Aprobado Para Publicar'].filter(
  (c) => col[c] === undefined
);
if (falta.length) {
  console.error(`Faltan columnas en el Sheet: ${falta.join(', ')}`);
  process.exit(1);
}

const registros = cuerpo
  .map((f, i) => ({ fila: i + 2, datos: f }))
  .filter((r) => String(r.datos[col['Código']] ?? '').trim() !== '');

const objetivo = FILA
  ? registros.filter((r) => r.fila === FILA)
  : registros.filter(
      (r) =>
        verdadero(r.datos[col['Aprobado Para Publicar']]) &&
        !verdadero(r.datos[col['Publicado']]) &&
        String(r.datos[col['Slug']] ?? '').trim() !== ''
    );

console.log(
  `${registros.length} filas con código · ${objetivo.length} por publicar · modo ${APLICAR ? 'APLICAR' : 'simulación'}`
);

if (!objetivo.length) {
  console.log('No hay notas aprobadas pendientes. Nada que hacer.');
  process.exit(0);
}

const pendientes = [];

for (const { fila, datos } of objetivo.slice(0, LIMITE)) {
  const titulo = String(datos[col['Título SEO']] ?? '').trim();
  const slug = slugify(datos[col['Slug']] ?? titulo);
  const fecha = normalizarFecha(datos[col['Fecha']]);
  const categoriaTexto = String(datos[col['Categoría']] ?? '');
  const primera = categoriaTexto.split(',').map((s) => s.trim()).filter(Boolean)[0] ?? '';

  const categoria = mapaCategorias[primera.toLowerCase()];
  if (!categoria || !etiquetaDe[categoria]) {
    avisos.push(`fila ${fila} (${titulo.slice(0, 40)}…): categoría «${primera || 'vacía'}» sin traducir — no se publica`);
    continue;
  }

  // Ya publicada antes (el Sheet guarda la URL) → no se repite.
  const urlPrevia = String(datos[col['URL Portal']] ?? '').trim();
  if (urlPrevia && !FORZAR) {
    avisos.push(`fila ${fila} (${titulo.slice(0, 40)}…): ya tiene URL de publicación — se omite`);
    continue;
  }

  // Guardia de duplicado por título contra lo que ya está en el sitio.
  const mias = palabras(titulo);
  const gemela = yaEnElSitio
    .map((x) => ({ ...x, score: parecido(mias, x.palabras) }))
    .sort((a, b) => b.score - a.score)[0];
  if (gemela && gemela.score >= 0.62 && !FORZAR) {
    avisos.push(
      `fila ${fila} «${titulo.slice(0, 45)}…»: se parece ${Math.round(gemela.score * 100)}% a la nota ya publicada ${gemela.slug} — se omite (--forzar para insistir)`
    );
    continue;
  }

  // Mismo slug que una nota ya escrita: sobrescribirla borraría contenido publicado.
  const destinoMd = path.join(SALIDA, `${slug}.md`);
  if (existsSync(destinoMd) && !FORZAR) {
    avisos.push(`fila ${fila} «${titulo.slice(0, 45)}…»: ya existe ${slug}.md en el sitio — se omite (--forzar para reemplazar)`);
    continue;
  }

  const cuerpoMd = cuerpoDesdeSheet(datos[col['Contenido Artículo']]);

  if (cuerpoMd.length < 200) {
    avisos.push(`fila ${fila} (${titulo.slice(0, 40)}…): el contenido tiene ${cuerpoMd.length} caracteres — no se publica`);
    continue;
  }

  const etiquetas = String(datos[col['Etiquetas']] ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => ({ slug: slugify(t), name: t }));

  // Imagen: el nombre lo pone el equipo; se busca en la carpeta de entrada.
  // Si la celda trae ruta («imagenes-entrada\foto.jpg», con carpetas o entre comillas), se usa solo el nombre.
  const archivoImagen = (() => {
    const crudo = String(datos[col['Imagen archivo']] ?? '')
      .trim()
      .replace(/\\/g, '/')
      .replace(/^["']+|["']+$/g, '');
    return crudo ? path.posix.basename(crudo) : '';
  })();
  // Procedencia de la foto: la decide el equipo en la hoja; si falta, es de referencia.
  const tipoTexto = String(datos[col['Tipo de imagen']] ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  const tipoImagen = ['referencia', 'oficial', 'propia', 'promocion'].includes(tipoTexto) ? tipoTexto : 'referencia';
  // Marca de agua: columna «Marca de agua» (Sí / No / Auto o vacío). En Auto lleva marca salvo
  // que la imagen sea Oficial o Promoción (afiches y piezas que ya traen la identidad de la emisora).
  const marca = llevaMarcaDeAgua(col['Marca de agua'] !== undefined ? datos[col['Marca de agua']] : '', tipoImagen);

  let heroImage;
  // Imagen obligatoria: sin foto (celda vacía o archivo ausente) la nota no se publica y
  // queda pendiente; se avisa para que el equipo la complete. Solo --forzar la deja pasar.
  if (!archivoImagen) {
    if (!FORZAR) {
      avisos.push(
        `fila ${fila} «${titulo.slice(0, 45)}…»: aprobada para publicar pero SIN IMAGEN (columna «Imagen archivo» vacía) — queda pendiente hasta que tenga foto`
      );
      continue;
    }
    avisos.push(`fila ${fila}: se publica SIN IMAGEN porque se pidió --forzar`);
  } else {
    const origen = path.join(RAIZ, 'imagenes-entrada', archivoImagen);
    if (!existsSync(origen)) {
      if (!FORZAR) {
        avisos.push(
          `fila ${fila} «${titulo.slice(0, 45)}…»: la imagen «${archivoImagen}» no está en imagenes-entrada/ — queda pendiente hasta que exista el archivo`
        );
        continue;
      }
      avisos.push(`fila ${fila}: se publica SIN IMAGEN porque se pidió --forzar (no se encontró imagenes-entrada/${archivoImagen})`);
    } else {
      const destinoRel = path.posix.join('noticias', slug, `${slug}.webp`);
      const destino = path.join(RAIZ, 'public', destinoRel);
      await mkdir(path.dirname(destino), { recursive: true });
      if (APLICAR) {
        const r = await optimizarImagen(origen, destino, { marca });
        console.log(
          `  imagen: ${archivoImagen} ${r.original} → ${r.ancho}×${r.alto} (${Math.round(r.peso / 1024)} KB)${marca ? '' : ' · sin marca de agua'}`
        );
      }
      heroImage = `/${destinoRel}`;
    }
  }

  const [anio, mes, dia] = fecha.split('-');
  const urlPortal = `${SITE_URL}/${anio}/${mes}/${dia}/${slug}/`;
  // Firma: «Autor y cargo» (columna nueva al final). Vacía = Conexión Territorial.
  const autor = String(datos[col['Autor y cargo']] ?? '').trim() || 'Conexión Territorial';
  const destacado = col['Destacado'] !== undefined && verdadero(datos[col['Destacado']]);
  const extracto = String(datos[col['Extracto o Resumen']] ?? '').trim().slice(0, 300);

  const frontmatter = [
    '---',
    `title: ${comillas(titulo)}`,
    `description: ${comillas(extracto)}`,
    `pubDate: "${fecha}T08:00:00-05:00"`,
    `publicadoEn: "${new Date().toISOString()}"`,
    ...(heroImage ? [`heroImage: ${comillas(heroImage)}`] : []),
    `heroAlt: ${comillas(String(datos[col['Texto Alternativo Imagen Destacada']] ?? titulo))}`,
    `tipoImagen: ${comillas(tipoImagen)}`,
    `categoria: ${comillas(categoria)}`,
    `categoriaLabel: ${comillas(etiquetaDe[categoria])}`,
    etiquetas.length ? `tags: [${etiquetas.map((t) => `{ slug: ${comillas(t.slug)}, name: ${comillas(t.name)} }`).join(', ')}]` : 'tags: []',
    `destacado: ${destacado}`,
    `autor: ${comillas(autor)}`,
    `codigoSheet: ${comillas(String(datos[col['Código']] ?? ''))}`,
    '---',
    '',
  ].join('\n');

  const destinoFinal = path.join(SALIDA, `${slug}.md`);
  if (ESCRIBIR_MD) {
    await mkdir(SALIDA, { recursive: true });
    await writeFile(destinoFinal, `${frontmatter}${cuerpoMd}\n`, 'utf8');
  }

  publicadas.push({ fila, slug, titulo, categoria, urlPortal, heroImage, destino: destinoFinal });
  pendientes.push({ fila, urlPortal });

  if (!APLICAR) {
    console.log(`\n— fila ${fila}: ${titulo}`);
    console.log(`  ${urlPortal}`);
    console.log(`  ${categoria} (${etiquetaDe[categoria]}) · ${fecha} · ${etiquetas.length} etiquetas · imagen: ${heroImage ?? 'sin foto'}`);
  }
}

if (APLICAR && pendientes.length) {
  const cambios = [];
  for (const p of pendientes) {
    cambios.push({ rango: `'${HOJA}'!${columna(col['Publicado'] + 1)}${p.fila}`, valor: true });
    if (col['URL Portal'] !== undefined) {
      cambios.push({ rango: `'${HOJA}'!${columna(col['URL Portal'] + 1)}${p.fila}`, valor: p.urlPortal });
    }
  }
  await escribir(cuenta, ID, cambios);
  console.log(`\nSheet actualizado: ${pendientes.length} fila(s) marcadas como publicadas.`);
}

if (APLICAR && publicadas.length) {
  // Mantiene secciones y etiquetas al día: una sección nueva (Opinión, Editorial) aparece en
  // los chips y en su página en cuanto tiene su primera nota.
  execFileSync(process.execPath, ['scripts/normalizar-categorias.mjs', '--aplicar'], { cwd: RAIZ, stdio: 'ignore' });
  console.log('Secciones y etiquetas actualizadas (taxonomias.json).');
}

console.log(`\n${publicadas.length} nota(s) ${APLICAR ? 'publicadas' : 'listas para publicar'}.`);
if (avisos.length) {
  console.log('\nAvisos:');
  for (const a of avisos) console.log(`  · ${a}`);
}
if (APLICAR && publicadas.length) {
  console.log('\nSiguiente paso: npm run build && desplegar.');
}
