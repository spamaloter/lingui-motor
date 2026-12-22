// Lê data/src/tabelle.txt (formato explicado no topo do arquivo) → {tables, points}.
const cells = s => s.split('|').map(c => c.trim());

export function parseTabelle(text) {
  const tables = {}, points = {}, links = [];
  let cur = null;
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    const fail = msg => { throw new Error(`tabelle.txt:${i + 1}: ${msg}`); };
    if (!line || line.startsWith('# ')) return;
    if (line.startsWith('## ')) {
      const [id, title] = cells(line.slice(3));
      if (tables[id]) fail(`tabela repetida: ${id}`);
      cur = tables[id] = {title, head: [], rows: []};
      cur.id = id;
    } else if (line.startsWith('@ ')) {
      const m = /^@ ([\w-]+): (.+)$/.exec(line) ?? fail(`ligação ilegível: ${line}`);
      if (points[m[1]]) fail(`regra repetida: ${m[1]}`);
      const p = points[m[1]] = {tables: []};
      for (const w of m[2].split(/\s+/)) {
        if (w === '-forma') { p.noForma = true; continue; }
        const [id, ...hl] = w.split('.');
        const t = {id};
        for (const h of hl) t[h[0] === 'c' ? 'col' : 'row'] = Number(h.slice(1));
        p.tables.push(t);
        links.push([t, fail]);
      }
    } else if (!cur) fail('linha fora de tabela');
    else if (line.startsWith('>')) cur.note = line.slice(1).trim();
    else if (line.startsWith('=')) cur.head = cells(line.slice(1).trim().replace(/^\|/, ' |'));
    else {
      const row = cells(line);
      if (row.length !== cur.head.length || row.some(c => !c)) fail(`linha torta em ${cur.id}: ${line}`);
      cur.rows.push(row);
    }
  });
  for (const [t, fail] of links) {
    const tab = tables[t.id] ?? fail(`tabela inexistente: ${t.id}`);
    if (t.col !== undefined && !(t.col >= 1 && t.col < tab.head.length)) fail(`coluna ${t.col} fora de ${t.id}`);
    if (t.row !== undefined && !(t.row >= 1 && t.row <= tab.rows.length)) fail(`linha ${t.row} fora de ${t.id}`);
  }
  for (const t of Object.values(tables)) delete t.id;
  return {tables, points};
}
