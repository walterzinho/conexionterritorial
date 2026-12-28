# Guía para publicar una nota en el portal

Ruta corta: **todo nace en el Sheet, se aprueba en el Sheet y el portal lo toma con un comando.**
La publicación manual y el futuro cron usan el mismo script, así que lo que aprendas hoy sirve igual
cuando el proceso quede automático.

## 1. Qué hace el equipo editorial (en el Sheet)

Pestaña **`Portal Noticias`**. Una fila = una nota. Para que una fila se pueda publicar necesita:

| Columna | Qué debe tener |
|---|---|
| `Título SEO` | El titular final, sin mayúsculas forzadas |
| `Slug` | Dirección de la nota en minúsculas y con guiones (`pinos-navidad-pichinde`) |
| `Extracto o Resumen` | Uno o dos párrafos; se usan en la tarjeta y en la vista previa de redes |
| `Contenido Artículo` | El texto completo (párrafos separados por línea en blanco; acepta HTML) |
| `Categoría` | **Una sola** de las doce secciones (si vienen dos separadas por coma se toma la primera): #SoyCampesino, Producción, Ganadería, Medio ambiente, Personajes, Musicografías, Eventos, Programación, Tecnología, **Especiales**, Opinión, Editorial |
| `Etiquetas` | Separadas por coma; los nombres de programas van aquí, no en Categoría |
| `Imagen archivo` | Nombre exacto de la foto que dejaste en `imagenes-entrada/` (ej. `pinos-pichinde.jpg`) |
| `Autor y cargo` | Opcional: la firma. En editoriales y opiniones es la que sale en el byline (`Consejo Editorial`, `Ana Pérez, docente`). Vacía = «Conexión Territorial» |
| `Tipo de imagen` | `Referencia`, `Propia`, `Oficial` o `Promoción` (ver más abajo) |
| `Texto Alternativo Imagen Destacada` | Descripción de la foto para quien no la ve |
| `Aprobado Para Publicar` | Casilla de verificación: se marca (clic) cuando redacción ya la revisó. **Este es el interruptor.** |

Recomendaciones para la foto: horizontal (16:9), de 1200 px de ancho o más, en `.jpg` o `.png`, y con
un nombre corto y distinto para cada nota. Entra a `C:\Users\WalterzinhoLenovo\conexionterritorial\imagenes-entrada\`.

`Tipo de imagen` decide el sello del pie de foto:
- `Referencia` → ilustrativa o hecha con IA. Sello «Imagen de referencia».
- `Propia` → foto tomada por la emisora o enviada por la comunidad. Sello «Imagen propia».
- `Oficial` → afiche o pieza de una entidad. Sin sello.
- `Promoción` → pieza gráfica de la propia emisora. Sin sello.
- Vacía cuenta como `Referencia`.

### Quién marca cada casilla

| Casilla | Quién la marca |
|---|---|
| `Aprobado Para Publicar` | **Redacción (tú)**, con un clic en la casilla. Ahí el sistema sabe que la fila autoriza su publicación |
| `Publicado` | **El script**, solo. Se marca cuando la nota ya salió; no hace falta (ni conviene) tocarla a mano |
| `URL Portal` | **El script**, al publicar. Es la dirección de la nota ya publicada |

En `Portal Noticias` las casillas de `Generado`, `Aprobado Para Publicar` y `Publicado` son de
verificación (se marcan con clic). `Preparado` y `Publicitado` son fórmulas: se calculan solas
según la pestaña `Difusión`. En `Momentos` las dos casillas (`Aprobado Para Publicar` y `Publicado`)
funcionan igual.

## 2. Qué pasa después (con un comando)

```bash
cd ~/conexionterritorial
npm run publicar            # simulación: dice qué publicaría y qué bloquea, no escribe nada
npm run publicar:aplicar    # publica de verdad
npm run build               # reconstruye el sitio (137 páginas, ~6 s)
```

`publicar:aplicar` toma las filas con `Aprobado Para Publicar = TRUE` que aún no estén publicadas y:

1. Traduce la categoría a la sección del portal.
2. Crea `src/content/noticias/<slug>.md` con el texto y el frontmatter.
3. Copia la imagen de `imagenes-entrada/`, la convierte a WebP de 1400 px y la deja en
   `public/noticias/<slug>/` (si la foto no es horizontal se monta sobre un lienzo 16:9).
4. Escribe de vuelta en el Sheet: `Publicado = TRUE` y la `URL Portal`.
5. Avisa por pantalla si una fila se omitió y por qué.

Después, para verlo: `npx astro preview --port 4321` y abrir `http://localhost:4321`.

