#!/usr/bin/env node
/**
 * Portadas cuadradas (1400×1400) de la Biblioteca audiovisual.
 *
 *   npm run portadas        # o: node scripts/portadas-biblioteca.mjs
 *
 * Genera:
 *  - Por programa (sirve como arte del podcast en AzuraCast):
 *      public/biblioteca/portadas/<slug>.png            → 1400×1400 (PNG con paleta, < 512 KB)
 *      public/biblioteca/portadas/<slug>-640.webp       → tarjeta grande
 *      public/biblioteca/portadas/<slug>-160.webp       → miniatura de fila
 *    Nombre del programa y, debajo, quién lo produce: «Produce: ANUC La Palma» / «Produce: CorpoActúa».
 *
 *  - Por episodio (según src/data/podcast.json):
 *      public/biblioteca/portadas/episodios/<slug>.png / -640.webp / -160.webp
 *    Con el programa, el productor y el título del episodio en una tarjeta crema abajo.
 *    Se borran los archivos de episodios que ya no estén en podcast.json.
 *
 *  - src/data/portadas-episodios.json: mapa slug → { grande, mini, png } que usa la biblioteca
 *    para mostrar la portada del episodio en tarjetas y filas (si existe).
 *
 * Dos composiciones (aprobadas por el usuario el 21/12/2026):
 *  - «campos» (Magazín Campesinos en Acción): cielo ocre degradado, sol con ondas, lomas en silueta,
 *    nombre a la izquierda y título en una banda oscura.
 *  - «disco» (Magazín Región Activa): fondo terracota, disco mostaza (por lo musical del magacín),
 *    nombre a la derecha con pastilla del productor y título en tarjeta crema.
 *
 * La tipografía es la del portal: Georgia para los títulos y Segoe UI para los textos menores.
 */
import sharp from 'sharp';
import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';

const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const OUT = path.join(RAIZ, 'public/biblioteca/portadas');
const OUT_EP = path.join(OUT, 'episodios');
const MAPA = path.join(RAIZ, 'src/data/portadas-episodios.json');
await mkdir(OUT_EP, { recursive: true });

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const GRANO = `<pattern id="grano" width="7" height="7" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="0.7" fill="#ffffff" opacity="0.05"/><circle cx="4.5" cy="4.5" r="0.55" fill="#000000" opacity="0.06"/>
    </pattern>`;

/** Paletas y nombres de los programas conocidos (la clave es el slug de podcast.json). */
const PROGRAMAS = {
  'magazin-campesinos-en-accion': {
    slug: 'magazin-campesinos-en-accion',
    estilo: 'campos',
    c1: '#3b280c', c2: '#9a6d22', sol: '#f7e2ac', h1: '#2a1c08', h2: '#1a1105',
    lines: ['Campesinos', 'en Acción'], size: 158, productor: 'ANUC La Palma',
  },
  'magazin-region-activa': {
    slug: 'magazin-region-activa',
    estilo: 'disco',
    productor: 'CorpoActúa',
  },
};

/** Configuración de portada para un programa (los conocidos usan su composición; otros, campos). */
function configDePrograma(programa) {
  const base = PROGRAMAS[programa.slug];
  const productor = String(programa.produce ?? '').trim() || base?.productor || '';
  if (base) return { ...base, productor };
  const palabras = String(programa.nombre ?? '').trim().split(/\s+/).filter(Boolean);
  const mitad = Math.ceil(palabras.length / 2);
  const lines = palabras.length > 1 ? [palabras.slice(0, mitad).join(' '), palabras.slice(mitad).join(' ')] : [palabras.join(' '), ''];
  return { ...PROGRAMAS['magazin-campesinos-en-accion'], slug: programa.slug, lines, productor };
}

