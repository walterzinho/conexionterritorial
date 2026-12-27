# Fase de producción — Portal Conexión Territorial (`www.vocescampesinas.co`)

> **Para Hermes:** plan aprobado → ejecutar por fases, cada una con su verificación. No ejecutar
> nada que necesite accesos que el usuario no haya dado todavía.
>
> **Meta:** publicar el portal estático en `https://www.vocescampesinas.co` con HTTPS y 301 desde
> `portal.` y el apex, con publicación automática (cron) y respaldos, sin tocar `emisora.` ni `app.`.
>
> **Arquitectura:** Astro estático (128 páginas, `dist/` 26 MB) → contenedor `nginx:alpine` en
> `127.0.0.1:8088` sirviendo `dist/` → Nginx Proxy Manager (el que ya hace TLS para AzuraCast) como
> proxy host de `www`; el cron del VPS pública/compila en el mismo directorio (deploy in-place).
>
> Fecha: 26/12/2026.

---

## 0. Estado de partida (comprobado hoy)

| Tema | Dato verificado |
|---|---|
| Build local | `npm run build` → **128 páginas**, ~7 s, `dist/` **26 MB** (Node 24.13.1, npm 11.8.0) |
| Repo | rama `feat/barra-escucha-v1`, **107 commits** por delante de `origin/main`; remoto GitHub `walterzinho/conexionterritorial`; `main` local en `481b300` |
| DNS `www` | **173.194.210.121** (Google Sites) → HTTP 200 `<title>Emisora Digital Voces Campesinas</title>` |
| DNS `portal` | 161.97.154.157 → HTTP 200 (WordPress viejo) |
| DNS `emisora` | 161.97.154.157 → 302 `/login` (AzuraCast; queda igual) |
| DNS `app` | 161.97.154.157 → HTTP 200 (app Next.js; queda igual) |
| DNS apex `@` | **162.215.226.4** → no responde (`000`) |
| SSH | `root@161.97.154.157` → **Permission denied** (hoy no tengo acceso) |
| Código listo | `SITE_URL`/`site`/`robots.txt` = `https://www.vocescampesinas.co`; `GA_ID = G-EWTLB24TX1` con consentimiento (`AvisoAnalitica`); canonical, `sitemap-index.xml` OK |
| Contenido | 23 notas publicadas · 4 momentos · 3 episodios de podcast (2 programas) · 2 videos · 22 directorios · 3 banners · publicidad lateral |
| Automatización | Solo el **radar de noticias** (cron Hermes local, 8:00 a. m., gateway activo). Publicación, loterías, baloto, mercados y precios **sin programar** |
| Faltantes de código | no hay página `404`, no hay script de despliegue ni de ciclo cron |

**Riesgo de partida:** nada de la fase 4–6 avanza sin (a) acceso al VPS/NPM y (b) alguien con el DNS.

---

## 1. Lo que necesito de usted (bloqueante, en una lista)

1. **DNS**: ¿quién administra `vocescampesinas.co` (registrador/panel) y quién puede cambiar los
   registros A de `www` y del apex `@`? ¿Me pasa acceso o lo cambia usted en la ventana del corte?
2. **VPS**: hoy `root@161.97.154.157` da *Permission denied*. ¿Me crea un usuario con `sudo`
   (p. ej. `deploy`) y me agrega una llave pública que le envío, me pasa la llave actual, o
   prefiere que le deje la receta y lo haga usted?
3. **Nginx Proxy Manager**: ¿URL del panel (suele ser `:81`), usuario y clave, para crear el proxy
   host + certificado de `www` y el *redirection host* de `portal.`/apex?
4. **Modelo de build**: ¿cron y build **en el VPS** (recomendado) o build en su PC + subida de `dist/`?
5. **Apex `vocescampesinas.co`** (162.215.226.4, no responde): ¿qué es y lo mandamos a `www` con 301?
6. **WordPress viejo (`portal.`)**: ¿se apaga apenas quede el 301 o se deja unos días? ¿Se respalda
   antes su contenido (export XML + copia de la BD)?
7. **Google Sites (`www`)**: ¿quién tiene acceso? ¿Se exporta una copia y se apaga/queda archivado?
8. **Aviso legal**: ¿quién lo revisa (abogado) y para cuándo? ¿Bloquea la salida?
9. **Fecha objetivo del corte** (propongo día entre semana, 9:00–11:00 a. m. hora Colombia, con usted
   disponible para el DNS).
10. **«Demás»**: ¿hay un desarrollador o alguien más con acceso al VPS/repositorio? ¿Quién recibe el
    traspaso? (para saber a quién se le entrega el informe).

---

## 2. Fases, tareas y responsable

### Fase 0 · Cierre editorial y legal — *equipo editorial (usted) + yo*

