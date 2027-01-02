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

**Pie de foto:** el texto que va debajo de la imagen de la nota es el **extracto o resumen** (columna
`Extracto o Resumen`, el mismo `description` de la nota). El `Texto Alternativo Imagen Destacada` **no** se
muestra: es solo para lectores de pantalla y buscadores (describe la foto, no la noticia).

### Quién marca cada casilla

| Casilla | Quién la marca |
|---|---|
| `Aprobado Para Publicar` | **Redacción / Director**, con un clic en la casilla. Ahí el sistema sabe que la fila autoriza su publicación. **Es el interruptor** |
| `Destacado` | **Director**: marca las notas que van a la franja de portada (5 cupos: solo las 5 marcadas con fecha más reciente) |
| `Tipo de imagen` | **Redacción**: `Referencia` / `Propia` / `Oficial` / `Promoción` (decide el sello del pie de foto, los derechos de uso y —en Auto— si lleva marca de agua) |
| `Marca de agua` | **Redacción / Director**: lista `Auto` / `Sí` / `No` (vacío = Auto). **Auto**: lleva marca salvo que `Tipo de imagen` sea `Oficial` o `Promoción` (afiches y piezas que ya traen la identidad de la emisora o de una entidad, como los banners). `No` la quita a mano; `Sí` la fuerza. La misma columna existe en las pestañas `Momentos` y `Personajes` |
| `Publicado` | **El script**, solo. Se marca cuando la nota ya salió; no hace falta (ni conviene) tocarla a mano |
| `URL Portal` | **El script**, al publicar. Es la dirección de la nota ya publicada |
| `Generado` | **El radar**, informativo: no decide si se publica ni si no |
| `Preparado`, `Publicitado` | **Fórmulas** de la pestaña `Difusión`: se calculan solas, no se tocan |

En `Portal Noticias` las casillas de `Generado`, `Aprobado Para Publicar` y `Publicado` son de
verificación (se marcan con clic). En `Momentos` las dos casillas (`Aprobado Para Publicar` y `Publicado`)
funcionan igual. Si una nota ya tiene su `.md` pero la fila está sin marcar, el script la omite: qué hacer
en cada caso está en 13.5.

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
| `ya existe <slug>.md` | Ya hay una nota publicada con ese slug, aunque la fila esté sin marcar | Si es la misma nota: marcar `Publicado = TRUE` y `URL Portal` (o `npm run conciliar`). Si es otra nota: cambiar el `Slug` en la hoja. Si la fila reemplaza la nota: `node scripts/publicar.mjs --fila N --forzar --aplicar` (ver 13.5) |
| `se parece NN % a la nota ya publicada` | El titular es muy parecido (≥62 %) a una nota viva | Si es la misma, marcar `Publicado = TRUE` y poner la URL; si es otra, cambiar el titular o usar `--forzar` |
| `categoría «…» sin traducir` | La etiqueta de Categoría no está en la tabla de secciones | Avisar a desarrollo para agregarla a `src/data/categorias-sheet.json` |
| `aprobada para publicar pero SIN IMAGEN` | La fila tiene `Aprobado Para Publicar = TRUE` pero la celda `Imagen archivo` está vacía (o el archivo no está en `imagenes-entrada/`) | **Regla: sin imagen no se publica.** La nota queda pendiente y no se toca la hoja. Conseguir la foto, poner su nombre exacto en `Imagen archivo`, dejarla en `imagenes-entrada/` y volver a correr `npm run publicar:aplicar`. Solo excepcionalmente `node scripts/publicar.mjs --fila N --forzar --aplicar` la publica sin foto (queda el aviso en el log) |
| `no se encontró imagenes-entrada/<archivo>` | El nombre de la foto no coincide (la nota queda pendiente por la regla anterior) | Revisar el nombre exacto en la columna `Imagen archivo` |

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
monta sobre un lienzo 16:9 con los lados desenfocados, sin recortar) y sale con la marca de agua del portal
(logo en la esquina + fantasma central). El momento queda en la galería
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

