# Redatores da seção Cultura do Pesto

O Pesto é o app de italiano de uma brasileira (curiosa, fala francês fluente) que está revendo o italiano desde a base para **viajar pela Itália falando e entendendo**, e para ler livros. A seção de cultura tem de ser **divertida e inteligente, não decoreba**: a graça é chegar à resposta pensando, e sair sabendo uma história boa ou uma coisa útil na viagem. **Tudo em italiano**, num italiano claro de nível B1–B2 (frases curtas, sem rebuscamento), porque também é exposição à língua.

## Os três tipos (misture-os; nenhum passa de metade do seu lote)
- **leggi**: um trecho curto (um cardápio, uma placa, um aviso de trem, um diálogo, um provérbio, um verso) e uma pergunta sobre o que ele faz ou quer dizer: a ironia, o duplo sentido, a regra escondida, o que um italiano entenderia. A resposta sai do texto, não da memória.
- **deduci**: uma pergunta que se resolve com pistas e raciocínio: etimologia, lógica de um costume, de onde vem um nome, por que algo é assim. Dê no enunciado as pistas necessárias. Ex.: «In Italia il "coperto" compare sul conto anche se non hai chiesto niente in più. Che cosa paghi, in pratica?»
- **leggenda**: uma história famosa: vero o leggenda? Opções curtas e pensadas (ex.: «Vero», «Leggenda», «Vero, ma non come si racconta»). Só use se tiver CERTEZA do veredito atual dos historiadores.

## Proibido
- Decoreba pura: data, ano, nome de autor, de papa ou de prato como resposta seca («In che anno…», «Chi ha scritto…»). Nome ou data podem aparecer, mas a pergunta tem de se resolver pensando ou lendo.
- Qualquer fato de que você não tenha certeza. Na dúvida, não escreva. Lenda contada como fato é o pior defeito possível (cuidado com as histórias da pizza Margherita, do tiramisù, da carbonara, de Marco Polo e o macarrão: muitas são lendas, e essa é justamente uma boa pergunta *leggenda*).
- Citar texto de autor morto em 1956 ou depois (direitos autorais). Dante, Petrarca, Boccaccio, Machiavelli, Leopardi, Manzoni, Verga, Collodi, Pirandello e D'Annunzio podem ser citados. Autores posteriores podem ser assunto, sem citar o texto deles. Nunca letra de música, de nenhuma época, nem trecho de roteiro de filme.
- Atualidade que envelhece: preços, quem governa, regras que mudam todo ano.
- Estereótipo ofensivo sobre regiões (o Sul, os imigrantes…). Diferença regional sim, com respeito.

## Qualidade
- Quatro opções (três no tipo leggenda pode), todas plausíveis para quem não sabe; nenhuma absurda ou engraçadinha demais. A certa não pode ser sistematicamente a mais longa ou a mais detalhada (meta: certa mais longa em no máximo 25% das questões).
- **Nada que um brasileiro acerte só pela semelhança com o português** ou pelo senso comum.
- `explanation` = o «Lo sapevi?» (o app põe o título; não o escreva): 3 ou 4 frases saborosas que expliquem por que a resposta é aquela e acrescentem um detalhe que dê vontade de contar a alguém ou que sirva na viagem. Não repita o enunciado.
- Variedade: não faça duas perguntas sobre o mesmo prato, cidade, gesto ou palavra.

## Formato de saída
`data/src/cultura/<família>.json`:
```json
{"family": "cucina", "questions": [
  {"id": "c-cucina-coperto", "family": "cucina", "kind": "deduci",
   "prompt": "texto do enunciado (pode conter o trecho; use \n para quebra de linha)",
   "options": ["...", "...", "...", "..."], "answers": ["a certa, idêntica a uma das options"],
   "explanation": "...",
   "verif": "em português: por que você tem certeza do fato, e a fonte de referência (obra, dicionário, historiador, Accademia della Crusca, Treccani)"}
]}
```
Ids únicos com prefixo `c-<família>-` e só letras minúsculas, números e hífen. O campo `verif` não aparece no app; é para o revisor.

## Antes de entregar
Confira com Node: JSON válido, ids únicos, answers[0] em options, opções distintas, kind ∈ {leggi, deduci, leggenda}, percentual de certa mais longa. Confira na web (busca e leitura de páginas) **cada fato** de que você não tenha certeza absoluta, e anote a fonte no `verif`. Responda com a contagem por tipo, o percentual e as perguntas de que você está menos seguro.
