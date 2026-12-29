#!/usr/bin/env node
/**
 * Deja una miniatura de episodio lista para subirla a AzuraCast (Spotify / YouTube).
 *
 *   npm run miniatura -- "C:\ruta\miniatura-flow.png"
 *   npm run miniatura -- "C:\ruta\a.png" "C:\ruta\b.jpg"
 *   npm run miniatura -- "C:\ruta\carpeta"          # todas las imágenes de la carpeta
 *
 * Deja junto al archivo original (o en la carpeta indicada) un JPG llamado
 * `<nombre>-miniatura.jpg` de 1500×1500 px, sRGB, sin transparencia y ≤ 500 KB
 * (baja la calidad de 90 en 90 hasta caber; 4:4:4 para que la letra quede nítida).
 * Si la imagen no es cuadrada, recorta al centro y lo avisa.
 */
import sharp from 'sharp';
import path from 'node:path';
import { readdir, stat, writeFile } from 'node:fs/promises';

const LADO = 1500;
const LIMITE = 500 * 1024; // ~512 KB que pide el estándar de pódcast
const EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.bmp', '.tif', '.tiff'];
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));

if (!args.length) {
  console.log('Uso: npm run miniatura -- "<ruta de la imagen>" ["<otra>" ...]  (o una carpeta)');
  process.exit(1);
}

/** Expandir carpetas a archivos de imagen; saltar las que ya terminan en -miniatura.jpg */
const entradas = [];
for (const a of args) {
  const abs = path.resolve(a);
  const info = await stat(abs).catch(() => null);
  if (!info) {
    console.error(`No existe: ${a}`);
    continue;
  }
  if (info.isDirectory()) {
    const fs = await readdir(abs);
    for (const f of fs) {
      if (EXTS.includes(path.extname(f).toLowerCase()) && !/-miniatura\.jpg$/i.test(f)) entradas.push(path.join(abs, f));
    }
  } else {
    entradas.push(abs);
  }
}

if (!entradas.length) {
  console.error('No encontré imágenes en la ruta.');
  process.exit(1);
}

let errores = 0;
for (const abs of entradas) {
  const nombre = path.basename(abs, path.extname(abs));
  const salida = path.join(path.dirname(abs), `${nombre}-miniatura.jpg`);
  try {
    const meta = await sharp(abs).metadata();
    const ancho = meta.width ?? 0;
    const alto = meta.height ?? 0;
    if (!ancho || !alto) throw new Error('no pude leer las dimensiones');
    if (Math.abs(ancho / alto - 1) > 0.01) {
      console.log(`· ${path.basename(abs)}: no es cuadrada (${ancho}×${alto}); recorto al centro.`);
    }
    if (Math.min(ancho, alto) < 1000) {
      console.log(`  aviso: la original es chica (${ancho}×${alto}); al ampliarla a ${LADO} puede verse blanda.`);
    }
    let calidad = 90;
    let buf;
    for (;;) {
      buf = await sharp(abs)
        .rotate()
        .flatten({ background: '#ffffff' })
        .resize(LADO, LADO, { fit: 'cover', position: 'centre', kernel: 'lanczos3' })
        .toColorspace('srgb')
        .jpeg({ quality: calidad, mozjpeg: true, chromaSubsampling: '4:4:4' })
        .toBuffer();
      if (buf.length <= LIMITE || calidad <= 55) break;
      calidad -= 5;
    }
    await writeFile(salida, buf);
    console.log(
      `· ${path.basename(salida)}: ${LADO}×${LADO}, JPG calidad ${calidad}, ${Math.round(buf.length / 1024)} KB` +
        (buf.length <= LIMITE ? ' ✓' : '  ⚠ sigue sobre 500 KB')
    );
  } catch (e) {
    errores++;
    console.error(`ERROR con ${path.basename(abs)}: ${e.message}`);
  }
}

if (errores) process.exit(1);
