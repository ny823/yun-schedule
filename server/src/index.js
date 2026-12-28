import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import { startScheduler } from './scheduler.js';
import { requireAuth } from './auth.js';
import { db } from './db.js';
import authRoutes from './routes/auth.js';
import todoRoutes from './routes/todos.js';
import reminderRoutes from './routes/reminders.js';
import settingsRoutes from './routes/settings.js';

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true, time: Date.now() }));

// 客户端版本信息：发布新安装包时更新 version.json 即可（无需改代码）
const DEFAULT_VERSION = {
  android: { version: '1.6', versionCode: 4, url: 'http://42.121.218.229/yunricheng.apk' },
  windows: { version: '1.6.0', url: 'http://42.121.218.229/yunricheng-setup.exe' },
};
app.get('/api/version', (req, res) => {
  let info = DEFAULT_VERSION;
  try {
    const raw = fs.readFileSync('/opt/todo-reminder/version.json', 'utf8');
    info = { ...DEFAULT_VERSION, ...JSON.parse(raw) };
  } catch {
    /* 使用默认值 */
  }
  res.json(info);
});

// 用户确认某版本后记录，避免同一版本反复弹更新提示
app.put('/api/version/ack', requireAuth, (req, res) => {
  const version = String(req.body?.version || '').slice(0, 20);
  db.prepare(`
    INSERT INTO settings (user_id, ack_version) VALUES (?, ?)
    ON CONFLICT(user_id) DO UPDATE SET ack_version = excluded.ack_version
  `).run(req.uid, version);
  res.json({ ok: true });
});
app.use('/api/auth', authRoutes);
app.use('/api/todos', todoRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/settings', settingsRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: '接口不存在' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: '服务器内部错误' });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () => {
  console.log(`[todo-reminder] api listening on 127.0.0.1:${port}`);
});
startScheduler();
