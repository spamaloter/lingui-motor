# Redatores da seção Culture da Dalfine

A Dalfine é o app pessoal de uma brasileira que lê e fala francês com fluência (C1) e se prepara para o DALF. Ela pediu uma seção de cultura **divertida e inteligente, não decoreba**: a graça é chegar à resposta pensando, e sair sabendo uma história boa. Tudo em francês (só a tradução opcional de palavras difíceis é em português — não há nenhuma aqui).

## Os três tipos (misture-os; nenhum passa de metade do seu lote)
- **lire** — um trecho curto (estrofe, frase célebre, cardápio, placa, diálogo) e uma pergunta sobre o que ele faz ou quer dizer: o som dominante, a ironia, o duplo sentido, o que revela. A resposta sai do texto, não da memória.
- **deduire** — uma pergunta que se resolve com pistas e raciocínio: etimologia, lógica de um costume, de onde vem um nome, por que algo é assim. Dê no enunciado as pistas necessárias. Ex.: «Le verlan inverse les syllabes. Que veut dire un jeune qui trouve une soirée "chelou" ?»
- **legende** — uma história famosa: vrai ou légende? Opções curtas e pensadas (ex.: «Vrai», «Légende», «Vrai, mais pas comme on le raconte»). Só use se você tiver CERTEZA do veredito atual dos historiadores.

## Proibido
- Decoreba pura: data, ano, nome de autor/rei/prato como resposta seca («En quelle année…», «Qui a écrit…»). Nome ou data pode aparecer, mas a pergunta tem que ser resolvível pensando ou lendo.
- Qualquer fato de que você não tenha certeza. Na dúvida, não escreva. Lenda contada como fato é o pior defeito possível.
- Citações de autores mortos depois de 1900 (direitos autorais): cite só autores mortos antes de 1900 (Verlaine, Rimbaud, Baudelaire, Hugo, Musset, Nerval, La Fontaine, Molière, Ronsard, Villon, Flaubert, Maupassant, Zola…). Autores posteriores podem ser assunto, mas sem citar o texto deles. Nunca letra de música, de nenhuma época.
- Perguntas sobre atualidade que envelhecem (preços, «aujourd'hui le président…»).

## Qualidade
- Quatro opções (três no tipo legende pode), todas plausíveis para quem não sabe; nenhuma absurda ou engraçadinha demais; a certa não pode ser a mais longa nem a mais detalhada de forma sistemática (meta: certa mais longa em no máximo 25% das questões).
- `explanation` = «Le saviez-vous ?»: 3 a 4 frases saborosas, que expliquem por que a resposta é aquela e acrescentem um detalhe que dê vontade de contar a alguém. Não repita o enunciado.
- Francês impecável e natural; registro de revista culta, leve.
- Variedade: não faça duas perguntas sobre o mesmo poema, prato, rei ou palavra.

## Formato de saída
`data/src/culture/<família>.json`:
```json
{"family": "verlan", "questions": [
  {"id": "c-verlan-chelou", "family": "verlan", "kind": "deduire",
   "prompt": "texto do enunciado (pode conter o trecho; use \n para quebra de verso)",
   "options": ["...", "...", "...", "..."], "answers": ["a certa, idêntica a uma das options"],
   "explanation": "Le saviez-vous ? ... (sem escrever 'Le saviez-vous' — o app põe o título)",
   "verif": "em português: por que você tem certeza do fato, e a fonte de referência (obra, dicionário, historiador)"}
]}
```
Ids únicos com prefixo `c-<família>-`. O campo `verif` não aparece no app; é para o revisor.

Confira com Node antes de terminar: JSON válido, ids únicos, answers[0] em options, opções distintas, kind ∈ {lire, deduire, legende}, percentual de certa mais longa. Responda com a contagem por tipo, o percentual e as perguntas de que você está menos seguro.
