# Etiquetar cada questão de gramática pela regra que ela testa

Contexto: Dalfine é um app de francês (B1–C1, usuária brasileira, alvo DALF C1). Quando a pessoa erra uma questão, no dia seguinte o app vai mostrar uma questão DIFERENTE que testa a MESMA REGRA — para treinar o conceito, não decorar a resposta. Para isso cada questão precisa de uma etiqueta `point` (a regra).

Banco (só leitura): `data/questions.json` (`topics` e `questions`; cada questão tem id, topic, level, type, prompt, options?, answers, explanation).

## O que é uma regra (point)
- Uma regra que o aprendiz aplica para acertar: «subjonctif après bien que», «accord du pp avec COD antéposé», «en + pays féminin», «ne explétif après avant que». Não um tema inteiro, não um item lexical isolado.
- Granularidade-alvo: 4 a 10 regras por tema; cada regra com 2+ questões sempre que possível. Questão sem par: tente uma regra um pouco mais larga que a acolha; se não houver jeito, deixe-a numa regra só dela (o app cai no tema).
- Duas questões estão na mesma regra se quem errou uma e entende a explicação dela acerta a outra pelo mesmo raciocínio.
- Leia prompt + answers + explanation — a explicação diz qual regra o autor quis testar.

## Saída
`data/src/points/<GRUPO>.json`:
{"topics": {"<topicId>": {"<pointId>": "Libellé en français", ...}, ...},
 "map": {"<questionId>": "<pointId>", ...}}
- pointId: ASCII minúsculo com hífens, prefixado pelo tema (ex.: `subjonctif-bien-que`), único no arquivo.
- Libellé curto em francês, com acentos certos (ex.: «Subjonctif après bien que»).
- TODA questão dos seus temas no `map`, nenhuma de outro tema.

Antes de terminar, confira com Node: JSON válido; todas as questões dos seus temas mapeadas; todo pointId usado existe em `topics`; nenhum ponto declarado sem uso. Responda com: questões por tema, regras por tema, quantas regras ficaram com 1 questão só (e quais), e os casos duvidosos.