La ficha queda en `/personajes/<slug>/` con su retrato 4:5 y botones de compartir. El retrato se recorta a
4:5 (800×1000) **antes** de estampar la marca de agua (`optimizarRetrato()` en `scripts/lib/imagenes.mjs`), para
que el logo de esquina quede dentro del recorte que muestran la lista y la ficha (si se marcara en 16:9 o 4:3,
el `object-fit: cover` a 4:5 se comería la esquina).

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
   **Orden:** la sección «Videos» y `/biblioteca/#videos` se ordenan por la **fecha de publicación en el portal**
   (`publicadoEn`, la escribe el script cuando el video entra; un video viejo recién publicado sube primero), no
   por la `Fecha` del video en YouTube/TikTok. Si un video viejo no trae `publicadoEn`, se usa su `Fecha`.
   La fecha que se muestra en la tarjeta sigue siendo la `Fecha` del video.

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
  Solo subir arte por episodio si es especial (para las miniaturas de episodio, ver la sección 14).
- `explicit` = false e idioma es (ya están).

**Datos del podcast (una vez, en AzuraCast, editar el podcast)**:
- Título sin la palabra «Podcast»: «Magazín Campesinos en Acción» (es el nombre que se ve en Spotify y
  YouTube).
- «Sitio web»: `https://vocescampesinas.co/biblioteca/` (llena el `<link>` del RSS, hoy vacío).
- Descripción de 2–4 frases.
- Categoría: «Sociedad y cultura» o «Noticias» en lugar de «Diarios personales».
- Autor: ANUC La Palma (Campesinos en Acción) / CorpoActúa (Región Activa). Correo: el del canal.

**Portadas**: si el episodio trae **arte propio en AzuraCast** (la miniatura de Flow, ver sección 14), el portal
lo usa automaticamente en la biblioteca, la portada, la ficha y las imagenes de compartir. Para los episodios sin
arte propia, despues de `npm run podcast` se corre `npm run portadas`, que regenera las portadas de programa
(en `public/biblioteca/portadas/`: nombre, «Produce: …», 1400×1400) y una portada por episodio con el
título del episodio (en `public/biblioteca/portadas/episodios/`); esas quedan como respaldo. Si se quiere que
el RSS/Spotify tambien use las portadas generadas, subir el PNG del episodio como arte del episodio en AzuraCast
(y el del programa como arte del podcast).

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


---

## 13. Despliegue, acceso y verificación (para el equipo)

### 13.1 Cómo llega un cambio al portal

```
PC (publicar:aplicar → npm run build → commit) → git push origin main → VPS: bash scripts/desplegar.sh → en línea
```

- El repo vive en GitHub (`walterzinho/conexionterritorial`, rama `main`). Es público para leer; para escribir
  hace falta un token del Director (ver 13.4).
- En el VPS (Contabo, `161.97.154.157`) el repo está en `/opt/vocescampesinas/portal`. `scripts/desplegar.sh`
  hace: commitea lo que generaron los crons en `src/` y `public/` → `git fetch origin main` → `git rebase origin/main`
  → `npm ci` solo si cambió `package-lock.json` → `npm run build`. El contenedor `portal-vc` sirve `dist/` en vivo:
  al terminar el build, lo nuevo ya está en línea (no hay que subir archivos por FTP ni nada parecido).
- **El VPS solo ve lo que esté en GitHub.** Un commit en el PC que no se empuja (`git push origin main`) no llega.
  Y un push no se despliega solo: hay que correr `bash scripts/desplegar.sh` en el VPS.
- **Lo que corre solo hoy** (cron `/etc/cron.d/portal-vc`, instalado el 27/12/2026; hora del VPS: América/Bogotá):

  | hora | tarea | qué hace |
  |---|---|---|
  | 8:30 y 22:40 | `ciclo.sh indicadores` | loterías, baloto y mercados; si un dato cambió, corre `desplegar.sh`; si nada cambió, no reconstruye |
  | 6:10 | `ciclo.sh precios` | revisa el boletín semanal SIPSA/DANE; si no hay boletín nuevo, no reescribe ni reconstruye |
  | 6:30 | `ciclo.sh editorial` | **comentado en el archivo (no activo)**: publicará las filas aprobadas del Sheet cuando el Director lo active |
  | 3:15 | `scripts/respaldo.sh` | **comentado en el archivo (no activo)**: respaldo diario |

