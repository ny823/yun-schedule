export type RepeatType = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type Priority = 'none' | 'low' | 'medium' | 'high';

export interface Todo {
  id: number;
  title: string;
  note: string;
  dueAt: number | null;
  remindMinutes: number;
  repeat: RepeatType;
  priority: Priority;
  completed: boolean;
  completedAt: number | null;
  extraTimes: ExtraTime[];
  createdAt: number;
  updatedAt: number;
}

export interface ExtraTime {
  t: number;
  done: boolean;
}

export interface TodoInput {
  title: string;
  note: string;
  dueAt: number | null;
  remindMinutes: number;
  repeat: RepeatType;
  priority: Priority;
  extraTimes?: number[];
}

export interface User {
  id: number;
  username: string;
  avatar: string;
}

export interface DueReminder {
  id: number;
  title: string;
  note: string;
  dueAt: number;
  remindMinutes: number;
  priority: Priority;
}
