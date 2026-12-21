# Biblioteca audiovisual — plan de implementación (v2)

> Reemplaza al plan «Biblioteca sonora» (20/12/2026, primera versión). Decidido con el usuario el 20/12/2026.
> **Pendiente de aprobación: no se ha ejecutado nada.**

**Meta:** una sola página `/biblioteca/` —la **Biblioteca audiovisual** de Voces Campesinas— que reúne los podcast de los dos magacines (servidos y administrados desde AzuraCast), los videos propios de YouTube y TikTok, y los canales de la emisora, con reproductor propio y sin fichas por episodio.

**Arquitectura:** AzuraCast es el almacén y la fuente de los podcast (un solo archivo sirve para emitir y para la biblioteca); un script de sincronización baja la lista por la API pública de AzuraCast a `src/data/podcast.json` y el portal construye la página desde ese JSON. Los videos salen de una pestaña nueva del Sheet («Videos») por un script que resuelve título y miniatura por oEmbed y las guarda locales; los canales son una constante del portal. Página estática Astro, sin backend propio, sin feeds propios, sin conversión de audio.

**Stack:** Astro, Node ESM, AzuraCast (API pública, RSS), Google Sheets API (cuenta de servicio), Sharp (portadas y miniaturas), `ffmpeg/ffprobe` 8.1.2 (ya instalado; solo para medir audios de prueba), sin dependencias nuevas de npm si se puede.

---

## Decisiones tomadas (usuario, 20/12/2026)

1. **Una sola página `/biblioteca/`**, sin páginas por episodio ni por programa: arriba **Destacados** (4 tarjetas con los últimos episodios de los dos magacines), abajo **todos los episodios en lista**, en orden de subida (más reciente primero), con chips para filtrar por programa; cada fila con carátula, programa, quién produce, tema, fecha, duración y ▶; un solo **reproductor fijo abajo**.
2. **AzuraCast como almacén**: los pregrabados se suben una vez a AzuraCast en **MP3 mono 128 kbps** (~58 MB/h; 30 h ≈ 1,7 GB); un podcast por programa **sincronizado con una playlist de Media** (la del programa/emisión); AzuraCast genera el RSS que se usará para Spotify y YouTube.
3. **Nombre: Biblioteca audiovisual**, en el menú dentro de **Emisora ▾** como primer ítem (cabe completo). La ruta es `/biblioteca/`.
4. **Videos**: datos en una **pestaña «Videos» del Sheet**, mismo patrón que noticias.
5. **Portadas**: cuadradas 1400×1400, paleta del portal, leyenda «Biblioteca audiovisual» (propuestas en `.borrador/portadas/`, pendientes del visto bueno).
6. Lo que se cae del plan v1: pestaña Podcast del Sheet, `publicar-podcast.mjs`, colección `podcast` de Astro, feeds RSS propios, páginas por episodio/programa, conversión de audio.

## Hechos verificados (20/12/2026)

- La API pública de AzuraCast responde **sin llave** con el shortcode de la estación:
  `GET https://emisora.vocescampesinas.co/api/station/vocescampesinas/public/podcasts` → `200 []` (aún no hay podcasts creados). También funciona con el id `1`.
  En Swagger figuran: `/public/podcasts`, `/public/podcast/{id}`, `/public/podcast/{id}/episode/{id}` y el endpoint público del medio del episodio.
- AzuraCast 0.19.6 o superior (mayo 2024): los podcast pueden **sincronizarse con una playlist de Media**; se pueden fijar temporada y número de episodio; se pueden **ocultar de la vista pública**; generan páginas públicas y RSS compatibles con agregadores.
- `ffmpeg`/`ffprobe` 8.1.2 disponibles en la máquina de build. `sharp` disponible.
- No hay llave SSH para el VPS (`Permission denied`): no se conoce el disco libre. El portal y AzuraCast comparten el mismo VPS (161.97.154.157).

## Aviso importante sobre «ocultar» los podcast en AzuraCast

El usuario eligió ocultar los podcasts de las páginas públicas de AzuraCast (la cara visible es la Biblioteca). **Hay que comprobarlo antes de decidirlo**: si «ocultar» también apaga el RSS o retira el podcast de `/api/.../public/podcasts`, entonces se pierden justamente las dos piezas de las que dependen el portal, Spotify y YouTube.
- Si al ocultarlo **el RSS y el JSON público siguen respondiendo**, se oculta (como pidió el usuario).
- Si no, se deja **visible en AzuraCast pero sin enlazar** desde el portal ni las redes (nadie llega a esas páginas salvo quien tenga la URL).
- Esta comprobación es la primera tarea con un podcast de prueba real (con la lista vacía no se puede saber).

