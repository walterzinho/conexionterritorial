import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from '../consts';
import { getNotas, urlNota } from '../lib/posts';

export async function GET(context) {
  const notas = await getNotas();
  return rss({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    site: context.site ?? SITE_URL,
    items: notas.map((nota) => ({
      title: nota.data.title,
      description: nota.data.description,
      pubDate: nota.data.pubDate,
      link: urlNota(nota),
      categories: [nota.data.categoriaLabel, ...nota.data.tags.map((t) => t.name)],
    })),
    customData: '<language>es-CO</language>',
  });
}
