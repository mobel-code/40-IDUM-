#!/bin/sh
# Временные картинки для галереи и новостей: кадры из 3D-сцены через Chrome без окна
set -e
T=$(mktemp -d)
npx esbuild src/scene.js --bundle --format=iife --define:SHOT=true --outfile="$T/scene.js"
cat > "$T/index.html" <<'H'
<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Geologica:wght@700;900&display=swap">
<style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style>
<div id="stage"><canvas id="flight"></canvas></div><script src="scene.js"></script>
H
python3 -m http.server 4141 --bind 127.0.0.1 --directory "$T" >/dev/null 2>&1 & S=$!
trap 'kill $S' EXIT
sleep 1
mkdir -p img
shot() {
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="$T/p-$1" --no-first-run \
    --hide-scrollbars --window-size=${3:-1400,1050} --virtual-time-budget=6000 --screenshot="$T/$1.png" \
    "http://127.0.0.1:4141/?cam=$2" >/dev/null 2>&1
  sips -s format jpeg -s formatOptions 78 "$T/$1.png" --out "img/$1.jpg" >/dev/null
}
shot class 4.6,2.9,-15,-3,1.7,-26 & P="$P $!"
shot hall 1.6,2.2,-.9,-.6,1.7,-14 & P="$P $!"
shot entrance 9,3.2,19,-1,4.6,0 & P="$P $!"
wait $P; P=""
shot front 0,8,31,0,5,0 2000,1200 & P="$P $!"
shot football 14,5.5,-42,-9,0,-57 & P="$P $!"
shot basketball 17,3.4,-43.5,24.4,1.9,-60 & P="$P $!"
shot taekwondo 14,4,-31.5,23,0,-38.5 & P="$P $!"
wait $P; P=""
ls -la img
