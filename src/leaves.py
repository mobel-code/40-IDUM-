# Атлас листвы и кора: python3 src/leaves.py папка_assets_ez-tree trees.glb mountains.png|- (рядом с trees.glb лежит trees-lite.glb для телефона) [превью.png]
# Ветки с листьями и кора из ez-tree (MIT), цветы рисуем сами. На выходе js/nature.js и js/nature-small.js
import base64, io, json, math, random, sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps, ImageStat
src, glb, hills = sys.argv[1:4]
random.seed(4)
C = 1024
leaf = lambda n: Image.open(f'{src}/leaves/{n}_color.png').convert('RGBA').resize((C, C), Image.LANCZOS)

def tint(im, lo, mid, hi):
    a = im.getchannel('A'); g = ImageOps.grayscale(im.convert('RGB'))
    g = ImageOps.autocontrast(g, cutoff=1, mask=a.point(lambda v: 255 if v > 128 else 0))
    o = ImageOps.colorize(g, lo, hi, mid=mid).convert('RGBA'); o.putalpha(a); return o

def fuller(im, parts):
    """Накладывает ту же ветку несколько раз, чтобы крона была гуще."""
    o = Image.new('RGBA', (C, C))
    for ang, k, dx, dy, f in parts:
        m = ImageOps.mirror(im) if f else im
        m = m.resize((int(C * k),) * 2, Image.LANCZOS).rotate(ang, expand=True, resample=Image.BICUBIC)
        big = Image.new('RGBA', (C * 2, C * 2)); big.paste(m, (C - m.width // 2 + dx, C - m.height // 2 + dy))
        o.alpha_composite(big.crop((C // 2, C // 2, C // 2 + C, C // 2 + C)))
    return o

more = [(24, .72, 130, 60, 1), (-24, .72, -130, 60, 0), (0, .98, 0, 0, 0)]
poplar = fuller(tint(leaf('aspen'), (30, 48, 18), (84, 122, 48), (164, 188, 100)), more)
oak = fuller(ImageEnhance.Color(leaf('oak')).enhance(.82), more)
pine = ImageEnhance.Brightness(ImageEnhance.Color(leaf('pine')).enhance(.75)).enhance(.95)
ash = fuller(tint(leaf('ash'), (20, 40, 16), (64, 104, 44), (150, 182, 100)), more)
thuja = fuller(tint(leaf('pine'), (34, 52, 14), (92, 124, 42), (176, 196, 98)), more)

def bloom():
    o = Image.new('RGBA', (C, C)); d = ImageDraw.Draw(o)
    spots = []
    def twig(x, y, a, n, w):
        for i in range(n):
            X, Y = x + math.cos(a) * 62, y - math.sin(a) * 62
            d.line((x, y, X, Y), fill=(92, 68, 56, 255), width=w); x, y = X, Y
            a += random.uniform(-.22, .22); spots.append((x, y))
            if w > 6 and i > 1:
                for s in (-1, 1): twig(x, y, a + s * random.uniform(.5, .9), random.randint(2, 4), 5)
    twig(C / 2, C - 6, math.pi / 2, 14, 13)
    for x, y in spots:
        for _ in range(4):
            X, Y, r = x + random.gauss(0, 32), y + random.gauss(0, 32), random.uniform(24, 36)
            if not (40 < X < C - 40 and 40 < Y < C - 40): continue
            f = Image.new('RGBA', (160, 160)); e = ImageDraw.Draw(f); t = random.random() * 6; sh = random.uniform(.84, 1)
            for p in range(5):
                q = t + p * 1.2566; px, py = 80 + math.cos(q) * r * .72, 80 + math.sin(q) * r * .72
                c = (int(252 * sh), int((212 + p * 4) * sh), int((222 + p * 3) * sh), 255)
                e.ellipse((px - r * .6, py - r * .6, px + r * .6, py + r * .6), fill=c, outline=(int(232 * sh), int(170 * sh), int(188 * sh), 255), width=2)
            e.ellipse((80 - r * .24, 80 - r * .24, 80 + r * .24, 80 + r * .24), fill=(206, 104, 128, 255))
            squash = random.uniform(.6, 1); f = f.resize((160, int(160 * squash))).rotate(random.random() * 360, expand=True, resample=Image.BICUBIC)
            px, py = int(X - f.width / 2), int(Y - f.height / 2)
            if px >= 0 and py >= 0: o.alpha_composite(f, (min(px, C - f.width), min(py, C - f.height)))
    return o

def solid(im):
    """Под прозрачными местами продолжает цвет листьев, чтобы вокруг них не было каймы."""
    a = im.getchannel('A'); base = Image.new('RGB', im.size, tuple(int(v) for v in ImageStat.Stat(im.convert('RGB'), a.point(lambda v: 255 if v > 128 else 0)).mean))
    o = base.copy(); o.paste(im.convert('RGB'), mask=a.point(lambda v: min(255, v * 2))); o = o.convert('RGBA'); o.putalpha(a); return o

atlas = Image.new('RGBA', (C * 3, C * 2))
for i, im in enumerate((poplar, oak, bloom(), pine, ash, thuja)): atlas.paste(solid(im), (i % 3 * C, i // 3 * C))
bark = Image.open(f'{src}/bark/oak_color_1k.jpg').convert('RGB')
bark = ImageEnhance.Color(ImageEnhance.Brightness(bark).enhance(1.05)).enhance(.7)

def pack(im, size, q):
    b = io.BytesIO(); im.resize(size, Image.LANCZOS).save(b, 'WEBP', quality=q, method=6, alpha_quality=80, exact=True)
    return base64.b64encode(b.getvalue()).decode()
for name, k, q in (('nature', 1, 78), ('nature-small', 2, 72)):
    out = {'trees': base64.b64encode(open(glb if k == 1 else glb.replace('.glb', '-lite.glb'), 'rb').read()).decode(), 'leaves': pack(atlas, (1536 // k, 1024 // k), q), 'bark': pack(bark, (512 // k, 512 // k), 70)}
    if hills != '-':
        h = Image.open(hills).convert('RGBA'); out['hills'] = pack(h, (h.width // k, h.height // k), 80)
    js = 'window.NATURE=' + json.dumps(out) + ';\n'; open(f'js/{name}.js', 'w').write(js); print(name, len(js) // 1024, 'КБ')
if len(sys.argv) > 4:
    p = Image.new('RGBA', atlas.size, (120, 140, 170, 255)); p.alpha_composite(atlas); p.convert('RGB').resize((1200, 800)).save(sys.argv[4])
