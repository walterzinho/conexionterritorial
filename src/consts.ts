// ConexiónTerritorial - Voces Campesinas
import taxo from './data/taxonomias.json';

export const SITE_TITLE = 'ConexiónTerritorial';
export const SITE_DESCRIPTION =
  'Portal de noticias y programación de Voces Campesinas — La Emisora Digital del Campo Colombiano';
export const SITE_URL = 'https://portal.vocescampesinas.co';
export const STREAM_URL = 'https://emisora.vocescampesinas.co/listen/vocescampesinas/radio.mp3';
export const NOWPLAYING_API = 'https://emisora.vocescampesinas.co/api/nowplaying/vocescampesinas';
export const SLOGAN_PRIMARY = 'El Campo Nos Une';
export const SLOGAN_SECONDARY = 'La Emisora Digital del Campo Colombiano';

// Datos de la emisión en curso (barra de escucha en vivo v1).
export interface ProgramacionActual {
  name: string | null;
  starts_at: string | null;
  ends_at: string | null;
}

// TODO: contrato Backend — GET programacion/actual { name, starts_at, ends_at }
export const PROGRAMACION_ACTUAL: ProgramacionActual = {
  name: 'Voces Campesinas — El Campo Nos Une',
  starts_at: null,
  ends_at: null,
};

export const SOCIAL = {
  facebook: 'https://facebook.com/vocescampesinas',
  instagram: 'https://instagram.com/vocescampesinas',
  youtube: 'https://youtube.com/@vocescampesinas',
  tiktok: 'https://tiktok.com/@vocescampesinas',
};

/** Paleta de acentos; se rota por categoría para que cada una tenga color propio. */
const PALETA = [
  '#1a6b3c', // verde
  '#8B5E3C', // tierra
  '#2563eb', // azul
  '#059669', // esmeralda
  '#7c3aed', // morado
  '#d97706', // ámbar
  '#dc2626', // rojo
  '#0e7490', // petróleo
  '#166534', // bosque
  '#9a3412', // terracota
];

export interface Categoria {
  slug: string;
  label: string;
  count: number;
  color: string;
}

/** Categorías reales del portal (generadas desde WordPress por scripts/import-wp.mjs). */
export const CATEGORIES: Categoria[] = taxo.categorias.map((c, i) => ({
  ...c,
  color: PALETA[i % PALETA.length],
}));

export const ETIQUETAS: { slug: string; label: string; count: number }[] = taxo.etiquetas;

export const TAXONOMIA_GENERADA = taxo.generado;

export const NAV_ITEMS = [
  { href: '/', label: 'Inicio' },
  { href: '/noticias', label: 'Noticias' },
  { href: '/category/deporte/', label: 'Deporte' },
  { href: '/programacion', label: 'Programación' },
  { href: '/archivo', label: 'Archivo' },
  { href: '/about', label: 'Quiénes Somos' },
  { href: '/contacto', label: 'Contacto' },
] as const;

export const FRANJAS_MUSICALES = [
  { nombre: 'Alborada Campesina', hora: '05:00 - 06:00', desc: 'Música campesina para empezar el día' },
  { nombre: 'Tardes Campesinas', hora: '17:00 - 18:00', desc: 'Tarde musical en el campo colombiano' },
];

/** Slug de categoría → color, para badges. */
export function colorDeCategoria(slug: string): string {
  return CATEGORIES.find((c) => c.slug === slug)?.color ?? '#1a6b3c';
}
