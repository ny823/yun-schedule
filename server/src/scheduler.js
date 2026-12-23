import { db } from './db.js';
import { advanceDue, fmtDateTime } from './recurrence.js';
import { sendDingtalk, sendPushPlus, sendQiwei, sendServerChan } from './push.js';

// 超过该时长的过期任务不再补发微信推送（重复任务仍会滚动到未来）
const FIRE_WINDOW = 2 * 24 * 3600 * 1000;

function makeDesp(row, ts) {
  const lines = [`时间：${fmtDateTime(ts ?? row.due_at)}`];
  if (row.note) lines.push(`备注：${row.note}`);
  return lines.join('\n\n');
}

async function pushToChannels(row, title, desp) {
  const channels = [];
  if (row.serverchan_key) {
    channels.push({ name: 'serverchan', send: () => sendServerChan(row.serverchan_key, title, desp) });
  }
  if (row.qiwei_webhook) {
    channels.push({ name: 'qiwei', send: () => sendQiwei(row.qiwei_webhook, title, desp) });
  }
  if (row.pushplus_token) {
    channels.push({
      name: 'pushplus',
      send: () => sendPushPlus(row.pushplus_token, title, desp, row.pushplus_mode),
    });
  }
  if (row.dingtalk_webhook) {
    channels.push({
      name: 'dingtalk',
      send: () => sendDingtalk(row.dingtalk_webhook, row.dingtalk_secret, title, desp),
    });
  }
  for (const ch of channels) {
    try {
      await ch.send();
    } catch (e) {
      console.error(`[push][${ch.name}] todo=${row.id}: ${e.message}`);
    }
  }
}

async function tick() {
  const now = Date.now();
  const rows = db.prepare(`
    SELECT t.id, t.title, t.note, t.due_at, t.remind_minutes, t.repeat_type, t.extra_times,
           s.serverchan_key, s.qiwei_webhook, s.pushplus_token, s.pushplus_mode,
           s.dingtalk_webhook, s.dingtalk_secret
    FROM todos t
    LEFT JOIN settings s ON s.user_id = t.user_id
    WHERE t.completed = 0 AND t.pushed_at IS NULL AND t.due_at IS NOT NULL
      AND t.due_at - t.remind_minutes * 60000 <= ?
  `).all(now);

  for (const row of rows) {
    const fireAt = row.due_at - row.remind_minutes * 60000;

    if (row.repeat_type !== 'none') {
      // 重复任务：滚动到下一个未来的时间点
      let cur = row.due_at;
      let next;
      for (let i = 0; i < 60; i++) {
        next = advanceDue(cur, row.repeat_type);
        if (!next || next > now) break;
        cur = next;
      }
      const newDue = next && next > now ? next : cur;
      db.prepare('UPDATE todos SET due_at = ?, pushed_at = NULL WHERE id = ?').run(newDue, row.id);
    } else {
      db.prepare('UPDATE todos SET pushed_at = ? WHERE id = ?').run(now, row.id);
    }

    if (fireAt <= now && now - fireAt <= FIRE_WINDOW) {
      const title = `日程提醒：${row.title}`;
      await pushToChannels(row, title, makeDesp(row));
    }

    // 附加时间点：每个独立触发一次提醒，独立标记
    let extras = [];
    try {
      extras = JSON.parse(row.extra_times || '[]');
    } catch {
      extras = [];
    }
    let extrasChanged = false;
    for (const e of extras) {
      if (!e || e.done || e.pushed) continue;
      const eFireAt = Number(e.t) - row.remind_minutes * 60000;
      if (eFireAt > now) continue;
      e.pushed = 1;
      extrasChanged = true;
      if (now - eFireAt <= FIRE_WINDOW) {
        await pushToChannels(row, `日程提醒：${row.title}`, makeDesp(row, Number(e.t)));
      }
    }
    if (extrasChanged) {
      db.prepare('UPDATE todos SET extra_times = ? WHERE id = ?').run(JSON.stringify(extras), row.id);
    }
  }
}

export function startScheduler() {
  setInterval(() => {
    tick().catch((e) => console.error('[scheduler]', e));
  }, 30_000);
  // 启动时立即跑一次，处理停机期间错过的提醒
  tick().catch((e) => console.error('[scheduler]', e));
}
