import { useMemo } from 'react';
import type { Todo } from '../types';
import { fmtDateFull, fmtTime, startOfDay } from '../time';
import TodoItem from './TodoItem';
import { CalendarX2, Plus } from 'lucide-react';

interface Props {
  todos: Todo[];
  onToggle: (t: Todo) => void;
  onEdit: (t: Todo) => void;
  onDelete: (t: Todo) => void;
  onAdd: (ts?: number) => void;
}

export default function TodayView({ todos, onToggle, onEdit, onDelete, onAdd }: Props) {
  const now = Date.now();
  const dayStart = startOfDay(now);
  const dayEnd = dayStart + 86400000;

  const todayAll = useMemo(
    () =>
      todos
        .filter((t) => t.dueAt != null && t.dueAt >= dayStart && t.dueAt < dayEnd)
        .sort((a, b) => (a.dueAt ?? 0) - (b.dueAt ?? 0) || a.id - b.id),
    [todos, dayStart, dayEnd],
  );
  const today = useMemo(() => todayAll.filter((t) => !t.completed), [todayAll]);
  const overdue = useMemo(
    () =>
      todos
        .filter((t) => !t.completed && t.dueAt != null && t.dueAt < dayStart)
        .sort((a, b) => (a.dueAt ?? 0) - (b.dueAt ?? 0)),
    [todos, dayStart],
  );
  const noDate = useMemo(() => todos.filter((t) => !t.completed && t.dueAt == null), [todos]);
  const doneToday = useMemo(
    () => todayAll.filter((t) => t.completed).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0)),
    [todayAll],
  );

  const total = todayAll.length;
  const done = doneToday.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  const empty = overdue.length === 0 && todayAll.length === 0 && noDate.length === 0;

  return (
    <div className="today-view">
      <header className="view-header">
        <div>
          <h1>今日</h1>
          <p className="view-sub">{fmtDateFull(now)}</p>
        </div>
        {total > 0 && (
          <div className="progress-box">
            <div className="progress-text">
              {done}/{total}
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </header>

      {empty ? (
        <div className="empty-state">
          <CalendarX2 size={44} strokeWidth={1.4} />
          <p>今天没有日程安排</p>
          <button className="btn-primary" onClick={() => onAdd()}>
            <Plus size={15} />
            添加日程
          </button>
        </div>
      ) : (
        <>
          {overdue.length > 0 && (
            <section className="section">
              <h2 className="section-title danger-text">
                已逾期 <span className="count-badge">{overdue.length}</span>
              </h2>
              <div className="list">
                {overdue.map((t) => (
                  <div key={t.id} className="todo-wrap">
                    <span className="time-col overdue">{fmtTime(t.dueAt ?? 0)}</span>
                    <TodoItem todo={t} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {today.length > 0 && (
            <section className="section">
              <h2 className="section-title">今天安排</h2>
              <div className="list">
                {today.map((t) => (
                  <div key={t.id} className="todo-wrap">
                    <span className="time-col">{fmtTime(t.dueAt ?? 0)}</span>
                    <TodoItem todo={t} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {noDate.length > 0 && (
            <section className="section">
              <h2 className="section-title">未安排日期</h2>
              <div className="list">
                {noDate.map((t) => (
                  <TodoItem key={t.id} todo={t} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
                ))}
              </div>
            </section>
          )}

          {doneToday.length > 0 && (
            <section className="section">
              <h2 className="section-title muted-text">
                已完成 <span className="count-badge">{doneToday.length}</span>
              </h2>
              <div className="list">
                {doneToday.map((t) => (
                  <div key={t.id} className="todo-wrap">
                    <span className="time-col muted">{fmtTime(t.dueAt ?? 0)}</span>
                    <TodoItem todo={t} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
