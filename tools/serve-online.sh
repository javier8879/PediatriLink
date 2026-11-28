#!/usr/bin/env bash
# Levanta la API de MediCitas y la publica con un tunel HTTPS de Cloudflare.
#
#   tools/serve-online.sh            # puerto 4000
#   tools/serve-online.sh 8080
#
# Requiere cloudflared (se busca en PATH o en ~/.local/bin/cloudflared).
# Deja la API en segundo plano y mantiene el tunel en primer plano.
# Ctrl-C cierra el tunel (la API sigue corriendo).

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${1:-4000}"
LOG_DIR="${TMPDIR:-/tmp}"
SERVER_LOG="$LOG_DIR/medicitas-server.log"
TUNNEL_LOG="$LOG_DIR/medicitas-tunnel.log"

CF="${CLOUDFLARED:-}"
if [ -z "$CF" ]; then
  if command -v cloudflared >/dev/null 2>&1; then
    CF="$(command -v cloudflared)"
  elif [ -x "$HOME/.local/bin/cloudflared" ]; then
    CF="$HOME/.local/bin/cloudflared"
  else
    echo "Falta cloudflared. Instalalo con:" >&2
    echo "  curl -sSL -o ~/.local/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64" >&2
    echo "  chmod +x ~/.local/bin/cloudflared" >&2
    exit 1
  fi
fi

if curl -sf "http://localhost:$PORT/api/meta/health" >/dev/null 2>&1; then
  echo "-> La API ya esta escuchando en :$PORT"
else
  echo "-> Arrancando la API en :$PORT (log: $SERVER_LOG)"
  (cd "$ROOT" && PORT="$PORT" nohup npm start > "$SERVER_LOG" 2>&1 &)
  for _ in $(seq 1 30); do
    if curl -sf "http://localhost:$PORT/api/meta/health" >/dev/null 2>&1; then break; fi
    sleep 1
  done
  if ! curl -sf "http://localhost:$PORT/api/meta/health" >/dev/null 2>&1; then
    echo "La API no arranco. Revisa $SERVER_LOG" >&2
    exit 1
  fi
fi

echo "-> Abriendo el tunel de Cloudflare..."
"$CF" tunnel --url "http://localhost:$PORT" --no-autoupdate > "$TUNNEL_LOG" 2>&1 &
TUNNEL_PID=$!

URL=""
for _ in $(seq 1 40); do
  URL="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG" | head -1 || true)"
  if [ -n "$URL" ]; then break; fi
  if ! kill -0 "$TUNNEL_PID" 2>/dev/null; then break; fi
  sleep 1
done

if [ -z "$URL" ]; then
  echo "No se pudo obtener la URL del tunel. Revisa $TUNNEL_LOG" >&2
  kill "$TUNNEL_PID" 2>/dev/null || true
  exit 1
fi

cat <<EOF

  Servicio online

  API:        $URL/api
  Paciente:   $URL/paciente/
  Doctor:     $URL/doctor/
  Local:      http://$(hostname -I | awk '{print $1}'):$PORT

  Tunel activo (Ctrl-C para cerrarlo).
  Para las APK:  VITE_API_URL="$URL/api" npm run android:apk

EOF

wait "$TUNNEL_PID"
