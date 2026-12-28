// Número em algarismos → dinamarquês por extenso, como se fala. De 50 em diante conta-se em vintenas.
const ONES = ['nul', 'en', 'to', 'tre', 'fire', 'fem', 'seks', 'syv', 'otte', 'ni', 'ti', 'elleve', 'tolv', 'tretten', 'fjorten', 'femten', 'seksten', 'sytten', 'atten', 'nitten'];
const TENS = {20: 'tyve', 30: 'tredive', 40: 'fyrre', 50: 'halvtreds', 60: 'tres', 70: 'halvfjerds', 80: 'firs', 90: 'halvfems'};

export function talOrd(n) {
  if (!Number.isInteger(n) || n < 0 || n > 9999) throw new RangeError(`tal: ${n}`);
  if (n < 20) return ONES[n];
  if (n < 100) return n % 10 ? `${ONES[n % 10]}og${TENS[n - n % 10]}` : TENS[n];
  const [unit, word] = n < 1000 ? [100, 'hundrede'] : [1000, 'tusind'];
  const head = Math.floor(n / unit), rest = n % unit;
  // hundrede e tusind são neutros: «et hundrede», não «en».
  return `${head === 1 ? 'et' : ONES[head]} ${word}${rest ? `${rest < 100 ? ' og' : ''} ${talOrd(rest)}` : ''}`;
}
