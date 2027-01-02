#!/usr/bin/env node
/**
 * Publica los videos propios (YouTube / TikTok) de la hoja «Videos» del Sheet a
 * `src/data/videos.json`, con su miniatura descargada.
 *
 *   node scripts/publicar-videos.mjs                 # simulación
 *   node scripts/publicar-videos.mjs --aplicar       # publica de verdad
 *   node scripts/publicar-videos.mjs --fila 2 --aplicar
 *   node scripts/publicar-videos.mjs --fila 2 --forzar --aplicar   # reprocesa una ya publicada
 *
 * Por cada fila aprobada y no publicada (o la fila pedida):
 *  - resuelve plataforma e id del video desde la URL (YouTube: watch/shorts/live/youtu.be;
 *    TikTok: /video/<id> o enlace corto, que se sigue hasta resolverlo);
 *  - consulta oEmbed (sin llave ni API key) para el título y la miniatura si faltan;
 *  - descarga la miniatura (en YouTube, maxresdefault.jpg 1280×720; si no existe, sd/hq) y la guarda
 *    como WebP de 1280, 640 y 320 px en public/biblioteca/videos/;
 *  - escribe la entrada en src/data/videos.json y marca la fila (Miniatura, Publicado).
 *
 * La miniatura descargada es propia: la página no hace ninguna petición a Google/TikTok
 * hasta que el visitante pulse ▶.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { leerCuenta, valores, escribir } from './lib/sheets.mjs';

const ID = '1pWKYSQ8GOKqUb7v0fRKzT3sPRu9R03qns9663H_vi_4';
const HOJA = 'Videos';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SALIDA = path.join(RAIZ, 'src/data/videos.json');
const DIR_IMG = path.join(RAIZ, 'public/biblioteca/videos');

const APLICAR = process.argv.includes('--aplicar');
const FORZAR = process.argv.includes('--forzar');
const iFila = process.argv.indexOf('--fila');
const FILA = iFila > 0 ? Number(process.argv[iFila + 1]) : null;

const verdadero = (v) => ['true', 'verdadero', 'si', 'sí', '1', 'x'].includes(String(v ?? '').trim().toLowerCase());
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

/** Acepta serial de Excel, ISO, dd/mm/aaaa (es-CO) u otro texto con fecha. */
function aFechaISO(v) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (/^\d{5}$/.test(s)) {
    const ms = (Number(s) - 25569) * 86400 * 1000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

/** Plataforma e id del video a partir de la URL (id vacío si es un enlace corto de TikTok). */
function analizarUrl(url) {
  const u = String(url ?? '').trim();
  if (!u) return null;
  let destino;
  try {
    destino = new URL(u);
  } catch {
    return null;
  }
  const host = destino.hostname.toLowerCase().replace(/^(www|m)\./, '');
  const once = /^[A-Za-z0-9_-]{11}$/;
  if (host === 'youtu.be') {
    const id = destino.pathname.slice(1, 12);
    if (once.test(id)) return { plataforma: 'youtube', videoId: id, url: `https://www.youtube.com/watch?v=${id}` };
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    let id = '';
    if (destino.pathname === '/watch') id = destino.searchParams.get('v') ?? '';
    else {
      const m = destino.pathname.match(/^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{11})/);
      if (m) id = m[1];
    }
    if (once.test(id)) return { plataforma: 'youtube', videoId: id, url: `https://www.youtube.com/watch?v=${id}` };
  }
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    const m = destino.pathname.match(/\/(?:video|photo)\/(\d{6,})/);
    return { plataforma: 'tiktok', videoId: m ? m[1] : '', url: u };
  }
  return null;
}

async function resolverTikTokCorto(url) {
  try {
    const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': UA } });
    const m = String(r.url || '').match(/\/video\/(\d{6,})/);
    return m ? m[1] : '';
  } catch {
    return '';
  }
}

async function oembed(plataforma, url) {
  try {
    const destino =
      plataforma === 'youtube'
        ? `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`
        : `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`;
    const r = await fetch(destino, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

/** Descarga la miniatura (en YouTube primero las de i.ytimg a máxima resolución) y la guarda en WebP 1280/640/320. */
async function guardarMiniatura(plataforma, videoId, thumbUrl) {
  const urls = [];
  if (plataforma === 'youtube' && videoId) {
    urls.push(`https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`);
    urls.push(`https://i.ytimg.com/vi/${videoId}/sddefault.jpg`);
    urls.push(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);
  }
  if (thumbUrl) urls.push(thumbUrl);
  for (const u of urls) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA } });
      if (!r.ok) continue;
      if (!/image\//i.test(r.headers.get('content-type') || '')) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      const base = path.join(DIR_IMG, videoId || `video-${Date.now()}`);
      const master = await sharp(buf).rotate().resize({ width: 1280, withoutEnlargement: true }).toBuffer();
      await sharp(master).resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 82 }).toFile(`${base}-1280.webp`);
      await sharp(master).resize({ width: 640, withoutEnlargement: true }).webp({ quality: 80 }).toFile(`${base}-640.webp`);
      await sharp(master).resize({ width: 320, withoutEnlargement: true }).webp({ quality: 78 }).toFile(`${base}-320.webp`);
      return { ok: true, origen: u };
    } catch {
      /* prueba la siguiente URL */
    }
  }
  return { ok: false, origen: '' };
}

