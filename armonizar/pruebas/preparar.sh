#!/usr/bin/env bash
# Deja en una carpeta temporal una copia de Armonizar con el enganche puesto, y dice cuál es.
#   preparar.sh                   con el enganche tal como se publicó: es lo que sigue abierto en algún aparato
#   preparar.sh cuenta-recogida   la versión publicada el 31-XII-2026 (nombre en un círculo y novedad en la entrada), con los textos nuevos
# Solo lee el repositorio de Armonizar, que es público: no escribe nunca en él.
set -euo pipefail
AQUI="$(cd "$(dirname "$0")/.." && pwd)"
PARTIDA="$AQUI/version-de-partida.txt"; PARCHE="$AQUI/enganche.patch"
if [ "${1:-enganche}" != enganche ]; then PARTIDA="$AQUI/$1.partida.txt"; PARCHE="$AQUI/$1.patch"; fi
COPIA="$(mktemp -d)/armonizar"
git clone -q https://github.com/djvgon/armonizar "$COPIA" >&2
git -C "$COPIA" checkout -q "$(cat "$PARTIDA")"
git -C "$COPIA" apply "$PARCHE"
rm -f "$COPIA/envio.json"
echo "$COPIA"
