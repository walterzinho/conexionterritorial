#!/usr/bin/env node
/**
 * Sincroniza la programación desde el panel de Poporo (repo GitHub)
 * hacia src/data/programacion.json.
 *
 * Las imágenes del panel se traen al portal: se guardan en public/programacion/img/
 * y el JSON queda apuntando a rutas locales (/programacion/img/...), no a
 * raw.githubusercontent.com. La única excepción es «general-musica.jpg», que no
 * existe en el repo de Poporo: se usa la imagen local /programacion/musica.jpg.
 *
 * Uso: node scripts/sync-programacion.mjs
 */
import { mkdir, writeFile, access } from 'node:fs/promises';
import { join } from 'node:path';

const SRC =
  process.env.PROGRAMACION_URL ??
  'https://raw.githubusercontent.com/walterzinho/ReproductorPoporo/main/programacion.json';

const IMG_BASE = 'https://raw.githubusercontent.com/walterzinho/ReproductorPoporo/main/imagenes/';
const LOCAL_BASE = '/programacion/img/';
const REEMPLAZOS = { 'general-musica.jpg': '/programacion/musica.jpg' };

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const OUT = join(ROOT, 'src', 'data', 'programacion.json');
const IMG_DIR = join(ROOT, 'public', 'programacion', 'img');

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

// 1) Reescribir las URL de imágenes del repo a rutas locales y anotar las que falten.
const bajar = new Map();
const re = /https:\/\/raw\.githubusercontent\.com\/walterzinho\/ReproductorPoporo\/main\/imagenes\/([^"\s]+)/g;
const texto = JSON.stringify(data, null, 2);
const reescrito = texto.replace(re, (_, archivo) => {
  if (REEMPLAZOS[archivo]) return REEMPLAZOS[archivo];
  bajar.set(archivo, IMG_BASE + archivo);
  return LOCAL_BASE + archivo;
});
if (bajar.size) await mkdir(IMG_DIR, { recursive: true });

// 2) Descargar las imágenes locales que todavía no estén (las ya descargadas se respetan).
let bajadas = 0;
for (const [archivo, url] of bajar) {
  const destino = join(IMG_DIR, archivo);
  try {
    await access(destino);
    continue;
  } catch {
    /* no existe: se baja */
  }
  const r = await fetch(url, { headers: { 'User-Agent': 'VocesCampesinas-Astro-Sync/1.0' } });
  if (!r.ok) {
    console.error(`  aviso: imagen ${archivo} -> HTTP ${r.status} (queda como ${LOCAL_BASE}${archivo}, sin archivo)`);
    continue;
  }
  await writeFile(destino, Buffer.from(await r.arrayBuffer()));
  bajadas += 1;
}

await writeFile(OUT, reescrito + '\n', 'utf8');
console.log(
  `OK · ${data.programas.length} programas · actualizado ${data.actualizado ?? 'sin fecha'} → src/data/programacion.json` +
    (bajadas ? ` · ${bajadas} imagen(es) nueva(s) en public/programacion/img/` : '')
);