/** Parte un título en hasta 3 líneas, con el tamaño de letra más grande que quepa. */
function envolver(titulo, ancho = 1100, sizes = [68, 62, 56, 50, 46, 42]) {
  const t = String(titulo ?? '').trim().replace(/\s+/g, ' ');
  const factor = 0.55;
  for (const size of sizes) {
    const maxChars = Math.floor(ancho / (size * factor));
    const lineas = [];
    let actual = '';
    for (const pal of t.split(' ')) {
      const cand = actual ? actual + ' ' + pal : pal;
      if (!actual || cand.length <= maxChars) actual = cand;
      else {
        lineas.push(actual);
        actual = pal;
      }
    }
    if (actual) lineas.push(actual);
    if (lineas.length <= 3) return { lineas, size };
  }
  return { lineas: [t], size: 42 };
}

const KICKER = (sol, tinta = '#f7f3ec', op = 0.88) => `
  <text x="96" y="168" font-family="'Segoe UI', Arial, sans-serif" font-size="38" font-weight="600" letter-spacing="3.4" fill="${tinta}" opacity="${op}">Voces Campesinas</text>
  <line x1="96" y1="198" x2="230" y2="198" stroke="${sol}" stroke-width="6" stroke-linecap="round"/>
  <text x="96" y="252" font-family="'Segoe UI', Arial, sans-serif" font-size="40" font-weight="600" letter-spacing="1.2" fill="${tinta}" opacity="${op * 0.82}">Biblioteca audiovisual</text>`;

const PIE = (tinta = '#f7f3ec', op = 0.82) => `<text x="96" y="1332" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="600" letter-spacing="0.8" fill="${tinta}" opacity="${op}">El Campo Nos Une · vocescampesinas.co</text>`;

