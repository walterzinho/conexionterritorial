#!/usr/bin/env node
/**
 * Importa las notas publicadas en portal.vocescampesinas.co (WordPress) a
 * colecciones de contenido de Astro (src/content/noticias/*.md) y regenera
 * el mapa de taxonomías (src/data/taxonomias.json).
 *
 * Uso:  node scripts/import-wp.mjs
 * Solo lectura sobre WordPress: GET /wp-json/wp/v2/*.
 */
import { mkdir, writeFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const WP = process.env.WP_BASE ?? 'https://portal.vocescampesinas.co';
const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const OUT_POSTS = join(ROOT, 'src', 'content', 'noticias');
const OUT_TAXO = join(ROOT, 'src', 'data', 'taxonomias.json');

const slugify = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const stripTags = (html) =>
  String(html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#8217;|&#8216;/g, "'")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

const cleanHtml = (html) =>
  String(html ?? '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<p>(?:\s|&nbsp;)*<\/p>/g, '')
    // comillas tipográficas duplicadas que vienen del editor de WordPress
    .replace(/&#8220;(?:&#8220;|&#8221;)/g, '&#8220;')
    .replace(/(?:&#8220;|&#8221;)&#8221;/g, '&#8221;')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

async function api(path) {
  const res = await fetch(`${WP}/wp-json/wp/v2/${path}`, {
    headers: { 'User-Agent': 'VocesCampesinas-Astro-Import/1.0' },
  });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return res.json();
}

async function main() {
  console.log(`Importando desde ${WP}`);

  const posts = [];
  for (let page = 1; page <= 20; page++) {
    const batch = await api(`posts?per_page=100&page=${page}&status=publish&_embed=1&orderby=date&order=desc`);
    posts.push(...batch);
    if (batch.length < 100) break;
  }
  console.log(`  ${posts.length} entradas publicadas`);

  await mkdir(OUT_POSTS, { recursive: true });
  await mkdir(join(ROOT, 'src', 'data'), { recursive: true });

  // limpiar .md previos (no tocamos otros archivos)
  for (const f of await readdir(OUT_POSTS)) {
    if (f.endsWith('.md')) await rm(join(OUT_POSTS, f));
  }

  const catCount = new Map();
  const tagCount = new Map();
  const catMeta = new Map();
  const tagMeta = new Map();
  const used = new Set();
  let withImage = 0;

  for (const post of posts) {
    const terms = (post._embedded?.['wp:term'] ?? []).flat();
    const cats = terms.filter((t) => t.taxonomy === 'category');
    const tags = terms.filter((t) => t.taxonomy === 'post_tag');

    const cat = cats.find((c) => c.name.toLowerCase() !== 'sin categoria') ?? cats[0];
    const catSlug = cat ? slugify(cat.name) : 'sin-categoria';
    const catLabel = cat ? cat.name : 'Sin categoría';
    catMeta.set(catSlug, catLabel);

    const tagList = tags
      .filter((t) => t.name !== 'Destacada')
      .map((t) => ({ slug: slugify(t.name), name: t.name }));

    for (const t of tagList) tagMeta.set(t.slug, t.name);
    const destacado = tags.some((t) => t.name.toLowerCase() === 'destacada');

    const media = post._embedded?.['wp:featuredmedia']?.[0];
    const sizes = media?.media_details?.sizes ?? {};
    const hero =
      sizes.large?.source_url ??
      sizes.medium_large?.source_url ??
      media?.source_url ??
      null;
    if (hero) withImage++;
    const heroAlt = media?.alt_text || post.title.rendered;

    let slug = post.slug || slugify(stripTags(post.title.rendered));
    while (used.has(slug)) slug = `${slug}-2`;
    used.add(slug);

    const description =
      stripTags(post.excerpt?.rendered).replace(/\[…\]$/, '').slice(0, 220) ||
      stripTags(post.content?.rendered).slice(0, 200);

    const fm = {
      title: stripTags(post.title.rendered),
      description,
      pubDate: post.date,
      updatedDate: post.modified !== post.date ? post.modified : undefined,
      heroImage: hero ?? undefined,
      heroAlt,
      referencia: true,
      descargaImage: hero ?? undefined,
      categoria: catSlug,
      categoriaLabel: catLabel,
      tags: tagList,
      destacado,
      autor: 'Conexión Territorial',
      wpId: post.id,
      wpUrl: post.link,
    };

    const body = cleanHtml(post.content?.rendered);
    const children = post.parent ? '' : '';

    const yaml = Object.entries(fm)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => {
        if (Array.isArray(v)) {
          return v.length === 0
            ? `${k}: []`
            : `${k}:\n` + v.map((o) => `  - slug: ${JSON.stringify(o.slug)}\n    name: ${JSON.stringify(o.name)}`).join('\n');
        }
        if (typeof v === 'boolean') return `${k}: ${v}`;
        if (typeof v === 'number') return `${k}: ${v}`;
        return `${k}: ${JSON.stringify(v)}`;
      })
      .join('\n');

    const file = `---\n${yaml}\n---\n\n${body}\n${children}`;
    await writeFile(join(OUT_POSTS, `${slug}.md`), file, 'utf8');

    catCount.set(catSlug, (catCount.get(catSlug) ?? 0) + 1);
    for (const t of tagList) tagCount.set(t.slug, (tagCount.get(t.slug) ?? 0) + 1);
  }

  const taxo = {
    generado: new Date().toISOString(),
    origen: WP,
    categorias: [...catCount.entries()]
      .map(([slug, count]) => ({ slug, label: catMeta.get(slug) ?? slug, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    etiquetas: [...tagCount.entries()]
      .map(([slug, count]) => ({ slug, label: tagMeta.get(slug) ?? slug, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
  };

  await writeFile(OUT_TAXO, JSON.stringify(taxo, null, 2) + '\n', 'utf8');

  console.log(`  ${posts.length} notas escritas, ${withImage} con imagen destacada`);
  console.log(`  categorías: ${taxo.categorias.map((c) => `${c.slug}(${c.count})`).join(', ')}`);
  console.log(`  etiquetas: ${taxo.etiquetas.length}`);
}

main().catch((err) => {
  console.error('ERROR:', err.message);
  process.exit(1);
});
