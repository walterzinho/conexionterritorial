import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const OUT = 'C:/Users/WalterzinhoLenovo/conexionterritorial/public/programacion/dias';
const DIAS = [
  { slug: 'lunes',     nombre: 'Lunes',     c1: '#55221a', c2: '#a63d1f', sol: '#f2c565', h1: '#3a1810', h2: '#28110b' },
  { slug: 'martes',    nombre: 'Martes',    c1: '#263420', c2: '#4a5d3a', sol: '#ecc974', h1: '#1e2a18', h2: '#141d10' },
  { slug: 'miercoles', nombre: 'Miércoles', c1: '#4f360e', c2: '#9a6d22', sol: '#f7e2ac', h1: '#3b280c', h2: '#2a1c08' },
  { slug: 'jueves',    nombre: 'Jueves',    c1: '#1c1917', c2: '#6a2c1b', sol: '#c08a2e', h1: '#131110', h2: '#0d0b0a' },
  { slug: 'viernes',   nombre: 'Viernes',   c1: '#2a2118', c2: '#7c4a22', sol: '#e9b25c', h1: '#1e1811', h2: '#14100b' },
  { slug: 'sabado',    nombre: 'Sábado',    c1: '#6b2a19', c2: '#b17a26', sol: '#f6e3b8', h1: '#4a1d11', h2: '#33140c' },
  { slug: 'domingo',   nombre: 'Domingo',   c1: '#14201a', c2: '#3d4f34', sol: '#f0c15a', h1: '#101a14', h2: '#0a120d' },
  { slug: 'en-vivo',   nombre: 'En vivo',   tipo: 'noche', c1: '#101611', c2: '#2e3d2b', sol: '#f6d27a', h1: '#1d2819', h2: '#0c120c' },
];

const svg = (d) => `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
  <defs>
    <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${d.c1}"/>
      <stop offset="0.72" stop-color="${d.c2}"/>
      <stop offset="1" stop-color="${d.c2}"/>
    </linearGradient>
    <radialGradient id="halo" cx="0.78" cy="0.28" r="0.5">
      <stop offset="0" stop-color="${d.sol}" stop-opacity="0.55"/>
      <stop offset="1" stop-color="${d.sol}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grano" width="6" height="6" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="0.6" fill="#ffffff" opacity="0.05"/>
      <circle cx="4" cy="4" r="0.5" fill="#000000" opacity="0.06"/>
    </pattern>
  </defs>
  <rect width="800" height="450" fill="url(#cielo)"/>
  <rect width="800" height="450" fill="url(#halo)"/>
  <circle cx="626" cy="126" r="58" fill="${d.sol}"/>
  <circle cx="626" cy="126" r="86" fill="${d.sol}" opacity="0.12"/>
  <path d="M0 352 C 110 322, 190 318, 300 342 S 500 366, 620 338 S 760 316, 800 332 L 800 450 L 0 450 Z" fill="${d.h1}" opacity="0.72"/>
  <path d="M0 392 C 130 362, 240 368, 360 388 S 560 402, 690 380 S 780 372, 800 376 L 800 450 L 0 450 Z" fill="${d.h2}"/>
  <rect width="800" height="450" fill="url(#grano)"/>
  <text x="52" y="84" font-family="'Segoe UI', Arial, sans-serif" font-size="17" font-weight="600" letter-spacing="2.5" fill="#f7f3ec" opacity="0.86">Parrilla de la semana</text>
  <line x1="52" y1="104" x2="132" y2="104" stroke="${d.sol}" stroke-width="3" stroke-linecap="round"/>
  <text x="48" y="268" font-family="Georgia, 'Times New Roman', serif" font-size="104" font-weight="700" fill="#fdfaf4">${d.nombre}</text>
  <text x="52" y="322" font-family="'Segoe UI', Arial, sans-serif" font-size="19" font-weight="600" letter-spacing="0.5" fill="#f7f3ec" opacity="0.82">Voces Campesinas · El Campo Nos Une</text>
</svg>`;

