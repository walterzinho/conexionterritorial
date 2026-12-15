import { getCollection } from 'astro:content';

export interface Nota {
  id: string;
  data: {
    title: string;
    description: string;
    pubDate: Date;
    updatedDate?: Date;
    heroImage?: string;
    heroAlt?: string;
    categoria: string;
    categoriaLabel: string;
    tags: { slug: string; name: string }[];
    destacado: boolean;
    autor: string;
    wpId?: number;
    wpUrl?: string;
  };
  body?: string;
}

/** Secciones de opinión: no entran a Últimas noticias, destacados ni al ticker. */
export const CATEGORIAS_OPINION = ['opinion', 'editorial'];
export const esOpinion = (categoria: string) => CATEGORIAS_OPINION.includes(categoria);

/** Todas las notas, de la más reciente a la más antigua. */
export async function getNotas(): Promise<Nota[]> {
  const notas = (await getCollection('noticias')) as unknown as Nota[];
  return notas.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

/** Ruta pública con la misma estructura de WordPress: /YYYY/MM/DD/slug/ */
export function urlNota(nota: Nota): string {
  const d = nota.data.pubDate;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `/${d.getFullYear()}/${mm}/${dd}/${nota.id}/`;
}

export const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function fechaLarga(d: Date): string {
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

export function fechaCorta(d: Date): string {
  return d.toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Forma plana que consumen las tarjetas y el panel de destacados. */
export function aTarjeta(nota: Nota) {
  return {
    href: urlNota(nota),
    title: nota.data.title,
    description: nota.data.description,
    image: nota.data.heroImage,
    imageAlt: nota.data.heroAlt,
    categoriaLabel: nota.data.categoriaLabel,
    categoriaSlug: nota.data.categoria,
    fecha: nota.data.pubDate,
    autor: nota.data.autor,
  };
}

/**
 * srcset de una portada local: los WebP se generan en tres anchos (480, 900 y 1400).
 * Devuelve undefined si la URL no es un WebP local (p. ej. una imagen remota).
 */
export function srcsetDe(url?: string): string | undefined {
  if (!url || !url.endsWith('.webp') || /-(480|900)\.webp$/.test(url)) return undefined;
  const base = url.replace(/\.webp$/, '');
  return `${base}-480.webp 480w, ${base}-900.webp 900w, ${url} 1400w`;
}

/** Destacadas primero; si hay menos de `n`, completa con las más recientes. */
export async function getDestacadas(n = 5): Promise<Nota[]> {
  const notas = await getNotas();
  const marcadas = notas.filter((p) => p.data.destacado);
  const resto = notas.filter((p) => !p.data.destacado && !esOpinion(p.data.categoria));
  return [...marcadas, ...resto].slice(0, n);
}

export function agruparPorAnioMes(notas: Nota[]) {
  const mapa = new Map<number, Map<number, Nota[]>>();
  for (const n of notas) {
    const y = n.data.pubDate.getFullYear();
    const m = n.data.pubDate.getMonth();
    if (!mapa.has(y)) mapa.set(y, new Map());
    const meses = mapa.get(y)!;
    if (!meses.has(m)) meses.set(m, []);
    meses.get(m)!.push(n);
  }
  return [...mapa.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([anio, meses]) => ({
      anio,
      total: [...meses.values()].reduce((t, l) => t + l.length, 0),
      meses: [...meses.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([mes, lista]) => ({ mes, nombre: MESES[mes], total: lista.length, notas: lista })),
    }));
}
