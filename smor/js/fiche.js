// Regra aberta por «Se reglen»: som (hoer/tip) ou gramática (brug/form/pas). Tudo em dinamarquês; os exemplos tocam ao toque.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// Exemplo: uma frase, ou [palavra, frase]: toca a frase inteira, com a palavra marcada.
const mark = ([w, s]) => { const m = new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu').exec(s); return m ? `${esc(s.slice(0, m.index))}<mark>${esc(m[0])}</mark>${esc(s.slice(m.index + m[0].length))}` : esc(s); };
const chips = list => `<p class="ex">${list.map(e => { const s = [e].flat().at(-1); return `<button class="chip" data-hear="${esc(s)}"><span>${Array.isArray(e) ? mark(e) : esc(s)}</span></button>`; }).join('')}</p>`;
export function ficheHtml(r) {
  if (!r) return '';
  const src = Array.isArray(r.kilde) ? r.kilde : r.kilde ? [r.kilde.tekst, 'https://doi.org/' + r.kilde.doi] : null;
  return `<section class="fiche">
    <h4>${esc(r.label)}</h4>
    <p>${esc(r.hoer ?? r.brug)}</p>
    ${r.form ? `<p class="form">${esc(r.form)}</p>` : ''}
    <p><b>${r.pas ? 'Pas på' : 'Tip'}:</b> ${esc(r.tip ?? r.pas)}</p>
    ${chips(r.eksempler ?? r.eks)}
    ${src ? `<p class="tnote">Kilde: <a href="${esc(src[1])}" target="_blank" rel="noopener">${esc(src[0])}</a></p>` : ''}
  </section>`;
}