### Después de conciliar: publicar lo nuevo o lo que quedó atrasado (receta corta)

**Una vez, para cuadrar la hoja con lo ya publicado** (notas que están en el portal y no tienen fila):

```bash
npm run conciliar                              # lista qué falta por conciliar, no escribe
node scripts/conciliar-sheet.mjs --escribir    # agrega esas filas con Aprobado, Publicado y URL Portal llenos
```

Esas filas entran ya marcadas, así que el publicador las salta: la conciliación nunca republica ni
cambia una URL viva.

**Para publicar lo nuevo o lo pendiente** (en el PC, `cd ~/conexionterritorial`):

```bash
npm run publicar            # 1. simulación: fila por fila qué publicaría y los "Avisos:"
npm run publicar:aplicar    # 2. publica todas las filas con Aprobado=TRUE y Publicado≠TRUE
npm run build               # 3. reconstruye y comprueba que compila (137 páginas)
```

- Revisar la simulación antes de aplicar: cada fila debe traer `imagen: /noticias/<slug>/…webp` y
  ningún aviso (la tabla de la sección 3 dice cómo arreglar cada aviso).
- **Una sola fila**: `node scripts/publicar.mjs --fila 39` (simulación) y luego
  `node scripts/publicar.mjs --fila 39 --aplicar`. Ojo: `--fila` se salta la casilla
  `Aprobado Para Publicar` (filtra solo por número de fila); para el uso normal, `publicar:aplicar`.
- `publicar:aplicar` escribe `src/content/noticias/<slug>.md`, optimiza la foto a
  `public/noticias/<slug>/`, marca `Publicado` + `URL Portal` y actualiza las categorías (`taxonomias.json`).
- **Para subir**: commit y push de esos tres (`src/content/noticias/<slug>.md`,
  `public/noticias/<slug>/`, `src/data/taxonomias.json`) y en el VPS
  `cd /opt/vocescampesinas/portal && bash scripts/desplegar.sh`.
- El cron del VPS puede hacerlo solo a las 6:30 (`ciclo.sh editorial`, hoy **comentado** en
  `/etc/cron.d/portal-vc`), pero necesita la llave de Google en el VPS y que las fotos estén también en
  `imagenes-entrada/` del VPS. Mientras las fotos vivan solo en el PC, publicar desde el PC.

## 3. Cuándo una fila se omite (y cómo se arregla)

| Aviso | Qué pasó | Cómo se arregla |
|---|---|---|
| `URL Portal ya está llena` | Esa fila ya se publicó | Nada: la nota existe. Si hay que corregirla, se edita el `.md` |
| `ya existe <slug>.md` | Otra fila o nota tiene ese slug | Cambiar el `Slug` en la hoja o corregir la nota existente |
| `se parece NN % a la nota ya publicada` | El titular es muy parecido (≥62 %) a una nota viva | Si es la misma, marcar `Publicado = TRUE` y poner la URL; si es otra, cambiar el titular o usar `--forzar` |
| `categoría «…» sin traducir` | La etiqueta de Categoría no está en la tabla de secciones | Avisar a desarrollo para agregarla a `src/data/categorias-sheet.json` |
| `no se encontró imagenes-entrada/<archivo>` | El nombre de la foto no coincide | Revisar el nombre exacto en la columna `Imagen archivo` |

Si se marca `Aprobado Para Publicar` pero la fila se omitió, **no** hay que repetir nada: se corrige la
causa, se vuelve a correr `npm run publicar:aplicar` y la fila entra sola (las demás ya quedaron
marcadas como publicadas).

