// Fiche de règle : l'explication complète, ouverte par « Voir la règle ».
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

export function ficheHtml(fiche, pointId, labels = {}) {
  if (!fiche) return '';
  const list = xs => `<ul>${(xs || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const other = fiche.voir && labels[fiche.voir]?.label;
  return `<section class="fiche" lang="fr">
    <h4>${esc(labels[pointId]?.label ?? '')}</h4>
    <h5>Quand l’employer</h5><p>${esc(fiche.quand)}</p>
    ${fiche.forme ? `<h5>Comment la former</h5><p>${esc(fiche.forme)}</p>` : ''}
    <h5>Exemples</h5>${list(fiche.exemples)}
    <h5>Pièges</h5>${list(fiche.pieges)}
    ${other ? `<p class="meta">À ne pas confondre avec : ${esc(other)}</p>` : ''}
  </section>`;
}
