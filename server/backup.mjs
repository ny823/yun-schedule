import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const src = process.env.DB_PATH || '/var/lib/todo-reminder/app.db';
const dir = path.join(path.dirname(src), 'backups');
fs.mkdirSync(dir, { recursive: true });
const dest = path.join(dir, `app-${new Date().toISOString().slice(0, 10)}.db`);

// VACUUM INTO 生成一份一致性的数据库快照（WAL 模式下安全）
const db = new DatabaseSync(src);
try {
  db.exec(`VACUUM INTO '${dest}'`);
  console.log('[backup]', dest);
} finally {
  db.close();
}

const now = Date.now();
for (const f of fs.readdirSync(dir)) {
  if (!f.startsWith('app-') || !f.endsWith('.db')) continue;
  const p = path.join(dir, f);
  if (now - fs.statSync(p).mtimeMs > 30 * 86400000) {
    fs.rmSync(p);
    console.log('[backup] removed old', f);
  }
}
