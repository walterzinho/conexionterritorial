#!/usr/bin/env node
/**
 * Aliados: empresas e instituciones que han pautado o apoyado a la emisora.
 * Lee la pestaña «Aliados» del Sheet y escribe src/data/aliados.json + public/aliados/.
 *
 *   node scripts/aliados.mjs              # simulación
 *   node scripts/aliados.mjs --aplicar    # escribe el JSON y optimiza los logos
 *
 * Columnas: Item · Nombre · Logo archivo · Enlace · Tipo de relación · Activo · Orden
 * Los «Activo» salen a color y enlazados; los «Inactivo» salen en gris y sin enlace.
 */
import { writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { leerCuenta, valores } from './lib/sheets.mjs';
import { kb } from './lib/imagenes.mjs';

const ID = '1pWKYSQ8GOKqUb7v0fRKzT3sPRu9R03qns9663H_vi_4';
const HOJA = 'Aliados';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const ENTRADA = path.join(RAIZ, 'imagenes-entrada');
const SALIDA = path.join(RAIZ, 'public/aliados');
const DESTINO_JSON = path.join(RAIZ, 'src/data/aliados.json');

const APLICAR = process.argv.includes('--aplicar');

const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slugify = (s) => sinAcentos(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const claveFoto = (s) => sinAcentos(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const texto = (v) => String(v ?? '').trim();

const cuenta = await leerCuenta();

const filas = await valores(cuenta, ID, `'${HOJA}'!A1:G500`);
const [cabecera, ...cuerpo] = filas;
const col = Object.fromEntries(cabecera.map((h, i) => [String(h).trim(), i]));
const falta = ['Nombre', 'Logo archivo', 'Activo'].filter((c) => col[c] === undefined);
if (falta.length) {
  console.error(`Faltan columnas en la pestaña ${HOJA}: ${falta.join(', ')}`);
  process.exit(1);
}

const archivos = await readdir(ENTRADA).catch(() => []);
const fotos = new Map(archivos.map((f) => [claveFoto(f), f]));

const avisos = [];
const aliados = [];
const usados = [];

const registros = cuerpo
  .map((f, i) => ({ fila: i + 2, datos: f }))
  .filter((r) => texto(r.datos[col['Nombre']]) !== '');

for (const { fila, datos } of registros) {
  const nombre = texto(datos[col['Nombre']]);
  const activo = texto(datos[col['Activo']]).toLowerCase();
  const vigente = !(activo.startsWith('inactiv') || activo === 'no');

  const archivoLogo = texto(datos[col['Logo archivo']]);
  if (!archivoLogo) {
    avisos.push(`fila ${fila} (${nombre}): sin «Logo archivo» — no entra al ticker`);
    continue;
  }
  const real = existsSync(path.join(ENTRADA, archivoLogo)) ? archivoLogo : fotos.get(claveFoto(archivoLogo));
  if (!real) {
    avisos.push(`fila ${fila} (${nombre}): no se encontró imagenes-entrada/${archivoLogo}`);
    continue;
  }

  const nombreArchivo = `${slugify(nombre)}.webp`;
  const destino = path.join(SALIDA, nombreArchivo);
  if (APLICAR) {
    await mkdir(SALIDA, { recursive: true });
    // Caja de 300×100 con el logo completo adentro y fondo transparente (se ve parejo en la fila).
    const r = await sharp(path.join(ENTRADA, real), { failOn: 'none' })
      .rotate()
      .resize({ width: 300, height: 100, fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .webp({ quality: 88 })
      .toFile(destino);
    console.log(`  logo: ${real} → ${nombreArchivo} ${r.width}×${r.height} (${kb(r.size)})`);
  }
  usados.push(nombreArchivo);

  aliados.push({
    nombre,
    logo: `/aliados/${nombreArchivo}`,
    activo: vigente,
    ...(texto(datos[col['Enlace']]) ? { enlace: texto(datos[col['Enlace']]) } : {}),
    ...(texto(datos[col['Tipo de relación']]) ? { tipo: texto(datos[col['Tipo de relación']]) } : {}),
    orden: Number(texto(datos[col['Orden']])) || 999,
  });
}

aliados.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'));
const datos = {
  _nota: 'Aliados de Voces Campesinas que han pautado o apoyado. Lo genera scripts/aliados.mjs desde la pestaña «Aliados» del Sheet. Los inactivos se muestran en gris y sin enlace.',
  generado: new Date().toISOString(),
  origen: 'Sheet · pestaña Aliados (scripts/aliados.mjs)',
  aliados: aliados.map(({ orden, ...resto }) => resto),
};

if (APLICAR) {
  await writeFile(DESTINO_JSON, `${JSON.stringify(datos, null, 2)}\n`, 'utf8');
  if (existsSync(SALIDA)) {
    for (const f of await readdir(SALIDA)) {
      if (!usados.includes(f)) {
        await unlink(path.join(SALIDA, f));
        console.log(`  borrado logo viejo: ${f}`);
      }
    }
  }
}

const activos = aliados.filter((a) => a.activo).length;
console.log(`\n${registros.length} filas en la hoja · ${aliados.length} logos · ${activos} activos y ${aliados.length - activos} en gris · modo ${APLICAR ? 'APLICAR' : 'simulación'}`);
for (const a of aliados) console.log(`  ${a.activo ? '●' : '○'} ${a.nombre}${a.enlace ? ` → ${a.enlace}` : ''}${a.tipo ? ` [${a.tipo}]` : ''}`);
if (avisos.length) {
  console.log('\nAvisos:');
  for (const a of avisos) console.log(`  · ${a}`);
}
if (APLICAR) console.log('\nSiguiente paso: npm run build y revisar el pie de cualquier página.');
