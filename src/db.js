const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'encaixa.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    senha_hash TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('freelancer', 'empresa')),
    nome TEXT NOT NULL DEFAULT '',
    sobrenome TEXT NOT NULL DEFAULT '',
    cpf TEXT UNIQUE,
    idade INTEGER,
    endereco TEXT DEFAULT '',
    numero TEXT DEFAULT '',
    lgpd_aceito INTEGER NOT NULL DEFAULT 0,
    lgpd_aceito_em INTEGER,
    criado_em INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS freelancer_perfis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nome TEXT NOT NULL,
    area TEXT NOT NULL,
    descricao TEXT DEFAULT '',
    habilidades TEXT DEFAULT '',
    experiencias TEXT DEFAULT '',
    carga_horaria TEXT DEFAULT '',
    cidade TEXT DEFAULT '',
    contato TEXT NOT NULL,
    foto TEXT DEFAULT NULL,
    instagram TEXT DEFAULT '',
    linkedin TEXT DEFAULT '',
    ativo INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS empresa_perfis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nome TEXT NOT NULL,
    setor TEXT NOT NULL,
    cargo TEXT DEFAULT '',
    descricao TEXT DEFAULT '',
    habilidades_busca TEXT DEFAULT '',
    cidade TEXT DEFAULT '',
    contato TEXT NOT NULL,
    instagram TEXT DEFAULT '',
    linkedin TEXT DEFAULT '',
    ativo INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS empresa_fotos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    empresa_perfil_id INTEGER NOT NULL REFERENCES empresa_perfis(id) ON DELETE CASCADE,
    arquivo TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS interesses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    freelancer_perfil_id INTEGER NOT NULL REFERENCES freelancer_perfis(id) ON DELETE CASCADE,
    empresa_perfil_id INTEGER NOT NULL REFERENCES empresa_perfis(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aceito', 'recusado')),
    criado_em INTEGER NOT NULL,
    atualizado_em INTEGER NOT NULL,
    UNIQUE(freelancer_perfil_id, empresa_perfil_id)
  );
`);

// Migração defensiva: garante as colunas novas mesmo se o banco já existia
function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
  if (!cols.includes(column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
ensureColumn('users', 'nome', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'sobrenome', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'cpf', 'TEXT');
ensureColumn('users', 'idade', 'INTEGER');
ensureColumn('users', 'endereco', "TEXT DEFAULT ''");
ensureColumn('users', 'numero', "TEXT DEFAULT ''");
ensureColumn('users', 'lgpd_aceito', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'lgpd_aceito_em', 'INTEGER');
ensureColumn('freelancer_perfis', 'experiencias', "TEXT DEFAULT ''");
ensureColumn('freelancer_perfis', 'carga_horaria', "TEXT DEFAULT ''");
ensureColumn('freelancer_perfis', 'ativo', 'INTEGER NOT NULL DEFAULT 1');
ensureColumn('empresa_perfis', 'cargo', "TEXT DEFAULT ''");
ensureColumn('empresa_perfis', 'ativo', 'INTEGER NOT NULL DEFAULT 1');

module.exports = db;
