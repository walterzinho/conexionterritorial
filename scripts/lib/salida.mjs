/**
 * Escritura estable de los JSON de datos (lotería, baloto, mercados, precios).
 *
 * Los scrapers sellan `actualizado` con la hora en cada corrida; si se reescribiera siempre
 * el archivo, `git status` vería cambios y scripts/ciclo.sh commitearía y reconstruiría el
 * portal aunque no hubiera datos nuevos. Aquí se compara el contenido sin el sello y solo
 * se escribe (y se sella) cuando algo cambió de verdad.
 *
 * `tolerancia` (opcional, relativa: 0.0001 = 0.01 %) sirve para valores que fluctúan en
 * vivo entre dos consultas seguidas (p. ej. bitcoin en Yahoo Finance): diferencias menores
 * no cuentan como cambio.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

function iguales(a, b, tol) {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
    const escala = Math.max(Math.abs(a), Math.abs(b));
    return Math.abs(a - b) <= tol * escala;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((x, i) => iguales(x, b[i], tol));
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).filter((k) => k !== 'actualizado');
    const kb = Object.keys(b).filter((k) => k !== 'actualizado');
    if (ka.length !== kb.length) return false;
    return ka.every((k) => k in b && iguales(a[k], b[k], tol));
  }
  return false;
}

/** Devuelve true si escribió el archivo (hubo cambios o no existía). */
export function escribirSiCambio(ruta, datos, { tolerancia = 0 } = {}) {
  try {
    if (existsSync(ruta)) {
      const previo = JSON.parse(readFileSync(ruta, 'utf8'));
      if (iguales(previo, datos, tolerancia)) return false;
    }
  } catch {
    /* archivo ilegible: se reescribe */
  }
  const salida = { ...datos, actualizado: new Date().toISOString() };
  writeFileSync(ruta, `${JSON.stringify(salida, null, 2)}\n`, 'utf8');
  return true;
}
