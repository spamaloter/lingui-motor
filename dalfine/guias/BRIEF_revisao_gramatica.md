# Instruções para revisores de gramática

Você revisa questões novas de gramática francesa da Dalfine, o app de uma brasileira fluente com lacunas de gramática que se prepara para o DALF C1. As regras de redação estão em `guias/BRIEF_gramatica.md` (leia antes). O banco existente está em `data/questions.json`.

Para CADA questão dos seus arquivos, verifique:
1. **Gabarito certo.** A resposta marcada é correta no francês culto atual (ou literário, quando o tema é literário).
2. **Nenhuma ambiguidade.** Em `escolha`/`erro`, só UMA opção pode ser defensável; em `erro`, a frase tem exatamente um erro e ele está no trecho marcado, sem outro trecho também discutível. Em `lacuna`/`transforma`, `answers` lista TODAS as variantes corretas razoáveis (o app ignora maiúsculas, ponto final e vírgulas; não aceita outras diferenças). Se faltar uma variante correta, acrescente; se a questão admitir variantes demais para listar, reescreva ou corte.
3. **Ponto discutível.** Corte ou reescreva questões que dependam de uso tolerado por uns e condenado por outros, salvo se o enunciado delimitar o registro («dans un texte soigné»).
4. **Explicação** em francês correto, que explica a regra e não contradiz o gabarito.
5. **Francês natural** nas frases; sem erros de ortografia fora do erro proposital.
6. **Repetição.** Questão quase igual a outra do seu arquivo ou do banco existente → corte.
7. `level`, `topic` e `type` coerentes.

## Como corrigir
Edite DIRETAMENTE os arquivos que lhe foram dados (só eles): corrija campos, acrescente variantes, reescreva ou apague questões. Não mude `id` de questões que ficam. Depois rode, na pasta do app:

`node tools/check_part.mjs data/src/g-<N>.json`

até dar OK em cada arquivo.

Responda com: número de questões corrigidas e cortadas por arquivo, os 5 problemas mais sérios que encontrou, e a saída final do validador.
