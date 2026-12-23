import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';

const router = Router();
router.use(requireAuth);

// 返回当前处于提醒窗口内的待办（供客户端弹出通知）
// since: 可选，放宽窗口起点（毫秒），供安卓后台轮询补发最近错过的提醒
router.get('/due', (req, res) => {
  const now = Date.now();
  const since = Math.min(30 * 60 * 1000, Math.max(0, Number(req.query.since) || 0));
  const rows = db.prepare(`
    SELECT id, title, note, due_at, remind_minutes, priority, extra_times
    FROM todos
    WHERE user_id = ? AND completed = 0
      AND (
        (due_at IS NOT NULL AND due_at - remind_minutes * 60000 <= ? AND due_at + 10 * 60000 >= ?)
        OR extra_times != '[]'
      )
  `).all(req.uid, now, now - since);
  const results = [];
  for (const r of rows) {
    if (r.due_at != null && r.due_at - r.remind_minutes * 60000 <= now && r.due_at + 10 * 60000 >= now - since) {
      results.push({
        id: r.id,
        title: r.title,
        note: r.note,
        dueAt: r.due_at,
        remindMinutes: r.remind_minutes,
        priority: r.priority,
      });
    }
    let extras = [];
    try {
      extras = JSON.parse(r.extra_times || '[]');
    } catch {
      extras = [];
    }
    for (const e of extras) {
      if (!e || e.done) continue;
      const t = Number(e.t);
      if (t - r.remind_minutes * 60000 <= now && t + 10 * 60000 >= now - since) {
        results.push({
          id: r.id,
          title: r.title,
          note: r.note,
          dueAt: t,
          remindMinutes: r.remind_minutes,
          priority: r.priority,
        });
      }
    }
  }
  res.json(results);
});

export default router;
