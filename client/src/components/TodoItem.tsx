import type { RepeatType, Todo } from '../types';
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
  onEdit: (t: Todo) => void;
  onDelete: (t: Todo) => void;
}

export default function TodoItem({ todo, onToggle, onEdit, onDelete }: Props) {
  const remindLabel =
    todo.remindMinutes >= 60 ? `提前${todo.remindMinutes / 60}小时` : `提前${todo.remindMinutes}分钟`;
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
