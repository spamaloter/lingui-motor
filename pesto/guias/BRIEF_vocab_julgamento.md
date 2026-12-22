# Julgamento das palavras candidatas (Pesto, vocabulário)

O Pesto é um app de italiano para uma brasileira que está revendo a língua desde a base. O vocabulário só pode ter palavras que **um brasileiro não adivinha**. Seu trabalho: ler uma fatia da lista de frequência do italiano falado (legendas de filmes e séries; `data/vocab_lotes/fatia-N.txt`, uma linha por forma: `posto<TAB>forma`) e devolver os **lemas** que valem a pena, com uma tradução.

## Como julgar
Para cada forma, pense no lema (verbo no infinitivo, substantivo no singular, adjetivo no masculino singular; `andiamo`, `vado`, `andato` → `andare`). Depois decida a categoria do lema:

- `trasparente` — **não entra**; não escreva na saída. Um brasileiro que nunca estudou italiano entende sozinho, ou numa frase simples: *famiglia, problema, telefono, importante, possibile, momento, musica, città, persona, vita, amore, parlare, arrivare, capire, aereo, interessante*.
- `falso-amico` — parece português mas quer dizer outra coisa (ou o sentido principal é outro): *burro* (manteiga), *salire* (subir), *squisito* (delicioso), *caldo* (quente), *fermare* (parar), *guardare* (olhar), *prendere in giro*, *lampo*, *morbido* (macio); *salire*, *autista* (motorista), *gamba* (perna), *tasca* (bolso), *aceto* (vinagre), *cena* (jantar), *birra*… Só marque falso amigo se o engano é real.
- `senza-parente` — sem parente que ajude: *ragazzo, adesso, subito, già, ancora, spesso, forchetta, cucchiaio, finestra, sinistra, scendere, sbrigarsi, buttare, svegliarsi, stanco, bagnato, magari*.
- `particella` — palavrinhas da conversa: *mica, boh, dai, ecco, figurati, insomma, cioè, magari, ormai, eppure, anzi, mah, beh, allora, vabbè, tipo* (no sentido falado).
- `notizia` — vocabulário típico de telejornal que apareça na fatia (*indagine, sindacato, sciopero, manovra*; mas *governo* é transparente e não entra).

## Também NÃO entram
- nomes próprios (pessoas, lugares, marcas), palavras inglesas, formas truncadas, erros da lista;
- artigos, preposições, pronomes pessoais e possessivos, *essere/avere* e números (a gramática já cobre), **mas** advérbios e conectivos entram se não forem transparentes;
- palavrões fortes e insultos pesados (gírias leves como *cavolo*, *accidenti*, *scemo*, *figo* podem entrar);
- julgue só pelo português do Brasil: o que se adivinha pelo espanhol ou pelo francês continua valendo (o app é para brasileiros em geral);
- duplicatas dentro da sua fatia (um lema uma vez só, com o MENOR posto entre as formas dele).

Em dúvida entre `trasparente` e outra categoria, pergunte-se: "numa frase como *Ieri ___ tutto il giorno*, ela entenderia sem ajuda?" Se sim, é transparente.

## Saída
Arquivo `data/vocab_lotes/julgado-N.tsv` (N = número da fatia), UTF-8, com cabeçalho e TAB:
```
lemma	rank	cat	pt	note
subito	180	senza-parente	já; imediatamente	não é 'de súbito'
burro	5210	falso-amico	manteiga	
mica	610	particella	nem um pouco (reforça a negação)	
```
- `rank`: o menor posto em que uma forma do lema aparece na sua fatia.
- `pt`: 1 a 3 traduções curtas em português do Brasil, separadas por `;`. Para o falso amigo, a tradução certa (nunca o falso sentido).
- `note`: opcional, curto (ex.: o sentido enganoso).

Escreva só esse arquivo. No fim, diga quantas formas leu, quantos lemas saíram por categoria e dê 5 exemplos de palavras que você julgou transparentes e cortou.
