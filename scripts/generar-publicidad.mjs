#!/usr/bin/env node
/**
 * Genera las piezas publicitarias de marca en public/publicidad/.
 * Fondo en SVG + logo compuesto con sharp. Re-ejecutable:
 *   node scripts/generar-publicidad.mjs
 * Después de generar, actualiza src/data/publicidad.json si cambian los nombres.
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const OUT = join(ROOT, 'public', 'publicidad');
const LOGO = join(ROOT, 'public', 'logos', 'Logo Voces Campesinas Final.png');

await mkdir(OUT, { recursive: true });

const TINTA = '#1c1917';
const TINTA2 = '#2b2521';
const TERRACOTA = '#a63d1f';
const OCRE = '#c08a2e';
const OCRE_CLARO = '#d9a94e';
const PAPEL = '#f7f3ec';

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Franja horizontal 970x160 */
function svgFranja({ kicker, titulo, sub, cta, acento = OCRE }) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="970" height="160">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${TINTA}"/>
        <stop offset="70%" stop-color="${TINTA2}"/>
        <stop offset="100%" stop-color="#3a2c22"/>
      </linearGradient>
    </defs>
    <rect width="970" height="160" fill="url(#bg)"/>
    <rect x="0" y="0" width="6" height="160" fill="${acento}"/>
    <circle cx="905" cy="118" r="86" fill="${acento}" opacity="0.10"/>
    <text x="112" y="44" font-family="Verdana, sans-serif" font-size="13" font-weight="bold"
      letter-spacing="2.4" fill="${OCRE_CLARO}">${esc(kicker)}</text>
    <text x="112" y="92" font-family="Georgia, serif" font-size="31" font-weight="bold"
      fill="#ffffff">${esc(titulo)}</text>
    <text x="112" y="122" font-family="Verdana, sans-serif" font-size="14"
      fill="rgba(255,255,255,0.72)">${esc(sub)}</text>
    <rect x="762" y="66" width="150" height="40" rx="6" fill="${acento}"/>
    <text x="837" y="92" text-anchor="middle" font-family="Verdana, sans-serif" font-size="14"
      font-weight="bold" fill="${TINTA}">${esc(cta)}</text>
  </svg>`);
}

/** Lateral 300x250 */
function svgLateral({ kicker, titulo, sub, cta, acento = TERRACOTA }) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="250">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.6" y2="1">
        <stop offset="0%" stop-color="${PAPEL}"/>
        <stop offset="100%" stop-color="#efe6d6"/>
      </linearGradient>
    </defs>
    <rect width="300" height="250" fill="url(#bg)"/>
    <rect x="0" y="0" width="300" height="5" fill="${acento}"/>
    <circle cx="270" cy="215" r="58" fill="${acento}" opacity="0.10"/>
    <text x="24" y="46" font-family="Verdana, sans-serif" font-size="10" font-weight="bold"
      letter-spacing="2" fill="${TERRACOTA}">${esc(kicker)}</text>
    <text x="24" y="86" font-family="Georgia, serif" font-size="23" font-weight="bold"
      fill="${TINTA}">${esc(titulo[0])}</text>
    <text x="24" y="114" font-family="Georgia, serif" font-size="23" font-weight="bold"
      fill="${TINTA}">${esc(titulo[1] ?? '')}</text>
    <text x="24" y="146" font-family="Verdana, sans-serif" font-size="12"
      fill="#6b615a">${esc(sub[0])}</text>
    <text x="24" y="164" font-family="Verdana, sans-serif" font-size="12"
      fill="#6b615a">${esc(sub[1] ?? '')}</text>
    <rect x="24" y="188" width="140" height="34" rx="5" fill="${acento}"/>
    <text x="94" y="210" text-anchor="middle" font-family="Verdana, sans-serif" font-size="12"
      font-weight="bold" fill="#ffffff">${esc(cta)}</text>
  </svg>`);
}

const piezas = [
  {
    archivo: 'franja-01-en-vivo.png',
    tipo: 'franja',
    svg: svgFranja({
      kicker: 'Voces Campesinas · El Campo Nos Une',
      titulo: 'Escúchanos en vivo',
      sub: 'Radio rural 24 horas — música, noticias y voz campesina',
      cta: 'Escuchar',
      acento: OCRE,
    }),
  },
  {
    archivo: 'franja-02-parrilla.png',
    tipo: 'franja',
    svg: svgFranja({
      kicker: 'Programación',
      titulo: 'La parrilla de la semana',
      sub: 'Magazínes, noticias, música y reemisiones del campo colombiano',
      cta: 'Ver parrilla',
      acento: TERRACOTA,
    }),
  },
  {
    archivo: 'franja-03-pauta.png',
    tipo: 'franja',
    svg: svgFranja({
      kicker: 'Publicidad',
      titulo: 'Pauta en Conexión Territorial',
      sub: 'Tu marca o asociación llega a las comunidades rurales',
      cta: 'Escríbenos',
      acento: OCRE,
    }),
  },
  {
    archivo: 'lateral-01-en-vivo.png',
    tipo: 'lateral',
    svg: svgLateral({
      kicker: 'En vivo',
      titulo: ['Escúchanos', 'en vivo'],
      sub: ['Radio rural 24 horas.', 'El Campo Nos Une.'],
      cta: 'Escuchar',
      acento: TERRACOTA,
    }),
  },
  {
    archivo: 'lateral-02-noticia.png',
    tipo: 'lateral',
    svg: svgLateral({
      kicker: 'Conexión Territorial',
      titulo: ['Tienes una', 'noticia del campo'],
      sub: ['Cuéntanos qué pasa en tu', 'vereda o municipio.'],
      cta: 'Enviarla',
      acento: '#4a5d3a',
    }),
  },
  {
    archivo: 'lateral-03-pauta.png',
    tipo: 'lateral',
    svg: svgLateral({
      kicker: 'Espacio disponible',
      titulo: ['Pauta en', 'esta emisora'],
      sub: ['Cuñas, menciones y', 'patrocinios de programas.'],
      cta: 'Contáctanos',
      acento: '#c08a2e',
    }),
  },
];

const logo = await sharp(LOGO).resize({ height: 64 }).png().toBuffer();

for (const p of piezas) {
  const base = sharp(p.svg);
  const { width, height } = await base.metadata();
  const logoBuf = p.tipo === 'franja' ? await sharp(logo).resize({ height: 62 }).toBuffer() : await sharp(logo).resize({ height: 72 }).toBuffer();
  const meta = await sharp(logoBuf).metadata();

  // Lateral: el logo va arriba a la derecha, lejos del botón (abajo a la izquierda).
  const x = p.tipo === 'franja' ? 26 : Math.round(width - meta.width - 20);
  const y = p.tipo === 'franja' ? 44 : 16;

  await base
    .composite([{ input: logoBuf, left: x, top: y }])
    .png({ compressionLevel: 9 })
    .toFile(join(OUT, p.archivo));

  console.log(`  ${p.archivo.padEnd(28)} ${width}x${height}  logo ${meta.width}x${meta.height}`);
}

console.log(`\n${piezas.length} piezas generadas en public/publicidad/`);
