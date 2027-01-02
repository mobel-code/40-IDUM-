#!/bin/sh
# Пересобрать мебель класса: sh src/room.sh папка (состав папки описан в src/room.py)
set -e
T=$(mktemp -d); cp src/room.mjs "$T/"
(cd "$T" && echo '{"type":"module"}' > package.json && npm i --ignore-scripts --no-audit --no-fund @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer)
node "$T/room.mjs" "$1/src" "$1/room.glb"
node "$T/room.mjs" "$1/src" "$1/room-lite.glb" lite
python3 src/room.py "$1"
# Потом сжать результат: python3 src/pack.py папка_с_пакетами (см. src/pack.py)