- **Publicar una nota o un cambio de código es siempre manual hoy**: `bash scripts/desplegar.sh` en el VPS.
  Lo corre el Director (única persona con SSH). El cron de indicadores no recoge un push que no cambie `src/data`.
- **Quién lo corre y cómo se avisa**: el Director; no hay notificación automática. Quien despliega pega en el
  grupo del equipo la línea que imprime el script (`build OK: 138 páginas · commit <hash> · fecha`) y el enlace
  de la nota; si falla, la línea de ERROR y las últimas líneas de `logs/build.log`. El resto del equipo confirma
  en línea con 13.3.
- Qué puede fallar: `ERROR: conflicto al rebasar contra origin/main` → el mismo archivo se tocó en el VPS y en
  GitHub; el script aborta el rebase y se resuelve a mano. `ERROR: el build falló` → error al compilar (ver
  `logs/build.log`). `ERROR: git fetch origin/main falló` → red o GitHub.
- Si otra sesión o agente trabaja en la misma carpeta del PC: antes de commitear, `git status` y `git log --oneline -3`;
  si HEAD retrocedió o faltan archivos, `git fetch origin main && git reset --hard origin/main` recupera (lo que no
  esté empujado se pierde).

### 13.2 Acceso al VPS

- El SSH al VPS es solo del Director: `ssh root@161.97.154.157` entra con llave privada en su PC (no hay contraseña
  compartida). Desde otro equipo el mismo comando responde **`Permission denied`**: es lo esperado, no es un daño
  del servidor. No insistir con contraseñas ni repartir la llave.
- El equipo editorial no necesita SSH: publica desde el PC (sección 2) y verifica desde su navegador o con `curl`
  (13.3). Cualquier cosa que exija correr algo en el VPS (activar el cron, subir la llave de Google) se le pide al
  Director.
- **Hermes (asistente de IA) tiene una llave SSH propia y candada** para desplegar: en `/root/.ssh/authorized_keys`
  la línea va con `restrict,command="/opt/vocescampesinas/portal/deploy/vps-orden.sh"` (el despachador
  `deploy/vps-orden.sh` solo acepta `desplegar`, `estado` y `logs [n]`; no abre terminal ni toca archivos). La
  llave privada vive solo en el PC del Director (`D:\hermes\ssh\vps_voces`, fuera del repo). Así Hermes puede
  hacer commit → push → `desplegar` → verificar en producción; cualquier otra orden en el VPS sigue siendo del Director.

### 13.3 Comprobar que un cambio quedó en línea (sin SSH y sin depender del DNS)

Desde cualquier PC, con `curl` (Git Bash en Windows, o la consola de Linux/macOS):

```bash
# 1) la portada responde
curl -sI --resolve www.vocescampesinas.co:443:161.97.154.157 https://www.vocescampesinas.co/ | head -3
#    esperado: HTTP/1.1 200 OK (o HTTP/2 200)

# 2) la nota concreta: la URL es /AAAA/MM/DD/<slug>/ con la Fecha del Sheet
curl -s --resolve www.vocescampesinas.co:443:161.97.154.157 "https://www.vocescampesinas.co/2026/12/27/<slug>/" \
  | grep -o '<title>[^<]*</title>'
#    esperado: <title>El titular de la nota — Conexión Territorial</title>

# 3) la tarjeta de compartir (og:image tiene que ser absoluta)
curl -s --resolve www.vocescampesinas.co:443:161.97.154.157 "https://www.vocescampesinas.co/2026/12/27/<slug>/" \
  | grep -o '<meta property="og:image"[^>]*>'
```

`--resolve www.vocescampesinas.co:443:161.97.154.157` le dice a curl «ese dominio es esa IP»: se salta el DNS y
prueba directo el servidor del portal. Si el DNS ya responde bien, `curl -s https://www.vocescampesinas.co/<ruta>/`
sirve igual. En el navegador: abrir la URL y recargar con Ctrl+F5 si no aparece.

