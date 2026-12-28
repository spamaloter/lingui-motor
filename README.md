# Lingui Motor

O Lingui Motor é uma base simples para criar apps de treino de línguas. Este repositório traz essa base e os dois apps gratuitos feitos com ela, para quem fala português:

- **[Dalfine](https://dalfine.pages.dev)**, de francês (B1 a C1): 957 questões de gramática, 1.712 palavras tiradas de sete clássicos e 148 perguntas de cultura.
- **[Pesto](https://pesto-italiano.pages.dev)**, de italiano (A1 a C1): 727 questões de gramática, 789 palavras do italiano falado, 52 textos para interpretar e 99 perguntas de cultura.

Há também o **Smør** (pasta `smor/`), feito sobre o mesmo motor para quem fala alemão e aprende dinamarquês (A1 a B2): ditado, sons, gramática, leitura e podcasts. Veja o [README do Smør](smor/README.md).

O código e o conteúdo estão abertos: use, corrija, traduza ou faça o app de outra língua.

*English: Lingui Motor is a small engine for language-practice PWAs, shipped here with two free, ad-free apps (French and Italian) for Portuguese speakers. Plain JavaScript with no framework, on Cloudflare Pages + D1. Code is MIT; content is CC BY-SA 4.0, except for some third-party texts (see [LICENCA-CONTEUDO.md](LICENCA-CONTEUDO.md)).*

## O que eles fazem

- Um treino por dia, de 15 questões, que mistura as seções.
- Repetição espaçada: o que se erra volta em 3 dias; o que se acerta, em 7, 14, 30 e 60. Três acertos seguidos, em dias diferentes, e a questão conta como aprendida. Enquanto houver questões novas, a revisão ocupa no máximo metade do treino do dia e um terço dos treinos extras.
- Quem erra uma regra encontra três dias depois outra questão da mesma regra, não a mesma frase.
- Funcionam sem internet, instalam no celular e, com conta, guardam o progresso em todos os aparelhos.

## Rodar no seu computador

É preciso ter o [Node.js](https://nodejs.org) 22 ou mais novo.

```
cd pesto            # ou: cd dalfine
npm install
npm test
npm run dev         # abre em http://localhost:8788
```

O `npm run dev` cria um banco de dados só no seu computador. Não é preciso ter conta em lugar nenhum.

## Publicar o seu

O plano gratuito do [Cloudflare](https://dash.cloudflare.com/sign-up) costuma bastar para um projeto pequeno. Dentro da pasta do app:

1. Entre na sua conta: `npx wrangler login`
2. Crie o banco: `npx wrangler d1 create meu-app`
3. No `wrangler.toml`, troque `name` e `database_name` pelos seus e cole o `database_id` que o comando anterior mostrou.
4. Crie as tabelas: `npx wrangler d1 migrations apply DB --remote`
5. Crie o site: `npx wrangler pages project create meu-app`
6. Publique: `npm run deploy`

**Antes de publicar, troque:**

- o e-mail de contato no rodapé do `index.html` (`seu-email@exemplo.com`);
- o nome e os ícones, em `index.html`, `site/` e `tools/build_site.mjs`;
- o endereço em `js/config.js`.

As senhas são guardadas com PBKDF2 e o número de tentativas é limitado. **Não há recuperação de senha por e-mail.** Quem publica passa a guardar o e-mail de quem cria conta e responde por esses dados.

## Como está organizado

Cada app é uma pasta completa, com a sua cópia do motor. Uma melhoria feita em `pesto/js/`, por exemplo, precisa ser levada também para `dalfine/js/`.

| Pasta | O que tem |
|---|---|
| `js/` | o app: telas (`app.js`), montagem do treino (`session.js`), repetição (`srs.js`), correção (`check.js`) |
| `data/src/` | o conteúdo, em arquivos pequenos: **é aqui que se edita** |
| `data/*.json` | o conteúdo já montado, que o app lê |
| `guias/` | as instruções usadas para escrever e revisar cada tipo de questão |
| `tools/` | programas que juntam o conteúdo, conferem erros e montam o site |
| `server/`, `functions/`, `migrations/` | contas e sincronização |
| `site/` | ícones, manifesto e funcionamento sem internet |
| `tests/` | os testes |

### Corrigir ou acrescentar questões

Edite o arquivo em `data/src/` e remonte:

```
node tools/build_bank.mjs       # gramática
node tools/build_vocab.mjs      # vocabulário
node tools/build_culture.mjs    # cultura
node tools/build_testi.mjs      # textos (só no Pesto)
npm test
```

Os programas recusam questão sem resposta, opção repetida e outros erros de formato.

### Fazer o app de outra língua

Comece pelo Pesto, que é o mais completo. Copie a pasta, traduza os textos das telas em `js/app.js` e `index.html`, e troque o conteúdo de `data/src/` seguindo os `guias/`. A voz é a do próprio aparelho: a língua é definida em `js/voce.js`.

Para refazer a escolha das palavras, baixe as listas de frequência citadas em [LICENCA-CONTEUDO.md](LICENCA-CONTEUDO.md) para uma pasta `fontes_brutas/`. Elas não estão aqui por causa do tamanho.

## De onde veio o conteúdo

O código e as questões foram feitos com ajuda de inteligência artificial (Claude) e passaram por revisão, também com IA, e por testes automáticos. Ainda pode haver erro. Se achar um, abra uma *issue* com a frase e a correção.

## Licença

Código: [MIT](LICENSE). Conteúdo: [CC BY-SA 4.0, com exceções](LICENCA-CONTEUDO.md). Os trechos de Wu Ming, no Pesto, não podem ter uso comercial.
