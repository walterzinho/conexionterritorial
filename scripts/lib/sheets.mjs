/**
 * Cliente mínimo de Google Sheets con cuenta de servicio.
 * Sin dependencias: firma el JWT con el módulo crypto de Node y habla REST con la API v4.
 *
 * La llave se lee de GOOGLE_APPLICATION_CREDENTIALS o de la ruta por defecto del proyecto.
 */
import { readFile } from 'node:fs/promises';
import { createSign } from 'node:crypto';

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

export const RUTA_LLAVE =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ??
  'C:/Users/WalterzinhoLenovo/AppData/Local/hermes/profiles/walter-sosa---jefe-editor-orquestador/equipo-voces/credenciales/service_account.json';

const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function leerCuenta(ruta = RUTA_LLAVE) {
  const cuenta = JSON.parse(await readFile(ruta, 'utf8'));
  if (cuenta.type !== 'service_account') throw new Error('El archivo no es una cuenta de servicio');
  return cuenta;
}

let cacheToken = null;

export async function token(cuenta) {
  if (cacheToken && cacheToken.exp > Date.now() + 60_000) return cacheToken.valor;

  const ahora = Math.floor(Date.now() / 1000);
  const cabecera = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const cuerpo = b64url(
    JSON.stringify({
      iss: cuenta.client_email,
      scope: SCOPE,
      aud: TOKEN_URL,
      exp: ahora + 3600,
      iat: ahora,
    })
  );
  const firma = b64url(createSign('RSA-SHA256').update(`${cabecera}.${cuerpo}`).sign(cuenta.private_key));

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${cabecera}.${cuerpo}.${firma}`,
    }),
  });

  const datos = await res.json();
  if (!res.ok) throw new Error(`token: ${datos.error} ${datos.error_description ?? ''}`.trim());

  cacheToken = { valor: datos.access_token, exp: Date.now() + datos.expires_in * 1000 };
  return cacheToken.valor;
}

async function api(cuenta, ruta, opciones = {}) {
  const t = await token(cuenta);
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${ruta}`, {
    ...opciones,
    headers: {
      Authorization: `Bearer ${t}`,
      'Content-Type': 'application/json',
      ...(opciones.headers ?? {}),
    },
  });
  const texto = await res.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = { raw: texto };
  }
  if (!res.ok) {
    throw new Error(
      `Sheets ${res.status}: ${datos?.error?.message ?? texto.slice(0, 200)}${res.status === 403 ? ' (¿el Sheet está compartido con la cuenta de servicio como Editor?)' : ''}`
    );
  }
  return datos;
}

export async function hojas(cuenta, id) {
  const meta = await api(cuenta, id, { method: 'GET' });
  return meta.sheets.map((s) => ({
    titulo: s.properties.title,
    id: s.properties.sheetId,
    filas: s.properties.gridProperties?.rowCount,
    columnas: s.properties.gridProperties?.columnCount,
  }));
}

export async function valores(cuenta, id, rango) {
  const datos = await api(cuenta, `${id}/values/${encodeURIComponent(rango)}?valueRenderOption=UNFORMATTED_VALUE`, {
    method: 'GET',
  });
  return datos.values ?? [];
}

export async function escribir(cuenta, id, cambios) {
  // cambios: [{ rango: 'Hoja!P12', valor: true }]
  return api(cuenta, `${id}/values:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: cambios.map((c) => ({ range: c.rango, values: [[c.valor]] })),
    }),
  });
}

/** Agrega filas al final de la tabla. */
export async function anexar(cuenta, id, rango, filas) {
  return api(cuenta, `${id}/values/${encodeURIComponent(rango)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
    method: 'POST',
    body: JSON.stringify({ values: filas }),
  });
}

/** Convierte 1 → A, 27 → AA */
export function columna(n) {
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Amplía la pestaña si su grilla no llega a `totalColumnas` (p. ej. para agregar una columna nueva). */
export async function asegurarColumnas(cuenta, id, titulo, totalColumnas) {
  const hs = await hojas(cuenta, id);
  const h = hs.find((x) => x.titulo === titulo);
  if (!h) throw new Error(`no existe la pestaña «${titulo}»`);
  const faltan = totalColumnas - (h.columnas ?? 0);
  if (faltan <= 0) return false;
  await api(cuenta, `${id}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({ requests: [{ appendDimension: { sheetId: h.id, dimension: 'COLUMNS', length: faltan } }] }),
  });
  return true;
}

/**
 * Pone una lista desplegable (validación de datos) en una columna de una pestaña.
 * `indiceColumna` es 0-based (A=0). Deja la lista abierta: también se puede escribir otro valor.
 */
export async function validarLista(cuenta, id, { titulo, indiceColumna, desde = 2, hasta = 600, opciones = [], mensaje = '' }) {
  const hs = await hojas(cuenta, id);
  const h = hs.find((x) => x.titulo === titulo);
  if (!h) throw new Error(`no existe la pestaña «${titulo}»`);
  return api(cuenta, `${id}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          setDataValidation: {
            range: {
              sheetId: h.id,
              startRowIndex: desde - 1,
              endRowIndex: hasta,
              startColumnIndex: indiceColumna,
              endColumnIndex: indiceColumna + 1,
            },
            rule: {
              condition: { type: 'ONE_OF_LIST', values: opciones.map((o) => ({ userEnteredValue: o })) },
              showCustomUi: true,
              strict: false,
              ...(mensaje ? { inputMessage: mensaje } : {}),
            },
          },
        },
      ],
    }),
  });
}

/** Crea una pestaña nueva si no existe y devuelve su id. */
export async function agregarHoja(cuenta, id, titulo, { filas = 1000, columnas = 16 } = {}) {
  const existentes = await hojas(cuenta, id);
  const ya = existentes.find((h) => h.titulo === titulo);
  if (ya) return ya.id;
  const res = await api(cuenta, `${id}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          addSheet: {
            properties: { title: titulo, gridProperties: { rowCount: filas, columnCount: columnas } },
          },
        },
      ],
    }),
  });
  return res.replies[0].addSheet.properties.sheetId;
}
