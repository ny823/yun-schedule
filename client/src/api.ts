import type { DueReminder, Todo, TodoInput, User } from './types';

const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '');
const TOKEN_KEY = 'yrc_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string | null) =>
  t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);

async function request<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new Error('网络连接失败，请检查网络');
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) throw new Error((data && data.error) || `请求失败 (${res.status})`);
  return data as T;
}

export interface VersionInfo {
  android: { version: string; versionCode: number; url: string };
  windows: { version: string; url: string };
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: { username, password } }),
  register: (username: string, password: string) =>
    request<{ token: string; user: User }>('/auth/register', { method: 'POST', body: { username, password } }),
  me: () => request<User>('/auth/me'),
  updateAvatar: (image: string) => request<{ ok: true; avatar: string }>('/auth/avatar', { method: 'PUT', body: { image } }),
  getTodos: () => request<Todo[]>('/todos'),
  createTodo: (input: TodoInput) => request<Todo>('/todos', { method: 'POST', body: input }),
  updateTodo: (id: number, input: TodoInput) => request<Todo>(`/todos/${id}`, { method: 'PUT', body: input }),
  completeTodo: (id: number, completed: boolean, time?: number) =>
    request<Todo>(`/todos/${id}/complete`, { method: 'PUT', body: { completed, time } }),
  deleteTodo: (id: number) => request<{ ok: true }>(`/todos/${id}`, { method: 'DELETE' }),
  dueReminders: () => request<DueReminder[]>('/reminders/due'),
  getSettings: () =>
    request<{
      serverchanKey: string;
      qiweiWebhook: string;
      pushplusToken: string;
      pushplusMode: string;
      dingtalkWebhook: string;
      dingtalkSecret: string;
      theme: string;
      font: string;
      ackVersion: string;
    }>('/settings'),
  saveSettings: (fields: {
    serverchanKey?: string;
    qiweiWebhook?: string;
    pushplusToken?: string;
    pushplusMode?: string;
    dingtalkWebhook?: string;
    dingtalkSecret?: string;
    theme?: string;
    font?: string;
  }) =>
    request<Record<string, string>>('/settings', {
      method: 'PUT',
      body: {
        serverchan_key: fields.serverchanKey,
        qiwei_webhook: fields.qiweiWebhook,
        pushplus_token: fields.pushplusToken,
        pushplus_mode: fields.pushplusMode,
        dingtalk_webhook: fields.dingtalkWebhook,
        dingtalk_secret: fields.dingtalkSecret,
        theme: fields.theme,
        font: fields.font,
      },
    }),
  testPush: (channel: 'serverchan' | 'qiwei' | 'pushplus' | 'dingtalk', mode?: string) =>
    request<{ ok: boolean; message: string }>('/settings/test', { method: 'POST', body: { channel, mode } }),
  getVersionInfo: () => request<VersionInfo>('/version'),
  ackVersion: (version: string) =>
    request<{ ok: true }>('/version/ack', { method: 'PUT', body: { version } }),
};