Si no se ve el cambio, en este orden: 1) ¿está en `origin/main`? (`git fetch && git log origin/main --oneline -2`);
2) ¿se corrió `bash scripts/desplegar.sh` en el VPS después de subirlo?; 3) recarga forzada; 4) log del despliegue.

**En el VPS (si tienes acceso)**, los logs:

```bash
tail -n 20 /opt/vocescampesinas/portal/logs/despliegue.log
#   ... npm run build ...
#   build OK: 138 páginas · commit cfc6f58 · 2026-12-27 20:29:22   ← lo que está en línea
#   == fin del despliegue ==
cat /opt/vocescampesinas/portal/logs/ultimo-commit     # hash desplegado
tail -n 20 /opt/vocescampesinas/portal/logs/build.log   # solo si algo falló
tail -n 20 /opt/vocescampesinas/portal/logs/cron.log    # corridas del cron
tail -n 20 /opt/vocescampesinas/portal/logs/ciclo.log   # ok / sin cambios / FALLO de cada tarea
```

Qué mirar en el log del build: `build OK: N páginas · commit <hash> · fecha` = el build salió y ese commit es el
que está en línea (compáralo con `git ls-remote origin main` o `git log --oneline -1` del PC para saber si es el
que esperabas; `138 páginas` es el conteo de archivos `index.html` en `dist/`). Si dice `ERROR`, la causa está en
las líneas previas y en `logs/build.log`.

### 13.4 Subir cambios desde el PC: `git push` sin `gh`

GitHub CLI (`gh`) no hace falta: el push va por HTTPS con usuario + **token personal** (no la contraseña de la
cuenta de GitHub). En la máquina del Director el token está guardado en el Administrador de credenciales de
Windows; las otras máquinas no traen credencial guardada.

```bash
# en el PC, después de publicar y de comprobar el build
git status                       # que solo aparezcan los archivos que tocaste
git add src/content/noticias/<slug>.md public/noticias/<slug>/ src/data/taxonomias.json
git commit -m "contenido: <slug>"
git push origin main             # si pide usuario y contraseña: usuario walterzinho · contraseña = el token
```

- Si `git push origin main` pide credenciales: usuario `walterzinho`; contraseña: el **token** (fine-grained, con
  permiso sobre ese repo). La contraseña normal de la cuenta no sirve. El token lo entrega el Director; no se
  pega en el chat ni en archivos del repo.
- Guardarlo una vez para no volver a escribirlo (en la consola del PC, con `$TOKEN` leído de un archivo o del
  portapapeles, sin dejarlo en el chat):

```bash
printf 'protocol=https\nhost=github.com\nusername=walterzinho\npassword=%s\n' "$TOKEN" | git credential-manager store
```

- Si el push pide usuario y contraseña y no se tiene el token a mano: pedirle al Director que empuje el commit y
  despliegue; el trabajo hecho queda a salvo en la copia local.
- En esta máquina no forzar `git config --local credential.helper manager` (cuelga los comandos): si el push se
  queda colgado, Ctrl+C y usar la forma puntual, leyendo el token guardado sin imprimirlo:

```bash
T=$(printf 'protocol=https\nhost=github.com\n\n' | git credential-manager get | sed -n 's/^password=//p' | tr -d '\r\n')
git -c credential.helper= push "https://x-access-token:${T}@github.com/walterzinho/conexionterritorial.git" main
```

### 13.5 El orden con el libro (la hoja): quién marca qué y cuándo

1. **Redacción** llena la fila: título, slug, extracto, contenido, categoría, etiquetas, imagen, tipo de imagen y alt.
2. **Director**: marca `Aprobado Para Publicar` (el interruptor real) y, si la nota va a la franja de portada,
   marca `Destacado`. La franja tiene 5 cupos: entran las 5 notas marcadas **publicadas más recientemente en el
   portal** (campo `publicadoEn` del frontmatter, no la fecha de la nota); si se marcan más, las más viejas en
   publicación bajan a «Últimas noticias». «Últimas noticias» también va por fecha de publicación en el portal:
   se corre con lo último que se publica aunque el paquete traiga fechas de nota viejas.
