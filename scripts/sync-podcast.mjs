#!/usr/bin/env node
/**
 * Sincroniza los podcast de AzuraCast con `src/data/podcast.json` (Biblioteca audiovisual).
 *
 *   npm run podcast            # o: node scripts/sync-podcast.mjs
 *   node scripts/sync-podcast.mjs --sin-arte   # no vuelve a descargar arte que ya está en disco
 *
 * Lee la API pública de AzuraCast (sin llave):
 *   /api/station/<shortcode>/public/podcasts          → lista de podcast visibles
 *   /api/station/1/public/podcast/<id>/episodes       → episodios (links.episodes del podcast)
 * El audio se reproduce directo desde `links.download` del episodio (audio/mpeg con Range).
 * El arte de cada episodio (si es propio) se descarga y se guarda local en WebP de 640 y 160 px
 * dentro de `public/biblioteca/podcast/`; si no hay arte propio se usan las portadas locales.
 *
 * Al final lee el RSS de cada podcast y deja avisos de lo que conviene completar en AzuraCast
 * (link, descripción, categoría, arte, número de episodio, descripción y título de cada episodio).
 *
 * Si la red falla se conserva el JSON anterior y se avisa (nunca rompe el build).
 */
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const BASE = 'https://emisora.vocescampesinas.co';
const ESTACION = 'vocescampesinas';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SALIDA = path.join(RAIZ, 'src/data/podcast.json');
const DIR_ARTE = path.join(RAIZ, 'public/biblioteca/podcast');
const META_ARTE = path.join(DIR_ARTE, 'arte.json');
const SIN_ARTE = process.argv.includes('--sin-arte');
const UA = 'Mozilla/5.0 (compatible; VocesCampesinasBiblioteca/1.0)';

/** Nombres canónicos de los programas (el título del podcast en AzuraCast puede variar). */
const NOMBRE_CANONICO = {
  'magazin-campesinos-en-accion': 'Magazín Campesinos en Acción',
  'magazin-region-activa': 'Magazín Región Activa',
};

const normal = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const slugify = (s) =>
  normal(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 70);

/** Slug del programa a partir del título/descripción del podcast de AzuraCast. */
function slugDePrograma(pod) {
  const texto = normal(`${pod.title ?? ''} ${pod.description ?? ''}`);
  if (texto.includes('campesinos') && texto.includes('accion')) return 'magazin-campesinos-en-accion';
  if (texto.includes('region activa')) return 'magazin-region-activa';
  return slugify(pod.title ?? '') || `programa-${String(pod.id ?? '').slice(0, 8)}`;
}

/**
 * En AzuraCast muchos episodios llevan cola de SEO en el título
 * («… - Magazín Región Activa - www.VocesCampesinas.co»). En el portal se muestra y se usa
 * para el slug solo el título limpio, así las direcciones /biblioteca/<slug>/ no cambian
 * cuando esa cola se agrega o se quita en AzuraCast. El feed no se toca: Spotify y YouTube
 * siguen viendo el título completo con su cola.
 */
const limpiarTitulo = (titulo, programa) => {
  const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let t = String(titulo ?? '').trim();
  let previo;
  do {
    previo = t;
    t = t.replace(/\s*[-–—|]\s*(?:www\.)?vocescampesinas\.co\S*.*$/i, '').trim();
    if (programa) t = t.replace(new RegExp(`\\s*[-–—|]\\s*${esc(programa)}\\s*$`, 'i'), '').trim();
  } while (t !== previo && t.length > 2);
  return t || String(titulo ?? '').trim();
};

/** Marca de tiempo Unix → fecha local de Colombia (AAAA-MM-DD). */
function fechaBogota(unix) {
  const n = Number(unix);
  if (!Number.isFinite(n) || n <= 0) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(n * 1000));
}

/** Medidas de los artes ya descargados (para poder revisar sin volver a bajarlos con --sin-arte). */
let metaArte = {};
try {
  metaArte = JSON.parse(await readFile(META_ARTE, 'utf8'));
} catch {
  /* aún no hay arte.json */
}

async function json(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return await r.json();
}

