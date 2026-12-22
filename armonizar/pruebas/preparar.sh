#!/usr/bin/env bash
# Deja en una carpeta temporal una copia de Armonizar con el enganche puesto, y dice cuál es.
# Solo lee el repositorio de Armonizar, que es público: no escribe nunca en él.
set -euo pipefail
AQUI="$(cd "$(dirname "$0")/.." && pwd)"
COPIA="$(mktemp -d)/armonizar"
git clone -q https://github.com/djvgon/armonizar "$COPIA" >&2
git -C "$COPIA" checkout -q "$(cat "$AQUI/version-de-partida.txt")"
git -C "$COPIA" apply "$AQUI/enganche.patch"
rm "$COPIA/envio.json"
echo "$COPIA"
