import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, CircleUser, Download, ListTodo, Plus, Sun, Timer, X } from 'lucide-react';
import type { Todo, User } from './types';
import { api, getToken, setToken } from './api';
import { fireReminders, isNativePlatform } from './notify';
import { getReminderPlugin, setupNativeReminders } from './native';
import { applyFont, applyTheme } from './theme';
import { burstConfetti } from './confetti';
import LoginView from './components/LoginView';
import TodayView from './components/TodayView';
import CalendarView from './components/CalendarView';
import AllView from './components/AllView';
import ProfileView from './components/ProfileView';
import SettingsView from './components/SettingsView';
import FocusView from './components/FocusView';
import TodoModal, { type ModalState } from './components/TodoModal';

type View = 'today' | 'calendar' | 'all' | 'focus' | 'profile' | 'settings';

interface UpdateInfo {
  version: string;
  url: string;
}

// 1.2 及更早的安装包没有原生版本读取接口，按 1.2 兜底
const LEGACY_NATIVE_VERSION = { android: '1.2', windows: '1.2.0' };

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x - y;
  }
  return 0;
}

// 兼容非安全环境（HTTP/Electron）的复制
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 走降级方案 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const NAV: { key: View; label: string; icon: typeof Sun }[] = [
  { key: 'today', label: '今日', icon: Sun },
  { key: 'calendar', label: '日历', icon: CalendarDays },
  { key: 'focus', label: '番茄', icon: Timer },
  { key: 'all', label: '待办', icon: ListTodo },
  { key: 'profile', label: '我的', icon: CircleUser },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [booted, setBooted] = useState(false);
  const [view, setView] = useState<View>('today');
  const [todos, setTodos] = useState<Todo[]>([]);
  const [modal, setModal] = useState<ModalState>({ open: false });
  const [toast, setToast] = useState<string | null>(null);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setTodos([]);
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setBooted(true);
      return;
    }
    api.me()
      .then((u) => {
        setUser(u);
        void setupNativeReminders(token);
      })
      .catch(() => setToken(null))
      .finally(() => setBooted(true));
  }, []);

  const refresh = useCallback(async () => {
    try {
      setTodos(await api.getTodos());
    } catch (e) {
      if (e instanceof Error && e.message.includes('登录已过期')) logout();
    }
  }, [logout]);

  useEffect(() => {
    if (!user) return;
    void refresh();
    const iv = window.setInterval(() => void refresh(), 60000);
    const onVis = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [user, refresh]);

  useEffect(() => {
    if (!user) return;
    api.getSettings()
      .then((s) => {
        applyTheme(s.theme);
        applyFont(s.font);
      })
      .catch(() => {
        /* 忽略 */
      });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const check = async () => {
      try {
        const items = await api.dueReminders();
        void fireReminders(items, showToast);
      } catch {
        /* 轮询失败忽略，下一轮重试 */
      }
    };
    void check();
    const iv = window.setInterval(() => void check(), 30000);
    return () => window.clearInterval(iv);
  }, [user, showToast]);

  const checkUpdate = useCallback(async (force = false): Promise<boolean> => {
    const android = isNativePlatform();
    const isElectron = /Electron/i.test(navigator.userAgent);
    // 网页版始终加载最新页面，无需检查更新
    if (!android && !isElectron) return false;
    try {
      const info = await api.getVersionInfo();
      let current = android ? LEGACY_NATIVE_VERSION.android : LEGACY_NATIVE_VERSION.windows;
      if (android) {
        const plugin = getReminderPlugin() as
          | (ReturnType<typeof getReminderPlugin> & { getVersion?: () => Promise<{ version?: string }> })
          | null;
        const v = await plugin?.getVersion?.().catch(() => null);
        if (v?.version) current = v.version;
      }
      // 服务器记录的用户已确认版本（点击下载/稍后提醒后记录，避免同一版本反复弹窗）
      if (!force) {
        try {
          const s = await api.getSettings();
          if (s.ackVersion && compareVersions(s.ackVersion, current) > 0) current = s.ackVersion;
        } catch {
          /* 忽略 */
        }
      }
      if (force) {
        const dismissed = localStorage.getItem('yrc_dismiss_update');
        if (dismissed && compareVersions(dismissed, current) > 0) current = dismissed;
      }
      const latest = android ? info.android : info.windows;
      if (compareVersions(current, latest.version) < 0) {
        setUpdateInfo({ version: latest.version, url: latest.url });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void checkUpdate();
  }, [user, checkUpdate]);

  if (!booted) {
    return (
      <div className="boot-splash">
        <div className="spinner" />
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onAuthed={(u) => {
          setUser(u);
          const token = getToken();
          if (token) void setupNativeReminders(token);
        }}
      />
    );
  }

  const actions = {
    onToggle: async (t: Todo) => {
      try {
        const updated = await api.completeTodo(t.id, !t.completed);
        setTodos((list) => list.map((x) => (x.id === updated.id ? updated : x)));
        if (!t.completed) {
          showToast('已完成');
          burstConfetti();
        }
      } catch (e) {
        showToast(e instanceof Error ? e.message : '操作失败');
      }
    },
    onToggleTime: async (t: Todo, ts: number) => {
      try {
        const target =
          t.dueAt === ts ? t.completed : t.extraTimes.find((e) => e.t === ts)?.done ?? false;
        const updated = await api.completeTodo(t.id, !target, t.dueAt === ts ? undefined : ts);
        setTodos((list) => list.map((x) => (x.id === updated.id ? updated : x)));
        if (!target) {
          showToast('已完成');
          burstConfetti();
        }
      } catch (e) {
        showToast(e instanceof Error ? e.message : '操作失败');
      }
    },
    onDelete: async (t: Todo) => {
      if (!window.confirm(`删除待办「${t.title}」？`)) return;
      try {
        await api.deleteTodo(t.id);
        setTodos((list) => list.filter((x) => x.id !== t.id));
        showToast('已删除');
      } catch (e) {
        showToast(e instanceof Error ? e.message : '删除失败');
      }
    },
    onAdd: (prefillDate?: number) => setModal({ open: true, prefillDate }),
    onEdit: (t: Todo) => setModal({ open: true, todo: t }),
  };

  return (
    <div className="app">
      <main className={view === 'today' ? 'view view-fixed' : 'view'}>
        {view === 'today' && <TodayView todos={todos} {...actions} />}
        {view === 'calendar' && <CalendarView todos={todos} {...actions} />}
        {view === 'focus' && <FocusView todos={todos} showToast={showToast} />}
        {view === 'all' && <AllView todos={todos} {...actions} />}
        {view === 'profile' && (
          <ProfileView
            user={user}
            todos={todos}
            onLogout={logout}
            onAvatarUpdated={(avatar) => setUser((u) => (u ? { ...u, avatar } : u))}
            onOpenSettings={() => setView('settings')}
            showToast={showToast}
          />
        )}
        {view === 'settings' && (
          <SettingsView
            showToast={showToast}
            onBack={() => setView('profile')}
            onCheckUpdate={async () => {
              const has = await checkUpdate(true);
              if (!has) showToast('已是最新版本');
            }}
          />
        )}
      </main>
      <button className="fab" onClick={() => actions.onAdd()} aria-label="新建待办">
        <Plus size={26} />
      </button>
      <nav className="bottom-nav">
        {NAV.map((n) => (
          <button
            key={n.key}
            className={
              view === n.key || (view === 'settings' && n.key === 'profile') ? 'nav-item active' : 'nav-item'
            }
            onClick={() => setView(n.key)}
          >
            <n.icon size={21} />
            <span>{n.label}</span>
          </button>
        ))}
      </nav>
      {modal.open && (
        <TodoModal
          state={modal}
          onClose={() => setModal({ open: false })}
          onSaved={(t) => {
            setTodos((list) => {
              const i = list.findIndex((x) => x.id === t.id);
              if (i < 0) return [...list, t];
              const copy = [...list];
              copy[i] = t;
              return copy;
            });
            setModal({ open: false });
            showToast('已保存');
          }}
          onDeleted={(id) => {
            setTodos((list) => list.filter((x) => x.id !== id));
            showToast('已删除');
          }}
        />
      )}
      {updateInfo && (
        <div className="modal-overlay">
          <div className="modal update-modal">
            <div className="modal-head">
              <h2>发现新版本</h2>
              <button
                className="icon-btn"
                onClick={() => setUpdateInfo(null)}
                aria-label="关闭"
              >
                <X size={18} />
              </button>
            </div>
            <p className="update-text">
              新版本 <strong>v{updateInfo.version}</strong> 已发布，下载安装后即可使用（你的数据不受影响）。
            </p>
            {!isNativePlatform() && (
              <p className="update-url">{updateInfo.url}</p>
            )}
            <div className="modal-foot">
              <div className="modal-foot-right" style={{ marginLeft: 0 }}>
                <button
                  className="btn-ghost"
                  onClick={() => {
                    localStorage.setItem('yrc_dismiss_update', updateInfo.version);
                    void api.ackVersion(updateInfo.version).catch(() => {});
                    setUpdateInfo(null);
                  }}
                >
                  稍后提醒
                </button>
                {isNativePlatform() ? (
                  <button
                    className="btn-primary"
                    onClick={() => {
                      const url = updateInfo.url;
                      const version = updateInfo.version;
                      setUpdateInfo(null);
                      void api.ackVersion(version).catch(() => {});
                      // Capacitor WebView 不支持 window.open，用 Browser 插件打开系统浏览器
                      import('@capacitor/browser')
                        .then(({ Browser }) => Browser.open({ url }))
                        .catch(() => {
                          showToast(`请在浏览器打开：${url}`);
                        });
                    }}
                  >
                    <Download size={15} />
                    立即下载
                  </button>
                ) : (
                  <button
                    className="btn-primary"
                    onClick={async () => {
                      const url = updateInfo.url;
                      setUpdateInfo(null);
                      const ok = await copyText(url);
                      showToast(ok ? '下载链接已复制，请在浏览器打开' : url);
                    }}
                  >
                    复制下载链接
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
