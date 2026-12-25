/**
 * Logos de los directorios de radio (bloque «En otros directorios» de /biblioteca/).
 *
 * Lee src/data/directorios.json, busca el icono de cada plataforma en su propia web
 * (<link rel="icon"> / apple-touch-icon / svg; si no, /favicon.ico), lo guarda como
 * WebP de 64×64 en public/biblioteca/directorios/<slug>.webp y escribe el campo
 * `logo` en el JSON. Nada se pide a terceros al cargar el portal: las imágenes
 * quedan locales. Volver a correrlo (npm run logos) si una plataforma cambia el suyo.
 *
 * Uso: node scripts/logos-directorios.mjs [--forzar] [--solo "Nombre"]
 */
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const RAIZ = path.resolve(import.meta.dirname, '..');
const JSON_DIRS = path.join(RAIZ, 'src/data/directorios.json');
const SALIDA = path.join(RAIZ, 'public/biblioteca/directorios');
const RUTA_PUBLICA = '/biblioteca/directorios';
const LADO = 64;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const args = process.argv.slice(2);
const FORZAR = args.includes('--forzar');
const SOLO = (() => {
  const i = args.indexOf('--solo');
  return i >= 0 ? (args[i + 1] || '').toLowerCase() : null;
})();

function slugify(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function bajar(url, limite = 1_500_000) {
  const r = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'image/*,*/*;q=0.8', 'Accept-Language': 'es-CO,es;q=0.9' },
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const tipo = (r.headers.get('content-type') || '').toLowerCase();
  const buf = Buffer.from(await r.arrayBuffer());
  if (!buf.length) throw new Error('vacío');
  return { buf: buf.subarray(0, limite), tipo };
}

