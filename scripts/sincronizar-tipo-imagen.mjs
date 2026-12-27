#!/usr/bin/env node
/**
 * Pasa la columna `Tipo de imagen` del Sheet a las notas ya publicadas.
 *
 *   node scripts/sincronizar-tipo-imagen.mjs            # simulación
 *   node scripts/sincronizar-tipo-imagen.mjs --aplicar  # escribe tipoImagen en el frontmatter
 *
 * Valores en la hoja: Referencia · Oficial · Propia (vacío = Referencia).
 * La nota se busca por `codigoSheet`; las que no tienen código se cruzan por slug o título.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { leerCuenta, valores } from './lib/sheets.mjs';

const ID = '1pWKYSQ8GOKqUb7v0fRKzT3sPRu9R03qns9663H_vi_4';
const HOJA = 'Portal Noticias';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const NOTAS = path.join(RAIZ, 'src/content/noticias');
const APLICAR = process.argv.includes('--aplicar');

const normal = (s) =>
  String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const palabras = (s) => new Set(normal(s).match(/[a-z]{4,}/g) ?? []);
const parecido = (a, b) => {
  const inter = [...a].filter((w) => b.has(w)).length;
  const union = a.size + b.size - inter;
  return union ? inter / union : 0;
};

const cuenta = await leerCuenta();
const filas = await valores(cuenta, ID, `'${HOJA}'!A1:Z600`);
const [cabecera, ...cuerpo] = filas;
const col = Object.fromEntries(cabecera.map((h, i) => [String(h).trim(), i]));

if (col['Tipo de imagen'] === undefined) {
  console.error('La hoja no tiene la columna "Tipo de imagen". Créala antes de correr esto.');
  process.exit(1);
}

const porCodigo = new Map();
const sinCodigo = [];
for (const r of cuerpo) {
  if (!String(r[col['Código']] ?? '').trim()) continue;
  const tipo = normal(r[col['Tipo de imagen']]);
  const valor = ['oficial', 'propia', 'referencia', 'promocion'].includes(tipo) ? tipo : null;
  const registro = {
    codigo: String(r[col['Código']]).trim(),
    slug: String(r[col['Slug']] ?? '').trim(),
    titulo: String(r[col['Título SEO']] ?? ''),
    tipo: valor,
    palabras: palabras(String(r[col['Título SEO']] ?? '')),
  };
  porCodigo.set(registro.codigo, registro);
  sinCodigo.push(registro);
}

const archivos = (await readdir(NOTAS)).filter((f) => f.endsWith('.md'));
let cambios = 0;

for (const archivo of archivos) {
  const ruta = path.join(NOTAS, archivo);
  let texto = await readFile(ruta, 'utf8');
  const slug = archivo.replace(/\.md$/, '');
  const codigo = texto.match(/^codigoSheet:\s*"?(.*?)"?$/m)?.[1] ?? '';

  let fila = codigo ? porCodigo.get(codigo) : undefined;
  if (!fila) {
    const titulo = texto.match(/^title:\s*"?(.*?)"?$/m)?.[1] ?? slug;
    const k = palabras(titulo);
    fila =
      sinCodigo.find((r) => r.slug === slug) ??
      sinCodigo.map((r) => ({ ...r, s: parecido(k, r.palabras) })).sort((a, b) => b.s - a.s)[0];
    if (fila && fila.s !== undefined && fila.s < 0.4) fila = undefined;
  }
  if (!fila) {
    console.log(`  · sin fila   ${slug.slice(0, 54)}`);
    continue;
  }
  // Celda vacía en la hoja = no se toca la nota (rige el valor por defecto, referencia).
  if (!fila.tipo) continue;

  const actual = texto.match(/^tipoImagen:\s*"?(.*?)"?$/m)?.[1] ?? '';
  if (actual === fila.tipo) continue;

  console.log(`  ${fila.tipo.padEnd(10)} ${slug.slice(0, 52)}  ← ${fila.codigo}`);
  cambios += 1;
  if (!APLICAR) continue;

  if (actual) texto = texto.replace(/^tipoImagen:.*$/m, `tipoImagen: "${fila.tipo}"`);
  else texto = texto.replace(/^heroAlt:.*$/m, (m) => `${m}\ntipoImagen: "${fila.tipo}"`);
  await writeFile(ruta, texto, 'utf8');
}

console.log(`\n${archivos.length} notas · ${cambios} con tipo de imagen a cambiar`);
if (!APLICAR && cambios) console.log('Simulación. Correr con --aplicar para escribir el frontmatter.');
