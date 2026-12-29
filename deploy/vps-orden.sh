#!/usr/bin/env bash
# Despachador de la llave SSH de Hermes en el VPS (solo permite tres órdenes).
#
# Instalación (como root, una vez):
#   chmod +x /opt/vocescampesinas/portal/deploy/vps-orden.sh
#   # en /root/.ssh/authorized_keys agregar la línea con la llave pública de Hermes:
#   # restrict,command="/opt/vocescampesinas/portal/deploy/vps-orden.sh" ssh-ed25519 AAAA… hermes-pc
#
# Uso desde el PC de Hermes:
#   ssh -i D:/hermes/ssh/vps_voces root@161.97.154.157 desplegar
#   ssh -i D:/hermes/ssh/vps_voces root@161.97.154.157 estado
#   ssh -i D:/hermes/ssh/vps_voces root@161.97.154.157 "logs 40"
#
# Órdenes permitidas ($SSH_ORIGINAL_COMMAND):
#   desplegar       corre scripts/desplegar.sh en el repo del portal
#   estado          commit en línea, último despliegue y pendientes en src/ y public/
#   logs [n]        últimas n líneas de logs/despliegue.log (n por omisión: 25)
set -u

REPO="${PORTAL_REPO:-/opt/vocescampesinas/portal}"
ORDEN="${SSH_ORIGINAL_COMMAND:-}"
read -r VERBO ARG _ <<< "$ORDEN"

case "$VERBO" in
  desplegar)
    cd "$REPO" || { echo "no existe $REPO"; exit 1; }
    bash scripts/desplegar.sh
    ;;
  estado)
    cd "$REPO" || { echo "no existe $REPO"; exit 1; }
    echo "== estado del portal $(date '+%F %T') =="
    echo "HEAD local: $(git rev-parse --short HEAD 2>/dev/null) · origin/main: $(git rev-parse --short origin/main 2>/dev/null || echo 'sin fetch')"
    echo "commit desplegado: $(cut -c1-12 logs/ultimo-commit 2>/dev/null || echo 'sin registro')"
    echo "pendientes sin commitear: $(git status --porcelain 2>/dev/null | wc -l | tr -d ' ') en total · $(git status --porcelain -- src public 2>/dev/null | wc -l | tr -d ' ') en src/ y public/"
    echo "— últimas líneas de logs/despliegue.log —"
    tail -n 8 logs/despliegue.log 2>/dev/null || echo "sin logs/despliegue.log"
    ;;
  logs)
    cd "$REPO" || { echo "no existe $REPO"; exit 1; }
    N="${ARG:-25}"
    case "$N" in ''|*[!0-9]*) N=25 ;; esac
    tail -n "$N" logs/despliegue.log 2>/dev/null || echo "sin logs/despliegue.log"
    ;;
  *)
    echo "orden no permitida: '$ORDEN' (usa: desplegar | estado | \"logs N\")" >&2
    exit 1
    ;;
esac
