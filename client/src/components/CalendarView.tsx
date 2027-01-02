import { useMemo, useState } from 'react';
import type { Todo } from '../types';
import { dateLabel, monthTitle, startOfDay } from '../time';
import { occurrencesOf } from '../occurrences';
import TodoItem from './TodoItem';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';

interface Props {
  todos: Todo[];
  onToggle: (t: Todo) => void;
  onToggleTime: (t: Todo, ts: number) => void;
  onEdit: (t: Todo) => void;
  onDelete: (t: Todo) => void;
  onAdd: (ts?: number) => void;
}

export default function CalendarView({ todos, onToggle, onToggleTime, onEdit, onDelete, onAdd }: Props) {
  const todayStart = startOfDay(Date.now());
  const nowD = new Date();
  const [cursor, setCursor] = useState({ y: nowD.getFullYear(), m: nowD.getMonth() });
  const [selected, setSelected] = useState(todayStart);

  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const startWeekday = (first.getDay() + 6) % 7;
    const gridStart = startOfDay(first.getTime()) - startWeekday * 86400000;
    return Array.from({ length: 42 }, (_, i) => gridStart + i * 86400000);
  }, [cursor]);

  const byDay = useMemo(() => {
    const map = new Map<number, Todo[]>();
    for (const t of todos) {
      for (const o of occurrencesOf(t)) {
        const key = startOfDay(o.ts);
        const list = map.get(key) || [];
        if (!list.includes(t)) list.push(t);
        map.set(key, list);
      }
    }
    return map;
  }, [todos]);

  const dayTodos = useMemo(() => (byDay.get(selected) || []).slice(), [byDay, selected]);

  const dayOcc = (t: Todo) => occurrencesOf(t).filter((o) => startOfDay(o.ts) === selected);

  const move = (delta: number) => {
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  const goToday = () => {
    const d = new Date();
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
    setSelected(todayStart);
  };

  return (
    <div className="calendar-view">
      <header className="view-header">
        <div>
          <h1>日历</h1>
          <p className="view-sub">点击日期查看当天安排</p>
        </div>
        <button className="btn-ghost small" onClick={goToday}>
          今天
        </button>
      </header>

      <div className="cal-head">
        <button className="icon-btn" onClick={() => move(-1)} aria-label="上个月">
          <ChevronLeft size={18} />
        </button>
        <h2 className="cal-title">{monthTitle(cursor.y, cursor.m)}</h2>
        <button className="icon-btn" onClick={() => move(1)} aria-label="下个月">
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="cal-grid">
        {['一', '二', '三', '四', '五', '六', '日'].map((w, i) => (
          <div
            key={w}
            className={`cal-weekday ${i === 4 ? 'wk-sat' : ''} ${i === 5 ? 'wk-sun' : ''}`}
          >
            {w}
          </div>
        ))}
        {cells.map((ts) => {
          const d = new Date(ts);
          const dayTodos = byDay.get(ts) || [];
          const inMonth = d.getMonth() === cursor.m;
          const isToday = ts === todayStart;
          const isSelected = ts === selected;
          const dow = d.getDay();
          const occs = dayTodos.flatMap((t) => occurrencesOf(t).filter((o) => startOfDay(o.ts) === ts));
          const hasActive = occs.some((o) => !o.done);
          const allDone = occs.length > 0 && occs.every((o) => o.done);
          const classes = [
            'cal-cell',
            inMonth ? '' : 'other-month',
            isToday ? 'today' : '',
            isSelected ? 'selected' : '',
            dow === 6 ? 'weekend-sat' : '',
            dow === 0 ? 'weekend-sun' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button key={ts} className={classes} onClick={() => setSelected(ts)}>
              <span className="cal-daynum">{d.getDate()}</span>
              {dayTodos.length > 0 && (
                <span className="cal-dots">
                  {allDone ? (
                    <span className="dot done" />
                  ) : (
                    <>
                      <span className={`dot ${hasActive ? 'active' : 'done'}`} />
                    </>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <section className="section day-panel">
        <div className="day-panel-head">
          <h2 className="section-title">
            {dateLabel(selected)} <span className="count-badge">{dayTodos.length}</span>
          </h2>
          <button className="btn-ghost small" onClick={() => onAdd(selected)}>
            <Plus size={14} />
            添加
          </button>
        </div>
        {dayTodos.length === 0 ? (
          <p className="empty-mini">这一天没有安排</p>
        ) : (
          <div className="list">
            {dayTodos.map((t) => (
              <TodoItem
                key={t.id}
                todo={t}
                onToggle={onToggle}
                onToggleTime={onToggleTime}
                onEdit={onEdit}
                onDelete={onDelete}
                occurrenceTs={dayOcc(t)[0]?.ts}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
