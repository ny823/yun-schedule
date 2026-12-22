import { useMemo, useState } from 'react';
import type { Todo } from '../types';
import { dateLabel, startOfDay } from '../time';
import TodoItem from './TodoItem';
import { ListTodo } from 'lucide-react';

interface Props {
  todos: Todo[];
  onToggle: (t: Todo) => void;
  onEdit: (t: Todo) => void;
  onDelete: (t: Todo) => void;
}

type Tab = 'all' | 'active' | 'done';

const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'active', label: '未完成' },
  { key: 'done', label: '已完成' },
];

interface Group {
  key: number | 'nodate';
  label: string;
  items: Todo[];
}

export default function AllView({ todos, onToggle, onEdit, onDelete }: Props) {
  const [tab, setTab] = useState<Tab>('all');

  const groups = useMemo(() => {
    const filtered =
      tab === 'all' ? todos : tab === 'active' ? todos.filter((t) => !t.completed) : todos.filter((t) => t.completed);
    const map = new Map<number | 'nodate', Todo[]>();
    for (const t of filtered) {
      const key = t.dueAt == null ? 'nodate' : startOfDay(t.dueAt);
      const list = map.get(key) || [];
      list.push(t);
      map.set(key, list);
    }
    const result: Group[] = [];
    const nodate = map.get('nodate');
    if (nodate) result.push({ key: 'nodate', label: '未安排日期', items: nodate });
    const days = [...map.keys()].filter((k): k is number => k !== 'nodate').sort((a, b) => a - b);
    for (const d of days) {
      result.push({ key: d, label: dateLabel(d), items: map.get(d) || [] });
    }
    return result;
  }, [todos, tab]);

  const counts = useMemo(
    () => ({
      all: todos.length,
      active: todos.filter((t) => !t.completed).length,
      done: todos.filter((t) => t.completed).length,
    }),
    [todos],
  );

  return (
    <div className="all-view">
      <header className="view-header">
        <div>
          <h1>待办</h1>
          <p className="view-sub">全部任务列表</p>
        </div>
      </header>

      <div className="segmented tabs">
        {TABS.map((t) => (
          <button key={t.key} className={tab === t.key ? 'seg active' : 'seg'} onClick={() => setTab(t.key)}>
            {t.label} {counts[t.key]}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <div className="empty-state">
          <ListTodo size={44} strokeWidth={1.4} />
          <p>{tab === 'done' ? '还没有已完成的待办' : '暂无待办，点击右下角按钮添加'}</p>
        </div>
      ) : (
        groups.map((g) => (
          <section className="section" key={g.key}>
            <h2 className="section-title">
              {g.label} <span className="count-badge">{g.items.length}</span>
            </h2>
            <div className="list">
              {g.items.map((t) => (
                <TodoItem key={t.id} todo={t} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
