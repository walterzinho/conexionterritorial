/**
 * Utilidades de imagen.
 *
 * Todo sale como WebP de 1400 px de ancho como máximo. Si la foto no es horizontal
 * (vertical o cuadrada), no se recorta: se arma un lienzo 16:9 con la foto completa
 * centrada y a los lados un fondo desenfocado de la misma foto.
 *
 * Todas las fotos que pasan por aquí llevan la marca de agua del portal (opción C):
 *  - el logo en la esquina inferior derecha (con sombra suave para que se lea sobre
 *    fondos claros y oscuros), y
 *  - el mismo logo grande y tenue (fantasma) en el centro, para desanimar la copia.
 * El original en imagenes-entrada/ no se toca; las variantes 900/480 salen del WebP
 * ya marcado, así que también quedan marcadas.
 */
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RELACION_MINIMA = 1.25; // por debajo de esto no es horizontal: se arma lienzo 16:9
const RELACION_SALIDA = 16 / 9;

const AQUI = path.dirname(fileURLToPath(import.meta.url));
/** Logo de la marca de agua (copia estable; el original vive en imagenes-entrada/Logo Principal.png). */
const MARCA_ARCHIVO = path.join(AQUI, '..', 'assets', 'marca-agua.png');

/** Medidas de la marca (proporciones sobre el ancho/alto de la foto ya optimizada). */
const MARCA = {
  esquinaAncho: 0.2, // 20 % del ancho de la foto (en 1400 px = 280 px de ancho, ~84 px de alto)
  esquinaOpacidad: 0.88,
  esquinaMargenDerecha: 22,
  esquinaMargenInferior: 18,
  centroAncho: 0.62, // fantasma central: 62 % del ancho
  centroOpacidad: 0.11,
};

let marcaBuf;
async function leerMarca() {
  if (!marcaBuf) marcaBuf = await readFile(MARCA_ARCHIVO);
  return marcaBuf;
}

/** Logo escalado a `ancho` px (conserva proporción) con la transparencia multiplicada por `opacidad`. */
async function prepararLogo(ancho, opacidad) {
  const buf = await leerMarca();
  const { data, info } = await sharp(buf).ensureAlpha().resize({ width: Math.max(1, Math.round(ancho)) }).raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = Math.round(data[i] * opacidad);
  const png = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
  return { png, w: info.width, h: info.height };
}

/** Sombra suave del logo (silueta negra desenfocada) para que se lea sobre cualquier fondo. */
async function sombraDe(logo) {
  const { data, info } = await sharp(logo.png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 0;
    data[i + 1] = 0;
    data[i + 2] = 0;
    data[i + 3] = Math.round(data[i + 3] * 0.5);
  }
  const png = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).blur(9).png().toBuffer();
  return { png, w: info.width, h: info.height };
}

/** Capas de la marca para una foto de W×H: fantasma central + logo de esquina con su sombra. */
async function capasMarca(W, H) {
  const capas = [];

  const centro = await prepararLogo(W * MARCA.centroAncho, MARCA.centroOpacidad);
  capas.push({ input: centro.png, left: Math.round((W - centro.w) / 2), top: Math.round((H - centro.h) / 2) });

  const esq = await prepararLogo(W * MARCA.esquinaAncho, MARCA.esquinaOpacidad);
  const som = await sombraDe(esq);
  const x = W - esq.w - MARCA.esquinaMargenDerecha;
  const y = H - esq.h - MARCA.esquinaMargenInferior;
  capas.push({ input: som.png, left: x + 3, top: y + 5 });
  capas.push({ input: esq.png, left: x, top: y });

  return capas;
}

/** Copias más livianas para srcset: 900 y 480 px de ancho, a partir del WebP ya optimizado (y marcado). */
async function escribirVariantes(destino, anchoFinal, calidad) {
  const base = destino.replace(/\.webp$/i, '');
  for (const w of [900, 480]) {
    if (anchoFinal <= w) continue;
    await sharp(destino)
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: calidad })
      .toFile(`${base}-${w}.webp`);
  }
}

/**
 * Retrato de los Personajes: se recorta a 4:5 (la forma en que la ficha y la lista muestran la
 * foto: `aspect-ratio: 4/5` + `object-fit: cover`) ANTES de estampar la marca; así el logo de
 * esquina y el fantasma quedan dentro del recorte visible (si se marcara un 16:9 o un 4:3 y
 * luego el CSS recortara a 4:5, la esquina se perdería).
 */
export async function optimizarRetrato(origen, destino, { ancho = 800, calidad = 82, marca = true } = {}) {
  const meta = await sharp(origen, { failOn: 'none' }).rotate().metadata();
  const W = ancho;
  const H = Math.round((ancho * 5) / 4);
  const base = await sharp(origen, { failOn: 'none' })
    .rotate()
    .resize(W, H, { fit: 'cover', position: 'centre' })
    .toBuffer({ resolveWithObject: true });
  const conAgua = marca ? sharp(base.data).composite(await capasMarca(base.info.width, base.info.height)) : sharp(base.data);
  const salida = await conAgua.webp({ quality: calidad }).toFile(destino);
  await escribirVariantes(destino, salida.width, calidad);
  return {
    ancho: salida.width,
    alto: salida.height,
    peso: salida.size,
    original: `${meta.width}×${meta.height}`,
    pesoOriginal: meta.size ?? null,
    lienzo: false,
  };
}

export async function optimizarImagen(origen, destino, { ancho = 1400, calidad = 82, marca = true } = {}) {
  const meta = await sharp(origen, { failOn: 'none' }).rotate().metadata();
  const w = meta.width ?? ancho;
  const h = meta.height ?? Math.round(ancho / RELACION_SALIDA);
  const relacion = w / h;

  if (relacion >= RELACION_MINIMA) {
    const base = await sharp(origen, { failOn: 'none' })
      .rotate()
      .resize({ width: ancho, withoutEnlargement: true })
      .toBuffer({ resolveWithObject: true });
    const BW = base.info.width;
    const BH = base.info.height;
    const conAgua = marca ? sharp(base.data).composite(await capasMarca(BW, BH)) : sharp(base.data);
    const salida = await conAgua.webp({ quality: calidad }).toFile(destino);
    await escribirVariantes(destino, salida.width, calidad);
    return {
      ancho: salida.width,
      alto: salida.height,
      peso: salida.size,
      original: `${meta.width}×${meta.height}`,
      pesoOriginal: meta.size ?? null,
      lienzo: false,
    };
  }

  // Foto vertical o cuadrada: lienzo 16:9 con fondo desenfocado
  const W = ancho;
  const H = Math.round(ancho / RELACION_SALIDA);

  const fondo = await sharp(origen, { failOn: 'none' })
    .rotate()
    .resize(W, H, { fit: 'cover', position: 'centre' })
    .blur(32)
    .modulate({ brightness: 0.72, saturation: 0.9 })
    .toBuffer();

  const frente = await sharp(origen, { failOn: 'none' })
    .rotate()
    .resize(W, H, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const capas = [{ input: frente, left: 0, top: 0 }];
  if (marca) capas.push(...(await capasMarca(W, H)));
  const salida = await sharp(fondo)
    .composite(capas)
    .webp({ quality: calidad })
    .toFile(destino);
  await escribirVariantes(destino, salida.width, calidad);

  return {
    ancho: salida.width,
    alto: salida.height,
    peso: salida.size,
    original: `${meta.width}×${meta.height}`,
    pesoOriginal: meta.size ?? null,
    lienzo: true,
  };
}

export const kb = (bytes) => (bytes ? `${Math.round(bytes / 1024)} KB` : '—');