async function htmlDe(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html,*/*;q=0.8', 'Accept-Language': 'es-CO,es;q=0.9' },
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.text()).slice(0, 500_000);
}

/** Candidatos <link rel="...icon..."> ordenados del de mejor calidad al peor. */
function candidatos(html, baseUrl) {
  const out = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    if (!/rel\s*=\s*["'][^"']*icon/i.test(tag)) continue;
    if (/mask-icon/i.test(tag)) continue;
    const rel = (tag.match(/rel\s*=\s*["']([^"']+)/i) || [])[1] || '';
    const raw = (tag.match(/href\s*=\s*["']([^"']+)/i) || [])[1];
    if (!raw) continue;
    const href = raw.replace(/&amp;/g, '&');
    if (href.startsWith('data:')) continue;
    let url;
    try {
      url = new URL(href, baseUrl).href;
    } catch {
      continue;
    }
    if (!/^https?:/.test(url)) continue;
    const sizes = (tag.match(/sizes\s*=\s*["']([^"']+)/i) || [])[1] || '';
    const tipo = (tag.match(/type\s*=\s*["']([^"']+)/i) || [])[1] || '';
    let score = 0;
    const m = sizes.match(/(\d+)x\1/);
    if (m) score = parseInt(m[1], 10);
    if (/apple-touch-icon/i.test(rel)) score = Math.max(score, 180);
    if (/svg/i.test(tipo) || /\.svg(\?|$)/i.test(url)) score = Math.max(score, 140);
    if (!score) score = 40;
    out.push({ url, score });
  }
  // Mismo icono repetido con otro rel: nos quedamos con la mejor puntuación de cada URL.
  const porUrl = new Map();
  for (const c of out) porUrl.set(c.url, { url: c.url, score: Math.max(c.score, porUrl.get(c.url)?.score ?? 0) });
  return [...porUrl.values()].sort((a, b) => b.score - a.score);
}

/** ICO con PNG incrustado (lo habitual en favicon.ico moderno): devuelve el PNG más grande. */
function pngDentroDeIco(buf) {
  if (buf.length < 6 || buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) return null;
  const n = buf.readUInt16LE(4);
  let mejor = null;
  for (let i = 0; i < n; i++) {
    const off = 6 + i * 16;
    if (off + 16 > buf.length) break;
    const tam = buf.readUInt32LE(off + 8);
    const ini = buf.readUInt32LE(off + 12);
    if (ini + tam > buf.length || tam < 100) continue;
    const parte = buf.subarray(ini, ini + tam);
    if (parte[0] === 0x89 && parte[1] === 0x50 && parte[2] === 0x4e && parte[3] === 0x47) {
      if (!mejor || tam > mejor.length) mejor = parte;
    }
  }
  return mejor;
}

async function aWebp(buf) {
  const img = sharp(buf, { density: 300, animated: false });
  const meta = await img.metadata();
  if (!meta.width || !meta.height) throw new Error('sin medidas');
  return sharp(buf, { density: 300, animated: false })
    .resize(LADO, LADO, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 90 })
    .toBuffer();
}

/**
 * Casos que no se resuelven con el <link rel=icon> de la ficha:
 *  - RD-O («World Radio Online»): su icono se arma por estación (logo.php?url=…), o sea que en la ficha
 *    de Voces Campesinas devuelve el logo de la emisora, no el de la plataforma, y no publica otro.
 *    Se dibuja su marca como en su encabezado: «◉» menta (#63e3b7) sobre oscuro (#111214).
 *  - Radio Barfi: su favicon declarado es de 32 px (borroso a 20 px); el logo del encabezado rinde más.
 */
const ESPECIALES = {
  'rd-o': { marca: { fondo: '#111214', trazo: '#63e3b7' } },
  'radio-barfi': {
    primero: ['https://radiobarfi.com/wp-content/themes/radio-barfi/images/header-logo.webp'],
  },
};

async function logoDe(d, slug) {
  const esp = ESPECIALES[slug];
  if (esp?.marca) {
    const { fondo, trazo } = esp.marca;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${fondo}"/><circle cx="32" cy="32" r="15" fill="none" stroke="${trazo}" stroke-width="5"/><circle cx="32" cy="32" r="6" fill="${trazo}"/></svg>`;
    return { webp: await aWebp(Buffer.from(svg)), desde: 'marca dibujada (la plataforma no tiene icono propio)' };
  }
  const host = new URL(d.url).hostname;
  const origen = `${new URL(d.url).protocol}//${host}`;
  const errores = [];
  let html = '';
  try {
    html = await htmlDe(d.url);
  } catch (e) {
    errores.push(`html: ${e.message}`);
  }
  const lista = [
    ...(esp?.primero || []).map((url) => ({ url })),
    ...candidatos(html, d.url),
    { url: `${origen}/favicon.ico`, score: 0, ico: true },
  ];
  for (const c of lista) {
    try {
      const { buf } = await bajar(c.url);
      let img = buf;
      if (buf.readUInt16LE?.(0) === 0 && buf.length > 6 && buf[1] === 0 && buf[2] === 1) {
        const png = pngDentroDeIco(buf);
        if (!png) throw new Error('ICO sin PNG incrustado');
        img = png;
      }
      const webp = await aWebp(img);
      return { webp, desde: c.url };
    } catch (e) {
      errores.push(`${c.url.slice(0, 60)}: ${e.message}`);
    }
  }
  throw new Error(`sin icono utilizable (${errores.slice(-3).join(' | ')})`);
}

async function main() {
  const directorios = JSON.parse(await readFile(JSON_DIRS, 'utf8'));
  await mkdir(SALIDA, { recursive: true });
  let bajados = 0;
  let saltados = 0;
  const fallos = [];
  for (const d of directorios) {
    const slug = slugify(d.nombre);
    const archivo = path.join(SALIDA, `${slug}.webp`);
    const publica = `${RUTA_PUBLICA}/${slug}.webp`;
    const existe = await stat(archivo).then(() => true, () => false);
    if (SOLO && !slug.includes(SOLO)) continue;
    if (existe && !FORZAR) {
      d.logo = publica;
      saltados++;
      continue;
    }
    try {
      const { webp, desde } = await logoDe(d, slug);
      await writeFile(archivo, webp);
      d.logo = publica;
      bajados++;
      console.log(`ok  ${d.nombre.padEnd(28)} ${String(webp.length).padStart(6)} B  ${slug}.webp`);
      console.log(`    ← ${desde.slice(0, 96)}`);
    } catch (e) {
      fallos.push([d.nombre, e.message]);
      console.log(`FALLA ${d.nombre}: ${e.message}`);
    }
  }
  if (!SOLO) await writeFile(JSON_DIRS, JSON.stringify(directorios, null, 2) + '\n');
  console.log(`\nlogos: ${bajados} bajados · ${saltados} ya estaban · ${fallos.length} fallos`);
  if (fallos.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
