#!/usr/bin/env node
/**
 * Equipo de Voces Campesinas: lee la pestaña «Equipo» del Sheet y escribe src/data/equipo.json
 * (y las fotos/logos en public/equipo/).
 *
 *   node scripts/equipo.mjs              # simulación: dice qué quedaría
 *   node scripts/equipo.mjs --aplicar    # escribe el JSON y optimiza las imágenes
 *
 * Columnas: Item · Tipo (Persona / Institución) · Nombre · Rol o cargo · Reseña · Municipio ·
 *           Foto o logo · Enlace · Orden · Activo (Activo / Inactivo)
 *
 * Solo entran las filas marcadas «Activo». Las «Inactivo» se quedan en la hoja pero salen del sitio.
 */
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { leerCuenta, valores } from './lib/sheets.mjs';
import { kb } from './lib/imagenes.mjs';

const ID = '1pWKYSQ8GOKqUb7v0fRKzT3sPRu9R03qns9663H_vi_4';
const HOJA = 'Equipo';
const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const ENTRADA = path.join(RAIZ, 'imagenes-entrada');
const SALIDA = path.join(RAIZ, 'public/equipo');
const DESTINO_JSON = path.join(RAIZ, 'src/data/equipo.json');

const APLICAR = process.argv.includes('--aplicar');

const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slugify = (s) => sinAcentos(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const claveFoto = (s) => sinAcentos(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const texto = (v) => String(v ?? '').trim();

const cuenta = await leerCuenta();

const filas = await valores(cuenta, ID, `'${HOJA}'!A1:J500`);
const [cabecera, ...cuerpo] = filas;
const col = Object.fromEntries(cabecera.map((h, i) => [String(h).trim(), i]));
const falta = ['Tipo', 'Nombre', 'Rol o cargo', 'Activo'].filter((c) => col[c] === undefined);
if (falta.length) {
  console.error(`Faltan columnas en la pestaña ${HOJA}: ${falta.join(', ')}`);
  process.exit(1);
}

const archivos = await readdir(ENTRADA).catch(() => []);
const fotos = new Map(archivos.map((f) => [claveFoto(f), f]));

/** Persona: recorte cuadrado de 600 px. Institución: logo dentro de 400×240 sobre blanco. */
async function optimizar(origen, destino, tipo) {
  if (tipo === 'persona') {
    return sharp(origen, { failOn: 'none' })
      .rotate()
      .resize(600, 600, { fit: 'cover', position: 'centre' })
      .webp({ quality: 82 })
      .toFile(destino);
  }
  return sharp(origen, { failOn: 'none' })
    .rotate()
    .resize({ width: 400, height: 240, fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .webp({ quality: 88 })
    .toFile(destino);
}

const avisos = [];
const personas = [];
const instituciones = [];
const usados = [];

const registros = cuerpo
  .map((f, i) => ({ fila: i + 2, datos: f }))
  .filter((r) => texto(r.datos[col['Nombre']]) !== '');

for (const { fila, datos } of registros) {
  const nombre = texto(datos[col['Nombre']]);
  const activo = texto(datos[col['Activo']]).toLowerCase();
  const tipoCrudo = texto(datos[col['Tipo']]).toLowerCase();
  const esInstitucion = /institu|organiz|aliad|entidad/.test(tipoCrudo);

  if (activo.startsWith('inactiv') || activo === 'no') {
    console.log(`  · ${nombre}: inactivo — no sale`);
    continue;
  }

  const rol = texto(datos[col['Rol o cargo']]);
  const resena = texto(datos[col['Reseña']]);
  const archivoFoto = texto(datos[col['Foto o logo']]);
  const orden = Number(texto(datos[col['Orden']])) || 999;

  let imagen;
  if (archivoFoto) {
    const real = existsSync(path.join(ENTRADA, archivoFoto)) ? archivoFoto : fotos.get(claveFoto(archivoFoto));
    if (real) {
      const nombreArchivo = `${esInstitucion ? 'i' : 'p'}-${slugify(nombre)}.webp`;
      const destino = path.join(SALIDA, nombreArchivo);
      if (APLICAR) {
        await mkdir(SALIDA, { recursive: true });
        const r = await optimizar(path.join(ENTRADA, real), destino, esInstitucion ? 'institucion' : 'persona');
        console.log(`  imagen: ${real} → ${nombreArchivo} ${r.width}×${r.height} (${kb(r.size)})`);
      }
      imagen = `/equipo/${nombreArchivo}`;
      usados.push(nombreArchivo);
    } else {
      avisos.push(`fila ${fila} (${nombre}): no se encontró imagenes-entrada/${archivoFoto}`);
    }
  }

  if (esInstitucion) {
    instituciones.push({
      nombre,
      rol: rol || 'Institución aliada',
      ...(resena ? { resena } : {}),
      ...(imagen ? { logo: imagen } : {}),
      ...(texto(datos[col['Enlace']]) ? { url: texto(datos[col['Enlace']]) } : {}),
      orden,
    });
  } else {
    const municipio = texto(datos[col['Municipio']]);
    personas.push({
      nombre,
      rol: rol || 'Colaborador',
      ...(resena ? { resena } : {}),
      ...(imagen ? { foto: imagen } : {}),
      ...(municipio ? { municipio } : {}),
      orden,
    });
  }
}

const ordenar = (lista) => lista.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'));
ordenar(personas);
ordenar(instituciones);

const limpiar = (lista) => lista.map(({ orden, ...resto }) => resto);
const datos = {
  _nota: 'Equipo de Voces Campesinas. Lo genera scripts/equipo.mjs desde la pestaña «Equipo» del Sheet (solo filas Activo). Las fotos y logos están en public/equipo/.',
  generado: new Date().toISOString(),
  origen: 'Sheet · pestaña Equipo (scripts/equipo.mjs)',
  personas: limpiar(personas),
  instituciones: limpiar(instituciones),
};

if (APLICAR) {
  await writeFile(DESTINO_JSON, `${JSON.stringify(datos, null, 2)}\n`, 'utf8');
  // Borra imágenes que ya no usa nadie (cambio de foto, persona que salió del equipo)
  if (existsSync(SALIDA)) {
    for (const f of await readdir(SALIDA)) {
      if (!usados.includes(f)) {
        await unlink(path.join(SALIDA, f));
        console.log(`  borrada imagen vieja: ${f}`);
      }
    }
  }
}

console.log(`\n${registros.length} filas en la hoja · ${personas.length} personas activas · ${instituciones.length} instituciones activas · modo ${APLICAR ? 'APLICAR' : 'simulación'}`);
for (const p of personas) console.log(`  · ${p.nombre} — ${p.rol}${p.municipio ? ` (${p.municipio})` : ''}`);
for (const i of instituciones) console.log(`  · ${i.nombre} — ${i.rol}`);
if (avisos.length) {
  console.log('\nAvisos:');
  for (const a of avisos) console.log(`  · ${a}`);
}
if (APLICAR) console.log('\nSiguiente paso: npm run build y revisar /equipo/.');
