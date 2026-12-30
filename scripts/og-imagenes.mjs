#!/usr/bin/env node
/**
 * Imágenes de compartir (Open Graph) en JPEG 1200×630.
 *
 * Genera en public/og/:
 *   default.jpg             tarjeta de marca (logo + lema) para portada, secciones, índices, tags…
 *   noticias/<slug>.jpg     recorte de la foto héroe de cada nota
 *   momentos/<slug>.jpg     recorte de la foto de cada momento
 *   personajes/<slug>.jpg   recorte del retrato de cada personaje
 *   biblioteca/<slug>.jpg   tarjeta 16:9 del episodio: del original apaisado de arte-podcast/<slug>
 *                           si existe; si no, la portada cuadrada sobre fondo desenfocado
 *   ../biblioteca/ancha/<slug>.webp   la misma escena en WebP 1024×576 para las tarjetas grandes
 *                           del portal y la ficha del episodio (16:9)
 *
 * Las fotos del portal siguen en WebP; estas JPEG son solo para og:image/twitter:image
 * (Facebook y WhatsApp prefieren JPEG/PNG y piden < 300 KB).
 *
 * Uso: `npm run og` (y corre sola antes de `npm run build` por el hook `prebuild`).
 * Salta las que ya estén al día (más nuevas que su foto de origen).
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const RAIZ = process.cwd();
const PUBLIC = path.join(RAIZ, 'public');
const SALIDA = path.join(PUBLIC, 'og');
const ANCHA = path.join(PUBLIC, 'biblioteca', 'ancha');
const W = 1200;
const H = 630;
const WA = 1024;
const HA = 576;
const CALIDADES = [82, 76, 70, 64];
const PESO_MAX = 300 * 1024;

// Paleta "tierra" del portal (src/styles/global.css)
const TINTA = '#1c1917';
const TINTA_2 = '#2b2521';
const OCRE = '#c08a2e';
const OCRE_CLARO = '#d9a94e';
const PAPEL = '#f7f3ec';

let hechas = 0;
let saltadas = 0;
let anchas = 0;
const avisos = [];

function asegurar(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function tocaHacer(destino, fuentes) {
  if (!fs.existsSync(destino)) return true;
  const t = fs.statSync(destino).mtimeMs;
  return fuentes.some((f) => fs.existsSync(f) && fs.statSync(f).mtimeMs > t);
}

/** Guarda la tubería como JPEG bajando calidad hasta quedar por debajo de 300 KB. */
async function escribirJpeg(tuberia, destino) {
  for (const q of CALIDADES) {
    const buf = await tuberia.clone().jpeg({ quality: q, mozjpeg: true }).toBuffer();
    if (buf.length <= PESO_MAX || q === CALIDADES[CALIDADES.length - 1]) {
      if (buf.length > PESO_MAX) {
        avisos.push(`${path.relative(RAIZ, destino)}: ${Math.round(buf.length / 1024)} KB (> 300 KB)`);
      }
      fs.writeFileSync(destino, buf);
      return;
    }
  }
}

function heroDe(archivoMd) {
  const md = fs.readFileSync(archivoMd, 'utf8');
  const m = md.match(/^heroImage:\s*["']?([^"'\n]+)["']?/m);
  return m ? m[1].trim() : null;
}

async function desdeFoto(src, destino) {
  const base = sharp(src, { failOn: 'none' }).rotate().resize(W, H, { fit: 'cover', position: 'centre' });
  await escribirJpeg(base, destino);
}

async function desdePortadaCuadrada(src, destino) {
  const fondo = await sharp(src, { failOn: 'none' })
    .rotate()
    .resize(W, H, { fit: 'cover' })
    .blur(30)
    .modulate({ brightness: 0.5 })
    .toBuffer();
  const centro = await sharp(src, { failOn: 'none' }).rotate().resize(H, H, { fit: 'cover' }).toBuffer();
  const base = sharp(fondo).composite([{ input: centro, left: Math.round((W - H) / 2), top: 0 }]);
  await escribirJpeg(base, destino);
}

/** Versión 16:9 (WebP 1024×576) para las tarjetas grandes del portal y la ficha del episodio. */
async function anchaDesdeFoto(src, destino) {
  const buf = await sharp(src, { failOn: 'none' })
    .rotate()
    .resize(WA, HA, { fit: 'cover', position: 'centre' })
    .webp({ quality: 82, effort: 5 })
    .toBuffer();
  fs.writeFileSync(destino, buf);
}

async function anchaDesdePortadaCuadrada(src, destino) {
  const fondo = await sharp(src, { failOn: 'none' })
    .rotate()
    .resize(WA, HA, { fit: 'cover' })
    .blur(24)
    .modulate({ brightness: 0.5 })
    .toBuffer();
  const centro = await sharp(src, { failOn: 'none' }).rotate().resize(HA, HA, { fit: 'cover' }).toBuffer();
  const base = sharp(fondo).composite([{ input: centro, left: Math.round((WA - HA) / 2), top: 0 }]);
  fs.writeFileSync(destino, await base.webp({ quality: 82, effort: 5 }).toBuffer());
}

