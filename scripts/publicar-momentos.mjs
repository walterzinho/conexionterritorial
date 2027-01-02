#!/usr/bin/env node
/**
 * Publica los «Momentos» del Sheet (pestaña Momentos) en el portal.
 *
 *   node scripts/publicar-momentos.mjs                 # simulación
 *   node scripts/publicar-momentos.mjs --aplicar       # crea los .md, optimiza la foto y marca Publicado
 *   node scripts/publicar-momentos.mjs --fila 3        # prueba una fila concreta
 *
 * Cada momento es UNA foto propia (visita al estudio, actividad, evento donde estuvo la emisora).
 * Columnas: Item · Código · Fecha · Título · Slug · Lugar · Descripción · Crédito de la foto ·
 *           Etiquetas · Imagen archivo · Texto alternativo · Aprobado Para Publicar · Publicado · URL Portal
 */
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { leerCuenta, valores, escribir, columna } from './lib/sheets.mjs';
import { optimizarImagen, kb } from './lib/imagenes.mjs';
import { llevaMarcaDeAgua } from './lib/marca-agua.mjs';

const ID = '1pWKYSQ8GOKqUb7v0fRKzT3sPRu9R03qns9663H_vi_4';
const HOJA = 'Momentos';
const SITE_URL = 'https://www.vocescampesinas.co';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SALIDA = path.join(RAIZ, 'src/content/momentos');
const ENTRADA = path.join(RAIZ, 'imagenes-entrada');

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

