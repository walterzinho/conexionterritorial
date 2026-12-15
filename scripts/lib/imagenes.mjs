/**
 * Utilidades de imagen.
 *
 * Todo sale como WebP de 1400 px de ancho como máximo. Si la foto no es horizontal
 * (vertical o cuadrada), no se recorta: se arma un lienzo 16:9 con la foto completa
 * centrada y a los lados un fondo desenfocado de la misma foto.
 */
import sharp from 'sharp';

const RELACION_MINIMA = 1.25; // por debajo de esto no es horizontal: se arma lienzo 16:9
const RELACION_SALIDA = 16 / 9;

/** Copias más livianas para srcset: 900 y 480 px de ancho, a partir del WebP ya optimizado. */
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

export async function optimizarImagen(origen, destino, { ancho = 1400, calidad = 82 } = {}) {
  const meta = await sharp(origen, { failOn: 'none' }).rotate().metadata();
  const w = meta.width ?? ancho;
  const h = meta.height ?? Math.round(ancho / RELACION_SALIDA);
  const relacion = w / h;

  if (relacion >= RELACION_MINIMA) {
    const salida = await sharp(origen, { failOn: 'none' })
      .rotate()
      .resize({ width: ancho, withoutEnlargement: true })
      .webp({ quality: calidad })
      .toFile(destino);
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

  const salida = await sharp(fondo)
    .composite([{ input: frente, left: 0, top: 0 }])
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
