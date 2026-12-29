import { useMemo, useState } from 'react';
import type { Todo } from '../types';
import { dateLabel, startOfDay } from '../time';
import { hasAnyOccurrence, occurrencesOf } from '../occurrences';
import TodoItem from './TodoItem';
import { ListTodo, Search, X } from 'lucide-react';

interface Props {
  todos: Todo[];
  onToggle: (t: Todo) => void;
  onToggleTime: (t: Todo, ts: number) => void;
  onEdit: (t: Todo) => void;
  onDelete: (t: Todo) => void;
}

type Tab = 'all' | 'active' | 'done';

const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'active', label: '未完成' },
  { key: 'done', label: '已完成' },
];

interface Row {
  todo: Todo;
  ts: number;
}

interface Group {
  key: number | 'nodate';
  label: string;
  rows: Row[];
}

export default function AllView({ todos, onToggle, onToggleTime, onEdit, onDelete }: Props) {
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');

  const filteredTodos = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return todos;
    return todos.filter(
      (t) => t.title.toLowerCase().includes(query) || t.note.toLowerCase().includes(query),
    );
  }, [todos, q]);

  const groups = useMemo(() => {
    const map = new Map<number | 'nodate', Row[]>();
    for (const t of filteredTodos) {
      const occs = occurrencesOf(t);
      if (occs.length === 0) {
        if (tab === 'done' ? t.completed : tab === 'active' ? !t.completed : true) {
          const list = map.get('nodate') || [];
          list.push({ todo: t, ts: 0 });
          map.set('nodate', list);
        }
        continue;
      }
      for (const o of occs) {
        if (tab === 'active' && o.done) continue;
        if (tab === 'done' && !o.done) continue;
        const key = startOfDay(o.ts);
        const list = map.get(key) || [];
        list.push({ todo: t, ts: o.ts });
        map.set(key, list);
      }
    }
    const result: Group[] = [];
    const nodate = map.get('nodate');
    if (nodate) result.push({ key: 'nodate', label: '长期待办', rows: nodate });
    const days = [...map.keys()].filter((k): k is number => k !== 'nodate').sort((a, b) => a - b);
    for (const d of days) {
      result.push({ key: d, label: dateLabel(d), rows: map.get(d) || [] });
    }
    return result;
  }, [filteredTodos, tab]);

  const nodateGroup = groups.find((g) => g.key === 'nodate');
  const dayGroups = groups.filter((g) => g.key !== 'nodate');

  const counts = useMemo(() => {
    const occs = filteredTodos.flatMap((t) => occurrencesOf(t));
    const nodate = filteredTodos.filter((t) => !hasAnyOccurrence(t));
    return {
      all: occs.length + nodate.length,
      active: occs.filter((o) => !o.done).length + nodate.filter((t) => !t.completed).length,
      done: occs.filter((o) => o.done).length + nodate.filter((t) => t.completed).length,
    };
  }, [filteredTodos]);

  return (
    <div className="all-view">
      <header className="view-header">
        <div>
          <h1>待办</h1>
          <p className="view-sub">全部任务列表</p>
        </div>
      </header>

      <div className="search-box">
        <Search size={15} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索待办标题或备注…"
          aria-label="搜索待办"
        />
        {q && (
          <button className="icon-btn" onClick={() => setQ('')} aria-label="清空搜索">
            <X size={15} />
          </button>
        )}
      </div>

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
        <>
          <div className="todo-panel panel-long all-panel">
            <div className="panel-head">
              <h2 className="panel-title">
                长期待办 <span className="count-badge">{nodateGroup?.rows.length ?? 0}</span>
              </h2>
            </div>
            {nodateGroup ? (
              <div className="list">
                {nodateGroup.rows.map((r) => (
                  <TodoItem
                    key={r.todo.id}
                    todo={r.todo}
                    onToggle={onToggle}
                    onToggleTime={onToggleTime}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            ) : (
              <p className="empty-mini">暂无长期待办</p>
            )}
          </div>

          <div className="todo-panel panel-daily all-panel">
            <div className="panel-head">
              <h2 className="panel-title">日常待办</h2>
            </div>
            {dayGroups.length === 0 ? (
              <p className="empty-mini">暂无日常待办</p>
            ) : (
              dayGroups.map((g) => (
                <div key={g.key}>
                  <h3 className="sub-title">
                    {g.label} <span className="count-badge">{g.rows.length}</span>
                  </h3>
                  <div className="list">
                    {g.rows.map((r) => (
                      <TodoItem
                        key={`${g.key}-${r.todo.id}-${r.ts}`}
                        todo={r.todo}
                        onToggle={onToggle}
                        onToggleTime={onToggleTime}
                        onEdit={onEdit}
                        onDelete={onDelete}
                        occurrenceTs={r.ts || undefined}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
