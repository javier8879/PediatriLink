#!/usr/bin/env bash
# Compila los APK de release de las dos apps MediCitas.
#
#   tools/build-apk.sh            -> compila paciente y doctor
#   tools/build-apk.sh paciente   -> solo una de ellas
#
# Requisitos: Node 22 en el PATH (Capacitor 8), Android SDK en ANDROID_HOME
# y Java 17+.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
OUT="$ROOT/dist-android"
TARGETS=("web-paciente" "web-doctor")

# URL de la API que se incrusta en la app. En Android la app se sirve en
# http://localhost, asi que "/api" no serviria: hay que indicar el puerto.
#   - con adb reverse:  http://localhost:4000/api
#   - con IP de red:     http://192.168.1.20:4000/api
#   - en produccion:     https://api.medicitas.es/api
export VITE_API_URL="${VITE_API_URL:-http://localhost:4000/api}"

if [ $# -gt 0 ]; then
  case "$1" in
    paciente) TARGETS=("web-paciente") ;;
    doctor)   TARGETS=("web-doctor") ;;
    *) echo "Uso: tools/build-apk.sh [paciente|doctor]"; exit 1 ;;
  esac
fi

mkdir -p "$OUT"

for app in "${TARGETS[@]}"; do
  name="${app#web-}"
  echo ""
  echo "=== $app ==="

  echo "-> compilando la web (API: $VITE_API_URL)"
  (cd "$ROOT" && npm run build --workspace "@medicitas/$app")

  echo "-> sincronizando con Capacitor"
  (cd "$ROOT/$app" && npx cap sync android)

  echo "-> construyendo el APK"
  (cd "$ROOT/$app/android" && ./gradlew --no-daemon assembleRelease)

  apk="$ROOT/$app/android/app/build/outputs/apk/release/app-release.apk"
  if [ -f "$apk" ]; then
    cp "$apk" "$OUT/medicitas-$name.apk"
    echo "-> APK: dist-android/medicitas-$name.apk ($(du -h "$apk" | cut -f1))"
  else
    echo "!! no se encontro el APK en $apk" >&2
    exit 1
  fi
done

echo ""
echo "Listo:"
ls -lh "$OUT"
