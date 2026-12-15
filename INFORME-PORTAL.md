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
| `/` | Portada: ticker (titulares con los indicadores del día intercalados), destacados, menú de categorías, últimas, sidebar |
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
5. Imágenes: columna `Imagen archivo` (nombre del archivo). El nombre lo define quien escribe el contenido.
   Las fotos se optimizan a WebP de 1400 px. Las horizontales se recortan al 16:9 del portal (se espera
   que el material nuevo venga en 16:9); las verticales o cuadradas se montan sobre un lienzo 16:9 con
   la foto completa y los lados desenfocados, para no recortarlas.
6. Procedencia de la foto: columna **`Tipo de imagen`** (lista desplegable, va junto a `Imagen archivo`):
   - `Referencia` → ilustrativa o generada con IA. Lleva el sello **"Imagen de referencia"**.
   - `Propia` → foto tomada por la emisora o enviada por la comunidad. Lleva el sello **"Imagen propia"**.
   - `Oficial` → afiche, cartel o pieza publicada por la entidad. **No lleva sello.**
   - `Promoción` → pieza gráfica de la propia emisora (promo de un programa, publicidad, portada
     institucional). **No lleva sello.**
   - Vacía = `Referencia`. Para las notas ya publicadas, después de marcar la columna se corre
     `node scripts/sincronizar-tipo-imagen.mjs --aplicar`, que pasa el valor al frontmatter
     (`tipoImagen`) cruzando `codigoSheet`, slug o título.

Columnas reconocidas: `Item`, `Código`, `Fecha`, `Territorio`, `URL Fuente`, `Título SEO`, `Slug`,
`Extracto`, `Contenido Artículo`, `Categoría`, `Etiquetas`, `Imagen archivo`, `Tipo de imagen`,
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
| Baloto, Revancha, MiLoto y ColorLOTO | baloto.com (HTML servido por el servidor) | `scripts/baloto.mjs` | después de cada sorteo |
| Dólar, euro, oro, plata y bitcoin | Yahoo Finance (gráficos, sin llave) | `scripts/mercados.mjs` | diaria, con cada build programado |
| Clima | Open-Meteo + geolocalización del visitante | `ClimaBarra.astro` (en la barra fija del reproductor) | cada visita |
| Loterías en el sidebar | `src/data/loteria.json` | `IndicadoresMini.astro` | con cada `npm run loteria` + build |
| Precios del campo | SIPSA/DANE, boletín semanal de precios mayoristas (anexo Excel de la página del DANE) | `scripts/precios.mjs` → `src/data/precios.json` | semanal (lunes) |
| Publicidad | banners en `imagenes-entrada/` (los que empiezan con «Banner» van a la franja horizontal; «FICT - Banner» es la pieza lateral) | `npm run publicidad` → WebP en `public/publicidad/` + `src/data/publicidad.json` | cuando cambie la campaña |

---

## 5. Comandos

```bash
npm install                 # dependencias
npm run dev                 # servidor local
npm run build               # genera dist/
npm run publicar            # simulación: qué se publicaría del Sheet
npm run publicar:aplicar    # publica y marca Publicado + URL Portal
npm run loteria             # resultados de loterías
npm run baloto              # Baloto, Revancha, MiLoto y ColorLOTO
npm run mercados            # dólar, euro, oro, plata y bitcoin
npm run publicidad          # banners desde imagenes-entrada/ a la franja y el lateral
npm run precios             # precios mayoristas del campo (SIPSA/DANE, semanal)
npm run momentos            # publica los momentos aprobados de la pestaña Momentos
npm run momentos:aplicar    # ídem, escribiendo de verdad
node scripts/sync-programacion.mjs
node scripts/normalizar-categorias.mjs   # mantiene las secciones y sus conteos
node scripts/import-wp.mjs  # solo para reimportar el WordPress
npm run imagenes            # qué notas ya tienen su foto en imagenes-entrada/
npm run imagenes:aplicar    # copia la foto, la optimiza y actualiza la nota
node scripts/sincronizar-tipo-imagen.mjs [--aplicar]   # Tipo de imagen del Sheet → nota
npm run conciliar           # notas del sitio que no tienen fila en el Sheet
```

