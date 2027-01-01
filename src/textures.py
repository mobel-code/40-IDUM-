# Готовит текстуры для сайта: python3 src/textures.py папка_с_исходниками
# Исходники с Poly Haven (CC0): red_brick, corrugated_iron_02, t_brick_floor_002, leafy_grass, размер 1k.
# На выходе js/materials.js и js/materials-small.js: скриптами, чтобы сайт открывался двойным щелчком.
import base64, io, json, sys
from PIL import Image, ImageChops, ImageEnhance, ImageOps, ImageStat

src = sys.argv[1]
get = lambda n, k, m='RGB': Image.open(f'{src}/{n}_{k}.jpg').convert(m)

def toward(im, rgb, sat=1.0, contrast=1.0):
    """Сдвигает средний цвет к нужному, сохраняя рисунок."""
    im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(sat)).enhance(contrast)
    mean = ImageStat.Stat(im).mean
    return Image.merge('RGB', [b.point(lambda v, k=rgb[i] / mean[i]: min(255, int(v * k))) for i, b in enumerate(im.split())])

def shade(im, n):  # затенение швов
    ao = get(n, 'a', 'L').point(lambda v: int(90 + v * 165 / 255))
    return ImageChops.multiply(im, Image.merge('RGB', [ao] * 3))

brick = toward(shade(get('red_brick', 'c'), 'red_brick'), (214, 150, 114), .42, .75)
roof = toward(get('corrugated_iron_02', 'c'), (138, 143, 147), .5, .9)
pave = toward(shade(get('t_brick_floor_002', 'c'), 't_brick_floor_002'), (172, 127, 114), .75, .95)
gray = toward(ImageOps.grayscale(pave).convert('RGB'), (150, 151, 146))
lum = ImageOps.autocontrast(ImageOps.grayscale(shade(get('leafy_grass', 'c'), 'leafy_grass')), cutoff=1)
grass = toward(ImageOps.colorize(lum, (30, 48, 14), (168, 190, 92), mid=(92, 124, 44)), (104, 130, 60))

def pack(im, size, q):
    b = io.BytesIO(); im.resize((size, size), Image.LANCZOS).save(b, 'WEBP', quality=q, method=6)
    return base64.b64encode(b.getvalue()).decode()

sets = {'brick': (brick, 'red_brick'), 'roof': (roof, 'corrugated_iron_02'), 'pave': (pave, 't_brick_floor_002'), 'grass': (grass, 'leafy_grass')}
for file, c, n, r in (('materials', 1024, 1024, 512), ('materials-small', 512, 512, 0)):
    out = {}
    for k, (im, name) in sets.items():
        out[k + 'C'] = pack(im, c, 74)
        if r or k in ('brick', 'pave'): out[k + 'N'] = pack(get(name, 'n'), n, 78)
        if r: out[k + 'R'] = pack(get(name, 'r', 'L').convert('RGB'), r, 70)
    out['grayC'] = pack(gray, 512 if r else 256, 70)
    js = 'window.MATERIALS=' + json.dumps(out) + ';\n'
    open(f'js/{file}.js', 'w').write(js)
    print(file, len(js) // 1024, 'КБ')
if len(sys.argv) > 2:
    o = Image.new('RGB', (2500, 500))
    for i, im in enumerate((brick, roof, pave, gray, grass)): o.paste(im.resize((500, 500)), (i * 500, 0))
    o.save(sys.argv[2])
