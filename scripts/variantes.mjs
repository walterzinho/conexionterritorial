#!/usr/bin/env node
/**
 * Genera las copias livianas (900 y 480 px) de las portadas que ya están en public/,
 * para que las plantillas puedan usar srcset. También deja los originales si...
 *   node scripts/variantes.mjs
 * Es idempotente: si la variante existe y es más nueva que el original, la salta.
 */
import { readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const CARPETAS = ['public/noticias', 'public/momentos', 'public/personajes'];

async function* webps(dir) {
  const entradas = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const e of entradas) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* webps(p);
    else if (e.isFile() && e.name.endsWith('.webp') && !/-(480|900)\.webp$/.test(e.name)) yield p;
  }
}

let hechas = 0;
let saltadas = 0;
for (const c of CARPETAS) {
  for await (const archivo of webps(path.join(RAIZ, c))) {
    const meta = await sharp(archivo).metadata();
    const base = archivo.replace(/\.webp$/, '');
    for (const w of [900, 480]) {
      if ((meta.width ?? 0) <= w) continue;
      const destino = `${base}-${w}.webp`;
      if (existsSync(destino)) {
        const [a, b] = await Promise.all([stat(archivo), stat(destino)]);
        if (b.mtimeMs >= a.mtimeMs) {
          saltadas += 1;
          continue;
        }
      }
      await sharp(archivo).resize({ width: w, withoutEnlargement: true }).webp({ quality: 82 }).toFile(destino);
      hechas += 1;
    }
  }
}
console.log(`variantes nuevas: ${hechas} · ya existían: ${saltadas}`);
