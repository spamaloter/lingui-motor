"""Candidatas de vocabulário: palavras do livro pouco frequentes no francês atual.

Uso: python -I tools/extract_vocab.py <livro.txt> <Lexique383.tsv> <saida.tsv>
"""
import csv, re, sys
from collections import defaultdict

book_path, lex_path, out_path = sys.argv[1:4]
POS = {'NOM', 'VER', 'ADJ', 'ADV'}
MAX_LIVRES, MAX_FILMS = 3.0, 2.0

text = open(book_path, encoding='utf-8').read()
start = text.find('*** START OF')
end = text.find('*** END OF')
if start >= 0:  # arquivo já recortado não tem os marcadores do Gutenberg
    text = text[text.find('\n', start) + 1:end if end > 0 else None]

# Parágrafos → frases
paras = [re.sub(r'\s+', ' ', p).strip() for p in re.split(r'\n\s*\n', text)]
sentences = []
for p in paras:
    for s in re.split(r'(?<=[.!?…])\s+(?=[«—A-ZÀ-Ý])', p):
        s = s.strip()
        if 40 <= len(s) <= 320:
            sentences.append(s)

# Lexique: forma → leituras
lex = defaultdict(list)
with open(lex_path, encoding='utf-8') as f:
    r = csv.DictReader(f, delimiter='\t')
    for row in r:
        lex[row['ortho']].append(row)

def num(x):
    try: return float(x)
    except ValueError: return 0.0

WORD = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ]+(?:-[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ]+)*")
seen_lower = set()
hits = defaultdict(list)   # lema → [(forma, frase)]
info = {}
count = defaultdict(int)
for s in sentences:
    for tok in WORD.findall(s.replace('’', "'")):
        form = tok.lower()
        if tok == form:
            seen_lower.add(form)
        rows = [x for x in lex.get(form, []) if x['cgram'] in POS]
        if not rows or len(form) < 4:
            continue
        if any(num(x['freqlemlivres']) >= MAX_LIVRES or num(x['freqlemfilms2']) >= MAX_FILMS for x in lex.get(form, [])):
            continue
        best = max(rows, key=lambda x: num(x['freqlemlivres']))
        lemma = best['lemme']
        count[lemma] += 1
        info.setdefault(lemma, best)
        if len(hits[lemma]) < 6 and all(h[1] != s for h in hits[lemma]):
            hits[lemma].append((tok, s))

def lower_ok(lemma):
    return any(t.lower() in seen_lower and t == t.lower() for t, _ in hits[lemma]) or lemma in seen_lower

rows_out = []
for lemma, b in info.items():
    if not lower_ok(lemma):
        continue
    ctx = sorted(hits[lemma], key=lambda h: abs(len(h[1]) - 150))[:3]
    rows_out.append([lemma, b['cgram'], b['genre'], b['freqlemlivres'], b['freqlemfilms2'], count[lemma],
                     ' ## '.join(f'{t}|||{s}' for t, s in ctx)])
rows_out.sort(key=lambda r: (-int(r[5]), num(r[3])))
with open(out_path, 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f, delimiter='\t')
    w.writerow(['lemme', 'cgram', 'genre', 'freqlivres', 'freqfilms', 'nb_livre', 'contextes'])
    w.writerows(rows_out)
print(f'{len(sentences)} phrases, {len(rows_out)} candidates')
