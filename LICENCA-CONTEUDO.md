# Licença do conteúdo

O **código** está sob a licença MIT ([LICENSE](LICENSE)). O **conteúdo** (tudo em `dalfine/data/`, `pesto/data/`, `smor/data/` e nas pastas `guias/`) segue as regras abaixo.

## Regra geral: CC BY-SA 4.0

Perguntas, explicações, fichas, traduções e textos escritos para os apps: [Creative Commons Atribuição-CompartilhaIgual 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br). Pode copiar, mudar e até vender, desde que cite a origem e publique as mudanças com a mesma licença.

## Material de terceiros

| Material | Onde está | Condição |
|---|---|---|
| Frases de Flaubert, Dumas, Zola, Hugo, Stendhal, Maupassant e Balzac, tiradas de edições digitais como as do Project Gutenberg | `dalfine/data/vocab.json` | Domínio público |
| Frequência das palavras francesas, do [Lexique 3.83](http://www.lexique.org) (Boris New, Christophe Pallier e outros) | campo `freq` do vocabulário do Dalfine | CC BY-SA 4.0 |
| Posição das palavras italianas, da lista `it_50k` do [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (Hermit Dave, legendas do OpenSubtitles) | campo `rank` do vocabulário do Pesto | CC BY-SA 4.0 |
| Textos de Collodi, De Amicis, Serao, Pirandello, Verga, Svevo e Marinetti, do Wikisource | `pesto/data/testi.json` | Domínio público |
| Notícias do Wikinotizie | `pesto/data/testi.json` | CC BY 4.0 |
| Frases e horários em dinamarquês do [CoRal TTS](https://huggingface.co/datasets/CoRal-project/coral-tts) (Alexandra Institute, gravação da Nota) | `smor/data/lyd/saet-*` e `ur-*`, e o texto dessas frases | CC0 |
| Palavras em dinamarquês do Wikimedia Commons | `smor/data/lyd/ord-*` (autores em `smor/data/lyd/KILDER.md`) | Domínio público ou CC0 |
| Notícias da TV SYD, do [Danish Gigaword](https://huggingface.co/datasets/danish-foundation-models/danish-gigaword) (id `tv2r_…` em cada texto) | `smor/data/src/tekster.json` e frases de `saetninger.json` | CC BY 4.0, © TV 2 Regionerne; textos encurtados |
| Verbetes da Wikipédia em dinamarquês | `smor/data/src/tekster.json` | CC BY-SA 4.0; encurtados |
| *Prindsessen paa Ærten*, de H.C. Andersen, do Wikisource | `smor/data/src/tekster.json` | Domínio público; ortografia moderna, encurtado |
| Voz sintética do Smør, gravada com o [Røst v3](https://huggingface.co/CoRal-project/roest-v3-chatterbox-500m) (Alexandra Institute, vozes Mic e Nic) | `smor/data/tale/` | O modelo é OpenRAIL; o licenciante não reivindica direitos sobre o áudio gerado, mas as restrições de uso valem |
| Podcasts citados no Smør | Não estão aqui: `smor/data/src/podcast.json` só guarda endereços, tempos e palavras soltas | © de cada programa |
| **Trechos de Wu Ming** (ids que começam com `t-wuming-`) | `pesto/data/testi.json` e `pesto/data/src/testi/contemporanei.json` | **Só uso não comercial** |

Cada texto de terceiros traz autor, obra, ano, licença e endereço da fonte no campo `source`. O app mostra esse crédito, e ele deve continuar visível.

### Atenção aos trechos de Wu Ming

- *Previsioni del tempo*: CC BY-NC-SA 2.5.
- *Anatra all'arancia meccanica*: «Si consentono la riproduzione parziale o totale dell'opera e la sua diffusione per via telematica, purché non a scopi commerciali e a condizione che questa dicitura sia riprodotta.»

Se o seu projeto cobrar ou tiver publicidade, apague os textos `t-wuming-*` de `pesto/data/src/testi/` e rode `node tools/build_testi.mjs`.
