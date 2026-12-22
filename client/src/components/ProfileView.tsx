import { useRef } from 'react';
import type { Todo, User } from '../types';
import { api } from '../api';
import { startOfDay } from '../time';
import { Camera, LogOut, Settings } from 'lucide-react';

interface Props {
  user: User;
  todos: Todo[];
  onLogout: () => void;
  onAvatarUpdated: (avatar: string) => void;
  onOpenSettings: () => void;
  showToast: (m: string) => void;
}

function processImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('图片处理失败'));
        return;
      }
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('图片读取失败'));
    img.src = URL.createObjectURL(file);
  });
}

export default function ProfileView({ user, todos, onLogout, onAvatarUpdated, onOpenSettings, showToast }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);

  const todayStart = startOfDay(Date.now());
  const active = todos.filter((t) => !t.completed).length;
  const done = todos.filter((t) => t.completed).length;
  const overdue = todos.filter((t) => !t.completed && t.dueAt != null && t.dueAt < todayStart).length;

  const onAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await processImage(file);
      const r = await api.updateAvatar(dataUrl);
      onAvatarUpdated(r.avatar);
      showToast('头像已更新');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '上传失败');
    }
  };

  return (
    <div className="profile-view">
      <header className="view-header">
        <div>
          <h1>我的</h1>
          <p className="view-sub">个人中心</p>
        </div>
      </header>

      <section className="card profile-card">
        <button className="avatar-btn avatar-lg" onClick={() => fileInput.current?.click()} aria-label="更换头像">
          {user.avatar ? (
            <img className="avatar avatar-lg avatar-img" src={user.avatar} alt="头像" />
          ) : (
            <div className="avatar avatar-lg">{user.username.slice(0, 1).toUpperCase()}</div>
          )}
          <span className="avatar-cam">
            <Camera size={12} />
          </span>
        </button>
        <input ref={fileInput} type="file" accept="image/*" hidden onChange={onAvatarFile} />
        <div className="profile-name">{user.username}</div>
        <div className="profile-sub">点击头像可更换</div>

        <div className="profile-stats">
          <div className="stat">
            <span className="stat-num">{active}</span>
            <span className="stat-label">进行中</span>
          </div>
          <div className="stat">
            <span className="stat-num done-color">{done}</span>
            <span className="stat-label">已完成</span>
          </div>
          <div className="stat">
            <span className="stat-num danger-color">{overdue}</span>
            <span className="stat-label">已逾期</span>
          </div>
        </div>
      </section>

      <section className="card menu-card">
        <button className="menu-item" onClick={onOpenSettings}>
          <Settings size={18} />
          <span>设置</span>
          <span className="menu-arrow">›</span>
        </button>
      </section>

      <section className="card menu-card">
        <button
          className="menu-item danger-item"
          onClick={() => {
            if (window.confirm('确定退出登录？')) onLogout();
          }}
        >
          <LogOut size={18} />
          <span>退出登录</span>
        </button>
      </section>
    </div>
  );
}
