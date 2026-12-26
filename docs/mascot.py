import math, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter
root = sys.argv[1]; out_dir = f'{root}/frontend/public/mascot'
VIOLET, PINK, BLUSH, INK = (139, 92, 246), (236, 72, 153), (249, 168, 212), (9, 9, 13)
src = Image.open(f'{root}/docs/mascote-referencia.webp').convert('RGB')

def gradient(w, h, a=VIOLET, b=PINK):
    v = Image.linear_gradient('L').resize((w, h)); g = ImageChops.add(v, v.rotate(90).resize((w, h)), scale=2)
    return Image.composite(Image.new('RGB', (w, h), b), Image.new('RGB', (w, h), a), g)

def cover(img, w, h):
    s = max(w / img.width, h / img.height); im = img.resize((math.ceil(img.width * s), math.ceil(img.height * s)), Image.LANCZOS)
    x = (im.width - w) // 2; return im.crop((x, 0, x + w, h))

def neon(out, fn, w=12):
    W, H = out.size
    m = Image.new('L', (W, H), 0); fn(ImageDraw.Draw(m), w)
    out.paste(Image.new('RGB', (W, H), PINK), (0, 0), m.filter(ImageFilter.GaussianBlur(14)))
    out.paste(Image.new('RGB', (W, H), BLUSH), (0, 0), m)
    c = Image.new('L', (W, H), 0); fn(ImageDraw.Draw(c), max(3, w // 3))
    out.paste(Image.new('RGB', (W, H), (255, 240, 250)), (0, 0), c)

def star(x, y, s):
    def f(d, w):
        d.polygon([(x + (s if i % 2 == 0 else s * .28) * math.cos(math.pi / 4 * i - math.pi / 2),
                    y + (s if i % 2 == 0 else s * .28) * math.sin(math.pi / 4 * i - math.pi / 2)) for i in range(8)], fill=255)
    return f

def crown_fn(cx, top, s):
    pts = [(cx - 1.16 * s, top + 1.6 * s), (cx - 1.4 * s, top + .35 * s), (cx - .62 * s, top + .95 * s), (cx, top),
           (cx + .62 * s, top + .95 * s), (cx + 1.4 * s, top + .35 * s), (cx + 1.16 * s, top + 1.6 * s)]
    def f(d, w):
        d.line(pts + [pts[0]], fill=255, width=w, joint='curve')
        for p in (pts[1], pts[3], pts[5]):
            d.ellipse((p[0] - w * 1.3, p[1] - w * 1.3, p[0] + w * 1.3, p[1] + w * 1.3), fill=255)
    return pts, f

# ---------- retrato emoldurado (hero e bust) ----------
portrait = src.crop((40, 0, 640, 660))          # rosto, pose e colar, sem o texto do banner nem a mão cortada
def framed(W, H, pad, radius):
    k = 2; W2, H2, p, r = W * k, H * k, pad * k, radius * k
    out = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
    box = (p, p + int(.09 * H2), W2 - p, H2 - p)
    bw, bh = box[2] - box[0], box[3] - box[1]
    def rr(b, width=None, rad=r):
        m = Image.new('L', (W2, H2), 0); d = ImageDraw.Draw(m)
        d.rounded_rectangle(b, rad, outline=255, width=width) if width else d.rounded_rectangle(b, rad, fill=255)
        return m
    out.paste(gradient(W2, H2), (0, 0), rr(box, 28 * k).filter(ImageFilter.GaussianBlur(26 * k)).point(lambda v: int(v * .85)))
    art = Image.new('RGB', (W2, H2), INK); art.paste(cover(portrait, bw, bh).filter(ImageFilter.UnsharpMask(2, 60, 2)), box[:2])
    # fade inferior para o fundo do site + vinheta
    fade = Image.new('L', (W2, H2), 0); fd = ImageDraw.Draw(fade)
    for i in range(int(bh * .30)):
        y = box[3] - i; fd.line((0, y, W2, y), fill=int(255 * (1 - i / (bh * .30)) ** 1.6))
    art = Image.composite(Image.new('RGB', (W2, H2), INK), art, fade)
    vig = rr(box, 70 * k).filter(ImageFilter.GaussianBlur(50 * k)).point(lambda v: int(v * .5))
    art = Image.composite(Image.new('RGB', (W2, H2), (30, 6, 34)), art, vig)
    out.paste(art, (0, 0), rr(box))
    out.paste(gradient(W2, H2), (0, 0), rr(box, 5 * k))
    inner = (box[0] + 12 * k, box[1] + 12 * k, box[2] - 12 * k, box[3] - 12 * k)
    out.paste(Image.new('RGB', (W2, H2), BLUSH), (0, 0), rr(inner, 2 * k, r - 12 * k).point(lambda v: int(v * .35)))
    # coroa neon sobre a moldura + brilhos
    s = bw * .085; cx = W2 // 2; pts, cf = crown_fn(cx, box[1] - s * 1.0, s)
    plate = Image.new('L', (W2, H2), 0); ImageDraw.Draw(plate).polygon(pts, fill=255)
    out.paste(Image.new('RGB', (W2, H2), INK), (0, 0), plate.filter(ImageFilter.MaxFilter(int(s * .45) | 1)))
    neon(out, cf, int(s * .16))
    neon(out, star(box[0] + bw * .02, box[1] + bh * .20, bw * .06))
    neon(out, star(box[2] - bw * .01, box[1] + bh * .62, bw * .045))
    neon(out, star(box[2] - bw * .12, box[1] - s * .2, bw * .025))
    return out.resize((W, H), Image.LANCZOS)

framed(900, 1040, 60, 110).save(f'{out_dir}/nickzinha-hero-v2.webp', quality=88, method=6)
framed(540, 624, 36, 66).save(f'{out_dir}/nickzinha-bust-v2.webp', quality=88, method=6)

# ---------- avatar redondo (mesmo anel da logo, sem coroa) ----------
face = src.crop((215, 55, 625, 465))
def avatar(size):
    W = size * 4; out = Image.new('RGBA', (W, W), (0, 0, 0, 0)); c = W // 2
    def circ(r, width=None):
        m = Image.new('L', (W, W), 0); d = ImageDraw.Draw(m); b = (c - r, c - r, c + r, c + r)
        d.ellipse(b, outline=255, width=width) if width else d.ellipse(b, fill=255); return m
    R = int(W * .5) - 1
    out.paste(gradient(W, W), (0, 0), circ(R))
    out.paste(Image.new('RGB', (W, W), INK), (0, 0), circ(int(R * .93)))
    fr = int(R * .88); f = face.resize((2 * fr, 2 * fr), Image.LANCZOS); canvas = Image.new('RGB', (W, W)); canvas.paste(f, (c - fr, c - fr))
    out.paste(canvas, (0, 0), circ(fr))
    return out.resize((size, size), Image.LANCZOS)
avatar(256).save(f'{out_dir}/nickzinha-avatar-v2.webp', quality=90, method=6)

# ---------- rosto quadrado limpo (capas padrão) ----------
cover(face, 400, 400).save(f'{out_dir}/nickzinha-face-v2.webp', quality=88, method=6)

prev = Image.new('RGB', (1000, 640), INK)
h = Image.open(f'{out_dir}/nickzinha-hero-v2.webp').resize((450, 520)); prev.paste(h, (20, 60), h)
b = Image.open(f'{out_dir}/nickzinha-bust-v2.webp').resize((270, 312)); prev.paste(b, (500, 60), b)
a = Image.open(f'{out_dir}/nickzinha-avatar-v2.webp'); 
for i, s in enumerate((96, 64, 44, 36)):
    im = a.resize((s, s), Image.LANCZOS); prev.paste(im, (500 + i * 110, 460), im)
prev.save('C:/Users/kitiz/AppData/Local/Temp/claude/s/603844543285/scratchpad/mascot-preview.png')
