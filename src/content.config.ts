import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/** Notas importadas desde WordPress (ver scripts/import-wp.mjs). */
const noticias = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/noticias' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    /** Fecha en que la nota entró al portal (la escribe publicar.mjs): los destacados se ordenan por esta, no por pubDate. */
    publicadoEn: z.coerce.date().optional(),
    updatedDate: z.coerce.date().optional(),
    /** Ruta local (/noticias/...) o URL absoluta (WordPress). */
    heroImage: z.string().optional(),
    /** Nombre del archivo original en imagenes-entrada/ (para reoptimizar la nota). */
    heroFuente: z.string().optional(),
    heroAlt: z.string().optional(),
    /** true si la imagen es ilustrativa/generada: se avisa en el pie de foto. */
    referencia: z.boolean().default(false),
    /**
     * Procedencia de la portada. Si falta, se deduce de `referencia`.
     *  referencia = ilustrativa o generada con IA (lleva aviso en el pie)
     *  propia     = foto tomada por la emisora o enviada por la comunidad (lleva sello)
     *  oficial    = afiche, cartel o pieza publicada por la entidad (sin sello)
     *  promocion  = pieza gráfica de la propia emisora: promo, portada de programa, pauta (sin sello)
     */
    tipoImagen: z.enum(['referencia', 'oficial', 'propia', 'promocion']).optional(),
    /** Versión con sello para descarga; si falta, se usa heroImage. */
    descargaImage: z.string().optional(),
    categoria: z.string(),
    categoriaLabel: z.string(),
    tags: z.array(z.object({ slug: z.string(), name: z.string() })).default([]),
    destacado: z.boolean().default(false),
    autor: z.string().default('Conexión Territorial'),
    /** Código de la fila del Sheet (VOCES-004-PN-…) para poder rastrear la nota. */
    codigoSheet: z.string().optional(),
    wpId: z.number().optional(),
    wpUrl: z.string().optional(),
  }),
});

/**
 * Momentos: fotos propias de visitas al estudio, actividades y eventos donde estuvo la emisora.
 * Cada momento es una foto con su fecha y lugar. Los publica scripts/publicar-momentos.mjs.
 */
const momentos = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/momentos' }),
  schema: z.object({
    title: z.string(),
    description: z.string().default(''),
    pubDate: z.coerce.date(),
    lugar: z.string().default(''),
    credito: z.string().optional(),
    heroImage: z.string().optional(),
    heroFuente: z.string().optional(),
    heroAlt: z.string().optional(),
    etiquetas: z.array(z.string()).default([]),
    codigoSheet: z.string().optional(),
  }),
});

/**
 * Personajes: fichas de personas del campo (oficio, municipio, historia, foto).
 * Pestaña «Personajes» del Sheet → scripts/publicar-personajes.mjs.
 */
const personajes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/personajes' }),
  schema: z.object({
    title: z.string(),
    description: z.string().default(''),
    oficio: z.string().default(''),
    municipio: z.string().default(''),
    pubDate: z.coerce.date(),
    heroImage: z.string().optional(),
    heroFuente: z.string().optional(),
    heroAlt: z.string().optional(),
    etiquetas: z.array(z.string()).default([]),
    codigoSheet: z.string().optional(),
    /** Procedencia de la foto, igual que en las notas: vacío = referencia. */
    tipoImagen: z.enum(['referencia', 'oficial', 'propia', 'promocion']).optional(),
  }),
});

/** Colección heredada del starter (posts de ejemplo). */
const blog = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    heroImage: z.string().optional(),
    categoria: z
      .enum(['agricultura', 'ganaderia', 'deportes', 'medio-ambiente', 'rit', 'cultura', 'comunidad'])
      .default('comunidad'),
    destacado: z.boolean().default(false),
    autor: z.string().default('Redacción Voces Campesinas'),
    tags: z.array(z.string()).default([]),
  }),
});

const programas = defineCollection({
  type: 'content',
  schema: z.object({
    nombre: z.string(),
    descripcion: z.string(),
    conductor: z.string(),
    categoria: z.string(),
    imagen: z.string().optional(),
    horario: z.string(),
    dias: z.array(z.string()),
    activo: z.boolean().default(true),
  }),
});

const paginas = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    icono: z.string().optional(),
    orden: z.number().default(0),
  }),
});

export const collections = { noticias, momentos, personajes, blog, programas, paginas };
