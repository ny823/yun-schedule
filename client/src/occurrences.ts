import type { Todo } from './types';

export interface Occurrence {
  ts: number;
  done: boolean;
  isPrimary: boolean;
}

export function occurrencesOf(t: Todo): Occurrence[] {
  const list: Occurrence[] = [];
  if (t.dueAt != null) list.push({ ts: t.dueAt, done: t.completed, isPrimary: true });
  for (const e of t.extraTimes) list.push({ ts: e.t, done: e.done, isPrimary: false });
  return list;
}

export function hasAnyOccurrence(t: Todo): boolean {
  return t.dueAt != null || t.extraTimes.length > 0;
}
