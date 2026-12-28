import type { DueReminder } from './types';
import { fmtTime } from './time';

let audioCtx: AudioContext | null = null;

export function beep() {
  try {
    audioCtx = audioCtx || new AudioContext();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const play = (freq: number, start: number, dur: number) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + start + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + start);
      osc.stop(audioCtx.currentTime + start + dur + 0.05);
    };
    play(880, 0, 0.18);
    play(1174.66, 0.22, 0.28);
  } catch {
    /* 忽略音频错误 */
  }
}

export function isNativePlatform(): boolean {
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  return !!w.Capacitor && typeof w.Capacitor.isNativePlatform === 'function' && w.Capacitor.isNativePlatform();
}

export function canNotify(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted';
}

export async function requestNotifyPermission(): Promise<string> {
  if (isNativePlatform()) {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const p = await LocalNotifications.requestPermissions();
      return p.display;
    } catch {
      return 'unsupported';
    }
  }
  if (!('Notification' in window)) return 'unsupported';
  return Notification.requestPermission();
}

export async function getNativeNotifyPermission(): Promise<string> {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const p = await LocalNotifications.checkPermissions();
    return p.display;
  } catch {
    return 'unsupported';
  }
}

async function nativeNotify(id: number, title: string, body: string) {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  await LocalNotifications.schedule({
    notifications: [{ id: (id % 100000) + 1, title, body, schedule: { at: new Date(Date.now() + 1000) } }],
  });
}

export async function notifyNow(title: string, body: string) {
  if (isNativePlatform()) {
    try {
      await nativeNotify(Date.now(), title, body);
    } catch {
      /* 忽略 */
    }
  } else if (canNotify()) {
    try {
      new Notification(title, { body });
    } catch {
      /* 忽略 */
    }
  }
}

const NOTIFIED_KEY = 'yrc_notified';

export async function fireReminders(items: DueReminder[], onToast: (msg: string) => void) {
  if (!items.length) return;
  let stored: Record<string, number> = {};
  try {
    stored = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}');
  } catch {
    /* ignore */
  }
  const now = Date.now();
  for (const k of Object.keys(stored)) {
    if (now - stored[k] > 86400000) delete stored[k];
  }
  let changed = false;
  let toastShown = false;
  for (const t of items) {
    const key = `${t.id}:${t.dueAt}`;
    if (stored[key]) continue;
    stored[key] = now;
    changed = true;
    const when = fmtTime(t.dueAt);
    const body = `${t.title} · ${when}`;
    if (isNativePlatform()) {
      try {
        await nativeNotify(t.id, '日程提醒', body);
      } catch {
        if (!toastShown) {
          onToast(`提醒：${body}`);
          beep();
          toastShown = true;
        }
      }
    } else if (canNotify()) {
      try {
        new Notification('日程提醒', { body, tag: key });
      } catch {
        if (!toastShown) {
          onToast(`提醒：${body}`);
          beep();
          toastShown = true;
        }
      }
    } else if (!toastShown) {
      onToast(`提醒：${body}`);
      beep();
      toastShown = true;
    }
  }
  if (changed) {
    try {
      const entries = Object.entries(stored).sort((a, b) => a[1] - b[1]);
      const keep = entries.length > 300 ? entries.slice(entries.length - 200) : entries;
      localStorage.setItem(NOTIFIED_KEY, JSON.stringify(Object.fromEntries(keep)));
    } catch {
      /* ignore */
    }
  }
}
