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
| Páginas generadas | 123 archivos HTML en `dist/` |
| Tiempo de build | ~5 s |
| JavaScript externo | 0 archivos (todo lo interactivo va inline) |
| Nota típica | 28 KB de HTML (el WordPress servía 132 KB) |
| Contenido actual | 21 notas (17 importadas de WordPress + VOCES-006-PN-Suba_Ancestral, VOCES-007-PN-Mujeres_Meta, VOCES-008-PN-Arroz_Colombia y VOCES-009-PN-Paisaje_Agropecuario publicadas desde el Sheet), 8 de las 9 secciones con notas, 67 etiquetas |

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
| `/quienes-somos` | Página institucional única: quiénes somos, misión, visión 2031, objetivos, criterios y cómo escucharnos (fusiona las antiguas La emisora y Quiénes somos) |
| `/programacion` | Parrilla semanal completa, con bloques de "Música de la Tierrita" |
| `/indicadores` | Clima, resultados de loterías y precios del campo |
| `/editorial` | Editorial: la voz de la emisora (categoría `editorial`); estado vacío hasta el primer editorial |
| `/opinion` | Opinión: columnas firmadas (categoría `opinion`); estado vacío hasta la primera columna |
| `/contacto` | Canales directos (correo `emisora@vocescampesinas.co`) y botón a «Escríbenos» de app.vocescampesinas.co |
| `/aviso-legal` | Aviso legal y privacidad: condiciones de uso y política de tratamiento de datos del portal y de la señal en vivo |
| `/rss.xml`, `/sitemap-index.xml` | Feed y mapa del sitio |

Las direcciones antiguas `/emisora` y `/about` redirigen a `/quienes-somos` (redirecciones en
`astro.config.mjs`; en el VPS conviene además un 301 en Nginx).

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
7. Destacados de portada: columna **`Destacado`** (casilla TRUE/FALSE, al final, después de `Autor y
   cargo`). TRUE = la nota va a la franja «Destacados del campo»; vacío o FALSE = no está destacada. Al
   publicar se escribe en el frontmatter (`destacado`); para las notas ya publicadas se corre
   `npm run destacados:aplicar` (`scripts/destacados.mjs`: cruza `codigoSheet`, slug o título ≥0.40 y
   prefiere la fila con `Publicado` si hay duplicados). La columna manda: las marcas que traía el
   WordPress se limpiaron. **La franja tiene 5 casillas y solo cuentan las 5 marcadas con fecha de
   publicación más reciente**: aunque el Sheet marque 10, las marcadas más viejas no salen; si hay menos
   de 5 marcadas, se completa con las notas no marcadas más recientes (nunca opinión ni editoriales). El
   aviso de la casilla en el Sheet lo explica, y `getDestacadas()` ordena las marcadas por `pubDate`
   descendente antes de recortar a 5. La portada excluye las destacadas de «Últimas noticias».

8. **Actualizar una nota ya publicada**: se corrige la fila en el Sheet y se corre
   `node scripts/publicar.mjs --fila N --forzar --aplicar` (sin `--fila` no la toca porque ya tiene
   `URL Portal`). Reescribe el `.md` completo desde la fila —frontmatter, cuerpo y foto—, así que
   cualquier retoque hecho a mano en el `.md` se pierde; luego `npm run build`. Cuidado: `--forzar`
   también se salta las guardias de duplicado.
9. El **cuerpo** de la celda `Contenido Artículo` pasa a markdown así: las líneas de prosa se unen
   con espacio; las líneas de lista (`- `, `* `, `• `, `1. `) quedan una por línea como lista real;
   las de `## …` son subtítulos propios. Ejemplo: las cuatro variedades de papa de la nota de Suba
   solo salieron como viñetas cuando el equipo las dejó una por línea en el Sheet **y** el publicador
   dejó de unirlas con espacio (`cuerpoDesdeSheet()` en `scripts/publicar.mjs`).

Columnas reconocidas: `Item`, `Código`, `Fecha`, `Territorio`, `URL Fuente`, `Título SEO`, `Slug`,
`Extracto`, `Contenido Artículo`, `Categoría`, `Etiquetas`, `Imagen archivo`, `Tipo de imagen`,
`Texto Alternativo Imagen Destacada`, `Generado`, `Aprobado Para Publicar`, `Publicado`,
`Preparado`, `Publicitado`, `URL Portal`, `Autor y cargo`, `Destacado`.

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
| Podcast (Biblioteca audiovisual) | AzuraCast (API pública o RSS del podcast) | `scripts/sync-podcast.mjs` (pendiente cuando existan los podcast en AzuraCast) → `src/data/podcast.json` | al subir episodios |
| Videos (Biblioteca audiovisual) | hoja `Videos` del Sheet | `npm run videos:aplicar` → miniatura local en `public/biblioteca/videos/` + `src/data/videos.json` | cuando se publique un video |

---

## 5. Comandos

```bash
npm install                 # dependencias
npm run dev                 # servidor local
npm run build               # genera dist/
npm run publicar            # simulación: qué se publicaría del Sheet
npm run publicar:aplicar    # publica y marca Publicado + URL Portal
node scripts/publicar.mjs --fila N --forzar --aplicar   # republica una nota ya publicada con los cambios del Sheet
npm run destacados          # simulación: qué notas entran o salen de destacados según el Sheet
npm run destacados:aplicar  # aplica la columna Destacado al frontmatter de las notas publicadas
npm run videos              # simulación: videos de la hoja «Videos» → src/data/videos.json
npm run videos:aplicar      # ídem, descargando miniaturas y marcando Publicado
npm run podcast             # sincroniza los podcast de AzuraCast → src/data/podcast.json
npm run audio -- "archivo.wav"  # MP3 mono 128 kbps, −16 LUFS y nombre listo para AzuraCast (a audio-listo/)
node scripts/portadas-biblioteca.mjs   # portadas 1400×1400 y variantes de la Biblioteca audiovisual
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
- **Magazín** se escribe con z, y su plural es **magazines** (nunca «magacín», «magacines» ni «magazínes»).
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

**Contenido (equipo editorial)**

1. Clasificar `Tipo de imagen` en `Portal Noticias`: 50 de las 54 filas están vacías (solo 4 tienen valor).
2. Llenar la pestaña `Equipo` (9 colaboradores e instituciones) y la pestaña `Aliados`; dejar fotos y
   logos en `imagenes-entrada/`.
3. **Personajes**: la sección existe vacía y todavía no tiene pestaña ni página (a decidir si se arma
   como `Momentos` / `Equipo`).
4. Textos definitivos de `/quienes-somos` (el borrador de misión, visión 2031, objetivos y criterios está
   publicado para corrección del equipo) y revisión de abogado del borrador de `/aviso-legal`; canales
   reales de `/contacto` (WhatsApp y teléfono están en `null`). `contacto@vocescampesinas.co` todavía no
   existe: el portal usa `emisora@vocescampesinas.co`.
5. Foto del tejo en mayor resolución (la actual es de 355×200).
6. Editorial semanal: elegir el día de publicación y publicar el primer editorial y la primera columna de
   opinión (las páginas y los enlaces de primer nivel ya están listos).
7. Aprobar y publicar las filas pendientes de `Portal Noticias` (37 sin publicar de las 54).

**Técnico y despliegue**: secciones 11 y 12 de este informe.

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
- **Sin panel de CMS (22/12/2026).** Se retiró el andamiaje de Decap que venía del proyecto inicial
  (`public/admin/`, la dependencia `decap-cms`, `public/uploads/` y el `Disallow: /admin/` de
  `robots.txt`): apuntaba a `src/content/blog` (inexistente) y a Netlify Identity, y nunca se usó.
  La redacción sigue en el Sheet; los CMS git-based (Keystatic, Pages CMS, Sveltia) se evaluaron y
  no reemplazan `publicar.mjs` (imágenes, variantes, taxonomías, `Destacado`, marcas en el Sheet) ni
  las demás fuentes (AzuraCast, scrapers, JSON del Sheet), y dos caminos de edición se pisan entre
  sí porque `publicar.mjs --forzar` reescribe el `.md` completo. Si en el futuro se quiere panel, la
  prueba barata es Sveltia en `/admin` con un worker OAuth y una sola colección, sin tocar el flujo
  del Sheet (ver decisión en el historial de la sesión).

---

## 11. Lista de paso a producción (no ejecutada)

Nada de esta lista se toca mientras el portal esté en desarrollo.

1. **Dominio.** Estado comprobado el 15/12/2026: `vocescampesinas.co` → 162.215.226.4 (sitio viejo),
   `portal.` y `emisora.` → 161.97.154.157 (Contabo), **`www.` no tiene registro**. En producción el
   portal vive en `https://www.vocescampesinas.co`: crear `www` hacia el VPS, llevar el apex al www
   (301) y dejar `portal.` como 301 permanente a la nueva dirección.
2. **URL del sitio en el código.** `src/consts.ts` (`SITE_URL`), `astro.config.mjs` (`site`) y
   `public/robots.txt` → `https://www.vocescampesinas.co`. De ahí salen canonical, Open Graph, sitemap y RSS.
3. **Google Analytics.** Pegar el `G-XXXXXXXXXX` en `GA_ID` (`src/consts.ts`). El código ya está.
4. **Search Console.** Verificar el dominio y enviar `https://www.vocescampesinas.co/sitemap-index.xml`.
5. **Repo al día.** La rama de trabajo `feat/barra-escucha-v1` está 42 commits por delante de
   `origin/main` en GitHub: fusionarla y subirla (respaldo y fuente del despliegue).
6. **Servidor.** Nginx sirviendo `dist/` (NPM ya está delante de AzuraCast para el HTTPS). Definir si
   el build se hace en el VPS (`git pull` + `npm ci` + `npm run build`) o local con subida de `dist/`.
7. **Cron.** Antes de programar nada, una corrida manual con `--aplicar` sobre una fila aprobada,
   revisar la nota y solo entonces programar: publicación (6:30 a. m.), loterías + baloto + mercados
   (8:30 y 22:40), precios del campo (lunes). Todas terminan con `npm run build`. El radar de noticias
   que alimenta el Sheet ya corre aparte (8:00 a. m.).
8. **Respaldo.** Copia periódica del Sheet y de `imagenes-entrada/` (la llave sigue fuera del repo y
   del webroot).
9. **Redes.** Facebook: basta la URL del artículo (Open Graph). Instagram: imagen 4:5, texto y enlace
   en la biografía; se automatiza después de la salida.

---

## 12. Balance y ruta al despliegue definitivo (15/12/2026)

**Estado.** 92 páginas estáticas (~16 MB en `dist`, build ~5 s). 17 notas, todas con portada local
(cero referencias a `wp-content`), 1 momento en `/momentos/`, `/equipo` y `/aliados` listas para
llenar con sus pestañas en el Sheet. Secciones con notas: 8; `Editorial` y `Opinión` ya funcionan y
aparecen al publicar su primera nota. Datos vivos: clima, 8 loterías, baloto/revancha/miloto/colorloto,
dólar–euro–oro–plata–bitcoin y precios mayoristas del campo (SIPSA, 15 productos). Publicidad: 3
banners en carrusel + 1 lateral; ticker de titulares con indicadores; reproductor persistente.
Pestañas del Sheet: `Portal Noticias` (54 filas con código; 17 publicadas), `Momentos` (1), `Equipo`
(0), `Aliados` (0), más las operativas (`Difusión`, `Redes Sociales`, `Panel de Métricas`…).

**Faltan procesos**

