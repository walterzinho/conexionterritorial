/**
 * Biblioteca audiovisual del portal: podcast (sincronizados desde AzuraCast por
 * `scripts/sync-podcast.mjs` → `src/data/podcast.json`) y videos propios
 * (pestaña «Videos» del Sheet → `scripts/publicar-videos.mjs` → `src/data/videos.json`).
 *
 * El build lee solo los JSON; ninguna página depende de la red.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import podcastCrudo from '../data/podcast.json';
import videosCrudo from '../data/videos.json';
import portadasEpisodiosCrudo from '../data/portadas-episodios.json';

export interface ProgramaPodcast {
  id: string | number;
  slug: string;
  nombre: string;
  descripcion?: string;
  /** Quién produce el programa (ANUC La Palma / CorpoActúa). */
  produce?: string;
  /** URL o ruta de la portada cuadrada del podcast. */
  arte?: string;
  /** URL del RSS de AzuraCast para el programa. */
  feedUrl?: string;
}

export interface EpisodioPodcast {
  id: string;
  /** Ancla de la fila en /biblioteca/ (`#ep-<slug>`). */
  slug: string;
  /** Slug del programa. */
  programa: string;
  programaNombre: string;
  produce?: string;
  titulo: string;
  descripcion?: string;
  /** Fecha de publicación, ISO (YYYY-MM-DD). */
  fecha: string;
  /** Duración en segundos (si se conoce). */
  duracion?: number | null;
  /** URL del audio (AzuraCast). */
  audio: string;
  /** Arte propio del episodio (640 px, ya descargado a public/) o del programa; si falta se usa la portada local. */
  arte?: string;
  /** Miniatura de 160 px del arte del episodio (para las filas de la lista). */
  arteMini?: string;
  /** true si el episodio trae arte propia subida en AzuraCast (tiene prioridad sobre la portada generada). */
  artePropia?: boolean;
  numero?: number | null;
  temporada?: number | null;
}

export interface VideoBiblioteca {
  id: string;
  plataforma: 'youtube' | 'tiktok';
  videoId: string;
  url: string;
  titulo: string;
  descripcion?: string;
  programa?: string;
  fecha: string;
  /**
   * Fecha en que el video entró al portal (ISO, la escribe `publicar-videos.mjs`). Es la que
   * ordena la biblioteca y la portada, no `fecha` (la del video en YouTube/TikTok), igual que
   * los destacados y «Últimas noticias» van por `publicadoEn` y no por la fecha de la nota.
   */
  publicadoEn?: string;
  /** Ruta local de la miniatura de 640 px URL (la de 320 se deriva con `-320.webp`). */
  miniatura?: string;
}

/** Color de acento por programa (paleta tierra). */
export const COLOR_PROGRAMA: Record<string, string> = {
  'magazin-campesinos-en-accion': '#c08a2e',
  'magazin-region-activa': '#4a5d3a',
};
export const colorDePrograma = (slug: string): string => COLOR_PROGRAMA[slug] ?? '#a63d1f';

/** Portadas locales por programa (respaldo cuando el JSON todavía no trae `arte`). */
export const PORTADA_PROGRAMA: Record<string, { grande: string; mini: string }> = {
  'magazin-campesinos-en-accion': {
    grande: '/biblioteca/portadas/magazin-campesinos-en-accion-640.webp',
    mini: '/biblioteca/portadas/magazin-campesinos-en-accion-160.webp',
  },
  'magazin-region-activa': {
    grande: '/biblioteca/portadas/magazin-region-activa-640.webp',
    mini: '/biblioteca/portadas/magazin-region-activa-160.webp',
  },
};
const PORTADA_DEFECTO = '/biblioteca/portadas/magazin-campesinos-en-accion-640.webp';

/** Portadas generadas por episodio (scripts/portadas-biblioteca.mjs), por slug del episodio. */
interface PortadaEpisodio {
  grande: string;
  mini: string;
  png?: string;
}
const PORTADA_EPISODIO: Record<string, PortadaEpisodio> =
  (portadasEpisodiosCrudo as { portadas?: Record<string, PortadaEpisodio> }).portadas ?? {};

/**
 * Portada grande (tarjetas de destacados) de un episodio: el arte propio que traiga
 * subido en AzuraCast (p. ej. la miniatura hecha en Flow) si existe; si no, la portada
 * generada para el episodio (con su título); si no, la de AzuraCast y en su defecto la del programa.
 */
