# Redatores do vocabulário (Pesto, seção «Parole»)

O Pesto é o app de italiano de uma brasileira que está revendo a língua desde a base para **viajar falando e entendendo** e para ler livros. A seção «Parole» mostra uma palavra **dentro de uma frase** e pergunta o que ela quer dizer ali. As palavras já foram escolhidas: são as do italiano falado (lista de frequência de legendas de filmes e séries) que **um brasileiro não adivinha**: sem parente no português, falsos amigos e palavrinhas da conversa.

Seu lote é um pedaço de `data/vocab_candidatas.tsv` (colunas `lemma, rank, band, cat, pt, note`): o lema, o posto na lista, a faixa, a categoria (`senza-parente`, `falso-amico`, `particella`, `notizia`), uma tradução e às vezes uma nota.

## O que escrever para cada palavra
- **Uma ou duas frases de contexto** (`contexts`), escritas por você, em italiano falado ou de notícia, naturais, curtas (até 20 palavras), em situações de viagem, de casa, de trabalho, de telejornal. A frase tem de **dar pistas sem entregar** o sentido, e a palavra aparece numa forma real (conjugada, no plural…): `form` é exatamente como ela aparece no `text`, como palavra inteira (não dentro de outra palavra).
- **Quatro opções em italiano** (`options`): definições curtas ou sinônimos (2 a 6 palavras), em minúscula, paralelas no formato. Uma certa (`answers`). Os distratores:
  - para o **falso amigo**, o sentido do português escrito em italiano (*burro* → «asino» como distrator; *squisito* → «strano, bizzarro»);
  - para as outras, sentidos que **cabem na frase** (se a frase é «Sbrigati, il treno parte!», os distratores podem ser «calmati», «siediti», «stai zitto» — todos possíveis ali);
  - nada absurdo, nada que se elimine só pela gramática; a certa não pode ser sempre a mais longa.
- `explanation`: em italiano simples, 1 ou 2 frases: o sentido, e a armadilha para o brasileiro se houver («*Subito* vuol dire immediatamente; non è il portoghese "de súbito"»).
- `translation`: 1 a 3 traduções curtas em português do Brasil (a coluna `pt` serve de ponto de partida; corrija se estiver errada ou pobre).
- `pos`: `s. m.`, `s. f.`, `s. m. pl.`, `s. f. pl.`, `v.`, `v. pron.` (verbo com pronome: *sbrigarsi, farcela, andarsene*), `agg.`, `avv.`, `inter.`, `cong.`, `prep.`, `pron.` ou `loc.` (locução: *un sacco di, in gamba*).
- `topic`: um destes ids: `viaggio`, `tavola`, `casa`, `citta`, `corpo`, `persone`, `animo`, `lavoro`, `natura`, `tempo` (quando, quanto, come: advérbios e quantidades), `azioni` (verbos do dia a dia), `parlato` (partículas, exclamações, conectivos), `notizie`.
- `word`: o lema como no dicionário (verbo pronominal com o pronome: *sbrigarsi*); `rank`: o posto da tabela, como número.
- `id`: `v-` + o lema sem acento, minúsculas, hífen no lugar de espaço e apóstrofo (`v-perche`, `v-un-sacco-di`). O nível é calculado pelo app a partir do posto: não escreva `level`.

## Pode e deve descartar
Se a palavra for transparente afinal (um brasileiro entende na frase), um nome próprio, um erro da lista, inglês, vulgar demais, ou se já houver outra palavra do lote com o mesmo lema, **não escreva** e liste-a no fim como descartada. Se uma palavra tiver dois sentidos muito usados (*piano*: devagar / andar de prédio), escolha o mais útil para a viagem e mencione o outro na explicação.

## Formato de saída
`data/src/vocab/lote-NN.json` (NN = número do seu lote, com dois dígitos):
```json
{"questions": [
  {"id": "v-sbrigarsi", "track": "vocab", "type": "sens", "topic": "azioni", "rank": 1630,
   "word": "sbrigarsi", "pos": "v. pron.",
   "contexts": [{"text": "Sbrigati, il treno parte fra due minuti!", "form": "Sbrigati"}],
   "options": ["fare in fretta", "calmarsi", "sedersi", "stare zitto"], "answers": ["fare in fretta"],
   "explanation": "Sbrigarsi = fare una cosa in fretta. Non ha parenti in portoghese: «Sbrigati!» = «Anda logo!».",
   "translation": "apressar-se; andar logo"}
]}
```

## Antes de entregar
Confira com Node: JSON válido; ids únicos; `form` aparece em `text` como palavra inteira; 4 opções distintas; a resposta está nas opções; `topic` e `pos` da lista acima. Releia cada frase: é italiano natural, de hoje? A frase permite adivinhar entre as 4 opções **só** para quem sabe a palavra?

Responda com: quantas palavras escreveu, por `topic`, e a lista das descartadas com o motivo.