- Editoriales: 37 filas sin publicar, 50 tipos de imagen sin clasificar, `Equipo` y `Aliados` vacías.
- `Personajes` sin construir (pestaña + página).
- `/about` y `/contacto` con textos provisionales o campos en `null`.
- Sin analítica (`GA_ID` vacío), sin Search Console, sin dominio definitivo, sin crons.
- Repo sin subir la rama de trabajo a `main`.

**Mejoras sugeridas (en orden de utilidad)**

1. Buscador interno (hoy no existe).
2. Paginación en `/noticias` y `/archivo` cuando crezca el contenido (hoy listan todo).
3. Imágenes responsivas (`srcset`/AVIF): el hero de 1400 px se sirve igual en celular.
4. Botón de compartir por WhatsApp en cada nota (público rural) y copiar enlace.
5. `sameAs` de redes en el JSON-LD de la organización; RSS por sección.
6. Analítica alternativa liviana en el propio VPS (Umami/Plausible) si GA4 pesa demasiado.
7. Revisión de accesibilidad (foco, contraste, enlaces de salto) y Lighthouse antes de salir.
8. `Personajes` con la mecánica de `Equipo`/`Momentos`.

**Mejoras entregadas (15/12/2026)**

- Buscador interno en `/buscar/` con índice `/busqueda.json`; campo en el header y en el menú móvil.
- Paginación en `/noticias/` (9 por página) y en `/archivo/` (~35 notas por página, sin partir meses).
- Imágenes responsivas: cada portada local tiene copias de 480 y 900 px (`scripts/variantes.mjs` y el
  propio optimizador), y las plantillas usan `srcset`/`sizes`. Preload de la imagen principal.
- Botones de compartir (WhatsApp, Facebook, copiar enlace) en cada nota, momento y personaje.
- **Personajes**: colectición `src/content/personajes`, pestaña `Personajes` en el Sheet,
  `npm run personajes:aplicar`, páginas `/personajes/` y `/personajes/<slug>/`, ítem en el menú.
- Analítica configurable: `UMAMI` en `src/consts.ts` (vacío = apagada) además de `GA_ID`.
- Accesibilidad y rendimiento: enlace «Saltar al contenido», foco visible, contrastes corregidos
  (gris 500, insignias de categoría, pie de página), puntos del carrusel de 24 px, iconos sociales
  con SVG; fuentes Inter y Merriweather propias en `public/fonts/` (sin Google Fonts).
  Lighthouse (15/12): accesibilidad 100 · buenas prácticas 100 · SEO 100 · rendimiento 95 escritorio.
- Fichas de Personajes: párrafos separados (1rem entre párrafos) y bloque «Sigue leyendo» con tres
  tarjetas: otros personajes primero; si faltan, notas de Musicografías y Programación.
- Programación: la «Parrilla de la semana» se mudó de `/emisora` a `/programacion`, arriba del detalle
  día por día: 7 tarjetas con arte propio por día (`public/programacion/dias/{lunes…domingo}.webp`,
  800×450, generadas con `scripts/imagenes-dias-programacion.mjs`), conteo de programas y lista de
  horas/títulos; cada tarjeta salta a su día (`#lunes`…`#domingo`, `scroll-margin-top: 7.5rem`) y el día
  actual queda marcado «hoy». La rejilla es fija (4 columnas en escritorio, 2 en pantallas angostas,
  1 en celular) y la octava casilla —la que quedaba vacía debajo del jueves— la ocupa la tarjeta
  «Escúchala en vivo» —con la misma estructura de los días: arte propio `en-vivo.webp`, rótulo «Señal en
  vivo», fila «▶ Escúchala en vivo» y pie «Voces Campesinas · El Campo Nos Une»; toda la tarjeta arranca
  el reproductor de la barra inferior—; así no sobran casillas en ningún ancho y no rompe el diseño.
- Portada: «Últimas noticias» ya no repite las 5 notas de la franja de destacados (se descartan por
  id antes de cortar las 6); el bloque «Personajes» va entre las dos filas de Últimas noticias
  (3 notas · Personajes · 3 notas), como tarjeta ancha con retrato sepia si hay uno o fila de fichas
  si hay varios; sin personajes, las seis notas corren seguidas.
- Menú: `Inicio · Noticias ▾ · Momentos · Editorial · Opinión · Emisora ▾ · Contacto` (el enlace «Buscar»
  salió de la cabecera de escritorio); el desplegable de Noticias reúne Todas las noticias, Personajes, Archivo e Indicadores (la portada del
  sidebar ya muestra loterías, Baloto y precios, y `/indicadores` tiene anclas `#mercados` y `#precios`).
- Editorial y Opinión en el menú de primer nivel: nuevas páginas `/editorial` y `/opinion` montadas sobre
  `src/components/SeccionOpinion.astro` (hero en tonos tinta/terracota, listado con `NewsCard` de las notas
  cuya categoría es `editorial` u `opinion`, y estado vacío mientras no haya publicadas). Hoy hay 0 notas
  en esas categorías (tampoco hay filas en el Sheet), así que muestran «Todavía no hay editoriales
  publicados» / «…columnas de opinión publicadas». Cuando se publique la primera nota con Categoría
  «Editorial» (`VOCES-EDT-nnn`) u «Opinión» (`VOCES-OPI-nnn`) y firma en `Autor y cargo`, aparece sola.
  En la cabecera se apretó el relleno de los enlaces entre 901 y 1100 px para que el logo y el menú no
  queden pegados; a ≤900 px sigue el menú móvil.
- Destacados desde el Sheet: se agregó la columna **X `Destacado`** (casilla booleana, con nota de ayuda)
  al Sheet `Portal Noticias`, `publicar.mjs` la lee al crear una nota (``destacado: ${destacado}``) y
  `src/pages/../scripts/destacados.mjs` (`npm run destacados[:aplicar]`) la sincroniza con las notas ya
  publicadas. Con la columna como fuente única, se limpiaron las marcas que traía el WordPress y quedó
  destacada solo `VOCES-006-PN-Suba_Ancestral` (fila 7), aunque su fecha sea del 12 de noviembre: la
  franja «Destacados del campo» la muestra como principal y completa con las cuatro más recientes.
- Regla de destacados aclarada (20/12/2026): la franja tiene 5 casillas y, aunque el Sheet marque más
  notas, solo quedan las 5 marcadas con la fecha de publicación más reciente. `getDestacadas()` ahora
  ordena explícitamente las marcadas por `pubDate` descendente y recorta a 5. Comprobado marcando
  temporalmente El Niño y 15 Millones (6 marcadas): la franja pasó a Niño como principal + 15 Millones,
  Arroz, Meta y Paisaje, y Suba (marcada, misma fecha) quedó fuera; revertido el cambio y verificado
  que la portada volvió a Arroz + Meta, Paisaje, Suba y El Niño. El aviso de la columna X del Sheet
  ahora también dice que solo caben 5 y que entran las más recientes.