---

## 6. Reglas de estilo acordadas

- **Nada en mayúsculas sostenidas**: títulos, botones, categorías y nombres van en caja normal.
  Solo la primera letra; artículos y preposiciones en minúscula.
- Las imágenes ilustrativas llevan el sello **"Imagen de referencia"** en el pie de foto; las fotos
  propias o enviadas llevan **"Imagen propia"**; los afiches oficiales y las piezas de promoción
  **no llevan sello**.
- Los titulares se respetan tal como los escribe el equipo (no se reescriben).
- **Bloque Momentos en la portada**: la última foto publicada en `/momentos/` ocupa un panel grande
  (16:9) con el sello «Momento», fecha y lugar, y a su lado van dos notas al azar —una de
  Programación y una de Musicografías— que cambian en cada build. El bloque solo se dibuja cuando
  hay al menos un momento publicado. Componente: `src/components/MomentosHome.astro`.
- La franja horizontal es un carrusel: avanza sola cada 6 s con fundido, tiene puntos para saltar de
  pieza, se pausa al pasar el mouse y no arranca si el sistema pide menos movimiento. Está en la
  portada y al final de cada sección (categoría con notas), además de etiquetas, Todas las noticias,
  archivo, año y mes. La lateral rota una pieza
  distinta por cada cambio de página. Las piezas de la franja se
  normalizan a 1280×253 y las laterales a 300 px de ancho; si un banner es más alto que esa
  proporción se le rellena con su propio fondo desenfocado, nunca se recorta.

---

## 7. Pendientes

1. **Publicación en el servidor** (Contabo VPS, Nginx + NPM) y redirección 301 de `portal.` a `www`.
   Se hace cuando el equipo de desarrollo termine la revisión.
2. **Cron de publicación**: mientras no exista, la publicación es manual (ver sección 9).
3. **Canales de contacto**: WhatsApp, teléfonos y emisoras aliadas para `/contacto`.
4. Imágenes locales en `imagenes-entrada/` para dejar de depender del WordPress.

---

## 8. Secciones del portal

Una sola categoría por nota. La lista se mantiene en `scripts/normalizar-categorias.mjs` y los
conteos se recalculan con ese script; la traducción desde las etiquetas del Sheet vive en
`src/data/categorias-sheet.json`.

| Sección | Slug | Notas hoy |
|---|---|---|
| #SoyCampesino | `soycampesino` | 5 |
| Producción | `produccion` | 3 |
| Ganadería | `ganaderia` | 2 |
| Medio ambiente | `medio-ambiente` | 1 |
| Personajes | `personajes` | 0 (aparece con la primera nota) |
| Musicografías | `musicografias` | 2 |
| Eventos | `eventos` | 2 |
| Programación | `programacion` | 1 |
| Tecnología | `tecnologia` | 1 |

Se retiraron **Deporte** (sus notas pasaron a #SoyCampesino y Eventos) y **Música** (pasó a
Musicografías).

---

## 9. Cómo se publica hoy (manual) y mañana (automático)

**Hoy, manual.** El editor marca `Aprobado Para Publicar = TRUE` en el Sheet y alguien corre
`npm run publicar:aplicar`. El script:

1. lee la hoja `Portal Noticias` con la cuenta de servicio;
2. toma las filas aprobadas y no publicadas;
3. traduce la primera categoría a una sección (si no la conoce, no publica la fila y avisa);
4. copia la imagen desde `imagenes-entrada/` a `public/noticias/<slug>/`;
5. escribe `src/content/noticias/<slug>.md`;
6. marca `Publicado = TRUE` y llena `URL Portal` en el Sheet.

