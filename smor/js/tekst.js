// Divide um texto em frases, para ler em voz alta uma por uma. O travessão das falas não se lê.
export const sentences = text => text.split('\n').flatMap(p => p.replace(/^[—-] /, '')
  .match(/(?:F\.eks\.|kr\.|DSB's|\d[.]\d|\d[.](?= \p{Ll})|[^.!?])+[.!?]*[»«")]*\s*/gu) ?? []).map(s => s.trim()).filter(s => /\p{L}/u.test(s));
