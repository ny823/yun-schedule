import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { REPEAT_TYPES, advanceDue } from '../recurrence.js';

const router = Router();
router.use(requireAuth);

const PRIORITIES = ['none', 'low', 'medium', 'high'];

const MAX_EXTRA_TIMES = 20;

function parseExtraTimes(r) {
  let list = [];
  try {
    list = JSON.parse(r.extra_times || '[]');
  } catch {
    list = [];
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((e) => e && Number.isFinite(Number(e.t)) && Number(e.t) > 0)
    .map((e) => ({ t: Number(e.t), done: !!e.done }));
}

function rowToTodo(r) {
  return {
    id: r.id,
    title: r.title,
    note: r.note,
    dueAt: r.due_at,
    remindMinutes: r.remind_minutes,
    repeat: r.repeat_type,
    priority: r.priority,
    completed: !!r.completed,
    completedAt: r.completed_at,
    extraTimes: parseExtraTimes(r),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function parseExtraTimesInput(input) {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, MAX_EXTRA_TIMES)
    .map((x) => Number(x))
    .filter((t) => Number.isFinite(t) && t > 0)
    .map((t) => ({ t, done: false }));
}

function parseTodoInput(body) {
  const title = String(body?.title || '').trim();
  if (!title) return { error: '标题不能为空' };
  if (title.length > 200) return { error: '标题不能超过200字' };
  const note = String(body?.note || '').slice(0, 2000);
  let dueAt = null;
  if (body?.dueAt != null && body.dueAt !== '') {
    const ts = new Date(body.dueAt).getTime();
    if (!Number.isFinite(ts)) return { error: '日期格式不正确' };
    dueAt = ts;
  }
  const remindMinutes = Math.min(1440, Math.max(0, Math.round(Number(body?.remindMinutes) || 0)));
  const repeat = REPEAT_TYPES.includes(body?.repeat) ? body.repeat : 'none';
  const priority = PRIORITIES.includes(body?.priority) ? body.priority : 'none';
  const extraTimes = parseExtraTimesInput(body?.extraTimes);
  return {
    title,
    note,
    dueAt,
    remindMinutes,
    // 无日期的任务不支持重复
    repeat: dueAt ? repeat : 'none',
    priority,
    extraTimes,
  };
}

router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM todos WHERE user_id = ?
    ORDER BY due_at IS NULL ASC, due_at ASC, id ASC
  `).all(req.uid);
  res.json(rows.map(rowToTodo));
});

router.post('/', (req, res) => {
  const input = parseTodoInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  const now = Date.now();
  const info = db.prepare(`
    INSERT INTO todos (user_id, title, note, due_at, remind_minutes, repeat_type, priority, completed, extra_times, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(req.uid, input.title, input.note, input.dueAt, input.remindMinutes, input.repeat, input.priority, JSON.stringify(input.extraTimes), now, now);
  const row = db.prepare('SELECT * FROM todos WHERE id = ?').get(info.lastInsertRowid);
  res.json(rowToTodo(row));
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM todos WHERE id = ? AND user_id = ?').get(id, req.uid);
  if (!existing) return res.status(404).json({ error: '待办不存在' });
  const input = parseTodoInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  db.prepare(`
    UPDATE todos SET title = ?, note = ?, due_at = ?, remind_minutes = ?, repeat_type = ?, priority = ?, pushed_at = NULL, extra_times = ?, updated_at = ?
    WHERE id = ?
  `).run(input.title, input.note, input.dueAt, input.remindMinutes, input.repeat, input.priority, JSON.stringify(input.extraTimes), Date.now(), id);
  const row = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
  res.json(rowToTodo(row));
});

router.put('/:id/complete', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM todos WHERE id = ? AND user_id = ?').get(id, req.uid);
  if (!row) return res.status(404).json({ error: '待办不存在' });
  const completed = !!req.body?.completed;
  const time = Number(req.body?.time) || null;
  const now = Date.now();

  if (time) {
    // 完成某个附加时间点
    let extras = [];
    try {
      extras = JSON.parse(row.extra_times || '[]');
    } catch {
      extras = [];
    }
    const idx = extras.findIndex((e) => Number(e.t) === time);
    if (idx < 0) return res.status(404).json({ error: '该时间点不存在' });
    extras[idx].done = completed ? 1 : 0;
    db.prepare('UPDATE todos SET extra_times = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(extras), now, id);
  } else if (completed) {
    if (row.repeat_type !== 'none') {
      const next = advanceDue(row.due_at ?? now, row.repeat_type);
      db.prepare('UPDATE todos SET due_at = ?, pushed_at = NULL, completed = 0, completed_at = NULL, updated_at = ? WHERE id = ?')
        .run(next, now, id);
    } else {
      db.prepare('UPDATE todos SET completed = 1, completed_at = ?, updated_at = ? WHERE id = ?')
        .run(now, now, id);
    }
  } else {
    db.prepare('UPDATE todos SET completed = 0, completed_at = NULL, updated_at = ? WHERE id = ?')
      .run(now, id);
  }
  const updated = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
  res.json(rowToTodo(updated));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM todos WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.uid);
  if (!info.changes) return res.status(404).json({ error: '待办不存在' });
  res.json({ ok: true });
});

export default router;