## 4. Qué hacer cuando una nota ya publicada necesita cambios

La nota publicada vive en `src/content/noticias/<slug>.md`. Cambiar el Sheet ya no la actualiza
(por eso deja de aparecer como pendiente). Los cambios —corregir un dato, cambiar la foto, ajustar
el titular— se hacen en ese archivo:

```bash
# cambiar la foto de una nota ya publicada
#   1. reemplazar el archivo en imagenes-entrada/ con el mismo nombre
npm run imagenes -- --todas --aplicar     # 2. regenera todas las portadas desde la carpeta
npm run build
```

## 5. Qué NO hacer

- No aprobar dos filas del mismo hecho aunque sean días distintos de trabajo: la segunda se omite.
- No dejar la columna `Publicado` en `TRUE` a mano para saltar el proceso; el script la usa para no
  duplicar.
- No poner dos categorías en la misma fila.
- No renombrar ni mover archivos de `public/noticias/` a mano: se regeneran.
- No tocar `src/content/noticias/` de las notas publicadas desde el Sheet.

## 6. Ensayo recomendado (primera vez)

1. Abrir la fila 38 (Item 38, «Pinos de Navidad en Pichindé…»).
2. Revisar contenido y categoría; elegir una foto `pinos-pichinde.jpg` y dejarla en `imagenes-entrada/`.
3. Escribir el nombre de la foto en `Imagen archivo` y elegir `Tipo de imagen`.
4. Marcar `Aprobado Para Publicar = TRUE`.
5. Correr `npm run publicar` → debe aparecer como «lista para publicar».
6. Correr `npm run publicar:aplicar` → la fila queda marcada y el `.md` creado.
7. `npm run build` y abrir la nota en `http://localhost:4321`. La URL está en la columna `URL Portal`.

## 7. Momentos (galería de fotos propias)

Los **momentos** son fotos tomadas por la emisora o enviadas por la comunidad: visitas al estudio,
actividades, eventos donde estuvo Voces Campesinas. Viven en la pestaña **`Momentos`** del mismo
Sheet y en `/momentos/` del portal. Un momento = una foto.

| Columna | Qué debe tener |
|---|---|
| `Fecha` | Día en que se tomó o se hizo la actividad (`2026-12-14` o `14/12/2026`) |
| `Título` | Frase corta, en primera letra mayúscula |
| `Slug` | Opcional: si se deja vacío se arma con el título |
| `Lugar` | Municipio o vereda, o «Estudio Voces Campesinas, La Palma» |
| `Descripción` | Una o dos frases que cuenten qué pasa en la foto |
| `Crédito de la foto` | Quién la tomó (si se deja vacío se pone «Voces Campesinas») |
| `Etiquetas` | Opcional, separadas por coma |
| `Imagen archivo` | Nombre exacto de la foto en `imagenes-entrada/` |
| `Texto alternativo` | Descripción de la foto para quien no la ve |
| `Aprobado Para Publicar` | Casilla de verificación: se marca con un clic cuando ya está revisado |

```bash
npm run momentos            # simulación
npm run momentos:aplicar    # crea el momento en src/content/momentos/ y optimiza la foto
npm run build
```

La foto se guarda en `public/momentos/<slug>/<slug>.webp` (1400 px de ancho; si no es horizontal se
monta sobre un lienzo 16:9 con los lados desenfocados, sin recortar). El momento queda en la galería
`/momentos/` y en su página `/momentos/<slug>/`, y la fila se marca con `Publicado` y `URL Portal`.

## 8. Editorial y opinión

Son notas que no salen del radar de noticias: las escribe la emisora o alguien invitado. Se cargan
igual que cualquier otra —en `Portal Noticias`, con el mismo `Aprobado Para Publicar`— con dos
diferencias:

| Campo | Editorial (semanal, del director) | Opinión (columna firmada) |
|---|---|---|
| `Categoría` | `Editorial` | `Opinión` |
| `Código` | `VOCES-EDT-001`, 002… | `VOCES-OPI-001`, 002… |
| `Autor y cargo` | `Dirección`, `Consejo Editorial`… | Nombre y oficio: `Ana Pérez, docente` |
| `Generado` | sin marcar | sin marcar |

