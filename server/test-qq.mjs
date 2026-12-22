import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync('/var/lib/todo-reminder/app.db', { readOnly: true });
const row = db
  .prepare("SELECT pushplus_token FROM settings WHERE pushplus_mode = 'qq' AND pushplus_token <> ''")
  .get();
if (!row) {
  console.log('no qq user configured');
  process.exit(0);
}
const token = row.pushplus_token;

// 模拟真实提醒消息，验证新格式
const variants = [
  {
    title: '日程提醒：写周报',
    desp: '时间：2026-12-21 18:00 周一\n\n备注：本周工作总结',
  },
  {
    title: '日程提醒：背单词',
    desp: '时间：2026-12-22 07:30 周二\n\n备注：',
  },
];

for (let i = 0; i < variants.length; i++) {
  const { title, desp } = variants[i];
  const lines = desp.split('\n').map((l) => l.trim()).filter(Boolean);
  const timePart = (lines.find((l) => l.startsWith('时间：')) || '').replace('时间：', '');
  const notePart = (lines.find((l) => l.startsWith('备注：')) || '').replace('备注：', '');
  const m = timePart.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})/);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
  const shortTime = m
    ? `${m[1]}-${m[2]}-${m[3]}` === today
      ? m[4]
      : `${Number(m[2])}月${Number(m[3])}日`
    : '';
  const name = title.replace(/^日程提醒：/, '');
  let full = `${name}${shortTime}`;
  if (notePart) full += ` 备注：${notePart}`;
  full = full.slice(0, 100);

  const res = await fetch('https://www.pushplus.plus/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, title: full, content: desp, channel: 'qq', template: 'txt' }),
  });
  const data = await res.json();
  console.log(`variant ${i + 1} title=「${full}」:`, data.code);
  await new Promise((r) => setTimeout(r, 2000));
}
db.close();
