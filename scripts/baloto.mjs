#!/usr/bin/env node
/**
 * Resultados de Baloto, Revancha, MiLoto y ColorLOTO desde baloto.com.
 *
 *   node scripts/baloto.mjs
 *
 * Las tres páginas de resultados son HTML servido por el servidor (sin JS obligatorio),
 * así que basta con pedirlas y leer las balotas por su clase CSS.
 * Escribe src/data/baloto.json.
 */
import { escribirSiCambio } from './lib/salida.mjs';

const SALIDA = new URL('../src/data/baloto.json', import.meta.url);
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' };

const MESES = {
  enero: '01', febrero: '02', marzo: '03', abril: '04', mayo: '05', junio: '06',
  julio: '07', agosto: '08', septiembre: '09', setiembre: '09', octubre: '10',
  noviembre: '11', diciembre: '12',
};

/** "Sábado 12 de Diciembre de 2026" → "2026-12-12" */
function aIso(texto) {
  const m = String(texto ?? '').toLowerCase().match(/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})/);
  if (!m) return '';
  const mes = MESES[m[2].normalize('NFD').replace(/[\u0300-\u036f]/g, '')];
  return mes ? `${m[3]}-${mes}-${m[1].padStart(2, '0')}` : '';
}

async function bajar(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.text();
}

/** Baloto y Revancha comparten página: 6 balotas cada uno (5 amarillas + 1 roja). */
async function balotoYRevancha() {
  const html = await bajar('https://baloto.com/resultados');
  const sorteo = html.match(/Resultado sorteo #(\d+)/)?.[1] ?? '';
  const fecha = aIso(html.match(/Resultado sorteo #\d+<\/h2>\s*<h3[^>]*>([^<]+)</)?.[1]);

  const corte = html.indexOf('revancha.png');
  if (corte < 0) throw new Error('baloto: no encontré el bloque de Revancha');
  const balotas = (fragmento) =>
    [...fragmento.matchAll(/class="(yellow|red)-ball[^"]*"\s*>\s*(\d{1,2})\s*</g)].map((m) => ({
      color: m[1],
      valor: m[2].padStart(2, '0'),
    }));

  const deBaloto = balotas(html.slice(0, corte)).slice(-6);
  const deRevancha = balotas(html.slice(corte)).slice(0, 6);
  const aJuego = (nombre, lista) => {
    const amarillas = lista.filter((b) => b.color === 'yellow').map((b) => b.valor);
    const roja = lista.find((b) => b.color === 'red')?.valor;
    if (amarillas.length < 5 || !roja) throw new Error(`${nombre}: balotas incompletas`);
    return { juego: nombre, sorteo, fecha, numeros: amarillas, extraEtiqueta: 'Superbalota', extra: roja };
  };
  return [aJuego('Baloto', deBaloto), aJuego('Revancha', deRevancha)];
}

async function miloto() {
  const html = await bajar('https://baloto.com/miloto/resultados/');
  const sorteo = html.match(/SORTEO #(\d+)/)?.[1] ?? '';
  const fechaMatch = html.match(/<strong>\s*SORTEO #\d+\s*<\/strong>\s*<\/div>\s*<div[^>]*>([^<]+)</i);
  const fecha = aIso(fechaMatch?.[1]);
  const numeros = [...html.matchAll(/class="yellow-ball[^"]*"\s*>\s*(\d{1,2})\s*</g)].map((m) =>
    m[1].padStart(2, '0')
  );
  if (numeros.length < 5) throw new Error('MiLoto: balotas incompletas');
  return { juego: 'MiLoto', sorteo, fecha, numeros: numeros.slice(0, 5) };
}

async function colorloto() {
  const html = await bajar('https://baloto.com/colorloto/resultados');
  const encabezado = html.match(/Sorteo #(\d+)\s*-\s*([^<]+)</);
  const sorteo = encabezado?.[1] ?? '';
  const fecha = aIso(encabezado?.[2]);
  const colores = [...html.matchAll(/class="balota balota-(\w+)[^"]*"\s*>\s*(\d)\s*</g)].map((m) => ({
    color: m[1],
    valor: m[2],
  }));
  if (colores.length < 6) throw new Error('ColorLOTO: balotas incompletas');
  return { juego: 'ColorLOTO', sorteo, fecha, colores: colores.slice(0, 6) };
}

const resultados = await Promise.allSettled([balotoYRevancha(), miloto(), colorloto()]);
const juegos = [];
for (const r of resultados) {
  if (r.status === 'fulfilled') juegos.push(...(Array.isArray(r.value) ? r.value : [r.value]));
  else console.error('  aviso:', r.reason?.message ?? r.reason);
}

if (!juegos.length) {
  console.error('No se pudo leer ningún resultado de baloto.com.');
  process.exit(1);
}

const datos = {
  _nota: 'Baloto, Revancha, MiLoto y ColorLOTO. Generado por scripts/baloto.mjs desde baloto.com.',
  juegos,
};

const cambio = escribirSiCambio(SALIDA, datos);
console.log(cambio ? 'baloto.json actualizado' : 'baloto.json sin cambios, no se toca');

for (const j of juegos) {
  const numeros = j.colores ? j.colores.map((c) => `${c.color[0].toUpperCase()}${c.valor}`).join(' ') : j.numeros.join(' ');
  console.log(`  · ${j.juego.padEnd(9)} #${j.sorteo.padEnd(4)} ${j.fecha}  ${numeros}${j.extra ? `  |  ${j.extraEtiqueta} ${j.extra}` : ''}`);
}
console.log(`${juegos.length} juegos escritos en src/data/baloto.json`);
