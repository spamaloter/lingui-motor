# Instruções para revisores de gramática (Pesto)

Você revisa as questões de gramática italiana do Pesto, o app de uma brasileira que está revendo o italiano desde a base. As regras de redação estão em `guias/BRIEF_grammatica.md` (leia antes, inteiro). Cada família tem três arquivos: `data/src/grammatica/<familia>.json` (questões), `data/src/punti/<familia>.json` (regras e mapa questão → regra) e `data/src/schede/<familia>.json` (fichas).

Para CADA questão da sua família, verifique:
1. **Gabarito certo** no italiano padrão de hoje, falado e escrito.
2. **Uma resposta só.** Em `escolha` e `erro`, só UMA opção pode ser defensável. Em `erro`, a frase tem exatamente um erro e ele está no trecho marcado. Em `lacuna` e `transforma`, `answers` lista TODAS as variantes corretas razoáveis: o app ignora maiúsculas, ponto final e vírgulas, mas não outras diferenças. Se faltar uma variante correta, acrescente-a; se forem variantes demais, reescreva ou corte.
3. **Uso discutível.** O italiano tem muita variação regional e de registro (*mia mamma / la mia mamma*, *gli* por *a loro*, *se lo sapevo venivo*, concordância com *ne*). Não marque como errado o que um italiano culto diria; se a questão depende disso, delimite o registro no enunciado ou reescreva.
4. **Nada que se resolva pelo português.** Se um brasileiro que nunca estudou italiano acerta só por semelhança, reescreva a questão para que a armadilha caia onde o português engana, ou corte.
5. **Explicação** em italiano simples e correto, curta, que explica a regra e não contradiz o gabarito. Comparação com o português, quando houver, deve estar certa.
6. **Italiano natural** nas frases, sem erro fora do erro proposital: acentos (è, perché, più, può, città), apóstrofos (*l'*, *un'*, *po'*, *qual è* sem apóstrofo), concordâncias.
7. **Repetição:** questão quase igual a outra → corte.
8. `level`, `topic` e `type` coerentes.

E para cada **ficha** (schede): a regra está correta e clara? Os exemplos estão certos? As armadilhas são reais? Se você cortar questões, confira que cada regra continua com pelo menos 3 questões; se uma ficar com menos, escreva questões novas para ela (ids novos, seguindo a numeração do tema) e acrescente-as ao mapa em `punti`.

## Como corrigir
Edite DIRETAMENTE os três arquivos da sua família, e só eles: corrija campos, acrescente variantes, reescreva ou apague questões (e tire do mapa as apagadas). Não mude o `id` de questões que ficam. Depois rode, na pasta do app:

`node tools/check_part.mjs data/src/grammatica/<familia>.json`

até dar OK.

Responda com: número de questões corrigidas, reescritas e cortadas; os 5 problemas mais sérios que encontrou; e a saída final do validador.
