#!/usr/bin/env node
/**
 * Cambia la portada de las notas ya publicadas por una foto propia.
 *
 *   node scripts/localizar-imagenes.mjs            # simulación: qué notas tienen foto
 *   node scripts/localizar-imagenes.mjs --aplicar  # copia la foto y actualiza la nota
 *
 * Dónde busca la foto, en este orden:
 *  1. La fila del Sheet que corresponde a la nota (mimo slug, o título muy parecido):
 *     toma la columna `Imagen archivo`.
 *  2. La carpeta imagenes-entrada/ con el nombre del slug de la nota, o el nombre de la
 *     imagen que hoy trae del WordPress.
 *
 * La foto se optimiza a WebP de 1400 px en public/noticias/<slug>/ y la nota deja de
 * depender de wp-content/uploads.
 */
import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { leerCuenta, valores } from './lib/sheets.mjs';
import { optimizarImagen, kb } from './lib/imagenes.mjs';
import { llevaMarcaDeAgua } from './lib/marca-agua.mjs';

const ID = '1pWKYSQ8GOKqUb7v0fRKzT3sPRu9R03qns9663H_vi_4';
const HOJA = 'Portal Noticias';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const NOTAS = path.join(RAIZ, 'src/content/noticias');
const ENTRADA = path.join(RAIZ, 'imagenes-entrada');
const APLICAR = process.argv.includes('--aplicar');
/** Regenera también las notas que ya tienen imagen local (útil tras cambiar la optimización). */
const TODAS = process.argv.includes('--todas');
/** Aplica solo a una nota (por slug): `--slug el-nino-colombia-calor-aguaceros-campo`. */
const iSlug = process.argv.indexOf('--slug');
const SOLO = iSlug >= 0 ? String(process.argv[iSlug + 1] ?? '').trim() : '';

const EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.JPG', '.JPEG', '.PNG'];
const disponibles = (await readdir(ENTRADA)).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f));
/** Clave tolerante: "Tejo Juego.jpg" y "Tejo-Juego.jpg" son la misma foto. */
const claveFoto = (nombre) =>
  String(nombre ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
const porNombre = new Map(disponibles.map((f) => [claveFoto(f), f]));
const buscarFoto = (nombre) => (nombre ? porNombre.get(claveFoto(nombre)) : undefined);

const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const palabras = (s) => new Set(sinAcentos(s).toLowerCase().match(/[a-z]{4,}/g) ?? []);
const parecido = (a, b) => {
  const inter = [...a].filter((w) => b.has(w)).length;
  const union = a.size + b.size - inter;
  return union ? inter / union : 0;
};

// Filas del Sheet que traen imagen asignada
const cuenta = await leerCuenta();
const filas = await valores(cuenta, ID, `'${HOJA}'!A1:AB600`);
const [cabecera, ...cuerpo] = filas;
const col = Object.fromEntries(cabecera.map((h, i) => [String(h).trim(), i]));
const filasConImagen = cuerpo
  .filter((r) => String(r[col['Código']] ?? '').trim() !== '' && String(r[col['Imagen archivo']] ?? '').trim() !== '')
  .map((r, i) => ({
    fila: cuerpo.indexOf(r) + 2,
    titulo: String(r[col['Título SEO']] ?? ''),
    slug: String(r[col['Slug']] ?? ''),
    // Si la celda trae ruta («imagenes-entrada\foto.jpg») o comillas, se usa solo el nombre del archivo.
    archivo: (() => {
      const crudo = String(r[col['Imagen archivo']] ?? '')
        .trim()
        .replace(/\\/g, '/')
        .replace(/^["']+|["']+$/g, '');
      return crudo ? path.posix.basename(crudo) : '';
    })(),
    palabras: palabras(String(r[col['Título SEO']] ?? '')),
    // Selector de marca de agua («Marca de agua»: Auto / Sí / No) y procedencia de la foto.
    marca: String(r[col['Marca de agua']] ?? ''),
    tipo: String(r[col['Tipo de imagen']] ?? ''),
  }));

const archivos = (await readdir(NOTAS)).filter((f) => f.endsWith('.md'));
let conFoto = 0;
let yaLocal = 0;

for (const archivo of archivos) {
  const ruta = path.join(NOTAS, archivo);
  const slug = archivo.replace(/\.md$/, '');
  if (SOLO && slug !== SOLO) continue;
  // Se trabaja con saltos LF y se devuelve el CRLF original: así las expresiones regulares de
  // abajo no dejan líneas en blanco dentro del frontmatter en los archivos de Windows.
  const textoCrudo = await readFile(ruta, 'utf8');
  let texto = textoCrudo.replace(/\r\n/g, '\n');

  const hero = texto.match(/^heroImage:\s*"?(.*?)"?$/m)?.[1] ?? '';
  const titulo = texto.match(/^title:\s*"?(.*?)"?$/m)?.[1] ?? slug;

  if (hero.startsWith('/noticias/') && !TODAS) {
    yaLocal += 1;
    continue;
  }

  // 1) La fila del Sheet que corresponde a esta nota
  const k = palabras(titulo);
  const filaNota =
    filasConImagen.find((r) => r.slug === slug) ??
    filasConImagen
      .map((r) => ({ ...r, score: parecido(k, r.palabras) }))
      .filter((r) => r.score >= 0.4)
      .sort((a, b) => b.score - a.score)[0];

  let encontrado = filaNota ? buscarFoto(filaNota.archivo) : undefined;
  let origenDe = filaNota ? `Sheet fila ${filaNota.fila}` : '';

  // 1b) La última foto usada queda anotada en la nota (heroFuente): así se puede
  //     volver a optimizar la misma nota cuando cambie el criterio de imagen.
  const fuenteGuardada = texto.match(/^heroFuente:\s*"?(.*?)"?$/m)?.[1] ?? '';
  if (!encontrado && fuenteGuardada) {
    const guardado = buscarFoto(fuenteGuardada);
    if (guardado) {
      encontrado = guardado;
      origenDe = 'heroFuente';
    }
  }

  // 2) Nombre directo en la carpeta
  if (!encontrado) {
    const candidatos = EXTS.map((e) => `${slug}${e}`);
    if (hero) {
      const base = path.basename(hero.split('?')[0]);
      candidatos.push(base, base.replace(/-\d+x\d+(?=\.)/, ''));
    }
    const directo = candidatos.map((c) => buscarFoto(c)).find(Boolean);
    if (directo) {
      encontrado = directo;
      origenDe = 'nombre del archivo';
    }
  }

  if (!encontrado) {
    const pista = filaNota ? ` (el Sheet pide ${filaNota.archivo}, que no está en la carpeta)` : '';
    console.log(`  · sin foto  ${titulo.slice(0, 56)}${pista}`);
    continue;
  }

  const origen = path.join(ENTRADA, encontrado);
  const destinoRel = `/noticias/${slug}/${slug}.webp`;
  const destino = path.join(RAIZ, 'public', 'noticias', slug, `${slug}.webp`);
  const info = await stat(origen);

  conFoto += 1;
  console.log(
    `  ✓ ${encontrado.padEnd(32)} ${kb(info.size).padStart(8)} → ${slug}.webp   [${origenDe}]`
  );

  if (!APLICAR) continue;

  await mkdir(path.dirname(destino), { recursive: true });
  // Marca de agua: la decide la columna «Marca de agua» de la fila (Auto: sí, salvo Oficial o
  // Promoción). Si la nota no se encontró en la hoja, se usa su `tipoImagen` del frontmatter.
  const tipoNota = filaNota?.tipo || (texto.match(/^tipoImagen:\s*"?([^"\n]*)"?$/m)?.[1] ?? '');
  const marca = llevaMarcaDeAgua(filaNota?.marca ?? '', tipoNota);
  const r = await optimizarImagen(origen, destino, { marca });
  console.log(
    `      ${r.original} → ${r.ancho}×${r.alto}  ${kb(r.pesoOriginal)} → ${kb(r.peso)}${r.lienzo ? '  (lienzo 16:9 con fondo desenfocado)' : ''}${marca ? '' : '  · sin marca de agua'}`
  );

  texto = texto.replace(/^heroFuente:.*\n?/m, '').replace(/^descargaImage:.*\n?/m, '');
  if (/^heroImage:.*$/m.test(texto)) {
    texto = texto.replace(/^heroImage:.*$/m, `heroImage: "${destinoRel}"\nheroFuente: "${encontrado}"`);
  } else {
    // La nota no tenía portada (p. ej. se publicó sin foto): se agrega antes de heroAlt o tras pubDate.
    const linea = `heroImage: "${destinoRel}"\nheroFuente: "${encontrado}"`;
    texto = /^heroAlt:/m.test(texto)
      ? texto.replace(/^heroAlt:/m, `${linea}\nheroAlt:`)
      : texto.replace(/^(pubDate:.*)$/m, `$1\n${linea}`);
  }
  await writeFile(ruta, texto.replace(/\n/g, '\r\n'), 'utf8');
}

console.log(
  `\n${archivos.length} notas · ${conFoto} con foto nueva · ${yaLocal} ya usan imagen local · ${archivos.length - conFoto - yaLocal} siguen con la del WordPress`
);
if (!APLICAR && conFoto) console.log('Simulación. Correr con --aplicar para copiar las fotos y actualizar las notas.');
