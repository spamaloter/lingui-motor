"""Candidatas de vocabulário por faixa de frequência, em vários livros.

Uso: python -I tools/extract_bands.py <Lexique383.tsv> <min> <max> <saida.tsv> <livro.txt>=<Título> [...]
Faixa: freqlemlivres do Lexique (por milhão) em [min, max). Só lemas que aparecem 3+ vezes no corpus.
Saída ordenada da palavra mais frequente para a menos frequente.
"""
import csv, re, sys
from collections import defaultdict

lex_path, lo, hi, out_path = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
books = [a.split('=', 1) for a in sys.argv[5:]]
POS = {'NOM', 'VER', 'ADJ', 'ADV'}
MIN_OCC = 3
ABBR = re.compile(r'\b(M|MM|Mme|Mmes|Mlle|Mlles|St|Ste|Dr|Mgr)\.$')


def num(x):
    try: return float(x)
    except ValueError: return 0.0


def sentences_of(path):
    text = open(path, encoding='utf-8').read()
    start, end = text.find('*** START OF'), text.find('*** END OF')
    # Arquivo já recortado (goriot.txt, belami.txt) não tem os marcadores do Gutenberg: usar inteiro.
    if start >= 0:
        text = text[text.find('\n', start) + 1:end if end > 0 else None]
    out = []
    for p in re.split(r'\n\s*\n', text):
        p = re.sub(r'\s+', ' ', p).strip()
        parts = re.split(r'(?<=[.!?…])\s+(?=[«—A-ZÀ-Ý])', p)
        # Não cortar depois de abreviação («M. Bovary», «Mme de Rênal»): junta com o pedaço seguinte.
        merged = []
        for s in parts:
            if merged and ABBR.search(merged[-1]): merged[-1] += ' ' + s
            else: merged.append(s)
        for s in merged:
            s = s.strip()
            if 40 <= len(s) <= 320:
                out.append(s)
    return out


lex = defaultdict(list)
with open(lex_path, encoding='utf-8') as f:
    for row in csv.DictReader(f, delimiter='\t'):
        lex[row['ortho']].append(row)

WORD = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ]+(?:-[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ]+)*")
seen_lower = set()
hits = defaultdict(list)          # lema → [(forma, título, frase)]
count = defaultdict(lambda: defaultdict(int))
info = {}
for path, title in books:
    for s in sentences_of(path):
        for tok in WORD.findall(s.replace('’', "'")):
            form = tok.lower()
            if tok == form:
                seen_lower.add(form)
            rows = [x for x in lex.get(form, []) if x['cgram'] in POS]
            if not rows or len(form) < 4:
                continue
            # A leitura mais frequente da forma decide; formas ambíguas com leitura fora da faixa saem.
            best = max(lex[form], key=lambda x: num(x['freqlemlivres']))
            if best['cgram'] not in POS or not (lo <= num(best['freqlemlivres']) < hi):
                continue
            lemma = best['lemme']
            count[lemma][title] += 1
            info.setdefault(lemma, best)
            if len(hits[lemma]) < 12 and all(h[2] != s for h in hits[lemma]):
                hits[lemma].append((tok, title, s))


def pick(ctx):
    """Até 3 frases, perto de 150 caracteres, alternando os livros."""
    ctx = sorted(ctx, key=lambda h: abs(len(h[2]) - 150))
    out, used = [], set()
    for h in ctx:
        if h[1] not in used:
            out.append(h); used.add(h[1])
    for h in ctx:
        if len(out) >= 3: break
        if h not in out: out.append(h)
    return out[:3]


rows_out = []
for lemma, b in info.items():
    total = sum(count[lemma].values())
    if total < MIN_OCC or lemma not in seen_lower:
        continue
    per_book = ', '.join(f'{t}:{n}' for t, n in count[lemma].items())
    rows_out.append([lemma, b['cgram'], b['genre'], b['freqlemlivres'], total, per_book,
                     ' ## '.join(f'{t}|||{bk}|||{s}' for t, bk, s in pick(hits[lemma]))])
rows_out.sort(key=lambda r: -num(r[3]))
with open(out_path, 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f, delimiter='\t')
    w.writerow(['lemme', 'cgram', 'genre', 'freqlivres', 'nb_corpus', 'par_livre', 'contextes'])
    w.writerows(rows_out)
print(f'{len(rows_out)} candidates entre {lo} et {hi}')
