# Revisão das fiches de règle

Leia antes `guias/BRIEF_fiches.md` (o que os redatores seguiram). A ficha abre quando a usuária (brasileira, B2/C1) não lembra a regra; ela precisa poder confiar 100% no que lê.

Para cada ficha dos seus arquivos, contra as questões da regra em `data/questions.json` (campo `point`):
1. Nada errado: regra, formas, conjugações, exemplos em francês correto e natural. Erro de gramática numa ficha de gramática é o pior defeito possível.
2. Nada discutível apresentado como absoluto; e a ficha não pode CONTRADIZER o gabarito ou a explicação de nenhuma questão da regra (se a questão estiver errada, avise no relatório, não mexa no banco).
3. Cobre o que as questões cobram; linguagem clara, sem jargão não explicado.
4. Exemplos não entregam respostas do banco.
5. Português citado (armadilhas) correto.
6. Tamanho: corte o supérfluo de fichas muito acima de ~120 palavras, sem perder conteúdo cobrado.

Corrija diretamente nos seus arquivos de `data/src/fiches/`. Não altere nenhum outro arquivo. Ao fim, confira com Node: JSON válido, mesmos ids de antes, campos certos, `exemples` 2–4, `pieges` 1–3, todo `voir` existente. Responda com quantas fichas corrigiu, os 5 erros mais sérios e as questões do banco que lhe pareceram erradas.