3. **Foto**: el archivo, con el nombre exacto que dice `Imagen archivo`, en `imagenes-entrada/` del PC.
4. **Script** (`npm run publicar:aplicar`): escribe `src/content/noticias/<slug>.md`, optimiza la foto a
   `public/noticias/<slug>/`, marca `Publicado = TRUE` y llena `URL Portal`, y actualiza las secciones
   (`taxonomias.json`). `Generado`, `Preparado` y `Publicitado` no deciden nada: `Generado` es informativo (radar)
   y las otras dos son fórmulas de la pestaña `Difusión`.
5. **Despliegue** (13.1) y verificación (13.3).

Que se haga en el PC o en el VPS no cambia quién marca: `Publicado` y `URL Portal` los escribe siempre el script;
no marcarlos a mano (el script los usa para no duplicar).

**Cuando el `.md` ya existe pero la fila está sin marcar**: `npm run publicar` la omite con el aviso
`ya existe <slug>.md` (segunda compuerta) y no toca nada. Hay tres casos y uno es el que aplica:

- **La nota ya está en línea** (es la misma, publicada antes a mano o desde el WordPress): poner en la fila
  `Publicado = TRUE` y la dirección real en `URL Portal`; o correr `npm run conciliar` y, si falta, `node
  scripts/conciliar-sheet.mjs --escribir`, que agrega las filas que faltan ya marcadas. Así la fila deja de saltar.
- **Es otra nota que se quedó con el mismo slug**: cambiar `Slug` en la hoja por uno distinto y volver a correr
  `npm run publicar:aplicar`.
- **La fila corrige o reemplaza a la nota existente**: `node scripts/publicar.mjs --fila N --forzar --aplicar`
  reescribe el `.md` entero desde la fila (lo que se haya editado a mano en el `.md` se pierde).

Otras compuertas que también omiten la fila (la simulación lo dice con esas palabras; arreglos en la tabla de la
sección 3): `URL Portal` ya llena (ya se publicó) y titular ≥62 % parecido a una nota publicada (posible duplicado).

### 13.6 Poner o cambiar la portada de una nota ya publicada

La foto no se guarda con su nombre original: el script la convierte a `public/noticias/<slug>/<slug>.webp` (más
variantes `-900` y `-480`). Procedimiento exacto:

1. Copiar la foto en `imagenes-entrada/` con el **nombre exacto de la columna `Imagen archivo`** de esa fila (es
   lo que el script busca; si la celda está vacía, usa `<slug>.jpg`). Si reemplazas una foto existente, usa el
   mismo nombre que tenía.
2. Mirar qué haría: `npm run imagenes` (simulación: qué nota tomaría qué archivo y cuáles se quedan sin foto).
   **Sin `--todas` el script salta las notas que ya tienen foto local** (caso típico: reemplazar la foto de una
   nota ya publicada): para esas se simula con `node scripts/localizar-imagenes.mjs --todas` y se aplica con
   `--todas --aplicar`.
