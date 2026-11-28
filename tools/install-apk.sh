#!/usr/bin/env bash
# Instala los APK en el telefono conectado por adb y prepara el puente
# para que las apps alcancen la API que corre en este equipo.
#
#   tools/install-apk.sh            -> instala los dos APK
#   tools/install-apk.sh paciente   -> solo uno
#
# Usa "adb reverse" para que el movil llegue a la API local en
# http://localhost:4000/api (por USB).

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/dist-android"
API_PORT="${API_PORT:-4000}"

if ! command -v adb >/dev/null 2>&1; then
  echo "adb no esta instalado" >&2
  exit 1
fi

if [ -z "$(adb devices | sed -n '2p')" ]; then
  echo "No hay ningun dispositivo conectado por adb" >&2
  exit 1
fi

adb devices

if [ $# -gt 0 ]; then
  case "$1" in
    paciente) APKS=("$OUT/medicitas-paciente.apk") ;;
    doctor)   APKS=("$OUT/medicitas-doctor.apk") ;;
    *) echo "Uso: tools/install-apk.sh [paciente|doctor]"; exit 1 ;;
  esac
else
  APKS=("$OUT/medicitas-paciente.apk" "$OUT/medicitas-doctor.apk")
fi

for apk in "${APKS[@]}"; do
  [ -f "$apk" ] || { echo "No existe $apk (compila primero: npm run android:apk)" >&2; exit 1; }
  echo "-> instalando $(basename "$apk")"
  adb install -r "$apk"
done

# puente USB: el movil alcanza la API de este equipo en localhost:$API_PORT
echo "-> adb reverse tcp:$API_PORT tcp:$API_PORT"
adb reverse tcp:"$API_PORT" tcp:"$API_PORT"

echo ""
echo "Instalado. La app usa la URL incrustada en el build (VITE_API_URL)."
echo "El adb reverse anterior solo es necesario si compilaste con http://localhost:$API_PORT/api."
echo "Puedes cambiarla en la app: Mi perfil > Servidor."