Que la fila sea el **editorial** o una **columna** lo decide la Categoría: no hay que marcar nada
más. Al publicar, el portal:

- pone la firma en el byline (`Por …`) y la trata como autoría de persona en los datos para Google;
- agrega el aviso al final: en editorial, «Los editoriales expresan la posición de Voces Campesinas
  sobre los temas del campo colombiano»; en opinión, que la columna es responsabilidad de quien la
  firma;
- las saca de «Últimas noticias», del panel de destacados y de la cinta de titulares — siguen en su
  sección, en el archivo, en etiquetas y en el buscador interno del sitio.

Para el editorial semanal conviene elegir un día fijo (por ejemplo lunes) y una etiqueta
`Editorial` en `Etiquetas`; así el archivo de la sección se ve ordenado.

### Especiales: artículos propios que no son de una sección fija

La sección **`Especiales`** es para piezas escritas por la emisora o sus invitados que no salen del
radar ni encajan en las otras once secciones (guías, explicativos, reportajes, temas variados). Se
cargan en `Portal Noticias` igual que todo:

| Campo | Qué poner |
|---|---|
| `Categoría` | `Especiales` (también acepta `Especial`) |
| `Código` | `VOCES-ESP-001`, 002… |
| `URL Fuente` / `Territorio` / `Generado` | vacíos o sin marcar: no vienen de un enlace |
| `Tipo de imagen` | `Promoción` si es una gráfica de la emisora; `Propia` para fotos propias; `Referencia` si es ilustrativa |
| `Autor y cargo` | opcional; vacío = «Conexión Territorial» |

En el cuerpo se aceptan `##` para subtítulos, `- ` para listas y enlaces markdown
`[texto](https://…)`; los enlaces internos van con ruta relativa (`/donde-escucharnos/`).
Si el tema sí encaja en otra sección (producción, un personaje, música, tecnología…), va a esa.

### Pódcast: fichas y resúmenes (26/12/2026)

Cada episodio de AzuraCast tiene su ficha en `/biblioteca/<slug-del-episodio>/` (se genera sola con
`podcast.json`). El **resumen** vive en `src/data/resumenes-podcast.json` (clave = slug del episodio:
`entradilla`, `puntos[]`, `actualizado`) y se escribe **a partir de la transcripción automática** (la
transcripción no se publica; queda en `~/whisper-local/salida/`). Regla de redacción:

- Entradilla: **una frase** (20–35 palabras).
- **4 a 6 puntos** como máximo, de 1–2 frases (≤ 30 palabras).
- No van: clima, saludos, horarios, invitaciones ni cómo escuchar (son recurrentes en casi todos los
  programas). Va: el tema del día, lo de fondo, decisiones, hechos y datos útiles para hoy o para redes.
- Sin inventar: lo que no esté en la transcripción no se escribe; nombres dudosos se dejan genéricos.

Procedimiento interno: `~/whisper-local` → `venv/Scripts/python.exe transcribir.py <slug> <url-mp3> "Título"`
(≈ 2,5× tiempo real con el modelo `small`; el de 23 min tarda ≈ 9 min) → redactar el resumen corto con
anclas textuales → revisar contra la transcripción → `npm run build`. Las portadas de episodio se
regeneran con `npm run portadas` cuando hay episodios nuevos.

**Destacados de `/biblioteca/`** (26/12/2026): el bloque superior tiene «Recientes» (los 3 siguientes en
antigüedad, sin repetir los destacados; filas pequeñas) y «Destacados» (2 tarjetas grandes en la misma fila;
la biblioteca completa va abajo en «Todos los episodios»). Los destacados salen de
`src/data/destacados-podcast.json` → `{"episodios": ["slug-1", "slug-2"]}` (máx. 2; un slug inexistente se
ignora). Si la lista está vacía, se completan solos con los 2 episodios más recientes. Para cambiar los
destacados basta escribir los slugs en ese archivo y `npm run build`, o pedírselo al asistente.

