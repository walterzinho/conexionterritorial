#!/usr/bin/env node
/**
 * Prepara audios para subirlos a AzuraCast (biblioteca audiovisual).
 *
 *   npm run audio -- "C:\\ruta\\episodio.wav"
 *   npm run audio -- "C:\\ruta\\carpeta-de-pregrabados" --programa region --fecha 2026-12-20
 *
 * Opciones:
 *   --programa campesinos|region   Programa al que pertenece (si no se da, se adivina por el nombre)
 *   --fecha AAAA-MM-DD             Fecha del episodio (por omisión, hoy en Colombia)
 *   --salida carpeta               Carpeta de salida (por omisión: audio-listo/ en la raíz del proyecto)
 *   --sin-normalizar               Solo convierte a MP3 mono 128 kbps, sin tocar la sonoridad
 *
 * Deja cada audio como MP3 mono 44,1 kHz 128 kbps CBR, sonoridad −16 LUFS y pico −1 dBTP
 * (Spotify normaliza a −14 y Apple a −16; en la web nada normaliza), con el nombre listo para subir:
 *   magazin-campesinos-accion_2026-12-20_nuevo-presidente-2026.mp3
 *
 * Requiere ffmpeg y ffprobe en el PATH.
 */
import { spawnSync } from 'node:child_process';
import { mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const RAIZ = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const PROGRAMAS = {
  campesinos: { nombre: 'Magazín Campesinos en Acción', prefijo: 'magazin-campesinos-accion' },
  region: { nombre: 'Magazín Región Activa', prefijo: 'magazin-region-activa' },
};
const EXT = new Set(['.wav', '.mp3', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.wma', '.aif', '.aiff']);
const UA_OBJETIVO = { I: -16, TP: -1, LRA: 11 };

const normal = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const slugify = (s) =>
  normal(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 60) || 'episodio';

const ayuda = () => {
  console.log(`Prepara audios para AzuraCast (MP3 mono 44,1 kHz 128 kbps, −16 LUFS, pico −1 dBTP).

  npm run audio -- "ruta\\del\\audio.wav" [más archivos o una carpeta…]
      [--programa campesinos|region] [--fecha AAAA-MM-DD]
      [--salida carpeta] [--sin-normalizar]

Ejemplos:
  npm run audio -- "C:\\Users\\WalterzinhoLenovo\\Music\\Nuevo Presidente.wav"
  npm run audio -- "C:\\Users\\WalterzinhoLenovo\\Music\\pregrabados" --programa region --fecha 2026-12-20

Los archivos listos quedan en audio-listo\\ con el nombre
magazin-campesinos-accion_AAAA-MM-DD_tema.mp3 (o magazin-region-activa_…).`);
};

const args = process.argv.slice(2);
let programa = null;
let fecha = null;
let salida = path.join(RAIZ, 'audio-listo');
let sinNormalizar = false;
const entradas = [];

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--ayuda' || a === '-h' || a === '--help') {
    ayuda();
    process.exit(0);
  } else if (a === '--programa' || a.startsWith('--programa=')) {
    programa = normal(a.includes('=') ? a.split('=')[1] : args[++i]);
  } else if (a === '--fecha' || a.startsWith('--fecha=')) {
    fecha = (a.includes('=') ? a.split('=')[1] : args[++i] ?? '').trim();
  } else if (a === '--salida' || a.startsWith('--salida=')) {
    salida = path.resolve(a.includes('=') ? a.split('=')[1] : args[++i] ?? '.');
  } else if (a === '--sin-normalizar') {
    sinNormalizar = true;
  } else if (a.startsWith('--')) {
    console.error(`Opción desconocida: ${a}\n`);
    ayuda();
    process.exit(1);
  } else {
    entradas.push(a);
  }
}

if (!entradas.length) {
  ayuda();
  process.exit(0);
}
if (programa && !PROGRAMAS[programa]) {
  console.error(`Programa desconocido: «${programa}». Usa campesinos o region.`);
  process.exit(1);
}
if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
  console.error('La fecha va como AAAA-MM-DD, por ejemplo 2026-12-20.');
  process.exit(1);
}
if (!fecha) fecha = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());