/** Sello del arte en AzuraCast (…/art-1798596614.jpg → «1798596614»): versiona la URL y rompe la caché. */
const selloDe = (url) => {
  const m = String(url ?? '').match(/art-(\d+)\./);
  return m ? m[1] : '';
};

/** Descarga un arte (jpg/png/…) y lo deja en WebP de 640 y 160 px. Devuelve rutas públicas. */
async function guardarArte(url, nombreBase) {
  const destino640 = path.join(DIR_ARTE, `${nombreBase}-640.webp`);
  const destino160 = path.join(DIR_ARTE, `${nombreBase}-160.webp`);
  const sello = selloDe(url);
  const q = sello ? `?v=${sello}` : '';
  if (SIN_ARTE) {
    try {
      await stat(destino640);
      const m = metaArte[nombreBase] ?? {};
      return {
        arte: `/biblioteca/podcast/${nombreBase}-640.webp${q}`,
        arteMini: `/biblioteca/podcast/${nombreBase}-160.webp${q}`,
        nueva: false,
        ancho: m.ancho ?? null,
        alto: m.alto ?? null,
        bytes: m.bytes ?? null,
      };
    } catch {
      /* no existe: se descarga igual */
    }
  }
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`arte ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  const meta = await sharp(buf).metadata();
  await mkdir(DIR_ARTE, { recursive: true });
  const maestro = await sharp(buf).rotate().resize({ width: 1200, withoutEnlargement: true }).toBuffer();
  await sharp(maestro).resize({ width: 640 }).webp({ quality: 82 }).toFile(destino640);
  await sharp(maestro).resize({ width: 160 }).webp({ quality: 80 }).toFile(destino160);
  metaArte[nombreBase] = { ancho: meta.width ?? null, alto: meta.height ?? null, bytes: buf.length, sello };
  await writeFile(META_ARTE, `${JSON.stringify(metaArte, null, 2)}
`, 'utf8');
  return {
    arte: `/biblioteca/podcast/${nombreBase}-640.webp${q}`,
    arteMini: `/biblioteca/podcast/${nombreBase}-160.webp${q}`,
    nueva: true,
    ancho: meta.width ?? null,
    alto: meta.height ?? null,
    bytes: buf.length,
  };
}

// ── Revisión del RSS ─────────────────────────────────────────────────────────
const dec = (t) =>
  String(t ?? '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
const saca = (xml, re) => {
  const m = xml.match(re);
  return m ? dec(m[1]).trim() : '';
};

/** Lee el RSS de AzuraCast y devuelve una lista de avisos para completar en el panel. */
async function revisarFeed(info) {
  const avisos = [];
  let xml;
  try {
    const r = await fetch(info.feedUrl, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error(String(r.status));
    xml = await r.text();
  } catch (e) {
    return [`no se pudo leer el feed (${e.message})`];
  }
  const canal = xml.split(/<item[\s>]/)[0] ?? '';
  const items = xml.split(/<item[\s>]/).slice(1);

  if (!saca(canal, /<link>([\s\S]*?)<\/link>/))
    avisos.push('sitio web (link) vacío: ponlo en «Sitio web» del podcast (Spotify lo muestra)');
  const titulo = saca(canal, /<title>([\s\S]*?)<\/title>/);
  if (/podcast/i.test(titulo))
    avisos.push(`título del podcast «${titulo}»: quita la palabra «Podcast» (es el nombre que se ve en Spotify y YouTube)`);
  const desc = saca(canal, /<description>([\s\S]*?)<\/description>/);
  if (desc.length < 120)
    avisos.push(`descripción del podcast muy corta (${desc.length} caracteres): escribe 2–4 frases para Spotify/YouTube`);
  if (/Personal Journals|>\s*Relationships</i.test(canal))
    avisos.push(
      /personal journals/i.test(canal)
        ? 'categoría «Diarios personales»: cámbiala a «Sociedad y cultura» o «Noticias»'
        : 'categoría «Relaciones»: cámbiala a «Sociedad y cultura», «Artes» o «Noticias»'
    );
  if (!/<itunes:email>[^<]+<\/itunes:email>/.test(canal))
    avisos.push('falta el correo del dueño (Spotify y YouTube mandan ahí el código)');
  if (!info.hasCustomArt) {
    avisos.push('el podcast no tiene arte propio: súbelo en el podcast (no solo en el episodio)');
  } else if (info.arteInfo?.ancho) {
    const a = info.arteInfo;
    const mal = [];
    if (a.ancho !== a.alto) mal.push('no es cuadrado');
    if (a.ancho < 1400) mal.push('mide menos de 1400 px');
    if (a.ancho > 3000) mal.push('pasa de 3000 px (Apple pide máximo 3000)');
    if (a.bytes > 512 * 1024) mal.push(`pesa ${Math.round(a.bytes / 1024)} KB (Apple pide menos de 512 KB)`);
    if (mal.length) avisos.push(`arte del podcast (${a.ancho}×${a.alto} px): ${mal.join(', ')}`);
  }

  const serial = /<itunes:type>\s*serial\s*<\/itunes:type>/.test(canal);
  const sinNumero = [];
  for (const it of items) {
    const t = saca(it, /<title>([\s\S]*?)<\/title>/) || '(sin título)';
    const d = saca(it, /<description>([\s\S]*?)<\/description>/);
    const num = Number(saca(it, /<itunes:episode>([\s\S]*?)<\/itunes:episode>/) || NaN);
    if (!(num > 0)) sinNumero.push(t);
    if (d.length < 80) avisos.push(`«${t}»: descripción de episodio muy corta (${d.length} caracteres; escribe 50–100 palabras)`);
    if (t.length < 25) avisos.push(`«${t}»: título de ${t.length} caracteres; conviene un título con el tema (50–70)`);
    if (!/<enclosure[^>]+url="/.test(it)) avisos.push(`«${t}»: sin archivo de audio (enclosure)`);
    if (!/<itunes:duration>/.test(it)) avisos.push(`«${t}»: sin duración`);
  }
  if (serial && sinNumero.length)
    avisos.push(`tipo serial (AzuraCast no lo deja cambiar): numera los episodios (1, 2, 3…) — faltan: ${sinNumero.map((x) => `«${x}»`).join(', ')}`);
  else if (serial && items.length)
    avisos.push('tipo serial (fijo en AzuraCast): Apple Podcasts los mostrará del más antiguo al más nuevo');
  return avisos;
}

// ─────────────────────────────────────────────────────────────────────────────
let previo = { actualizado: null, programas: [], episodios: [] };
try {
  previo = JSON.parse(await readFile(SALIDA, 'utf8'));
} catch {
  /* sin JSON previo: se crea */
}

let podcasts;
try {
  podcasts = await json(`${BASE}/api/station/${ESTACION}/public/podcasts`);
} catch (e) {
  console.error(`No se pudo consultar AzuraCast (${e.message}). Se conserva el podcast.json anterior.`);
  process.exit(1);
}

const programas = [];
const episodios = [];
const usados = new Set();
const paraRevisar = [];
let artesNuevas = 0;

for (const pod of Array.isArray(podcasts) ? podcasts : []) {
  if (pod.is_published === false || pod.is_enabled === false) continue;
  const slug = slugDePrograma(pod);
  const nombre = NOMBRE_CANONICO[slug] ?? String(pod.title ?? '').trim();
  const produce = String(pod.author ?? '').trim();
  const feedUrl = String(pod.links?.public_feed ?? `${BASE}/public/${ESTACION}/podcast/${pod.id}/feed`).replace(
    '/public/1/',
    `/public/${ESTACION}/`
  );

  // Arte propio del podcast (se usa para episodios que no tengan arte propio)
  let artePod = null;
  if (pod.has_custom_art && pod.art) {
    try {
      const a = await guardarArte(pod.art, `programa-${slug}`);
      artePod = a;
      if (a.nueva) artesNuevas += 1;
    } catch {
      /* se intenta luego por episodio */
    }
  }

  programas.push({
    id: pod.id,
    slug,
    nombre,
    descripcion: String(pod.description ?? '').trim(),
    produce,
    arte: artePod?.arte ?? '',
    feedUrl,
  });
  paraRevisar.push({ nombre, feedUrl, hasCustomArt: !!pod.has_custom_art, arteInfo: artePod });

  const urlEps = pod.links?.episodes ?? `${BASE}/api/station/1/public/podcast/${pod.id}/episodes`;
  let eps = [];
  try {
    eps = await json(urlEps);
  } catch (e) {
    console.error(`  aviso: no se pudieron leer los episodios de «${nombre}» (${e.message})`);
  }

  for (const ep of Array.isArray(eps) ? eps : []) {
    if (ep.is_published === false) continue;
    const titulo = String(ep.title ?? '').trim();
    if (!titulo) continue;
    const tituloPortal = limpiarTitulo(titulo, nombre);

    let slugEp = slugify(tituloPortal) || `ep-${String(ep.id).slice(0, 8)}`;
    if (usados.has(slugEp)) slugEp = `${slugEp}-${String(ep.id).slice(0, 6)}`;
    usados.add(slugEp);

    const unix = ep.publish_at || ep.created_at || 0;
    let artePropia = false;
    let arte = artePod?.arte ?? '';
    let arteMini = artePod?.arteMini ?? '';
    if (ep.has_custom_art && ep.art) {
      try {
        const a = await guardarArte(ep.art, String(ep.id));
        arte = a.arte;
        arteMini = a.arteMini;
        artePropia = true;
        if (a.nueva) artesNuevas += 1;
      } catch (e) {
        console.error(`  aviso: arte de «${titulo}» no se pudo descargar (${e.message})`);
      }
    }

    const media = ep.media ?? {};
    episodios.push({
      id: String(ep.id),
      slug: slugEp,
      programa: slug,
      programaNombre: nombre,
      produce,
      titulo: tituloPortal,
      descripcion: String(ep.description || ep.description_short || '').trim(),
      fecha: fechaBogota(unix),
      duracion: Number(media.length) > 0 ? Math.round(Number(media.length)) : null,
      audio: String(ep.links?.download ?? ''),
      arte,
      arteMini,
      artePropia,
      numero: Number(ep.episode_number) > 0 ? Number(ep.episode_number) : null,
      temporada: Number(ep.season_number) > 0 ? Number(ep.season_number) : null,
      _unix: Number(unix) || 0,
    });
  }
}

if (!Array.isArray(podcasts) || (!programas.length && previo.programas?.length)) {
  console.error('AzuraCast no devolvió podcasts; se conserva el podcast.json anterior.');
  process.exit(1);
}

// Más recientes primero (por marca de tiempo real; la fecha sola puede empatar).
episodios.sort((a, b) => b._unix - a._unix || a.titulo.localeCompare(b.titulo, 'es'));
const salida = {
  actualizado: new Date().toISOString(),
  programas,
  episodios: episodios.map(({ _unix, ...e }) => e),
};

await writeFile(SALIDA, `${JSON.stringify(salida, null, 2)}\n`, 'utf8');

console.log(`podcast: ${programas.length} · episodios: ${episodios.length} · arte descargada: ${artesNuevas}`);
for (const p of programas) console.log(`  · ${p.nombre} — ${p.produce || 'sin productor'} — feed: ${p.feedUrl}`);
for (const e of salida.episodios) {
  const dur = e.duracion ? `${Math.floor(e.duracion / 60)}:${String(e.duracion % 60).padStart(2, '0')}` : '—';
  console.log(`  - [${e.fecha}] ${e.programaNombre}: «${e.titulo}» (${dur}) → /biblioteca/#ep-${e.slug}`);
  if (!e.audio) console.log('      aviso: sin URL de descarga/audio');
}
console.log('\nRevisión del feed (lo que se puede completar en AzuraCast):');
let totalAvisos = 0;
for (const info of paraRevisar) {
  const avisos = await revisarFeed(info);
  if (!avisos.length) {
    console.log(`  ✓ ${info.nombre}: feed en orden`);
    continue;
  }
  console.log(`  ${info.nombre}: ${avisos.length} aviso(s)`);
  for (const a of avisos) console.log(`    · ${a}`);
  totalAvisos += avisos.length;
}
if (totalAvisos) console.log('  (Son sugerencias: el feed ya es válido y el portal funciona igual.)');
console.log('\nSiguiente paso: npm run build');
