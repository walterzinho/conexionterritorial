# Informe del portal — Conexión Territorial

**Para:** Jefe de redacción y equipo de agentes
**Fecha:** 14 de diciembre de 2026
**Proyecto:** `~/conexionterritorial` (Astro 7, sitio estático)

---

## 1. Qué es y en qué va

Sitio nuevo del portal de noticias de Voces Campesinas. Reemplaza el WordPress de
`portal.vocescampesinas.co` y el Google Sites de `www.vocescampesinas.co`.

Estado: **construido y funcionando en local**. Falta publicar en el servidor.

| Dato | Valor |
|---|---|
| Páginas generadas | 90 |
| Tiempo de build | ~5 s |
| JavaScript externo | 0 archivos (todo lo interactivo va inline) |
| Nota típica | 28 KB de HTML (el WordPress servía 132 KB) |
| Contenido actual | 17 notas importadas del WordPress, 9 categorías, 50 etiquetas |

---

## 2. Estructura del sitio

| Ruta | Qué es |
|---|---|
| `/` | Portada: ticker, destacados, menú de categorías, últimas, sidebar |
| `/noticias` | Todas las notas |
| `/category/<slug>/` | Sección por categoría |
| `/tag/<slug>/` | Etiqueta |
| `/archivo`, `/<año>/`, `/<año>/<mes>/` | Hemeroteca |
| `/<año>/<mes>/<día>/<slug>/` | Nota (misma URL que el WordPress: cero pérdida de SEO) |
| `/emisora` | Página de la emisora |
| `/programacion` | Parrilla semanal completa, con bloques de "Música de la Tierrita" |
| `/indicadores` | Clima, resultados de loterías y precios del campo |
| `/contacto` | Canales y formulario |
| `/rss.xml`, `/sitemap-index.xml` | Feed y mapa del sitio |

La barra inferior (reproductor) es común a todas las páginas y **no se corta al navegar**.

---

## 3. Cómo se publica (flujo editorial)

**Todo sale del Sheet "Paquetes de Información Multi Plataforma"**, pestaña de portal.

Reglas:

1. Se carga el contenido con estado `Generado`.
2. Redacción revisa y marca **`Aprobado Para Publicar` = TRUE**.
3. El importador publica solo esas filas y luego marca **`Publicado` = TRUE**, para no repetir.
4. Categorías: se toma **la primera** de la columna `Categoría` (viene con dos separadas por coma).
5. Imágenes: columnas `Imagen archivo` (nombre del archivo) e `Imagen ruta local` (referencia interna).
   El nombre lo define quien escribe el contenido.

Columnas reconocidas: `Item`, `Código`, `Fecha`, `Territorio`, `URL Fuente`, `Título SEO`, `Slug`,
`Extracto`, `Contenido Artículo`, `Categoría`, `Etiquetas`, `Imagen archivo`, `Imagen ruta local`,
`Texto Alternativo Imagen Destacada`, `Generado`, `Aprobado Para Publicar`, `Publicado`,
`Preparado`, `Publicitado`, `URL Portal`.

**Bloqueo actual:** para *escribir* el `Publicado` de vuelta hace falta la llave JSON del service
account `hermes-sheet@voces-campesinas.iam.gserviceaccount.com`. Leer ya funciona porque el enlace
está público. Sin la llave, el marcado de `Publicado` queda manual.

---

## 4. Otras fuentes de datos

| Dato | Origen | Script | Frecuencia |
|---|---|---|---|
| Parrilla de programas | `programacion.json` del panel de Poporo | `scripts/sync-programacion.mjs` | cuando cambie la parrilla |
| Loterías | nacionalloteria.com (respaldo: Boyacá y Cundinamarca oficiales) | `scripts/loteria.mjs` | diaria, media mañana |
| Clima | Open-Meteo + geolocalización del visitante | componente en vivo | cada visita |
| Precios del campo | SIPSA/DANE (boletín semanal) | pendiente de cargar | semanal |
| Publicidad | `src/data/publicidad.json` + `public/publicidad/` | se edita a mano | cuando cambie la campaña |

---

## 5. Comandos

```bash
npm install                 # dependencias
npm run dev                 # servidor local
npm run build               # genera dist/
node scripts/sync-programacion.mjs
node scripts/loteria.mjs
node scripts/import-wp.mjs  # solo para reimportar el WordPress
```

---

## 6. Reglas de estilo acordadas

- **Nada en mayúsculas sostenidas**: títulos, botones, categorías y nombres van en caja normal.
  Solo la primera letra; artículos y preposiciones en minúscula.
- Las imágenes ilustrativas llevan el sello **"Imagen de referencia"** en el pie de foto.
- Los titulares se respetan tal como los escribe el equipo (no se reescriben).
- La publicidad rota una pieza distinta por cada cambio de página.

---

## 7. Pendientes

1. **Llave del service account** (JSON) → permite marcar `Publicado` automáticamente.
2. **Programar la corrida diaria** de loterías (cron de Hermes o tarea de Windows).
3. **Canales de contacto**: WhatsApp, teléfonos y emisoras aliadas para `/contacto`.
4. **Publicación en el servidor** (Contabo VPS, Nginx + NPM) y redirección 301 de `portal.` a `www`.
5. Imágenes locales en `imagenes-entrada/` para dejar de depender del WordPress.
