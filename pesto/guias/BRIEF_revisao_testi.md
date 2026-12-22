# Revisão dos textos de interpretação (Pesto)

Você revisa textos da seção «Testi» do Pesto. As regras de redação estão em `guias/BRIEF_testi.md` (leia antes, inteiro). Para cada texto dos arquivos que lhe foram dados, verifique:

1. **Perguntas:** cada uma tem UMA resposta defensável; nenhuma se responde só achando a mesma palavra no texto ou pelo português; as erradas são plausíveis; a certa não é sistematicamente a mais longa. A explicação cita o trecho que prova a resposta e está certa.
2. **Nível:** texto e perguntas no nível marcado (A1 só presente/passato prossimo simples; A2 sem congiuntivo; etc.). Se um texto estiver claramente acima ou abaixo, mude `level`.
3. **Italiano** (textos próprios, `own: true`): natural, de hoje, sem erro de ortografia, acento ou concordância. Corrija.
4. **Fidelidade** (textos de terceiros, `own: false`): NÃO corrija o texto do autor (grafias antigas e erros da fonte ficam). Confira que `source` está completo e que a licença bate com a fonte. Se um trecho tiver grafia que ensina uma forma errada sem querer, você pode cortar a frase com […], nunca reescrever.
5. **Conteúdo:** nada ofensivo gratuito; palavrão só se for italiano falado natural e o texto ganhar com ele.

Edite DIRETAMENTE os arquivos que lhe foram dados (só eles). Depois rode, na pasta do app, `node tools/build_testi.mjs` até dar OK.

Responda com: quantas perguntas corrigidas e reescritas por arquivo, textos com nível mudado, e os 5 problemas mais sérios.
