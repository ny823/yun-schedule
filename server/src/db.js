import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dbPath = process.env.DB_PATH || path.join(process.cwd(), 'data', 'app.db');
if (dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS todos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  due_at INTEGER,
  remind_minutes INTEGER NOT NULL DEFAULT 10,
  repeat_type TEXT NOT NULL DEFAULT 'none',
  priority TEXT NOT NULL DEFAULT 'none',
  completed INTEGER NOT NULL DEFAULT 0,
  completed_at INTEGER,
  pushed_at INTEGER,
  extra_times TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_todos_user ON todos(user_id);

CREATE TABLE IF NOT EXISTS settings (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  serverchan_key TEXT NOT NULL DEFAULT '',
  qiwei_webhook TEXT NOT NULL DEFAULT '',
  pushplus_token TEXT NOT NULL DEFAULT '',
  pushplus_mode TEXT NOT NULL DEFAULT 'wechat',
  dingtalk_webhook TEXT NOT NULL DEFAULT '',
  dingtalk_secret TEXT NOT NULL DEFAULT '',
  theme TEXT NOT NULL DEFAULT 'default',
  font TEXT NOT NULL DEFAULT 'default',
  ack_version TEXT NOT NULL DEFAULT ''
);
`);

// 迁移：老库补充新增列
const settingsCols = db.prepare('PRAGMA table_info(settings)').all();
const colNames = new Set(settingsCols.map((c) => c.name));
const newCols = [
  ['qiwei_webhook', "TEXT NOT NULL DEFAULT ''"],
  ['pushplus_token', "TEXT NOT NULL DEFAULT ''"],
  ['pushplus_mode', "TEXT NOT NULL DEFAULT 'wechat'"],
  ['dingtalk_webhook', "TEXT NOT NULL DEFAULT ''"],
  ['dingtalk_secret', "TEXT NOT NULL DEFAULT ''"],
  ['theme', "TEXT NOT NULL DEFAULT 'default'"],
  ['font', "TEXT NOT NULL DEFAULT 'default'"],
  ['ack_version', "TEXT NOT NULL DEFAULT ''"],
];
for (const [name, def] of newCols) {
  if (!colNames.has(name)) db.exec(`ALTER TABLE settings ADD COLUMN ${name} ${def}`);
}

// 迁移：users 表补充 avatar 列
const userCols = db.prepare('PRAGMA table_info(users)').all();
if (!userCols.some((c) => c.name === 'avatar')) {
  db.exec("ALTER TABLE users ADD COLUMN avatar TEXT NOT NULL DEFAULT ''");
}

// 迁移：todos 表补充 extra_times 列
const todoCols = db.prepare('PRAGMA table_info(todos)').all();
if (!todoCols.some((c) => c.name === 'extra_times')) {
  db.exec("ALTER TABLE todos ADD COLUMN extra_times TEXT NOT NULL DEFAULT '[]'");
}
