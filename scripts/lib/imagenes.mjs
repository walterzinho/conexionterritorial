/**
 * Utilidades de imagen: todo lo que se publica sale como WebP de 1400 px de ancho como máximo.
 * Se usa desde publicar.mjs y localizar-imagenes.mjs.
 */
import sharp from 'sharp';

export async function optimizarImagen(origen, destino, { ancho = 1400, calidad = 82 } = {}) {
  const meta = await sharp(origen, { failOn: 'none' }).metadata();
  const salida = await sharp(origen, { failOn: 'none' })
    .rotate()
    .resize({ width: ancho, withoutEnlargement: true })
    .webp({ quality: calidad })
    .toFile(destino);
  return {
    ancho: salida.width,
    alto: salida.height,
    peso: salida.size,
    original: `${meta.width}×${meta.height}`,
    pesoOriginal: meta.size ?? null,
  };
}

export const kb = (bytes) => (bytes ? `${Math.round(bytes / 1024)} KB` : '—');
