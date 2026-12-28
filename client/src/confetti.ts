const COLORS = ['#4f6ef7', '#7b5cf0', '#2fbf71', '#f59e0b', '#e5484d', '#38bdf8'];

export function burstConfetti(x?: number, y?: number) {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  } catch {
    /* ignore */
  }
  const cx = x ?? window.innerWidth / 2;
  const cy = y ?? window.innerHeight / 2;
  for (let i = 0; i < 18; i++) {
    const el = document.createElement('span');
    el.className = 'confetti';
    const size = 6 + Math.random() * 6;
    const angle = Math.random() * Math.PI * 2;
    const dist = 40 + Math.random() * 100;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 30;
    const rect = Math.random() > 0.5 ? size : size * 0.55;
    el.style.cssText = `left:${cx}px;top:${cy}px;width:${size}px;height:${rect}px;background:${
      COLORS[i % COLORS.length]
    };--dx:${dx}px;--dy:${dy}px;--rot:${Math.random() * 540 - 270}deg;`;
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 1500);
  }
}
