#!/usr/bin/env python3
"""Finds podcast clips for the exercise "Hvilke ord hører du?".

The app stores NO audio and no sentences from the programme: only the episode's address, start, end and single words.
This program downloads the episode to a temporary folder, recognises the speech with two models, keeps only the
words both agree on (and that are in the programme's own transcript, if there is one) and deletes the audio.

Needs a separate environment outside the repository (Mac with Apple Silicon):
  python3 -m venv ~/smor-venv && ~/smor-venv/bin/pip install mlx-whisper imageio-ffmpeg
Usage:
  ~/smor-venv/bin/python tools/podcast.py --feed URL --match "title" --from 60 --seconds 600 --out draft.json

Before using a programme, read its terms. Do not use DR: the dr.dk terms reserve text and data mining and allow
RSS only on private pages. Before publishing, ask the programme's makers for permission.
"""
import argparse, difflib, html, json, os, re, shutil, subprocess, sys, tempfile, urllib.request

MODELS = ['mlx-community/whisper-large-v3-turbo', 'mlx-community/whisper-large-v3-mlx']
UA = {'User-Agent': 'smor-podcast-tool/1.0'}
clean = lambda w: re.sub(r"[^\wæøåé-]", '', w.lower()).strip('-')


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()


def episode(feed, match):
    xml = get(feed).decode('utf8', 'replace')
    for it in re.findall(r'<item.*?</item>', xml, re.S):
        tag = lambda n: html.unescape(re.sub(r'<!\[CDATA\[|\]\]>', '', (re.search(rf'<{n}[^>]*>(.*?)</{n}>', it, re.S) or ['', ''])[1])).strip()
        if match.lower() in tag('title').lower():
            tr = re.search(r'<podcast:transcript[^>]*url="([^"]+)"', it)
            return {'title': tag('title'), 'page': tag('link'), 'url': html.unescape(re.search(r'<enclosure[^>]*url="([^"]+)"', it)[1]), 'transcript': html.unescape(tr[1]) if tr else None}
    sys.exit(f'episódio não encontrado: {match}')


def hear(path, model, start):
    import mlx_whisper
    r = mlx_whisper.transcribe(path, path_or_hf_repo=model, language='da', word_timestamps=True, condition_on_previous_text=False)
    return [{'w': clean(w['word']), 'a': w['start'] + start, 'b': w['end'] + start, 'p': float(w['probability'])} for s in r['segments'] for w in s['words'] if clean(w['word'])]


def agree(one, two):
    """Palavras iguais nos dois modelos, na mesma ordem e com início a menos de 0,4 s."""
    sm = difflib.SequenceMatcher(None, [w['w'] for w in one], [w['w'] for w in two], autojunk=False)
    for m in sm.get_matching_blocks():
        for k in range(m.size):
            if abs(one[m.a + k]['a'] - two[m.b + k]['a']) < .4: one[m.a + k]['ok'] = min(one[m.a + k]['p'], two[m.b + k]['p'])
    return one


def windows(words, lo=8, hi=16):
    """Trechos que começam e acabam em pausa."""
    i = 0
    while i < len(words):
        ends = [j for j in range(i, len(words) - 1) if lo <= words[j]['b'] - words[i]['a'] <= hi]
        if not ends: i += 1; continue
        j = max(ends, key=lambda j: words[j + 1]['a'] - words[j]['b'])
        yield words[i:j + 1]
        i = j + 1


def main():
    ap = argparse.ArgumentParser()
    for a in ('--feed', '--match', '--out'): ap.add_argument(a, required=True)
    ap.add_argument('--from', dest='start', type=float, default=0)
    ap.add_argument('--seconds', type=float, default=600)
    o = ap.parse_args()
    import imageio_ffmpeg
    ep = episode(o.feed, o.match)
    published = {clean(w) for w in get(ep['transcript']).decode('utf8', 'replace').split()} if ep['transcript'] else None
    tmp = tempfile.mkdtemp(prefix='smor-')
    try:
        src, wav = os.path.join(tmp, 'ep'), os.path.join(tmp, 'ep.wav')
        open(src, 'wb').write(get(ep['url']))
        ff = imageio_ffmpeg.get_ffmpeg_exe()
        # mlx_whisper chama «ffmpeg» pelo nome
        os.symlink(ff, os.path.join(tmp, 'ffmpeg')); os.environ['PATH'] = tmp + os.pathsep + os.environ['PATH']
        subprocess.run([ff, '-loglevel', 'error', '-ss', str(o.start), '-t', str(o.seconds), '-i', src, '-ac', '1', '-ar', '16000', wav], check=True)
        words = agree(*[hear(wav, m, o.start) for m in MODELS])
    finally:
        shutil.rmtree(tmp)
    sure = lambda w: w.get('ok', 0) > .8 and (published is None or w['w'] in published)
    clips = []
    for ws in windows(words):
        share = sum('ok' in w for w in ws) / len(ws)
        said = list(dict.fromkeys(w['w'] for w in ws if sure(w) and len(w['w']) >= 3 and not w['w'].isdigit()))
        if share >= .85 and len(said) >= 5:
            clips.append({'start': round(ws[0]['a'] - .15, 1), 'end': round(ws[-1]['b'] + .25, 1), 'agree': round(share, 2),
                          'rate': round(len(ws) / (ws[-1]['b'] - ws[0]['a']), 1), 'sure': said, 'all': sorted({w['w'] for w in ws})})
    json.dump({**ep, 'agree': round(sum('ok' in w for w in words) / max(1, len(words)), 2), 'clips': clips}, open(o.out, 'w'), ensure_ascii=False, indent=1)
    print(ep['title'], '·', len(words), 'palavras ·', len(clips), 'trechos ->', o.out)


if __name__ == '__main__':
    main()