3. Aplicar: `npm run imagenes:aplicar` (o `node scripts/localizar-imagenes.mjs --todas --aplicar` si la nota ya
   tenía foto local) → copia y optimiza la foto (máx. 1400 px de ancho, WebP q82; si es vertical o cuadrada se
   monta en un lienzo 16:9 con los lados desenfocados, no se recorta), actualiza `heroImage` en
   `src/content/noticias/<slug>.md` y quita la dependencia vieja de `wp-content/uploads` (`descargaImage`).
   Para una sola nota: `node scripts/localizar-imagenes.mjs --slug <slug> --aplicar`. Si la nota no tenía
   portada (se publicó sin foto), el script agrega `heroImage` antes de `heroAlt`; si además la fila estaba
   pendiente, poner a mano `Publicado = TRUE` y `URL Portal` en la hoja.
   **Marca de agua (automática y obligatoria en las fotografías):** `optimizarImagen()` en `scripts/lib/imagenes.mjs` estampa el
   logo del portal —opción C— en dos capas: el logo abajo a la derecha al 20 % del ancho, opacidad 88 % y sombra
   suave (para que se lea sobre fondos claros u oscuros), más un fantasma centrado al 62 % del ancho con
   opacidad 11 %. **Todas las fotografías del portal la llevan; NO la llevan** el arte de pódcast
   (`public/biblioteca/`, viene compuesto de Flow), los videos (miniaturas de YouTube/TikTok), los banners de
   publicidad (`public/publicidad/`), los logos (`public/logos/`, `aliados`, `equipo`) ni las piezas de
   programación: esos archivos no pasan por el optimizador de fotos. Para una foto o pieza concreta, el
   selector es la columna **`Marca de agua`** de la hoja (`Auto` / `Sí` / `No`; vacío = Auto): en Auto lleva
   marca **salvo** `Tipo de imagen` `Oficial` o `Promoción` (afiches y piezas con la identidad de la emisora);
   `No` la quita (banner, afiche, pieza ya identificada) y `Sí` la fuerza. La columna está en `Portal Noticias`
   (Y), `Momentos` (O) y `Personajes` (Q), con lista desplegable. Lógica: `scripts/lib/marca-agua.mjs`
   (`llevaMarcaDeAgua`); `publicar.mjs`, `localizar-imagenes.mjs`, `publicar-momentos.mjs` y
   `publicar-personajes.mjs` la consultan y pasan `{ marca }` a `optimizarImagen` / `optimizarRetrato`. Se
   aplica a toda foto que entre al portal (noticias, Momentos y Personajes). El original en `imagenes-entrada/`
   nunca se marca; las variantes 900/480 salen ya marcadas del WebP principal. El logo que se estampa es la
   copia versionada `scripts/assets/marca-agua.png` (origen: `imagenes-entrada/Logo Principal.png`); para
   cambiarlo se reemplaza ese archivo y se regeneran las fotos (`node scripts/localizar-imagenes.mjs --todas
   --aplicar` para las que tienen original en la carpeta).
4. `npm run build`, subir (13.4) y desplegar en el VPS (13.1). La tarjeta de Facebook/WhatsApp se regenera sola en
   el build (`public/og/noticias/<slug>.jpg`).

Cómo encuentra la fila: por `slug`, si no por el final de `URL Portal` y si no por título parecido (≥40 %); de esa
fila toma `Imagen archivo`. Nombres con mayúsculas, espacios o guiones distintos se toleran (`Tejo Juego.jpg` =
`Tejo-Juego.jpg`). Una ruta absoluta en la celda no sirve: `Imagen archivo` debe tener **solo el nombre del archivo**.


---

## 14. Miniaturas de los episodios (arte para AzuraCast → Spotify y YouTube)

Cada episodio puede llevar su propia miniatura: el arte del episodio manda sobre la portada del programa
en Spotify y en el video que YouTube arma con cada audio. Se generan con Flow subiendo una foto y los
logos del pódcast, y con el mismo prompt de plantilla para todos.

### Plantilla de prompt para Flow (copiar y cambiar solo lo que va entre [ ])

> Miniatura cuadrada 1:1 para el pódcast «[Magazín Campesinos en Acción / Magazín Región Activa]» de Voces
> Campesinas, episodio «[TÍTULO CORTO, 2 a 4 palabras]».
> Escena: [una sola escena concreta: p. ej. «un campesino de sombrero con micrófono en un cultivo al
> amanecer»], con luz natural y fondo de campo colombiano.
> Usa la foto que subí como referencia de [la persona / el lugar] y coloca los logos que subí tal cual, sin
> redibujarlos ni cambiarles el texto.
> Estilo: fotografía realista, paleta sobria de [verde, ocre y azul], poco saturada, sin neón ni colores fuertes.
> Texto: solo «[TÍTULO CORTO]», máximo 3 palabras, tipografía sans-serif gruesa [blanca con sombra /
> amarilla], grande y legible en tamaño miniatura, centrado.
> Pie inferior pequeño: «[NOMBRE DEL PROGRAMA] · Voces Campesinas».
> Reglas: deja 10 % libre en los cuatro bordes (todo lo importante dentro del 80 % central); sin texto
> adicional, sin letras cortadas, sin logotipos inventados, sin marcas de agua.

