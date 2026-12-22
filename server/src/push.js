import crypto from 'node:crypto';

export async function sendServerChan(key, title, desp) {
  const res = await fetch(`https://sctapi.ftqq.com/${encodeURIComponent(key)}.send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: String(title).slice(0, 32),
      desp: String(desp).slice(0, 4000),
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.code !== 0) {
    const msg = typeof data.message === 'string' ? data.message : `Server酱返回错误 (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

export async function sendQiwei(webhook, title, desp) {
  const content = `**${title}**\n> ${String(desp).replace(/\n/g, '\n> ')}`;
  const res = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      msgtype: 'markdown',
      markdown: { content: content.slice(0, 4000) },
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (data.errcode !== 0) {
    const msg = typeof data.errmsg === 'string' ? data.errmsg : `企业微信返回错误 (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

// QQ 免费版预览只显示标题前约6个字，生成最优先展示任务名和时间的短标题
function qqShortTime(timeStr) {
  const m = String(timeStr).match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})/);
  if (!m) return '';
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
  if (`${m[1]}-${m[2]}-${m[3]}` === today) return m[4];
  return `${Number(m[2])}月${Number(m[3])}日`;
}

export async function sendPushPlus(token, title, desp, mode = 'wechat') {
  const modes = {
    wechat: ['wechat'],
    clawbot: ['clawbot'],
    qq: ['qq'],
    wechat_sms: ['wechat', 'sms'],
    wechat_voice: ['wechat', 'voice'],
  };
  const channels = modes[mode] || ['wechat'];
  let lastData = null;
  for (const channel of channels) {
    const body = {
      token,
      title: String(title).slice(0, 100),
      channel,
    };
    if (channel === 'qq') {
      // QQ免费版只展示标题前几个字，把任务名+时间放最前，备注拼后面（点详情可见全文）
      const lines = String(desp).split('\n').map((l) => l.trim()).filter(Boolean);
      const timePart = (lines.find((l) => l.startsWith('时间：')) || '').replace('时间：', '');
      const notePart = (lines.find((l) => l.startsWith('备注：')) || '').replace('备注：', '');
      const name = String(title).replace(/^日程提醒：/, '');
      let full = `${name}${qqShortTime(timePart)}`;
      if (notePart) full += ` 备注：${notePart}`;
      body.title = full.slice(0, 100);
      body.content = String(desp).slice(0, 4000);
      body.template = 'txt';
    } else if (channel !== 'sms') {
      body.content = String(desp).slice(0, 4000);
      body.template = channel === 'clawbot' ? 'txt' : 'markdown';
    }
    const res = await fetch('https://www.pushplus.plus/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    lastData = data;
    if (data.code !== 200) {
      const channelLabel =
        channel === 'sms' ? '短信' : channel === 'voice' ? '语音' : channel === 'clawbot' ? 'ClawBot' : channel === 'qq' ? 'QQ机器人' : '微信';
      const msg = typeof data.msg === 'string' ? data.msg : `PushPlus返回错误 (${res.status})`;
      throw new Error(`${channelLabel}渠道：${msg}`);
    }
  }
  return lastData;
}

export async function sendDingtalk(webhook, secret, title, desp) {
  let url = webhook;
  if (secret) {
    const ts = Date.now();
    const sign = crypto.createHmac('sha256', secret).update(`${ts}\n${secret}`).digest('base64');
    url += `&timestamp=${ts}&sign=${encodeURIComponent(sign)}`;
  }
  const text = `### ${title}\n${String(desp).split('\n').map((l) => `- ${l}`).join('\n')}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      msgtype: 'markdown',
      markdown: { title: String(title).slice(0, 32), text: text.slice(0, 4000) },
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (data.errcode !== 0) {
    const msg = typeof data.errmsg === 'string' ? data.errmsg : `钉钉返回错误 (${res.status})`;
    throw new Error(msg);
  }
  return data;
}
