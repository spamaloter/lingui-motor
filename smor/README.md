# Smør

Dinamarquês para quem fala alemão (A1 a B2). *Smør* quer dizer «manteiga». Tudo está em dinamarquês simples; o alemão só aparece no botão «På tysk». É feito sobre o motor do Pesto: conta, repetição espaçada e uso sem internet funcionam igual.

## O que se treina

O treino do dia tem 15 questões: 8 de escuta, 4 de gramática e um texto com 3 perguntas.

| Seção | Exercício | No dia |
|---|---|---|
| Diktat | ouvir uma frase e escrevê-la (nas longas, só uma palavra); «Vis nogle ord» mostra as palavrinhas de ligação, e o acerto com ajuda volta em 3 dias | 4 |
| Lyde | ouvir uma frase e dizer qual de duas ou três palavras parecidas estava nela | 2 |
| Ord | ouvir a palavra numa frase e escolher a explicação em dinamarquês | 1 |
| Tal | escrever o número ou a hora | 1 |
| Grammatik | completar, escolher ou achar o erro; as regras em que o alemão engana | 4 |
| Læsning | notícias da TV SYD, Wikipédia, um conto de Andersen e, no A1, textos escritos para o app | 3 |
| Podcast | recomendações com uma tarefa; os trechos com perguntas esperam a autorização dos programas | à parte |

As questões novas vêm só do nível escolhido. O seguinte abre quando 70% dele já foi visto.

## Rodar

```
cd smor
npm install
npm test
npm run dev         # http://localhost:8788
```

## Mudar o conteúdo

Edite `data/src/` e rode `node tools/build.mjs`, que junta tudo em `data/bank.json` e recusa erros. A primeira linha de cada arquivo de questões diz o formato.

- **Sons:** cada palavra vem numa frase, e a frase não pode conter a outra palavra do par. Palavras de som igual (`tre`/`træ`, `går`/`gård`) não podem ser opções da mesma questão.
- **Textos de terceiros:** só com licença aberta ou em domínio público, e com o campo `kilde` completo. O app mostra o crédito.
- **Gramática:** `kilde` aponta a página que sustenta a regra. As regras sem fonte precisam de atenção extra na revisão.

## A voz

As frases sem gravação humana são lidas pelo [Røst](https://huggingface.co/CoRal-project/roest-v3-chatterbox-500m), do Alexandra Institute. `tools/tale.py` grava e confere cada frase com reconhecimento de fala; as recusadas ficam com a voz do aparelho até serem regravadas (`om`). O modelo falha com palavras soltas muito curtas: use sempre frases. Se mudar uma frase, grave de novo: as instruções estão no começo do arquivo.

## Podcasts

Sem trechos em `data/src/podcast.json`, a seção mostra só as recomendações, com uma tarefa para cada programa.

O app não guarda áudio nem transcrição: só o endereço do episódio, o início, o fim e palavras soltas. `tools/podcast.py` ajuda a achar os trechos.

- Leia antes as condições do programa e peça autorização a quem o produz.
- Os da DR (*Sara & Monopolet*, *Genstart*) entram só como link. As [condições da DR](https://www.dr.dk/om-dr/vilkaar-paa-drdk) reservam a mineração de texto e dados, permitem o RSS só em páginas privadas e não aceitam coleções sistemáticas de links.
- Evite programas com anúncios inseridos na hora: eles deslocam os tempos.
- Um servidor novo precisa entrar em `media-src`, no arquivo `site/_headers`. Inclua também os endereços para onde ele redireciona e teste no navegador.

## Antes de publicar

Os passos no Cloudflare estão no [README principal](../README.md#publicar-o-seu). Falta também que alguém fluente em dinamarquês leia e ouça o conteúdo: ele foi feito com IA e testado por programas.
