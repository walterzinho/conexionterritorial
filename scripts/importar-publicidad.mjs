#!/usr/bin/env node
/**
 * Piezas de publicidad desde imagenes-entrada/ hacia public/publicidad/.
 *
 *   node scripts/importar-publicidad.mjs
 *
 * Los banners horizontales (franja) se normalizan a 1280×253 para que la rotación
 * no cambie la altura de la página: los que son más altos que esa proporción se
 * montan sobre un fondo desenfocado de sí mismos, nunca se recortan.
 * La pieza lateral se deja a 300 px de ancho.
 */
import sharp from 'sharp';
import { writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const ENTRADA = path.join(RAIZ, 'imagenes-entrada');
const SALIDA = path.join(RAIZ, 'public', 'publicidad');
const JSON_SALIDA = path.join(RAIZ, 'src', 'data', 'publicidad.json');

const FRANJA = { ancho: 1280, alto: 253 };
const LATERAL_ANCHO = 300;

/** Cada pieza de la carpeta con su nombre de salida, enlace y texto alternativo. */
const PIEZAS = [
  {
    slot: 'franja',
    archivo: 'Banner - MCEA.png',
    salida: 'franja-01-campesinos-en-accion.webp',
    titulo: 'Campesinos en Acción, magazín de ANUC La Palma: sábados 6:30 a. m.',
    enlace: '/programacion',
  },
  {
    slot: 'franja',
    archivo: 'Banner RA.png',
    salida: 'franja-02-renacer-andino.webp',
    titulo: 'Renacer Andino, grupo cultural de Antofagasta de la Sierra: miércoles 8:30 p. m.',
    enlace: '/programacion',
  },
  {
    slot: 'franja',
    archivo: 'Banner Voces del Cosmos.png',
    salida: 'franja-03-voces-del-cosmos.webp',
    titulo: 'Voces del Cosmos, horóscopo semanal: martes 6:10 a. m.',
    enlace: '/programacion',
  },
  {
    slot: 'lateral',
    archivo: 'FICT - Banner.png',
    salida: 'lateral-01-flash-informativo.webp',
    titulo: 'Flash Informativo Conexión Territorial: domingo a viernes, cada 2 horas',
    enlace: '/programacion',
  },
];

await mkdir(SALIDA, { recursive: true });

const inventario = { franja: [], lateral: [] };

for (const p of PIEZAS) {
  const origen = path.join(ENTRADA, p.archivo);
  if (!existsSync(origen)) {
    console.log(`  · falta  ${p.archivo} (se omite)`);
    continue;
  }
  const meta = await sharp(origen).metadata();
  const destino = path.join(SALIDA, p.salida);

  if (p.slot === 'franja') {
    const ratio = meta.width / meta.height;
    const objetivo = FRANJA.ancho / FRANJA.alto;
    if (ratio >= objetivo * 0.97) {
      const r = await sharp(origen).resize(FRANJA.ancho, FRANJA.alto, { fit: 'cover', position: 'centre' }).webp({ quality: 84 }).toFile(destino);
      console.log(`  franja  ${p.archivo.padEnd(28)} ${meta.width}×${meta.height} → ${r.width}×${r.height}  ${Math.round(r.size / 1024)} KB`);
    } else {
      const fondo = await sharp(origen).resize(FRANJA.ancho, FRANJA.alto, { fit: 'cover' }).blur(30).modulate({ brightness: 0.7 }).toBuffer();
      const frente = await sharp(origen).resize(FRANJA.ancho, FRANJA.alto, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
      const r = await sharp(fondo).composite([{ input: frente, left: 0, top: 0 }]).webp({ quality: 84 }).toFile(destino);
      console.log(`  franja  ${p.archivo.padEnd(28)} ${meta.width}×${meta.height} → ${r.width}×${r.height} (lados desenfocados)  ${Math.round(r.size / 1024)} KB`);
    }
  } else {
    const ancho = Math.min(LATERAL_ANCHO, meta.width);
    const r = await sharp(origen).resize({ width: ancho }).webp({ quality: 84 }).toFile(destino);
    console.log(`  lateral ${p.archivo.padEnd(28)} ${meta.width}×${meta.height} → ${r.width}×${r.height}  ${Math.round(r.size / 1024)} KB`);
  }

  inventario[p.slot].push({ imagen: `/publicidad/${p.salida}`, enlace: p.enlace, titulo: p.titulo });
}

const datos = {
  _nota:
    'Inventario de piezas publicitarias. Archivos en public/publicidad/. El portal rota una pieza distinta en cada cambio de página. Las piezas se importan de imagenes-entrada/ con scripts/importar-publicidad.mjs.',
  carpeta: '/publicidad',
  ...inventario,
};
await writeFile(JSON_SALIDA, `${JSON.stringify(datos, null, 2)}\n`, 'utf8');
console.log(`inventario escrito: ${inventario.franja.length} piezas de franja, ${inventario.lateral.length} laterales`);
