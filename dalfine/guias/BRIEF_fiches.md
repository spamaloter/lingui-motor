# Fiches de règle (explication complète)

App Dalfine: francês para brasileira culta (B1–C1, alvo DALF C1). Tudo em francês. Depois de cada resposta de gramática aparece a explicação curta da questão; embaixo, um botão «Voir la règle» abre a FICHA da regra (point) que a questão testa. A pessoa abre a ficha quando não lembra a regra — ex.: fez questões de passé simple sem lembrar quando ele se usa. A ficha precisa ensinar do zero, sem supor que ela lembre, em linguagem clara (não de gramática acadêmica).

Fonte (só leitura): `data/questions.json` (campos `points` = rótulos por regra, e cada questão com `point`, prompt, answers, explanation). Leia TODAS as questões de cada regra antes de escrever a ficha: a ficha deve cobrir exatamente o que essas questões cobram.

## Formato da ficha
Para cada pointId:
{"quand": "Quando/por que se usa — 1 a 3 frases.",
 "forme": "Como se forma — 1 a 4 frases ou uma mini-tabela em texto (ex.: «parler → il parla, ils parlèrent ; finir → il finit…»). Vazio \"\" se a regra não tem forma (ex.: escolha de preposição).",
 "exemples": ["2 a 4 frases-exemplo curtas, naturais, DIFERENTES das questões do banco (não entregue respostas)"],
 "pieges": ["1 a 3 armadilhas comuns, de preferência as de lusófono; pode citar o português entre aspas quando ajudar, ex.: «"gostar de" mas "aimer" sans de»"],
 "voir": "opcional: pointId de regra vizinha que a pessoa costuma confundir"}

Regras de estilo: frases curtas; destaque a forma-chave com «» ; nada de jargão sem explicar («antécédent» → «le mot que le relatif remplace»); nenhuma informação errada ou discutível apresentada como regra absoluta (se o uso varia, diga). Máximo ~120 palavras por ficha fora os exemplos.

## Saída
`data/src/fiches/<GRUPO>.json`: {"<pointId>": {ficha}, ...} — todos os pointIds do seu grupo (veja `data/src/points/<GRUPO>.json`), nenhum outro. Confira com Node: JSON válido, todos os ids presentes, campos certos, `exemples` 2–4, `pieges` 1–3. Responda com o número de fichas e as regras em que teve dúvida.
