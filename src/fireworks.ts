// Iso ilotulitusraketti: koko ruudun canvas, ~10 s. Napautus sulkee aikaisemmin.
import { sfx } from './audio';

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }
interface Rocket { x: number; y: number; vy: number; ty: number; color: string; big: boolean; trail: { x: number; y: number }[] }

const COLORS = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb', '#ff6e40', '#ffffff'];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export function launchFireworks(onDone: () => void) {
  const c = document.createElement('canvas');
  c.className = 'fw';
  document.body.appendChild(c);
  const ctx = c.getContext('2d')!;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth;
  const H = window.innerHeight;
  c.width = W * dpr;
  c.height = H * dpr;
  ctx.scale(dpr, dpr);

  const particles: Particle[] = [];
  const rockets: Rocket[] = [];
  const DURATION = 10;
  // aikataulu: [aika s, iso?]
  const schedule: [number, boolean][] = [[0.2, true], [1.6, false], [2.2, false], [2.8, false], [3.4, false], [4.2, true], [5, false], [5.4, false], [6, false], [6.6, false], [7.2, false], [7.8, true], [8.0, true], [8.2, true]];
  let si = 0;
  let t0 = performance.now();
  let last = t0;
  let closing = false;
  let raf = 0;

  const spawn = (big: boolean) => {
    const ty = H * (big ? 0.22 + Math.random() * 0.08 : 0.15 + Math.random() * 0.35);
    const x = big ? W * (0.35 + Math.random() * 0.3) : W * (0.12 + Math.random() * 0.76);
    rockets.push({ x, y: H, vy: -((H - ty) / (big ? 1.1 : 0.9)), ty, color: pick(COLORS), big, trail: [] });
    sfx.whistle();
  };

  const explode = (x: number, y: number, color: string, big: boolean) => {
    sfx.boom();
    const n = big ? 240 : 80;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const ring = big && i % 3 === 0; // iso: osa rengasta
      const sp = ring ? 230 : (big ? 90 + Math.random() * 270 : 60 + Math.random() * 170);
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, max: 1.1 + Math.random() * 0.9,
        color: big ? pick(COLORS) : color, size: big ? 2.6 : 2,
      });
    }
  };

  const close = () => {
    if (closing) return;
    closing = true;
    c.classList.add('out');
    setTimeout(() => {
      cancelAnimationFrame(raf);
      c.remove();
      onDone();
    }, 500);
  };
  c.addEventListener('pointerdown', close);

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    while (si < schedule.length && t >= schedule[si][0]) spawn(schedule[si++][1]);

    ctx.fillStyle = 'rgba(8,10,40,0.28)';
    ctx.fillRect(0, 0, W, H);

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.y += r.vy * dt;
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 14) r.trail.shift();
      ctx.strokeStyle = '#ffe0b2';
      ctx.lineWidth = r.big ? 4 : 2.5;
      ctx.beginPath();
      r.trail.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      if (r.y <= r.ty) {
        explode(r.x, r.y, r.color, r.big);
        rockets.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life > p.max) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 150 * dt;
      p.vx *= 0.992;
      p.vy *= 0.992;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (!closing) {
      if (t > DURATION && si >= schedule.length && rockets.length === 0 && particles.length === 0) close();
      raf = requestAnimationFrame(frame);
    }
  };
  t0 = performance.now();
  last = t0;
  raf = requestAnimationFrame(frame);
}