// ── Composición «campos» (Magazín Campesinos en Acción) ──────────────────────
function svgCampos({ c1, c2, sol, h1, h2, lines, size, productor, titulo }) {
  const yMag = 566;
  const y1 = 706;
  const y2 = y1 + Math.round(size * 1.06);
  const yProd = y2 + 78;

  let cuerpo = `
    <text x="90" y="${yMag}" font-family="Georgia, 'Times New Roman', serif" font-size="76" font-style="italic" fill="${sol}" opacity="0.96">Magazín</text>
    <text x="84" y="${y1}" font-family="Georgia, 'Times New Roman', serif" font-size="${size}" font-weight="700" fill="#fdfaf4">${esc(lines[0])}</text>
    <text x="84" y="${y2}" font-family="Georgia, 'Times New Roman', serif" font-size="${size}" font-weight="700" fill="#fdfaf4">${esc(lines[1])}</text>
    <text x="94" y="${yProd}" font-family="'Segoe UI', Arial, sans-serif" font-size="46" font-weight="600" letter-spacing="0.8" fill="${sol}" opacity="0.95">Produce: ${esc(productor)}</text>`;

  if (titulo) {
    const { lineas, size: ts } = envolver(titulo);
    const paso = Math.round(ts * 1.18);
    const alto = 66 + lineas.length * paso;
    const top = 980;
    const base = top + 78;
    cuerpo += `<rect x="72" y="${top}" width="1256" height="${alto}" rx="22" fill="#000000" opacity="0.34"/>`;
    lineas.forEach((l, i) => {
      cuerpo += `<text x="116" y="${base + i * paso}" font-family="Georgia, 'Times New Roman', serif" font-size="${ts}" font-weight="700" font-style="italic" fill="#fdfaf4">${esc(l)}</text>`;
    });
  }
  cuerpo += PIE();

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1400" viewBox="0 0 1400 1400">
  <defs>
    <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${c1}"/><stop offset="0.74" stop-color="${c2}"/><stop offset="1" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="halo" cx="0.78" cy="0.26" r="0.55">
      <stop offset="0" stop-color="${sol}" stop-opacity="0.55"/><stop offset="1" stop-color="${sol}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="halo2" cx="0.1" cy="0.85" r="0.5">
      <stop offset="0" stop-color="${sol}" stop-opacity="0.16"/><stop offset="1" stop-color="${sol}" stop-opacity="0"/>
    </radialGradient>
    ${GRANO}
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

  ${KICKER(sol)}
  ${cuerpo}
</svg>`;
}

// ── Composición «disco» (Magazín Región Activa) ──────────────────────────────
function svgDisco({ productor, titulo }) {
  const sol = '#f3c96b';
  const produce = `Produce: ${productor}`;
  const pillX = 668;
  const pillY = 748;
  const pillW = 96 + Math.round(produce.length * 27);

  let cuerpo = `
    <text x="${pillX + 6}" y="404" font-family="Georgia, 'Times New Roman', serif" font-size="70" font-style="italic" fill="${sol}" opacity="0.96">Magazín</text>
    <text x="${pillX}" y="532" font-family="Georgia, 'Times New Roman', serif" font-size="168" font-weight="700" fill="#fdfaf4">Región</text>
    <text x="${pillX}" y="714" font-family="Georgia, 'Times New Roman', serif" font-size="168" font-weight="700" fill="#fdfaf4">Activa</text>
    <rect x="${pillX}" y="${pillY}" width="${pillW}" height="76" rx="38" fill="rgba(243,201,107,0.14)" stroke="${sol}" stroke-width="3"/>
    <text x="${pillX + 44}" y="${pillY + 51}" font-family="'Segoe UI', Arial, sans-serif" font-size="42" font-weight="600" letter-spacing="0.6" fill="#fdf3df">${esc(produce)}</text>`;

  if (titulo) {
    const { lineas, size } = envolver(titulo, 1130, [64, 58, 52, 46, 42]);
    const paso = Math.round(size * 1.18);
    const alto = 60 + lineas.length * paso;
    const y = 1014;
    cuerpo += `<rect x="72" y="${y}" width="1256" height="${alto}" rx="26" fill="#f6ecd8" opacity="0.97"/>`;
    lineas.forEach((l, i) => {
      cuerpo += `<text x="116" y="${y + 86 + i * paso}" font-family="Georgia, 'Times New Roman', serif" font-size="${size}" font-weight="700" font-style="italic" fill="#4a1c0d">${esc(l)}</text>`;
    });
  }
  cuerpo += PIE('#f7e9d2', 0.85);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1400" viewBox="0 0 1400 1400">
  <defs>
    <linearGradient id="fondo" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#83381c"/><stop offset="0.55" stop-color="#5a2312"/><stop offset="1" stop-color="#2a1009"/>
    </linearGradient>
    <radialGradient id="halo" cx="0.25" cy="0.42" r="0.5">
      <stop offset="0" stop-color="${sol}" stop-opacity="0.4"/><stop offset="1" stop-color="${sol}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="trama" width="26" height="26" patternUnits="userSpaceOnUse">
      <circle cx="6" cy="6" r="2.6" fill="#f7d9a8" opacity="0.5"/>
    </pattern>
    ${GRANO}
  </defs>
  <rect width="1400" height="1400" fill="url(#fondo)"/>
  <rect width="1400" height="1400" fill="url(#halo)"/>
  <polygon points="980,0 1400,0 1400,560" fill="url(#trama)" opacity="0.16"/>
  <polygon points="0,1180 0,1400 420,1400" fill="url(#trama)" opacity="0.12"/>

  <!-- disco mostaza -->
  <circle cx="312" cy="646" r="268" fill="#e8b04e"/>
  <circle cx="312" cy="646" r="222" fill="none" stroke="#7a3218" stroke-width="7" opacity="0.32"/>
  <circle cx="312" cy="646" r="178" fill="none" stroke="#7a3218" stroke-width="6" opacity="0.28"/>
  <circle cx="312" cy="646" r="134" fill="none" stroke="#7a3218" stroke-width="5" opacity="0.24"/>
  <circle cx="312" cy="646" r="62" fill="#2f130a"/>
  <circle cx="312" cy="646" r="15" fill="#e8b04e"/>
  <path d="M 312 646 L 476 486" stroke="#fdf1d6" stroke-width="10" stroke-linecap="round" opacity="0.5"/>

  <g opacity="0.9">
    <path d="M 120 978 C 220 936, 330 940, 430 970 S 560 1004, 660 980" fill="none" stroke="${sol}" stroke-width="4" opacity="0.35"/>
    <path d="M 120 1004 C 240 960, 360 962, 470 992 S 580 1022, 648 1006" fill="none" stroke="${sol}" stroke-width="3" opacity="0.2"/>
  </g>

  <rect width="1400" height="1400" fill="url(#grano)"/>

  ${KICKER(sol, '#f9eeda', 0.85)}
  ${cuerpo}
</svg>`;
}