## Datos y flujo

### Podcast (AzuraCast → portal)

1. **Equipo (una vez por programa)** en el panel de AzuraCast (`emisora.vocescampesinas.co`):
   - Crear podcast: nombre (`Magazín Campesinos en Acción`, `Magazín Región Activa`), descripción con **quién lo produce** (`ANUC La Palma, Voces Campesinas` / `CorpoActúa, Voces Campesinas`), autor `Voces Campesinas`, idioma `es-CO`, categoría `Society & Culture`, explícito `no`, **arte** = portada cuadrada 1400×1400 PNG.
   - Crear (si no existe) la playlist de Media del programa y activar en el podcast **«sincronizar con esta playlist»**.
   - Subir el pregrabado a Media en **MP3 mono 128 kbps** y asignarlo a esa playlist. (No mezclar en esa playlist identificadores, cortinas ni otros audios: todo lo que esté en ella se vuelve episodio.)
2. **`scripts/sync-podcast.mjs` (`npm run podcast`)** en la máquina de build:
   - Llama a la API pública con shortcode `vocescampesinas`; si la forma exacta del JSON exige el detalle por episodio, lo recorre; **plan B**: leer el RSS del podcast (público en AzuraCast) y mapear sus campos (title, description, pubDate, enclosure, itunes:duration, episode/season, image).
   - Escribe `src/data/podcast.json` con la forma: `{ actualizado, programas: [{ id, slug, nombre, descripcion, produce, arte, feedUrl }], episodios: [{ id, programa, titulo, descripcion, fecha, duracion, audio, arte, numero, temporada }] }`; episodios ordenados por fecha de subida descendente; `slug` del programa derivado del nombre como en la parrilla (`magazin-campesinos-en-accion`, `magazin-region-activa`).
   - Si la red falla: avisa y **deja el JSON anterior**; nunca rompe el build.
   - Al terminar, el flujo de publicación es: `npm run podcast && npm run build`.
3. **Portal** lee solo `src/data/podcast.json` (el build no depende de la red).

### Videos (Sheet → portal)

- Pestaña nueva **`Videos`** en el Sheet: `Código` (`VID-001`…), `Título` (opcional si se deja que oEmbed lo traiga), `Plataforma` (`YouTube` / `TikTok`), `URL`, `Programa` (opcional: Campesinos en Acción / Región Activa / Otro), `Descripción corta`, `Fecha`, `Aprobado Para Publicar` (casilla), `Publicado` (casilla) y `Miniatura` (ruta que llena el script).
- `scripts/publicar-videos.mjs` (`npm run videos` simulación, `npm run videos:aplicar`):
  - Por fila aprobada y no publicada: extrae id de YouTube (`watch?v=`, `youtu.be/`, `shorts/`) o de TikTok; consulta **oEmbed** (`https://www.youtube.com/oembed?url=...&format=json`, `https://www.tiktok.com/oembed?url=...`) para título y miniatura si faltan; descarga la miniatura y la convierte a WebP 16:9 (640×360 y 320×180) en `public/biblioteca/videos/`; actualiza `Miniatura`, `Publicado=TRUE`; escribe `src/data/videos.json` con `{ plataforma, id, url, titulo, descripcion, programa, fecha, miniatura }`.
  - Plan B si oEmbed falla para algún video: usa el enlace y la URL de miniatura de YouTube (`i.ytimg.com/vi/<id>/hqdefault.jpg`) o deja la tarjeta sin miniatura (fondo de la paleta).
- En la página: tarjeta con miniatura y ▶; **el iframe solo se carga al hacer clic** (YouTube: `youtube-nocookie.com/embed/<id>?autoplay=1`; TikTok: `tiktok.com/embed/v2/<id>`). Sin cookies de terceros hasta que el usuario pulsa.

### Canales («Dónde escucharnos»)

- Constante `CANALES` en `src/consts.ts` (reutilizando `REDES`), con: señal en vivo (stream + `#vcPlay` si aplica), YouTube, TikTok, Facebook, Instagram, Spotify (los dos shows cuando existan), Apple Podcasts (cuando exista), correo. Las tarjetas de Spotify/Apple se agregan al reclamar los podcast.

## Tareas

