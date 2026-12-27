#!/usr/bin/env node
/**
 * Pasa la columna `Destacado` del Sheet a las notas ya publicadas.
 *
 *   node scripts/destacados.mjs            # simulación
 *   node scripts/destacados.mjs --aplicar  # escribe `destacado` en el frontmatter
 *
 * Regla: la columna manda. TRUE = la nota es parte de la franja de destacados de la portada
 * (las que sobran respecto a las 5 casillas se ordenan por fecha y se completa con las más
 * recientes); vacío o FALSE = no está destacada, aunque viniera marcada de WordPress.
 * La nota se busca por `codigoSheet`; las que no tienen código se cruzan por slug o por
 * título (≥ 0.40), prefiriendo la fila marcada como Publicado cuando hay duplicados.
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
const verdadero = (v) =>
  ['true', 'verdadero', 'si', 'sí', '1', 'x'].includes(String(v ?? '').trim().toLowerCase());

const cuenta = await leerCuenta();
const filas = await valores(cuenta, ID, `'${HOJA}'!A1:Z600`);
const [cabecera, ...cuerpo] = filas;
const col = Object.fromEntries(cabecera.map((h, i) => [String(h).trim(), i]));

if (col['Destacado'] === undefined) {
  console.error('La hoja no tiene la columna "Destacado". Créala antes de correr esto.');
  process.exit(1);
}

const registros = cuerpo
  .map((r, i) => ({ fila: i + 2, datos: r }))
  .filter((r) => String(r.datos[col['Código']] ?? '').trim() !== '')
  .map(({ fila, datos }) => {
    const titulo = String(datos[col['Título SEO']] ?? '');
    return {
      fila,
      codigo: String(datos[col['Código']]).trim(),
      slug: String(datos[col['Slug']] ?? '').trim(),
      destacado: verdadero(datos[col['Destacado']]),
      publicado: verdadero(datos[col['Publicado']]),
      titulo,
      palabras: palabras(titulo),
    };
  });

const porCodigo = new Map(registros.map((r) => [r.codigo, r]));
const archivos = (await readdir(NOTAS)).filter((f) => f.endsWith('.md'));
let cambios = 0;
let sinFila = 0;

for (const archivo of archivos) {
  const ruta = path.join(NOTAS, archivo);
  const texto = await readFile(ruta, 'utf8');
  const slug = archivo.replace(/\.md$/, '');
  const codigo = texto.match(/^codigoSheet:\s*"?(.*?)"?\s*$/m)?.[1]?.trim() ?? '';

  let fila = codigo ? porCodigo.get(codigo) : undefined;
  if (!fila) {
    const conSlug = registros.filter((r) => r.slug === slug);
    if (conSlug.length) {
      fila = conSlug.find((r) => r.publicado) ?? conSlug[0];
    } else {
      const titulo = texto.match(/^title:\s*"?(.*?)"?$/m)?.[1] ?? slug;
      const k = palabras(titulo);
      const mejor = registros
        .map((r) => ({ r, s: parecido(k, r.palabras) }))
        .sort((a, b) => b.s - a.s)[0];
      if (mejor && mejor.s >= 0.4) fila = mejor.r;
    }
  }
  if (!fila) {
    sinFila += 1;
    console.log(`  · sin fila   ${slug.slice(0, 54)}`);
    continue;
  }

  const actual = /^destacado:\s*(true|false)\s*$/m.exec(texto)?.[1] === 'true';
  if (actual === fila.destacado) continue;

  cambios += 1;
  console.log(
    `${fila.destacado ? '★ destacar' : '  quitar  '}  ${slug.slice(0, 52)}  ← fila ${fila.fila} (${fila.codigo})`
  );
  if (APLICAR) {
    const nuevo = texto.replace(/^destacado:\s*(true|false)\s*$/m, `destacado: ${fila.destacado}`);
    await writeFile(ruta, nuevo, 'utf8');
  }
}

console.log(
  `\n${archivos.length} notas · ${cambios} cambio(s) · ${sinFila} sin fila en el Sheet · modo ${APLICAR ? 'APLICAR' : 'simulación'}`
);
if (!APLICAR && cambios) console.log('Simulación. Correr con --aplicar para escribir el frontmatter.');
