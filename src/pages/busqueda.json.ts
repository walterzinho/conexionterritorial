import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getNotas, urlNota, esOpinion } from '../lib/posts';
import { getPodcast, getVideos } from '../lib/biblioteca';

/** Texto plano del cuerpo markdown, para el buscador. */
const limpiar = (md: string) =>
  md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^---[\s\S]*?---/, ' ')
    .replace(/[#>*_`~]+/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const GET: APIRoute = async () => {
  const notas = await getNotas();
  const items = [];

  for (const n of notas) {
    let cuerpo = '';
    try {
      const ruta = path.join(process.cwd(), 'src', 'content', 'noticias', `${n.id}.md`);
      const crudo = await readFile(ruta, 'utf8');
      cuerpo = limpiar(crudo.replace(/^---[\s\S]*?---/, ''));
    } catch {
      cuerpo = '';
    }
    items.push({
      t: n.data.title,
      d: n.data.description,
      u: urlNota(n),
      c: n.data.categoriaLabel,
      f: n.data.pubDate.toISOString().slice(0, 10),
      k: n.data.tags.map((t) => t.name).join(' '),
      o: esOpinion(n.data.categoria) ? 1 : 0,
      x: cuerpo.slice(0, 1400),
    });
  }

  // Biblioteca audiovisual: podcast y videos (los enlaces apuntan a su ancla en /biblioteca/).
  const { episodios } = getPodcast();
  for (const e of episodios) {
    items.push({
      t: e.titulo,
      d: e.descripcion || '',
      u: `/biblioteca/#ep-${e.slug}`,
      c: 'Podcast',
      f: String(e.fecha || '').slice(0, 10),
      k: `${e.programaNombre} ${e.produce ?? ''}`.trim(),
      o: 0,
      x: e.descripcion || '',
    });
  }
  const { videos } = getVideos();
  for (const v of videos) {
    items.push({
      t: v.titulo,
      d: v.descripcion || '',
      u: `/biblioteca/#video-${v.id}`,
      c: 'Video',
      f: String(v.fecha || '').slice(0, 10),
      k: `${v.plataforma} ${v.programa ?? ''}`.trim(),
      o: 0,
      x: v.descripcion || '',
    });
  }

  return new Response(JSON.stringify({ notas: items }), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