export const portadaDe = (e: Pick<EpisodioPodcast, 'slug' | 'programa' | 'arte' | 'artePropia'>): string =>
  (e.artePropia && e.arte) ||
  PORTADA_EPISODIO[e.slug]?.grande ||
  e.arte ||
  PORTADA_PROGRAMA[e.programa]?.grande ||
  PORTADA_DEFECTO;

/**
 * Portada ancha (16:9) para las tarjetas grandes de /biblioteca/ y la ficha del episodio.
 * La escribe scripts/og-imagenes.mjs en public/biblioteca/ancha/<slug>.webp (1024×576) a
 * partir de `arte-podcast/<slug>.jpg` (original horizontal de Flow) o, si no hay horizontal,
 * de la cuadrada centrada sobre fondo desenfocado. Devuelve '' si no existe (se usa portadaDe).
 */
export const portadaAnchaDe = (e: Pick<EpisodioPodcast, 'slug'>): string => {
  const ruta = `/biblioteca/ancha/${e.slug}.webp`;
  const abs = path.join(process.cwd(), 'public', ruta);
  if (!existsSync(abs)) return '';
  // Versión por contenido: si se reemplaza la horizontal y se regenera, cambia la URL y
  // el navegador no se queda con la caché vieja (las imágenes se sirven con 30 días).
  const v = createHash('md5').update(readFileSync(abs)).digest('hex').slice(0, 8);
  return `${ruta}?v=${v}`;
};

/**
 * Miniatura (filas de la lista) de un episodio: el arte propio de AzuraCast si existe;
 * si no, la generada para el episodio y luego las de respaldo.
 */
export const miniaturaDe = (e: Pick<EpisodioPodcast, 'slug' | 'programa' | 'arte' | 'arteMini' | 'artePropia'>): string =>
  (e.artePropia && (e.arteMini || e.arte)) ||
  PORTADA_EPISODIO[e.slug]?.mini ||
  e.arteMini ||
  e.arte ||
  PORTADA_PROGRAMA[e.programa]?.mini ||
  PORTADA_DEFECTO;

/** Variante de la miniatura de un video: la ruta del JSON es la de 640 y de ahí salen 320 y 1280. */
export const miniaturaVideo = (v: Pick<VideoBiblioteca, 'miniatura'>, tamano: 320 | 640 | 1280 = 640): string =>
  (v.miniatura ?? '').replace(/-640\.webp$/, `-${tamano}.webp`);

const porFechaDesc = <T extends { fecha?: string }>(lista: T[]): T[] =>
  [...lista].sort((a, b) => String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')));

export interface DatosPodcast {
  actualizado: string | null;
  programas: ProgramaPodcast[];
  episodios: EpisodioPodcast[];
}

/** Podcast de la biblioteca; los episodios siempre vienen de más reciente a más viejo. */
export function getPodcast(): DatosPodcast {
  const crudo = podcastCrudo as DatosPodcast;
  return {
    actualizado: crudo.actualizado ?? null,
    programas: crudo.programas ?? [],
    episodios: porFechaDesc(crudo.episodios ?? []),
  };
}

export interface DatosVideos {
  actualizado: string | null;
  videos: VideoBiblioteca[];
}

/** Videos de la biblioteca: los publicados más recientemente en el portal primero (`publicadoEn`);
 *  si un video viejo no trae `publicadoEn`, se cae a su `fecha` (la del video). */
export function getVideos(): DatosVideos {
  const crudo = videosCrudo as DatosVideos;
  const orden = (v: VideoBiblioteca) => v.publicadoEn ?? v.fecha ?? '';
  return { actualizado: crudo.actualizado ?? null, videos: [...(crudo.videos ?? [])].sort((a, b) => String(orden(b)).localeCompare(String(orden(a)))) };
}

/** Programas que tienen al menos un episodio (para los chips de filtro). */
export function programasConEpisodios(episodios: EpisodioPodcast[]): { slug: string; nombre: string }[] {
  const vistos = new Map<string, { slug: string; nombre: string }>();
  for (const e of episodios) if (!vistos.has(e.programa)) vistos.set(e.programa, { slug: e.programa, nombre: e.programaNombre });
  return [...vistos.values()];
}

/** 3725 → «1:02:05» · 245 → «4:05» · vacío si no hay dato. */
export function formatoDuracion(seg?: number | null): string {
  if (!seg || !Number.isFinite(seg) || seg <= 0) return '';
  const s = Math.round(seg);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h
    ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
    : `${m}:${String(r).padStart(2, '0')}`;
}

/** «2026-12-20» → «20 de diciembre de 2026» (fecha corta en es-CO). */
export function fechaCorta(iso?: string): string {
  if (!iso) return '';
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}
