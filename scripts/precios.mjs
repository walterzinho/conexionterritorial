#!/usr/bin/env node
/**
 * Precios del campo: boletín semanal de precios mayoristas de SIPSA/DANE.
 *
 *   node scripts/precios.mjs
 *
 * Busca el boletín más reciente en la página del DANE, descarga el anexo en Excel,
 * promedia el precio medio por producto entre las plazas mayoristas y escribe
 * src/data/precios.json. La tabla del portal muestra una selección de productos.
 */
import XLSX from 'xlsx';
import { escribirSiCambio } from './lib/salida.mjs';

const SALIDA = new URL('../src/data/precios.json', import.meta.url);
const PAGINA =
  'https://www.dane.gov.co/index.php/estadisticas-por-tema/agropecuario/sistema-de-informacion-de-precios-sipsa/mayoristas-boletin-semanal-1';
const BASE = 'https://www.dane.gov.co';
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' };

/** Productos que se muestran en el portal, con la hoja donde viven y su unidad. */
const SELECCION = [
  ['Papa parda pastusa', '1.3', 'kg'],
  ['Papa criolla limpia', '1.3', 'kg'],
  ['Cebolla junca', '1.1', 'kg'],
  ['Cebolla cabezona blanca', '1.1', 'kg'],
  ['Tomate chonto', '1.1', 'kg'],
  ['Zanahoria', '1.1', 'kg'],
  ['Plátano hartón verde', '1.3', 'kg'],
  ['Yuca criolla', '1.3', 'kg'],
  ['Arroz de primera', '1.4', 'kg'],
  ['Fríjol cargamanto rojo', '1.4', 'kg'],
  ['Maíz amarillo cáscara', '1.4', 'kg'],
  ['Aguacate Hass', '1.2', 'kg'],
  ['Queso campesino', '1.5', 'kg'],
  ['Huevo rojo A', '1.5', 'unidad'],
  ['Pechuga de pollo', '1.6', 'kg'],
];

const num = (v) => {
  if (typeof v === 'number') return v;
  const n = Number(String(v ?? '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : NaN;
};
const pesos = (n) => `$ ${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Math.round(n))}`;

const res = await fetch(PAGINA, { headers: UA });
if (!res.ok) throw new Error(`DANE → HTTP ${res.status}`);
const html = await res.text();

const anexos = [...html.matchAll(/\/files\/operaciones\/SIPSA\/(anex-SIPSASemanal-[^"'<>]+\.xlsx)/gi)].map((m) => m[1]);
const boletines = [...html.matchAll(/\/files\/operaciones\/SIPSA\/(bol-SIPSASemanal-[^"'<>]+\.pdf)/gi)].map((m) => m[1]);
if (!anexos.length) throw new Error('No encontré el anexo del boletín semanal en la página del DANE.');
const anexo = anexos[0];

const xls = await fetch(`${BASE}/files/operaciones/SIPSA/${anexo}`, { headers: UA });
if (!xls.ok) throw new Error(`Anexo → HTTP ${xls.status}`);
const wb = XLSX.read(Buffer.from(await xls.arrayBuffer()), { type: 'buffer' });

// Corte de la semana, del título del índice
const indice = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
let semana = '';
for (const fila of indice) {
  const t = fila.map((c) => String(c ?? '')).join(' ');
  const m = t.match(/Bolet[ií]n semanal precios mayoristas\s*[-–]\s*(.+?)\s*$/i);
  if (m) semana = m[1];
}

// Todas las filas (producto, plaza, mín, máx, medio, tendencia) por hoja
const hoja = new Map();
for (const nombre of wb.SheetNames) {
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[nombre], { header: 1, defval: '' });
  const inicio = rows.findIndex((r) => String(r[0] ?? '').trim() === 'Producto');
  if (inicio < 0) continue;
  hoja.set(nombre, rows.slice(inicio + 1));
}

const items = [];
for (const [producto, hojaNombre, unidad] of SELECCION) {
  const filas = hoja.get(hojaNombre) ?? [];
  const datos = filas
    .filter((r) => String(r[0] ?? '').trim() === producto)
    .map((r) => ({ min: num(r[2]), max: num(r[3]), medio: num(r[4]), tendencia: String(r[5] ?? '').trim() }))
    .filter((d) => Number.isFinite(d.medio) && d.medio > 0);
  if (!datos.length) {
    console.log(`  · ${producto}: sin datos en ${hojaNombre}`);
    continue;
  }
  const media = datos.reduce((s, d) => s + d.medio, 0) / datos.length;
  const minimo = Math.min(...datos.map((d) => d.min).filter(Number.isFinite));
  const maximo = Math.max(...datos.map((d) => d.max).filter(Number.isFinite));
  const cuenta = datos.reduce((acc, d) => {
    if (d.tendencia.startsWith('+')) acc.sube += 1;
    else if (d.tendencia.startsWith('-')) acc.baja += 1;
    else acc.igual += 1;
    return acc;
  }, { sube: 0, baja: 0, igual: 0 });
  const tendencia = cuenta.sube > cuenta.baja ? 'sube' : cuenta.baja > cuenta.sube ? 'baja' : 'igual';

  items.push({
    producto,
    valor: pesos(media),
    unidad,
    minimo: pesos(minimo),
    maximo: pesos(maximo),
    plazas: datos.length,
    tendencia,
  });
}

if (!items.length) throw new Error('El anexo no trajo ninguno de los productos seleccionados.');

const datos = {
  _nota: 'Precios mayoristas del campo. Se llena con scripts/precios.mjs desde el boletín semanal SIPSA/DANE.',
  semana: semana || null,
  fuente: 'SIPSA/DANE, boletín semanal de precios mayoristas',
  boletin: `${BASE}/files/operaciones/SIPSA/${boletines[0] ?? ''}`,
  items,
};

const cambio = escribirSiCambio(SALIDA, datos);
console.log(cambio ? 'precios.json actualizado' : 'precios.json sin cambios (mismo boletín), no se toca');

console.log(`Semana: ${datos.semana ?? 'sin corte'} · ${items.length} productos`);
for (const i of items) {
  const flecha = i.tendencia === 'sube' ? '▲' : i.tendencia === 'baja' ? '▼' : '=';
  console.log(`  · ${i.producto.padEnd(24)} ${i.valor.padStart(10)}/${i.unidad}  (${i.minimo} – ${i.maximo}, ${i.plazas} plazas) ${flecha}`);
}
console.log('escrito en src/data/precios.json');
