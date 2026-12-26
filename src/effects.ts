// Palkintoefektit: karkkisade ja disco (ilotulitus on omassa tiedostossaan).
import { sfx } from './audio';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function fullscreen(cls: string) {
  const root = document.createElement('div');
  root.className = `fxo ${cls}`;
  const c = document.createElement('canvas');
  root.appendChild(c);
  document.body.appendChild(root);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth;
  const H = window.innerHeight;
  c.width = W * dpr;
  c.height = H * dpr;
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  return { root, ctx, W, H };
}

// ---------------------------------------------------------------- karkkisade
interface Candy { x: number; y: number; vx: number; vy: number; rot: number; vr: number; size: number; e: string; floor: number; bounces: number; rest: boolean }
const CANDIES = ['🍬', '🍭', '🍫', '🍩', '🧁', '🍪', '🍓', '🍰', '🍦'];

export function launchCandyRain(onDone: () => void) {
  const { root, ctx, W, H } = fullscreen('candy');
  const list: Candy[] = [];
  const t0 = performance.now();
  let last = t0;
  let spawnAcc = 0;
  let closing = false;
  let raf = 0;
  let lastSound = 0;

  const close = () => {
    if (closing) return;
    closing = true;
    root.classList.add('out');
    setTimeout(() => {
      cancelAnimationFrame(raf);
      root.remove();
      onDone();
    }, 500);
  };
  root.addEventListener('pointerdown', close);

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    if (t < 7) {
      spawnAcc += dt * (t < 1 ? 10 : 16);
      while (spawnAcc >= 1) {
        spawnAcc--;
        const size = rnd(30, 58);
        list.push({
          x: rnd(0, W), y: -size, vx: rnd(-30, 30), vy: rnd(80, 220), rot: rnd(0, 6.28), vr: rnd(-3, 3),
          size, e: CANDIES[Math.floor(Math.random() * CANDIES.length)], floor: H - size / 2 - rnd(0, 70), bounces: 0, rest: false,
        });
      }
    }
    ctx.clearRect(0, 0, W, H);
    for (const p of list) {
      if (!p.rest) {
        p.vy += 900 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.y >= p.floor) {
          p.y = p.floor;
          if (p.bounces < 2 && p.vy > 220) {
            p.vy = -p.vy * 0.38;
            p.vx *= 0.6;
            p.bounces++;
            if (now - lastSound > 110) {
              sfx.candy();
              lastSound = now;
            }
          } else {
            p.rest = true;
            p.vy = 0;
            p.vr = 0;
          }
        }
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.font = `${p.size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.e, 0, 0);
      ctx.restore();
    }
    if (!closing) {
      if (t > 10) close();
      raf = requestAnimationFrame(frame);
    }
  };
  raf = requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- disco
export function launchDisco(avatarHtml: string, onDone: () => void) {
  const { root, ctx, W, H } = fullscreen('disco');
  const dancer = document.createElement('div');
  dancer.className = 'dancer';
  dancer.innerHTML = avatarHtml;
  root.appendChild(dancer);

  const t0 = performance.now();
  let closing = false;
  let raf = 0;
  const BASS = [110, 110, 165, 110, 131, 131, 196, 165];
  let step = 0;
  const beat = window.setInterval(() => {
    const s = step++ % 8;
    if (s % 2 === 0) sfx.kick();
    else sfx.hat();
    sfx.bass(BASS[s]);
  }, 250);

  const close = () => {
    if (closing) return;
    closing = true;
    clearInterval(beat);
    root.classList.add('out');
    setTimeout(() => {
      cancelAnimationFrame(raf);
      root.remove();
      onDone();
    }, 500);
  };
  root.addEventListener('pointerdown', close);

  const cx = W / 2;
  const ballY = Math.max(70, H * 0.1);
  const ballR = Math.min(W * 0.14, 62);
  const cols = 6;
  const rows = 5;
  const floorTop = H * 0.62;

  const frame = (now: number) => {
    const t = (now - t0) / 1000;
    const b = t * 2; // 120 bpm
    const pulse = 1 - (b % 1);
    ctx.fillStyle = '#12002b';
    ctx.fillRect(0, 0, W, H);

    // lattia: vilkkuvat ruudut
    const tw = W / cols;
    const th = (H - floorTop) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hue = (c * 55 + r * 40 + Math.floor(b) * 70) % 360;
        const on = (c + r + Math.floor(b)) % 2 === 0;
        ctx.fillStyle = `hsla(${hue},90%,${on ? 55 : 22}%,${on ? 0.75 : 0.5})`;
        ctx.fillRect(c * tw + 2, floorTop + r * th + 2, tw - 4, th - 4);
      }
    }

    // valokiilat
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI / 2 + Math.sin(t * 0.9 + i * 1.1) * 0.9;
      const len = H * 1.1;
      const w = 0.12 + 0.05 * Math.sin(t * 2 + i);
      const x1 = cx + Math.cos(a - w) * len;
      const y1 = ballY + Math.sin(a - w) * len;
      const x2 = cx + Math.cos(a + w) * len;
      const y2 = ballY + Math.sin(a + w) * len;
      const g = ctx.createLinearGradient(cx, ballY, cx + Math.cos(a) * len, ballY + Math.sin(a) * len);
      const hue = (i * 50 + t * 80) % 360;
      g.addColorStop(0, `hsla(${hue},100%,65%,.45)`);
      g.addColorStop(1, `hsla(${hue},100%,65%,0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, ballY);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // diskopallo
    ctx.strokeStyle = '#90a4ae';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, ballY - ballR);
    ctx.stroke();
    const gb = ctx.createRadialGradient(cx - ballR * 0.3, ballY - ballR * 0.3, ballR * 0.1, cx, ballY, ballR);
    gb.addColorStop(0, '#ffffff');
    gb.addColorStop(1, '#78909c');
    ctx.fillStyle = gb;
    ctx.beginPath();
    ctx.arc(cx, ballY, ballR, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, ballY, ballR, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(40,53,70,.55)';
    ctx.lineWidth = 1;
    for (let i = -6; i <= 6; i++) {
      const x = cx + ((i * ballR) / 6) + Math.sin(t * 1.2) * 4;
      ctx.beginPath();
      ctx.moveTo(x, ballY - ballR);
      ctx.lineTo(x, ballY + ballR);
      ctx.stroke();
      const y = ballY + (i * ballR) / 6;
      ctx.beginPath();
      ctx.moveTo(cx - ballR, y);
      ctx.lineTo(cx + ballR, y);
      ctx.stroke();
    }
    ctx.restore();

    // kimallus: pienet valopisteet seinillä
    for (let i = 0; i < 36; i++) {
      const a = t * 0.5 + i * 1.7;
      const r = (H * 0.25) + ((i * 37) % 100) / 100 * H * 0.5;
      const x = cx + Math.cos(a + i) * r * 0.9;
      const y = ballY + Math.abs(Math.sin(a * 0.8 + i)) * r;
      const tw2 = 0.4 + 0.6 * Math.abs(Math.sin(t * 5 + i));
      ctx.fillStyle = `hsla(${(i * 40 + t * 90) % 360},100%,80%,${tw2})`;
      ctx.beginPath();
      ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // iskuvälähdys
    ctx.fillStyle = `rgba(255,255,255,${pulse * 0.1})`;
    ctx.fillRect(0, 0, W, H);

    if (!closing) {
      if (t > 14) close();
      raf = requestAnimationFrame(frame);
    }
  };
  raf = requestAnimationFrame(frame);
}