## 9. Equipo (personas e instituciones de la emisora)

Vive en la pestaña **`Equipo`** del Sheet y se ve en `/equipo/`. No lleva `Aprobado`: la columna
**`Activo`** es la que decide qué sale en el sitio. Cuando alguien entra o sale del equipo, se cambia
esa lista y se corre el comando.

| Columna | Qué lleva |
|---|---|
| `Item` | Número de orden |
| `Tipo` | Lista desplegable: `Persona` o `Institución` |
| `Nombre` | Nombre de la persona o de la organización |
| `Rol o cargo` | Persona: cargo (`Director`, `Locutora`). Institución: papel (`Aliado`, `Financiador`) |
| `Reseña` | Una o dos frases: quién es o qué hace |
| `Municipio` | Solo personas (opcional) |
| `Foto o logo` | Nombre del archivo en `imagenes-entrada/` (opcional: sin foto muestra las iniciales) |
| `Enlace` | Solo instituciones: sitio o página de la organización (opcional) |
| `Orden` | Número para ordenar la página (1 sale primero; empate lo decide el nombre) |
| `Activo` | Lista desplegable: `Activo` o `Inactivo`. Solo las filas `Activo` salen en la página |

```bash
npm run equipo            # simulación: dice quiénes quedarían
npm run equipo:aplicar    # escribe src/data/equipo.json y optimiza fotos/logos en public/equipo/
npm run build
```

Las fotos de personas se recortan en cuadrado (600×600) y los logos se ajustan dentro de 400×240
sobre fondo blanco. Las imágenes que quedan sin uso se borran solas al aplicar. Para dar de baja a
alguien sin borrar la fila, basta cambiarle `Activo` a `Inactivo`.

## 10. Aliados (pautan y apoyan)

La tira de logos que va arriba del pie, en todas las páginas, sale de la pestaña **`Aliados`**.
No lleva `Aprobado`: la columna `Activo` es la que decide cómo se ve cada logo.

| Columna | Qué lleva |
|---|---|
| `Item` · `Orden` | Numeración para acomodar el orden en la fila |
| `Nombre` | Empresa, institución o persona que pautó o apoyó |
| `Logo archivo` | Nombre del archivo en `imagenes-entrada/` |
| `Enlace` | Su página web (opcional; solo se usa si está `Activo`) |
| `Tipo de relación` | Desplegable: `Pautó`, `Apoyó` o `Alianza` |
| `Activo` | Desplegable: `Activo` (logo a color y enlazado) o `Inactivo` (logo en gris y sin enlace) |

```bash
npm run aliados            # simulación: dice qué logos entrarían y cuáles van en gris
npm run aliados:aplicar    # escribe src/data/aliados.json y optimiza los logos en public/aliados/
npm run build
```

Los logos se normalizan a una caja de 300×100 con el logo completo adentro y fondo transparente, para
que se vean del mismo tamaño. Los que salen de la lista de aliados se ponen en `Inactivo` (no se
borra la fila): siguen apareciendo en gris, como memoria de quienes apoyaron. La tira se mueve sola,
se pausa al pasar el mouse y no se mueve si el equipo pide menos movimiento. Si no hay aliados
cargados, la tira no se dibuja.

## 11. Personajes (fichas de gente del campo)

La sección `/personajes/` muestra fichas de personas (no notas): foto, nombre, oficio, municipio,
reseña e historia. Viven en la pestaña **`Personajes`** del mismo Sheet y se publican como las
demás notas.

| Columna | Qué lleva |
|---|---|
| `Fecha` | Fecha de la ficha (`2026-12-15` o `15/12/2026`) |
| `Nombre` · `Slug` | Nombre de la persona y dirección (opcional) |
| `Oficio o rol` | Campesina, Músico, Partera, Docente… |
| `Municipio` | Vereda o municipio |
| `Reseña` | Una o dos frases para la tarjeta |
| `Historia` | Texto completo; párrafos separados por línea en blanco |
| `Imagen archivo` | Foto en `imagenes-entrada/` (opcional) |
| `Texto alternativo` · `Etiquetas` | Opcional |
| `Aprobado Para Publicar` | Casilla: se marca cuando está revisada |
| `Tipo de imagen` | Desplegable `Referencia`, `Propia`, `Oficial`, `Promoción`; vacío = Referencia. Con `Referencia` la foto lleva el sello «Imagen de referencia» y con `Propia` el sello «Imagen propia» (igual que en las notas) |

