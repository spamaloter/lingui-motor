# Licença do conteúdo

O **código** está sob a licença MIT ([LICENSE](LICENSE)). O **conteúdo** (tudo em `dalfine/data/`, `pesto/data/` e nas pastas `guias/`) segue as regras abaixo.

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
| **Trechos de Wu Ming** (ids que começam com `t-wuming-`) | `pesto/data/testi.json` e `pesto/data/src/testi/contemporanei.json` | **Só uso não comercial** |

Cada texto de terceiros traz autor, obra, ano, licença e endereço da fonte no campo `source`. O app mostra esse crédito, e ele deve continuar visível.

### Atenção aos trechos de Wu Ming

- *Previsioni del tempo*: CC BY-NC-SA 2.5.
- *Anatra all'arancia meccanica*: «Si consentono la riproduzione parziale o totale dell'opera e la sua diffusione per via telematica, purché non a scopi commerciali e a condizione che questa dicitura sia riprodotta.»

Se o seu projeto cobrar ou tiver publicidade, apague os textos `t-wuming-*` de `pesto/data/src/testi/` e rode `node tools/build_testi.mjs`.
