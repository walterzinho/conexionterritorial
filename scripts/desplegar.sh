#!/usr/bin/env bash
# Despliegue del portal en el VPS (o en local para probar).
#
#   1. commitea el contenido que generaron los crons en el servidor (src/, public/);
#   2. trae origin/main y rebasa encima (historial lineal); si hay conflicto, aborta;
#   3. `npm ci` sólo si cambió package-lock.json;
#   4. `npm run build` y comprueba que salió dist/index.html.
#
# El portal se sirve directamente desde dist/ (contenedor nginx), así que al terminar
# el build las páginas nuevas ya están en línea.
#
# Uso: bash scripts/desplegar.sh
# Variables opcionales: PORTAL_REPO (raíz del repo), PORTAL_LOG_DIR, PORTAL_RAMA (main),
#                       PORTAL_SIN_CANDADO=1 (cuando lo llama ciclo.sh, que ya tiene candado).
set -Eeuo pipefail

RAIZ="${PORTAL_REPO:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
cd "$RAIZ"
LOG_DIR="${PORTAL_LOG_DIR:-$RAIZ/logs}"
mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/despliegue.log"
RAMA="${PORTAL_RAMA:-main}"

log() { printf '%s  %s\n' "$(date '+%F %T')" "$*" | tee -a "$LOG"; }

if [ "${PORTAL_SIN_CANDADO:-0}" != "1" ]; then
  exec 9> "$LOG_DIR/portal.lock"
  if ! flock -n 9; then
    log "hay otro proceso del portal corriendo (portal.lock); salgo sin hacer nada"
    exit 0
  fi
fi

log "== despliegue en $RAIZ (rama $RAMA) =="

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  log "ERROR: $RAIZ no es un repositorio git"
  exit 1
fi

# 1) Contenido generado en el servidor → commit local (para que no estorbe al rebase)
git add -A -- src public
if ! git diff --cached --quiet; then
  git -c user.name="Portal Bot" -c user.email="portal@vocescampesinas.co" \
    commit -q -m "contenido: actualización automática $(date '+%F %H:%M')" -- src public
  log "contenido local commiteado: $(git rev-parse --short HEAD)"
fi

# 1-bis) Restos sin commitear fuera de src/ y public/ (p. ej. un `chmod +x` hecho a mano):
#        se descartan; si no, el rebase se niega («You have unstaged changes») y el despliegue falla.
if ! git diff --quiet || ! git diff --cached --quiet; then
  log "aviso: descarto cambios sin commitear fuera de src/ y public/: $(git status --porcelain | tr '\n' ' ' | cut -c1-160)"
  git checkout -q -- . 2>/dev/null || true
  git reset -q 2>/dev/null || true
fi

# 2) Traer origin y rebasar
if ! git fetch --quiet origin "$RAMA"; then
  log "ERROR: git fetch origin/$RAMA falló (¿red, credenciales o rama?)"
  exit 1
fi
if ! git rebase -q "origin/$RAMA" >> "$LOG" 2>&1; then
  log "ERROR: conflicto al rebasar contra origin/$RAMA; se aborta el rebase (revisar a mano)"
  git rebase --abort >/dev/null 2>&1 || true
  exit 1
fi

# 3) Dependencias: npm ci sólo si package-lock.json cambió respecto al último install
LOCK_ACTUAL="$(sha1sum package-lock.json | cut -d' ' -f1)"
if [ ! -d node_modules ] || [ "$(cat node_modules/.portal-lock 2>/dev/null || true)" != "$LOCK_ACTUAL" ]; then
  log "npm ci (no hay node_modules o cambió package-lock.json)"
  if ! npm ci --no-audit --no-fund --loglevel=error >> "$LOG" 2>&1; then
    log "ERROR: npm ci falló (ver $LOG)"
    exit 1
  fi
  printf '%s' "$LOCK_ACTUAL" > node_modules/.portal-lock
fi

# 4) Build
log "npm run build ..."
if ! npm run build --silent > "$LOG_DIR/build.log" 2>&1; then
  log "ERROR: el build falló; últimas líneas de $LOG_DIR/build.log:"
  tail -n 8 "$LOG_DIR/build.log" | tee -a "$LOG"
  exit 1
fi
if [ ! -f dist/index.html ]; then
  log "ERROR: el build terminó pero no hay dist/index.html"
  exit 1
fi

PAGINAS=$(find dist -name 'index.html' | wc -l | tr -d ' ')
git rev-parse HEAD > "$LOG_DIR/ultimo-commit"
log "build OK: $PAGINAS páginas · commit $(git rev-parse --short HEAD) · $(date '+%F %T')"
log "== fin del despliegue =="