// ffmpeg / ffprobe
for (const bin of ['ffmpeg', 'ffprobe']) {
  const r = spawnSync(bin, ['-version'], { encoding: 'utf8' });
  if (r.error) {
    console.error(`No se encontró ${bin} en el PATH. Instálalo (winget install Gyan.FFmpeg) y vuelve a abrir la terminal.`);
    process.exit(1);
  }
}

// Lista de archivos de entrada (se aceptan carpetas)
const archivos = [];
for (const e of entradas) {
  const abs = path.resolve(e);
  let st;
  try {
    st = await stat(abs);
  } catch {
    console.error(`No existe: ${abs}`);
    process.exitCode = 1;
    continue;
  }
  if (st.isDirectory()) {
    const lista = (await readdir(abs))
      .filter((f) => EXT.has(path.extname(f).toLowerCase()))
      .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    if (!lista.length) console.error(`Sin audios en ${abs}`);
    for (const f of lista) archivos.push(path.join(abs, f));
  } else if (EXT.has(path.extname(abs).toLowerCase())) {
    archivos.push(abs);
  } else {
    console.error(`Formato no reconocido (se aceptan ${[...EXT].join(', ')}): ${abs}`);
    process.exitCode = 1;
  }
}
if (!archivos.length) process.exit(process.exitCode || 1);

await mkdir(salida, { recursive: true });

function probe(archivo) {
  const r = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,channels,sample_rate', '-of', 'json', archivo],
    { encoding: 'utf8' }
  );
  try {
    const j = JSON.parse(r.stdout || '{}');
    const s = (j.streams ?? []).find((x) => x.codec_name) ?? {};
    return {
      duracion: Number(j.format?.duration) || 0,
      canales: Number(s.channels) || 0,
      sr: Number(s.sample_rate) || 0,
      codec: s.codec_name || '',
      bytes: Number(j.format?.size) || 0,
    };
  } catch {
    return null;
  }
}

/** Último objeto JSON que contiene las claves dadas dentro del stderr de ffmpeg. */
function bloqueJson(texto, clave) {
  const limpio = String(texto || '');
  const idx = limpio.lastIndexOf(clave);
  if (idx < 0) return null;
  const ini = limpio.lastIndexOf('{', idx);
  const fin = limpio.indexOf('}', idx);
  if (ini < 0 || fin < 0) return null;
  try {
    return JSON.parse(limpio.slice(ini, fin + 1));
  } catch {
    return null;
  }
}

const mmss = (s) => {
  const n = Math.round(Number(s) || 0);
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const r = n % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
};

const temaDe = (archivo) => {
  const base = path.basename(archivo, path.extname(archivo)).replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Episodio';
};

const nombreLibre = async (dir, base) => {
  let cand = path.join(dir, `${base}.mp3`);
  for (let n = 2; ; n++) {
    try {
      await stat(cand);
      cand = path.join(dir, `${base}-${n}.mp3`);
    } catch {
      return cand;
    }
  }
};

console.log(`Programa: ${programa ? PROGRAMAS[programa].nombre : 'según el nombre de cada archivo'}`);
console.log(`Fecha: ${fecha} · Destino: ${salida}\n`);

