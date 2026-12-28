export type ThemeKey = 'default' | 'white' | 'warm' | 'green' | 'purple' | 'dark' | 'system';

export const THEMES: { key: ThemeKey; label: string; bg: string; card: string; border?: boolean }[] = [
  { key: 'default', label: '默认', bg: '#f2f4fa', card: '#ffffff' },
  { key: 'white', label: '素白', bg: '#f8f8f9', card: '#ffffff', border: true },
  { key: 'warm', label: '暖米', bg: '#f8f3ea', card: '#fffcf6' },
  { key: 'green', label: '抹茶', bg: '#edf5ee', card: '#fbfdfb' },
  { key: 'purple', label: '雾紫', bg: '#f1eefa', card: '#fbfaff' },
  { key: 'dark', label: '深色', bg: '#15171c', card: '#20232a' },
  { key: 'system', label: '跟随系统', bg: 'linear-gradient(135deg, #f0f2f8 50%, #15171c 50%)', card: '#ffffff' },
];

let mediaQuery: MediaQueryList | null = null;
let mediaHandler: ((e: MediaQueryListEvent) => void) | null = null;

export function applyTheme(key: string) {
  const k = THEMES.some((t) => t.key === key) ? key : 'default';
  if (mediaQuery && mediaHandler) mediaQuery.removeEventListener('change', mediaHandler);
  mediaQuery = null;
  mediaHandler = null;
  if (k === 'system') {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const resolve = () => {
      document.documentElement.dataset.theme = mq.matches ? 'dark' : 'default';
    };
    resolve();
    mediaQuery = mq;
    mediaHandler = resolve;
    mq.addEventListener('change', mediaHandler);
  } else {
    document.documentElement.dataset.theme = k;
  }
  try {
    localStorage.setItem('yrc_theme', k);
  } catch {
    /* ignore */
  }
}

export function initTheme() {
  let saved = 'default';
  try {
    saved = localStorage.getItem('yrc_theme') || 'default';
  } catch {
    /* ignore */
  }
  applyTheme(saved);
}

export type FontKey = 'default' | 'sans' | 'serif' | 'kai' | 'round';

export const FONTS: { key: FontKey; label: string; sample: string }[] = [
  { key: 'default', label: '默认', sample: '云日程' },
  { key: 'sans', label: '黑体', sample: '云日程' },
  { key: 'serif', label: '衬线', sample: '云日程' },
  { key: 'kai', label: '楷体', sample: '云日程' },
  { key: 'round', label: '圆体', sample: '云日程' },
];

export function applyFont(key: string) {
  const k = FONTS.some((f) => f.key === key) ? key : 'default';
  document.documentElement.dataset.font = k;
  try {
    localStorage.setItem('yrc_font', k);
  } catch {
    /* ignore */
  }
}

export function initFont() {
  let saved = 'default';
  try {
    saved = localStorage.getItem('yrc_font') || 'default';
  } catch {
    /* ignore */
  }
  applyFont(saved);
}
