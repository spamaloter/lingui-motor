#!/usr/bin/env python3
"""The app's voice: records with Røst (Alexandra Institute) the sentences that have no human recording, into data/tale/.

Whatever speech recognition does not confirm is discarded, and the app uses the device's voice instead.
Model: https://huggingface.co/CoRal-project/roest-v3-chatterbox-500m (OpenRAIL; about 3 GB). Voices: Mic and Nic.
Needs two environments outside the repository, on a Mac with Apple Silicon:
  Python 3.11 with chatterbox-tts and 'setuptools<80';   Python 3 with mlx-whisper, imageio-ffmpeg and soundfile.
Usage, in the smor/ folder:
  node tools/build.mjs --ord sentences.json
  <env 1>/bin/python tools/tale.py lav sentences.json WAV_FOLDER      # about 10 s per sentence; can stop and resume
  <env 2>/bin/python tools/tale.py tjek sentences.json WAV_FOLDER
  <env 2>/bin/python tools/tale.py om sentences.json WAV_FOLDER       # deletes the rejected ones; then repeat lav and tjek
  node tools/build.mjs && npm run build
"""
import difflib, glob, hashlib, json, os, re, subprocess, sys
REPO = 'CoRal-project/roest-v3-chatterbox-500m'
name = lambda text, voice: f"{voice}-{hashlib.sha256(text.encode()).hexdigest()[:10]}"


def lav(jobs, out):
    import torch, torchaudio
    load = torch.load
    torch.load = lambda *a, **k: load(*a, **{**k, 'map_location': k.get('map_location') or 'cpu'})
    from huggingface_hub import snapshot_download
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    d = snapshot_download(REPO, allow_patterns=['*.json', '*.pt', '*.safetensors', 'audio_samples/*'])
    m = ChatterboxMultilingualTTS.from_local(d, device='mps' if torch.backends.mps.is_available() else 'cpu')
    os.makedirs(out, exist_ok=True)
    now = None
    for i, (text, voice, *_) in enumerate(jobs):
        f = f'{out}/{name(text, voice)}.wav'
        if os.path.exists(f): continue
        if voice != now:
            m.prepare_conditionals(glob.glob(f'{d}/audio_samples/01_{voice}_00*.wav')[0], exaggeration=.5); now = voice
        say = text[0].upper() + text[1:] + ('' if re.search(r'[.!?»«")]$', text) else '.')
        w = m.generate(say, language_id='da', temperature=.6, top_p=.95, min_p=.05, repetition_penalty=2.0, cfg_weight=.5, exaggeration=.5)
        torchaudio.save(f + '.tmp.wav', w.cpu(), m.sr); os.rename(f + '.tmp.wav', f)
        print(i + 1, len(jobs), text, flush=True)


def plain(s):
    return re.sub(r'[^\wæøå ]', '', s.lower().replace('-', ' ')).replace('é', 'e').split()


def tjek(jobs, out):
    import mlx_whisper, numpy as np, soundfile, imageio_ffmpeg
    ff = imageio_ffmpeg.get_ffmpeg_exe(); os.makedirs('data/tale', exist_ok=True)
    liste = json.load(open('data/tale/liste.json')) if os.path.exists('data/tale/liste.json') else {}
    log = json.load(open(f'{out}/tjek.json')) if os.path.exists(f'{out}/tjek.json') else {}
    for text, voice, *digits_as in jobs:
        n = name(text, voice); f = f'{out}/{n}.wav'
        if not os.path.exists(f) or n in log: continue
        a, r = soundfile.read(f); a = np.interp(np.linspace(0, len(a) - 1, int(len(a) * 16000 / r)), np.arange(len(a)), a).astype(np.float32)
        got = mlx_whisper.transcribe(a, path_or_hf_repo='mlx-community/whisper-large-v3-turbo', language='da', condition_on_previous_text=False)['text']
        t, g = plain(text), plain(got.replace('.', ''))
        same = difflib.SequenceMatcher(None, ''.join(t), ''.join(g)).ratio(); digits = re.search(r'\d', text + got)
        secs = len(a) / 16000
        # Número: o reconhecimento escreve em algarismos, e têm de ser os certos.
        num = lambda s: re.sub(r'\D', '', s)
        ok = (t == g or plain(digits_as[0]) == g or (num(digits_as[0]) == num(got) != '' and re.search(r'\b(kr|klokken)', got.lower()) is not None)) if digits_as else (t == g) if len(t) == 1 else same >= (.6 if digits else .85) and secs < 1.5 + .16 * len(text)
        log[n] = [text, got.strip(), round(same, 2), round(secs, 1), bool(ok)]
        if ok:
            # corta o silêncio das pontas e iguala o volume
            subprocess.run([ff, '-y', '-loglevel', 'error', '-i', f, '-af', 'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.1,areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.1,areverse,loudnorm=I=-18:TP=-2,apad=pad_dur=0.12', '-ac', '1', '-ar', '24000', '-c:a', 'aac', '-b:a', '40k', f'data/tale/{n}.m4a'], check=True)
            liste[text] = f'{n}.m4a'
        json.dump(log, open(f'{out}/tjek.json', 'w'), ensure_ascii=False, indent=0); json.dump(liste, open('data/tale/liste.json', 'w'), ensure_ascii=False, indent=0, sort_keys=True)
    bad = [v for v in log.values() if not v[4]]
    print(f'{len(log) - len(bad)} aceitas, {len(bad)} recusadas'); [print('  ', *v[:4], sep=' | ') for v in bad]


def om(jobs, out):
    # Apaga as recusadas, para 'lav' tentar de novo: cada gravação sai diferente.
    log = json.load(open(f'{out}/tjek.json')); n = 0
    for k in [k for k, v in log.items() if not v[4]]:
        del log[k]; n += 1
        if os.path.exists(f'{out}/{k}.wav'): os.remove(f'{out}/{k}.wav')
    json.dump(log, open(f'{out}/tjek.json', 'w'), ensure_ascii=False, indent=0); print(n, 'para gravar de novo')


if __name__ == '__main__':
    {'lav': lav, 'tjek': tjek, 'om': om}[sys.argv[1]](json.load(open(sys.argv[2])), sys.argv[3])
