const TZ = 'Asia/Shanghai';

export const REPEAT_TYPES = ['none', 'daily', 'weekly', 'monthly', 'yearly'];

const partFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function partsInTZ(ts) {
  const p = {};
  for (const { type, value } of partFmt.formatToParts(new Date(ts))) {
    p[type] = Number(value);
  }
  return { y: p.year, m: p.month, d: p.day, hh: p.hour, mm: p.minute };
}

// 构造一个"在指定时区为 y-m-d hh:mm"的时间戳
function tsInTZ(y, m, d, hh, mm) {
  const guess = Date.UTC(y, m - 1, d, hh, mm, 0);
  const p = partsInTZ(guess);
  const offset = guess - Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, 0);
  return guess + offset;
}

function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function advanceDue(dueAt, repeatType) {
  if (!dueAt || !REPEAT_TYPES.includes(repeatType) || repeatType === 'none') return null;
  const p = partsInTZ(dueAt);
  let y = p.y;
  let m = p.m;
  let d = p.d;
  if (repeatType === 'daily') d += 1;
  else if (repeatType === 'weekly') d += 7;
  else if (repeatType === 'monthly') {
    m += 1;
    d = Math.min(d, daysInMonth(y, m));
  } else if (repeatType === 'yearly') {
    y += 1;
    d = Math.min(d, daysInMonth(y, m));
  } else {
    return null;
  }
  const next = tsInTZ(y, m, d, p.hh, p.mm);
  if (next <= dueAt) return advanceDue(next, repeatType);
  return next;
}

export function fmtDateTime(ts) {
  const p = partsInTZ(ts);
  const wd = ['日', '一', '二', '三', '四', '五', '六'][new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()];
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')} ${String(p.hh).padStart(2, '0')}:${String(p.mm).padStart(2, '0')} 周${wd}`;
}