/** Estrellas con generador congruente: siempre el mismo cielo. */
const estrellas = (n = 46) => {
  let semilla = 20261216;
  const rnd = () => {
    semilla = (semilla * 1103515245 + 12345) & 0x7fffffff;
    return semilla / 0x7fffffff;
  };
  let out = '';
  for (let i = 0; i < n; i += 1) {
    const x = 16 + rnd() * 768;
    const y = 10 + rnd() * 235;
    const r = (0.6 + rnd() * 1.2).toFixed(1);
    const o = (0.2 + rnd() * 0.5).toFixed(2);
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="#fff3d6" opacity="${o}"/>`;
  }
  return out;
};
const arco = (cx, cy, r, a1, a2) => {
  const x1 = cx + r * Math.cos((a1 * Math.PI) / 180);
  const y1 = cy + r * Math.sin((a1 * Math.PI) / 180);
  const x2 = cx + r * Math.cos((a2 * Math.PI) / 180);
  const y2 = cy + r * Math.sin((a2 * Math.PI) / 180);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
};

/**
 * Cabecera distinta para la casilla de emisión: paisaje nocturno con antena de radio
 * en la loma (misma paleta y tipografía de los días, para que no rompa la familia).
 */
const svgNoche = (d) => {
  const tx = 596;
  const base = 338;
  const tope = 150;
  const patas = `M ${tx - 36} ${base} L ${tx - 7} ${tope} M ${tx + 36} ${base} L ${tx + 7} ${tope}`;
  const travesanos = [318, 292, 266, 240, 214, 188, 166]
    .map((y) => {
      const ancho = 36 - ((y - tope) / (base - tope)) * 29;
      return `<line x1="${(tx - ancho).toFixed(1)}" y1="${y}" x2="${(tx + ancho).toFixed(1)}" y2="${y}" stroke="#f7f3ec" stroke-opacity="0.5" stroke-width="1.8"/>`;
    })
    .join('');
  const ondas = [
    { r: 26, o: 0.8, w: 2.8 },
    { r: 46, o: 0.62, w: 2.6 },
    { r: 67, o: 0.46, w: 2.4 },
    { r: 89, o: 0.32, w: 2.2 },
    { r: 112, o: 0.2, w: 2 },
  ]
    .map((w) => `<path d="${arco(tx, tope - 4, w.r, 205, 335)}" fill="none" stroke="${d.sol}" stroke-opacity="${w.o}" stroke-width="${w.w}" stroke-linecap="round"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
  <defs>
    <linearGradient id="noched" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${d.c1}"/>
      <stop offset="0.74" stop-color="${d.c2}"/>
      <stop offset="1" stop-color="${d.c2}"/>
    </linearGradient>
    <radialGradient id="resplandor" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${d.sol}" stop-opacity="0.35"/>
      <stop offset="1" stop-color="${d.sol}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grano" width="6" height="6" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="0.6" fill="#ffffff" opacity="0.05"/>
      <circle cx="4" cy="4" r="0.5" fill="#000000" opacity="0.08"/>
    </pattern>
  </defs>
  <rect width="800" height="450" fill="url(#noched)"/>
  ${estrellas()}
  <circle cx="722" cy="74" r="25" fill="#f4dca6"/>
  <circle cx="733" cy="66" r="22" fill="${d.c1}"/>
  <circle cx="${tx}" cy="${tope}" r="150" fill="url(#resplandor)" opacity="0.55"/>
  <path d="M0 352 C 120 330, 230 326, 340 344 S 520 366, 640 340 S 762 326, 800 336 L 800 450 L 0 450 Z" fill="${d.h1}"/>
  <path d="M0 398 C 140 372, 250 380, 380 396 S 600 408, 720 386 S 782 380, 800 384 L 800 450 L 0 450 Z" fill="${d.h2}"/>
  <g stroke="#f7f3ec" stroke-opacity="0.8" stroke-width="3" fill="none" stroke-linecap="round">
    <path d="${patas}"/>
    ${travesanos}
  </g>
  ${ondas}
  <circle cx="${tx}" cy="${tope - 4}" r="5.5" fill="${d.sol}"/>
  <circle cx="${tx}" cy="${tope - 4}" r="13" fill="${d.sol}" opacity="0.25"/>
  <rect width="800" height="450" fill="url(#grano)"/>
  <text x="52" y="84" font-family="'Segoe UI', Arial, sans-serif" font-size="17" font-weight="600" letter-spacing="2.5" fill="#f7f3ec" opacity="0.86">Voces Campesinas</text>
  <line x1="52" y1="104" x2="132" y2="104" stroke="${d.sol}" stroke-width="3" stroke-linecap="round"/>
  <text x="48" y="268" font-family="Georgia, 'Times New Roman', serif" font-size="104" font-weight="700" fill="#fdfaf4">${d.nombre}</text>
  <text x="52" y="322" font-family="'Segoe UI', Arial, sans-serif" font-size="19" font-weight="600" letter-spacing="0.5" fill="#f7f3ec" opacity="0.82">El Campo Nos Une</text>
</svg>`;
};

for (const d of DIAS) {
  const destino = `${OUT}/${d.slug}.webp`;
  const info = await sharp(Buffer.from(d.tipo === 'noche' ? svgNoche(d) : svg(d))).webp({ quality: 84 }).toFile(destino);
  console.log(d.slug, `${info.width}x${info.height}`, Math.round(info.size / 1024) + ' KB');
}
// hoja de contacto para revisar las siete de un vistazo
const tiles = [];
for (let i = 0; i < DIAS.length; i++) {
  const buf = await sharp(`${OUT}/${DIAS[i].slug}.webp`).resize(400, 225).toBuffer();
  tiles.push({ input: buf, left: (i % 3) * 400, top: Math.floor(i / 3) * 225 });
}
await sharp({ create: { width: 1200, height: Math.ceil(DIAS.length / 3) * 225, channels: 3, background: '#111' } }).composite(tiles).png().toFile('C:/Users/WalterzinhoLenovo/AppData/Local/hermes/cache/scratch/dias-contacto.png');
console.log('contacto ok');
