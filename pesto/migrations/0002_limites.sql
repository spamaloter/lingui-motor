-- Revisão de 21/12: progresso sem rowid (metade das gravações) e contador de tentativas por IP/conta.
DROP TABLE IF EXISTS progress;
CREATE TABLE progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  qid TEXT NOT NULL,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (user_id, qid)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS attempts (
  key TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  reset INTEGER NOT NULL
) WITHOUT ROWID;
