#!/usr/bin/env node
/**
 * Sincroniza la programación desde el panel de Poporo (repo GitHub)
 * hacia src/data/programacion.json.
 *
 * Uso: node scripts/sync-programacion.mjs
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const SRC =
  process.env.PROGRAMACION_URL ??
  'https://raw.githubusercontent.com/walterzinho/ReproductorPoporo/main/programacion.json';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const OUT = join(ROOT, 'src', 'data', 'programacion.json');

const res = await fetch(SRC, { headers: { 'User-Agent': 'VocesCampesinas-Astro-Sync/1.0' } });
if (!res.ok) {
  console.error(`ERROR: ${SRC} -> HTTP ${res.status}`);
  process.exit(1);
}
const data = await res.json();

if (!Array.isArray(data.programas)) {
  console.error('ERROR: el JSON no trae la lista de programas');
  process.exit(1);
}

await writeFile(OUT, JSON.stringify(data, null, 2) + '\n', 'utf8');
console.log(
  `OK · ${data.programas.length} programas · actualizado ${data.actualizado ?? 'sin fecha'} → src/data/programacion.json`
);
