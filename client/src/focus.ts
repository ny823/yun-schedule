import { useCallback, useEffect, useRef, useState } from 'react';

export type FocusMode = 'focus' | 'short' | 'long';

export interface Durations {
  focus: number;
  short: number;
  long: number;
}

interface FocusState {
  mode: FocusMode;
  endsAt: number | null;
  remaining: number;
  durations: Durations;
  autoStart: boolean;
  sessionsToday: number;
  sessionsTotal: number;
  date: string;
}

const KEY = 'yrc_focus';
const DEFAULT_DURATIONS: Durations = { focus: 25, short: 5, long: 15 };

function load(): FocusState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) throw new Error('empty');
    const s = JSON.parse(raw);
    if (typeof s !== 'object' || !s.durations) throw new Error('bad');
    const d = {
      focus: clampNum(s.durations.focus, 25),
      short: clampNum(s.durations.short, 5),
      long: clampNum(s.durations.long, 15),
    };
    return {
      mode: ['focus', 'short', 'long'].includes(s.mode) ? s.mode : 'focus',
      endsAt: typeof s.endsAt === 'number' ? s.endsAt : null,
      remaining: typeof s.remaining === 'number' && s.remaining > 0 ? s.remaining : 0,
      durations: d,
      autoStart: !!s.autoStart,
      sessionsToday: typeof s.sessionsToday === 'number' ? s.sessionsToday : 0,
      sessionsTotal: typeof s.sessionsTotal === 'number' ? s.sessionsTotal : 0,
      date: typeof s.date === 'string' ? s.date : new Date().toDateString(),
    };
  } catch {
    return {
      mode: 'focus',
      endsAt: null,
      remaining: 0,
      durations: { ...DEFAULT_DURATIONS },
      autoStart: false,
      sessionsToday: 0,
      sessionsTotal: 0,
      date: new Date().toDateString(),
    };
  }
}

function clampNum(v: unknown, def: number): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 1 || n > 180) return def;
  return Math.round(n);
}

export function useFocusTimer(onFinish: (mode: FocusMode) => void) {
  const [state, setState] = useState<FocusState>(load);
  const stateRef = useRef(state);
  stateRef.current = state;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const save = useCallback((s: FocusState) => {
    setState(s);
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  }, []);

  const durationOf = useCallback(
    (mode: FocusMode) => stateRef.current.durations[mode] * 60000,
    [],
  );

  const finish = useCallback(
    (mode: FocusMode) => {
      const s = stateRef.current;
      const today = new Date().toDateString();
      const sameDay = s.date === today;
      const sessionsToday = (sameDay ? s.sessionsToday : 0) + (mode === 'focus' ? 1 : 0);
      const nextMode: FocusMode =
        mode === 'focus' ? (sessionsToday % 4 === 0 ? 'long' : 'short') : 'focus';
      const next: FocusState = {
        ...s,
        mode: nextMode,
        endsAt: null,
        remaining: 0,
        sessionsToday,
        sessionsTotal: s.sessionsTotal + (mode === 'focus' ? 1 : 0),
        date: today,
      };
      if (s.autoStart) {
        next.endsAt = Date.now() + next.durations[nextMode] * 60000;
      }
      save(next);
      onFinishRef.current(mode);
    },
    [save],
  );

  // 每 500ms 刷新 + 到点触发完成
  useEffect(() => {
    const iv = window.setInterval(() => {
      const s = stateRef.current;
      if (s.endsAt && Date.now() >= s.endsAt) {
        finish(s.mode);
      }
      // 每次 tick 都触发一次重渲染，用于刷新圆环
      setNow(Date.now());
    }, 500);
    return () => window.clearInterval(iv);
  }, [finish]);

  const [, setNow] = useState(Date.now());

  const remainingMs = state.endsAt
    ? Math.max(0, state.endsAt - Date.now())
    : state.remaining > 0
      ? state.remaining
      : durationOf(state.mode);

  const start = useCallback(() => {
    const s = stateRef.current;
    save({
      ...s,
      endsAt: Date.now() + (s.remaining > 0 ? s.remaining : durationOf(s.mode)),
      remaining: 0,
    });
  }, [save, durationOf]);

  const pause = useCallback(() => {
    const s = stateRef.current;
    if (!s.endsAt) return;
    save({ ...s, remaining: Math.max(0, s.endsAt - Date.now()), endsAt: null });
  }, [save]);

  const reset = useCallback(() => {
    const s = stateRef.current;
    save({ ...s, remaining: 0, endsAt: null });
  }, [save]);

  const switchMode = useCallback(
    (mode: FocusMode) => {
      const s = stateRef.current;
      save({ ...s, mode, remaining: 0, endsAt: null });
    },
    [save],
  );

  const setDuration = useCallback(
    (mode: FocusMode, minutes: number) => {
      const s = stateRef.current;
      const durations = { ...s.durations, [mode]: clampNum(minutes, s.durations[mode]) };
      save({ ...s, durations, remaining: 0, endsAt: null });
    },
    [save],
  );

  const setAutoStart = useCallback(
    (v: boolean) => {
      const s = stateRef.current;
      save({ ...s, autoStart: v });
    },
    [save],
  );

  return {
    mode: state.mode,
    running: !!state.endsAt,
    remainingMs,
    durations: state.durations,
    autoStart: state.autoStart,
    sessionsToday: state.sessionsToday,
    sessionsTotal: state.sessionsTotal,
    start,
    pause,
    reset,
    switchMode,
    setDuration,
    setAutoStart,
  };
}
