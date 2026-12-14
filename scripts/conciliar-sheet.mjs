#!/usr/bin/env node
/**
 * Las notas que están en el portal pero no tienen fila en el Sheet.
 *
 *   node scripts/conciliar-sheet.mjs            # simulación: lista las notas huérfanas
 *   node scripts/conciliar-sheet.mjs --escribir # las agrega como filas al final del Sheet
 *
 * Se agregan ya con Aprobado, Publicado y URL Portal llenos, para que el publicador
 * no las vuelva a escribir (solo se llenan los metadatos que faltaban en la hoja).
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { leerCuenta, valores, anexar, columna } from './lib/sheets.mjs';

const ID = '1pWKYSQ8GOKqUb7v0fRKzT3sPRu9R03qns9663H_vi_4';
const HOJA = 'Portal Noticias';
const SITE_URL = 'https://portal.vocescampesinas.co';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const ESCRIBIR = process.argv.includes('--escribir');

const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const palabras = (s) => new Set(sinAcentos(s).toLowerCase().match(/[a-z]{4,}/g) ?? []);
const parecido = (a, b) => {
  const inter = [...a].filter((w) => b.has(w)).length;
  const union = a.size + b.size - inter;
  return union ? inter / union : 0;
};
const limpiarHtml = (s) =>
  String(s ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h\d|li|div)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&aacute;/g, 'á').replace(/&eacute;/g, 'é').replace(/&iacute;/g, 'í')
    .replace(/&oacute;/g, 'ó').replace(/&uacute;/g, 'ú').replace(/&ntilde;/g, 'ñ')
    .replace(/&quot;/g, '"').replace(/&#8217;/g, '’').replace(/&#8220;|&#8221;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const cuenta = await leerCuenta();
const filas = await valores(cuenta, ID, `'${HOJA}'!A1:V600`);
const [cabecera, ...cuerpo] = filas;
const col = Object.fromEntries(cabecera.map((h, i) => [String(h).trim(), i]));
const filasSheet = cuerpo.filter((r) => String(r[col['Código']] ?? '').trim() !== '');
const existentes = filasSheet.map((r) => ({
  slug: String(r[col['Slug']] ?? ''),
  palabras: palabras(String(r[col['Título SEO']] ?? '')),
}));

const dir = path.join(RAIZ, 'src/content/noticias');
const archivos = (await readdir(dir)).filter((f) => f.endsWith('.md'));
const huerfanas = [];

let ultimoItem = 0;
let ultimoCodigo = 0;
for (const r of filasSheet) {
  ultimoItem = Math.max(ultimoItem, Number(r[col['Item']]) || 0);
  const m = String(r[col['Código']] ?? '').match(/VOCES-(\d+)/);
  if (m) ultimoCodigo = Math.max(ultimoCodigo, Number(m[1]));
}

for (const archivo of archivos) {
  const slug = archivo.replace(/\.md$/, '');
  const texto = await readFile(path.join(dir, archivo), 'utf8');
  const fm = texto.match(/^---\n([\s\S]*?)\n---\n?/);
  const meta = fm?.[1] ?? '';
  const cuerpoMd = texto.slice(fm ? fm[0].length : 0);
  const titulo = meta.match(/^title:\s*"(.*)"$/m)?.[1] ?? slug;
  const k = palabras(titulo);

  const yaEsta = existentes.some((e) => e.slug === slug || parecido(k, e.palabras) >= 0.5);
  if (yaEsta) continue;

  const pub = meta.match(/^pubDate:\s*"?(.*?)"?$/m)?.[1] ?? '';
  const tags = [...meta.matchAll(/name:\s*"([^"]+)"/g)].map((m) => m[1]);
  huerfanas.push({
    archivo,
    slug,
    titulo,
    fecha: pub.slice(0, 10),
    fechaIso: pub,
    categoria: meta.match(/^categoriaLabel:\s*"?(.*?)"?$/m)?.[1] ?? '',
    extracto: (meta.match(/^description:\s*"(.*)"$/m)?.[1] ?? '').slice(0, 300),
    etiquetas: tags.join(', '),
    alt: meta.match(/^heroAlt:\s*"?(.*?)"?$/m)?.[1] ?? titulo,
    contenido: limpiarHtml(cuerpoMd),
    urlPortal: `${SITE_URL}/${pub.slice(0, 4)}/${pub.slice(5, 7)}/${pub.slice(8, 10)}/${slug}/`,
  });
}

console.log(`${archivos.length} notas en el sitio · ${filasSheet.length} filas en el Sheet · ${huerfanas.length} notas sin fila\n`);
for (const h of huerfanas) console.log(`  • ${h.titulo.slice(0, 62)}  [${h.slug.slice(0, 40)}]`);

if (!huerfanas.length) {
  console.log('\nTodo el contenido del sitio ya está en el Sheet.');
  process.exit(0);
}

if (!ESCRIBIR) {
  console.log('\nSimulación. Con --escribir se agregan al final de la hoja como filas publicadas.');
  process.exit(0);
}

const nuevas = huerfanas.map((h, i) => {
  const fila = new Array(cabecera.length).fill('');
  const set = (nombre, valor) => {
    if (col[nombre] !== undefined) fila[col[nombre]] = valor;
  };
  const n = String(ultimoCodigo + i + 1).padStart(3, '0');
  set('Item', ultimoItem + i + 1);
  set('Código', `VOCES-${n}-PN-${h.slug.split('-').slice(0, 3).map((p) => p[0].toUpperCase() + p.slice(1)).join('_')}`);
  set('Fecha', h.fecha);
  set('Título SEO', h.titulo);
  set('Slug', h.slug);
  set('Extracto o Resumen', h.extracto);
  set('Contenido Artículo', h.contenido);
  set('Categoría', h.categoria);
  set('Etiquetas', h.etiquetas);
  set('Texto Alternativo Imagen Destacada', h.alt);
  set('Imagen archivo', `${h.slug}.jpg`);
  set('Generado', true);
  set('Aprobado Para Publicar', true);
  set('Publicado', true);
  set('URL Portal', h.urlPortal);
  return fila;
});

const r = await anexar(cuenta, ID, `'${HOJA}'!A:${columna(cabecera.length)}`, nuevas);
console.log(`\n${huerfanas.length} filas agregadas al Sheet.`);
console.log('Rango actualizado:', r.updates?.updatedRange ?? '(sin detalle)');
