#!/usr/bin/env node
/**
 * Depura las secciones del portal a una lista corta y deja una sola categoría por nota.
 *
 *   node scripts/normalizar-categorias.mjs          # simulación
 *   node scripts/normalizar-categorias.mjs --aplicar
 *
 * Qué hace:
 *  1. Reasigna las notas que están en secciones retiradas (deporte, musica).
 *  2. Reescribe `categoria` y `categoriaLabel` en cada .md.
 *  3. Regenera src/data/taxonomias.json con las secciones en orden y sus conteos.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const DIR = path.join(RAIZ, 'src/content/noticias');
const APLICAR = process.argv.includes('--aplicar');

/** El orden aquí es el orden de las secciones en el portal. */
const SECCIONES = [
  ['soycampesino', '#SoyCampesino'],
  ['produccion', 'Producción'],
  ['ganaderia', 'Ganadería'],
  ['medio-ambiente', 'Medio ambiente'],
  ['personajes', 'Personajes'],
  ['musicografias', 'Musicografías'],
  ['eventos', 'Eventos'],
  ['programacion', 'Programación'],
  ['tecnologia', 'Tecnología'],
  ['especiales', 'Especiales'],
  ['opinion', 'Opinión'],
  ['editorial', 'Editorial'],
];

/** Secciones que desaparecen y a dónde se va su contenido. */
const RETIRADAS = {
  deporte: 'soycampesino',
  musica: 'musicografias',
};

/** Excepciones por slug de archivo (una nota que no sigue la regla general). */
const EXCEPCIONES = {
  // Resultado de un campeonato, no una tradición: va a eventos
  'india-bicampeon-mundial-tejo-bogota-colombia': 'eventos',
};

const etiquetaDe = Object.fromEntries(SECCIONES);
const validas = new Set(SECCIONES.map(([s]) => s));

const archivos = (await readdir(DIR)).filter((f) => f.endsWith('.md'));
const cambios = [];
const conteo = Object.fromEntries(SECCIONES.map(([s]) => [s, 0]));
const etiquetas = new Map();

for (const archivo of archivos) {
  const ruta = path.join(DIR, archivo);
  let texto = await readFile(ruta, 'utf8');
  const slug = archivo.replace(/\.md$/, '');
  const cat = texto.match(/^categoria:\s*"?(.*?)"?$/m)?.[1] ?? '';
  const titulo = texto.match(/^title:\s*"?(.*?)"?$/m)?.[1] ?? slug;

  let destino = cat;
  if (EXCEPCIONES[slug]) destino = EXCEPCIONES[slug];
  else if (RETIRADAS[cat]) destino = RETIRADAS[cat];

  if (!validas.has(destino)) {
    console.log(`  ! ${slug}: categoría «${cat}» fuera de la lista — se deja como está`);
    destino = cat;
  }

  conteo[destino] = (conteo[destino] ?? 0) + 1;

  // etiquetas para el bloque de temas (vienen en línea o en bloque YAML)
  const lineas = texto.split('\n');
  const iTags = lineas.findIndex((l) => /^tags:/.test(l));
  let bloqueTags = '';
  if (iTags >= 0) {
    bloqueTags = lineas[iTags];
    for (let j = iTags + 1; j < lineas.length && !/^[a-zA-Z]+:/.test(lineas[j]); j++) bloqueTags += ` ${lineas[j]}`;
  }
  for (const m of bloqueTags.matchAll(/name:\s*(?:"([^"]+)"|'([^']+)'|([^,}\n]+))/g)) {
    const nombre = (m[1] ?? m[2] ?? m[3] ?? '').trim();
    if (!nombre) continue;
    const s = nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!s) continue;
    const previo = etiquetas.get(s) ?? { slug: s, label: nombre, count: 0 };
    previo.count += 1;
    etiquetas.set(s, previo);
  }

  if (destino !== cat) {
    cambios.push({ slug, de: cat, a: destino, titulo });
    texto = texto
      .replace(/^categoria:.*$/m, `categoria: "${destino}"`)
      .replace(/^categoriaLabel:.*$/m, `categoriaLabel: "${etiquetaDe[destino]}"`);
    if (APLICAR) await writeFile(ruta, texto, 'utf8');
  }
}

const taxonomias = {
  generado: new Date().toISOString(),
  origen: 'contenido local (scripts/normalizar-categorias.mjs)',
  categorias: SECCIONES.filter(([s]) => conteo[s] > 0).map(([slug, label]) => ({
    slug,
    label,
    count: conteo[slug],
  })),
  etiquetas: [...etiquetas.values()].sort((a, b) => b.count - a.count),
};

if (APLICAR) {
  await writeFile(path.join(RAIZ, 'src/data/taxonomias.json'), JSON.stringify(taxonomias, null, 2) + '\n', 'utf8');
}

console.log(`\n${archivos.length} notas · ${cambios.length} reasignadas`);
for (const c of cambios) console.log(`  ${c.de} → ${c.a}  · ${c.titulo.slice(0, 60)}`);
console.log('\nSecciones resultantes:');
for (const c of taxonomias.categorias) console.log(`  ${c.count.toString().padStart(2)}  ${c.label}  (${c.slug})`);
console.log(`\n${taxonomias.etiquetas.length} etiquetas`);
if (!APLICAR) console.log('\nSimulación. Correr con --aplicar para escribir.');
