#!/usr/bin/env node
/**
 * Trae los últimos resultados de las loterías desde las fuentes oficiales y
 * escribe src/data/loteria.json.
 *
 * Fuentes:
 *  - Lotería de Boyacá: loteriadeboyaca.gov.co (HTML público)
 *  - Lotería de Cundinamarca: loteriadecundinamarca.com (meta description + JSON-LD)
 *
 * Uso:  node scripts/loteria.mjs
 * Pensado para correr a diario (6:00–7:00 a. m.), cuando ya está el sorteo de ayer.
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const OUT = join(ROOT, 'src', 'data', 'loteria.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';

const MESES = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
  julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};

function fechaISO(texto) {
  const m = texto
    .toLowerCase()
    .match(/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})/);
  if (!m) return null;
  const mes = MESES[m[2]];
  if (!mes) return null;
  return `${m[3]}-${String(mes).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
}

async function traer(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.text();
}

/** Lotería de Boyacá — bloques "Número Ganador", "Serie" y "Resultado sorteo #NNNN". */
async function boyaca() {
  const h = await traer('https://loteriadeboyaca.gov.co/resultados/');

  const sorteo = h.match(/Resultado\s+sorteo\s*#?\s*(\d+)/i)?.[1] ?? null;
  const fechaTxt = h.match(/Resultado\s+sorteo\s*#?\s*\d+\s*<\/h2>\s*<p>\s*<strong>([^<]+)/i)?.[1] ?? '';

  const grupo = (titulo) => {
    const re = new RegExp(
      `${titulo}[\\s\\S]{0,400}?grupo-numeros[\\s\\S]{0,600}?<\\/div>\\s*<\\/div>`,
      'i'
    );
    const bloque = h.match(re)?.[0] ?? '';
    const digitos = [...bloque.matchAll(/>(\d)<\/div>/g)].map((m) => m[1]);
    return digitos.length ? digitos.join('') : null;
  };

  const numero = grupo('Número Ganador');
  const serie = grupo('Serie');

  if (!numero) throw new Error('Boyacá: no se pudo leer el número ganador');

  return {
    sorteo: 'Lotería de Boyacá',
    numero,
    serie,
    fecha: fechaISO(fechaTxt) ?? null,
    numeroSorteo: sorteo,
    fuente: 'https://loteriadeboyaca.gov.co/resultados/',
  };
}

/** Lotería de Cundinamarca — meta description y JSON-LD de la portada. */
async function cundinamarca() {
  const h = await traer('https://www.loteriadecundinamarca.com/');

  const desc = h.match(/<meta name="description" content="([^"]+)"/i)?.[1] ?? '';
  const m = desc.match(/número\s+(\d{4}),\s*serie\s+(\d{3})/i);
  const fecha = h.match(/"startDate":"(\d{4}-\d{2}-\d{2})"/)?.[1] ?? null;
  const sorteoN = h.match(/Sorteo\s*#(\d+)/)?.[1] ?? null;

  if (!m) throw new Error('Cundinamarca: no se pudo leer número y serie');

  return {
    sorteo: 'Lotería de Cundinamarca',
    numero: m[1],
    serie: m[2],
    fecha,
    numeroSorteo: sorteoN,
    fuente: 'https://www.loteriadecundinamarca.com/',
  };
}

const tareas = [
  ['Boyacá', boyaca],
  ['Cundinamarca', cundinamarca],
];

const items = [];
for (const [nombre, fn] of tareas) {
  try {
    const r = await fn();
    items.push(r);
    console.log(`  ✓ ${nombre.padEnd(14)} ${r.numero} · serie ${r.serie ?? '—'} · ${r.fecha ?? 'sin fecha'} · sorteo ${r.numeroSorteo ?? '—'}`);
  } catch (e) {
    console.log(`  ✗ ${nombre.padEnd(14)} ${e.message}`);
  }
}

if (!items.length) {
  console.error('Sin resultados: se conserva el archivo anterior');
  process.exit(1);
}

const salida = {
  _nota: 'Resultados de loterías. Generado por scripts/loteria.mjs desde fuentes oficiales.',
  actualizado: new Date().toISOString(),
  fecha: items[0].fecha,
  items,
};

await writeFile(OUT, JSON.stringify(salida, null, 2) + '\n', 'utf8');
console.log(`\n${items.length} loterías escritas en src/data/loteria.json`);
