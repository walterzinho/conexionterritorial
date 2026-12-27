#!/usr/bin/env node
/**
 * Resultados de loterías de Colombia → src/data/loteria.json
 *
 * Fuente principal: nacionalloteria.com (HTML server-rendered con todos los sorteos).
 * Respaldo: sitios oficiales de Boyacá y Cundinamarca, por si el agregador falla.
 *
 * Uso:  node scripts/loteria.mjs
 * Pensado para correr a diario a media mañana, cuando ya están los sorteos de ayer.
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const OUT = join(ROOT, 'src', 'data', 'loteria.json');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';

const FUENTE = 'https://www.nacionalloteria.com/colombia/loteria-de-colombia.php';

async function traer(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' },
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.text();
}

const limpiar = (s) =>
  String(s ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&aacute;/g, 'á')
    .replace(/&eacute;/g, 'é')
    .replace(/&iacute;/g, 'í')
    .replace(/&oacute;/g, 'ó')
    .replace(/&uacute;/g, 'ú')
    .replace(/&ntilde;/g, 'ñ')
    .replace(/&nbsp;|&amp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Todos los sorteos del agregador: nombre, número de sorteo, fecha, premio, número y serie. */
async function nacionalloteria() {
  const html = await traer(FUENTE);

  const seccion = html.split('id="listaResultados"')[1]?.split('</section>')[0] ?? '';
  if (!seccion) throw new Error('no se encontró la lista de resultados');

  // Cada sorteo empieza con un <h2><a href="/colombia/loteria-de-....php?...">
  const bloques = seccion.split(/(?=<h2><a href="\/colombia\/loteria-de-)/i).filter((b) => /label-numero/.test(b));

  const items = [];
  for (const b of bloques) {
    const ancla = b.match(/class="underline"[^>]*>([\s\S]*?)<\/a>/i)?.[1] ?? '';
    const titulo = limpiar(ancla.replace(/<time[\s\S]*?<\/time>/i, ''));
    const fecha = b.match(/<time[^>]*datetime="(\d{4}-\d{2}-\d{2})"/i)?.[1] ?? null;

    const premio =
      limpiar(b.match(/Premio Mayor\s*:?\s*([^<]+)</i)?.[1] ?? '').replace(/^:/, '').trim() || null;

    const numeros = [...b.matchAll(/label-numero"?[^>]*>([^<]+)</gi)].map((m) => limpiar(m[1]));
    const numero = numeros[0] ?? null;
    const serie = numeros[1] && /^\d{2,4}$/.test(numeros[1]) ? numeros[1] : null;

    // "Lotería de Boyacá 4654" / "Lotería de Medellín 4865 - Viernes 11..." → nombre + número de sorteo
    const m = titulo.match(/^(.*?)\s+(\d{3,5})(?:\s|$)/);
    const sorteo = (m ? m[1] : titulo).replace(/[\s-]+$/, '').trim();
    const numeroSorteo = m ? m[2] : null;

    if (!numero || !/^\d{3,4}$/.test(numero)) continue;

    items.push({
      sorteo,
      numero,
      serie,
      fecha,
      numeroSorteo,
      premio,
      fuente: FUENTE,
    });
  }

  return items;
}

/** Respaldo: los dos sitios oficiales que ya funcionaban. */
async function oficiales() {
  const items = [];

  try {
    const h = await traer('https://loteriadeboyaca.gov.co/resultados/');
    const sorteo = h.match(/Resultado\s+sorteo\s*#?\s*(\d+)/i)?.[1] ?? null;
    const fechaTxt = h.match(/Resultado\s+sorteo\s*#?\s*\d+\s*<\/h2>\s*<p>\s*<strong>([^<]+)/i)?.[1] ?? '';
    const grupo = (titulo) => {
      const re = new RegExp(`${titulo}[\\s\\S]{0,400}?grupo-numeros[\\s\\S]{0,600}?<\\/div>\\s*<\\/div>`, 'i');
      const bloque = h.match(re)?.[0] ?? '';
      const digitos = [...bloque.matchAll(/>(\d)<\/div>/g)].map((m) => m[1]);
      return digitos.length ? digitos.join('') : null;
    };
    const numero = grupo('Número Ganador');
    if (numero) {
      const meses = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
      const f = fechaTxt.toLowerCase().match(/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})/);
      items.push({
        sorteo: 'Lotería de Boyacá',
        numero,
        serie: grupo('Serie'),
        fecha: f && meses[f[2]] ? `${f[3]}-${String(meses[f[2]]).padStart(2, '0')}-${String(f[1]).padStart(2, '0')}` : null,
        numeroSorteo: sorteo,
        premio: null,
        fuente: 'https://loteriadeboyaca.gov.co/resultados/',
      });
    }
  } catch {
    /* sigue con la siguiente */
  }

  try {
    const h = await traer('https://www.loteriadecundinamarca.com/');
    const m = (h.match(/<meta name="description" content="([^"]+)"/i)?.[1] ?? '').match(
      /número\s+(\d{4}),\s*serie\s+(\d{3})/i
    );
    if (m) {
      items.push({
        sorteo: 'Lotería de Cundinamarca',
        numero: m[1],
        serie: m[2],
        fecha: h.match(/"startDate":"(\d{4}-\d{2}-\d{2})"/)?.[1] ?? null,
        numeroSorteo: h.match(/Sorteo\s*#(\d+)/)?.[1] ?? null,
        premio: null,
        fuente: 'https://www.loteriadecundinamarca.com/',
      });
    }
  } catch {
    /* nada */
  }

  return items;
}

let items = [];
try {
  items = await nacionalloteria();
  console.log(`  nacionalloteria: ${items.length} sorteos`);
} catch (e) {
  console.log(`  nacionalloteria falló: ${e.message}`);
}

if (!items.length) {
  items = await oficiales();
  console.log(`  respaldo oficial: ${items.length} sorteos`);
}

if (!items.length) {
  console.error('Sin resultados: se conserva el archivo anterior');
  process.exit(1);
}

items.sort((a, b) => String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')));

for (const i of items.slice(0, 6)) {
  console.log(`  · ${i.sorteo} ${i.numeroSorteo ?? ''} | ${i.numero}${i.serie ? ` serie ${i.serie}` : ''} | ${i.fecha ?? '—'}`);
}

const salida = {
  _nota: 'Resultados de loterías. Generado por scripts/loteria.mjs.',
  actualizado: new Date().toISOString(),
  fecha: items[0].fecha ?? null,
  total: items.length,
  items,
};

await writeFile(OUT, JSON.stringify(salida, null, 2) + '\n', 'utf8');
console.log(`\n${items.length} sorteos escritos en src/data/loteria.json`);
