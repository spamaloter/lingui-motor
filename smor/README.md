# Smør

Danish for German speakers (A1 to B2). *Smør* means "butter". Everything is in simple Danish; German appears only behind the "På tysk" button and in one line on the start page. It is built on Pesto's engine: accounts, spaced repetition and offline use work the same way.

## What you practise

The daily session has 15 questions: 8 listening, 4 grammar and one text with 3 questions.

| Section | Exercise | Per day |
|---|---|---|
| Diktat | hear a sentence and write it (in long ones, only one word); "Vis nogle ord" shows the small linking words, and an answer that was right with help comes back in 3 days | 4 |
| Lyde | hear a sentence and say which of two or three similar words was in it | 2 |
| Ord | hear the word in a sentence and choose the explanation in Danish | 1 |
| Tal | write the number or the time | 1 |
| Grammatik | fill in, choose or find the mistake; the rules where German misleads you | 4 |
| Læsning | TV SYD news, Wikipedia, an Andersen tale and, at A1, texts written for the app | 3 |
| Podcast | recommendations with a task; the clips with questions are waiting for the makers' permission | separate |

New questions come only from the chosen level. In each section, the next level opens once 70% of the current one has been seen.

## Running it

```
cd smor
npm install
npm test
npm run dev         # http://localhost:8788
```

## Changing the content

Edit `data/src/` and run `node tools/build.mjs`, which combines everything into `data/bank.json` and rejects errors. Most files describe their format in a `_format` field at the top.

- **Sounds:** every word comes in a sentence, and the sentence must not contain the other word of the pair. Words that sound the same (`tre`/`træ`, `går`/`gård`) cannot be options in the same question.
- **Third-party texts:** only with an open licence or in the public domain, and with a complete `kilde` field. The app shows the credit.
- **Grammar:** `kilde` points to the page that supports the rule. Rules without a source need extra care in review.
- **Translations:** every question except those in Tal needs a German translation.

## The voice

Sentences without a human recording are read by [Røst](https://huggingface.co/CoRal-project/roest-v3-chatterbox-500m), from the Alexandra Institute. `tools/tale.py` records each sentence and checks it with speech recognition; rejected ones use the device's voice until they are recorded again (`om`). The model fails on very short single words, so always use sentences. If you change a sentence, record it again: the instructions are at the top of the file.

## Podcasts

With no clips in `data/src/podcast.json`, the section shows only the recommendations, with a task for each programme.

The app stores no audio and no transcript: only the episode's address, the start, the end and single words. `tools/podcast.py` helps to find the clips.

- Read the programme's terms first and ask its makers for permission.
- DR's programmes (*Sara & Monopolet*, *Genstart*) are links only. [DR's terms](https://www.dr.dk/om-dr/vilkaar-paa-drdk) reserve text and data mining, allow RSS only on private pages and do not accept systematic collections of links.
- Avoid programmes that insert adverts on the fly: they shift the times.
- A new server must be added to `media-src` in `site/_headers`. Include the addresses it redirects to, and test in the browser.

## Before publishing

The Cloudflare steps are in the [main README](../README.md#publicar-o-seu) (in Portuguese). Someone fluent in Danish still has to read and listen to the content: it was made with AI and tested by programs.
