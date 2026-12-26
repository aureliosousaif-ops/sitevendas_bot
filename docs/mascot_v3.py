"""Recorte limpo da arte oficial (sem moldura embutida). A moldura HUD é aplicada pelo site (CSS)."""
import sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

root = sys.argv[1] if len(sys.argv) > 1 else "."
INK = (9, 9, 13)
src = Image.open(f"{root}/docs/mascote-referencia.webp").convert("RGB")


def grade(img: Image.Image) -> Image.Image:
    img = ImageEnhance.Contrast(img).enhance(1.08)
    img = ImageEnhance.Color(img).enhance(0.92)
    w, h = img.size
    # vinheta: bordas caem para o preto do site, o rosto fica em destaque
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).ellipse((-w * 0.15, -h * 0.05, w * 1.15, h * 1.0), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(w * 0.12))
    out = Image.composite(img, Image.new("RGB", (w, h), INK), mask)
    # pé da imagem some no fundo (sem corte seco)
    fade = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(fade)
    for i in range(int(h * 0.28)):
        d.line((0, h - i, w, h - i), fill=int(255 * (1 - i / (h * 0.28)) ** 1.7))
    return Image.composite(Image.new("RGB", (w, h), INK), out, fade)


portrait = grade(src.crop((40, 0, 640, 660)))  # rosto, pose e colar — sem o texto do banner
portrait.resize((900, 990), Image.LANCZOS).save(f"{root}/frontend/public/mascot/nickzinha-hero-v3.webp", quality=88, method=6)
portrait.resize((540, 594), Image.LANCZOS).save(f"{root}/frontend/public/mascot/nickzinha-bust-v3.webp", quality=88, method=6)
