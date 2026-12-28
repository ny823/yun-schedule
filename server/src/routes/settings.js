import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { sendDingtalk, sendPushPlus, sendQiwei, sendServerChan } from '../push.js';

const router = Router();
router.use(requireAuth);

const QIWEI_RE = /^https:\/\/qyapi\.weixin\.qq\.com\/cgi-bin\/webhook\/send\?key=[A-Za-z0-9-]+$/;
const DINGTALK_RE = /^https:\/\/oapi\.dingtalk\.com\/robot\/send\?access_token=[A-Za-z0-9]+$/;
const PUSHPLUS_RE = /^[A-Za-z0-9]{16,64}$/;
const DINGTALK_SECRET_RE = /^SEC[a-zA-Z0-9]+$/;
const THEMES = ['default', 'white', 'warm', 'green', 'purple', 'dark', 'system'];
const FONTS = ['default', 'sans', 'serif', 'kai', 'round'];

function getSettings(uid) {
  const row = db.prepare(
    'SELECT serverchan_key, qiwei_webhook, pushplus_token, pushplus_mode, dingtalk_webhook, dingtalk_secret, theme, font, ack_version FROM settings WHERE user_id = ?',
  ).get(uid);
  return {
    serverchanKey: row ? row.serverchan_key : '',
    qiweiWebhook: row ? row.qiwei_webhook : '',
    pushplusToken: row ? row.pushplus_token : '',
    pushplusMode: row ? row.pushplus_mode : 'wechat',
    dingtalkWebhook: row ? row.dingtalk_webhook : '',
    dingtalkSecret: row ? row.dingtalk_secret : '',
    theme: row && THEMES.includes(row.theme) ? row.theme : 'default',
    font: row && FONTS.includes(row.font) ? row.font : 'default',
    ackVersion: row ? row.ack_version : '',
  };
}

function validateField(name, value) {
  const v = String(value || '').trim();
  switch (name) {
    case 'serverchan_key':
      if (v && !/^SCT[A-Za-z0-9]+$/i.test(v)) return { error: 'SendKey 格式不正确，应以 SCT 开头' };
      return { value: v };
    case 'qiwei_webhook':
      if (v && !QIWEI_RE.test(v)) return { error: '企业微信机器人 webhook 地址格式不正确' };
      return { value: v };
    case 'pushplus_token':
      if (v && !PUSHPLUS_RE.test(v)) return { error: 'PushPlus token 格式不正确' };
      return { value: v };
    case 'pushplus_mode':
      if (!['wechat', 'clawbot', 'qq', 'wechat_sms', 'wechat_voice'].includes(v)) {
        return { error: 'PushPlus 提醒方式不正确' };
      }
      return { value: v };
    case 'dingtalk_webhook':
      if (v && !DINGTALK_RE.test(v)) return { error: '钉钉机器人 webhook 地址格式不正确' };
      return { value: v };
    case 'dingtalk_secret':
      if (v && !DINGTALK_SECRET_RE.test(v)) return { error: '钉钉加签密钥格式不正确，应以 SEC 开头' };
      return { value: v };
    case 'theme':
      if (!THEMES.includes(v)) return { error: '背景主题不正确' };
      return { value: v };
    case 'font':
      if (!FONTS.includes(v)) return { error: '字体不正确' };
      return { value: v };
    default:
      return { error: '未知字段' };
  }
}

router.get('/', (req, res) => {
  res.json(getSettings(req.uid));
});

router.put('/', (req, res) => {
  const body = req.body || {};
  // 兼容客户端发送驼峰字段名的情况
  const aliases = {
    serverchanKey: 'serverchan_key',
    qiweiWebhook: 'qiwei_webhook',
    pushplusToken: 'pushplus_token',
    dingtalkWebhook: 'dingtalk_webhook',
    dingtalkSecret: 'dingtalk_secret',
  };
  for (const [camel, snake] of Object.entries(aliases)) {
    if (!(snake in body) && camel in body) body[snake] = body[camel];
  }
  const updates = {};
  for (const name of [
    'serverchan_key',
    'qiwei_webhook',
    'pushplus_token',
    'pushplus_mode',
    'dingtalk_webhook',
    'dingtalk_secret',
    'theme',
    'font',
  ]) {
    if (name in body) {
      const r = validateField(name, body[name]);
      if (r.error) return res.status(400).json({ error: r.error });
      updates[name] = r.value;
    }
  }
  const keys = Object.keys(updates);
  if (keys.length === 0) return res.status(400).json({ error: '没有可保存的内容' });
  const insertCols = ['user_id', ...keys];
  const setSql = keys.map((k) => `${k} = excluded.${k}`).join(', ');
  db.prepare(`
    INSERT INTO settings (${insertCols.join(', ')}) VALUES (${insertCols.map(() => '?').join(', ')})
    ON CONFLICT(user_id) DO UPDATE SET ${setSql}
  `).run(req.uid, ...keys.map((k) => updates[k]));
  res.json(getSettings(req.uid));
});

router.post('/test', async (req, res) => {
  const channel = req.body?.channel;
  const s = getSettings(req.uid);
  try {
    if (channel === 'qiwei') {
      if (!s.qiweiWebhook) return res.status(400).json({ error: '请先保存企业微信机器人 webhook' });
      await sendQiwei(s.qiweiWebhook, '测试提醒', '如果你收到这条消息，说明企业微信推送已配置成功！');
    } else if (channel === 'pushplus') {
      if (!s.pushplusToken) return res.status(400).json({ error: '请先保存 PushPlus token' });
      const mode = ['wechat', 'clawbot', 'qq', 'wechat_sms', 'wechat_voice'].includes(req.body?.mode)
        ? req.body.mode
        : s.pushplusMode;
      await sendPushPlus(s.pushplusToken, '测试提醒', '如果你收到这条消息，说明 PushPlus 推送已配置成功！', mode);
    } else if (channel === 'dingtalk') {
      if (!s.dingtalkWebhook) return res.status(400).json({ error: '请先保存钉钉机器人 webhook' });
      await sendDingtalk(s.dingtalkWebhook, s.dingtalkSecret, '测试提醒', '如果你收到这条消息，说明钉钉推送已配置成功！');
    } else {
      if (!s.serverchanKey) return res.status(400).json({ error: '请先保存 SendKey' });
      await sendServerChan(s.serverchanKey, '测试提醒', '如果你收到这条消息，说明微信推送已配置成功！');
    }
    res.json({ ok: true, message: '发送成功，请查收' });
  } catch (e) {
    res.json({ ok: false, message: `发送失败：${e.message}` });
  }
});

export default router;