Variantes (agregar una frase al final):

- **Poco colorido**: «paleta de 3 colores apagados, sin rojos ni amarillos fuertes».
- **Sin rostros reconocibles** (temas políticos): «personas como siluetas o ilustración estilizada, sin
  parecido con personas reales».
- **Sin texto** (si el texto de Flow sale con errores): «sin ningún texto ni letras; yo pongo el título
  después» (en Canva o Photoshop con la letra de la marca).

Consejos: pedir 2–3 variantes con el mismo prompt y escoger; entre episodios cambiar solo la primera línea y
la «Escena»; revisar ortografía y que las letras no queden cortadas en ningún borde.

### Tamaños y formato

| Dónde se ve | Qué pide | A qué apuntar |
|---|---|---|
| Spotify | mínimo 640×640, cuadrado (algunas vistas lo recortan en círculo) | 1500×1500 |
| YouTube | lo vuelve video 16:9 de 1080p con la imagen cuadrada al centro | fuente ≥ 1080×1080, ideal 1500–2000 |
| Estándar de pódcast / Apple | 1400–3000 px, JPG/PNG sRGB sin transparencia, ≤ 512 KB | 1500×1500 JPG < 500 KB |

### Del archivo de Flow a AzuraCast

1. Guardar la miniatura de Flow en el PC (PNG o JPG). Flow suele entregarla apaisada (16:9); no pasa nada.
2. Normalizarla (1500×1500, JPG sRGB, ≤ 500 KB):

       npm run miniatura -- "C:/ruta\miniatura-flow.jpg"               # si ya es cuadrada (o si se puede recortar)
       npm run miniatura -- --lienzo "C:/ruta\miniatura-flow.jpg"      # si es apaisada: no recorta, la centra sobre fondo desenfocado

   La salida dice la calidad y el peso; si la original es menor de 1000 px avisa que puede verse blanda.
   **Ojo con las apaisadas**: sin `--lienzo` el script (y AzuraCast, y la tarjeta 1:1 del portal) recortan al centro y
   se comen el texto de los bordes; con `--lienzo` se ve la imagen completa sobre su propio fondo ampliado y
   desenfocado. Lo ideal es pedirle a Flow la composición 1:1 con 10 % de margen; `--lienzo` es el arreglo cuando
   ya salió apaisada.
   **Versión apaisada (16:9)**: si en Flow generas también la horizontal del episodio, guárdala en
   `arte-podcast/<slug>.jpg` (dentro del repo). De ahí sale la tarjeta de compartir del portal (1200×630, a todo
   lo ancho, sin bandas), las tarjetas grandes de `/biblioteca/` y la portada de la ficha
   (`public/biblioteca/ancha/<slug>.webp`, lo genera `npm run og`/build) y es la que se sube como miniatura del
   video en YouTube Studio. Si un episodio no tiene horizontal, la tarjeta se arma con la cuadrada centrada sobre
   fondo desenfocado. Las filas pequeñas y las portadas de programa siguen cuadradas; el arte de AzuraCast (feed,
   Spotify, Apple) sigue siendo la cuadrada.
3. En AzuraCast: **Podcast → episodio → Editar → Arte (Artwork)** → subir el `…-miniatura.jpg` → Guardar.
4. La portada del programa (1400×1400, la que dice «Voces Campesinas · Biblioteca audiovisual · Produce…»)
   **no se toca**: es la identidad del show y solo se usa cuando el episodio no tiene arte.
5. No subir copias pasadas por WhatsApp (recomprimen); subir el archivo original.

### Revisión antes de guardar

- Título completo, con tildes y sin letras cortadas en ningún borde.
- Una sola escena dominante; el texto se lee en miniatura de 64–120 px.
- Logos completos (no a medias) y sin logos o carteles inventados.
- Todo lo importante dentro del 80 % central (así resiste el recorte cuadrado y el círculo).
- Sin personas reales reconocibles en temas políticos.