**Contenido que sólo puede hacer el equipo:**
- `Tipo de imagen` en `Portal Noticias` (50 de 54 filas vacías).
- Pestañas `Equipo` y `Aliados` (fotos/logos en `imagenes-entrada/`).
- Aviso legal revisado; textos definitivos de `/quienes-somos`; canales reales de contacto (WhatsApp/teléfono en `null`); foto del tejo en alta.
- Primer **Editorial** y primera **Opinión** (páginas listas, hoy vacías).
- Aprobar publicar las filas pendientes.

**Técnico (lo hago yo, sin accesos):**
- `src/pages/404.astro` + `dist/404.html` y `error_page 404 /404.html` en Nginx.
- Localizar las imágenes de `src/data/programacion.json` que aún apuntan a `raw.githubusercontent.com`.
- Revisar `/srcset` faltante en 2 notas y variantes; revisar peso real (bold) de las fuentes variables `*-var.woff2`.
- Revisar 4 filas publicadas sin `.md` y 2 `.md` sin fila (conciliación), `astro check`/build limpio, auditoría de enlaces internos y de imágenes rotas en `dist/`.
- Revisar en producción Lighthouse y corregir lo que salga.

**Verificación:** `npm run build` sin avisos nuevos; `grep -c "/programacion/musica" ...` sin `raw.githubusercontent`;
`Lighthouse` producción ≥ 95 escritorio (ya medido 95 en dev); `404` responde con la página.

---

### Fase 1 · Repo y respaldo — *yo*

- Confirmar árbol limpio; fusionar `feat/barra-escucha-v1` → `main`; `git push origin main`; tag `v1.0.0`.
- Verificar que `origin/main` == rama; build limpio desde un clon temporal (`npm ci && npm run build`).
- Confirmar que la llave de servicio (`service_account.json`) sigue fuera del repo y del webroot (ruta en `INFORME-PORTAL.md` §10).

**Verificación:** `git log --oneline origin/main -1`; build en clon 128 páginas; `git status` limpio.

---

### Fase 2 · Código de despliegue (sin accesos) — *yo*

- `scripts/desplegar.sh`: `flock` → `git fetch && git reset --hard origin/main` (o `git pull --ff-only`) →
  `npm ci --no-audit --no-fund` → `npm run build` → comprobar `dist/index.html` y número de páginas →
  log en `logs/despliegue.log`. Sólo reconstruye si el commit cambió.
- `scripts/ciclo.sh` (tareas programadas): corre los `--aplicar` idempotentes y scrapers según el día y
  reconstruye **sólo si algo cambió**:
  - 6:30 · `publicar:aplicar`, `momentos:aplicar`, `personajes:aplicar`, `videos:aplicar`, `aliados:aplicar`, `equipo:aplicar`, `destacados:aplicar`, `podcast`, `portadas`
  - 8:30 y 22:40 · `loteria`, `baloto`, `mercados`
  - lunes 6:00 · `precios`
  - `publicidad` queda opcional (semanal, lunes).
- Logs y candado; `MAILTO` si hay correo operativo, si no `logs/cron.log` + revisión.
- `scripts/respaldo.sh`: `tar.gz` diario de `src/content`, `src/data`, `public` y `logs`; semanal volcado de la hoja con `scripts/volcar-hojas.mjs` (todas las pestañas a JSON); rotación 30 días.
- Documentar en `GUIA-PUBLICACION.md` (URLs de producción) y `INFORME-PORTAL.md` (sección «Operación en producción»: rutas, comandos, logs, cómo revertir, cómo republicar `--fila N --forzar`).

**Verificación:** correr `scripts/desplegar.sh` y `scripts/ciclo.sh` en local (con `--simular`/dry-run), revisar logs; `bash -n` de cada script.

---

### Fase 3 · Montaje en el VPS — *yo con acceso SSH+NPM (o usted/desarrollador con la receta)*

1. **Reconocimiento (sólo lectura):** `docker ps` (NPM, AzuraCast), puertos 80/443, `free -m`, `df -h`, `nproc`, versión de Node, certificados actuales. Decidir contenedor estático.
2. **Usuario y carpetas:** usuario `portal` con llave SSH; `/opt/vocescampesinas/portal` (código) y `/opt/vocescampesinas/respaldos`.
3. **Clonar `main`** (deploy key de sólo lectura o `git bundle`); instalar Node ≥22 si falta; `npm ci`; primer `npm run build` en el VPS y **anotar tiempo y pico de memoria** (si el VPS va justo: swap de 1 GB o build local + `rsync` de `dist/`).
4. **Nginx estático:**
   ```
   docker run -d --name portal-vc --restart unless-stopped \
     -p 127.0.0.1:8088:80 \
     -v /opt/vocescampesinas/portal/dist:/usr/share/nginx/html:ro \
     -v /opt/vocescampesinas/portal/nginx-portal.conf:/etc/nginx/conf.d/default.conf:ro \
     nginx:alpine
   ```
   `nginx-portal.conf`: `gzip on`; `charset utf-8`; `/assets` (o `/_astro/`) `Cache-Control: immutable, max-age=31536000`; html `no-cache`; `try_files $uri $uri/ =404` (Astro genera `index.html` por carpeta); `error_page 404 /404.html`; `server_tokens off`.
