# Opções de ícone do Pesto. Uso: python tools/icons.py  → icones/opcoes.png e icones/<letra>-512.png
# Depois da escolha: python tools/icons.py <letra>  → grava os ícones do site em site/.
import sys, math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
F = r'C:\Windows\Fonts'
CREAM, BASIL, TOMATO, INK, WHITE = (246, 240, 225), (63, 107, 58), (192, 57, 43), (26, 26, 26), (255, 255, 255)
GREEN_IT, RED_IT = (0, 140, 69), (205, 33, 42)
S = 1024  # desenha grande e reduz


def font(name, size):
    return ImageFont.truetype(f'{F}\\{name}', size)


def center_text(d, text, f, fill, cx, cy):
    b = d.textbbox((0, 0), text, font=f)
    d.text((cx - (b[2] - b[0]) / 2 - b[0], cy - (b[3] - b[1]) / 2 - b[1]), text, font=f, fill=fill)


def ribbon(d, y, w=150, h=30, light=(236, 236, 236)):
    for i, c in enumerate([GREEN_IT, light, RED_IT]):
        d.rectangle([S / 2 - 1.5 * w + i * w, y, S / 2 - 1.5 * w + (i + 1) * w, y + h], fill=c)


def leaf(d, cx, cy, length, width, angle, fill, vein=None):
    # folha de manjericão: duas curvas que se encontram nas pontas
    pts = []
    for t in range(0, 181, 6):
        r = math.radians(t)
        pts.append((math.cos(r) * length / 2, math.sin(r) * width / 2 * (1 - 0.25 * math.cos(r))))
    for t in range(180, 361, 6):
        r = math.radians(t)
        pts.append((math.cos(r) * length / 2, math.sin(r) * width / 2 * (1 - 0.25 * math.cos(r))))
    a = math.radians(angle)
    rot = [(cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)) for x, y in pts]
    d.polygon(rot, fill=fill)
    if vein:
        x0, y0 = cx - math.cos(a) * length * .45, cy - math.sin(a) * length * .45
        x1, y1 = cx + math.cos(a) * length * .42, cy + math.sin(a) * length * .42
        d.line([(x0, y0), (x1, y1)], fill=vein, width=10)


def a_tricolore():  # como o Dalfine: P itálico com fita verde-branco-vermelho
    im = Image.new('RGB', (S, S), WHITE); d = ImageDraw.Draw(im)
    center_text(d, 'P', font('GARAIT.TTF', 660), INK, S / 2, S * .44)
    ribbon(d, int(S * .80))
    return im


def b_basilico():  # P creme sobre verde manjericão, filete tomate
    im = Image.new('RGB', (S, S), BASIL); d = ImageDraw.Draw(im)
    d.rectangle([130, 130, S - 130, S - 130], outline=TOMATO, width=10)
    center_text(d, 'P', font('BOD_I.TTF', 660), CREAM, S / 2, S / 2 - 6)
    return im


def c_foglia():  # P creme com folha de manjericão sobre fundo creme
    im = Image.new('RGB', (S, S), CREAM); d = ImageDraw.Draw(im)
    center_text(d, 'P', font('BOD_I.TTF', 640), INK, S * .46, S * .52)
    leaf(d, S * .70, S * .25, 330, 170, -35, BASIL, vein=(120, 160, 110))
    return im


def d_pomodoro():  # P creme sobre vermelho tomate, folhinha verde no alto
    im = Image.new('RGB', (S, S), TOMATO); d = ImageDraw.Draw(im)
    center_text(d, 'P', font('BOD_I.TTF', 640), CREAM, S / 2, S * .53)
    leaf(d, S * .62, S * .17, 240, 110, -20, BASIL)
    leaf(d, S * .42, S * .17, 200, 95, 200, BASIL)
    return im


def e_notte():  # noite: fundo tinta, P creme, fita tricolor
    im = Image.new('RGB', (S, S), (22, 24, 20)); d = ImageDraw.Draw(im)
    center_text(d, 'P', font('BOD_I.TTF', 640), CREAM, S / 2, S * .44)
    ribbon(d, int(S * .80), light=(236, 230, 218))
    return im


OPTIONS = {
    'a': ('Fita tricolor', a_tricolore),
    'b': ('Manjericão', b_basilico),
    'c': ('Folha', c_foglia),
    'd': ('Tomate', d_pomodoro),
    'e': ('Noite', e_notte),
}


def rounded(im, size):
    im = im.resize((size, size), Image.LANCZOS)
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=int(size * 4 * .225), fill=255)
    m = m.resize((size, size), Image.LANCZOS)
    out = Image.new('RGBA', (size, size)); out.paste(im, (0, 0), m)
    return out


def sheet():
    out = ROOT / 'icones'; out.mkdir(exist_ok=True)
    cell, pad, label = 300, 40, 70
    keys = list(OPTIONS)
    cols = 4; rows = (len(keys) + cols - 1) // cols
    W, H = cols * (cell + pad) + pad, rows * (cell + pad + label) + pad + 110
    sh = Image.new('RGB', (W, H), (236, 233, 228)); d = ImageDraw.Draw(sh)
    for i, k in enumerate(keys):
        name, fn = OPTIONS[k]
        im = fn(); im.resize((512, 512), Image.LANCZOS).save(out / f'{k}-512.png')
        x = pad + (i % cols) * (cell + pad); y = pad + (i // cols) * (cell + pad + label)
        ic = rounded(im, cell)
        shadow = Image.new('RGBA', (cell + 40, cell + 40), (0, 0, 0, 0))
        ImageDraw.Draw(shadow).rounded_rectangle([20, 26, cell + 20, cell + 26], radius=int(cell * .225), fill=(0, 0, 0, 60))
        sh.paste(shadow.filter(ImageFilter.GaussianBlur(10)), (x - 20, y - 20), shadow.filter(ImageFilter.GaussianBlur(10)))
        sh.paste(ic, (x, y), ic)
        small = rounded(im, 54); sh.paste(small, (x, y + cell + 10), small)
        d.text((x + 66, y + cell + 24), f'{k.upper()}  {name}', font=font('arial.ttf', 21), fill=(40, 40, 40))
    d.text((pad, H - 80), 'O ícone pequeno, antes de cada nome, mostra o tamanho real na tela do celular.', font=font('arial.ttf', 24), fill=(90, 90, 90))
    sh.save(out / 'opcoes.png')
    print('ok', out / 'opcoes.png')


def install(k):
    im = OPTIONS[k][1]()
    site = ROOT / 'site'
    for n, size in [('icon-192.png', 192), ('icon-512.png', 512), ('apple-touch-icon.png', 180)]:
        im.resize((size, size), Image.LANCZOS).save(site / n)
    # maskable: o Android corta um círculo; encolhe o desenho para 80% sobre a cor do fundo
    bg = im.getpixel((8, 8)); m = Image.new('RGB', (S, S), bg)
    m.paste(im.resize((int(S * .8), int(S * .8)), Image.LANCZOS), (int(S * .1), int(S * .1)))
    m.resize((512, 512), Image.LANCZOS).save(site / 'icon-maskable.png')
    print('instalado', k)


if __name__ == '__main__':
    install(sys.argv[1]) if len(sys.argv) > 1 else sheet()
