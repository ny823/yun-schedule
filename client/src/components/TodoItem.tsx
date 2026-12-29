import { useRef, useState } from 'react';
import type { RepeatType, Todo } from '../types';
import { fmtOccurrence } from '../time';
import { Bell, FileText, Pencil, Repeat, Trash2 } from 'lucide-react';

const REPEAT_LABEL: Record<RepeatType, string> = {
  none: '',
  daily: '每天',
  weekly: '每周',
  monthly: '每月',
  yearly: '每年',
};

const PRIORITY_LABEL: Record<string, string> = {
  high: '高',
  medium: '中',
  low: '低',
};

interface Props {
  todo: Todo;
  onToggle: (t: Todo) => void;
  onToggleTime: (t: Todo, ts: number) => void;
  onEdit: (t: Todo) => void;
  onDelete: (t: Todo) => void;
  occurrenceTs?: number;
}

export default function TodoItem({ todo, onToggle, onToggleTime, onEdit, onDelete, occurrenceTs }: Props) {
  const remindLabel =
    todo.remindMinutes >= 60 ? `提前${todo.remindMinutes / 60}小时` : `提前${todo.remindMinutes}分钟`;

  const hasMulti = todo.extraTimes.length > 0;
  const [swiped, setSwiped] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      setSwiped(dx < 0);
    } else if (swiped) {
      setSwiped(false);
    }
  };

  const bodyClick = () => {
    if (swiped) {
      setSwiped(false);
      return;
    }
    onEdit(todo);
  };

  return (
    <div
      className={`todo-item ${todo.completed ? 'done' : ''} p-${todo.priority} ${swiped ? 'swiped' : ''}`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <button
        className="checkbox"
        onClick={() => onToggle(todo)}
        aria-label={todo.completed ? '标记为未完成' : '标记为完成'}
      />
      <div className="todo-body" onClick={bodyClick}>
        <div className="todo-title-row">
          <span className="todo-title">{todo.title}</span>
          {todo.note && (
            <span className="note-indicator" title="有备注">
              <FileText size={13} />
            </span>
          )}
        </div>
        {hasMulti && (
          <div className="time-chips" onClick={(e) => e.stopPropagation()}>
            {todo.dueAt != null && (
              <button
                className={`time-chip ${todo.completed ? 'done' : ''} ${
                  occurrenceTs === todo.dueAt ? 'cur' : ''
                }`}
                onClick={() => onToggleTime(todo, todo.dueAt as number)}
              >
                {fmtOccurrence(todo.dueAt)}
              </button>
            )}
            {todo.extraTimes.map((e) => (
              <button
                key={e.t}
                className={`time-chip ${e.done ? 'done' : ''} ${occurrenceTs === e.t ? 'cur' : ''}`}
                onClick={() => onToggleTime(todo, e.t)}
              >
                {fmtOccurrence(e.t)}
              </button>
            ))}
          </div>
        )}
        <div className="todo-meta">
          {todo.priority !== 'none' && (
            <span className={`chip p-chip p-chip-${todo.priority}`}>
              <span className="p-dot" />
              {PRIORITY_LABEL[todo.priority]}
            </span>
          )}
          {todo.dueAt != null && todo.remindMinutes > 0 && (
            <span className="chip">
              <Bell size={11} />
              {remindLabel}
            </span>
          )}
          {todo.repeat !== 'none' && (
            <span className="chip">
              <Repeat size={11} />
              {REPEAT_LABEL[todo.repeat]}
            </span>
          )}
        </div>
      </div>
      <div className="todo-actions">
        <button className="icon-btn" onClick={() => onEdit(todo)} aria-label="编辑">
          <Pencil size={15} />
        </button>
        <button className="icon-btn danger" onClick={() => onDelete(todo)} aria-label="删除">
          <Trash2 size={15} />
        </button>
      </div>
      <button className="swipe-del" onClick={() => onDelete(todo)}>
        <Trash2 size={18} />
      </button>
    </div>
  );
}
