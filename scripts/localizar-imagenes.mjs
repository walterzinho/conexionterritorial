#!/usr/bin/env node
/**
 * Cambia la portada de las notas ya publicadas por una foto propia.
 *
 *   node scripts/localizar-imagenes.mjs            # simulación: qué notas tienen foto
 *   node scripts/localizar-imagenes.mjs --aplicar  # copia la foto y actualiza la nota
 *
 * Busca en imagenes-entrada/ un archivo que se llame como el slug de la nota
 * (`boyaca-punta-morada-...jpg`) o con el nombre de la imagen que hoy trae del WordPress.
 * La foto se optimiza a WebP de 1400 px en public/noticias/<slug>/ y la nota deja de
 * depender de wp-content/uploads.
 */
import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { optimizarImagen, kb } from './lib/imagenes.mjs';

const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const NOTAS = path.join(RAIZ, 'src/content/noticias');
const ENTRADA = path.join(RAIZ, 'imagenes-entrada');
const APLICAR = process.argv.includes('--aplicar');

const EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.JPG', '.JPEG', '.PNG'];
const disponibles = (await readdir(ENTRADA)).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f));
const porNombre = new Map(disponibles.map((f) => [f.toLowerCase(), f]));

const archivos = (await readdir(NOTAS)).filter((f) => f.endsWith('.md'));
let conFoto = 0;
let yaLocal = 0;

for (const archivo of archivos) {
  const ruta = path.join(NOTAS, archivo);
  const slug = archivo.replace(/\.md$/, '');
  let texto = await readFile(ruta, 'utf8');

  const hero = texto.match(/^heroImage:\s*"?(.*?)"?$/m)?.[1] ?? '';
  const titulo = texto.match(/^title:\s*"?(.*?)"?$/m)?.[1] ?? slug;

  if (hero.startsWith('/noticias/')) {
    yaLocal += 1;
    continue;
  }

  // Candidatos: <slug>.<ext> y el nombre del archivo que hoy viene del WordPress
  const candidatos = EXTS.map((e) => `${slug}${e}`);
  if (hero) {
    const base = path.basename(hero.split('?')[0]);
    candidatos.push(base, base.replace(/-\d+x\d+(?=\.)/, ''));
  }

  const encontrado = candidatos.map((c) => porNombre.get(c.toLowerCase())).find(Boolean);
  if (!encontrado) {
    console.log(`  · sin foto  ${titulo.slice(0, 58)}`);
    continue;
  }

  const origen = path.join(ENTRADA, encontrado);
  const destinoRel = `/noticias/${slug}/${slug}.webp`;
  const destino = path.join(RAIZ, 'public', 'noticias', slug, `${slug}.webp`);
  const info = await stat(origen);

  conFoto += 1;
  console.log(
    `  ✓ ${encontrado.padEnd(46)} ${kb(info.size).padStart(8)} → ${slug}.webp  (${titulo.slice(0, 40)}…)`
  );

  if (!APLICAR) continue;

  await mkdir(path.dirname(destino), { recursive: true });
  const r = await optimizarImagen(origen, destino);
  console.log(`      ${r.original} → ${r.ancho}×${r.alto}  ${kb(r.pesoOriginal)} → ${kb(r.peso)}`);

  texto = texto
    .replace(/^heroImage:.*$/m, `heroImage: "${destinoRel}"`)
    .replace(/^descargaImage:.*\n?/m, '');
  await writeFile(ruta, texto, 'utf8');
}

console.log(
  `\n${archivos.length} notas · ${conFoto} con foto nueva en la carpeta · ${yaLocal} ya usan imagen local · ${archivos.length - conFoto - yaLocal} siguen con la del WordPress`
);
if (!APLICAR && conFoto) console.log('Simulación. Correr con --aplicar para copiar las fotos y actualizar las notas.');
