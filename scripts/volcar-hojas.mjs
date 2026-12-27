#!/usr/bin/env node
/**
 * Respaldo de la hoja de cálculo del portal: vuelca todas las pestañas a un JSON.
 *
 * Uso: node scripts/volcar-hojas.mjs [ruta-salida.json]
 *      (sin argumento escribe respaldos/hojas-AAAA-MM-DD.json)
 *
 * Los valores se leen sin formato (UNFORMATTED_VALUE): las fechas van como serial de
 * Sheets y los booleanos como true/false. Sirve para reconstruir la hoja si se pierde.
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { leerCuenta, hojas, valores } from './lib/sheets.mjs';

const ID = '1pWKYSQ8GOKqUb7v0fRKzT3sPRu9R03qns9663H_vi_4';
const salida = process.argv[2] ?? `respaldos/hojas-${new Date().toISOString().slice(0, 10)}.json`;

const cuenta = await leerCuenta();
const pestanas = await hojas(cuenta, ID);
const out = { spreadsheetId: ID, volcado: new Date().toISOString(), hojas: {} };

for (const p of pestanas) {
  const rango = `'${p.titulo.replace(/'/g, "''")}'!A1:Z${p.filas ?? 1000}`;
  try {
    const filas = await valores(cuenta, ID, rango);
    out.hojas[p.titulo] = filas;
    console.log(`  ${p.titulo}: ${filas.length} filas`);
  } catch (e) {
    out.hojas[p.titulo] = { error: String(e?.message ?? e) };
    console.error(`  aviso: ${p.titulo} -> ${e?.message ?? e}`);
  }
}

await mkdir(dirname(salida), { recursive: true });
await writeFile(salida, JSON.stringify(out) + '\n', 'utf8');
console.log(`OK → ${salida}`);
