import math, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter
root = sys.argv[1]
W = 1024
VIOLET, PINK, BLUSH, INK = (139, 92, 246), (236, 72, 153), (249, 168, 212), (9, 9, 13)

def gradient(w, h, a=VIOLET, b=PINK):
    v = Image.linear_gradient('L').resize((w, h)); g = ImageChops.add(v, v.rotate(90).resize((w, h)), scale=2)
    return Image.composite(Image.new('RGB', (w, h), b), Image.new('RGB', (w, h), a), g)

src = Image.open(f'{root}/docs/mascote-referencia.webp').convert('RGB')
face = src.crop((215, 55, 625, 465)).resize((W, W), Image.LANCZOS)
face = face.filter(ImageFilter.UnsharpMask(radius=2, percent=70, threshold=2))

cx, cy, R = 512, 548, 392
out = Image.new('RGBA', (W, W), (0, 0, 0, 0))

def circle_mask(r, width=None):
    m = Image.new('L', (W, W), 0); d = ImageDraw.Draw(m)
    box = (cx - r, cy - r, cx + r, cy + r)
    d.ellipse(box, outline=255, width=width) if width else d.ellipse(box, fill=255)
    return m

# brilho externo neon
glow = circle_mask(R + 6, 34).filter(ImageFilter.GaussianBlur(28))
out.paste(gradient(W, W), (0, 0), glow.point(lambda v: int(v * 0.9)))
# base escura + rosto
out.paste(Image.new('RGB', (W, W), INK), (0, 0), circle_mask(R + 20))
fr = R - 22
fm = Image.new('L', (W, W), 0); ImageDraw.Draw(fm).ellipse((cx - fr, cy - fr, cx + fr, cy + fr), fill=255)
fimg = face.resize((2 * fr, 2 * fr), Image.LANCZOS)
canvas = Image.new('RGB', (W, W)); canvas.paste(fimg, (cx - fr, cy - fr))
# vinheta rosa suave na borda do rosto
vig = Image.new('L', (W, W), 0); ImageDraw.Draw(vig).ellipse((cx - fr, cy - fr, cx + fr, cy + fr), outline=255, width=60)
canvas = Image.composite(Image.new('RGB', (W, W), (40, 8, 40)), canvas, vig.filter(ImageFilter.GaussianBlur(40)).point(lambda v: int(v * .55)))
out.paste(canvas, (0, 0), fm)
# anel principal em gradiente + filete claro
out.paste(gradient(W, W), (0, 0), circle_mask(R + 8, 26))
out.paste(Image.new('RGB', (W, W), BLUSH), (0, 0), circle_mask(R - 6, 4).point(lambda v: int(v * .6)))

def neon(draw_fn, color=BLUSH, core=(255, 240, 250), w=14):
    m = Image.new('L', (W, W), 0); draw_fn(ImageDraw.Draw(m), w)
    out.paste(Image.new('RGB', (W, W), PINK), (0, 0), m.filter(ImageFilter.GaussianBlur(14)))
    out.paste(Image.new('RGB', (W, W), color), (0, 0), m)
    c = Image.new('L', (W, W), 0); draw_fn(ImageDraw.Draw(c), max(3, w // 3))
    out.paste(Image.new('RGB', (W, W), core), (0, 0), c)

# coroa neon sobre o anel (fundo escuro para destacar)
crown = [(392, 196), (366, 66), (448, 128), (512, 30), (576, 128), (658, 66), (632, 196)]
plate = Image.new('L', (W, W), 0); ImageDraw.Draw(plate).polygon(crown, fill=255)
out.paste(Image.new('RGB', (W, W), INK), (0, 0), plate.filter(ImageFilter.MaxFilter(41)))
def draw_crown(d, w):
    d.line(crown + [crown[0]], fill=255, width=w, joint='curve')
    for p in (crown[1], crown[3], crown[5]):
        d.ellipse((p[0] - w * 1.3, p[1] - w * 1.3, p[0] + w * 1.3, p[1] + w * 1.3), fill=255)
neon(draw_crown)

def star(x, y, s):
    def f(d, w):
        pts = []
        for i in range(8):
            a = math.pi / 4 * i - math.pi / 2; r = s if i % 2 == 0 else s * .28
            pts.append((x + r * math.cos(a), y + r * math.sin(a)))
        d.polygon(pts, fill=255)
    return f
neon(star(140, 250, 58)); neon(star(892, 860, 46)); neon(star(905, 230, 26))

# coração do colar
def heart(d, w):
    x, y, s = 512, 952, 46
    d.ellipse((x - s, y - s * .9, x, y + s * .1), fill=255); d.ellipse((x, y - s * .9, x + s, y + s * .1), fill=255)
    d.polygon([(x - s * .98, y - s * .25), (x + s * .98, y - s * .25), (x, y + s * 1.05)], fill=255)
hp = Image.new('L', (W, W), 0); heart(ImageDraw.Draw(hp), 0)
out.paste(Image.new('RGB', (W, W), INK), (0, 0), hp.filter(ImageFilter.MaxFilter(31)))
out.paste(gradient(W, W, PINK, VIOLET), (0, 0), hp.filter(ImageFilter.MaxFilter(11)))
out.paste(Image.new('RGB', (W, W), (255, 225, 240)), (0, 0), hp.filter(ImageFilter.MinFilter(9)).point(lambda v: int(v * .35)))

out.resize((512, 512), Image.LANCZOS).save(f'{root}/frontend/public/brand/nickzinha-logo-v2.png', optimize=True)
out.resize((256, 256), Image.LANCZOS).save(f'{root}/frontend/src/app/icon.png', optimize=True)
bg = Image.new('RGBA', (180, 180), INK + (255,)); l = out.resize((168, 168), Image.LANCZOS); bg.paste(l, (6, 8), l)
bg.convert('RGB').save(f'{root}/frontend/src/app/apple-icon.png', optimize=True)
prev = Image.new('RGB', (900, 320), INK)
for i, s in enumerate((256, 96, 40, 20)):
    im = out.resize((s, s), Image.LANCZOS); x = [20, 320, 470, 560][i]; prev.paste(im, (x, 300 - s), im)
prev.paste(Image.new('RGB', (200, 140), (255, 255, 255)), (680, 160)); im = out.resize((112, 112), Image.LANCZOS); prev.paste(im, (724, 174), im)
prev.save('C:/Users/kitiz/AppData/Local/Temp/claude/s/603844543285/scratchpad/logo-preview.png')
