// D1 de mentira sobre o SQLite embutido no Node, com a mesma interface que o Worker usa.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

class Stmt {
  constructor(db, sql, args = []) { this.db = db; this.sql = sql; this.args = args; }
  bind(...args) { return new Stmt(this.db, this.sql, args); }
  async first() { return this.db.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return {results: this.db.prepare(this.sql).all(...this.args)}; }
  async run() { const r = this.db.prepare(this.sql).run(...this.args); return {meta: {changes: Number(r.changes)}}; }
}

export function fakeD1() {
  const db = new DatabaseSync(':memory:');
  for (const m of ['0001_init.sql', '0002_limites.sql']) db.exec(readFileSync(new URL('../migrations/' + m, import.meta.url), 'utf8'));
  return {
    prepare: sql => new Stmt(db, sql),
    async batch(stmts) { const out = []; for (const s of stmts) out.push(await s.run()); return out; },
  };
}
