#!/bin/sh
# Пересобрать деревья, листву и горы: sh src/trees.sh папка_с_рельефом (dem.rgb и dem.json)
set -e
D=$1; T=$(mktemp -d)
(cd "$T" && echo '{"type":"module"}' > package.json && npm i --ignore-scripts --no-audit --no-fund @dgreenheck/ez-tree@1.1.0 three@0.188)
L="$T/node_modules/@dgreenheck/ez-tree/src/lib"
echo 'export const getBarkTexture=()=>null,getLeafTexture=()=>null;' > "$L/textures.js"
NODE_PATH="$T/node_modules" npx esbuild src/trees.mjs --bundle --platform=node --format=esm --alias:ez-tree-src="$L/tree.js" --outfile="$T/trees.mjs"
node "$T/trees.mjs" "$T/trees.glb"
node "$T/trees.mjs" "$T/trees-lite.glb" lite
node src/mountains.mjs "$D/dem.rgb" "$D/dem.json" "$T/hills.rgba"
python3 -c "import sys;from PIL import Image;Image.frombytes('RGBA',(4096,192),open(sys.argv[1]+'/hills.rgba','rb').read()).save(sys.argv[1]+'/hills.png')" "$T"
python3 src/leaves.py "$L/assets" "$T/trees.glb" "$T/hills.png"
# Потом сжать результат: python3 src/pack.py папка_с_пакетами (см. src/pack.py)
