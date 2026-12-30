import { getCollection } from 'astro:content';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RAIZ_PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));

export interface Nota {
  id: string;
  data: {
    title: string;
    description: string;
    pubDate: Date;
    /** Fecha en que la nota se publicó en el portal (los destacados se ordenan por esta). */
    publicadoEn?: Date;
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

/**
 * Momentos: se ordenan por fecha de publicación, no por la fecha del momento (la foto).
 * La publicación va marcada por el Código correlativo de la hoja (VOCES-MOM-004 → 001:
 * el último publicado queda primero); en empate manda `pubDate` descendente.
 */
export function ordenMomentos<T extends { data: { codigoSheet?: string; pubDate: Date } }>(lista: T[]): T[] {
  const consecutivo = (m: T) => Number(String(m.data.codigoSheet ?? '').match(/(\d+)\s*$/)?.[1] ?? 0);
  return [...lista].sort(
    (a, b) => consecutivo(b) - consecutivo(a) || b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
  );
}

/** Todas las notas, de la más reciente a la más antigua. */
export async function getNotas(): Promise<Nota[]> {
  const notas = (await getCollection('noticias')) as unknown as Nota[];
  return notas.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

/**
 * Fecha real de publicación en el portal: `publicadoEn` (cuando la nota entró al sitio) o, si
 * el archivo no lo trae, `pubDate`. Sirve para destacados y para «Últimas noticias», que así
 * se van corriendo con lo último publicado aunque la nota sea de una fecha vieja.
 */
export const fechaPublicacion = (n: { data: { publicadoEn?: Date; pubDate: Date } }): number =>
  (n.data.publicadoEn ?? n.data.pubDate).getTime();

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
 * Solo entran las variantes que existen en `public/`: una portada de menos de 480 px
 * (p. ej. la foto de El Tejo, 355×200, venida de WordPress) no tiene `-480`/`-900`
 * porque `scripts/variantes.mjs` no amplía imágenes, y listarlas igual dejaba 13 tarjetas
 * del sitio con la imagen rota (srcset → 404). Sin variantes devuelve undefined y la
 * plantilla cae a la portada original. También undefined para URLs remotas.
 */
export function srcsetDe(url?: string): string | undefined {
  if (!url || !url.startsWith('/') || !url.endsWith('.webp') || /-(480|900)\.webp$/.test(url)) {
    return undefined;
  }
  const base = url.replace(/\.webp$/, '');
  const partes: string[] = [];
  for (const w of [480, 900] as const) {
    const candidato = `${base}-${w}.webp`;
    if (existsSync(path.join(RAIZ_PUBLIC, candidato))) partes.push(`${candidato} ${w}w`);
  }
  if (!partes.length) return undefined;
  return [...partes, `${url} 1400w`].join(', ');
}

/**
 * Franja de destacados de portada. La marca del Sheet (`destacado`) puede cubrir más notas de
 * las que caben en la franja: mandan las `n` (5) **publicadas más recientemente en el portal**
 * (`publicadoEn`, la fecha en que entraron al sitio), no las de `pubDate` más nueva (esa es la
 * fecha de la nota y puede ser vieja, p. ej. una nota de noviembre publicada en diciembre).
 * Si un archivo no trae `publicadoEn`, se usa `pubDate`. Si sobran casillas, se completan con
 * las notas no marcadas más recientes (nunca editoriales ni opinión).
 */
export async function getDestacadas(n = 5): Promise<Nota[]> {
  const notas = await getNotas();
  const marcadas = notas
    .filter((p) => p.data.destacado)
    .sort((a, b) => fechaPublicacion(b) - fechaPublicacion(a))
    .slice(0, n);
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
