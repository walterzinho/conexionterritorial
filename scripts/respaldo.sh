#!/usr/bin/env bash
# Respaldo diario del portal: contenido (src/ y public/) + volcado de la hoja de cálculo.
# Rotación: se conservan 30 días. El respaldo NO incluye node_modules ni dist.
#
# Uso: bash scripts/respaldo.sh
# Variables: PORTAL_RESPALDOS (por omisión <repo>/respaldos), PORTAL_REPO, PORTAL_LOG_DIR.
set -Eeuo pipefail

RAIZ="${PORTAL_REPO:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
cd "$RAIZ"
LOG_DIR="${PORTAL_LOG_DIR:-$RAIZ/logs}"
mkdir -p "$LOG_DIR"
DEST="${PORTAL_RESPALDOS:-$RAIZ/respaldos}"
mkdir -p "$DEST"
LOG="$LOG_DIR/respaldo.log"
FECHA="$(date '+%F_%H%M')"

log() { printf '%s  %s\n' "$(date '+%F %T')" "$*" | tee -a "$LOG"; }

log "== respaldo $FECHA =="

# 1) Contenido + datos (sin node_modules ni dist)
if tar -czf "$DEST/contenido-$FECHA.tar.gz" src public 2>>"$LOG"; then
  log "contenido-$FECHA.tar.gz  $(du -h "$DEST/contenido-$FECHA.tar.gz" | cut -f1)"
else
  log "ERROR: falló el tar del contenido"
  exit 1
fi

# 2) Hoja de cálculo (todas las pestañas) — si falla la red/llave, se avisa y sigue
if node scripts/volcar-hojas.mjs "$DEST/hojas-$FECHA.json" >> "$LOG" 2>&1; then
  log "hojas-$FECHA.json  $(du -h "$DEST/hojas-$FECHA.json" | cut -f1)"
else
  log "AVISO: no se pudo volcar la hoja (ver $LOG); el respaldo de contenido sí quedó"
fi

# 3) Rotación: 30 días
BORRADOS=$(find "$DEST" -maxdepth 1 \( -name 'contenido-*.tar.gz' -o -name 'hojas-*.json' \) -mtime +30 -print -delete | wc -l | tr -d ' ')
log "rotación: $BORRADOS archivo(s) con más de 30 días eliminados"
log "== fin del respaldo =="
