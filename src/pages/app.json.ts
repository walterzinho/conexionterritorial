import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE_URL } from '../consts';
import { getNotas, getDestacadas, urlNota, esOpinion, fechaPublicacion, ordenMomentos } from '../lib/posts';
import { getVideos } from '../lib/biblioteca';
import mercados from '../data/mercados.json';
import precios from '../data/precios.json';

/**
 * Feed de la app PWA (app.vocescampesinas.co).
 *
 *   GET /app.json
 *
 * Reúne en una sola respuesta lo que la app muestra fuera del aire:
 *   - destacados: la misma franja de 5 notas de la portada (getDestacadas)
 *   - ultimas:    8 notas no destacadas, por fecha de publicación en el portal
 *   - videos:     la hoja «Videos» (videos.json)
 *   - indicadores / precios / semanaPrecios: las piezas del ticker (mercados y SIPSA/DANE)
 *
 * Todo con URLs absolutas contra SITE_URL para que la app no tenga que resolver rutas.
 * Se regenera en cada build del portal (igual que la portada).
 */

/** Productos que viajan en el ticker; los mismos nombres de `Ticker.astro`. */
const PRODUCTOS_TICKER = [
  'Papa parda pastusa',
  'Plátano hartón verde',
  'Tomate chonto',
  'Arroz de primera',
  'Huevo rojo A',
];

const absoluta = (ruta?: string | null): string | null => {
  if (!ruta) return null;
  return /^https?:\/\//i.test(ruta) ? ruta : `${SITE_URL}${ruta.startsWith('/') ? '' : '/'}${ruta}`;
};

const nota = (n: Awaited<ReturnType<typeof getNotas>>[number]) => ({
  t: n.data.title,
  d: n.data.description,
  u: `${SITE_URL}${urlNota(n)}`,
  c: n.data.categoriaLabel,
  f: n.data.pubDate.toISOString().slice(0, 10),
  img: absoluta(n.data.heroImage),
  imgAlt: n.data.heroAlt ?? n.data.title,
});

export const GET: APIRoute = async () => {
  const todas = await getNotas();
  const destacadas = await getDestacadas(5);
  const idsDestacados = new Set(destacadas.map((n) => n.id));

  const ultimas = todas
    .filter((n) => !esOpinion(n.data.categoria) && !idsDestacados.has(n.id))
    .sort((a, b) => fechaPublicacion(b) - fechaPublicacion(a))
    .slice(0, 8);

  const { videos } = getVideos();

  // Último momento (foto propia) y último personaje publicado: para la pestaña Noticias de la app.
  // Mismos criterios que el portal: momentos por fecha de publicación (código correlativo de la hoja,
  // ordenMomentos) y personajes por pubDate descendente; los videos ya llegan de getVideos()
  // ordenados por publicación (código VID).
  const momentos = ordenMomentos(await getCollection('momentos')).slice(0, 1).map((m) => ({
    t: m.data.title,
    d: m.data.description,
    u: `${SITE_URL}/momentos/${m.id}/`,
    img: absoluta(m.data.heroImage),
    imgAlt: m.data.heroAlt ?? m.data.title,
    lugar: m.data.lugar ?? '',
    f: m.data.pubDate.toISOString().slice(0, 10),
  }));
  const personajes = (await getCollection('personajes'))
    .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf())
    .slice(0, 1)
    .map((p) => ({
      t: p.data.title,
      d: p.data.description,
      u: `${SITE_URL}/personajes/${p.id}/`,
      img: absoluta(p.data.heroImage),
      imgAlt: p.data.heroAlt ?? p.data.title,
      oficio: p.data.oficio ?? '',
      municipio: p.data.municipio ?? '',
      f: p.data.pubDate.toISOString().slice(0, 10),
    }));

  type Mercado = { id: string; nombre: string; cop: number | null; unidad: string; variacion: number };
  const indicadores = ((mercados.items ?? []) as Mercado[])
    .filter((m) => typeof m.cop === 'number')
    .map((m) => ({ id: m.id, nombre: m.nombre, cop: m.cop, unidad: m.unidad, variacion: m.variacion }));

  type Precio = { producto: string; valor: string; unidad: string; tendencia?: string };
  const listaPrecios = (precios.items ?? []) as Precio[];
  const listaTicker = [
    ...PRODUCTOS_TICKER.map((nombre) => listaPrecios.find((x) => x.producto === nombre)).filter(Boolean),
    ...listaPrecios.filter((x) => !PRODUCTOS_TICKER.includes(x.producto)),
  ].slice(0, 5) as Precio[];
  const preciosTicker = listaTicker.map((x) => ({
    producto: x.producto,
    valor: x.valor,
    unidad: x.unidad ?? '',
    tendencia: x.tendencia ?? '',
  }));

  const cuerpo = {
    actualizado: new Date().toISOString(),
    destacados: destacadas.map(nota),
    ultimas: ultimas.map(nota),
    videos: videos.map((v) => ({
      id: v.id,
      videoId: v.videoId,
      plataforma: v.plataforma,
      titulo: v.titulo,
      descripcion: v.descripcion ?? '',
      programa: v.programa ?? '',
      fecha: v.fecha,
      publicadoEn: v.publicadoEn ?? '',
      url: v.url,
      miniatura: absoluta(v.miniatura),
    })),
    momentos,
    personajes,
    indicadores,
    precios: preciosTicker,
    semanaPrecios: precios.semana ?? '',
  };

  return new Response(JSON.stringify(cuerpo), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
    },
  });
};
