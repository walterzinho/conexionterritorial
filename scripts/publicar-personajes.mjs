#!/usr/bin/env node
/**
 * Publica las fichas de «Personajes» del Sheet (pestaña Personajes) en el portal.
 *
 *   node scripts/publicar-personajes.mjs                 # simulación
 *   node scripts/publicar-personajes.mjs --aplicar       # crea los .md, optimiza la foto y marca Publicado
 *   node scripts/publicar-personajes.mjs --fila 3
 *
 * Columnas: Item · Código · Fecha · Nombre · Slug · Oficio o rol · Municipio · Reseña · Historia ·
 *           Imagen archivo · Texto alternativo · Etiquetas · Aprobado Para Publicar · Publicado · URL Portal ·
 *           Tipo de imagen (Referencia · Propia · Oficial · Promoción; vacío = Referencia)
 */
import { writeFile, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { leerCuenta, valores, escribir, columna } from './lib/sheets.mjs';
import { optimizarRetrato, kb } from './lib/imagenes.mjs';
import { llevaMarcaDeAgua } from './lib/marca-agua.mjs';

const ID = '1pWKYSQ8GOKqUb7v0fRKzT3sPRu9R03qns9663H_vi_4';
const HOJA = 'Personajes';
const SITE_URL = 'https://www.vocescampesinas.co';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SALIDA = path.join(RAIZ, 'src/content/personajes');
const ENTRADA = path.join(RAIZ, 'imagenes-entrada');

const args = process.argv.slice(2);
const opcion = (nombre) => {
  const con = args.find((a) => a.startsWith(`--${nombre}=`));
  if (con) return con.slice(nombre.length + 3);
  const i = args.indexOf(`--${nombre}`);
  if (i < 0) return null;
  const siguiente = args[i + 1];
  return siguiente && !siguiente.startsWith('--') ? siguiente : true;
};
const APLICAR = args.includes('--aplicar');
const FORZAR = args.includes('--forzar');
const FILA = opcion('fila') ? Number(opcion('fila')) : null;

const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slugify = (s) => sinAcentos(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
const verdadero = (v) => ['true', 'verdadero', 'si', 'sí', '1', 'x'].includes(String(v ?? '').trim().toLowerCase());
const TIPOS = { referencia: 'referencia', propia: 'propia', oficial: 'oficial', promocion: 'promocion', 'promoción': 'promocion' };
const tipoDe = (v) => TIPOS[sinAcentos(String(v ?? '')).trim().toLowerCase()] ?? 'referencia';
const comillas = (s) => `"${String(s ?? '').replace(/"/g, '\\"')}"`;
const claveFoto = (s) => sinAcentos(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const texto = (v) => String(v ?? '').trim();

function normalizarFecha(valor) {
  if (typeof valor === 'number' && valor > 20000 && valor < 60000) {
    return new Date(Date.UTC(1899, 11, 30) + valor * 86400000).toISOString().slice(0, 10);
  }
  const txt = texto(valor);
  let m = txt.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = txt.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return new Date().toISOString().slice(0, 10);
}

const cuenta = await leerCuenta();
const fotos = new Map((await readdir(ENTRADA).catch(() => [])).map((h) => [claveFoto(h), h]));

let filas;
try {
  filas = await valores(cuenta, ID, `'${HOJA}'!A1:AB500`);
} catch (e) {
  console.error(`No se pudo leer la pestaña ${HOJA}: ${e.message}`);
  process.exit(1);
}
const [cabecera, ...cuerpo] = filas;
const col = Object.fromEntries(cabecera.map((h, i) => [String(h).trim(), i]));
const falta = ['Código', 'Fecha', 'Nombre', 'Oficio o rol', 'Aprobado Para Publicar'].filter((c) => col[c] === undefined);
if (falta.length) {
  console.error(`Faltan columnas en la pestaña ${HOJA}: ${falta.join(', ')}`);
  process.exit(1);
}

const registros = cuerpo
  .map((f, i) => ({ fila: i + 2, datos: f }))
  .filter((r) => texto(r.datos[col['Código']]) !== '');

const objetivo = FILA
  ? registros.filter((r) => r.fila === FILA)
  : registros.filter((r) => verdadero(r.datos[col['Aprobado Para Publicar']]) && !verdadero(r.datos[col['Publicado']]));

console.log(`${registros.length} personajes en la hoja · ${objetivo.length} por publicar · modo ${APLICAR ? 'APLICAR' : 'simulación'}`);
if (!objetivo.length) {
  console.log('No hay personajes aprobados pendientes. Nada que hacer.');
  process.exit(0);
}

const avisos = [];
const publicados = [];
const pendientes = [];

for (const { fila, datos } of objetivo) {
  const nombre = texto(datos[col['Nombre']]);
  const slug = slugify(texto(datos[col['Slug']]) || nombre);
  if (!nombre || !slug) {
    avisos.push(`fila ${fila}: sin nombre — se omite`);
    continue;
  }
  if (texto(datos[col['URL Portal']]) && !FORZAR) {
    avisos.push(`fila ${fila} (${nombre}): ya tiene URL de publicación — se omite`);
    continue;
  }
  const destinoMd = path.join(SALIDA, `${slug}.md`);
  if (existsSync(destinoMd) && !FORZAR) {
    avisos.push(`fila ${fila} «${nombre}»: ya existe personajes/${slug}.md — se omite (--forzar para reemplazar)`);
    continue;
  }

  const archivoImagen = texto(datos[col['Imagen archivo']]);
  let heroImage;
  let archivoReal = null;
  if (archivoImagen) {
    archivoReal = existsSync(path.join(ENTRADA, archivoImagen)) ? archivoImagen : fotos.get(claveFoto(archivoImagen)) ?? null;
    if (archivoReal) {
      const destinoRel = path.posix.join('personajes', slug, `${slug}.webp`);
      const destino = path.join(RAIZ, 'public', destinoRel);
      if (APLICAR) {
        await mkdir(path.dirname(destino), { recursive: true });
        // Retrato 4:5 (la forma en que se muestra en la lista y en la ficha), con su marca de agua
        // según la columna «Marca de agua» (Auto: sí, salvo Tipo de imagen Oficial o Promoción).
        const tipoP = tipoDe(col['Tipo de imagen'] !== undefined ? datos[col['Tipo de imagen']] : '');
        const marca = llevaMarcaDeAgua(col['Marca de agua'] !== undefined ? datos[col['Marca de agua']] : '', tipoP);
        const r = await optimizarRetrato(path.join(ENTRADA, archivoReal), destino, { marca });
        console.log(
          `  foto: ${archivoReal} ${r.original} → ${r.ancho}×${r.alto} (${kb(r.peso)})${r.lienzo ? ' [lienzo]' : ''}${marca ? '' : ' · sin marca de agua'}`
        );
      }
      heroImage = `/${destinoRel}`;
    } else {
      avisos.push(`fila ${fila} (${nombre}): no se encontró imagenes-entrada/${archivoImagen} — sale sin foto`);
    }
  }

  const fecha = normalizarFecha(datos[col['Fecha']]);
  const oficio = texto(datos[col['Oficio o rol']]);
  const municipio = texto(datos[col['Municipio']]);
  const resena = texto(datos[col['Reseña']]);
  const historia = texto(datos[col['Historia']])
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
  const alt = texto(datos[col['Texto alternativo']]) || nombre;
  const etiquetas = texto(datos[col['Etiquetas']])
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const frontmatter = [
    '---',
    `title: ${comillas(nombre)}`,
    `description: ${comillas(resena)}`,
    `oficio: ${comillas(oficio)}`,
    `municipio: ${comillas(municipio)}`,
    `pubDate: "${fecha}T09:00:00-05:00"`,
    ...(heroImage ? [`heroImage: ${comillas(heroImage)}`, `heroFuente: ${comillas(archivoReal ?? '')}`] : []),
    `heroAlt: ${comillas(alt)}`,
    `etiquetas: [${etiquetas.map(comillas).join(', ')}]`,
    `codigoSheet: ${comillas(texto(datos[col['Código']]))}`,
    `tipoImagen: ${comillas(col['Tipo de imagen'] !== undefined ? tipoDe(datos[col['Tipo de imagen']]) : 'referencia')}`,
    '---',
    '',
  ].join('\n');

  if (APLICAR) {
    await mkdir(SALIDA, { recursive: true });
    await writeFile(destinoMd, `${frontmatter}${historia}\n`, 'utf8');
  }

  const urlPortal = `${SITE_URL}/personajes/${slug}/`;
  publicados.push({ fila, slug, nombre, urlPortal });
  pendientes.push({ fila, urlPortal });

  if (!APLICAR) {
    console.log(`\n— fila ${fila}: ${nombre} (${oficio || 'sin oficio'}, ${municipio || 'sin municipio'})`);
    console.log(`  ${urlPortal}`);
    console.log(`  historia: ${historia.length} caracteres · foto: ${heroImage ?? 'sin foto'}`);
  }
}

if (APLICAR && pendientes.length) {
  const cambios = [];
  for (const p of pendientes) {
    cambios.push({ rango: `'${HOJA}'!${columna(col['Publicado'] + 1)}${p.fila}`, valor: true });
    if (col['URL Portal'] !== undefined) cambios.push({ rango: `'${HOJA}'!${columna(col['URL Portal'] + 1)}${p.fila}`, valor: p.urlPortal });
  }
  await escribir(cuenta, ID, cambios);
  console.log(`\nHoja actualizada: ${pendientes.length} personaje(s) marcados como publicados.`);
}

console.log(`\n${publicados.length} personaje(s) ${APLICAR ? 'publicados' : 'listos para publicar'}.`);
if (avisos.length) {
  console.log('\nAvisos:');
  for (const a of avisos) console.log(`  · ${a}`);
}
if (APLICAR && publicados.length) console.log('\nSiguiente paso: npm run build y revisar /personajes.');