- Notas VOCES-008-PN-Arroz_Colombia (fila 9) y VOCES-009-PN-Paisaje_Agropecuario (fila 10) revisadas
  contra sus fuentes y publicadas el 12/11/2026: «Arroz en Colombia: caen producción y consumo en medio
  de debate» (Producción, foto `Arroz_Cazanare.jpg`) y «Paz de Ariporo busca primer sello mundial Sipam
  de la FAO en Colombia» (#SoyCampesino, foto `Paz_Ariporo.jpg`), ambas con sello de referencia. Cotejo:
  en el arroz cuadran producción 3,23 Mt (−7,8 %), área 563.970 ha, 1.er semestre 2026 (876.400 t,
  −12,3 %), departamentos, consumo 41,52 kg (−8,2 %), citas de Dangond, Valencia y Robledo, y el pedido
  de Fedearroz; en el paisaje cuadran las 512.000 ha, conucos, majadeo, Carta de 2023, 104 Sipam en 29
  países y la postulación de septiembre en Ciudad de México. Correcciones hechas en el Sheet antes de
  publicar: alt de ambas fotos ajustado a lo que muestran (arrozal con canales de riego y ganado en
  sabana inundable), quitado el párrafo «La fuente original no precisa…» del cierre de Paisaje, y en
  Arroz se precisó que el 98 % de hogares es estimación del Departamento de Agricultura de EE. UU.
  (citada por El Colombiano) y se dejó «Las cifras de Fedearroz» (sin «oficiales»). Las cuatro filas del
  12/11 quedaron con `Destacado = TRUE` por decisión del usuario: la franja muestra Arroz como principal,
  Meta, Paisaje y Suba al lado, y El Niño como quinto. La API de Drive sigue deshabilitada en el
  proyecto de la cuenta de servicio (403); las fotos se dejan en `imagenes-entrada/`.
- Nota VOCES-007-PN-Mujeres_Meta (fila 8) revisada contra el comunicado del ICA del 16/10/2026 y
  publicada: «Mujeres rurales del Meta registran predios para exportar cítricos y piña» (12/11/2026,
  #SoyCampesino, 5 etiquetas, foto `Mujeres Productoras.jpg` con sello de referencia). Correcciones
  hechas en el Sheet antes de publicar: la cita dice «actores fundamentales» (era «esenciales»), el
  cierre de la cita quedó en «…destacó el gerente seccional del ICA en el Meta» (se quitó «cuyo nombre
  propio no precisa el comunicado oficial»), AFROLEJANÍAS «con participación de mujeres de comunidades
  afrodescendientes» (no «integrada por»), extracto con «en el registro de hectáreas» y texto
  alternativo ajustado a la foto («Mujeres rurales empacando limas y piñas en canastillas en una finca
  frutícola»). Datos cotejados y correctos: cinco asociaciones y municipios, 2 ha de lima Tahití
  (ASOAGROLLERAS), 2 ha de piña (ASOABA), 4 ha en trámite (AFROLEJANÍAS), 14 certificaciones BPA
  2024–2026, 56 lugares de producción, talleres de 21 y 35 mujeres y la línea gratuita 01 8000 412 718.
  La fila traía `Destacado = TRUE`, así que la portada quedó con esta nota como principal y Suba de
  segunda (misma fecha 12/11; el orden lo decide el slug): El Cóndor salió de las cinco casillas y
  encabeza «Últimas noticias».
- Nota de Suba actualizada desde el Sheet: el equipo quitó en el Sheet el párrafo final sobre lo que
  «no precisa la fuente original» y separó las cuatro variedades de papa en líneas de lista. Se
  republicó con `--fila 7 --forzar --aplicar`; el cuerpo ya no trae ese párrafo y las variedades
  salen como lista de cuatro viñetas. Al republicar apareció un bug de la columna nueva: `publicar.mjs`
  leía la hoja hasta W (`A1:W600`) y no veía `Destacado` en X, así que escribió `destacado: false`;
  corregido a `A1:Z600` y la nota volvió a quedar destacada.
- Imágenes: `srcsetDe()` (`src/lib/posts.ts`) ahora solo lista las variantes `-480`/`-900` que existen
  en `public/`. La portada de El Tejo, 355×200 en el WordPress, no tiene variantes porque `variantes.mjs`
  no amplía, y el srcset que las listaba igual dejaba 13 tarjetas con la imagen rota (entre ellas
  «Más de #soycampesino» en la nota de Suba). Sin variantes devuelve `undefined` y la tarjeta usa la
  portada original. Esa foto sigue siendo de baja resolución (355×200): conviene reemplazarla en
  `imagenes-entrada/`. Auditoría tras el arreglo: 0 imágenes faltantes y 0 enlaces internos rotos
  (10.126 enlaces) en `dist`.
- Buscador en la columna lateral: nueva caja `src/components/BuscadorSidebar.astro` (campo + botón «Buscar»)
  al tope del sidebar, tanto en `Sidebar.astro` como en el `col-lateral` propio de la portada; envía a
  `/buscar/?q=…` y esa página lee el parámetro y busca sola (input `id="q-sidebar"` para no chocar con el
  `#q` del buscador de la página). La cabecera de escritorio ya no muestra «Buscar»; el panel móvil
  conserva su enlace. Con menos ítems se recuperó el relleno normal de los enlaces y solo se aprieta
  entre 901 y 1000 px.
- Quiénes somos y aviso legal: `/emisora` y `/about` se fusionaron en `/quienes-somos` (hero de la
  emisora, identidad, misión, visión 2031, seis objetivos, ocho criterios de «Cómo trabajamos», La emisora
  y el portal, Cómo escucharnos y enlaces a Programación, Equipo, Contacto y el aviso legal). El
  desplegable Emisora quedó: **Quiénes somos · Programación · Equipo · Aviso legal y privacidad**, y el
  grupo «Emisora» apunta a `/quienes-somos`. El pie de página estrena la línea «Aviso legal y privacidad
  · Quiénes somos», la columna de contacto cambia «La emisora» por «Quiénes somos» y la lista de
  secciones muestra Quiénes somos en lugar de Emisora. Nueva página `/aviso-legal`: identificación del
  titular (Walter Jairzinho Sosa · La Palma, Cundinamarca, Colombia ·
  emisora@vocescampesinas.co · www.vocescampesinas.co), condiciones de uso, contenidos y propiedad
  intelectual, política de tratamiento de datos (Ley 1581 de 2012 y Decreto 1074 de 2015), cookies y
  almacenamiento local (hoy solo `sessionStorage` para el clima y la rotación de anuncios; GA4 y Umami
  apagados), enlaces a terceros, responsabilidad, ley colombiana y contacto. Los datos del titular viven
  en `LEGAL` (`src/consts.ts`) y el texto es un borrador para revisión de abogado. Redirecciones de
  `/emisora` y `/about` en `astro.config.mjs` (páginas meta-refresh con `noindex` y canonical).
- Cinta de titulares: las **8 notas más recientes** (sin Editorial ni Opinión) alternadas con los
  5 indicadores de mercado (`#mercados`) y **5 precios del campo** (`#precios`) — papa parda pastusa,
  plátano hartón verde, tomate chonto, arroz de primera y huevo rojo A; la lista se cambia en
  `PRODUCTOS_TICKER` dentro de `src/components/Ticker.astro`. Duración proporcional al número de piezas.

**Hitos**

1. **Contenido mínimo** (equipo editorial): al menos 5–10 notas nuevas publicadas, `Equipo` y
   `Aliados` llenas, tipos de imagen clasificados, `/quienes-somos`, `/aviso-legal` (revisado por abogado) y `/contacto` definitivos.
2. **Salida a producción**: DNS (`www` al VPS, 301 de `portal.`), `SITE_URL` y `GA_ID`, Nginx + HTTPS,
   primer deploy, Search Console y sitemap, revisión en escritorio y celular.
3. **Automatización**: crons de publicación e indicadores, respaldo de imágenes, redes.

**Decisiones pendientes del equipo**: quién administra el DNS de `vocescampesinas.co` y si hay
acceso SSH al VPS; si el build se hace en el VPS o se sube `dist`; confirmar `www.` como dirección
principal; si GA4 entra desde el primer día.


---

## 13. Biblioteca audiovisual (construida el 20/12/2026; podcast pendiente de AzuraCast)

**Decisión del usuario:** sección única `/biblioteca/` llamada «Biblioteca audiovisual»; en el menú va dentro de
**Emisora ▾** como primer ítem. Sin fichas ni páginas por episodio: arriba **Destacados** (4 tarjetas con los
últimos episodios de los dos magazines) y abajo **la lista** en orden de fecha descendente, con chips para
filtrar por programa y «Ver más» desplegable; un **reproductor fijo** abajo (encima de la barra de la señal en
vivo, que mide 72 px) reproduce lo que se elija sin salir de la página. Los podcast los almacena AzuraCast
(MP3 mono 128 kbps, podcast sincronizado con la playlist del programa) y de ahí se alimenta el JSON; nada de
tubería propia de audio. Los videos propios (YouTube/TikTok) viven en la hoja `Videos` del Sheet. La página
también tiene el bloque **Dónde escucharnos** (señal en vivo + YouTube, TikTok, Facebook e Instagram desde
`CANALES` en `src/consts.ts`; Spotify y Apple Podcasts se agregan cuando existan).

**Archivos nuevos:**
- `src/pages/biblioteca.astro` — toda la página, el reproductor fijo y su script (vanilla, `astro:page-load`).
  Anclas `#podcast`, `#videos`, `#canales`; filas `#ep-<slug>` y `#video-<id>`; cuando se entra con
  `/biblioteca/#ep-<slug>` el episodio queda cargado en el reproductor (sin autoplay) y la fila centrada.
  Vacíos: «Estamos cargando los primeros episodios» (con las dos portadas) y «Pronto, los videos…».
- `src/lib/biblioteca.ts` — tipos, `getPodcast()`, `getVideos()`, `portadaDe`, `miniaturaDe`, `miniaturaVideo`,
  `formatoDuracion`, `fechaCorta`, `colorDePrograma` y las portadas locales por programa.
- `src/components/PodcastHome.astro` — lista compacta de la portada (cada fila enlaza a su ancla en
  `/biblioteca/`).
- `src/components/PersonajesHome.astro` — nuevo prop `compacto` (foto de 118 px, reseña en 2 líneas, sin
  «Ver ficha»); se usa cuando la portada comparte fila con el podcast.
- `src/data/podcast.json` y `src/data/videos.json` — fuentes del build. Hoy van vacíos
  (`{ actualizado: null, programas/episodios/videos: [] }`): la página muestra los estados vacíos y la portada
  queda como antes (Personajes a todo el ancho). No se inventaron datos.
- `scripts/portadas-biblioteca.mjs` — genera en `public/biblioteca/portadas/` los PNG 1400×1400 (para
  AzuraCast y el RSS) y los WebP de 640 y 160 px de los dos magazines (misma paleta y tipografía de la
  parrilla; leyenda «Biblioteca audiovisual»).
- `scripts/publicar-videos.mjs` (`npm run videos[:aplicar]`, `--fila N`, `--forzar`) — lee la hoja `Videos`,
  resuelve el id de YouTube (watch/shorts/live/youtu.be) o TikTok (incluido enlace corto), pide título y
  miniatura por oEmbed sin llave, descarga la miniatura (WebP 640 y 320 en `public/biblioteca/videos/`),
  escribe `src/data/videos.json` y marca `Miniatura` y `Publicado`. `--aplicar` ejecuta; la simulación no toca
  la hoja ni la red salvo oEmbed.
- Hoja **`Videos`** en el Sheet (sheetId 1443200740): `Item`, `Código`, `Título`, `Plataforma` (lista
  YouTube/TikTok), `URL`, `Programa`, `Descripción corta`, `Fecha` (`AAAA-MM-DD`; también se acepta serial de Excel o dd/mm/aaaa),
  `Miniatura` (la llena el script), `Aprobado Para Publicar` y `Publicado` (casillas).

**Portada:** el bloque `bloque-duo` sustituye a la antigua sección de Personajes: con episodios en el JSON se
parte en dos columnas (Personajes en modo compacto | bloque «Podcast» con los últimos 4 episodios y enlace
«Ver biblioteca →»); por debajo de 1100 px de viewport se apilan. Sin episodios no se dibuja el bloque de
podcast y Personajes vuelve a ocupar todo el ancho.

**Integración:** `busqueda.json.ts` suma los episodios y videos como entradas con `c: 'Podcast' | 'Video'` y
enlace a su ancla; JSON-LD `CollectionPage` + `ItemList` de `PodcastEpisode` en `/biblioteca/`; el sitemap
incluye la página automáticamente; el menú móvil hereda el ítem nuevo (vive en `NAV_ITEMS`).

**Pruebas hechas (con datos temporales, ya retirados):** con 6 episodios de ejemplo y un MP3 de 18 s se
verificó que las tarjetas y la lista salen en orden, los chips filtran (3 visibles / 3 ocultos), «Ver más»
despliega, el ▶ carga el episodio en la barra fija (sonando en tarjeta y fila a la vez, `aria-pressed`),
el tiempo avanza y el botón pausa, el episodio siguiente arranca al terminar, el enlace desde la portada
`/biblioteca/#ep-…` deja el episodio cargado (pausado) y la fila centrada, y un video de prueba (YouTube)
muestra su miniatura local y al pulsar ▶ inserta el iframe `youtube-nocookie.com/embed/…` (solo entonces se
hace la petición a Google). En 390 px no hay desbordes (375/390) y el bloque duo se apila a 390 y 1024. El
video de prueba, su fila en la hoja `Videos`, sus miniaturas y el demo de audio se borraron; `videos.json`
quedó vacío y `podcast.json` también.

**Podcast conectado a AzuraCast (21/12/2026).** El usuario creó en AzuraCast el podcast «Podcast
Campesinos en Acción» (autor ANUC La Palma, idioma es, categoría Society & Culture - Personal Journals,
episodio de prueba «Nuevo Presidente 2026», 23:09, 22,2 MB ≈ 128 kbps, arte propio del episodio en
1500×1500) y se escribió `scripts/sync-podcast.mjs` (`npm run podcast`), que lee la API pública sin llave:
- `GET /api/station/vocescampesinas/public/podcasts` → lista (id, title, description, author, email,
  has_custom_art, art, episodes, links.episodes, links.public_feed). Acepta el shortcode o el id `1`.
- `GET <links.episodes>` (usa `/api/station/1/public/podcast/<id>/episodes`) → por episodio: id, title,
  description, season_number, episode_number (`-1` = sin número → `null`), publish_at y created_at (Unix),
  media { length (s), size, original_name }, has_custom_art, art, links.download.
- El audio se reproduce directo desde `links.download` (`.../download.mp3`): responde `200 audio/mpeg`,
  `Accept-Ranges: bytes` y `206` con Range; aunque trae `Content-Disposition: attachment`, el `<audio>` lo
  reproduce (comprobado en el navegador: `duration` 1388,75 s y el tiempo avanzando).
- El script mapea el podcast a nuestro slug canónico (`campesinos` + `accion` → `magazin-campesinos-en-accion`;
  `region activa` → `magazin-region-activa`), pone el nombre canónico «Magazín Campesinos en Acción» aunque
  el título de AzuraCast diga «Podcast Campesinos en Acción», toma `produce` del author, la fecha de
  `publish_at` en hora de Bogotá (20/12/2026, no 21/12 UTC), la duración de `media.length` y ordena por
  marca de tiempo real. Descarga el arte propio de cada episodio (o del podcast si lo tiene) a
  `public/biblioteca/podcast/<id>-640.webp` y `-160.webp` y escribe `arte` / `arteMini` en el JSON; si un
  episodio no tiene arte, la página usa las portadas locales de los programas. `--sin-arte` evita volver
  a descargar lo que ya está en disco. Si AzuraCast no responde, conserva el JSON anterior y sale con
  error (no rompe el build).
- `src/lib/biblioteca.ts`: nuevo campo `arteMini`; `miniaturaDe()` prefiere `arteMini` → `arte` → portada
  local. `package.json`: `"podcast": "node scripts/sync-podcast.mjs"`.
- Comprobado con el episodio real en `/biblioteca/` (1 tarjeta en Destacados con el arte del programa,
  1 fila con su miniatura, «ANUC La Palma · 20 de dic de 2026 · 23:09») y en la portada: el bloque duo
  aparece con Podcast y 1 fila que lleva a `/biblioteca/#ep-nuevo-presidente-2026`; el ▶ suena
  (`0:01 / 23:08`), sin desbordes a 390 (375/390). Los chips de programa solo se muestran cuando hay más
  de un programa con episodios.

**Pendientes/observaciones para el usuario en AzuraCast:**
- Arte del podcast: el usuario lo subió el 21/12/2026 (1500×1500 JPG sRGB, 173 KB: cumple Apple
  1400–3000 px y Spotify 640–10000; el RSS ya trae `itunes:image` propio). Los episodios sin arte
  propio heredan el del podcast.
- El episodio viene con temporada 2 y número `-1` (sin número); no se muestra en el portal; si quieren
  numerarlos, se pone en AzuraCast.
- El podcast debe quedar **visible** en AzuraCast: la sincronización y el RSS dependen de la API pública.
  Si se oculta, hay que probar si el RSS sigue respondiendo; mientras tanto, no ocultarlo (nada en el
  portal enlaza sus páginas públicas).
- Para sumar episodios: subir a AzuraCast (MP3 mono 128 kbps) y correr `npm run podcast && npm run build`.
  Para el segundo programa: crear el podcast «Región Activa» (autor CorpoActúa, arte del programa, etc.);
  el script lo reconoce solo por el título o la descripción.

### Revisión del feed, RSS del portal y preparación de audio (21/12/2026)

El usuario preguntó por el RSS de AzuraCast y por cómo mejorar la subida. Tras revisar el feed
(`/public/1/podcast/<id>/feed`) se decidió **seguir con el feed de AzuraCast** como canónico para Spotify
y YouTube (no se genera un feed propio): el usuario completa los metadatos en AzuraCast y numera los
episodios; el podcast de «Región Activa» lo crea él cuando tenga el audio. Se implementaron cuatro
mejoras:

1. **Revisor del feed en `sync-podcast.mjs`** (`npm run podcast`): al final lee el RSS de cada podcast y
   lista avisos de lo que conviene completar en AzuraCast: `<link>` vacío, título que contiene «Podcast»,
   descripción del podcast < 120 caracteres, categoría «Personal Journals», falta de correo del dueño,
   arte del podcast ausente / no cuadrado / < 1400 px / > 3000 px / > 512 KB, `itunes:type` serial (fijo
   en AzuraCast: pide numerar episodios y avisa que Apple los muestra del más antiguo al más nuevo),
   episodio sin número positivo, descripción < 80 caracteres, título < 25 caracteres, sin `enclosure` o
   sin `itunes:duration`. Es informativo: nunca bloquea ni toca el JSON. Con el feed del 21/12 dio 7
   avisos (link vacío, título «Podcast…», descripción de 41 caracteres, categoría Diarios personales,
   descripción del episodio de 60 caracteres, título de 21 caracteres, episodio sin número).
2. **Autodescubrimiento RSS**: `BaseLayout.astro` estrena `<slot name="head" />` (antes de `</head>`);
   `/biblioteca/` inserta ahí un `<link rel="alternate" type="application/rss+xml" title="<nombre> (podcast)"
   href="<feedUrl>">` por cada podcast con episodios (los `feedUrl` ya estaban en `podcast.json`). Se
   comprobó en `dist/biblioteca/index.html` que además queda el RSS general del sitio y que el resto de
   páginas no cambia.
3. **Tarjeta «RSS del podcast»** en «Dónde escucharnos» (solo si hay podcast con episodios), con el
   enlace al feed de AzuraCast (abre en pestaña nueva) y la nota de la sección pasando a «Señal en vivo,
   canales de la emisora y el RSS de los podcast». Verificado en el navegador: 6 tarjetas, sin desbordes
   (1265/1280).
4. **Preparador de audio «npm run audio»** (`scripts/preparar-audio.mjs`): convierte con ffmpeg lo que
   se le pase (archivos o carpeta; wav, mp3, m4a, aac, flac, ogg, opus, wma, aif) a **MP3 mono 44,1 kHz
   128 kbps CBR**, con **loudnorm en dos pasadas a −16 LUFS y pico −1 dBTP**, etiquetas ID3 (title = tema
   del archivo, artist/album = nombre del programa, date = fecha, genre = Podcast) y lo guarda en
   `audio-listo/` (añadido a `.gitignore`) como `magazin-campesinos-accion_AAAA-MM-DD_tema.mp3` o
   `magazin-region-activa_…`. Opciones: `--programa campesinos|region` (si falta, deduce «Región Activa»
   por el nombre), `--fecha AAAA-MM-DD` (por omisión hoy en Bogotá), `--salida carpeta`,
   `--sin-normalizar`; si ya existe el nombre añade `-2`. Probado con un WAV estéreo 48 kHz de 15 s:
   salió MP3 mono 44,1 kHz 128 kbps, −16,0 LUFS, etiquetas correctas y nombre esperado; también se probó
   carpeta + `--programa region --fecha 2026-12-20 --sin-normalizar`. La salida de prueba se borró.
5. **Guía**: `GUIA-PUBLICACION.md` → «Podcast (AzuraCast)» reescrita con el flujo completo (preparar
   audio, subir con metadatos, datos del podcast en AzuraCast, sincronizar y revisar avisos, Spotify y
   YouTube; advertencia de publicidad/música para YouTube; Colombia habilitada para RSS en YouTube).

**Avisos/pendientes del lado del usuario** (no bloquean): completar en AzuraCast título, sitio web,
descripción, categoría y número del episodio; descripción y título de cada episodio; crear
«Podcast Región Activa» cuando haya audio; reclamar el RSS en Spotify for Creators y conectarlo en
YouTube Studio.

### Segundo podcast: Región Activa (21/12/2026)

El usuario creó en AzuraCast el podcast «Magazín Región Activa» (autor CorpoActúa, arte propio de
1024×1024, categoría «Society & Culture › Relationships») con el episodio «Que Valores Fortalecen las
Comunidades» (21/12/2026, 8733 s = 2:25:33, número 1, temporada 3, sin arte propio de episodio: hereda el
del podcast, audio por el prefijo OP3). `node scripts/sync-podcast.mjs` lo reconoció solo por el título
(`slug magazin-region-activa`, nombre canónico «Magazín Región Activa», produce «CorpoActúa») y el
resultado fue: **2 podcast · 2 episodios · 3 artes descargadas**; `podcast.json` ordena por fecha
(Región Activa 21/12 primero, Campesinos 7/11 después).

Comprobado en el navegador: `/biblioteca/` muestra 2 tarjetas en Destacados (arte, programa, tema,
productor, fecha, duración), 2 filas en «Todos los episodios», y ahora **3 chips** (Todos · Magazín
Región Activa · Magazín Campesinos en Acción) que filtran (Región Activa deja 1 visible); la portada
muestra las 2 filas en el bloque Podcast con sus anclas (`#ep-que-valores-fortalecen-las-comunidades`,
`#ep-nuevo-presidente-en-colombia-2026`); el ▶ del episodio de Región Activa suena por `op3.dev`
(`0:01 / 2:25:33`, duración 8733,08 s, sin errores). Sin desbordes (1265/1280).

Cambios del script en esta pasada:
- El revisor ahora también marca la subcategoría «Relationships» (Relaciones), además de «Personal
  Journals».
- Se guarda `public/biblioteca/podcast/arte.json` con las medidas y el peso de cada arte descargado
  (ancho, alto, bytes) para que la revisión con `--sin-arte` siga dando los mismos avisos sin volver a
  bajar las imágenes. Comprobado: con y sin `--sin-arte` salen los mismos avisos.

Avisos que quedan: **Campesinos en Acción (3)** — sitio web vacío, categoría «Diarios personales», tipo
serial. **Región Activa (5)** — sitio web vacío, descripción del podcast de 103 caracteres, categoría
«Relaciones», arte de 1024×1024 px (Apple pide mínimo 1400×1400), tipo serial. Además, observaciones para
el usuario: el arte de Región Activa se lee «REGION ACTIVA MAGAZINNE» (sin tilde y con dos N) y el título
del episodio va sin tilde y en Mayúsculas De Título («Que Valores Fortalecen las Comunidades»; se sugiere
«Qué valores fortalecen las comunidades»); las temporadas quedaron 2 (Campesinos) y 3 (Región Activa).
En el portal existe la portada generada `public/biblioteca/portadas/magazin-region-activa.png`
(1400×1400, 236 KB) por si se quiere usar como arte en AzuraCast. Las dos portadas generadas se
recomprimieron con paleta (de 593 y 679 KB a 236 y 258 KB) para cumplir el límite de 512 KB de Apple
Podcasts, y `scripts/portadas-biblioteca.mjs` ya exporta los PNG así.

### Primer video publicado en la Biblioteca audiovisual (21/12/2026)

El usuario señaló el video de YouTube `https://youtube.com/live/kXI3bA0xkqo` («Magazín Campesinos en
Acción - 19/12/2026 - www.VocesCampesinas.co», canal VocesCampesinasCo: en vivo del 19/12/2026 de
06:38 a 07:02, VOD de 23:48, 19 vistas, miniatura automática en blanco y negro, categoría
«Entretenimiento») y aprobó agregarlo a la biblioteca con el título de YouTube y fecha 19/12/2026.
Se escribió la **fila 2 de la hoja «Videos»**: Item 1, Código `VID-001`, Título de YouTube, Plataforma
YouTube, URL `https://youtube.com/live/kXI3bA0xkqo`, Programa «Magazín Campesinos en Acción», Fecha
`2026-12-19`, Aprobado=TRUE; `node scripts/publicar-videos.mjs --aplicar` resolvió el id
`kXI3bA0xkqo`, guardó la miniatura en `public/biblioteca/videos/kXI3bA0xkqo-640.webp` y `-320.webp`
(14 KB / 38 KB), escribió `src/data/videos.json` (URL normalizada a `youtube.com/watch?v=…`, descripción
vacía) y marcó Miniatura y Publicado en la hoja. En el navegador: tarjeta en `/biblioteca/#videos` con
extra «YouTube · 19 de dic de 2026», título completo, «Ver en YouTube →», sin iframe hasta el clic; al
pulsar ▶ se inserta `youtube-nocookie.com/embed/kXI3bA0xkqo?autoplay=1&rel=0` con `allow="autoplay;
encrypted-media; picture-in-picture; fullscreen"`. El buscador ya lista el video (`c: 'Video'`, enlace
`/biblioteca/#video-VID-001`). Sugerencias para el usuario en YouTube: miniatura propia en color
(1280×720), categoría «Noticias y política» o «Educación» y corregir «a.  m.» en la descripción.

### Portadas por episodio con productor y título (21/12/2026)

El usuario pidió que la portada generada mostrara, **debajo del nombre del programa, quién lo produce**
(visibilidad para la entidad) y que **incluyera el título del episodio**. Se le mostraron bosquejos
(en `.borrador/`, ya borrados) y aprobó: portada de programa actualizada + una portada por episodio,
y que la biblioteca muestre las de episodio.

- `scripts/portadas-biblioteca.mjs` (ahora `npm run portadas`) se reescribió: genera la portada de cada
  programa con «Produce: ANUC La Palma» / «Produce: CorpoActúa» debajo del nombre (desaparece la línea
  «Magazín radial · …» del pie y queda solo «El Campo Nos Une · vocescampesinas.co») y, leyendo
  `src/data/podcast.json`, **una portada por episodio** con el nombre, el productor y el título del
  episodio en una banda oscura abajo (partido en hasta 3 líneas según el largo, con el guion conservado
  en «Nuevo Presidente en Colombia / - 2026»). Todas 1400×1400 PNG con paleta (< 512 KB: programa 253 y
  224 KB; episodios 255 y 227 KB) + WebP 640 y 160, en `public/biblioteca/portadas/` y
  `public/biblioteca/portadas/episodios/<slug>.*`. Escribe el mapa
  `src/data/portadas-episodios.json` (slug → grande, mini, png) y borra los archivos de episodios que ya
  no están en `podcast.json`. Los programas desconocidos usan la paleta de Campesinos y su nombre
  partido en dos líneas.
- `src/lib/biblioteca.ts`: `portadaDe()` y `miniaturaDe()` prefieren la portada generada del episodio
  (`PORTADA_EPISODIO[slug]`) → arte de AzuraCast → portada del programa.
- `package.json`: `"portadas": "node scripts/portadas-biblioteca.mjs"`.
- Comprobado en el navegador: los textos de /biblioteca/ usan
  `/biblioteca/portadas/episodios/<slug>-640.webp` en Destacados y `-160.webp` en la lista y en el bloque
  Podcast de la portada (todas cargan, naturalWidth > 0), sin desbordes (1265/1280). La reproducción y
  los filtros siguen igual (solo cambian las imágenes).
- Para AzuraCast: los PNG de programa (253 y 224 KB, 1400×1400) se pueden subir como arte del podcast; los
  PNG de cada episodio, como arte de episodio en AzuraCast (para que el RSS/Spotify lo use). La
  biblioteca ya muestra las portadas de episodio aunque no se suban a AzuraCast.

### Segunda composición para Región Activa (21/12/2026)

El usuario pidió mejorar las portadas de Región Activa y que no se parecieran a las de Campesinos en
Acción, con otra composición para aprobar. Se le mostraron tres opciones (en `.borrador/`, ya borradas):
A «Atardecer en ondas» (azul petróleo, sol coral, antena con ondas), B «Disco y calidez» (terracota con
disco mostaza, título a la derecha y tarjeta crema) y C «Día claro» (crema, aves, montañas verdes).
Aprobó la **B, solo para Región Activa**; Campesinos se queda con su composición de campos.

`scripts/portadas-biblioteca.mjs` maneja ahora dos estilos por programa (`estilo: 'campos' | 'disco'`):
- `campos` (Magazín Campesinos en Acción): igual que antes (cielo ocre, sol, lomas, nombre a la
  izquierda, productor debajo y título en banda oscura). PNG 253 KB (programa) y 255 KB (episodio).
- `disco` (Magazín Región Activa): fondo terracota en diagonal (#83381c → #5a2312 → #2a1009), halos y
  trama de puntos, disco mostaza de 268 px de radio con surcos y brillo, nombre a la derecha (`x=668`,
  168 px), pastilla «Produce: CorpoActúa» y tarjeta crema con el título del episodio. PNG 223 KB
  (programa) y 216 KB (episodio), 1400×1400 con paleta + WebP 640/160. Los programas desconocidos siguen
  usando `campos`.
Comprobado tras `npm run portadas` y `npm run build`: las tarjetas de /biblioteca/ usan la portada nueva
de Región Activa (`/biblioteca/portadas/episodios/que-valores-fortalecen-las-comunidades-640.webp`,
640 px) y el bloque Podcast de la portada su `-160.webp`; Campesinos no cambió. Sin desbordes
(1265/1280).

### Videos en la portada y miniaturas en alta (21/12/2026)

El usuario preguntó si los videos iban en la portada como el podcast, en un «video destacado» del
sidebar o en el main. Se recomendó y aprobó: **sección «Videos» en el main, después del dúo Personajes |
Podcast**; al pulsar ▶ reproduce en la misma tarjeta con iframe al clic; y mejorar la miniatura.

- `src/components/VideosHome.astro` (nuevo): hasta 3 tarjetas `.vid` con miniatura local 16:9
  (`srcset` 640/1280), ▶ `.js-video`, extra «YouTube · fecha», título, descripción, «Ver en YouTube ↗»;
  el iframe (`youtube-nocookie.com/embed/<id>?autoplay=1&rel=0`, o `tiktok.com/embed/v2/<id>`) se crea
  solo al clic (`marco.replaceChildren(ifr)`); script con `astro:page-load`, guarda `dataset.listo` en
  cada botón y una llamada directa para la carga inicial. Grid `repeat(auto-fit, minmax(230px,1fr))`:
  con 1 video queda una tarjeta ancha (820 px, 16:9), con 2 dos columnas y con 3 fila de tres; TikTok
  usa proporción 9:16 con tope de 460 px.
- `src/pages/index.astro`: importa `VideosHome` y `getVideos`; `const videosPortada = getVideos().videos.slice(0, 3)`;
  sección `.bloque-videos` (cabecera «Videos» + enlace «Ver biblioteca →» a `/biblioteca/#videos`,
  margen 1.75rem) justo después de `.bloque-duo`; no aparece si `videos.json` está vacío.
- Miniaturas: `scripts/publicar-videos.mjs` ahora prueba primero `i.ytimg.com/vi/<id>/maxresdefault.jpg`
  (1280×720), luego `sddefault` y `hqdefault`, y deja el oEmbed solo de respaldo (antes usaba primero la
  del oEmbed, 480×360, y la estiraba a 640). Genera WebP de 1280, 640 y 320 (sin ampliar); las
  miniaturas quedan 16:9 reales (1280×720, 640×360, 320×180). `miniaturaVideo()` acepta 320 | 640 | 1280.
  VID-001 se regeneró con `node scripts/publicar-videos.mjs --fila 2 --forzar --aplicar`.
- Comprobado en el navegador: la sección aparece después de `.bloque-duo`, tarjeta de 820 px con la
  miniatura 640w, sin iframe antes del clic; al pulsar ▶ queda
  `iframe src="https://www.youtube-nocookie.com/embed/kXI3bA0xkqo?autoplay=1&rel=0"` dentro del marco de
  460 px, el botón desaparece; en 390 la tarjeta mide 327 px (375/390, sin desbordes); la biblioteca
  sigue mostrando su tarjeta de video (320×180). Build `01:21:08`.

### Corrección: el iframe del video no llenaba el marco (21/12/2026)

Al reproducir desde la portada, el iframe de YouTube quedaba pequeño (tamaño intrínseco) en la esquina
del marco oscuro: el estilo `.vid-marco iframe` era un `<style>` con scope de Astro y el atributo de
scope no llega a los iframes creados dinámicamente (no existen en la plantilla al compilar). Se cambió a
`.vid-marco :global(iframe)` en `src/components/VideosHome.astro` y en `src/pages/biblioteca.astro`
(la biblioteca tenía el mismo defecto). Comprobado tras el clic: portada → marco 818×460 e iframe
818×460; biblioteca → marco 274×154 e iframe 274×154. Build `01:25:09`.

### Portada: Personajes a lo ancho, Podcast | Videos en dúo, reproductor global persistente (21/12/2026)

Peticiones del usuario: (1) Personajes vuelve a ocupar un solo espacio a lo ancho como antes y
Podcast y Videos comparten un bloque mitad y mitad «para que no quede tan grande el video»; (2) al
pulsar un podcast en la portada debe sonar ahí mismo, no mandar a la biblioteca; (3) el reproductor de
podcast no debe cortarse al cambiar de página, y si la emisora estaba sonando antes de un podcast,
debe volver al terminar.

- **Portada (`index.astro`)**: Personajes es otra vez una sección a todo el ancho (sin `compacto`).
  Nuevo `.bloque-duo.duo` con **Podcast | Videos** (cada mitad con su cabecera y «Ver biblioteca →»);
  `videosPortada = videos.slice(0, 2)`; la sección solo se dibuja si hay podcast o videos y pasa a una
  columna si falta uno. `VideosHome.astro` queda en una sola columna (tarjeta ancha dentro de la mitad).
- **`PodcastHome.astro`**: las filas dejaron de ser enlaces a `/biblioteca/#ep-…` y ahora son botones
  `.js-play` (con `data-audio/titulo/prog/arte/slug`, `aria-pressed`, `js-play-ic`) que arrancan el
  episodio en el reproductor global desde la portada; estilo `.php-row.sonando`.
- **Reproductor global (`src/components/ReproductorPodcast.astro`, nuevo, en `BaseLayout` tras
  `StreamPlayer`)**: contiene la barra `#rep` (`transition:persist`), sus estilos y un script único que
  atiende todos los `.js-play` de la página, la barra (play/pausa, avance, cerrar) y
  `window.__podcastRepro = { cargar, alternarEpisodio, datosDeBoton, hayEpisodio }`. El audio del podcast
  se crea una sola vez con `new Audio()` y se guarda en `window.__podcastAudio` **sin colgarlo del DOM**
  (el router de Astro reemplaza el `<body>` y mueve los persistidos con `moveBefore`; además, en
  transiciones de vista Chromium pausa el audio de forma intermitente). Por eso hay una bandera
  `estado.debeSonar`: el evento `pause` la revisa y, si el episodio debe seguir sonando, llama a
  `play()` a los 60 ms (reanudar donde iba). El estado vive en `window.__podcastEstado`
  (`actual`, `vivoPausado`, `debeSonar`) para sobrevivir a cada página.
- **Relación con la señal en vivo (`window.__vcAudio`, la barra de la emisora que ya persistía)**: al
  empezar un podcast se pausa la emisora si sonaba y se marca `vivoPausado`; si la emisora vuelve a
  sonar (clic en `#vcPlay`), se pausa el podcast; al terminar el episodio (si no hay siguiente en la
  biblioteca) o al cerrar la barra, se reanuda la emisora con `#vcPlay.click()`. Se arregló de paso la
  exclusión mutua anterior, que usaba ids viejos (`audioElement`/`playPauseBtn`) y no funcionaba.
- **`biblioteca.astro`**: se le quitó la barra `#rep`, su CSS y toda la lógica del reproductor (ahora
  global); conserva chips de filtro y el vídeo al clic; el hash `/biblioteca/#ep-<slug>` carga el
  episodio pausado con `__podcastRepro.hayEpisodio()`.
- **Comprobado en el navegador (Chromium, preview)**: 7 saltos seguidos (portada → nota → biblioteca →
  portada → nota → programación → biblioteca → portada) con el episodio sonando: `currentTime` subió de
  1,9 s a 12,2 s sin pausas; pausa manual con la barra se mantiene al navegar; el clic en fila de la
  portada suena sin salir de `/`; la emisora encendida sigue tras navegar; podcast sobre emisora pausa
  la emisora (`vivoPausado`) y un `ended` la reanuda (`#vcPlay.on`, icono ❚❚); `/biblioteca/#ep-…` carga
  pausado, los chips filtran, el vídeo carga su iframe; en 390 el dúo se apila (327 px) y no hay
  desbordes (375/390). Build `01:46:01`.

### «En otros directorios» en la biblioteca (2026/12/25)

- **`src/data/directorios.json`**: 22 directorios y buscadores de radio en línea donde ya está listada
  la emisora (Radio Garden, OnlineRadioBox, Caimán Stereo, EmisorasEnVivo.com.co, radio.menu,
  myRadioGlobal, Raddios, Radio Browser, miradio.link, myTuner Radio, Radiotune.fm, Radios Colombianas,
  Emisoras Colombianas, TuneIn, radio.net, Radiozin, Emisoras Colombianas Online, Radios.com.co,
  Radio Barfi, RadioAll, RD-O y Colombia.com), con `nombre` y `url`. Sale del inventario
  `Documentsoces-campesinas-directorios.md`: se dejó fuera «Sitio propio» (es el portal) y la fila
  de radio-browser se apuntó a `https://www.radio-browser.info/` en lugar de la URL de su API.
- **Dónde se muestra (y dónde no)**: solo en `/biblioteca/`, dentro de la sección `#canales`
  («Dónde escucharnos»), como bloque «En otros directorios» con enlaces externos
  (`target="_blank" rel="noopener"`). Por decisión del usuario **no** se repite en `/quienes-somos`
  para no duplicar contenido. `CANALES` (`src/consts.ts`) sigue teniendo solo la señal en vivo y las
  redes de la emisora.
- **Comprobación**: los 23 enlaces del inventario respondieron 200; quedan por corregir en los
  directorios (no urgente) la ubicación que muestran EmisorasEnVivo.com.co («Palmira»), TuneIn y
  Raddios («Bogotá»), y el favicon vacío en el registro de Radio Browser (que ya tiene la URL
  correcta `…/listen/vocescampesinas/radio.mp3`, MP3 128 y `lastcheckok: 1`).

### Biblioteca: «Dónde escucharnos» primero y logos de los directorios (25/12/2026)

- **Orden de la página**: las secciones de `/biblioteca/` quedaron «Dónde escucharnos» (señal en vivo,
  canales, RSS y los 22 directorios), «Podcast» y «Videos»; las anclas de la cabecera siguen ese orden.
  El usuario decidió **mantener el nombre «Biblioteca audiovisual» y la ruta `/biblioteca/`**.
- **Logos**: cada fila de «En otros directorios» lleva el icono de la plataforma (22 px) delante del
  nombre, servido desde el propio portal (`public/biblioteca/directorios/<slug>.webp`, 64×64, 1–3 KB).
  `scripts/logos-directorios.mjs` (`npm run logos`, opciones `--forzar`, `--solo <texto>`) lee
  `src/data/directorios.json`, busca el `<link rel="icon">`/apple-touch-icon/svg de cada plataforma
  (respaldo `/favicon.ico` con PNG incrustado), lo convierte a WebP y escribe el campo `logo` en el
  JSON. Dos excepciones declaradas en `ESPECIALES` del script: **RD-O** (su icono es el logo de cada
  emisora, no el de la plataforma; se dibuja su marca, el ◉ menta sobre oscuro de su encabezado) y
  **Radio Barfi** (su favicon de 32 px se veía borroso; se toma el logo del encabezado).
- **Comprobado**: 22 de 22 logos cargan (`naturalWidth > 0`), 4 columnas a 1280 y 1 a 390 sin
  desbordes (375/390). Los archivos quedan versionados en el repo; si una plataforma cambia su icono,
  `npm run logos -- --forzar` y `npm run build`. Build `12:15:25`.

### Nueva página `/donde-escucharnos/` (25/12/2026)

- **Decisión**: «Dónde escucharnos» salió de `/biblioteca/` y es página propia (`src/pages/donde-escucharnos.astro`):
  puerta de entrada del oyente. `/biblioteca/` queda como archivo (podcast + videos) y conserva nombre y ruta;
  en su cabecera un aviso enlaza a la nueva página.
- **Contenido de la página**: hero propio; sección «Señal en vivo» con tarjeta oscura y botón «Escuchar en
  vivo» (`#dePlay`, hace clic en `#vcPlay` de la barra persistente); «Cómo escucharla» (barra del portal,
  enlace directo al stream para apps, parrilla, biblioteca); «Canales» (redes de `CANALES` sin la señal en
  vivo + RSS de los podcast); «En otros directorios» con los 22 directorios y sus logos en rejilla de
  250 px (26 px de logo). Anclas: Señal en vivo · Cómo escucharla · Canales · Directorios.
- **JSON-LD `RadioStation`** con `sameAs` = 4 redes + los 22 directorios, dirección La Palma/Cundinamarca y logo.
- **Menú**: «Dónde escucharnos» es el primer hijo de Emisora ▾, antes de Biblioteca audiovisual (la barra sigue
  con 7 ítems; el grupo Emisora se marca activo en la ruta nueva).
- **Bloques «Cómo escucharnos» eliminados** de `/quienes-somos` y `/contacto` (quedaba duplicado): la lista
  «Más de la emisora» de Quiénes somos ganó un enlace a la página nueva; `/contacto` pasó a título «Contacto»,
  h1 «Escríbenos» y descripción sin mención de escucha; se limpiaron imports y variables sin uso
  (`prog`/`emisora`/`totalProgramas` en quiénes somos; `MEDIO`/`STREAM_URL` en contacto).
- **Rejillas a 4 columnas**: `auto-fit minmax(220px)` daba 5 columnas con 6 tarjetas de canales (5 + 1) y
  rompía el ritmo; ahora «Cómo escucharla», «Canales» y «En otros directorios» comparten
  `repeat(4, minmax(0,1fr))` en escritorio, `repeat(2, …)` hasta 1000 px y 1 columna por debajo de 640 px.
- **Comprobado en navegador**: orden de secciones, 22 logos cargados, botón de vivo llama a `vcPlay` (con
  `vcPlay.click` intervenido: 1 clic), Emisora y el hijo marcados `active`, 4 columnas a 1280 y 1 a 390 sin
  desbordes (375/390, el `code` del stream envuelve a 288 px). Build `12:32:33`, 122 páginas.

### Momentos: segundo momento publicado y slug de la hoja corregido (25/12/2026)

- **VOCES-MOM-002 publicado**: `ANUC La Palma` → `/momentos/desde-el-estudio-de-voces-campesinas/`
  (fecha 24/12/2026, Estudios Voces Campesinas, foto `Momentos 2.jpg` 720×405 → WebP 720×405 de 64 KB
  más variante `-480`, sin `-900` por tamaño; `Publicado = TRUE` y `URL Portal` escritos por el script).
  La foto se copió a `imagenes-entrada/Momentos 2.jpg` desde `E:\Contenido Imagenes Portal`.
- **Celda Slug de VOCES-MOM-001 corregida** en el Sheet: tenía el texto «Iniciando actividades de
  transmición en Voces Campesinas»; ahora dice `anuc-la-palma-y-corpoactua`, que es la URL publicada
  (el usuario decidió no cambiar la URL). La de la fila 002 se escribió como
  `desde-el-estudio-de-voces-campesinas` (el texto que traía, «Desde el estudio de Voces Campesinas,
  Magazín Campesinos en Acción.», habría hecho un slug larguísimo) y la Fecha pasó de 45576 (11/10/2024,
  copiada de la fila anterior) a 24/12/2026.
- **Lección para el equipo**: la columna Slug admite texto libre, pero el script hace `slugify` de lo
  que haya; si se quiere un slug corto distinto, se escribe ya como slug en la celda antes de publicar.
  Revisar siempre la Fecha de las filas llenadas en bloque (seriales consecutivos = copia).
- **Comprobado**: galería `/momentos/` con 2 momentos (el nuevo primero), detalle con h1, og:title,
  canonical, foto 720×405, alt y pie de crédito; la URL vieja `/momentos/anuc-la-palma-y-corpoactua/`
  sigue respondiendo; la portada muestra la foto nueva en el bloque Momentos. Build `22:19:34`.

### Portada · bloque Momentos: solo momentos (los rellenos son provisionales) (25/12/2026)

- **Regla pedida por el usuario**: el bloque «Momentos» de la portada debe mostrar solo momentos.
  La tarjeta grande sigue siendo el momento más reciente y a su lado van los **dos momentos
  siguientes** (por fecha, con sello «Momento» y pie fecha · lugar). Solo cuando la galería tiene
  menos de 3 momentos publicados, los puestos que faltan se rellenan con notas al azar de
  **Programación** o **Musicografías** (una de cada una si faltan dos, mezcladas; si falta un puesto,
  al azar entre las dos). Apenas se publique el tercer momento, las tres tarjetas salen de la galería.
- **Cambios**: `src/pages/index.astro` arma `lateralesMomentos = momentos.slice(1, 3)` y `relleno`
  (solo si `puestosLibres = 2 − lateralesMomentos.length > 0`); `src/components/MomentosHome.astro`
  acepta laterales de tipo `momento` (sello «Momento», fecha + lugar) o `nota` (sello de categoría).
- **Comprobado**: con 2 momentos → grande «ANUC La Palma», lateral «Momento · ANUC La Palma y
  CorpoActúa» y relleno de Programación (o Musicografías, según build); con un tercer momento de
  prueba → los dos laterales con sello «Momento»; retirada la prueba y borrado
  `node_modules/.astro` (entrada vieja del content layer), la portada vuelve a 2 momentos + relleno y
  `dist/momentos/` quedó otra vez con las dos páginas reales. Build final `22:24:53`.

### Momentos: tercer momento publicado (VOCES-MOM-003) (25/12/2026)

- **Publicado** `Magazín Región Activa` → `/momentos/en-vivo-region-activa/` (fecha 25/10/2026,
  Estudios Voces Campesinas; `Momentos 3.jpg` 3144×1769 → WebP 1400×788 de 120 KB + `-900` y `-480`).
  `Publicado = TRUE` y `URL Portal` anotados por el script.
- **Celdas corregidas en el Sheet antes de publicar** (se reportan porque las tocó el asistente):
  Slug `En-vivo-región-activa` → `en-vivo-region-activa` (sin mayúscula ni tilde, como queda la URL);
  Item `2` → `3`; Texto alternativo «Jairo Ricón» → «Jairo Rincón».
- **Efecto en la portada**: con el tercer momento la regla nueva se cumple sola — el bloque Momentos
  muestra los tres de la galería (grande `ANUC La Palma`; laterales `Magazín Región Activa` y
  `ANUC La Palma y CorpoActúa`, ambos con sello «Momento») y ya no aparece relleno de Programación
  ni Musicografías.
- **Comprobado**: galería con 3 momentos, sin imágenes rotas ni desbordes a 1280; detalle con h1,
  og:title, canonical, alt, crédito y 1400×788. Build `22:43:40`.

### Portada · Momentos: laterales con la foto a todo lo ancho (opción B, 25/12/2026)

- **Problema**: en el bloque Momentos de la portada la tarjeta lateral tenía la caja de foto casi
  cuadrada (~135×140 en el ancho real de la columna principal, que con la barra lateral es de ~820 px,
  no 1200); una foto 16:9 con `object-fit: cover` solo dejaba ver ~54 % del ancho. El bloque no ocupa
  todo el contenedor: vive en `.col-principal` al lado del sidebar.
- **Solución elegida por el usuario (opción B, entre tres maquetas en `.borrador/momentos-opciones.html`)**:
  las dos tarjetas laterales usan ahora la **foto a todo lo ancho** (321×140, relación 2,30) con el
  texto sobre un degradado oscuro, igual que la tarjeta grande: sello «Momento» (o de categoría si es
  relleno), título blanco con sombra (máx. 2 líneas) y pie dorado con fecha · lugar. La foto 16:9 pasa
  de mostrar el 54 % al 77 % del alto recortado; nada de recortes en anchos.
- **`MomentosHome.astro`**: markup de lateral simplificado (imagen absoluta + cuerpo superpuesto);
  `.mh-nota-media` eliminado; `srcset` con `sizes="(max-width: 860px) 100vw, 470px"`; en ≤860 px cada
  lateral se apila y toma `aspect-ratio: 16/9` (≤520 px: 16/10); `min-height: 120px` en escritorio.
- **Comprobado** a 1280 (bloque con la grande 498×280 y laterales 321×140, sin desbordes) y a 390
  (laterales 327×204, 375/390). Build `22:49:14`.

### Nueva sección «Especiales» para artículos propios (25/12/2026)

- **Para qué**: piezas escritas por la emisora o sus invitados que no salen del radar (sin URL de
  fuente), con temas variados que no encajan en las once secciones anteriores (el usuario lo pidió al
  preguntar cómo publicar «sueltos» como el artículo de los directorios o de los programas).
- **Cambios**: `['especiales', 'Especiales']` en `SECCIONES` de `scripts/normalizar-categorias.mjs`
  (entre Tecnología y Opinión); `especiales: 'Especiales'` en el mapa fijo `etiquetaDe` de
  `scripts/publicar.mjs`; en `src/data/categorias-sheet.json` va en `_secciones` y el mapeo acepta
  `especiales` y `especial`. Se documentó en `GUIA-PUBLICACION.md` (§8, subsección «Especiales»).
  La sección aparece en `/categoria/especiales/`, chips de secciones y buscador cuando se publique la
  primera nota (el taxonomías se regenera solo con `npm run publicar:aplicar`).
- **Portada del primer artículo**: `imagenes-entrada/especiales-22-directorios.jpg` (1600×900, 170 KB,
  collage con los 22 logos de `directorios.json` y el texto «Estamos en 22 directorios de radio en
  línea»), generada con `.borrador/banner-directorios.mjs`; `Tipo de imagen: Promoción`.

### Ficha por episodio de podcast y resúmenes (26/12/2026)

- **Rutas**: `src/pages/biblioteca.astro` pasó a `src/pages/biblioteca/index.astro` (la URL `/biblioteca/` no
  cambia) y se creó `src/pages/biblioteca/[slug].astro`: una ficha por episodio de `src/data/podcast.json`
  (hoy 2: `/biblioteca/nuevo-presidente-en-colombia-2026/` y `/biblioteca/que-valores-fortalecen-las-comunidades/`).
- **Qué muestra**: portada, programa y productor, título, fecha, duración (2:25:33 el de Región Activa),
  temporada/episodio, descripción, botón «Escuchar episodio» (`.js-play` del reproductor global; probado con
  clic real: reproduce, cambia a «Pausar» y pausa), enlaces «Abrir en AzuraCast» (ficha pública del episodio:
  `/public/vocescampesinas/podcast/<podcastId>/episode/<episodeId>`) y «RSS del podcast», sección **Resumen**,
  «Sigue escuchando» (los otros episodios) y JSON-LD BreadcrumbList + PodcastEpisode.
- **Resúmenes**: `src/data/resumenes-podcast.json` por slug de episodio: `entradilla`, `puntos[]`,
  `actualizado`. Sin entrada → «El resumen de este episodio está en preparación.». La ficha lleva el aviso
  «Resumen hecho por la emisora a partir de la transcripción automática del episodio; puede tener errores en
  nombres o cifras. Para citar, consulta el audio.». **La transcripción no se publica** (decisión del usuario
  del 26/12: ficha + resumen, no transcripción).
- **En `/biblioteca/`** los títulos de las tarjetas y de la lista ahora enlazan a la ficha (`/biblioteca/<slug>/`);
  el botón de escuchar sigue reproduciendo en la misma página.
- **Transcripción (interna)**: local con `faster-whisper` en `~/whisper-local` (venv con `uv`, Python 3.12,
  modelo `small` int8, sin GPU; 2,5× tiempo real: 23 min de audio ≈ 9 min de proceso y el episodio de 2 h 25
  ≈ 1 h; costo $0). El plan y los costos comparados con Gemini están en
  `.hermes/plans/2026-12-26_transcripciones-podcast.md`. Los resúmenes los redacta el asistente a partir de la
  transcripción y el usuario los revisa antes de darlos por buenos.
- **Resúmenes montados (26/12/2026)**: `nuevo-presidente-en-colombia-2026` (entradilla + 7 puntos; transcripción
  de 2 756 palabras en 530 s, 2,62×) y `que-valores-fortalecen-las-comunidades` (entradilla + 9 puntos;
  transcripción de 18 943 palabras en 2 460 s, 3,56×; el borrador salió de un subagente y cada ancla se verificó
  con `search_files` contra el transcript — se corrigieron dos cosas: no dijo «sin respuesta» sobre los derechos
  de petición y las repeticiones son miércoles 7:30 a. m. y jueves 10 p. m.). Build `09:11:43`, 126 páginas.

### Mejoras de pódcast y biblioteca (26/12/2026, plan aprobado)

- **Resúmenes cortos**: los tres episodios tienen entradilla de una frase y 4–6 puntos; la regla quedó en
  `GUIA-PUBLICACION.md` («Pódcast: fichas y resúmenes»). Se quitó lo recurrente (clima, saludos, horarios,
  invitaciones). Se corrigió la fecha del episodio de ANUC en la entradilla: el feed la da en agosto de 2026.
- **Sidebar** en `[slug].astro`: `container layout-2col` + `<Sidebar />` (820 + 300 px en escritorio; en
  móvil cae tras el contenido; comprobado a 390).
- **Botones de la ficha**: fuera «Abrir en AzuraCast» y el botón de RSS; quedan el play y «Síguenos en
  YouTube ↗» (`SOCIAL.youtube`). El RSS sigue solo como `<link rel="alternate">` en el `<head>`.
- **/biblioteca/ (opción A)**: «Recientes» (3 filas compactas con arte de 72 px, título enlazado y play) y
  «Destacado» (tarjeta de 290 px con portada de 288 px y «Ver resumen →») en dos columnas; debajo «Todos los
  episodios» con filtros. El bloque de podcast pasó de ~1000 a 474 px de alto en escritorio. Sin curaduría
  todavía: recientes y destacado repiten el más nuevo.
- **Portada**: `PodcastHome.astro` es un `<div>` con imagen y título enlazados a la ficha y el botón ▶
  aparte: el título lleva a `/biblioteca/<slug>/` y el play sigue reproduciendo sin salir de la portada.
- **Episodio nuevo**: `npm run podcast` trajo «La Inteligencia Artificial en el Campo» (26/09/2026, 22,9 min);
  `npm run portadas` generó las portadas de episodio (hay 3 en `portadas-episodios.json`); transcripción
  local de 2 906 palabras en 566 s (2,44×); resumen de 6 puntos en `resumenes-podcast.json`. Fechas del
  feed: Región Activa 04/11/2026; Campesinos 26/09/2026 y 08/08/2026.
- **Video**: pestaña `Videos` fila 3 → VID-002 «Región Activa 31 de Mayo - www.VocesCampesinas.co - Parte 1
  de 3» (`_CCGLGf8ja0`, Magazín Región Activa, 2026-05-31); `npm run videos:aplicar` lo publicó con miniatura
  local. (La API `anexar` lo dejó en la fila 301; se movió a la 3 y se limpió la 301.)
- **YouTube por RSS (decisión del usuario: solo YouTube)**: trámite manual en YouTube Studio → Crear →
  Nuevo pódcast → Enviar un feed RSS con los dos feeds de AzuraCast; el código de verificación llega a
  `vocescampesinasco@gmail.com` (`itunes:email` del feed). Requiere funciones avanzadas del canal.
  `npm run podcast` avisa además: falta «Sitio web» y categoría en AzuraCast (hoy «Diarios personales» y
  «Relaciones») y la descripción de Región Activa es corta.
- **Pendiente de verificación**: cargar las portadas de episodio como arte del episodio en AzuraCast
  (manual o con llave de API, que no hay) para que YouTube y las apps las muestren.
- **Feed limpio** (26/12/2026): se completaron el sitio web (`www.vocescampesinas.co`, sitio en Google
  Sites; el ápice no responde), las categorías (Campesinos → News › News Commentary; Región Activa →
  Society & Culture › Documentary), la descripción larga de Región Activa y las portadas de episodio.
  `npm run podcast` ya solo avisa del tipo «serial» (fijo en AzuraCast).
- **Destacados dobles** (26/12/2026): `.pod-dos` pasó a `minmax(0,1fr) auto` con `.pod-destacados-fila`
  (`repeat(2, 290px)`) — «Recientes» (3 filas) + 2 «Destacados» de 290 px en la misma fila; el bloque mide
  igual que antes (474 px de alto). Curaduría opcional en `src/data/destacados-podcast.json` (`episodios[]`,
  máx. 2; vacío = los 2 más recientes; un slug inexistente se ignora). En ≤1040 px se apila y los destacados
  quedan en 2 columnas de 290; en ≤760 px, una columna. «Recientes» ya no repite los destacados
  (`1b2cd81`) y se oculta si no queda ninguno (con 3 episodios muestra 1).
- **Portada · Videos en dos columnas** (26/12/2026, opción A aprobada): `.vhome` pasó a `repeat(2, minmax(0,1fr))`
  (≤600 px una columna), tarjetas de 193×206 con miniatura 16:9 de 191×107 (antes 398×339 apiladas, dos = 737 px),
  ▶ de 42 px, título y descripción a 2 líneas y `sizes` ajustado a 200 px. El bloque duo de la portada mide
  ahora 323 px (lo que mide Podcast con 3 filas); con 4 episodios Podcast llegará a ~420 y Videos quedará en 249 px.
- **Recta de producción** (26/12/2026): se quitó el NIT del aviso legal, de `LEGAL` en `src/consts.ts` y del
  informe (`9e9754e`; sigue en el historial de git). En `/contacto/` se eliminó el formulario mailto
  (`#formContacto`, su script y los estilos `.form`) y quedó un bloque «Mensajes al aire» con botón al
  «Escríbenos» de `https://app.vocescampesinas.co`; el aviso legal ya no describe formulario propio y remite
  al de la app para los mensajes al aire.
- **Analítica: GA4 con consentimiento** (26/12/2026, `GA_ID` aún vacío): `AvisoAnalitica.astro` es una barra
  fija («Aceptar» / «Ahora no», guarda `vc-analitica` en `localStorage`; solo se pinta si hay `GA_ID`) y
  `BaseLayout.astro` ya no carga gtag al vuelo: lo inyecta solo tras aceptar (`window.__gaCargar`, con
  `send_page_view: false` y `page_view` manual por ruta de Astro), y define los eventos `escuchar` (botones
  `.js-play`, con episodio/programa/título), `ver_video` (`.js-video`) y `enlace_saliente` (dominio y URL).
  `/aviso-legal/` cambia los textos de datos y cookies según `GA_ID` y ofrece «Restablecer mi decisión sobre la
  analítica» (borra la clave y recarga). Probado con un ID falso: sin aceptar no hay script ni `dataLayer`; al
  aceptar entran gtag, `page_view` y `escuchar`; al recargar no vuelve el aviso; al rechazar no se carga nada.
  Para encenderlo: pegar el `G-…` en `src/consts.ts` y `npm run build`.
- **Producción: dominio, cabecera y pie** (26/12/2026): `SITE_URL`, `site` de `astro.config.mjs` y el
  `Sitemap:` de `robots.txt` pasan a `https://www.vocescampesinas.co` (canonical comprobado). `GA_ID =
  'G-EWTLB24TX1'` (la propiedad que ya medía el Google Sites de `www`: mismo flujo web → las visitas del
  portal se suman a ese flujo; si se quiere medir aparte, crear un flujo de datos web nuevo en la misma
  propiedad y cambiar el ID). Cabecera nueva: `public/logos/logo-principal.webp` (500×150; el usuario le
  quitó el fondo blanco, así que va transparente directo sobre el verde: 52 px, 46 px entre 991–1180, 40 px
  ≤990, 36 px ≤380) y `MASTHEAD` en `consts.ts` con las cuatro líneas (línea 2 = `SITE_NOMBRE_COMPLETO`, en
  **sans** `font-sans` 800; la 4 es «Un proyecto de Voces Campesinas - Poporo Design»). Se borraron de
  `global.css` los estilos viejos de cabecera que duplicaban `Header.astro`: el `.header-logo img { height:
  44px }` de global.css le ganaba a `.header-logo-marca` y dejaba el logo en 44 px. Botones del menú con
  padding 0.5×0.62 rem (0.42 rem y 0.8 rem entre 991–1180) y menú móvil desde ≤990 px; en móvil se ocultan
  las líneas 1, 3 y 4 y la 2 va en dos líneas. Medido sin desbordes en 1280/1180/1050/991/990/390/360
  (gap marca↔menú de 21 px a 991). Pie: «Secciones» en dos columnas (`.footer-links.cols-2`);
  `.footer-grid` a `1.7fr 1.65fr 1fr 1fr`; alto del pie 637 → 429 px. La regla de dos columnas vive en el
  `<style>` de `Footer.astro` porque el `.footer-links` con scope de Astro le ganaba a `global.css`.
- **Momento 4 publicado** (26/12/2026): «Apoyamos al Emprendimiento Local» (`VOCES-MOM-004`, fila 5 de la hoja
  Momentos; la fila estaba vacía: se llenó por API con descripción, crédito, etiquetas y
  alt redactados a partir de la foto `Momentos 4.jpg` 4080×2296 → 1400×788, 129 KB; `lugar` quedó vacío).
  Fecha corregida por el usuario el mismo día a **2025-07-05** (celda C5) y republicado con
  `node scripts/publicar-momentos.mjs --fila 5 --forzar --aplicar`; con esa fecha la portada muestra como
  grande el momento del 24 dic y quedan laterales Región Activa y Apoyamos….
  `npm run momentos:aplicar` marcó Publicado y `URL Portal`; build 128 páginas; la galería `/momentos/` pasa a
  4 fichas y la portada muestra la nueva como tarjeta grande. Los cuatro scripts que aún escribían
  `SITE_URL = https://portal.vocescampesinas.co` (`publicar`, `publicar-momentos`, `publicar-personajes`,
  `conciliar-sheet`) pasan a `https://www.vocescampesinas.co` (el subdominio `portal.` desaparece con el
  WordPress). GA4: se conserva el flujo de `G-EWTLB24TX1` para seguir sumando al historial de
  `www.vocescampesinas.co`.
- **Orden de Momentos por publicación** (26/12/2026): `ordenMomentos()` en `src/lib/posts.ts` ordena por
  el consecutivo de `codigoSheet` (VOCES-MOM-004 → 001, empate por `pubDate`) y lo usan la portada y
  `/momentos/`. La fecha que se muestra sigue siendo la del momento (columna Fecha → `pubDate`). Resultado:
  «Apoyamos al Emprendimiento Local» (5 jul 2025) vuelve a ser la tarjeta grande y las laterales son
  Región Activa y ANUC La Palma. No se tocó la hoja: el Código correlativo es el orden de publicación.

### Menú reorganizado (26/12/2026)

`NAV_ITEMS` en `src/consts.ts` queda en este orden: **Inicio · Editorial · Emisora ▾ · Opinión ·
Noticias ▾ · Momentos · Contáctenos**.
- **Emisora ▾** (`/quienes-somos`): Quiénes somos, Programación, Dónde escucharnos, Equipo, Biblioteca
  (`/biblioteca`), Aviso legal (`/aviso-legal`).
- **Noticias ▾** (`/noticias`): Personajes, Indicadores, Archivo, Todas las noticias.
- Etiquetas: «Biblioteca» (antes «Biblioteca audiovisual»), «Aviso legal» (antes «Aviso legal y
  privacidad»), «Contacto» → «Contáctenos». El menú móvil refleja el mismo orden y jerarquía (más
  «Buscar» al final).
- Cabecera sin desbordes: 1280 (aire 93 px), 1180 (207), 1050 (77), 1000 (27), 991 (18); menú móvil
  desde ≤990. Entre 991 y 1180 el relleno de los botones baja a `0.5rem 0.3rem` (0.8 rem) porque
  «Contáctenos» es más ancho que el viejo «Contacto».
- Podcast y videos: confirmado que ya ordenan por fecha de publicación (`podcast.json` usa
  `publish_at || created_at` de AzuraCast; `videos.json` la columna `Fecha` de la hoja), no por fecha
  de creación.

### Mensajes al aire por WhatsApp en `/contacto/` (27/12/2026)

El bloque «Mensajes al aire» ya no enlaza a la app: es un formulario que replica el «Escríbenos» de
`app.vocescampesinas.co` (tipo Petición / Saludo / Mensaje, casilla «Es una dedicación», texto y nombre
opcional) y **arma el mensaje en el navegador** abriendo WhatsApp (`https://wa.me/<número>?text=…`) con el
texto listo: `*Petición · Dedicación*` + mensaje + `— nombre` + «Enviado desde el portal
www.vocescampesinas.co». El portal no guarda ni transmite datos; el aviso legal lo dice así ahora.
- Número: `CONTACTO.whatsapp = '+57 322 462 6138'` (el mismo `whatsappUrl` = `https://wa.me/573224626138` de
  `/api/settings` de la app). Al quedar definido, la tarjeta de **WhatsApp** también aparece en la lista de
  canales de Contacto (antes estaba en `null` y se ocultaba).
- El botón «Enviar por WhatsApp» queda `aria-disabled="true"` hasta que haya al menos 3 caracteres; el
  enlace es un `<a>` que se actualiza con `input`, así que no lo bloquean los pop-ups y sin JS abre el chat
  sin texto. Probado en 1280 y 390 (sin desbordes; `formW` 290).

### Clima: sin pedir ubicación al entrar, con botón «Ver mi clima» (27/12/2026)

`ClimaBarra.astro` ya **no llama a `navigator.geolocation` al cargar**: la barra muestra siempre La
Palma de Cundinamarca (5.3576, -74.3896) y ofrece un botón tipo píldora **«📍 Ver mi clima»** a la
derecha del clima. Solo si el visitante lo pulsa se pide el permiso del navegador:
- acepta → pinta el clima de sus coordenadas (Open-Meteo) y el municipio (BigDataCloud), guarda
  `localStorage['climaUbi'] = 'si'` y el botón pasa a «Tu clima» (`data-estado="listo"`);
- niega → «Permiso denegado» 3,5 s (`data-estado="error"`), `climaUbi = 'no'` y vuelve a «Ver mi clima»;
- en cargas siguientes, con `climaUbi='si'` y `permissions.query({name:'geolocation'}) === 'granted'`,
  se refresca sola sin cartel.
Detalles: `dataset.iniciado` evita duplicar listeners (el script corre y luego `astro:page-load`);
entre 781 y 880 px el botón queda solo con el pin (la barra va justa ahí); extras de humedad/lluvia
siguen ocultos ≤1100. Aviso legal: la ubicación dice ahora que solo se pide al pulsar el botón y a
dónde se envía. Medido sin desbordes en 1280/1150/1100/1000/900/800/780/600/420/390/360.

### Imágenes de compartir JPEG y botones «Compartir» en todas las secciones (27/12/2026)

- **`scripts/og-imagenes.mjs`** (`npm run og`; también corre en `prebuild` antes de `astro build`): genera en
  `public/og/` las tarjetas JPEG 1200×630 — `default.jpg` (tarjeta de marca: logo, «Noticias del campo
  colombiano» y www.vocescampesinas.co sobre tinta con filetes ocres), `noticias/<slug>.jpg`,
  `momentos/<slug>.jpg`, `personajes/<slug>.jpg` (recorte centrado de la foto héroe) y
  `biblioteca/<slug>.jpg` (portada cuadrada del episodio sobre la misma portada desenfocada). Baja la
  calidad (82→64) hasta quedar por debajo de 300 KB (lo que pide WhatsApp). 30 archivos, ~4,5 s; salta
  los que ya están al día.
- **`BaseLayout.astro`**: props nuevos `ogImage` y `ogAlt`; siempre emite `og:image` (JPEG 1200×630),
  `og:image:type`, `og:image:width`, `og:image:height`, `og:image:alt`, `twitter:image` y
  `twitter:image:alt`; si la página no pasa `ogImage` va `/og/default.jpg`. La foto héroe WebP se sigue
  precargando como LCP (`heroAbs`), ya separada del `og:image`.
- **Fichas con imagen propia**: nota (`/og/noticias/<slug>.jpg`, alt = `heroAlt`), momento, personaje y
  episodio de biblioteca (portada del episodio). La nota «El Niño en Colombia…» no trae `heroImage` en su
  frontmatter → cae en la tarjeta de marca.
- **`Compartir.astro`**: botón nuevo **X** (`x.com/intent/post?text=…&url=…`); el rótulo «Compartir» pasa a
  blanco translúcido cuando está dentro de `.hero`/`.bib-hero` (antes gris sobre fondo oscuro).
- **Botones «Compartir»** (WhatsApp, Facebook, X, copiar) ahora también en: portada, `/noticias/` (todas
  las páginas), `/editorial/` y `/opinion/` (SeccionOpinion), `/momentos/`, `/personajes/`, `/biblioteca/`
  y fichas de episodio (antes solo en notas, momentos y personajes).
- Auditoría del build: 135 de 137 páginas con `og:image` de `/og/…` (las 2 restantes son las redirecciones
  noindex `/about/` y `/emisora/`).

### Automatización de indicadores, loterías, mercados y precios en el VPS (27/12/2026)

- **`scripts/lib/salida.mjs`** (`escribirSiCambio(ruta, datos, { tolerancia })`): los scrapers de
  `loteria.mjs`, `baloto.mjs`, `mercados.mjs` y `precios.mjs` ya no reescriben su JSON en cada corrida.
  Comparan el contenido **sin** el sello `actualizado` y solo escriben (sellando la hora) si el dato
  cambió de verdad; así `ciclo.sh` no commitea "contenido: actualización automática" ni reconstruye si no
  hay novedad. `mercados.mjs` usa una tolerancia relativa del 0,01 % porque las cotizaciones (bitcoin en
  Yahoo) fluctúan centavos entre dos consultas seguidas. Comprobado: 2.ª corrida de cada uno =
  «sin cambios» (mercados, baloto, lotería) y precios solo escribió al aparecer boletín nuevo.
- **`deploy/cron-portal-vc`** (se copia a `/etc/cron.d/portal-vc`, `chmod 644`). Por ahora ACTIVAS solo
  las tareas de datos; lo editorial y el respaldo van comentados en el archivo para activarlos después
  quitando el `#` (el editorial necesita la llave de Google en /opt/vocescampesinas/credenciales):
  - 8:30 y 22:40 diario · `ciclo.sh indicadores` (lotería, baloto, mercados) ← activa
  - 6:10 diario · `ciclo.sh precios` (revisa el boletín SIPSA/DANE; no reescribe si no cambia) ← activa
  - 6:30 diario · `ciclo.sh editorial` (hoja aprobada, momentos, personajes, videos, podcast…) ← comentada
  - 3:15 diario · `scripts/respaldo.sh` (respaldo + volcado de la hoja, rotación 30 días) ← comentada
  - exporta `GOOGLE_APPLICATION_CREDENTIALS=/opt/vocescampesinas/credenciales/service_account.json`
    (requisito para `editorial` y el volcado de la hoja) y `PORTAL_REPO`.
- Los commits que genera el cron **se quedan locales en el VPS** (`desplegar.sh` no hace push); el
  respaldo diario los cubre. Logs: `logs/cron.log`, `logs/ciclo.log`, `logs/tareas.log`,
  `logs/despliegue.log`.
