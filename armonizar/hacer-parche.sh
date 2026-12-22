#!/usr/bin/env bash
# Rehace enganche.patch desde una carpeta de Armonizar con los cambios confirmados.
#   armonizar/hacer-parche.sh ../armonizar
# `envio.json` se deja fuera para no copiar aquí la dirección del formulario: se borra aparte.
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
git -C "$1" diff "$(cat "$AQUI/version-de-partida.txt")" -- . ':!envio.json' > "$AQUI/enganche.patch"
