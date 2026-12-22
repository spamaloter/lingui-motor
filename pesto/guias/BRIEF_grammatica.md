# Instruções para redatores de gramática (Pesto)

O Pesto é o app de italiano de uma brasileira (fala francês fluente) que quer **rever o italiano desde a base** para um dia falar e entender bem numa viagem e ler livros. Ela é brasileira: entende muito por semelhança com o português e se entedia com o óbvio. O app tem de ser **exposição desafiadora**.

**Tudo o que a pessoa vê é em italiano**, inclusive explicações e fichas. Decisão dela: a explicação também é exposição; se não souber uma palavra, ela procura.

## As três regras de ouro
1. **Nada que se resolva pelo português.** Se um brasileiro que nunca estudou italiano acerta, a questão não serve. A armadilha tem de cair onde o português engana ou não ajuda:
   - ruim: `Io ___ (essere) brasiliana.` → *sono* (todo mundo chuta);
   - bom: `___ studente di Marco arriva domani.` → *Lo* (o português diria "o");
   - bom: `A Giulia ___ molto i film francesi.` → *piacciono* (o brasileiro escreve "piace" ou "ama");
   - bom: `Non ho visto ___ alla festa.` → *nessuno*.
   Distratores plausíveis para um brasileiro: a forma calcada no português (*il studente*, *a Roma* × *in Roma*, *sono stato a mangiare*), a forma do espanhol, o erro de quem chuta.
2. **Explicação em italiano simples.** Frases curtas, vocabulário de nível B1 mesmo quando a regra é C1. 1 ou 2 frases: a regra + por que esta resposta. Quando ajudar, o paralelo com o português **escrito em italiano**: «In portoghese si dice "estou com fome", in italiano *ho fame*.» Nada de jargão que ela não conheça sem explicar (diga «il verbo che indica movimento», não só «verbo inaccusativo»).
3. **Italiano de hoje, falado e de notícia.** Frases de viagem (stazione, albergo, ristorante, farmacia, museo, telefono, messaggi), de vida diária e de telejornal. Nomes e lugares italianos variados. Nada de italiano de livro didático antigo nem de frases sem sentido.

## Tipos de questão (como o app corrige)
- `lacuna`: `prompt` com `___` (3+ sublinhados) e, se for verbo, o infinitivo entre parênteses: `Domani ___ (andare, io) al mare.` Se o sujeito não estiver claro, ponha a pessoa no parêntese. `answers`: TODAS as formas aceitáveis. O app ignora maiúsculas e ponto final e aceita a palavra anterior colada (`l'amico` quando o prompt tem `l'___`).
- `escolha`: `prompt` com `___`, `options` com 3 ou 4 itens, exatamente UMA certa em `answers`.
- `erro`: `prompt` é uma frase com UM erro; `options` = 3 ou 4 trechos que aparecem literalmente na frase; `answers` = [o trecho errado]. A `explanation` dá a forma correta.
- `transforma`: `instruction` (em italiano, curta: «Volgi al plurale.», «Sostituisci le parole sottolineate con un pronome.» — não há sublinhado: diga quais palavras) + `prompt`; `answers`: TODAS as reescritas aceitáveis (o app ignora vírgulas, ponto final e maiúsculas).

Mistura aproximada por tema: 35% escolha, 30% lacuna, 20% erro, 15% transforma. No A1, mais escolha e lacuna.

## Campos de cada questão
`{"id", "topic", "level", "type", "prompt", "options"?, "answers", "instruction"?, "explanation"}`
- `id`: `<tema>-NN` (dois dígitos), ex. `articoli-07`.
- `level`: `A1`, `A2`, `B1`, `B2` ou `C1` — o nível da questão, que pode variar dentro do tema (o tema indica o nível principal).
- Cada questão testa UM ponto preciso. Varie frases, pessoas, situações. Não repita frase.

## Regras (punti) e fichas (schede)
Cada questão pertence a uma **regra** (`point`), que é o que permite a «domanda gemella»: quando ela erra, amanhã vem outra questão da MESMA regra. Por isso, **cada regra precisa de pelo menos 3 questões**, e um tema tem de 2 a 5 regras.

Para cada regra, uma **ficha** em italiano simples:
`{"quando": "quando si usa (2–3 frasi)", "forma": "come si forma (pode ser vazio)", "esempi": ["3 ou 4 frases-exemplo"], "trappole": ["1 a 3 armadilhas, de preferência a comparação com o português"], "vedi"?: "id de outra regra fácil de confundir"}`.

## O que entregar (três arquivos por família)
1. `data/src/grammatica/<familia>.json`:
   `{"lang": "it", "topics": [{"id", "label"}], "questions": [...]}` — os `label` em italiano, como no plano.
2. `data/src/punti/<familia>.json`:
   `{"topics": {"<tema>": {"<point-id>": "rótulo curto da regra em italiano"}}, "map": {"<questão-id>": "<point-id>"}}` — ids de regra `<tema>-<palavra>`, ex. `articoli-lo`.
3. `data/src/schede/<familia>.json`: `{"<point-id>": {ficha}}`.

Os temas, o nível, quantas questões e o que cobrir estão em `data/src/meta/temas.json`, na sua família. Siga a lista do que cobrir; se um item ali estiver duvidoso (ex.: um par de gênero que na verdade é igual no português), **descarte-o** em vez de escrever algo errado.

## Antes de entregar
- Rode `node tools/check_part.mjs data/src/grammatica/<familia>.json` e corrija até dar `OK`.
- Releia cada questão como uma brasileira A1/A2 faria: (a) acerto sem saber italiano? Troque. (b) há duas respostas defensáveis? Troque ou aceite ambas. (c) a explicação está clara, curta e correta?
- Confira com cuidado: concordâncias, acentos (è, perché, più, può, città), apóstrofos (`l'`, `un'`, `po'`), e que o italiano é natural.

Responda no fim com: arquivos escritos, número de questões por tema e de regras, e qualquer item do plano que você descartou e por quê.