Guardias: no republica si ya hay URL, si el slug ya existe o si el título se parece al 62 % o más
a una nota publicada. `--forzar` las salta.

**Mañana, automático.** El mismo comando desde un cron (6:30 a. m.), seguido de `npm run build` y
el despliegue. La publicación manual y el cron usan exactamente el mismo script, así que no hay dos
caminos que se puedan desincronizar.

---

## 10. Traspaso al equipo de desarrollo

- Repositorio: `~/conexionterritorial` (Astro 7, salida estática).
- Nada de base de datos ni servidor de aplicaciones: `dist/` se sirve con Nginx.
- Scripts en `scripts/`: `publicar.mjs` (Sheet), `loteria.mjs`, `sync-programacion.mjs`,
  `normalizar-categorias.mjs`, `import-wp.mjs`, `generar-publicidad.mjs`, `importar-publicidad.mjs`,
  `precios.mjs`, `baloto.mjs`, `mercados.mjs`. La guía para redacción es `GUIA-PUBLICACION.md`. Los momentos (galería de fotos propias) se
  publican con `scripts/publicar-momentos.mjs` desde la pestaña `Momentos` y se ven en `/momentos/`.
- La llave del Sheet **no** está en el repositorio. Vive en
  `…\hermes\profiles\walter-sosa---jefe-editor-orquestador\equipo-voces\credenciales\service_account.json`
  y se lee por `GOOGLE_APPLICATION_CREDENTIALS`. En el servidor debe ir fuera del árbol web,
  con permisos solo para el usuario que corre el cron.
- El contenido no se edita a mano: sale del Sheet. Las secciones se cambian en
  `src/data/categorias-sheet.json` y `scripts/normalizar-categorias.mjs`.

---

## 11. Lista de paso a producción (no ejecutada)

Nada de esto se toca mientras el portal esté en desarrollo.

1. **Dominio.** Hoy `vocescampesinas.co` apunta a Google Sites (162.215.226.4) y
   `portal.vocescampesinas.co` al VPS. En producción el portal vive en `www.vocescampesinas.co`:
   cambiar el DNS del dominio hacia el VPS y dejar `portal.` como redirección 301 permanente.
2. **URL del sitio en el código.** `src/consts.ts` (`SITE_URL`) y `astro.config.mjs` (`site`).
   Con eso se regeneran solos canonical, Open Graph, sitemap y RSS.
3. **Imágenes propias.** Las 17 notas todavía cargan la portada desde
   `wp-content/uploads`. Al retirar WordPress se rompen, y con ellas la vista previa al compartir.
   Antes de apagar WordPress hay que copiarlas a `public/noticias/`.
4. **Google Analytics.** Pegar el `G-XXXXXXXXXX` en `GA_ID` (`src/consts.ts`). El código ya está.
5. **Search Console.** Verificar el dominio y enviar `https://www.vocescampesinas.co/sitemap-index.xml`.
6. **Cron.** Primero una corrida manual con `--aplicar` sobre una fila aprobada, revisar la nota
   publicada, y solo entonces programar el cron (6:30 a. m.: `publicar:aplicar` → `build` → subida).
   **No está programado**: hoy no existe ninguna tarea activa. Cuando se pase a producción hacen
   falta tres tareas: publicación (6:30 a. m.), loterías, baloto y mercados (`npm run loteria && npm run baloto && npm run mercados`
   dos veces al día, por ejemplo 8:30 y 22:40, porque hay sorteos en la noche), los precios del
   campo (`npm run precios`, lunes) y, si se quiere,
   el respaldo de las imágenes. Las tres terminan con `npm run build` + subida.
7. **Redes.** Facebook: basta la URL del artículo, la tarjeta la arma el Open Graph.
   Instagram: no acepta publicaciones de solo enlace; necesita imagen (4:5), texto y el enlace en
   la biografía. Conviene tener las imágenes locales antes de automatizar.


