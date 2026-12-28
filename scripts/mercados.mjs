#!/usr/bin/env node
/**
 * Dólar, euro, oro, plata y bitcoin.
 *
 *   node scripts/mercados.mjs
 *
 * Fuente: Yahoo Finance (endpoint público de gráficos, sin llave). Se guarda el precio
 * internacional, el equivalente en pesos colombianos y la variación frente al cierre
 * anterior. Escribe src/data/mercados.json.
 */
import { escribirSiCambio } from './lib/salida.mjs';

const SALIDA = new URL('../src/data/mercados.json', import.meta.url);
const UA = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
  accept: 'application/json',
};

/** Devuelve { precio, previo } del último cierre disponible. */
async function cotizar(simbolo) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?range=5d&interval=1d`;
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${simbolo} → HTTP ${res.status}`);
  const json = await res.json();
  const meta = json?.chart?.result?.[0]?.meta;
  if (!meta?.regularMarketPrice) throw new Error(`${simbolo}: sin precio`);
  const previo = meta.chartPreviousClose ?? meta.previousClose ?? meta.regularMarketPrice;
  return { precio: Number(meta.regularMarketPrice), previo: Number(previo) };
}

const r2 = (n) => Math.round(n * 100) / 100;
const variacion = ({ precio, previo }) => (previo ? r2(((precio - previo) / previo) * 100) : 0);

const simbolos = { oro: 'GC=F', plata: 'SI=F', bitcoin: 'BTC-USD', euro: 'EURUSD=X', dolar: 'USDCOP=X' };
const leidas = await Promise.allSettled(Object.values(simbolos).map((s) => cotizar(s)));
const cot = {};
Object.keys(simbolos).forEach((k, i) => {
  const r = leidas[i];
  if (r.status === 'fulfilled') cot[k] = r.value;
  else console.error('  aviso:', r.reason?.message ?? r.reason);
});

if (!cot.dolar && !cot.oro && !cot.bitcoin) {
  console.error('No se pudo leer ninguna cotización. Se deja el archivo como estaba.');
  process.exit(1);
}

const usdCop = cot.dolar?.precio ?? null;
const items = [];

if (cot.dolar) {
  items.push({
    id: 'dolar',
    nombre: 'Dólar',
    unidad: '1 USD',
    moneda: 'USD',
    precio: 1,
    cop: r2(cot.dolar.precio),
    variacion: variacion(cot.dolar),
  });
}

if (cot.dolar && cot.euro) {
  items.push({
    id: 'euro',
    nombre: 'Euro',
    unidad: '1 EUR',
    moneda: 'EUR',
    precio: 1,
    cop: r2(cot.dolar.precio / cot.euro.precio),
    variacion: variacion(cot.euro),
  });
}

for (const [id, nombre] of [
  ['oro', 'Oro'],
  ['plata', 'Plata'],
]) {
  if (!cot[id] || !usdCop) continue;
  items.push({
    id,
    nombre,
    unidad: 'onza troy',
    moneda: 'USD',
    precio: r2(cot[id].precio),
    cop: Math.round(cot[id].precio * usdCop),
    variacion: variacion(cot[id]),
  });
}

if (cot.bitcoin) {
  items.push({
    id: 'bitcoin',
    nombre: 'Bitcoin',
    unidad: '1 BTC',
    moneda: 'USD',
    precio: r2(cot.bitcoin.precio),
    cop: usdCop ? Math.round(cot.bitcoin.precio * usdCop) : null,
    variacion: variacion(cot.bitcoin),
  });
}

const datos = {
  _nota: 'Dólar, euro, oro, plata y bitcoin. Generado por scripts/mercados.mjs con datos de Yahoo Finance.',
  fuente: 'Yahoo Finance',
  items,
};

// Las cotizaciones fluctúan en vivo (bitcoin se mueve centavos entre dos consultas):
// con 0.01 % de tolerancia evitamos commits por ruido y solo se escribe si hay cambio real.
const cambio = escribirSiCambio(SALIDA, datos, { tolerancia: 0.0001 });
console.log(cambio ? 'mercados.json actualizado' : 'mercados.json sin cambios, no se toca');

const fmt = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
for (const i of items) {
  console.log(
    `  · ${i.nombre.padEnd(8)} ${String(i.moneda)} ${i.precio.toLocaleString('es-CO')} ${i.unidad}` +
      (i.cop ? `  ≈  $${fmt.format(i.cop)} COP` : '') +
      `   (${i.variacion > 0 ? '+' : ''}${i.variacion}%)`
  );
}
console.log(`${items.length} indicadores escritos en src/data/mercados.json`);
