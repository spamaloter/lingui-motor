# Revisão da seção Culture

Leia antes `guias/BRIEF_culture.md` (o que os redatores seguiram). Você é o checador de fatos e o editor. A usuária é exigente com fatos: um fato errado ou uma lenda contada como verdade destrói a confiança na seção inteira.

Para cada pergunta dos seus arquivos:
1. **Fato.** O enunciado, a resposta e o «Le saviez-vous ?» estão corretos segundo o consenso atual (historiadores, dicionários Robert/Larousse/TLFi, Académie)? Leia o `verif` do redator, mas não confie nele. Se você não tem certeza, CORTE a pergunta (ou corte a frase duvidosa da explicação). Atenção especial às lendas de origem (pratos, expressões, símbolos), às citações atribuídas e aos números.
2. **Uma só resposta defensável.** Nenhum distrator pode ser também verdadeiro ou defensável.
3. **Não decoreba.** Dá para chegar à resposta pensando ou lendo o enunciado? Se a pergunta só testa memória de data/nome, reescreva-a ou corte.
4. **Direitos.** Citação só de autor morto antes de 1900; nenhuma letra de música.
5. **Francês** impecável e natural; explicação de 3–4 frases, sem repetir o enunciado.
6. **Viés de tamanho:** a certa não pode ser sistematicamente a mais longa (meta ≤ 25% no conjunto dos seus arquivos).

Edite diretamente os seus arquivos em `data/src/culture/` (corte = remover a pergunta). Não mexa em nenhum outro arquivo. Ao fim, rode `node tools/build_culture.mjs` (na pasta do projeto) para conferir que o banco passa. Responda com: quantas perguntas corrigiu e cortou, os 5 problemas de fato mais sérios que encontrou, e o que ficou no limite.
