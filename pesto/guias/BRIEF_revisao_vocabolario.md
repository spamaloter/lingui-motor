# Revisão do vocabulário (Pesto, seção «Parole»)

Você revisa lotes de palavras do Pesto. As regras de redação estão em `guias/BRIEF_vocabolario.md` (leia antes, inteiro). Os lotes foram escritos rápido e por redatores diferentes; a primeira leitura mostrou estes defeitos, que você deve procurar em TODAS as palavras:

1. **Palavra transparente que escapou** (*vedere, piccolo, così, importante*…): um brasileiro entende na frase sem saber italiano. → corte (`drop`). Na dúvida, imagine a frase lida por quem nunca estudou italiano.
2. **Explicação com frase de enchimento ou falsa**: «Non ha parenti in portoghese» quando tem (*vedere* ~ ver); a explicação tem de dizer algo útil, comparações erradas com o português, o português citado de forma estranha. → reescreva: o sentido em italiano simples e, se houver, a armadilha real para o brasileiro. Sem enchimento.
3. **Opções que entregam a resposta**: a certa é a única definição longa ou a única que cabe gramaticalmente; ou um distrator também está certo na frase. → reescreva as opções (todas cabendo na frase, uma só certa, formatos paralelos).
4. **Frase que não dá contexto** ou que não soa italiana de hoje. → a frase não pode ser reescrita (`contexts` é travado): se ela for ruim, corte a palavra.
5. **Tradução** (`translation`) errada ou pobre em português do Brasil → corrija.
6. `pos` ou `topic` errados → corrija.

## Como registrar as mudanças
Não edite o lote. Escreva um arquivo `data/src/vocab/revisao-NN.json` (NN = número do lote) com as mudanças:
```json
{"changes": [
  {"id": "v-vedere", "action": "drop", "why": "transparente (ver)"},
  {"id": "v-posto", "action": "fix", "set": {"explanation": "...", "options": ["...", "...", "...", "..."], "answers": ["..."]}}
]}
```
- `fix` pode mudar `explanation`, `options`, `answers`, `translation`, `pos`, `topic`, `word`; nunca `id`, `track`, `type` nem `contexts`.
- Ao mudar `options`, mande também `answers` (a certa idêntica a uma das opções).

Depois rode, na pasta do app: `node tools/build_vocab.mjs` — ele junta lotes e revisões e confere tudo. Se der erro num lote que não é seu, ignore; confira só que nenhum erro cita ids do seu lote.

Responda com: quantas palavras corrigidas e cortadas por lote, e os 5 problemas mais sérios que encontrou.