function svg(cfg) {
  return cfg.estilo === 'disco' ? svgDisco(cfg) : svgCampos(cfg);
}

/** Escribe el PNG maestro (paleta, < 512 KB) y sus WebP de 640 y 160. */
async function escribirPortada(base, cfg) {
  const maestro = await sharp(Buffer.from(svg(cfg)))
    .png({ palette: true, quality: 90, compressionLevel: 9, effort: 10 })
    .toBuffer();
  await writeFile(`${base}.png`, maestro); // se escribe el PNG con paleta tal cual (no se re-codifica)
  for (const w of [640, 160]) {
    await sharp(maestro).resize({ width: w }).webp({ quality: 82 }).toFile(`${base}-${w}.webp`);
  }
  return maestro.length;
}

// ── Datos: podcast.json ──────────────────────────────────────────────────────
let datos = { programas: [], episodios: [] };
try {
  datos = JSON.parse(await readFile(path.join(RAIZ, 'src/data/podcast.json'), 'utf8'));
} catch {
  console.log('aviso: no hay src/data/podcast.json; se generan solo las portadas de programa');
}

const programasDatos = new Map((datos.programas ?? []).map((p) => [p.slug, p]));

// 1) Portadas de programa (arte del podcast)
for (const slug of Object.keys(PROGRAMAS)) {
  const prog = programasDatos.get(slug) ?? { slug, nombre: PROGRAMAS[slug].lines?.join(' ') };
  const cfg = configDePrograma({ ...prog, slug });
  const kb = (await escribirPortada(path.join(OUT, slug), cfg)) / 1024;
  console.log(`programa ${slug} (${cfg.estilo}): 1400×1400 png (${Math.round(kb)} KB) · -640.webp · -160.webp · ${cfg.productor ? `Produce: ${cfg.productor}` : 'sin productor'}`);
}

// 2) Portadas por episodio (con el título del episodio)
const portadas = {};
const slugsEp = new Set();
for (const e of datos.episodios ?? []) {
  const slug = String(e.slug ?? '').trim();
  const titulo = String(e.titulo ?? '').trim();
  if (!slug || !titulo) continue;
  const prog = programasDatos.get(e.programa) ?? { slug: e.programa, nombre: e.programaNombre, produce: e.produce };
  const cfg = configDePrograma({ ...prog, slug: e.programa });
  const kb = (await escribirPortada(path.join(OUT_EP, slug), { ...cfg, titulo })) / 1024;
  slugsEp.add(slug);
  portadas[slug] = {
    grande: `/biblioteca/portadas/episodios/${slug}-640.webp`,
    mini: `/biblioteca/portadas/episodios/${slug}-160.webp`,
    png: `/biblioteca/portadas/episodios/${slug}.png`,
  };
  console.log(`episodio ${slug} (${cfg.estilo}): ${titulo} (${Math.round(kb)} KB)`);
}

await writeFile(
  MAPA,
  `${JSON.stringify({ actualizado: new Date().toISOString(), portadas }, null, 2)}\n`,
  'utf8'
);

// 3) Limpiar portadas de episodios que ya no están en podcast.json
let borrados = 0;
for (const f of await readdir(OUT_EP)) {
  const base = f.replace(/(-640|-160)?\.(png|webp)$/, '');
  if (!slugsEp.has(base)) {
    await unlink(path.join(OUT_EP, f));
    borrados += 1;
  }
}

console.log(`\n${Object.keys(portadas).length} portada(s) de episodio → src/data/portadas-episodios.json${borrados ? ` · ${borrados} archivo(s) viejo(s) borrado(s)` : ''}`);