// ─────────────────────────────────────────────────────────────────────────────
const cuenta = await leerCuenta();
const filas = await valores(cuenta, ID, `'${HOJA}'!A1:K600`);
const [cabecera, ...cuerpo] = filas;
const col = Object.fromEntries(cabecera.map((h, i) => [String(h).trim(), i]));
for (const req of ['Código', 'Título', 'Plataforma', 'URL', 'Fecha', 'Aprobado Para Publicar']) {
  if (col[req] === undefined) {
    console.error(`La hoja «${HOJA}» no tiene la columna ${req}.`);
    process.exit(1);
  }
}

const previo = JSON.parse(await readFile(SALIDA, 'utf8'));
const videos = [...(previo.videos ?? [])];
let publicados = 0;
const avisos = [];
const cambios = [];

for (let i = 0; i < cuerpo.length; i += 1) {
  const fila = i + 2;
  const r = cuerpo[i];
  const codigo = String(r[col['Código']] ?? '').trim();
  if (!codigo) continue;
  const publicado = verdadero(r[col['Publicado']]);
  if (FILA !== null) {
    if (fila !== FILA) continue;
    if (publicado && !FORZAR) {
      avisos.push(`fila ${fila} (${codigo}): ya está publicada; usa --forzar para reprocesarla`);
      continue;
    }
  } else {
    if (!verdadero(r[col['Aprobado Para Publicar']]) || publicado) continue;
  }

  const urlSheet = String(r[col['URL']] ?? '').trim();
  const info = analizarUrl(urlSheet);
  if (!info) {
    avisos.push(`fila ${fila} (${codigo}): la URL no es de YouTube ni de TikTok — ${urlSheet.slice(0, 60)}`);
    continue;
  }
  const plataforma = info.plataforma;
  const plataformaSheet = String(r[col['Plataforma']] ?? '').trim();
  if (plataformaSheet && plataformaSheet.toLowerCase() !== plataforma) {
    avisos.push(`fila ${fila} (${codigo}): la columna Plataforma dice «${plataformaSheet}» pero la URL es ${plataforma}`);
  }

  let videoId = info.videoId;
  let url = info.url;
  if (plataforma === 'tiktok' && !videoId) {
    if (!APLICAR) {
      avisos.push(`fila ${fila} (${codigo}): enlace corto de TikTok; al aplicar se resuelve el id`);
      continue;
    }
    videoId = await resolverTikTokCorto(url);
    if (!videoId) {
      avisos.push(`fila ${fila} (${codigo}): no se pudo resolver el id del enlace corto de TikTok`);
      continue;
    }
  }

  const datos = await oembed(plataforma, url);
  const titulo = String(r[col['Título']] ?? '').trim() || String(datos?.title ?? '').trim();
  if (!titulo) {
    avisos.push(`fila ${fila} (${codigo}): sin título en la hoja y oEmbed no lo trajo`);
    continue;
  }
  const descripcion = String(r[col['Descripción corta']] ?? '').trim();
  const programa = String(r[col['Programa']] ?? '').trim();
  const fecha = aFechaISO(r[col['Fecha']]);
  if (!fecha) avisos.push(`fila ${fila} (${codigo}): la fecha quedará vacía`);
  const miniatura = `/biblioteca/videos/${videoId}-640.webp`;

  const entrada = {
    id: codigo,
    plataforma,
    videoId,
    url,
    titulo,
    descripcion,
    programa,
    fecha,
    publicadoEn: new Date().toISOString(),
    miniatura,
  };

  console.log(
    `— fila ${fila}: ${codigo} · ${plataforma} · ${videoId} · ${fecha || 'sin fecha'}\n  ${titulo.slice(0, 80)}\n  miniatura: ${miniatura}${datos?.thumbnail_url ? ' (oEmbed ok)' : ' (sin oEmbed; se busca en i.ytimg)'}`
  );
  cambios.push({ fila, codigo, entrada, datos });

  if (!APLICAR) continue;

  await mkdir(DIR_IMG, { recursive: true });
  const img = await guardarMiniatura(plataforma, videoId, datos?.thumbnail_url);
  if (!img.ok) avisos.push(`fila ${fila} (${codigo}): no se pudo descargar la miniatura; la tarjeta usará el fondo de la paleta`);

  const pos = videos.findIndex((v) => v.id === codigo);
  const nueva = { ...entrada, miniatura: img.ok ? miniatura : '' };
  // Al reprocesar uno ya publicado se conserva su fecha de publicación original en el portal.
  if (pos >= 0) videos[pos] = { ...nueva, publicadoEn: videos[pos].publicadoEn ?? entrada.publicadoEn };
  else videos.push(nueva);

  await escribir(cuenta, ID, [
    { rango: `'${HOJA}'!I${fila}`, valor: img.ok ? miniatura : '' },
    { rango: `'${HOJA}'!K${fila}`, valor: true },
  ]);
  publicados += 1;
}

if (avisos.length) {
  console.log('\nAvisos:');
  for (const a of avisos) console.log('  ·', a);
}

if (APLICAR) {
  if (publicados > 0) {
    await writeFile(
      SALIDA,
      `${JSON.stringify({ actualizado: new Date().toISOString(), videos }, null, 2)}\n`,
      'utf8'
    );
  }
  console.log(`\n${videos.length} video(s) en src/data/videos.json · ${publicados} publicados ahora · modo APLICAR`);
  if (publicados > 0) console.log('Siguiente paso: npm run build');
} else {
  console.log(
    `\n${cambios.length} por publicar · ${videos.length} ya en videos.json · modo simulación. Correr con --aplicar para escribir.`
  );
}
