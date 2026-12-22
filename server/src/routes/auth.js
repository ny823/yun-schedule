import { Router } from 'express';
import { db } from '../db.js';
import { hashPassword, verifyPassword, signToken, requireAuth } from '../auth.js';

const router = Router();

const USERNAME_RE = /^[\w\u4e00-\u9fa5-]{2,20}$/;

// 简易内存限流：同一 IP 每分钟最多 30 次认证请求
const attempts = new Map();
function rateLimit(req, res, next) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const rec = attempts.get(key);
  if (rec && rec.reset > now) {
    if (rec.count >= 30) return res.status(429).json({ error: '尝试过于频繁，请稍后再试' });
    rec.count += 1;
  } else {
    attempts.set(key, { count: 1, reset: now + 60_000 });
    if (attempts.size > 5000) {
      for (const [k, v] of attempts) if (v.reset <= now) attempts.delete(k);
    }
  }
  next();
}

router.post('/register', rateLimit, (req, res) => {
  const body = req.body || {};
  const username = String(body.username || '').trim();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({ error: '用户名需为2-20位的字母、数字、中文、下划线或连字符' });
  }
  if (password.length < 6 || password.length > 64) {
    return res.status(400).json({ error: '密码长度需为6-64位' });
  }
  try {
    const info = db.prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)')
      .run(username, hashPassword(password), Date.now());
    const user = { id: Number(info.lastInsertRowid), username, avatar: '' };
    res.json({ token: signToken(user), user });
  } catch (e) {
    if (/UNIQUE/i.test(String(e.message))) {
      return res.status(409).json({ error: '用户名已被注册' });
    }
    throw e;
  }
});

router.post('/login', rateLimit, (req, res) => {
  const body = req.body || {};
  const username = String(body.username || '').trim();
  const password = typeof body.password === 'string' ? body.password : '';
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: '用户名或密码不正确' });
  }
  const user = { id: row.id, username: row.username, avatar: row.avatar || '' };
  res.json({ token: signToken(user), user });
});

router.get('/me', requireAuth, (req, res) => {
  const row = db.prepare('SELECT id, username, avatar FROM users WHERE id = ?').get(req.uid);
  if (!row) return res.status(401).json({ error: '账号不存在' });
  res.json({ id: row.id, username: row.username, avatar: row.avatar || '' });
});

router.put('/avatar', requireAuth, (req, res) => {
  const dataUrl = String(req.body?.image || '');
  const m = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
  if (!m) return res.status(400).json({ error: '图片格式不正确' });
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 300 * 1024) return res.status(400).json({ error: '图片不能超过300KB' });
  db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(dataUrl, req.uid);
  res.json({ ok: true, avatar: dataUrl });
});

export default router;
