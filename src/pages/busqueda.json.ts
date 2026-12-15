import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getNotas, urlNota, esOpinion } from '../lib/posts';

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

  return new Response(JSON.stringify({ notas: items }), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