5. **NPM → Proxy Host** `www.vocescampesinas.co` → `http://127.0.0.1:8088`; Force SSL; HSTS; HTTP/2; certificado Let's Encrypt (se emite **cuando `www` ya resuelva al VPS**; si NPM tiene challenge DNS-01 con el proveedor, se puede emitir antes).
6. **Redirecciones (en NPM, *Redirection Host*)**: `portal.vocescampesinas.co` → `https://www.vocescampesinas.co` (301, conservar ruta; reemplaza el proxy host del WordPress, que se retira/desactiva en el paso D+48 h); apex `vocescampesinas.co` → `https://www.vocescampesinas.co` (301).
7. **Cron** (`crontab -u portal` o `/etc/cron.d/portal-vc`) con la tabla de la fase 2. Probar cada tarea una vez a mano.
8. **Respaldos** con `scripts/respaldo.sh` en el mismo cron.
9. **Verificación previa al DNS:** `curl -s -H "Host: www.vocescampesinas.co" http://127.0.0.1:8088/ | head` desde el VPS; `docker ps`; log del build. Con DNS-01: `curl --resolve www.vocescampesinas.co:443:161.97.154.157 -I https://www.vocescampesinas.co/`.

**Salida:** el portal responde en el VPS para `Host: www.vocescampesinas.co` (todavía no público).

---

### Fase 4 · Corte de DNS y validación pública — *usted (DNS) + yo (validación)*

*D-1:* bajar el **TTL** de los registros A a 300 s; respaldar WordPress (export XML + dump BD) y Google Sites.

*D (ventana de 1–2 h):*
1. `www` A `173.194.210.121` → `161.97.154.157`; apex `@` A `162.215.226.4` → `161.97.154.157`. `portal`, `emisora`, `app` no se tocan; **MX/TXT/SPF no se tocan**.
2. Emitir/verificar certificado de `www` en NPM; añadir HSTS.
3. **NO** activar todavía el 301 de `portal.`: primero validar `www` sola (si el 301 se activa y `www` no está lista, el portal viejo manda la gente a un sitio roto). El orden es: `www` sirviendo → validar → 301 de `portal.` → 48 h → guardar el WordPress.
4. Validaciones (yo):
   ```
   curl -sI https://www.vocescampesinas.co/ | head -3                 # 200, cert válido
   curl -s https://www.vocescampesinas.co/robots.txt                   # Sitemap a www
   curl -s https://www.vocescampesinas.co/sitemap-index.xml | head     # 200
   curl -sI https://portal.vocescampesinas.co/guia/ | grep -i "location"   # 301 → https://www...
   curl -sI https://vocescampesinas.co/ | grep -i "location"           # 301 → https://www...
   ```
   Más: 6 rutas (/, /noticias/, /biblioteca/, /momentos/, /contacto/, /quienes-somos/) responden 200;
   una nota con imagen carga el webp; `AvisoAnalitica` aparece y al aceptar entra `G-EWTLB24TX1`; GA4
   tiempo real; 404 personalizada; vista 1280 y 390 sin desborde; tarjeta OG en WhatsApp.
5. **Search Console** (yo con su visto bueno): propiedad `https://www.vocescampesinas.co/` por archivo
   HTML (`public/googleXXXX.html`) o dominio por TXT DNS; enviar `/sitemap-index.xml`.
6. *D+48 h:* si no hay incidentes, desactivar el WordPress de `portal.` (que ya sólo redirige) y archivar
   Google Sites. **Rollback:** si algo falla en las primeras 48 h, devolver `www` A `173.194.210.121`
   (TTL 300 → vuelve en ~5 min); el 301 de `portal.` se desactiva en NPM.

---

### Fase 5 · Operación, monitoreo y difusión — *yo + usted*

- Tareas de la fase 2-7 rodando; una corrida manual `--aplicar` con una fila aprobada **antes** de
  programar (como ya estaba escrito) y revisar la nota publicada.
- Monitoreo: ping HTTPS cada 15 min (UptimeRobot o cron Hermes local con aviso), disco, logs,
  alerta si el build falla.
