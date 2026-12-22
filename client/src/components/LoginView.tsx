import { useState } from 'react';
import type { User } from '../types';
import { api, setToken } from '../api';

interface Props {
  onAuthed: (u: User) => void;
}

export default function LoginView({ onAuthed }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('请输入用户名和密码');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const r =
        mode === 'login'
          ? await api.login(username.trim(), password)
          : await api.register(username.trim(), password);
      setToken(r.token);
      onAuthed(r.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <img src="./icon.svg" alt="" width={64} height={64} />
        </div>
        <h1 className="login-title">云日程</h1>
        <p className="login-sub">多端同步的待办与日程提醒</p>

        <div className="segmented">
          <button
            className={mode === 'login' ? 'seg active' : 'seg'}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            登录
          </button>
          <button
            className={mode === 'register' ? 'seg active' : 'seg'}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            注册
          </button>
        </div>

        <form onSubmit={submit} className="login-form">
          <label className="field">
            <span>用户名</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="2-20位字母、数字或中文"
              autoComplete="username"
              maxLength={20}
            />
          </label>
          <label className="field">
            <span>密码</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="至少6位"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              maxLength={64}
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? '请稍候…' : mode === 'login' ? '登 录' : '注册并登录'}
          </button>
        </form>

        <p className="login-hint">
          {mode === 'register'
            ? '注册后数据将同步保存在你的私有服务器'
            : '数据存储在你的私有服务器，可微信推送提醒'}
        </p>
      </div>
    </div>
  );
}
