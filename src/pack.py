# Последний шаг после пересборки деревьев, мебели и текстур: уменьшает картинки до 1024 и сжимает модели.
# python3 src/pack.py папка_где_установлены_пакеты (@gltf-transform/core, extensions, functions, meshoptimizer)
# Небо и горы не трогаем: это панорамы на весь экран, в 1024 точки они станут мыльными.
import base64, io, json, os, shutil, subprocess, sys
from PIL import Image
P = sys.argv[1]; shutil.copy('src/pack.mjs', P)
Q = {'grassN': 62, 'grassC': 70, 'paveN': 66, 'paveC': 72, 'brickN': 70, 'leaves': 74, 'people': 80, 'floorC': 74, 'world': 80}
def image(k, v):
    raw = base64.b64decode(v); im = Image.open(io.BytesIO(raw)); w, h = im.size
    if max(w, h) > 1024: im = im.resize((1024, round(h * 1024 / w)), Image.LANCZOS)
    elif k not in Q: return v
    b = io.BytesIO(); im.save(b, 'WEBP', quality=Q.get(k, 78), method=6, alpha_quality=80, exact=True)
    return base64.b64encode(b.getvalue()).decode() if len(b.getvalue()) < len(raw) else v
def model(v):
    raw = base64.b64decode(v)
    if b'EXT_meshopt' in raw[:20000]: return v
    open(f'{P}/in.glb', 'wb').write(raw); subprocess.run(['node', 'pack.mjs', 'in.glb', 'out.glb'], cwd=P, check=True)
    return base64.b64encode(open(f'{P}/out.glb', 'rb').read()).decode()
for f in ('materials', 'nature', 'room', 'nature-small', 'room-small'):
    p = f'js/{f}.js'; s = open(p).read(); a, b = s.index('{'), s.rindex('}') + 1; d = json.loads(s[a:b])
    for box in (d, d.get('img', {})):
        for k, v in box.items():
            if not isinstance(v, str) or k == 'hills': continue
            box[k] = model(v) if k in ('trees', 'glb') else image(k, v) if f[-5:] != 'small' else v
    out = s[:a] + json.dumps(d, separators=(',', ':')) + s[b:]
    open(p, 'w').write(out); print(f, len(s) // 1024, '->', len(out) // 1024, 'КБ')
