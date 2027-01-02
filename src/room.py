# Мебель, портреты и карта для класса → js/room.js и js/room-small.js
# python3 src/room.py папка, где лежат: src/ (модели и tex/ с Poly Haven), pic/ (портреты, land.json), room.glb, room-lite.glb
import base64, io, json, sys
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps

D = sys.argv[1]
def im(p): return Image.open(f'{D}/{p}').convert('RGB')
def pack(i, size, q):
    b = io.BytesIO(); i.resize(size, Image.LANCZOS).save(b, 'WEBP', quality=q, method=6); return base64.b64encode(b.getvalue()).decode()
def model(n, k): return im(f'src/{n}/textures/{n}_{k}_1k.jpg')

# Дерево со столешницы парты: им же покрываем сиденья стульев и крышку учительского стола
desk = model('SchoolDesk_01', 'diff')
wood = desk.crop((12, 412, 392, 690))
def wooden(img, mask, gain=1.0):
    t = Image.new('RGB', img.size); w = ImageEnhance.Brightness(wood).enhance(gain).resize((512, 380), Image.LANCZOS)
    for y in range(0, 1024, 380):
        for x in range(0, 1024, 512): t.paste(ImageOps.mirror(w) if x else w, (x, y))
    return Image.composite(t, img, mask)
chair = model('SchoolChair_01', 'diff'); r, g, b = chair.split()
blue = ImageChops.subtract(b, r).point(lambda v: 255 if v > 22 else 0)
chair = wooden(chair, blue, 1.12)
office = model('metal_office_desk', 'diff')
top = Image.new('L', office.size, 0); ImageDraw.Draw(top).rectangle((0, 512, 238, 1023), fill=255)
office = wooden(office, top)

# Карта мира: Natural Earth, общественное достояние. Материки цветом, без границ; отмечен Узбекистан
W, H = 2048, 1024
m = Image.new('RGB', (W * 2, H * 2), '#a9d3e6'); d = ImageDraw.Draw(m)
xy = lambda p: ((p[0] + 180) / 360 * W * 2, (90 - p[1]) / 180 * H * 2)
for i in range(-180, 181, 15): d.line([xy((i, 90)), xy((i, -90))], fill='#93c2d8', width=3)
for i in range(-90, 91, 15): d.line([xy((-180, i)), xy((180, i))], fill='#93c2d8', width=3)
tone = {'Asia': '#e9c46a', 'Europe': '#b9a3d0', 'Africa': '#e79a5f', 'North America': '#8fbf7f', 'South America': '#d97f7a', 'Oceania': '#79b8a4', 'Antarctica': '#f4f7f8'}
F = json.load(open(f'{D}/pic/land.json'))['features']
for f in sorted(F, key=lambda f: f['properties']['NAME'] == 'Uzbekistan'):
    p, gm = f['properties'], f['geometry']
    c = '#d8433b' if p['NAME'] == 'Uzbekistan' else tone.get(p['CONTINENT'], '#c9c9a0')
    for poly in gm['coordinates'] if gm['type'] == 'MultiPolygon' else [gm['coordinates']]:
        part = tone['South America'] if p['CONTINENT'] == 'Europe' and -60 < poly[0][0][0] < -45 else c  # Французская Гвиана
        ring = [xy(q) for q in poly[0]]; d.polygon(ring, fill=part); d.line(ring, fill=part, width=3)
        for hole in poly[1:]:
            if p['CONTINENT'] == 'Asia': d.polygon([xy(q) for q in hole], fill='#a9d3e6')
world = m.resize((W, H), Image.LANCZOS)

# Портреты в один ряд: аль-Хорезми, Беруни, Ибн Сина, Ньютон, Менделеев, Кюри
crops = {'khwarizmi': (162, 96, 396, 408), 'biruni': (150, 128, 420, 488), 'avicenna': (125, 200, 385, 547), 'newton': (60, 0, 460, 533), 'mendeleev': (90, 110, 440, 577), 'curie': (40, 20, 460, 580)}
people = Image.new('RGB', (6 * 240, 320))
for i, (n, c) in enumerate(crops.items()): people.paste(im(f'pic/{n}.jpg').crop(c).resize((240, 320), Image.LANCZOS), (i * 240, 0))

