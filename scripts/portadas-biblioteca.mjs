#!/usr/bin/env node
/**
 * Portadas cuadradas (1400×1400) de la Biblioteca audiovisual.
 * Genera para cada programa:
 *   public/biblioteca/portadas/<slug>.png        → 1400×1400, para AzuraCast y el RSS
 *   public/biblioteca/portadas/<slug>-640.webp   → tarjeta de destacados
 *   public/biblioteca/portadas/<slug>-160.webp   → miniatura de fila (lista)
 *
 *   node scripts/portadas-biblioteca.mjs
 *
 * La paleta y la tipografía son las del portal (paleta tierra) y las de la parrilla:
 * Georgia para el título, Segoe UI para los textos menores, cielo degradado con sol,
 * ondas de radio y lomas en silueta.
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const OUT = path.join(RAIZ, 'public/biblioteca/portadas');
await mkdir(OUT, { recursive: true });

const svg = ({ c1, c2, sol, h1, h2, lines, size, sub }) => `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1400" viewBox="0 0 1400 1400">
  <defs>
    <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${c1}"/>
      <stop offset="0.74" stop-color="${c2}"/>
      <stop offset="1" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="halo" cx="0.78" cy="0.26" r="0.55">
      <stop offset="0" stop-color="${sol}" stop-opacity="0.55"/>
      <stop offset="1" stop-color="${sol}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="halo2" cx="0.1" cy="0.85" r="0.5">
      <stop offset="0" stop-color="${sol}" stop-opacity="0.16"/>
      <stop offset="1" stop-color="${sol}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grano" width="7" height="7" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="0.7" fill="#ffffff" opacity="0.05"/>
      <circle cx="4.5" cy="4.5" r="0.55" fill="#000000" opacity="0.06"/>
    </pattern>
  </defs>
  <rect width="1400" height="1400" fill="url(#cielo)"/>
  <rect width="1400" height="1400" fill="url(#halo)"/>
  <rect width="1400" height="1400" fill="url(#halo2)"/>

  <!-- sol con ondas de radio -->
  <circle cx="1084" cy="392" r="150" fill="${sol}"/>
  <circle cx="1084" cy="392" r="206" fill="none" stroke="${sol}" stroke-width="5" opacity="0.32"/>
  <circle cx="1084" cy="392" r="268" fill="none" stroke="${sol}" stroke-width="4" opacity="0.2"/>
  <circle cx="1084" cy="392" r="336" fill="none" stroke="${sol}" stroke-width="3" opacity="0.12"/>

  <!-- lomas -->
  <path d="M0 1040 C 190 980, 330 972, 520 1014 S 860 1076, 1080 1022 S 1310 990, 1400 1010 L 1400 1400 L 0 1400 Z" fill="${h1}" opacity="0.74"/>
  <path d="M0 1168 C 220 1112, 420 1124, 640 1160 S 980 1188, 1210 1142 S 1360 1118, 1400 1126 L 1400 1400 L 0 1400 Z" fill="${h2}"/>

  <rect width="1400" height="1400" fill="url(#grano)"/>

  <text x="96" y="168" font-family="'Segoe UI', Arial, sans-serif" font-size="38" font-weight="600" letter-spacing="3.4" fill="#f7f3ec" opacity="0.88">Voces Campesinas</text>
  <line x1="96" y1="198" x2="230" y2="198" stroke="${sol}" stroke-width="6" stroke-linecap="round"/>
  <text x="96" y="252" font-family="'Segoe UI', Arial, sans-serif" font-size="40" font-weight="600" letter-spacing="1.2" fill="#f7f3ec" opacity="0.72">Biblioteca audiovisual</text>

  <text x="90" y="792" font-family="Georgia, 'Times New Roman', serif" font-size="94" font-style="italic" fill="${sol}" opacity="0.96">Magazín</text>
  <text x="84" y="${size.y1}" font-family="Georgia, 'Times New Roman', serif" font-size="${size.s}" font-weight="700" fill="#fdfaf4">${lines[0]}</text>
  <text x="84" y="${size.y2}" font-family="Georgia, 'Times New Roman', serif" font-size="${size.s}" font-weight="700" fill="#fdfaf4">${lines[1]}</text>

  <text x="96" y="1322" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="600" letter-spacing="0.8" fill="#f7f3ec" opacity="0.82">El Campo Nos Une · vocescampesinas.co</text>
  <text x="96" y="1372" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="500" letter-spacing="0.6" fill="#f7f3ec" opacity="0.6">${sub}</text>
</svg>`;

const portadas = [
  {
    slug: 'magazin-campesinos-en-accion',
    c1: '#3b280c', c2: '#9a6d22', sol: '#f7e2ac', h1: '#2a1c08', h2: '#1a1105',
    lines: ['Campesinos', 'en Acción'],
    size: { s: 196, y1: 984, y2: 1204 },
    sub: 'Magazín radial · La Palma, Cundinamarca',
  },
  {
    slug: 'magazin-region-activa',
    c1: '#14201a', c2: '#3f5235', sol: '#f0c15a', h1: '#101a14', h2: '#0a120d',
    lines: ['Región', 'Activa'],
    size: { s: 226, y1: 990, y2: 1222 },
    sub: 'Magazín radial · CorpoActúa',
  },
];

for (const p of portadas) {
  const base = path.join(OUT, p.slug);
  // PNG con paleta: 1400×1400 y menos de 512 KB (límite de Apple Podcasts para el arte)
  const maestro = await sharp(Buffer.from(svg(p)))
    .png({ palette: true, quality: 90, compressionLevel: 9, effort: 10 })
    .toBuffer();
  await sharp(maestro).toFile(`${base}.png`);
  for (const w of [640, 160]) {
    await sharp(maestro).resize({ width: w }).webp({ quality: 82 }).toFile(`${base}-${w}.webp`);
  }
  const m = await sharp(maestro).metadata();
  console.log(`${p.slug}: ${m.width}×${m.height} png · -640.webp · -160.webp`);
}