async function tarjetaMarca(destino) {
  const logo = path.join(PUBLIC, 'logos', 'logo-principal.webp');
  const logoBuf = await sharp(logo).resize({ width: 620 }).png().toBuffer();
  const lm = await sharp(logoBuf).metadata();
  const top = Math.round(H * 0.5 - lm.height * 0.5 - 46);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="fondo" cx="50%" cy="34%" r="85%">
      <stop offset="0" stop-color="${TINTA_2}"/>
      <stop offset="1" stop-color="#120f0d"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#fondo)"/>
  <rect x="0" y="0" width="${W}" height="12" fill="${OCRE}"/>
  <rect x="0" y="${H - 12}" width="${W}" height="12" fill="${OCRE}"/>
  <text x="${W / 2}" y="${H - 150}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="46" fill="${PAPEL}">Noticias del campo colombiano</text>
  <text x="${W / 2}" y="${H - 92}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="bold" letter-spacing="4" fill="${OCRE_CLARO}">WWW.VOCESCAMPESINAS.CO</text>
</svg>`;
  const base = sharp(Buffer.from(svg)).composite([{ input: logoBuf, left: Math.round((W - lm.width) / 2), top }]);
  await escribirJpeg(base, destino);
}

async function main() {
  for (const sub of ['noticias', 'momentos', 'personajes', 'biblioteca']) asegurar(path.join(SALIDA, sub));
  asegurar(ANCHA);

  // 1) Tarjeta de marca por omisión
  const def = path.join(SALIDA, 'default.jpg');
  const fuentesMarca = [path.join(PUBLIC, 'logos', 'logo-principal.webp'), path.join(RAIZ, 'scripts', 'og-imagenes.mjs')];
  if (tocaHacer(def, fuentesMarca)) {
    await tarjetaMarca(def);
    hechas++;
  } else saltadas++;

  // 2) Colecciones con foto héroe
  for (const col of ['noticias', 'momentos', 'personajes']) {
    const dir = path.join(RAIZ, 'src', 'content', col);
    if (!fs.existsSync(dir)) continue;
    for (const archivo of fs.readdirSync(dir).filter((f) => f.endsWith('.md'))) {
      const slug = archivo.replace(/\.md$/, '');
      const hero = heroDe(path.join(dir, archivo));
      if (!hero) continue;
      const src = path.join(PUBLIC, hero.replace(/^\//, ''));
      const dest = path.join(SALIDA, col, `${slug}.jpg`);
      if (!fs.existsSync(src)) {
        avisos.push(`sin foto de origen: ${col}/${slug} → ${hero}`);
        continue;
      }
      if (!tocaHacer(dest, [src])) {
        saltadas++;
        continue;
      }
      await desdeFoto(src, dest);
      hechas++;
    }
  }

  // 3) Tarjetas de los episodios de podcast (1200×630)
  //    Fuentes por preferencia:
  //      a) `arte-podcast/<slug>.jpg` → original apaisado (16:9) de Flow: la tarjeta sale de ahí, sin recortes raros;
  //      b) arte propio del episodio en AzuraCast (cuadrado, `public/biblioteca/podcast/…`): se centra sobre fondo desenfocado;
  //      c) portada cuadrada generada por scripts/portadas-biblioteca.mjs.
  const dirPort = path.join(PUBLIC, 'biblioteca', 'portadas', 'episodios');
  const dirAncha = path.join(RAIZ, 'arte-podcast');
  const fuentes = new Map(); // slug → { src, ancha }
  if (fs.existsSync(dirPort)) {
    for (const f of fs.readdirSync(dirPort).filter((x) => x.endsWith('.png'))) {
      fuentes.set(f.replace(/\.png$/, ''), { src: path.join(dirPort, f), ancha: false });
    }
  }
  try {
    const eps = JSON.parse(fs.readFileSync(path.join(RAIZ, 'src/data/podcast.json'), 'utf8')).episodios ?? [];
    for (const e of eps) {
      if (!e.artePropia || !e.arte) continue;
      const src = path.join(PUBLIC, String(e.arte).split('?')[0].replace(/^\//, ''));
      if (fs.existsSync(src)) fuentes.set(e.slug, { src, ancha: false });
    }
  } catch {
    /* sin podcast.json: se queda con las portadas generadas */
  }
  if (fs.existsSync(dirAncha)) {
    for (const f of fs.readdirSync(dirAncha).filter((x) => /\.(jpe?g|png|webp)$/i.test(x))) {
      const slug = f.replace(/\.(jpe?g|png|webp)$/i, '');
      fuentes.set(slug, { src: path.join(dirAncha, f), ancha: true });
    }
  }
  for (const [slug, { src, ancha }] of fuentes) {
    const dest = path.join(SALIDA, 'biblioteca', `${slug}.jpg`);
    if (!tocaHacer(dest, [src])) {
      saltadas++;
      continue;
    }
    if (ancha) await desdeFoto(src, dest);
    else await desdePortadaCuadrada(src, dest);
    hechas++;
  }

  // 3-bis) La misma escena en 16:9 para las tarjetas grandes del portal y la ficha
  for (const [slug, { src, ancha }] of fuentes) {
    const dest = path.join(ANCHA, `${slug}.webp`);
    if (!tocaHacer(dest, [src])) continue;
    if (ancha) await anchaDesdeFoto(src, dest);
    else await anchaDesdePortadaCuadrada(src, dest);
    anchas++;
  }

  console.log(`og: ${hechas} generadas, ${saltadas} al día${anchas ? ` · ancha 16:9: ${anchas} generada(s)` : ''}`);
  if (avisos.length) console.log('avisos:\n  ' + avisos.join('\n  '));
}

main().catch((e) => {
  console.error('og-imagenes: ', e);
  process.exit(1);
});