```bash
npm run personajes            # simulación
npm run personajes:aplicar    # crea la ficha y marca Publicado + URL Portal
npm run build
```

La ficha queda en `/personajes/<slug>/` con su retrato 4:5 y botones de compartir.

**En la portada**: si hay al menos un personaje publicado, aparece el bloque «Personajes» en la
columna principal, **entre las dos filas de «Últimas noticias»** (tres notas arriba, el bloque, tres
notas abajo) y antes de la franja publicitaria. Con un personaje se dibuja una tarjeta ancha (retrato
4:5 sepia + nombre, oficio, municipio, reseña y «Ver ficha →»); con dos o tres, una fila de fichas.
Si no hay personajes publicados, las seis notas vuelven a correr seguidas.

**«Sigue leyendo»**: al final de cada ficha, debajo de las etiquetas, salen tres tarjetas bajo el
título «Sigue leyendo», igual que al cierre de las notas. Se llenan primero con **otros personajes**;
si no hay tres, se completan con notas de **Musicografías** y **Programación** (las más recientes).

**Tono sepia**: las fotos de Personajes llevan un filtro sepia (`sepia(1) saturate(2) contrast(1.05)`)
que se aplica en las dos plantillas (`/personajes/` y `/personajes/<slug>/`) para que la sección tenga
un aire de archivo. No se modifica el archivo de imagen: es solo presentación; si se quiere cambiar la
intensidad se ajusta en esas tres hojas de estilo (`/personajes/`, `/personajes/<slug>/` y
`src/components/PersonajesHome.astro`).


---

## 12. Videos (biblioteca audiovisual)

Los videos propios (YouTube y TikTok) se cargan en la hoja **`Videos`** del Sheet, no en `Portal Noticias`.

1. En la hoja `Videos`, una fila por video: `Código` (`VID-001`…), `URL` (el enlace del video; también sirve
   un enlace corto de TikTok), `Plataforma` (`YouTube` o `TikTok`, lista desplegable), `Título` (si se deja
   vacío se toma el título de YouTube/TikTok), `Programa` (opcional), `Descripción corta` (opcional), `Fecha`
   (`AAAA-MM-DD`, p. ej. `2026-12-20`), y marcar `Aprobado Para Publicar`.
2. Correr `npm run videos:aplicar` (sin `:aplicar` solo muestra qué haría). El script descarga la miniatura a
   `public/biblioteca/videos/`, escribe `src/data/videos.json` y marca `Miniatura` y `Publicado` en la fila.
3. `npm run build`. Caen en `/biblioteca/#video-<Código>` … `/biblioteca/#videos` y, los **3 últimos**, en la
   sección «Videos» de la portada (después de Personajes | Podcast): la miniatura es propia y el reproductor
   de YouTube/TikTok solo se carga cuando alguien pulsa ▶ (hasta entonces no hay petición a esas plataformas).
   La miniatura se baja en la mayor resolución de YouTube (`maxresdefault.jpg`, 1280×720).

Para corregir un video ya publicado: cambiar la fila y correr
`node scripts/publicar-videos.mjs --fila N --forzar --aplicar`.

Podcast: pendiente de conectar AzuraCast (ver plan de la Biblioteca audiovisual). Los audios se suben a
AzuraCast en MP3 mono 128 kbps; el portal solo lee la lista.


### Podcast (AzuraCast)

Los episodios de los magazines se suben a **AzuraCast** (no al Sheet): en `emisora.vocescampesinas.co`,
dentro del podcast de cada programa (`Podcast Campesinos en Acción`; para el otro magacín, crear
`Podcast Región Activa` con autor CorpoActúa y la portada del programa). El podcast debe quedar **visible**
en AzuraCast: su API pública alimenta la biblioteca y su RSS es el que se reclama en Spotify y se envía
a YouTube.