let ok = 0;
let fallos = 0;
for (const archivo of archivos) {
  const tema = temaDe(archivo);
  const info = probe(archivo);
  if (!info || !info.duracion) {
    console.error(`✗ ${path.basename(archivo)}: no se pudo leer con ffprobe`);
    fallos += 1;
    continue;
  }

  // Programa: --programa o se adivina por el nombre del archivo
  const claveProg = programa ?? (normal(tema).includes('region activa') ? 'region' : 'campesinos');
  const prog = PROGRAMAS[claveProg];
  const nombreOut = `${prog.prefijo}_${fecha}_${slugify(tema)}`;
  const salidaArchivo = await nombreLibre(salida, nombreOut);

  let af = 'aresample=44100';
  let lufs = null;
  let pico = null;
  if (!sinNormalizar) {
    // Pasada 1: medir loudness
    const med = spawnSync(
      'ffmpeg',
      ['-hide_banner', '-nostats', '-i', archivo, '-af', `loudnorm=I=${UA_OBJETIVO.I}:TP=${UA_OBJETIVO.TP}:LRA=${UA_OBJETIVO.LRA}:print_format=json`, '-f', 'null', '-'],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
    );
    const m = bloqueJson(med.stderr, '"input_i"');
    if (m && Number.isFinite(Number(m.input_i))) {
      af =
        `loudnorm=I=${UA_OBJETIVO.I}:TP=${UA_OBJETIVO.TP}:LRA=${UA_OBJETIVO.LRA}` +
        `:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}` +
        `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true:print_format=json,aresample=44100`;
      lufs = Number(m.input_i);
      pico = Number(m.input_tp);
    } else {
      console.error(`  aviso: no se pudo medir la sonoridad de «${tema}»; se normaliza en una pasada`);
      af = `loudnorm=I=${UA_OBJETIVO.I}:TP=${UA_OBJETIVO.TP}:LRA=${UA_OBJETIVO.LRA},aresample=44100`;
    }
  }

  // Pasada 2: convertir a MP3 mono 44,1 kHz 128 kbps CBR y escribir etiquetas
  const conv = spawnSync(
    'ffmpeg',
    [
      '-y', '-hide_banner', '-nostats',
      '-i', archivo,
      '-map_metadata', '-1',
      '-af', af,
      '-ac', '1',
      '-ar', '44100',
      '-c:a', 'libmp3lame',
      '-b:a', '128k',
      '-metadata', `title=${tema}`,
      '-metadata', `artist=${prog.nombre}`,
      '-metadata', `album=${prog.nombre}`,
      '-metadata', `date=${fecha}`,
      '-metadata', 'genre=Podcast',
      salidaArchivo,
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  );
  if (conv.status !== 0) {
    console.error(`✗ ${path.basename(archivo)}: ffmpeg falló`);
    console.error(String(conv.stderr || '').split('\n').slice(-6).join('\n'));
    fallos += 1;
    continue;
  }

  const out = probe(salidaArchivo);
  const salidaLufs = bloqueJson(conv.stderr, '"output_i"');
  ok += 1;
  const partes = [
    mmss(out?.duracion),
    `${((out?.bytes || 0) / (1024 * 1024)).toFixed(1)} MB`,
    `${out?.canales || 1} canal${(out?.canales || 1) === 1 ? '' : 'es'} · ${Math.round((out?.sr || 44100) / 1000)} kHz`,
  ];
  if (salidaLufs) {
    partes.push(`${Number(salidaLufs.output_i).toFixed(1)} LUFS`, `pico ${Number(salidaLufs.output_tp).toFixed(1)} dBTP`);
  } else if (lufs !== null) {
    partes.push(`entrada ${lufs.toFixed(1)} LUFS`, `pico ${pico.toFixed(1)} dBTP`);
  }
  console.log(`✓ ${tema}`);
  console.log(`   ${path.basename(archivo)} (${mmss(info.duracion)}${info.canales > 1 ? ', estéreo' : ''}) → ${path.relative(process.cwd(), salidaArchivo)}`);
  console.log(`   ${partes.join(' · ')}`);
}

console.log(`\n${ok} archivo(s) listo(s)${fallos ? ` · ${fallos} con error` : ''}.`);
if (ok) {
  console.log('Súbelos a AzuraCast con: título con el tema, descripción de 50–100 palabras, número de episodio');
  console.log('consecutivo y fecha. Luego, en el proyecto: npm run podcast && npm run build');
}
if (fallos) process.exitCode = 1;
