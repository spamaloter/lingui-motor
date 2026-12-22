// Scheda della regola: la spiegazione completa, aperta da «Vedi la regola».
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// *x* in negrito: la parte che cambia (desinenza, pronome).
const rich = s => esc(s).replace(/\*([^*]+)\*/g, '<b>$1</b>');

// Somma della parola più lunga di ogni colonna: oltre 32 lettere la tabella non entra in un telefono.
const isWide = t => t.head.reduce((n, _, i) => n + Math.max(...[t.head, ...t.rows].flatMap(r => r[i].replace(/\*/g, '').split(/\s+/)).map(w => w.length)), 0) > 32;

// col / row: la colonna o la riga di cui parla la domanda (la prima colonna e l'intestazione non contano).
export function tableHtml(t, {col, row} = {}) {
  const hl = i => (i === col ? ' class="hl"' : '');
  return `<div class="tab${isWide(t) ? ' fitta' : ''}"><table>${t.title ? `<caption>${esc(t.title)}</caption>` : ''}
    <thead><tr>${t.head.map((h, i) => (h ? `<th scope="col"${hl(i)}>${rich(h)}</th>` : '<td></td>')).join('')}</tr></thead>
    <tbody>${t.rows.map((r, j) => `<tr${j + 1 === row ? ' class="hl"' : ''}>${r.map((c, i) => (i ? `<td${hl(i)}>${rich(c)}</td>` : `<th scope="row">${rich(c)}</th>`)).join('')}</tr>`).join('')}</tbody>
  </table>${t.note ? `<p class="tnote">${rich(t.note)}</p>` : ''}</div>`;
}

export function ficheHtml(fiche, pointId, labels = {}, tables = {}) {
  if (!fiche) return '';
  const [first, ...more] = (fiche.tables || []).filter(t => tables[t.id]).map(t => tableHtml(tables[t.id], t));
  const list = xs => `<ul>${(xs || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const other = fiche.vedi && labels[fiche.vedi]?.label;
  return `<section class="fiche" lang="it">
    <h4>${esc(labels[pointId]?.label ?? '')}</h4>
    ${first ?? ''}
    <h5>Quando si usa</h5><p>${esc(fiche.quando)}</p>
    ${fiche.forma && !fiche.noForma ? `<h5>Come si forma</h5><p>${esc(fiche.forma)}</p>` : ''}
    <h5>Esempi</h5>${list(fiche.esempi)}
    <h5>Trappole</h5>${list(fiche.trappole)}
    ${more.join('')}
    ${other ? `<p class="meta">Da non confondere con: ${esc(other)}</p>` : ''}
  </section>`;
}
