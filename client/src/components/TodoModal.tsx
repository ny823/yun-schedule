import { useState } from 'react';
import type { Priority, RepeatType, Todo } from '../types';
import { api } from '../api';
import { toDateInput, toTimeInput } from '../time';
import { Plus, Trash2, X } from 'lucide-react';

export interface ModalState {
  open: boolean;
  todo?: Todo;
  prefillDate?: number;
}

interface Props {
  state: ModalState;
  onClose: () => void;
  onSaved: (t: Todo) => void;
  onDeleted: (id: number) => void;
}

const REMIND_OPTIONS = [
  { v: 0, label: '准时提醒' },
  { v: 5, label: '提前5分钟' },
  { v: 10, label: '提前10分钟' },
  { v: 15, label: '提前15分钟' },
  { v: 30, label: '提前30分钟' },
  { v: 60, label: '提前1小时' },
  { v: 1440, label: '提前1天' },
];

const REPEAT_OPTIONS: { v: RepeatType; label: string }[] = [
  { v: 'none', label: '不重复' },
  { v: 'daily', label: '每天' },
  { v: 'weekly', label: '每周' },
  { v: 'monthly', label: '每月' },
  { v: 'yearly', label: '每年' },
];

const PRIORITY_OPTIONS: { v: Priority; label: string }[] = [
  { v: 'none', label: '无' },
  { v: 'low', label: '低' },
  { v: 'medium', label: '中' },
  { v: 'high', label: '高' },
];

export default function TodoModal({ state, onClose, onSaved, onDeleted }: Props) {
  const todo = state.todo;
  const [title, setTitle] = useState(todo?.title || '');
  const [note, setNote] = useState(todo?.note || '');
  const [date, setDate] = useState(
    todo?.dueAt ? toDateInput(todo.dueAt) : state.prefillDate ? toDateInput(state.prefillDate) : '',
  );
  const [time, setTime] = useState(todo?.dueAt ? toTimeInput(todo.dueAt) : '');
  const [remind, setRemind] = useState(todo?.remindMinutes ?? 10);
  const [repeat, setRepeat] = useState<RepeatType>(todo?.repeat || 'none');
  const [priority, setPriority] = useState<Priority>(todo?.priority || 'none');
  const [extraRows, setExtraRows] = useState<{ date: string; time: string }[]>(
    (todo?.extraTimes || []).map((e) => ({ date: toDateInput(e.t), time: toTimeInput(e.t) })),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const addExtraRow = () => {
    if (extraRows.length >= 10) return;
    setExtraRows((rows) => [...rows, { date: '', time: '' }]);
  };

  const updateExtraRow = (i: number, field: 'date' | 'time', value: string) => {
    setExtraRows((rows) => rows.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));
  };

  const removeExtraRow = (i: number) => {
    setExtraRows((rows) => rows.filter((_, idx) => idx !== i));
  };

  const submit = async () => {
    if (!title.trim()) {
      setError('请输入标题');
      return;
    }
    setBusy(true);
    setError('');
    const dueAt = date ? new Date(`${date}T${time || '09:00'}:00`).getTime() : null;
    const extraTimes = extraRows
      .filter((r) => r.date)
      .map((r) => new Date(`${r.date}T${r.time || '09:00'}:00`).getTime());
    const input = {
      title: title.trim(),
      note: note.trim(),
      dueAt,
      remindMinutes: remind,
      repeat: date ? repeat : 'none',
      priority,
      extraTimes,
    };
    try {
      const saved = todo ? await api.updateTodo(todo.id, input) : await api.createTodo(input);
      onSaved(saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!todo) return;
    if (!window.confirm(`删除待办「${todo.title}」？`)) return;
    setBusy(true);
    setError('');
    try {
      await api.deleteTodo(todo.id);
      onDeleted(todo.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败');
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{todo ? '编辑待办' : '新建待办'}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <label className="field">
            <span>标题</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="要做什么？"
              maxLength={200}
              autoFocus
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span>日期</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="field">
              <span>时间（默认09:00）</span>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} disabled={!date} />
            </label>
          </div>

          <div className="field">
            <span className="field-label">附加时间点（同一待办的多个时间，各自独立提醒和完成）</span>
            {extraRows.map((r, i) => (
              <div key={i} className="extra-row">
                <input
                  type="date"
                  value={r.date}
                  onChange={(e) => updateExtraRow(i, 'date', e.target.value)}
                />
                <input
                  type="time"
                  value={r.time}
                  onChange={(e) => updateExtraRow(i, 'time', e.target.value)}
                />
                <button className="icon-btn danger" onClick={() => removeExtraRow(i)} aria-label="移除该时间点">
                  <X size={15} />
                </button>
              </div>
            ))}
            {extraRows.length < 10 && (
              <button className="btn-ghost small add-extra" onClick={addExtraRow}>
                <Plus size={13} />
                添加时间点
              </button>
            )}
          </div>

          <label className="field">
            <span>备注</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="补充说明…"
              rows={2}
              maxLength={2000}
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span>提醒</span>
              <select value={remind} onChange={(e) => setRemind(Number(e.target.value))}>
                {REMIND_OPTIONS.map((o) => (
                  <option key={o.v} value={o.v}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>重复</span>
              <select
                value={repeat}
                onChange={(e) => setRepeat(e.target.value as RepeatType)}
                disabled={!date}
              >
                {REPEAT_OPTIONS.map((o) => (
                  <option key={o.v} value={o.v}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="field">
            <span className="field-label">优先级</span>
            <div className="priority-row">
              {PRIORITY_OPTIONS.map((o) => (
                <button
                  key={o.v}
                  className={`priority-btn p-${o.v} ${priority === o.v ? 'sel' : ''}`}
                  onClick={() => setPriority(o.v)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {!date && <p className="form-hint">不设置日期则为普通待办，不会触发提醒</p>}
          {error && <p className="form-error">{error}</p>}
        </div>

        <div className="modal-foot">
          {todo && (
            <button className="btn-danger-ghost" onClick={remove} disabled={busy}>
              <Trash2 size={15} />
              删除
            </button>
          )}
          <div className="modal-foot-right">
            <button className="btn-ghost" onClick={onClose} disabled={busy}>
              取消
            </button>
            <button className="btn-primary" onClick={submit} disabled={busy}>
              {busy ? '保存中…' : '保存'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
