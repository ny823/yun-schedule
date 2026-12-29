import { useMemo } from 'react';
import type { Todo } from '../types';
import { fmtDateFull, fmtTime, startOfDay } from '../time';
import { hasAnyOccurrence, occurrencesOf } from '../occurrences';
import { randomQuote, greeting } from '../quotes';
import TodoItem from './TodoItem';
import { CalendarX2, Plus } from 'lucide-react';

interface Props {
  todos: Todo[];
  onToggle: (t: Todo) => void;
  onToggleTime: (t: Todo, ts: number) => void;
  onEdit: (t: Todo) => void;
  onDelete: (t: Todo) => void;
  onAdd: (ts?: number) => void;
}

interface Row {
  todo: Todo;
  ts: number;
}

const RING_R = 26;
const RING_C = 2 * Math.PI * RING_R;

export default function TodayView({ todos, onToggle, onToggleTime, onEdit, onDelete, onAdd }: Props) {
  const now = Date.now();
  const dayStart = startOfDay(now);
  const dayEnd = dayStart + 86400000;

  const rowsToday = useMemo(() => {
    const rows: (Row & { done: boolean })[] = [];
    for (const t of todos) {
      for (const o of occurrencesOf(t)) {
        if (o.ts >= dayStart && o.ts < dayEnd) rows.push({ todo: t, ts: o.ts, done: o.done });
      }
    }
    return rows.sort((a, b) => a.ts - b.ts || a.todo.id - b.todo.id);
  }, [todos, dayStart, dayEnd]);

  const rowsOverdue = useMemo(() => {
    const rows: Row[] = [];
    for (const t of todos) {
      for (const o of occurrencesOf(t)) {
        if (!o.done && o.ts < dayStart) rows.push({ todo: t, ts: o.ts });
      }
    }
    return rows.sort((a, b) => a.ts - b.ts);
  }, [todos, dayStart]);

  const noDate = useMemo(
    () => todos.filter((t) => !t.completed && !hasAnyOccurrence(t)),
    [todos],
  );
  const doneRows = rowsToday.filter((r) => r.done);
  const total = rowsToday.length;
  const done = doneRows.length;
  const pending = total - done;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const ringOffset = RING_C * (1 - pct / 100);

  const empty = rowsOverdue.length === 0 && rowsToday.length === 0 && noDate.length === 0;

  const quote = useMemo(() => randomQuote(), []);

  return (
    <div className="today-view">
      <header className="view-header">
        <div>
          <h1>今日</h1>
          <p className="view-sub">{fmtDateFull(now)}</p>
        </div>
      </header>

      <section className="hero-banner">
        <div className="hero-text">
          <h2>{greeting()}</h2>
          <p className="hero-sub">
            {empty ? '今天还没有安排，添加一件小事吧' : `还有 ${pending} 件事待完成`}
            {rowsOverdue.length > 0 && <span className="hero-overdue"> · {rowsOverdue.length} 件逾期</span>}
          </p>
          <p className="daily-quote">「{quote}」</p>
        </div>
        {total > 0 && (
          <div className="ring-wrap">
            <svg className="ring" viewBox="0 0 60 60">
              <circle cx="30" cy="30" r={RING_R} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="6" />
              <circle
                cx="30"
                cy="30"
                r={RING_R}
                fill="none"
                stroke="#fff"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={RING_C}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 30 30)"
                style={{ transition: 'stroke-dashoffset .5s ease' }}
              />
            </svg>
            <span className="ring-label">
              {done}/{total}
            </span>
          </div>
        )}
      </section>

      {empty ? (
        <div className="empty-state">
          <CalendarX2 size={44} strokeWidth={1.4} />
          <p>还没有任何待办</p>
          <button className="btn-primary" onClick={() => onAdd()}>
            <Plus size={15} />
            添加待办
          </button>
        </div>
      ) : (
        <div className="today-panels">
          <div className="todo-panel panel-long">
            <div className="panel-head">
              <h2 className="panel-title">
                长期待办 <span className="count-badge">{noDate.length}</span>
              </h2>
              <button className="icon-btn" onClick={() => onAdd()} aria-label="添加长期待办">
                <Plus size={15} />
              </button>
            </div>
            <div className="panel-scroll">
              {noDate.length === 0 ? (
                <p className="empty-mini">暂无长期待办</p>
              ) : (
                <div className="list">
                  {noDate.map((t) => (
                    <TodoItem
                      key={t.id}
                      todo={t}
                      onToggle={onToggle}
                      onToggleTime={onToggleTime}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="todo-panel panel-daily">
            <div className="panel-head">
              <h2 className="panel-title">日常待办</h2>
              <button className="icon-btn" onClick={() => onAdd()} aria-label="添加日常待办">
                <Plus size={15} />
              </button>
            </div>
            <div className="panel-scroll">
              {rowsOverdue.length === 0 && rowsToday.length === 0 && doneRows.length === 0 ? (
                <p className="empty-mini">暂无日常待办</p>
              ) : (
                <>
                  {rowsOverdue.length > 0 && (
                    <>
                      <h3 className="sub-title danger-text">
                        已逾期 <span className="count-badge">{rowsOverdue.length}</span>
                      </h3>
                      <div className="list">
                        {rowsOverdue.map((r) => (
                          <div key={`${r.todo.id}-${r.ts}`} className="todo-wrap">
                            <span className="time-col overdue">{fmtTime(r.ts)}</span>
                            <TodoItem
                              todo={r.todo}
                              onToggle={onToggle}
                              onToggleTime={onToggleTime}
                              onEdit={onEdit}
                              onDelete={onDelete}
                              occurrenceTs={r.ts}
                            />
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {rowsToday.length > 0 && (
                    <>
                      <h3 className="sub-title">今天安排</h3>
                      <div className="list timeline">
                        {rowsToday.map((r) => (
                          <div key={`${r.todo.id}-${r.ts}`} className="todo-wrap">
                            <span className="time-col">{fmtTime(r.ts)}</span>
                            <TodoItem
                              todo={r.todo}
                              onToggle={onToggle}
                              onToggleTime={onToggleTime}
                              onEdit={onEdit}
                              onDelete={onDelete}
                              occurrenceTs={r.ts}
                            />
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {doneRows.length > 0 && (
                    <>
                      <h3 className="sub-title muted-text">
                        已完成 <span className="count-badge">{doneRows.length}</span>
                      </h3>
                      <div className="list">
                        {doneRows.map((r) => (
                          <div key={`${r.todo.id}-${r.ts}`} className="todo-wrap">
                            <span className="time-col muted">{fmtTime(r.ts)}</span>
                            <TodoItem
                              todo={r.todo}
                              onToggle={onToggle}
                              onToggleTime={onToggleTime}
                              onEdit={onEdit}
                              onDelete={onDelete}
                              occurrenceTs={r.ts}
                            />
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