# Плитка коридора: кремовая и терракотовая через одну, мраморный рисунок с фото, швы. Квадрат 4 на 4 плитки
N, CELL, GAP = 1024, 256, 5
stone = ImageOps.autocontrast(im('src/tex/floor_tiles_06_c.jpg').convert('L').crop((262, 182, 508, 428)), 2).resize((CELL, CELL), Image.LANCZOS)
tile = Image.new('RGB', (N, N), '#a99c8c'); height = Image.new('L', (N, N), 60); rough = Image.new('L', (N, N), 215)
for i in range(4):
    for j in range(4):
        v = stone.rotate(90 * ((i * 3 + j) % 4)); v = ImageOps.mirror(v) if (i + j * 2) % 3 else v
        dark, lite = (('#c08d76', '#dbb19b') if (i + j) % 2 else ('#dccdb9', '#f4eadb'))
        at = (i * CELL + GAP, j * CELL + GAP); box = (GAP, GAP, CELL, CELL)
        t = ImageEnhance.Brightness(ImageOps.colorize(v, dark, lite)).enhance(.97 + ((i * 5 + j * 7) % 4) * .02)
        tile.paste(t.crop(box), at); height.paste(215, (at[0], at[1], (i + 1) * CELL, (j + 1) * CELL)); rough.paste(v.point(lambda x: 92 - x // 8).crop(box), at)
def normals(h, k):
    w = Image.new('L', (N * 2, N * 2)); [w.paste(h, (x, y)) for x in (-N // 2, N // 2, N + N // 2) for y in (-N // 2, N // 2, N + N // 2)]
    w = w.filter(ImageFilter.GaussianBlur(1.6))
    f = lambda m: w.filter(ImageFilter.Kernel((3, 3), m, scale=k, offset=128)).crop((N // 2, N // 2, N // 2 + N, N // 2 + N))
    return ImageChops.offset(Image.merge('RGB', (f((1, 0, -1, 2, 0, -2, 1, 0, -1)), f((-1, -2, -1, 0, 0, 0, 1, 2, 1)), Image.new('L', (N, N), 250))), N // 2, N // 2)
fire = im('src/korean_fire_extinguisher_01/textures/korean_fire_extinguisher_01_body_diff_1k.jpg')

for name, k, q, glb in (('room', 1, 82, 'room'), ('room-small', 2, 68, 'room-lite')):
    s = 1024 // k; h = 512 // k
    img = {
        'chairC': pack(chair, (h, h), q), 'chairM': pack(model('SchoolChair_01', 'arm'), (256, 256), q),
        'deskC': pack(desk, (s, s), q), 'deskM': pack(model('SchoolDesk_01', 'arm'), (256, 256), q),
        'officeC': pack(office, (h, h), q), 'officeM': pack(model('metal_office_desk', 'arm'), (256, 256), q),
        'clockC': pack(model('wall_clock', 'diff'), (h, h), q), 'plantC': pack(model('potted_plant_04', 'diff'), (h, h), q),
        'stuffC': pack(model('stationery_supplies', 'diff'), (h, h), q), 'shelfC': pack(model('wooden_display_shelves_01', 'diff'), (h, h), q),
        'floorC': pack(im('src/tex/laminate_floor_02_c.jpg'), (s, s), q), 'floorR': pack(im('src/tex/laminate_floor_02_r.jpg'), (h, h), q), 'floorN': pack(im('src/tex/laminate_floor_02_n.jpg'), (h, h), q),
        'tileC': pack(tile, (s, s), q), 'tileN': pack(normals(height, 2), (s, s), q), 'tileR': pack(rough.convert('RGB'), (h, h), q),
        'fireC': pack(fire, (256, 256), q),
        'lampC': pack(model('hanging_industrial_lamp', 'diff'), (256, 256), q), 'lampM': pack(model('hanging_industrial_lamp', 'arm'), (256, 256), q), 'medC': pack(model('dirty_football', 'diff'), (256, 256), q),
        'plasterN': pack(im('src/tex/white_plaster_02_n.jpg'), (h, h), q),
        'world': pack(world, (W // k, H // k), q), 'people': pack(people, (1440 // k, 320 // k), q),
    }
    if k == 1: img |= {'chairN': pack(model('SchoolChair_01', 'nor_gl'), (512, 512), q), 'deskN': pack(model('SchoolDesk_01', 'nor_gl'), (512, 512), q)}
    js = 'window.ROOM=' + json.dumps({'glb': base64.b64encode(open(f'{D}/{glb}.glb', 'rb').read()).decode(), 'img': img}) + ';\n'
    open(f'js/{name}.js', 'w').write(js); print(name, len(js) // 1024, 'КБ')
if len(sys.argv) > 2:
    o = Image.new('RGB', (1440, 1100)); o.paste(people, (0, 0)); o.paste(world.resize((1000, 500)), (0, 325)); o.paste(chair.resize((430, 430)), (1005, 325)); o.paste(office.resize((270, 270)), (0, 828)); o.paste(tile.resize((270, 270)), (280, 828)); o.paste(normals(height, 2).resize((270, 270)), (560, 828)); o.paste(fire.resize((270, 270)), (840, 828)); o.save(sys.argv[2])
