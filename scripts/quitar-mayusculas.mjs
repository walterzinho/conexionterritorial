#!/usr/bin/env node
/**
 * Quita text-transform: uppercase de todo el CSS del sitio (regla del proyecto:
 * mayúsculas solo en la primera letra de títulos, botones, categorías y nombres).
 * Re-ejecutable: node scripts/quitar-mayusculas.mjs
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const DIRS = [join(ROOT, 'src')];
const EXT = new Set(['.astro', '.css', '.html']);

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (EXT.has(extname(e.name))) yield p;
  }
}

let tocados = 0;
for (const dir of DIRS) {
  for await (const archivo of walk(dir)) {
    const texto = await readFile(archivo, 'utf8');
    if (!/text-transform:\s*uppercase/i.test(texto)) continue;
    const nuevo = texto
      .replace(/^\s*text-transform:\s*uppercase;\s*$/gim, '')
      .replace(/text-transform:\s*uppercase;\s*/gi, '');
    if (nuevo !== texto) {
      await writeFile(archivo, nuevo, 'utf8');
      tocados++;
      console.log('  ·', archivo.replace(ROOT, ''));
    }
  }
}
console.log(`\n${tocados} archivos sin mayúsculas forzadas`);
