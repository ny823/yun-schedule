import { useState } from 'react';
import type { Todo } from '../types';
import { useFocusTimer, type FocusMode } from '../focus';
import { beep, notifyNow } from '../notify';
import { burstConfetti } from '../confetti';
import { Pause, Play, RotateCcw, TimerReset } from 'lucide-react';

interface Props {
  todos: Todo[];
  showToast: (m: string) => void;
}

const MODES: { key: FocusMode; label: string }[] = [
  { key: 'focus', label: '专注' },
  { key: 'short', label: '短休' },
  { key: 'long', label: '长休' },
];

const MODE_COLOR: Record<FocusMode, string> = {
  focus: '#4f6ef7',
  short: '#2fbf71',
  long: '#f59e0b',
};

const RING_R = 96;
const RING_C = 2 * Math.PI * RING_R;

export default function FocusView({ todos, showToast }: Props) {
  const [todoId, setTodoId] = useState<number>(0);

  const { mode, running, remainingMs, durations, autoStart, sessionsToday, sessionsTotal, start, pause, reset, switchMode, setDuration, setAutoStart } =
    useFocusTimer((finished) => {
      beep();
      if (finished === 'focus') {
        void notifyNow('番茄钟', '专注完成，休息一下吧！');
        burstConfetti();
        showToast('专注完成，休息一下吧');
      } else {
        void notifyNow('番茄钟', '休息结束，开始下一轮专注吧');
        showToast('休息结束');
      }
    });

  const totalMs = durations[mode] * 60000;
  const pct = totalMs ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const secs = Math.ceil(remainingMs / 1000);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const color = MODE_COLOR[mode];

  const openTodos = todos.filter((t) => !t.completed);
  const currentTodo = openTodos.find((t) => t.id === todoId);

  return (
    <div className="focus-view">
      <header className="view-header">
        <div>
          <h1>番茄钟</h1>
          <p className="view-sub">专注一时，休息一刻</p>
        </div>
      </header>

      <section className="focus-card">
        <div className="segmented focus-modes">
          {MODES.map((m) => (
            <button
              key={m.key}
              className={mode === m.key ? 'seg active' : 'seg'}
              onClick={() => switchMode(m.key)}
              style={mode === m.key ? { color: MODE_COLOR[m.key] } : undefined}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="focus-ring-wrap">
          <svg className="focus-ring" viewBox="0 0 220 220">
            <circle cx="110" cy="110" r={RING_R} fill="none" stroke="var(--track)" strokeWidth="10" />
            <circle
              cx="110"
              cy="110"
              r={RING_R}
              fill="none"
              stroke={color}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={RING_C}
              strokeDashoffset={RING_C * (1 - pct)}
              transform="rotate(-90 110 110)"
              style={{ transition: 'stroke-dashoffset .5s linear' }}
            />
          </svg>
          <div className="focus-ring-center">
            <span className="focus-time" style={{ color }}>
              {mm}:{ss}
            </span>
            <span className="focus-state">{running ? '进行中…' : currentTodo ? `正在专注：${currentTodo.title}` : '准备就绪'}</span>
          </div>
        </div>

        <div className="focus-controls">
          <button className="icon-btn focus-reset" onClick={reset} aria-label="重置">
            <RotateCcw size={18} />
          </button>
          {running ? (
            <button className="btn-primary focus-main-btn" onClick={pause}>
              <Pause size={18} />
              暂停
            </button>
          ) : (
            <button className="btn-primary focus-main-btn" onClick={start}>
              <Play size={18} />
              开始
            </button>
          )}
          <span className="focus-placeholder" style={{ width: 30 }} />
        </div>

        <div className="focus-stats">
          <div className="stat">
            <span className="stat-num" style={{ color: '#e5484d' }}>
              {sessionsToday}
            </span>
            <span className="stat-label">今日番茄</span>
          </div>
          <div className="stat">
            <span className="stat-num" style={{ color }}>
              {sessionsTotal}
            </span>
            <span className="stat-label">累计番茄</span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <TimerReset size={17} />
          <h3>专注设置</h3>
        </div>
        <div className="field">
          <span className="field-label">正在专注的待办（可选）</span>
          <select value={todoId} onChange={(e) => setTodoId(Number(e.target.value))}>
            <option value={0}>不关联待办</option>
            {openTodos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>
        <div className="field-row focus-durations">
          {MODES.map((m) => (
            <label className="field" key={m.key}>
              <span>{m.label}时长（分钟）</span>
              <input
                type="number"
                min={1}
                max={180}
                value={durations[m.key]}
                onChange={(e) => setDuration(m.key, Number(e.target.value))}
              />
            </label>
          ))}
        </div>
        <div className="btn-row">
          <button className={autoStart ? 'btn-primary' : 'btn-ghost'} onClick={() => setAutoStart(!autoStart)}>
            自动开始下一轮：{autoStart ? '开' : '关'}
          </button>
        </div>
      </section>
    </div>
  );
}
