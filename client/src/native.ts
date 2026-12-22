import { isNativePlatform } from './notify';

interface ReminderPluginBridge {
  storeToken: (opts: { token: string }) => Promise<void>;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  getState: () => Promise<{ enabled: boolean; platform: string }>;
}

export function getReminderPlugin(): ReminderPluginBridge | null {
  if (!isNativePlatform()) return null;
  const w = window as unknown as { Capacitor?: { getPlugin?: (n: string) => unknown } };
  if (!w.Capacitor || typeof w.Capacitor.getPlugin !== 'function') return null;
  return w.Capacitor.getPlugin('ReminderPlugin') as ReminderPluginBridge;
}

export async function setupNativeReminders(token: string): Promise<void> {
  const plugin = getReminderPlugin();
  if (!plugin) return;
  try {
    await plugin.storeToken({ token });
    await plugin.start();
  } catch {
    /* 插件不可用时忽略（如网页版） */
  }
}

export async function getNativeReminderState(): Promise<{ enabled: boolean } | null> {
  const plugin = getReminderPlugin();
  if (!plugin) return null;
  try {
    return await plugin.getState();
  } catch {
    return null;
  }
}

export async function setNativeReminderEnabled(enabled: boolean): Promise<void> {
  const plugin = getReminderPlugin();
  if (!plugin) return;
  if (enabled) await plugin.start();
  else await plugin.stop();
}
