#!/bin/sh
# Временные картинки для галереи и новостей: кадры из 3D-сцены через Chrome без окна
set -e
T=$(mktemp -d)
npx esbuild src/scene.js --bundle --format=iife --define:SHOT=true --outfile="$T/scene.js"
cat > "$T/index.html" <<'H'
<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="fonts.css">
<style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style>
<script>fetch("/hold"+location.search)</script>
<div id="stage"><canvas id="flight"></canvas></div><script src="scene.js"></script>
H
mkdir "$T/js" && cp js/sky*.js js/materials*.js js/nature*.js js/room*.js "$T/js/"
# Шрифты кладём рядом: безоконный Chrome не дожидается их из интернета
curl -s -m 15 -A "Mozilla/5.0 (Macintosh) Chrome/130.0" "https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Geologica:wght@700;900&display=swap" > "$T/fonts.css"
grep -o 'https://[^)]*' "$T/fonts.css" | sort -u > "$T/urls"
(cd "$T" && sed 's/^/url = "/;s/$/"/' urls | curl -s -m 30 -Z --remote-name-all -K -)
sed -i '' -E 's#https://[^)]*/##' "$T/fonts.css"
python3 src/serve.py 4141 "$T" >/dev/null 2>&1 & S=$!
trap 'kill $S' EXIT
sleep 1
mkdir -p img
# Кадр без неба или шрифтов снимается заново: сцена пишет SHOT-OK, когда всё загрузилось
shot() {
  case " ${ONLY:-$1} " in *" $1 "*) ;; *) return 0;; esac
  for try in 1 2 3 4; do
    rm -f "$T/$1.png"
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="$T/p-$1-$try" --no-first-run \
      --hide-scrollbars --window-size=${3:-1400,1050} --virtual-time-budget=$((try * 10000)) --enable-logging=stderr --screenshot="$T/$1.png" \
      "http://127.0.0.1:4141/?cam=$2&try=$try" >/dev/null 2>"$T/$1.log" || true
    if [ -s "$T/$1.png" ] && grep -q SHOT-OK "$T/$1.log"; then
      sips -s format jpeg -s formatOptions 78 "$T/$1.png" --out "img/$1.jpg" >/dev/null
      echo "$1: готово, попытка $try"
      return 0
    fi
  done
  echo "$1: НЕ ПОЛУЧИЛОСЬ"; return 1
}
shot class 26.5,2.9,-9.5,20,1.6,-21 & P="$P $!"
shot hall 1,2.3,-3,12,1.9,-9.5 & P="$P $!"
shot entrance 1.6,2.3,13,-.2,2.6,0 & P="$P $!"
wait $P; P=""
shot front 0,12,42,-3,3.5,0 2000,1200 & P="$P $!"
shot football -24,6,-38,-46,0,-52 & P="$P $!"
shot basketball -.5,2.6,-49.6,-11,2.3,-54.6 & P="$P $!"
shot taekwondo 2.4,3.6,-51.5,10.5,0,-59 & P="$P $!"
wait $P; P=""
ls -la img
