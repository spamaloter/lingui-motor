# Smør icons: "ø" on butter yellow. Usage: python3 tools/icons.py  (needs Pillow and the Didot font from macOS)
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

S, SMOER, INK = 1024, '#e3a81c', '#2a2418'
SITE = Path(__file__).resolve().parent.parent / 'site'

def draw(k):
    im = Image.new('RGB', (S, S), SMOER); d = ImageDraw.Draw(im)
    font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Didot.ttc', int(S * k), index=2)
    b = d.textbbox((0, 0), 'ø', font=font)
    d.text(((S - b[0] - b[2]) / 2, (S - b[1] - b[3]) / 2), 'ø', font=font, fill=INK)
    return im

for name, size, k in [('icon-192.png', 192, 1.25), ('icon-512.png', 512, 1.25), ('apple-touch-icon.png', 180, 1.2), ('icon-maskable.png', 512, 1.0)]:
    draw(k).resize((size, size), Image.LANCZOS).save(SITE / name)
