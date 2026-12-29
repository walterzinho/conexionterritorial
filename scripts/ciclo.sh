#!/usr/bin/env bash
# Tareas programadas del portal (cron del VPS).
#
#   bash scripts/ciclo.sh editorial     publica lo aprobado en la hoja, momentos, videos,
#                                       personajes, aliados, equipo, destacados y podcast
#   bash scripts/ciclo.sh indicadores   loterías, baloto y mercados (mañana y noche)
#   bash scripts/ciclo.sh precios       precios (lunes)
#   bash scripts/ciclo.sh podcast       sincroniza el podcast y las portadas
#   bash scripts/ciclo.sh completo      las cuatro anteriores en orden
#
# Al final, si algo cambió en src/ o public/, llama a scripts/desplegar.sh (rebuild in-place).
# Con --simular corre los scripts en modo simulación (sin --aplicar) y no construye.
set -Eeuo pipefail

TAREA="${1:-editorial}"
SIMULAR=0
[ "${2:-}" = "--simular" ] && SIMULAR=1

RAIZ="${PORTAL_REPO:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
cd "$RAIZ"
LOG_DIR="${PORTAL_LOG_DIR:-$RAIZ/logs}"
mkdir -p "$LOG_DIR"
LOG="$LOG_DIR/ciclo.log"
GLOBAL="\$LOG_DIR/tareas.log"

log() { printf '%s  [%s] %s\n' "$(date '+%F %T')" "$TAREA" "$*" | tee -a "$LOG"; }

exec 9> "$LOG_DIR/portal.lock"
if ! flock -n 9; then
  log "ya hay otro proceso del portal corriendo (portal.lock); salgo"
  exit 0
fi

correr() { # nombre npm-script
  local nombre="$1" script="$2"
  "$@" >/dev/null 2>&1 || true
  if [ "$SIMULAR" = "1" ]; then
    script="${script%:aplicar}"
  fi
  if npm run --silent "$script" >> "$LOG_DIR/tareas.log" 2>&1; then
    log "ok    $nombre ($script)"
  else
    log "FALLO $nombre ($script) — ver logs/tareas.log"
  fi
}

tarea_editorial() {
  correr publicar   publicar:aplicar
  correr momentos   momentos:aplicar
  correr personajes personajes:aplicar
  correr videos     videos:aplicar
  correr aliados    aliados:aplicar
  correr equipo     equipo:aplicar
  correr destacados destacados:aplicar
  correr podcast    podcast
  correr portadas   portadas
}
tarea_indicadores() {
  correr loteria loteria
  correr baloto  baloto
  correr mercados mercados
}
tarea_precios() { correr precios precios; }
tarea_podcast() {
  correr podcast  podcast
  correr portadas portadas
}

case "$TAREA" in
  editorial)   tarea_editorial ;;
  indicadores) tarea_indicadores ;;
  precios)     tarea_precios ;;
  podcast)     tarea_podcast ;;
  completo)    tarea_editorial; tarea_indicadores; tarea_precios ;;
  *) echo "Uso: bash scripts/ciclo.sh editorial|indicadores|precios|podcast|completo [--simular]"; exit 2 ;;
esac

if [ "$SIMULAR" = "1" ]; then
  log "simulación: no se construye"
  exit 0
fi

if [ -n "$(git status --porcelain -- src public 2>/dev/null || true)" ]; then
  log "hubo cambios en src/ o public/: reconstruyo"
  PORTAL_SIN_CANDADO=1 bash "$RAIZ/scripts/desplegar.sh" >> "$LOG" 2>&1 || { log "ERROR: desplegar.sh falló"; exit 1; }
  log "despliegue listo"
else
  log "sin cambios: no se reconstruye"
fi