- **Actualizar enlaces** que hoy apuntan a `portal.vocescampesinas.co`: perfil de AzuraCast, 22
  directorios (listar cuáles usan esa URL), `app.vocescampesinas.co`, Radio Browser, Facebook,
  Instagram, YouTube, firmas de correo y WhatsApp. Publicar anuncio del portal nuevo (nota en
  Especiales).
- Entrega a «los demás»: `INFORME-PORTAL.md` + `GUIA-PUBLICACION.md` + este plan + credenciales
  operativas (llave SSH del usuario `portal`, no root).

---

### Fase 6 · Seguimiento (semana 1–4)

Search Console (cobertura, 404, impresiones), GA4 (visitas, eventos `escuchar`/`ver_video`), velocidad,
indexación, ajustes de títulos/meta.

---

## 3. Quién hace qué

| Acción | Usted | Yo (Hermes) | Desarrollador / tercero | Automático |
|---|---|---|---|---|
| Aprobar/revisar contenido, aviso legal | ✔ (abogado) | apoya | | |
| Cierre técnico de contenido (404, imágenes externas, fuentes) | | ✔ | | |
| Merge a `main`, push, tag, clon limpio | | ✔ | | |
| Scripts de deploy, ciclo, respaldo, docs | | ✔ | | |
| Crear usuario/llave SSH en el VPS | ✔ (o yo con su acceso root) | ✔ si me da acceso | | |
| Instalar contenedor Nginx, cron, respaldos | (con guía) | ✔ | | |
| NPM: proxy host + cert + redirecciones | ✔ (o yo con clave) | ✔ | | |
| **Cambiar registros DNS** | ✔ | | | |
| Validación en producción, Search Console | | ✔ | | |
| Rondas diarias de publicación y datos | | | | ✔ (cron) |
| Difusión y enlaces en directorios | ✔ | ✔ (textos) | | |

---

## 4. Calendario propuesto

| Día | Quién | Qué |
|---|---|---|
| D-3 (27–28 dic) | usted | responde la lista §1 (accesos, fecha, abogado) |
| D-3 | yo | Fases 1–2: merge a `main`, scripts, 404, docs, commits |
| D-2 | yo (con accesos) | Fase 3: instalación en VPS y pruebas locales de la fase |
| D-1 | usted + yo | TTL 300; respaldo WP/Sites; última revisión editorial |
| **D** (mañana, 9–11 a. m. CO) | usted (DNS) + yo | Fase 4: DNS → cert → validación → Search Console → 301 `portal.` |
| D+1 | yo | cron activo + revisión logs; anuncio en redes (usted) |
| D+48 h | yo / usted | apagar WordPress, archivar Sites |
| Semana 1 | yo | seguimiento Search Console/GA |

---

## 5. Riesgos y mitigaciones

- **Sin accesos no hay fase 4–6.** El plan se queda en las fases 0–2 hasta que lleguen.
- **Certificado TLS:** Let's Encrypt HTTP-01 necesita que `www` resuelva al VPS; emitir justo después del
  cambio de DNS (≤ 1 min de HTTPS fallando) o usar DNS-01 si NPM lo soporta → validar con `--resolve`.
- **Memoria del VPS:** Astro + sharp en build; medir; si aprieta, swap de 1 GB o build en PC + `rsync` de `dist/`.
- **El 301 antes de que `www` esté listo** deja al portal viejo mandando a un destino roto → orden estricto.
- **Apex:** 162.215.226.4 no responde; confirmar antes de cambiarlo (no perder MX/TXT).
- **Directorios que enlazan `portal.`:** quedarían redirigidos correctamente por el 301, pero conviene actualizarlos.
- **Dependencia del Sheet:** en el VPS, la llave de servicio debe quedar **fuera** del repo y del webroot, con permisos `600` para `portal`; sin ella los `--aplicar` fallan (el build usa los JSON ya escritos y sigue publicando).

## 6. Verificación final (checklist de salida)

- [ ] `https://www.vocescampesinas.co/` 200 con cert válido y HSTS
- [ ] `https://portal.vocescampesinas.co/<ruta>` 301 → `https://www.vocescampesinas.co/<ruta>`
- [ ] `https://vocescampesinas.co/` 301 → `https://www.vocescampesinas.co/`
- [ ] `emisora.` y `app.` siguen respondiendo igual
- [ ] canonical, sitemap, robots, RSS apuntan a `www`
- [ ] GA4 con consentimiento (rechazar = sin script; aceptar = `page_view` y eventos)
- [ ] Página 404 personalizada
- [ ] Cron: 3 días de log `ok`; correos/aviso de fallo
- [ ] Respaldos diario/semanal presentes y con rotación
- [ ] Search Console verificado + sitemap enviado
- [ ] Enlaces en directorios, AzuraCast, app y redes a `www`
- [ ] `INFORME-PORTAL.md` y `GUIA-PUBLICACION.md` con la operación real y el responsable de cada cosa