### Tarea 0 — prerrequisitos del usuario
- Aprobar el plan y las portadas propuestas.
- Crear en AzuraCast un podcast de prueba (o el de Campesinos en Acción) con un episodio MP3 128 kbps, para inspeccionar la API/RSS reales. Si se prefiere, borrarlo después.
- (Opcional) `df -h` del VPS.

### Tarea 1 — Portadas definitivas
**Archivos:** `scripts/portadas-biblioteca.mjs` (nace de `.borrador/portadas/portadas.mjs`), `public/biblioteca/portadas/magazin-campesinos-en-accion.png`, `public/biblioteca/portadas/magazin-region-activa.png`, `…-160.webp`, `…-640.webp`.
- PNG 1400×1400 para AzuraCast y RSS; WebP 160 y 640 para miniaturas de la página (los PNG pesan ~600 KB y no deben ir en tarjetas).
- Verificación: `sharp`.metadata() de cada archivo y vista en el navegador.

### Tarea 2 — Sonda de la API de AzuraCast (con el podcast de prueba)
- `curl` a `/api/station/vocescampesinas/public/podcasts`, al detalle del podcast y de un episodio; anotar campos y si traen la lista de episodios y la URL del audio.
- Probar a ocultar el podcast y volver a consultar API y RSS: decidir ocultar o dejar visible-sin-enlazar (ver aviso arriba).

### Tarea 3 — Sincronización de podcast
**Archivos:** `scripts/sync-podcast.mjs`, `src/data/podcast.json`, `package.json` (`"podcast": "node scripts/sync-podcast.mjs"`).
- Según la sonda: mapear API o RSS; dejar la estructura de arriba; escribir el JSON con `JSON.stringify(..., null, 2)`.
- Verificación: correr dos veces (idempotente), `node -e` que valide las llaves y el orden por fecha, y que el archivo cambie al publicar un episodio nuevo.

### Tarea 4 — Datos y librería del portal
**Archivos:** `src/lib/biblioteca.ts`.
- Tipos `Programa`, `Episodio`, `Video`; `getPodcast()` (lee el JSON), `getVideos()`, `formatearDuracion(segundos)`, `fechaCorte(fecha)`, `slugDePrograma(nombre)`, color por programa (paleta).
- Verificación: importar desde una página de prueba / build.

### Tarea 5 — Pestaña «Videos» y publicador de videos
**Archivos:** `scripts/publicar-videos.mjs`, `src/data/videos.json`, `public/biblioteca/videos/`.
- Crear la hoja `Videos` con `batchUpdate` (encabezados, casillas, lista en Plataforma).
- Script con `--fila N`, `--aplicar`; oEmbed; descarga de miniaturas; `sharp` a WebP.
- Verificación: fila de prueba (un video propio de YouTube y uno de TikTok) → simulación → aplicar → JSON y miniaturas; la fila queda `Publicado=TRUE`.

### Tarea 6 — Página `/biblioteca/` y reproductor
**Archivos:** `src/pages/biblioteca/index.astro`, `src/components/BibliotecaPodcast.astro`, `src/components/BibliotecaVideos.astro`, `src/components/BibliotecaCanales.astro`, `src/components/ReproductorFijo.astro`.
- `H1`: «Biblioteca audiovisual» + entradilla; tres secciones con anclas y chips (`#podcast`, `#videos`, `#canales`).
- Podcast: destacados (4 últimos de ambos programas, tarjetas con arte, programa, produce, tema, duración, ▶) + lista completa (fila: carátula 88 px, programa+produce, tema, fecha corta, duración, ▶, «ver más» desplegable con la descripción). Chips `Todos / Campesinos en Acción / Región Activa` (filtro por `data-programa`). Orden fecha desc.
- Reproductor fijo inferior: un `<audio preload="none">`; al pulsar ▶ en una fila carga `src`, título, programa y arte; barra de progreso con búsqueda, tiempo, play/pausa, cerrar; al terminar pasa al siguiente visible. Accesible por teclado (`aria-label`, foco visible). Sin JS: cada fila incluye enlace directo al MP3 dentro de `<noscript>`.
- Videos: rejilla de tarjetas con miniatura local y ▶; clic → iframe ligero; sin iframe hasta el clic.
- Canales: tarjetas con logo/nombre/enlace.
- Verificación: 1280 y 390 sin desbordes; ▶ reproduce (audio `readyState`/`duration` > 0) con el episodio de prueba; chips filtran; `iframe` solo aparece tras clic; teclado.