const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slugify = (s) =>
  sinAcentos(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
const verdadero = (v) => ['true', 'verdadero', 'si', 'sí', '1', 'x'].includes(String(v ?? '').trim().toLowerCase());
const comillas = (s) => `"${String(s ?? '').replace(/"/g, '\\"')}"`;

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

/** Nombre de foto tolerante: sin acentos, mayúsculas, espacios ni guiones bajos. */
const claveFoto = (s) => sinAcentos(s).toLowerCase().replace(/[^a-z0-9]/g, '');

const cuenta = await leerCuenta();

const hojas = (await readdir(ENTRADA).catch(() => []));
const fotos = new Map(hojas.map((h) => [claveFoto(h), h]));

const avisos = [];
const publicados = [];
const pendientes = [];

let filas;
try {
  filas = await valores(cuenta, ID, `'${HOJA}'!A1:AB500`);
} catch (e) {
  console.error(`No se pudo leer la pestaña ${HOJA}: ${e.message}`);
  process.exit(1);
}
const [cabecera, ...cuerpo] = filas;
const col = Object.fromEntries(cabecera.map((h, i) => [String(h).trim(), i]));
const falta = ['Código', 'Fecha', 'Título', 'Imagen archivo', 'Aprobado Para Publicar'].filter((c) => col[c] === undefined);
if (falta.length) {
  console.error(`Faltan columnas en la pestaña ${HOJA}: ${falta.join(', ')}`);
  process.exit(1);
}

const registros = cuerpo
  .map((f, i) => ({ fila: i + 2, datos: f }))
  .filter((r) => String(r.datos[col['Código']] ?? '').trim() !== '');

const objetivo = FILA
  ? registros.filter((r) => r.fila === FILA)
  : registros.filter(
      (r) => verdadero(r.datos[col['Aprobado Para Publicar']]) && !verdadero(r.datos[col['Publicado']])
    );

console.log(`${registros.length} momentos en la hoja · ${objetivo.length} por publicar · modo ${APLICAR ? 'APLICAR' : 'simulación'}`);

if (!objetivo.length) {
  console.log('No hay momentos aprobados pendientes. Nada que hacer.');
  process.exit(0);
}

for (const { fila, datos } of objetivo) {
  const titulo = String(datos[col['Título']] ?? '').trim();
  const slug = slugify(String(datos[col['Slug']] ?? '').trim() || titulo);
  if (!titulo || !slug) {
    avisos.push(`fila ${fila}: sin título — se omite`);
    continue;
  }

  const urlPrevia = String(datos[col['URL Portal']] ?? '').trim();
  if (urlPrevia && !FORZAR) {
    avisos.push(`fila ${fila} (${titulo.slice(0, 40)}…): ya tiene URL de publicación — se omite`);
    continue;
  }

  const destinoMd = path.join(SALIDA, `${slug}.md`);
  if (existsSync(destinoMd) && !FORZAR) {
    avisos.push(`fila ${fila} «${titulo.slice(0, 45)}…»: ya existe momentos/${slug}.md — se omite (--forzar para reemplazar)`);
    continue;
  }

  const archivoImagen = String(datos[col['Imagen archivo']] ?? '').trim();
  let heroImage;
  if (!archivoImagen) {
    avisos.push(`fila ${fila} (${titulo.slice(0, 40)}…): sin «Imagen archivo» — un momento sin foto no se publica`);
    continue;
  }
  const origen = path.join(ENTRADA, archivoImagen);
  let archivoReal = existsSync(origen) ? archivoImagen : fotos.get(claveFoto(archivoImagen));
  if (!archivoReal) {
    avisos.push(`fila ${fila}: no se encontró imagenes-entrada/${archivoImagen} — se omite`);
    continue;
  }

  const destinoRel = path.posix.join('momentos', slug, `${slug}.webp`);
  const destino = path.join(RAIZ, 'public', destinoRel);
  if (APLICAR) {
    await mkdir(path.dirname(destino), { recursive: true });
    const r = await optimizarImagen(path.join(ENTRADA, archivoReal), destino, {
      marca: llevaMarcaDeAgua(col['Marca de agua'] !== undefined ? datos[col['Marca de agua']] : '', ''),
    });
    console.log(`  foto: ${archivoReal} ${r.original} → ${r.ancho}×${r.alto} (${kb(r.peso)})${r.lienzo ? ' [lienzo 16:9]' : ''}`);
  }
  heroImage = `/${destinoRel}`;

  const fecha = normalizarFecha(datos[col['Fecha']]);
  const lugar = String(datos[col['Lugar']] ?? '').trim();
  const descripcion = String(datos[col['Descripción']] ?? '').trim();
  const credito = String(datos[col['Crédito de la foto']] ?? '').trim();
  const alt = String(datos[col['Texto alternativo']] ?? '').trim() || titulo;
  const etiquetas = String(datos[col['Etiquetas']] ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const frontmatter = [
    '---',
    `title: ${comillas(titulo)}`,
    `description: ${comillas(descripcion)}`,
    `pubDate: "${fecha}T09:00:00-05:00"`,
    `lugar: ${comillas(lugar)}`,
    ...(credito ? [`credito: ${comillas(credito)}`] : []),
    `heroImage: ${comillas(heroImage)}`,
    `heroFuente: ${comillas(archivoReal)}`,
    `heroAlt: ${comillas(alt)}`,
    `etiquetas: [${etiquetas.map(comillas).join(', ')}]`,
    `codigoSheet: ${comillas(String(datos[col['Código']] ?? ''))}`,
    '---',
    '',
  ].join('\n');

  if (APLICAR) {
    await mkdir(SALIDA, { recursive: true });
    await writeFile(destinoMd, frontmatter, 'utf8');
  }

  const urlPortal = `${SITE_URL}/momentos/${slug}/`;
  publicados.push({ fila, slug, titulo, urlPortal, lugar, fecha, heroImage });
  pendientes.push({ fila, urlPortal });

  if (!APLICAR) {
    console.log(`\n— fila ${fila}: ${titulo}`);
    console.log(`  ${urlPortal}`);
    console.log(`  ${fecha}${lugar ? ` · ${lugar}` : ''} · foto: ${archivoReal} → ${heroImage}${credito ? ` · crédito: ${credito}` : ''}`);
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
  console.log(`\nHoja actualizada: ${pendientes.length} momento(s) marcados como publicados.`);
}

console.log(`\n${publicados.length} momento(s) ${APLICAR ? 'publicados' : 'listos para publicar'}.`);
if (avisos.length) {
  console.log('\nAvisos:');
  for (const a of avisos) console.log(`  · ${a}`);
}
if (APLICAR && publicados.length) console.log('\nSiguiente paso: npm run build y revisar /momentos.');
