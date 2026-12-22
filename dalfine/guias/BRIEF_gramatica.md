# Instruções para redatores de gramática

A Dalfine é o app pessoal de uma brasileira que fala e lê francês com fluência, mas tem lacunas de gramática do intermediário ao C1; o objetivo é o DALF C1. O banco atual (`data/questions.json`, 275 questões em 16 temas) vai chegar a cerca de 1.000. Tudo no app é em francês.

Antes de escrever, leia em `data/questions.json` as questões dos seus temas (ou de temas vizinhos) para copiar o estilo e **não repetir** frases nem pontos já cobertos. Varie as armadilhas: cada questão deve testar um ponto preciso.

## Tipos de questão (como o app corrige)
- `lacuna`: `prompt` com `___` (3+ sublinhados) e, se for verbo, o infinitivo entre parênteses: `Il faut que tu ___ (venir).` `answers`: TODAS as formas aceitáveis. O app ignora maiúsculas, ponto final, e aceita a palavra anterior colada (`j'étais`).
- `escolha`: `prompt` com `___`, `options` com 2 a 4 itens, exatamente UMA certa em `answers`.
- `erro`: `prompt` é uma frase com UM erro; `options` = 3 ou 4 trechos que aparecem literalmente na frase; `answers` = [o trecho errado]. A `explanation` dá a forma correta.
- `transforma`: `instruction` (o que fazer, em francês) + `prompt`; `answers`: TODAS as reescritas aceitáveis (o app ignora vírgulas, ponto final e maiúsculas).

Mistura aproximada por tema: 35% escolha, 30% lacuna, 20% erro, 15% transforma.

## Campos
`{"id", "topic", "level", "type", "prompt", "options"?, "answers", "instruction"?, "explanation"}`
- `id`: `g<N>-<tema>-<NN>` (N = número do seu arquivo), só `[a-z0-9-]`.
- `level`: "B1", "B2" ou "C1" — nesta expansão, sobretudo B2 e C1.
- `explanation`: em francês, 1 a 2 frases, que explicam a REGRA (não só repetem a resposta), no tom das existentes.
- Nada em português, salvo exemplos portugueses no tema `pt-pieges`.

## Rigor (o mais importante)
- Uma questão com duas respostas defensáveis é pior que nenhuma. Em `escolha`/`erro`, só uma opção pode estar certa; em `lacuna`/`transforma`, liste todas as variantes corretas.
- Evite pontos discutíveis (reforma de 1990, usos regionais, registro oral aceito por uns e não por outros), a menos que o enunciado delimite o registro.
- Frases naturais, de francês culto atual (ou literário, nos temas literários), com contexto suficiente para decidir.

## Arquivo de saída
`data/src/g-<N>.json`:
```
{"lang": "fr", "topics": [ {"id": "...", "label": "...", "fr": true} ], "questions": [ ... ]}
```
`topics` só leva os temas NOVOS que você cria (com `"fr": true`); para temas existentes, deixe a lista vazia.

## Validação (rode e corrija até OK)
`node tools/check_part.mjs data/src/g-<N>.json` (na pasta do app). Mostra quantas questões por tema e acusa erros de formato, ids repetidos e frases iguais às do banco.

Responda só com a saída final do validador e as questões em que teve dúvida.