**1. Preparar el audio en el PC** (ffmpeg ya está instalado):

    npm run audio -- "C:\ruta\del\episodio.wav"
    npm run audio -- "C:\ruta\carpeta-de-pregrabados" --programa region --fecha 2026-12-20

Deja cada archivo en `audio-listo\` como MP3 **mono 44,1 kHz 128 kbps**, sonoridad **−16 LUFS** y pico
−1 dBTP, con nombre `magazin-campesinos-accion_AAAA-MM-DD_tema.mp3` (o `magazin-region-activa_…`) y las
etiquetas puestas. Si no se da `--programa`, lo adivina por el nombre del archivo («Region Activa» →
Región Activa; lo demás, Campesinos en Acción). `--sin-normalizar` solo convierte; `--salida carpeta`
cambia el destino.

Reglas de edición: ~0,3 s de silencio al inicio y al final, sin silencios largos; crossfade en cortes;
en Región Activa editar los 5 temas musicales. Ojo con YouTube: el podcast subido por RSS **no puede
llevar publicidad** (las pautas leídas se declaran como contenido de marca) y la música con derechos
puede recibir reclamación.

**2. Subir el episodio a AzuraCast** y completar, antes de guardar:

- **Título**: con el tema, 50–70 caracteres (no solo el nombre del día).
- **Descripción**: 50–100 palabras (tema, locutores o invitados, territorios, fecha; palabras clave en
  la primera frase). Es también lo que se ve en «Ver más» del portal.
- **Número de episodio**: consecutivo (1, 2, 3…); **temporada**: 1. AzuraCast emite el feed como
  `serial`, que exige número positivo (`-1` no es válido); sin numerar, `npm run podcast` lo avisa.
- **Fecha de publicación**: la de emisión (se puede programar).
- **Arte**: en el arte del **podcast** (una sola vez; 1400–3000 px, cuadrado, JPG/PNG, menos de 512 KB).
  Solo subir arte por episodio si es especial.
- `explicit` = false e idioma es (ya están).

**Datos del podcast (una vez, en AzuraCast, editar el podcast)**:
- Título sin la palabra «Podcast»: «Magazín Campesinos en Acción» (es el nombre que se ve en Spotify y
  YouTube).
- «Sitio web»: `https://vocescampesinas.co/biblioteca/` (llena el `<link>` del RSS, hoy vacío).
- Descripción de 2–4 frases.
- Categoría: «Sociedad y cultura» o «Noticias» en lugar de «Diarios personales».
- Autor: ANUC La Palma (Campesinos en Acción) / CorpoActúa (Región Activa). Correo: el del canal.

**Portadas**: después de `npm run podcast`, correr `npm run portadas` regenera las portadas de programa
(en `public/biblioteca/portadas/`: nombre, «Produce: …», 1400×1400) y una portada por episodio con el
título del episodio (en `public/biblioteca/portadas/episodios/`); la biblioteca usa las de episodio
automáticamente. Si se quiere que el RSS/Spotify también las use, subir el PNG del episodio como arte
del episodio en AzuraCast (y el del programa como arte del podcast).

**3. Sincronizar y publicar en el portal**:

    npm run podcast
    npm run build

`npm run podcast` deja al final una **revisión del feed** con avisos de lo que falta en AzuraCast (sitio
web, título, descripción, categoría, arte, número del episodio, descripción y título de cada episodio).
Son sugerencias: el feed ya es válido y el portal funciona igual.

**4. Spotify y YouTube** (una vez por programa, con el feed del podcast que aparece en el portal en
«Dónde escucharnos → RSS del podcast»):
- Spotify for Creators → reclamar con «Find an existing show → Somewhere else» y el enlace del feed;
  llega un código de 8 dígitos al correo del feed (`vocescampesinasco@gmail.com`).
- YouTube Studio → Contenido → Podcasts → «Conectar con RSS feed» (Colombia está habilitada); también
  llega un código al correo del feed. YouTube no permite editar el audio después: si se re-sube al feed
  se usa «Re-upload from RSS feed».
