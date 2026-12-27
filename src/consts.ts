// ConexiónTerritorial - Voces Campesinas
import taxo from './data/taxonomias.json';

export const SITE_TITLE = 'Conexión Territorial';
export const SITE_NOMBRE_COMPLETO = 'Portal de Noticias Conexión Territorial';
export const SLOGAN_PORTAL = 'Noticias e Información del Campo, Para el Campo';
export const MEDIO = 'Voces Campesinas';
export const SITE_DESCRIPTION = `${SLOGAN_PORTAL}. Portal de noticias de Voces Campesinas, la emisora digital del campo colombiano.`;
export const CREDITOS = {
  desarrollo: 'Poporo Design',
  copyright: (anio: number) =>
    `© ${anio} Voces Campesinas · Conexión Territorial. Todos los derechos reservados.`,
};
export const SITE_URL = 'https://www.vocescampesinas.co';
export const STREAM_URL = 'https://emisora.vocescampesinas.co/listen/vocescampesinas/radio.mp3';
/**
 * Google Analytics 4 (G-…). Vacío = el portal no carga ningún script de medición.
 * Con ID, Google Analytics SOLO se carga si la persona acepta el aviso de analítica
 * (clave `vc-analitica` en localStorage; ver AvisoAnalitica.astro y BaseLayout.astro).
 */
export const GA_ID = 'G-EWTLB24TX1';

/**
 * Analítica liviana propia (Umami en el VPS). Con `src` e `id` vacíos no se carga nada.
 * Ejemplo cuando se instale: { src: 'https://analitica.vocescampesinas.co/script.js', id: 'xxxxxxxx-…' }
 */
export const UMAMI = { src: '', id: '' };

/** Redes oficiales de la emisora para el JSON-LD (sameAs). Vacío = no se publican. */
export const REDES: { nombre: string; url: string }[] = [];
export const IMAGEN_MUSICA = '/programacion/musica.jpg';
export const NOWPLAYING_API = 'https://emisora.vocescampesinas.co/api/nowplaying/vocescampesinas';
export const SLOGAN_PRIMARY = 'El Campo Nos Une';

/**
 * Cabecera (masthead): las cuatro líneas de la marca, de arriba abajo.
 * La 2 es la que destaca; la 4 es el crédito pequeño.
 */
export const MASTHEAD = {
  linea1: 'Emisora Digital Voces Campesinas',
  linea2: SITE_NOMBRE_COMPLETO,
  linea3: SLOGAN_PORTAL,
  linea4: 'Un proyecto de Voces Campesinas - Poporo Design',
};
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

/**
 * Canales de la emisora (página «Dónde escucharnos»). Vacío (`url: ''`)
 * = el canal se omite hasta que exista. Cuando los podcasts se reclamen en
 * Spotify y Apple Podcasts, se agregan aquí sus URLs.
 */
export interface Canal {
  nombre: string;
  texto: string;
  url: string;
  /** Solo para los enlaces que salen del portal (todos menos la señal en vivo). */
  externo?: boolean;
}
export const CANALES: Canal[] = [
  { nombre: 'Señal en vivo', texto: 'La emisora suena 24 horas: escúchala aquí mismo.', url: STREAM_URL },
  { nombre: 'YouTube', texto: 'Videos y programas del canal de la emisora.', url: SOCIAL.youtube, externo: true },
  { nombre: 'TikTok', texto: 'Los videos cortos del campo colombiano.', url: SOCIAL.tiktok, externo: true },
  { nombre: 'Facebook', texto: 'Publicaciones y transmisiones en vivo.', url: SOCIAL.facebook, externo: true },
  { nombre: 'Instagram', texto: 'Fotos y novedades de la emisora.', url: SOCIAL.instagram, externo: true },
  // Pendientes de que existan los shows:
  // { nombre: 'Spotify', texto: 'Los dos magazines en Spotify.', url: 'https://open.spotify.com/show/…', externo: true },
  // { nombre: 'Apple Podcasts', texto: 'Los dos magazines en Apple Podcasts.', url: 'https://podcasts.apple.com/…', externo: true },
];

/**
 * Canales de contacto. Deja en null lo que no exista: la página omite la fila
 * en lugar de mostrar un dato de relleno.
 */
export const CONTACTO = {
  correo: 'emisora@vocescampesinas.co',
  whatsapp: null as string | null,
  telefono: null as string | null,
  ciudad: 'La Palma, Cundinamarca',
};

/**
 * Datos legales del titular del portal y de la emisora. Única fuente del aviso
 * legal y del pie de página: si cambian, se cambian aquí.
 */
export const LEGAL = {
  titular: 'Walter Jairzinho Sosa',
  domicilio: 'La Palma, Cundinamarca, Colombia',
  correo: CONTACTO.correo,
  sitio: 'https://www.vocescampesinas.co',
  finalidad: 'Medio de comunicación: emisora digital y portal de noticias.',
  actualizado: 'diciembre de 2026',
};

/** Paleta de acentos; se rota por categoría para que cada una tenga color propio. */
const PALETA = [
  '#a63d1f', // terracota
  '#7a5230', // café
  '#4a5d3a', // oliva
  '#c08a2e', // ocre
  '#7f2d16', // vino
  '#6b7f4a', // verde seco
  '#46586b', // pizarra
  '#b9834d', // arcilla
  '#a8752a', // mostaza
  '#6b615a', // gris cálido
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
  {
    href: '/noticias',
    label: 'Noticias',
    children: [
      { href: '/noticias', label: 'Todas las noticias' },
      { href: '/personajes', label: 'Personajes' },
      { href: '/archivo', label: 'Archivo' },
      { href: '/indicadores', label: 'Indicadores' },
    ],
  },
  { href: '/momentos', label: 'Momentos' },
  { href: '/editorial', label: 'Editorial' },
  { href: '/opinion', label: 'Opinión' },
  {
    href: '/quienes-somos',
    label: 'Emisora',
    children: [
      { href: '/donde-escucharnos', label: 'Dónde escucharnos' },
      { href: '/biblioteca', label: 'Biblioteca audiovisual' },
      { href: '/quienes-somos', label: 'Quiénes somos' },
      { href: '/programacion', label: 'Programación' },
      { href: '/equipo', label: 'Equipo' },
      { href: '/aviso-legal', label: 'Aviso legal y privacidad' },
    ],
  },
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
