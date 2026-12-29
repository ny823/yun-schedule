import { useEffect, useState } from 'react';
import { api } from '../api';
import {
  getNativeNotifyPermission,
  isNativePlatform,
  requestNotifyPermission,
} from '../notify';
import { getNativeReminderState, setNativeReminderEnabled } from '../native';
import { applyFont, applyTheme, FONTS, THEMES } from '../theme';
import { ArrowLeft, Bell, BellRing, Eye, EyeOff, Palette, Send, Type } from 'lucide-react';

interface Props {
  showToast: (m: string) => void;
  onBack: () => void;
  onCheckUpdate: () => void;
}

interface Settings {
  serverchanKey: string;
  qiweiWebhook: string;
  pushplusToken: string;
  pushplusMode: string;
  dingtalkWebhook: string;
  dingtalkSecret: string;
  theme: string;
  font: string;
}

type Channel = 'pushplus' | 'dingtalk' | 'qiwei' | 'serverchan';

const PUSHPLUS_MODES = [
  { v: 'clawbot', label: '微信ClawBot（聊天直达，需定期互动）' },
  { v: 'qq', label: 'QQ机器人（聊天直达，无需定期互动）' },
  { v: 'wechat', label: '仅微信服务号（免费）' },
  { v: 'wechat_sms', label: '微信 + 短信（0.1元/条）' },
  { v: 'wechat_voice', label: '微信 + 语音电话' },
];

