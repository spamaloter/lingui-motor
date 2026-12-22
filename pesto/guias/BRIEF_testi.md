# Instruções para os textos de interpretação (Pesto, seção «Testi»)

O Pesto é o app de italiano de uma brasileira que está revendo a língua desde a base. O objetivo dela: **um dia falar e entender italiano fluente numa viagem, e ler livros**. A seção Testi é a parte de **exposição**: ela lê (e ouve, com a voz do navegador) um texto curto e responde a 3 perguntas. Tudo em italiano.

## O que é um bom texto aqui
- **Italiano vivo**: conversas de viagem e do dia a dia, mensagens, avisos, notícias, entrevistas, contos; nos níveis altos, literatura.
- **Interessante de ler**: algo acontece, há uma pequena surpresa, um tom, uma ironia. Nada de "Maria si alza alle sette e fa colazione".
- **Denso de italiano que não se adivinha**: verbos com pronome, expressões feitas, *ci/ne*, palavras sem parente no português (*sbrigarsi, magari, mica, ormai, sennò, figurati, addirittura, cavarsela*), falsos amigos. Sem forçar: tem de soar natural.
- Tamanho: **60 a 320 palavras**. A1: 60–120; A2: 90–160; B1: 140–230; B2–C1: 180–320.

## As perguntas (exatamente 3 por texto)
Cada uma com 3 ou 4 opções e UMA certa. O que perguntar:
1. **Compreensão global ou intenção**: por que a personagem faz X, qual é o tom, o que o autor quer dizer, o que vai acontecer depois.
2. **Inferência**: algo que o texto não diz com as mesmas palavras. Ruim: o texto diz «parte alle otto» e a pergunta é «A che ora parte?». Bom: «Perché Luca non risponde al telefono?», quando a resposta está espalhada em duas frases.
3. **Uma palavra ou expressão no contexto**: «"Me la cavo" vuol dire…», «Nel testo, "ormai" indica che…» — escolha justamente as palavras que um brasileiro erraria ou chutaria (falsos amigos, expressões).

Regras:
- **Nada que se responda pelo português ou só achando a mesma palavra no texto.** As opções erradas devem ser plausíveis para quem leu rápido ou entendeu um falso amigo pelo sentido do português.
- Opções curtas, paralelas no formato; a certa não pode ser a mais longa sempre.
- `explanation` em italiano simples, 1 frase: cita o trecho que prova a resposta e, se for vocabulário, dá o sentido (pode dar o paralelo com o português escrito em italiano: «*Squisito* non vuol dire "esquisito": vuol dire buonissimo.»).
- Perguntas e explicações têm o nível do texto (num texto A1, pergunta A1).

## Formato do arquivo
`data/src/testi/<arquivo>.json`:
```json
{"texts": [
  {"id": "t-al-bar", "level": "A1", "kind": "dialogo", "title": "Al bar della stazione", "own": true,
   "body": "— Buongiorno! Un caffè e un cornetto, per favore.\n— …",
   "questions": [
     {"id": "t-al-bar-1", "prompt": "Perché il cliente vuole fare in fretta?",
      "options": ["Perché il suo treno parte presto", "Perché il bar sta per chiudere", "Perché non ha soldi"],
      "answers": ["Perché il suo treno parte presto"],
      "explanation": "«Il mio treno parte fra dieci minuti»."}
   ]}
]}
```
- `id`: `t-` + palavras em minúsculas com hífen, sem acento. Perguntas: `<id do texto>-1`, `-2`, `-3`.
- `level`: A1, A2, B1, B2 ou C1. `kind`: `dialogo`, `messaggio`, `notizia`, `intervista`, `avviso`, `racconto` ou `letteratura`.
- `body`: parágrafos separados por `\n`; falas de diálogo começam com `— ` (travessão e espaço). Aspas: «». Apóstrofo tipográfico ’ ou reto ', mas o mesmo no texto inteiro.
- `own: true` quando o texto foi escrito por você para o app. **A1 e A2 são sempre `own: true`.**
- Texto de terceiro (`own: false`) precisa de `source` completo:
  `{"author": "Luigi Pirandello", "work": "La giara (Novelle per un anno)", "year": "1909", "license": "Pubblico dominio", "url": "<página exata de onde veio o texto>"}`.
  - Trecho de terceiro é **fiel ao original**: não modernize nem reescreva. Pode cortar, marcando o corte com `[…]`, e escolher um trecho que se sustente sozinho. Se precisar de contexto, ponha-o no `title` (ex.: «Pirandello, *La giara*: lo zio Dima dentro la giara»), não no corpo.
  - Domínio público: só autores mortos há mais de 70 anos (morte antes de 1956) **e** obra publicada antes de 1931.
  - Licença aberta: escreva-a exatamente (`CC BY 4.0`, `CC BY-NC-SA 2.5`…). Se a licença exige reproduzir um aviso, ponha o aviso inteiro em `license`.

## Antes de entregar
Rode, da pasta do projeto, `node tools/build_testi.mjs` (ele junta todos os arquivos de `data/src/testi/` e confere tudo) e corrija até dar `OK`. Se der erro em arquivo que não é seu, ignore esse erro e só confira que o seu não aparece na lista.
Releia como a leitora faria: as 3 perguntas exigem ter entendido o texto? Há uma resposta só? O italiano está natural e sem erro?

No fim, responda com: o arquivo escrito, a lista de textos (id, nível, tipo, palavras, fonte) e qualquer problema de licença que você encontrou.
