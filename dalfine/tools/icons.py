# Opções de ícone do Dalfine. Uso: python tools/icons.py  → icones/opcoes.png e icones/<letra>-512.png
# Depois da escolha: python tools/icons.py <letra>  → grava os ícones do site em site/.
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
F = r'C:\Windows\Fonts'
RED, DEEP, CREAM, INK, WHITE = (179, 18, 31), (122, 10, 22), (246, 239, 226), (26, 26, 26), (255, 255, 255)
NAVY = (24, 41, 92)
S = 1024  # desenha grande e reduz


def font(name, size):
    return ImageFont.truetype(f'{F}\\{name}', size)


def center_text(d, text, f, fill, cx, cy):
    b = d.textbbox((0, 0), text, font=f)
    d.text((cx - (b[2] - b[0]) / 2 - b[0], cy - (b[3] - b[1]) / 2 - b[1]), text, font=f, fill=fill)


def a_cadre():  # atual: D itálico vermelho no quadro vermelho, fundo branco
    im = Image.new('RGB', (S, S), WHITE); d = ImageDraw.Draw(im)
    d.rectangle([150, 150, S - 150, S - 150], outline=RED, width=20)
    center_text(d, 'D', font('GARAIT.TTF', 540), RED, S / 2, S / 2 - 8)
    return im


def b_couverture():  # capa vermelha, D creme, filete fino creme — livro de bolso
    im = Image.new('RGB', (S, S), RED); d = ImageDraw.Draw(im)
    d.rectangle([130, 130, S - 130, S - 130], outline=CREAM, width=8)
    center_text(d, 'D', font('GARAIT.TTF', 660), CREAM, S / 2, S / 2 - 10)
    return im


def c_bandeau():  # capa creme com faixa vermelha embaixo, como coleção de bolso
    im = Image.new('RGB', (S, S), CREAM); d = ImageDraw.Draw(im)
    d.rectangle([0, int(S * .70), S, S], fill=RED)
    d.line([(0, int(S * .70) - 20), (S, int(S * .70) - 20)], fill=RED, width=6)
    center_text(d, 'D', font('GARAIT.TTF', 600), INK, S / 2, S * .36)
    center_text(d, 'DALFINE', font('GARA.TTF', 118), CREAM, S / 2, S * .85)
    return im


def d_guillemets():  # « D » — as aspas francesas dizem "francês" sem bandeira
    im = Image.new('RGB', (S, S), WHITE); d = ImageDraw.Draw(im)
    center_text(d, '«', font('GARA.TTF', 420), RED, S * .20, S / 2 + 10)
    center_text(d, '»', font('GARA.TTF', 420), RED, S * .80, S / 2 + 10)
    center_text(d, 'D', font('GARAIT.TTF', 600), INK, S / 2, S / 2 - 8)
    return im


def e_nuit():  # versão noite: fundo tinta, D vermelho vivo, filete
    im = Image.new('RGB', (S, S), (20, 18, 16)); d = ImageDraw.Draw(im)
    d.rectangle([130, 130, S - 130, S - 130], outline=(229, 72, 77), width=10)
    center_text(d, 'D', font('GARAIT.TTF', 640), (236, 230, 218), S / 2, S / 2 - 10)
    return im


def f_lettrine():  # letra capital ornamental: D vermelho com fleuron, como abertura de capítulo
    im = Image.new('RGB', (S, S), CREAM); d = ImageDraw.Draw(im)
    d.rectangle([170, 170, S - 170, S - 170], fill=RED)
    d.rectangle([128, 128, S - 128, S - 128], outline=RED, width=6)
    center_text(d, 'D', font('GARA.TTF', 540), CREAM, S / 2, S / 2 - 6)
    return im


def g_tricolore():  # D itálico com filete azul-branco-vermelho embaixo, discreto
    im = Image.new('RGB', (S, S), WHITE); d = ImageDraw.Draw(im)
    center_text(d, 'D', font('GARAIT.TTF', 660), INK, S / 2, S * .44)
    y = int(S * .80); w = 150
    for i, c in enumerate([NAVY, (230, 230, 230), RED]):
        d.rectangle([S / 2 - 1.5 * w + i * w, y, S / 2 - 1.5 * w + (i + 1) * w, y + 30], fill=c)
    return im


OPTIONS = {
    'a': ('Atual: quadro vermelho', a_cadre),
    'b': ('Capa vermelha', b_couverture),
    'c': ('Livro de bolso com faixa', c_bandeau),
    'd': ('Aspas francesas « D »', d_guillemets),
    'e': ('Noite', e_nuit),
    'f': ('Capitular', f_lettrine),
    'g': ('Fita tricolor', g_tricolore),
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