export default function SettingsView({ showToast, onBack, onCheckUpdate }: Props) {
  const [key, setKey] = useState('');
  const [webhook, setWebhook] = useState('');
  const [pushplus, setPushplus] = useState('');
  const [pushplusMode, setPushplusMode] = useState('wechat');
  const [dingWebhook, setDingWebhook] = useState('');
  const [dingSecret, setDingSecret] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bgReminder, setBgReminder] = useState(true);
  const [bgChecked, setBgChecked] = useState(false);
  const [themeKey, setThemeKey] = useState('default');
  const [fontKey, setFontKey] = useState('default');
  const [notifyState, setNotifyState] = useState('default');

  useEffect(() => {
    api.getSettings()
      .then((s: Settings) => {
        setKey(s.serverchanKey);
        setWebhook(s.qiweiWebhook);
        setPushplus(s.pushplusToken);
        setPushplusMode(s.pushplusMode || 'wechat');
        setDingWebhook(s.dingtalkWebhook);
        setDingSecret(s.dingtalkSecret);
        setThemeKey(s.theme || 'default');
        setFontKey(s.font || 'default');
        setLoaded(true);
      })
      .catch((e) => {
        showToast(e instanceof Error ? e.message : '加载失败');
        setLoaded(true);
      });
    void getNativeReminderState().then((s) => {
      if (s) {
        setBgReminder(s.enabled);
        setBgChecked(true);
      }
    });
    if (isNativePlatform()) {
      void getNativeNotifyPermission().then((p) => setNotifyState(p));
    } else if ('Notification' in window) {
      if (!window.isSecureContext) setNotifyState('unsupported');
      else setNotifyState(Notification.permission);
    } else {
      setNotifyState('unsupported');
    }
  }, [showToast]);

  const save = async () => {
    setBusy(true);
    try {
      await api.saveSettings({
        serverchanKey: key.trim(),
        qiweiWebhook: webhook.trim(),
        pushplusToken: pushplus.trim(),
        pushplusMode,
        dingtalkWebhook: dingWebhook.trim(),
        dingtalkSecret: dingSecret.trim(),
      });
      showToast('已保存');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  const test = async (channel: Channel) => {
    setBusy(true);
    try {
      const r = await api.testPush(channel, channel === 'pushplus' ? pushplusMode : undefined);
      showToast(r.message);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '发送失败');
    } finally {
      setBusy(false);
    }
  };

  const askNotify = async () => {
    if (isNativePlatform() && notifyState === 'denied') {
      showToast('请在手机系统设置中允许「云日程」发送通知');
      return;
    }
    const p = await requestNotifyPermission();
    setNotifyState(p);
    if (p === 'granted') showToast('通知权限已开启');
  };

  const toggleBg = async () => {
    const next = !bgReminder;
    setBgReminder(next);
    try {
      await setNativeReminderEnabled(next);
      showToast(next ? '后台提醒已开启' : '后台提醒已关闭');
    } catch {
      showToast('切换失败');
      setBgReminder(!next);
    }
  };

  const selectTheme = async (key: string) => {
    setThemeKey(key);
    applyTheme(key);
    try {
      await api.saveSettings({ theme: key });
      showToast('背景已切换');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败');
    }
  };

  const selectFont = async (key: string) => {
    setFontKey(key);
    applyFont(key);
    try {
      await api.saveSettings({ font: key });
      showToast('字体已切换');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败');
    }
  };

  const notifyLabel =
    notifyState === 'granted'
      ? '已开启'
      : notifyState === 'denied'
        ? '已关闭（去系统设置开启）'
        : notifyState === 'prompt'
          ? '未开启'
          : isNativePlatform()
            ? '加载中…'
            : '当前环境不支持（网页版需要 HTTPS）';

  return (
    <div className="settings-view">
      <header className="view-header settings-head">
        <button className="icon-btn" onClick={onBack} aria-label="返回">
          <ArrowLeft size={20} />
        </button>
        <h1>设置</h1>
        <span style={{ width: 30 }} />
      </header>

      <section className="card">
        <div className="card-head">
          <Type size={17} />
          <h3>字体</h3>
        </div>
        <p className="card-desc small">选择喜欢的字体，三端同步生效（使用设备自带字体）</p>
        <div className="font-row">
          {FONTS.map((f) => (
            <button
              key={f.key}
              className={`font-btn font-preview-${f.key} ${fontKey === f.key ? 'sel' : ''}`}
              onClick={() => selectFont(f.key)}
            >
              {f.sample}
              <span className="swatch-label">{f.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <Palette size={17} />
          <h3>页面背景</h3>
        </div>
        <p className="card-desc small">选择喜欢的配色，三端同步生效</p>
        <div className="theme-row">
          {THEMES.map((t) => (
            <button
              key={t.key}
              className={`theme-swatch ${themeKey === t.key ? 'sel' : ''}`}
              onClick={() => selectTheme(t.key)}
              title={t.label}
            >
              <span
                className="swatch"
                style={{
                  background: t.bg,
                  border: t.key === 'white' || (t.key === 'default' && themeKey !== 'dark') ? '1px solid #e3e6ee' : 'none',
                }}
              >
                <span className="swatch-inner" style={{ background: t.card }} />
              </span>
              <span className="swatch-label">{t.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <Send size={17} />
          <h3>PushPlus 推送（推荐）</h3>
        </div>
        <p className="card-desc">
          提醒从公众号「推送加」/QQ机器人/微信ClawBot 发到你的手机。前往
          <a href="https://www.pushplus.plus" target="_blank" rel="noreferrer" className="link">
            pushplus.plus
          </a>
          微信扫码登录，复制 token 粘贴到下面。
        </p>
        <div className="key-row">
          <input
            type="text"
            value={pushplus}
            onChange={(e) => setPushplus(e.target.value)}
            placeholder="粘贴 PushPlus token"
            disabled={!loaded}
          />
        </div>
        <label className="field">
          <span>提醒方式</span>
          <select value={pushplusMode} onChange={(e) => setPushplusMode(e.target.value)}>
            {PUSHPLUS_MODES.map((o) => (
              <option key={o.v} value={o.v}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {pushplusMode === 'clawbot' && (
          <p className="card-desc small">
            绑定方法：PushPlus 公众号/官网 →「个人中心」→「渠道配置」→ 选「微信ClawBot」→ 微信扫码绑定 →
            给「微信ClawBot」主动发一条消息完成激活。
            <br />
            微信官方限制：每下发10条消息后需主动给它发一条消息才能继续；24小时内也需互动一次（这是微信的限制，无法绕过）。
          </p>
        )}
        {pushplusMode === 'qq' && (
          <p className="card-desc small">
            绑定方法：PushPlus「个人中心」→「渠道配置」→「QQ机器人」→ 用 QQ 扫码添加机器人为好友即绑定
            （若已经是好友，复制页面上的绑定码私聊发给机器人）。
            <br />
            绑定后无需定期互动，每天最多 200 条。注意：QQ 官方对免费用户的消息预览只显示前 6 个字（已把任务名和时间放最前），
            备注全文需点消息里的链接查看；想要全文直接显示，可换用钉钉渠道或开通 PushPlus 会员。
          </p>
        )}
        {(pushplusMode === 'wechat_sms' || pushplusMode === 'wechat_voice') && (
          <p className="card-desc small">
            短信/语音需要在 PushPlus「个人资料」里绑定手机号并充值积分（短信0.1元/条，语音约0.2元/次）。
            短信内容为固定提示，收到后打开微信看详情即可。测试会真实扣费。
          </p>
        )}
        <div className="btn-row">
          <button className="btn-ghost" onClick={() => test('pushplus')} disabled={busy || !pushplus.trim()}>
            发送测试
          </button>
          <button className="btn-primary" onClick={save} disabled={busy || !loaded}>
            保存
          </button>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <Send size={17} />
          <h3>钉钉群机器人</h3>
        </div>
        <p className="card-desc">
          提醒直接发到你的钉钉群聊，内容完整显示。配置方法：
          <br />
          1. 钉钉建一个群 → 群设置 → 智能群助手 → 添加机器人 → 自定义
          <br />
          2. 安全设置选「自定义关键词」，关键词填：日程
          <br />
          3. 复制 webhook 地址粘贴到下面；如果选了「加签」方式，把 SEC 开头的密钥也填上
        </p>
        <div className="key-row">
          <input
            type="text"
            value={dingWebhook}
            onChange={(e) => setDingWebhook(e.target.value)}
            placeholder="钉钉机器人 webhook 地址"
            disabled={!loaded}
          />
        </div>
        <div className="key-row">
          <input
            type="password"
            value={dingSecret}
            onChange={(e) => setDingSecret(e.target.value)}
            placeholder="加签密钥（可选，SEC 开头）"
            disabled={!loaded}
          />
        </div>
        <div className="btn-row">
          <button className="btn-ghost" onClick={() => test('dingtalk')} disabled={busy || !dingWebhook.trim()}>
            发送测试
          </button>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <Send size={17} />
          <h3>企业微信群机器人</h3>
        </div>
        <p className="card-desc">
          注：企业微信已对新注册的免费企业关闭群机器人入口，仅付费认证企业可创建。如果你有认证企业，可在此配置；没有的话建议用上面的 PushPlus。
        </p>
        <div className="key-row">
          <input
            type="text"
            value={webhook}
            onChange={(e) => setWebhook(e.target.value)}
            placeholder="粘贴群机器人 webhook 地址"
            disabled={!loaded}
          />
        </div>
        <div className="btn-row">
          <button className="btn-ghost" onClick={() => test('qiwei')} disabled={busy || !webhook.trim()}>
            发送测试
          </button>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <Send size={17} />
          <h3>Server酱微信推送（备用）</h3>
        </div>
        <p className="card-desc">
          消息在微信「服务通知」里。前往
          <a href="https://sct.ftqq.com" target="_blank" rel="noreferrer" className="link">
            sct.ftqq.com
          </a>
          微信扫码登录获取 SendKey。以上通道可同时开启。
        </p>
        <div className="key-row">
          <input
            type={showKey ? 'text' : 'password'}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="粘贴 SendKey（以 SCT 开头）"
            disabled={!loaded}
          />
          <button className="icon-btn" onClick={() => setShowKey((v) => !v)} aria-label="显示或隐藏">
            {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <div className="btn-row">
          <button className="btn-ghost" onClick={() => test('serverchan')} disabled={busy || !key.trim()}>
            发送测试
          </button>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <BellRing size={17} />
          <h3>应用内通知</h3>
        </div>
        <p className="card-desc">
          应用打开时，到点会在本机弹出通知提醒。当前状态：
          <strong>{notifyLabel}</strong>
        </p>
        <div className="btn-row">
          <button
            className="btn-ghost"
            onClick={askNotify}
            disabled={notifyState === 'granted' || (!isNativePlatform() && notifyState === 'unsupported')}
          >
            <Bell size={14} />
            {notifyState === 'granted'
              ? '已授权'
              : notifyState === 'denied' && isNativePlatform()
                ? '去系统设置开启'
                : '开启通知'}
          </button>
        </div>
        {isNativePlatform() && (
          <p className="card-desc small">手机端通知由系统接管：APP 打开时即时提醒，APP 关闭后由后台提醒每 15 分钟检查一次</p>
        )}
        {!isNativePlatform() && notifyState === 'unsupported' && (
          <p className="card-desc small">网页版浏览器通知需要 HTTPS，当前为 HTTP 地址所以不可用；电脑桌面版和手机 APP 不受影响</p>
        )}
        {bgChecked && (
          <div className="btn-row bg-row">
            <span className="card-desc" style={{ margin: 0, alignSelf: 'center' }}>
              后台提醒（APP关闭后每15分钟检查，到点弹系统通知）
            </span>
            <button
              className={bgReminder ? 'btn-primary' : 'btn-ghost'}
              onClick={toggleBg}
              style={{ flexShrink: 0 }}
            >
              {bgReminder ? '已开启' : '已关闭'}
            </button>
          </div>
        )}
      </section>

      <section className="card about-card">
        <div className="card-head">
          <h3>关于</h3>
        </div>
        <p className="card-desc small">云日程 v1.11.0 · 多端同步 · 微信提醒</p>
        <div className="btn-row">
          <button className="btn-ghost small" onClick={onCheckUpdate}>
            检查更新
          </button>
        </div>
      </section>
    </div>
  );
}