### Tarea 7 — Menú y enlaces
**Archivos:** `src/consts.ts` (`NAV_ITEMS`: primer hijo de Emisora), `Footer.astro` si aplica.
- Insertar `{ href: '/biblioteca/', label: 'Biblioteca audiovisual' }` como primer ítem de `Emisora ▾`; el grupo Emisora sigue apuntando a `/quienes-somos`.
- Verificación: cabecera sin cambios de ancho a 1280/1024/960; el enlace aparece en el panel móvil; ningún enlace roto.

### Tarea 8 — SEO y búsqueda
- `JSON-LD`: `PodcastSeries` por programa (nombre, descripción, autor, imagen, `webFeed` = feed de AzuraCast), `ItemList`/`VideoObject` para videos.
- Revisar si `/biblioteca/` debe entrar en `busqueda.json.ts` (los episodios se han escrito en el sitio? evaluar: agregar los títulos de episodios y videos al índice con enlace a `/biblioteca/#ep-…` y `#video-…`).
- `sitemap`: la página entra sola; verificar.
- Verificación: auditoría de enlaces/imágenes; JSON-LD parsea.

### Tarea 9 — Documentación
- `INFORME-PORTAL.md`: sección «Biblioteca audiovisual», comandos `npm run podcast`, `npm run videos[:aplicar]`, rutas, reglas de subida a AzuraCast (128 kbps mono, playlist dedicada por programa).
- `GUIA-PUBLICACION.md`: pasos en AzuraCast (crear podcast, sincronizar playlist, subir episodio) y en el Sheet (`Videos`).
- Skill `astro-news-portal`: bullet de la biblioteca (fuente AzuraCast + JSON cache + videos oEmbed + reproductor fijo).

### Tarea 10 — Distribución (después, con episodios reales)
- Spotify for Creators: reclamar cada show con el RSS de AzuraCast; código de 8 dígitos al correo del feed.
- YouTube Studio: Nuevo podcast → enviar RSS (Colombia habilitada); sin anuncios; portada cuadrada; los episodios quedan como video con imagen fija.
- Apple Podcasts (opcional). Agregar las URLs logradas a `CANALES`.

### Fase posterior (no en este plan)
- `#ep-…` como ancla compartible con vista previa propia si algún día se quiere (página o imagen OG dinámica).
- Mini reproductor que sobreviva a la navegación (Poporo Player) y video-podcast playlist.
- Transcripciones.

---

## Riesgos y puntos abiertos

1. **Ocultar podcast en AzuraCast**: puede apagar RSS/API pública (ver aviso); se decide con la sonda. Mientras: visible-sin-enlazar.
2. **Forma de la API**: hoy `/public/podcasts` devuelve `[]`; la estructura real se conoce con el podcast de prueba. Plan B con el RSS.
3. **Peso**: se suben 128 kbps mono; si el equipo sube WAV/estéreo por error, la biblioteca pesa 5–10 veces más. Regla escrita en la guía; el script de sync podría avisar (no bloquea) si una duración/peso no cuadra con 128 kbps.
4. **Videos**: oEmbed de TikTok puede cambiar o limitar; plan B tarjeta sin miniatura propia/enlace externo directo.
5. **Dependencia**: si AzuraCast está caído, no suena la biblioteca ni carga el JSON nuevo; el JSON cacheado mantiene la lista.
6. **Sin SSH al VPS**: disco libre y backups de AzuraCast sin verificar desde aquí.
7. **Menú**: al ir dentro de Emisora ▾ no debe alterar la cabecera (no se probó aún; se verifica en la tarea 7).

## Criterios de aceptación

- [ ] Un podcast de prueba en AzuraCast aparece en `/biblioteca/` tras `npm run podcast && npm run build`, con ▶ funcionando en el reproductor fijo.
- [ ] Destacados = 4 últimos de ambos programas; lista = todos por fecha desc; chips filtran; «ver más» despliega la descripción.
- [ ] Un video de YouTube y uno de TikTok aprobados en la hoja `Videos` aparecen con miniatura local, y el iframe solo se carga al hacer clic.
- [ ] `/biblioteca/` enlazada desde Emisora ▾ como «Biblioteca audiovisual»; panel móvil y pie coherentes; 0 enlaces/imágenes rotas; 1280 y 390 sin desbordes.
- [ ] JSON válidos (`podcast.json`, `videos.json`), JSON-LD y sitemap con la página.
- [ ] `INFORME-PORTAL.md`, `GUIA-PUBLICACION.md` y la skill actualizadas; commits por tarea.
