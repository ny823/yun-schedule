import type { RepeatType, Todo } from '../types';
import { fmtOccurrence } from '../time';
import { Bell, Pencil, Repeat, Trash2 } from 'lucide-react';

const REPEAT_LABEL: Record<RepeatType, string> = {
  none: '',
  daily: '每天',
  weekly: '每周',
  monthly: '每月',
  yearly: '每年',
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

  return (
    <div className={`todo-item ${todo.completed ? 'done' : ''} p-${todo.priority}`}>
      <button
        className="checkbox"
        onClick={() => onToggle(todo)}
        aria-label={todo.completed ? '标记为未完成' : '标记为完成'}
      />
      <div className="todo-body" onClick={() => onEdit(todo)}>
        <div className="todo-title">{todo.title}</div>
        {todo.note && <div className="todo-note">{todo.note}</div>}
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
    </div>
  );
}
