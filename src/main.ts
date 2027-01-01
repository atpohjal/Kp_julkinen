import './style.css';
import { avatarHead, avatarSvg, BASES, ITEMS, itemById, SLOTS, type Slot } from './avatar';
import {
  clipKeys, deleteClip, fxKey, getClip, playFx, playLetter, playWord, preload, refreshClipKeys, saveClip, sfx,
  startRecording, stopAudio, wordKey, type Recording,
} from './audio';
import { launchCandyRain, launchDisco } from './effects';
import { launchFireworks } from './fireworks';
import { pirateScene, skiSvg, SKI_FINAL, SKI_TOTAL, snowSvg, SNOW_PARTS, treeSvg, type Theme } from './scenes';
import { nextWorld, rotated } from './worlds';
import { ALL, CORE, isVowel, sortAlpha } from './letters';
import { pickOptions, pickTarget, type RoundCtx } from './selector';
import { accuracy, recordAnswer, replaceState, resetAll, save, state } from './state';

const app = document.getElementById('app')!;
const rng = Math.random;
// Ostettavat palkintoefektit (kertakäyttöisiä; voi ostaa useita)
const EFFECTS = [
  { id: 'candy', icon: '🍬', name: 'Karkkisade', desc: 'Taivaalta sataa karkkeja!', price: 50 },
  { id: 'disco', icon: '🪩', name: 'Disco', desc: 'Hahmosi tanssii diskossa!', price: 70 },
  { id: 'rocket', icon: '🚀', name: 'Iso ilotulitusraketti', desc: 'Koko ruudun ilotulitus!', price: 100 },
];
const priceOf = (e: { id: string; price: number }) => state.settings.prices[e.id] ?? e.price;
const minEffectPrice = () => Math.min(...EFFECTS.map(priceOf));
const BUBBLE_ICON = `<svg class="bico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#d7f0ff" stroke="#4fc3f7" stroke-width="1.6"/><ellipse cx="8.2" cy="8" rx="3.2" ry="2" fill="#fff" opacity=".9"/><circle cx="16" cy="16" r="1.6" fill="#f8bbd0"/></svg>`;
// Kenttien järjestys kiertää: katso worlds.ts (WORLD_ORDER)
const WORLDS: { id: Theme; icon: string; name: string }[] = [
  { id: 'snow', icon: '⛄', name: 'Lumiukko' },
  { id: 'tree', icon: '🪓🎄', name: 'Joulukuusi' },
  { id: 'pirate', icon: '🏴‍☠️', name: 'Merirosvo' },
  { id: 'bubble', icon: BUBBLE_ICON, name: 'Saippuakuplat' },
  { id: 'ski', icon: '🎿', name: 'Pimeä metsä' },
];
const THEME_ICON: Record<Theme, string> = { snow: '⛄', tree: '🪓', pirate: '🎈', bubble: BUBBLE_ICON, ski: '🎿' };
const stockOf = (id: string) => state.stock[id] ?? 0;
const debug = location.search.includes('debug');

type Screen = 'menu' | 'worlds' | 'avatar' | 'game' | 'summary' | 'shop' | 'parent';
let screen: Screen = 'menu';
let lastRendered: Screen | null = null;

// ------------------------------------------------------------------ apurit
const avatarView = () => ({ base: state.avatar.base, equipped: state.avatar.equipped });
const gemBadge = (id = '') => `<div class="gem-badge" ${id ? `id="${id}"` : ''}>💎 ${state.gems}</div>`;
const letterStatus = () => state.settings.enabled.filter((l) => !clipKeys.has(l));
const cheapestUnowned = () =>
  Math.min(Infinity, ...ITEMS.filter((i) => !state.avatar.owned.includes(i.id)).map((i) => i.price));

function go(s: Screen) {
  screen = s;
  stopAudio();
  clearReplayTimer();
  if (s === 'game') enterGame();
  else render();
}

// ------------------------------------------------------------------ pelin tila
interface Round {
  q: number; // montako kysymystä on jo vastattu
  size: number;
  counts: Record<string, number>;
  retry: { letter: string; notBefore: number }[];
  retried: Set<string>;
  target: string;
  options: string[];
  wrong: string[];
  locked: boolean;
  popped: number;
  misses: number;
  earned: number;
  results: ('ok' | 'miss')[];
  theme: Theme;
  prompt: 'ph' | 'word'; // alkaako kysymys äänteellä vai sanalla
}
let round: Round | null = null;
let theme: Theme = 'snow';
const history: string[] = []; // säilyy kierrosten yli (istunnon ajan)
let replayTimer: number | undefined;

function clearReplayTimer() {
  if (replayTimer) clearInterval(replayTimer);
  replayTimer = undefined;
}

function enterGame() {
  const s = state.settings;
  if (s.enabled.length < 2) {
    alert('Valitse vähintään 2 kirjainta (⚙️ → Kirjaimet).');
    return go('menu');
  }
  round = {
    q: 0, size: s.roundSize, counts: {}, retry: [], retried: new Set(), target: '', options: [],
    wrong: [], locked: true, popped: 0, misses: 0, earned: 0, results: [], theme, prompt: 'ph',
  };
  lastRendered = 'game';
  state.lastWorld = theme; // kiertojärjestys: seuraava tarjottava on aina eri kenttä
  save();
  if (theme === 'pirate') delete document.body.dataset.theme;
  else document.body.dataset.theme = theme === 'bubble' ? 'bubble' : theme === 'ski' ? 'night' : 'snow';
  preload([...s.enabled.flatMap((l) => [l, wordKey(l)]), fxKey('ok'), fxKey('wrong'), fxKey('done')]);
  app.innerHTML = `
    <div class="screen game theme-${theme}">
      <div class="topbar">
        <button class="icon-btn" data-act="quit" aria-label="Lopeta">✕</button>
        <div class="dots" id="dots"></div>
        ${gemBadge('gems')}
      </div>
      <div class="stage" id="stage">${
        theme === 'pirate' ? pirateScene(round.size)
        : theme === 'bubble' ? '<div class="bubblefield" id="options"></div>'
        : `<div class="lift" id="lift">${theme === 'tree' ? treeSvg(avatarView()) : theme === 'ski' ? skiSvg(avatarView(), round.size) : snowSvg(avatarView())}</div>`
      }</div>
      <div class="ctrl">
        <button class="replay" data-act="replay">🔊 Kuuntele uudelleen</button>
        <button class="replay hint" id="hintBtn" data-act="hint" hidden>💡 Vihje</button>
      </div>
      ${theme === 'bubble' ? '' : '<div class="options" id="options"></div>'}
    </div>`;
  updateDots();
  nextQuestion();
}

function updateDots() {
  const r = round!;
  const el = document.getElementById('dots');
  if (!el) return;
  el.innerHTML = Array.from({ length: r.size }, (_, i) => {
    const cls = r.results[i] ?? (i === r.q ? 'cur' : '');
    return `<i class="${cls}"></i>`;
  }).join('');
}

function nextQuestion() {
  const r = round!;
  if (r.q >= r.size) return endRound();
  const ctx: RoundCtx = {
    enabled: state.settings.enabled,
    stats: state.stats,
    history,
    roundCounts: r.counts,
    retryQueue: r.retry,
    qIndex: r.q,
    roundSize: r.size,
    rng,
  };
  r.target = pickTarget(ctx);
  history.push(r.target);
  r.counts[r.target] = (r.counts[r.target] ?? 0) + 1;
  r.options = pickOptions(r.target, state.settings.enabled, state.settings.optionCount, state.settings.similar, rng);
  r.wrong = [];
  r.locked = false;

  const el = document.getElementById('options')!;
  if (debug) el.dataset.target = r.target;
  if (r.theme === 'bubble') {
    el.className = 'bubblefield';
    spawnBubbles(el, r.options);
  } else {
    el.className = `options n${r.options.length}`;
    el.innerHTML = r.options.map((l) => `<button class="opt" data-act="pick" data-l="${l}">${l}</button>`).join('');
  }
  updateDots();

  // Kysymys alkaa äänteellä tai (jos sana on äänitetty) sanalla; vihjenappi soittaa toisen
  const hasWord = clipKeys.has(wordKey(r.target));
  const pm = state.settings.promptMode;
  r.prompt = hasWord && (pm === 'word' || (pm === 'mixed' && rng() < 0.4)) ? 'word' : 'ph';
  const hintBtn = document.getElementById('hintBtn');
  if (hintBtn) hintBtn.hidden = !(state.settings.hints && (r.prompt === 'ph' ? hasWord : true));
  if (debug) el.dataset.prompt = r.prompt;
  playPrompt(r);

  clearReplayTimer();
  if (state.settings.autoReplay) replayTimer = window.setInterval(() => !r.locked && playPrompt(r), 9000);
}

// ---- saippuakuplat: kirjaimet leijuvat hitaasti kuplissa, oikea kupla puhkaistaan
interface Bub { el: HTMLElement; x: number; y: number; vx: number; vy: number; r: number }
let bubs: Bub[] = [];
let bubRaf = 0;

function spawnBubbles(field: HTMLElement, letters: string[]) {
  cancelAnimationFrame(bubRaf);
  field.innerHTML = '';
  bubs = [];
  const W = field.clientWidth || 320;
  const H = field.clientHeight || 420;
  const n = letters.length;
  const r = Math.max(38, Math.min(92, Math.sqrt((W * H * 0.3) / (n * Math.PI))));
  for (const l of letters) {
    let x = W / 2;
    let y = H / 2;
    for (let t = 0; t < 80; t++) {
      x = r + Math.random() * Math.max(1, W - 2 * r);
      y = r + Math.random() * Math.max(1, H - 2 * r);
      if (bubs.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r + 6)) break;
    }
    const ang = Math.random() * Math.PI * 2;
    const sp = 26 + Math.random() * 20; // hidas leijunta (px/s)
    const el = document.createElement('button');
    el.className = 'bubble';
    el.dataset.act = 'pick';
    el.dataset.l = l;
    el.setAttribute('aria-label', l);
    el.style.width = el.style.height = `${(2 * r).toFixed(0)}px`;
    el.style.fontSize = `${(r * 1.05).toFixed(0)}px`;
    el.innerHTML = `<span class="bi">${l}</span>`;
    field.appendChild(el);
    bubs.push({ el, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r });
  }
  let last = performance.now();
  const tick = (now: number) => {
    if (screen !== 'game' || round?.theme !== 'bubble' || !field.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const w = field.clientWidth;
    const h = field.clientHeight;
    for (const b of bubs) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); } else if (b.x > w - b.r) { b.x = w - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); } else if (b.y > h - b.r) { b.y = h - b.r; b.vy = -Math.abs(b.vy); }
    }
    for (let i = 0; i < bubs.length; i++) {
      for (let j = i + 1; j < bubs.length; j++) {
        const a = bubs[i];
        const c = bubs[j];
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = a.r + c.r;
        if (d < min && d > 0.01) {
          const nx = dx / d;
          const ny = dy / d;
          const push = (min - d) / 2;
          a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
          const rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
          if (rel > 0) { a.vx -= nx * rel; a.vy -= ny * rel; c.vx += nx * rel; c.vy += ny * rel; }
        }
      }
    }
    for (const b of bubs) {
      const sp = Math.hypot(b.vx, b.vy) || 1;
      const k = sp > 52 ? 52 / sp : sp < 22 ? 22 / sp : 1; // pidä liike hitaana mutta elävänä
      b.vx *= k; b.vy *= k;
      b.el.style.transform = `translate(${(b.x - b.r).toFixed(1)}px,${(b.y - b.r).toFixed(1)}px)`;
    }
    bubRaf = requestAnimationFrame(tick);
  };
  tick(performance.now());
}

// ---- pimeä metsä: oikea vastaus sytyttää nuotion, näkyvyys kasvaa ja hahmo hiihtää eteenpäin
function setSkiScroll(sc: number) {
  for (const [id, f] of [['nearL', 1], ['grnd', 1], ['fireL', 1], ['farL', 0.5]] as const) {
    const e = document.getElementById(id);
    if (e) e.style.transform = `translateX(${(-sc * f).toFixed(1)}px)`;
  }
}

function setSkiLight(R: number) {
  const c = document.getElementById('light');
  if (!c) return;
  c.setAttribute('r', String(R));
  c.style.setProperty('r', `${R}px`);
}

function skiStep(k: number, r: Round, fast: boolean) {
  document.getElementById(`fire${k}`)?.classList.add('lit');
  sfx.ignite();
  setTimeout(() => {
    if (screen !== 'game' || round !== r) return;
    const frac = (k + 1) / r.size;
    setSkiScroll(frac * SKI_TOTAL);
    setSkiLight(80 + 330 * frac);
    if (!fast) restartAnim(document.getElementById('skier'), 'glide');
    if (k + 1 >= r.size) setTimeout(skiDawn, fast ? 400 : 1100);
  }, fast ? 60 : 420);
}

function skiDawn() {
  if (screen !== 'game' || round?.theme !== 'ski') return;
  document.getElementById('skiscene')?.classList.add('dawn'); // aamu koittaa, metsä jää taakse
  setSkiScroll(SKI_FINAL);
  setSkiLight(900);
  restartAnim(document.getElementById('skier'), 'glide');
  document.getElementById('sparkles')?.classList.add('on');
}

function playPrompt(r: Round): Promise<unknown> {
  return r.prompt === 'word' ? playWord(r.target) : playLetter(r.target);
}

function onHint(): Promise<unknown> | undefined {
  const r = round;
  if (!r || r.locked) return;
  return r.prompt === 'ph' ? playWord(r.target) : playLetter(r.target);
}

/** Painike näyttää heti "painettu"-tilan ja on lukossa, kunnes ääni on soinut loppuun (ei tuplapainalluksia). */
function busy(btn: HTMLElement, work: Promise<unknown> | undefined) {
  if (!work) return;
  btn.classList.add('busy');
  (btn as HTMLButtonElement).disabled = true;
  void Promise.race([work, new Promise((r) => setTimeout(r, 4000))]).then(() =>
    setTimeout(() => {
      btn.classList.remove('busy');
      (btn as HTMLButtonElement).disabled = false;
    }, 250),
  );
}

const PIRATE_DROP = 26; // % hahmon korkeudesta: matka viimeiseen palloon mennessä
const PIRATE_SPLASH = 56; // % hahmon korkeudesta: lopullinen sukellus mereen

function pirateFall() {
  if (screen !== 'game' || round?.theme !== 'pirate') return;
  const lift = document.getElementById('lift');
  if (!lift) return;
  lift.style.transition = 'transform .75s cubic-bezier(.55,0,1,.7)';
  lift.style.transform = `translateY(${PIRATE_SPLASH}%)`;
  setTimeout(() => {
    sfx.splash();
    document.getElementById('splash')?.classList.add('on');
    lift.style.transition = 'transform .5s ease-out';
    lift.style.transform = `translateY(${PIRATE_SPLASH - 5}%)`; // pomppaa hieman pinnalle kellumaan
  }, 700);
}

const SVGNS = 'http://www.w3.org/2000/svg';

const WOOD = ['#e0b87a', '#c99a5b', '#f0d29a', '#a1887f'];

/** Puun päreitä lentää iskukohdasta kaarena. */
function spawnChips(big = false) {
  const g = document.getElementById('chips');
  if (!g) return;
  const n = big ? 28 : 14;
  for (let i = 0; i < n; i++) {
    const c = document.createElementNS(SVGNS, 'rect');
    const h = 6 + Math.random() * 7;
    c.setAttribute('x', '203');
    c.setAttribute('y', String(238 + Math.random() * 16));
    c.setAttribute('width', (2.2 + Math.random() * 2).toFixed(1));
    c.setAttribute('height', h.toFixed(1));
    c.setAttribute('rx', '0.8');
    c.setAttribute('fill', WOOD[Math.floor(Math.random() * WOOD.length)]);
    c.setAttribute('class', 'splinter');
    c.style.setProperty('--dx', `${-(15 + Math.random() * (big ? 95 : 65))}px`);
    c.style.setProperty('--dy', `${-(25 + Math.random() * (big ? 90 : 60))}px`);
    c.style.setProperty('--rot', `${(Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 400)}deg`);
    g.appendChild(c);
    setTimeout(() => c.remove(), 900);
  }
}

// oksien reunat (näyttökoordinaatit), joista lumi tipahtaa
const BRANCH_TIPS: [number, number][] = [
  [176, 228], [190, 230], [240, 230], [254, 228], [184, 189], [196, 190], [234, 190], [247, 189], [194, 149], [206, 150], [226, 150], [237, 149],
];

/** Lunta tipahtaa oksilta joka iskulla; oksien lumi myös ohenee. */
function dropSnow(frac: number, big = false) {
  const g = document.getElementById('clumps');
  if (g) {
    const n = big ? 16 : 6;
    for (let i = 0; i < n; i++) {
      const [x, y] = BRANCH_TIPS[Math.floor(Math.random() * BRANCH_TIPS.length)];
      const c = document.createElementNS(SVGNS, 'ellipse');
      c.setAttribute('cx', (x + (Math.random() - 0.5) * 10).toFixed(1));
      c.setAttribute('cy', (y + (Math.random() - 0.5) * 4).toFixed(1));
      c.setAttribute('rx', (3 + Math.random() * 4).toFixed(1));
      c.setAttribute('ry', (2.4 + Math.random() * 2.6).toFixed(1));
      c.setAttribute('class', 'clump');
      c.style.setProperty('--dx', `${(Math.random() - 0.5) * 22}px`);
      c.style.setProperty('--fall', `${40 + Math.random() * 40}px`);
      c.style.animationDelay = `${Math.random() * 0.12}s`;
      g.appendChild(c);
      setTimeout(() => c.remove(), 1200);
    }
  }
  document.querySelectorAll<SVGElement>('.treescene .cap').forEach((el) => (el.style.opacity = String(1 - 0.8 * frac)));
}

function treeFall() {
  if (screen !== 'game' || round?.theme !== 'tree') return;
  document.getElementById('tree')?.classList.add('fall');
  setTimeout(() => {
    if (screen !== 'game') return;
    sfx.thud();
    const stage = document.getElementById('stage');
    stage && restartAnim(stage, 'shake');
    const g = document.getElementById('puffs');
    for (let i = 0; i < 6 && g; i++) {
      const c = document.createElementNS(SVGNS, 'circle');
      c.setAttribute('cx', String(240 + i * 26));
      c.setAttribute('cy', '262');
      c.setAttribute('r', String(10 + (i % 3) * 5));
      c.setAttribute('class', 'puff');
      g.appendChild(c);
      setTimeout(() => c.classList.add('on'), i * 40);
    }
    document.getElementById('sparkles')?.classList.add('on');
  }, 1050);
}

function restartAnim(el: Element | null, cls: string) {
  if (!el) return;
  el.classList.remove(cls);
  void (el as HTMLElement | SVGElement).getBoundingClientRect(); // pakota uudelleenlaskenta, jotta animaatio alkaa alusta
  el.classList.add(cls);
}

/** Yksi askel eteenpäin kentässä: pallo poksahtaa / lumipallo vierii ja lumiukko kasvaa. */
function advanceScene(fast = false) {
  const r = round!;
  const idx = r.popped;
  r.popped++;
  if (r.theme === 'pirate') {
    document.getElementById(`bl${idx}`)?.classList.add('pop');
    sfx.pop();
    // merirosvo laskeutuu hieman jokaisesta pallosta; viimeisen jälkeen hän putoaa mereen
    const lift = document.getElementById('lift');
    if (lift) lift.style.transform = `translateY(${((r.popped / r.size) * PIRATE_DROP).toFixed(1)}%)`;
    if (r.popped >= r.size) setTimeout(pirateFall, 650);
    return;
  }
  if (r.theme === 'bubble') {
    sfx.pop();
    return;
  }
  if (r.theme === 'ski') {
    skiStep(idx, r, fast);
    return;
  }
  if (r.theme === 'tree') {
    const last = r.popped >= r.size;
    const frac = r.popped / r.size;
    if (!fast) {
      restartAnim(document.getElementById('axe'), 'swing');
      restartAnim(document.getElementById('snowAv'), 'push');
    }
    setTimeout(() => {
      if (screen !== 'game' || round !== r) return;
      document.getElementById('notch')?.style.setProperty('--p', (0.08 + 0.92 * frac).toFixed(2));
      restartAnim(document.getElementById('treeWob'), 'wobble');
      spawnChips(last);
      dropSnow(frac, last);
      sfx.chop();
      if (last) setTimeout(treeFall, 180); // viimeinen isku kaataa kuusen
    }, fast ? 0 : 330);
    return;
  }
  const from = Math.floor((idx * SNOW_PARTS) / r.size);
  const to = Math.floor((r.popped * SNOW_PARTS) / r.size);
  if (!fast) {
    restartAnim(document.getElementById('ball'), 'roll');
    restartAnim(document.getElementById('snowAv'), 'push');
  }
  setTimeout(() => {
    for (let i = from; i < to; i++) document.getElementById(`pt${i}`)?.classList.add(i < 3 ? 'roll' : 'pop');
    sfx.pop();
    if (r.popped >= r.size) document.getElementById('sparkles')?.classList.add('on');
  }, fast ? 0 : 480);
}

function finishQuestion(ok: boolean) {
  const r = round!;
  r.locked = true;
  clearReplayTimer();
  const first = r.wrong.length === 0;
  recordAnswer(r.target, first, r.wrong);
  if (!first && !r.retried.has(r.target)) {
    r.retried.add(r.target);
    r.retry.push({ letter: r.target, notBefore: r.q + 4 });
  }
  r.results.push(ok ? 'ok' : 'miss');
  if (!ok) r.misses++;
  r.q++;
  updateDots();
  setTimeout(() => screen === 'game' && round === r && nextQuestion(), ok ? (clipKeys.has(fxKey('ok')) ? 1300 : 1000) : 1700);
}

function onPick(btn: HTMLButtonElement) {
  const r = round;
  if (!r || r.locked) return;
  const l = btn.dataset.l!;
  if (l === r.target) {
    btn.classList.add('right');
    playFx('ok', sfx.ok);
    advanceScene();
    state.gems++;
    r.earned++;
    save();
    const g = document.getElementById('gems');
    if (g) g.textContent = `💎 ${state.gems}`;
    finishQuestion(true);
  } else {
    r.wrong.push(l);
    btn.classList.add('wrong');
    btn.disabled = true;
    playFx('wrong');
    if (r.wrong.length >= 2) {
      document.querySelector<HTMLElement>(`[data-act="pick"][data-l="${r.target}"]`)?.classList.add('reveal');
      setTimeout(() => playPrompt(r), 500);
      finishQuestion(false);
    } else {
      setTimeout(() => !r.locked && playPrompt(r), clipKeys.has(fxKey('wrong')) ? 1200 : 450);
    }
  }
}

function endRound() {
  const r = round!;
  r.locked = true;
  // kenttä valmistuu itsestään: pallot poksahtavat / lumiukko valmistuu loppuun
  const left = r.size - r.popped;
  for (let i = 0; i < left; i++) setTimeout(() => screen === 'game' && advanceScene(true), 140 * i);
  if (left === 0 && r.theme === 'snow') document.getElementById('sparkles')?.classList.add('on');
  if (r.theme === 'bubble') {
    // loput kuplat puhkeavat kierroksen päätteeksi
    document.querySelectorAll('.bubble:not(.right)').forEach((b, i) =>
      setTimeout(() => {
        b.classList.add('right');
        if (i < 3) sfx.pop();
      }, 120 * i),
    );
  }
  setTimeout(() => {
    if (screen !== 'game') return;
    const bonus = r.misses === 0 ? 5 : 0;
    state.gems += bonus;
    r.earned += bonus;
    save();
    playFx('done', sfx.cheer);
    screen = 'summary';
    render();
  }, 140 * left + (r.theme === 'snow' ? 1300 : r.theme === 'bubble' ? 1500 : r.theme === 'ski' ? (left > 0 ? 3400 : 2800) : left > 0 ? 2800 : 2000));
}

// ------------------------------------------------------------------ näkymät
function shopIcon() {
  const stripes = Array.from({ length: 6 }, (_, i) => {
    const t0 = 16 + i * 14.67, t1 = t0 + 14.67, b0 = 8 + i * 17.33, b1 = b0 + 17.33;
    return `<polygon points="${t0},14 ${t1},14 ${b1},44 ${b0},44" fill="${i % 2 ? '#fff' : '#e53935'}"/>`;
  }).join('');
  const scallops = Array.from({ length: 6 }, (_, i) => `<circle cx="${16.7 + i * 17.33}" cy="44" r="8.67" fill="${i % 2 ? '#fff' : '#e53935'}"/>`).join('');
  return `<svg class="shopico" viewBox="0 0 120 100" aria-hidden="true">
    <rect x="14" y="44" width="92" height="50" rx="4" fill="#ffe0b2"/>
    ${stripes}${scallops}
    <rect x="50" y="62" width="20" height="32" rx="3" fill="#8d6e63"/><circle cx="66" cy="78" r="1.8" fill="#ffd54f"/>
    <rect x="21" y="58" width="23" height="20" rx="3" fill="#81d4fa"/><rect x="76" y="58" width="23" height="20" rx="3" fill="#81d4fa"/>
    <text x="60" y="11" font-size="14" text-anchor="middle">💎</text>
  </svg>`;
}

/** Päävalikon ja tuloruudun yhteinen kuvakerivi: ABC = kentät, hahmo, kauppa. */
function menuIcons() {
  return `<div class="bigbtns">
      <button class="icon-big" data-act="worlds" aria-label="Pelaa"><span class="abc"><b>A</b><b>B</b><b>C</b></span><small>Pelaa</small></button>
      <button class="icon-big" data-act="avatar" aria-label="Hahmo"><span class="avahead">${avatarHead(avatarView())}</span><small>Hahmo</small></button>
      <button class="icon-big" data-act="shop" aria-label="Kauppa">${shopIcon()}<small>Kauppa</small></button>
    </div>`;
}

/** Ostetut palkintoefektit pieninä painikkeina. */
function fxRow() {
  const own = EFFECTS.filter((e) => stockOf(e.id) > 0);
  return own.length
    ? `<div class="chips fxrow">${own.map((e) => `<button class="chip fxchip" data-act="launch" data-v="${e.id}">${e.icon} ${e.name} ×${stockOf(e.id)}</button>`).join('')}</div>`
    : '';
}

function viewMenu() {
  const missing = letterStatus();
  const warn = missing.length
    ? `<p class="warn">🎤 Äänite puuttuu ${missing.length} kirjaimelta – käytössä tilapäinen puhesyntetisaattori.<br>Vanhempi: pidä ⚙️ pohjassa → Äänet.</p>`
    : '';
  return `<div class="screen menu">
    <button class="gear" id="gear" aria-label="Vanhempien asetukset">⚙️<span class="ring"></span></button>
    ${gemBadge()}
    <h1>Kirjain&shy;seikkailu</h1>
    <div class="hero" data-act="avatar">${avatarSvg(avatarView(), 'idle')}</div>
    ${menuIcons()}
    ${fxRow()}
    ${warn}
  </div>`;
}

function viewWorlds() {
  return `<div class="screen worlds">
    <div class="topbar">
      <button class="icon-btn" data-act="menu" aria-label="Takaisin">⬅</button>
      <span class="abc small"><b>A</b><b>B</b><b>C</b></span>
      ${gemBadge()}
    </div>
    <div class="worldlist">
      ${rotated(state.lastWorld)
        .map((id, i) => {
          const w = WORLDS.find((x) => x.id === id)!;
          return `<button class="world w-${w.id} ${i === 0 ? 'next' : ''}" data-act="play" data-v="${w.id}"><span class="we">${w.icon}</span><b>${w.name}</b>${i === 0 ? '<span class="nextbadge">▶</span>' : ''}</button>`;
        })
        .join('')}
    </div>
  </div>`;
}

function viewSummary() {
  const r = round!;
  const canBuy = state.gems >= cheapestUnowned();
  const nxt = WORLDS.find((w) => w.id === nextWorld(state.lastWorld))!; // kierrossa seuraava, aina eri kuin juuri pelattu
  return `<div class="screen summary">
    <h2>${r.misses === 0 ? 'Täydellistä! 🎉' : 'Hienoa! 🎉'}</h2>
    <div class="hero">${avatarSvg(avatarView(), 'jump')}</div>
    <div class="earned">💎 +${r.earned}</div>
    <p class="sub">Timantteja yhteensä: <b>${state.gems}</b></p>
    ${state.gems >= minEffectPrice() ? '<p class="hint-good">Sinulla on tarpeeksi palkintoon! 🎁 (kauppa)</p>' : canBuy ? '<p class="hint-good">Sinulla on tarpeeksi uuteen esineeseen! (kauppa)</p>' : ''}
    <button class="btn primary big again" data-act="play" data-v="${nxt.id}">${THEME_ICON[nxt.id]} ▶ ${nxt.name}</button>
    ${menuIcons()}
    ${fxRow()}
    <div class="chips"><button class="chip" data-act="play" data-v="${r.theme}">↻ ${THEME_ICON[r.theme]} Uudestaan</button><button class="chip" data-act="menu">🏠</button></div>
  </div>`;
}

// ---- kauppa (vain ostaminen)
const shop = { tab: 'head' as Slot | 'fx', selected: null as string | null };

function viewShop() {
  const eq = { ...state.avatar.equipped };
  const sel = itemById(shop.selected);
  if (sel) eq[sel.slot] = sel.id; // sovitus: näkyy hahmolla ennen ostoa
  const tabs = [...SLOTS.map((s) => ({ id: s.slot as string, icon: s.icon })), { id: 'fx', icon: '🎆' }]
    .map((t) => `<button class="tab ${shop.tab === t.id ? 'on' : ''}" data-act="shop-tab" data-v="${t.id}">${t.icon}</button>`)
    .join('');

  let grid: string;
  if (shop.tab === 'fx') {
    grid = EFFECTS.map((e) => `<div class="rocket-card">
      <div class="rk">${e.icon}</div>
      <h3>${e.name}</h3>
      <p>${e.desc}</p>
      <p class="pr">💎 ${priceOf(e)} · omistat: <b>${stockOf(e.id)}</b></p>
      <div class="chips">
        ${state.gems >= priceOf(e) ? `<button class="btn primary" data-act="buy-fx" data-v="${e.id}">Osta 💎 ${priceOf(e)}</button>` : `<button class="btn disabled" disabled>Vielä ${priceOf(e) - state.gems} 💎 puuttuu</button>`}
        ${stockOf(e.id) > 0 ? `<button class="btn primary" data-act="launch" data-v="${e.id}">${e.icon} Käytä</button>` : ''}
      </div>
    </div>`).join('');
  } else {
    grid = ITEMS.filter((i) => i.slot === shop.tab)
      .map((i) => {
        const owned = state.avatar.owned.includes(i.id);
        return `<button class="card ${owned ? 'owned' : ''} ${shop.selected === i.id ? 'sel' : ''}" ${owned ? 'disabled' : `data-act="select" data-v="${i.id}"`}>
          ${avatarSvg({ base: state.avatar.base, equipped: { [i.slot]: i.id } })}
          <span class="nm">${i.name}</span>
          <span class="pr">${owned ? '✓ omistat' : `💎 ${i.price}`}</span>
        </button>`;
      })
      .join('');
  }

  let bar = shop.tab === 'fx' ? '' : '<p class="hint">Valitse esine nähdäksesi sen hahmolla 👆 (pukeminen: Hahmo-valikko)</p>';
  if (sel && !state.avatar.owned.includes(sel.id)) {
    if (state.gems >= sel.price) bar = `<button class="btn primary big" data-act="buy">Osta 💎 ${sel.price}</button>`;
    else bar = `<button class="btn disabled big" disabled>Vielä ${sel.price - state.gems} 💎 puuttuu</button>`;
  }

  return `<div class="screen shop">
    <div class="topbar">
      <button class="icon-btn" data-act="menu" aria-label="Takaisin">⬅</button>
      <button class="chip" data-act="avatar">👤 Hahmo</button>
      ${gemBadge()}
    </div>
    <div class="shop-hero">${avatarSvg({ base: state.avatar.base, equipped: eq }, 'idle')}</div>
    <div class="tabs">${tabs}</div>
    <div class="grid scroll">${grid}</div>
    <div class="shop-bar">${bar}</div>
  </div>`;
}

// ---- hahmo: pukeminen ja väri (omistetut esineet)
const wardrobe = { tab: 'head' as Slot | 'color' };

function viewAvatar() {
  const tabs = [...SLOTS.map((s) => ({ id: s.slot as string, icon: s.icon })), { id: 'color', icon: '🎨' }]
    .map((t) => `<button class="tab ${wardrobe.tab === t.id ? 'on' : ''}" data-act="w-tab" data-v="${t.id}">${t.icon}</button>`)
    .join('');
  let grid: string;
  if (wardrobe.tab === 'color') {
    grid = BASES.map(
      (b) => `<button class="swatch ${state.avatar.base === b.id ? 'on' : ''}" style="background:${b.color}" data-act="base" data-v="${b.id}" aria-label="${b.id}"></button>`,
    ).join('');
  } else {
    const own = ITEMS.filter((i) => i.slot === wardrobe.tab && state.avatar.owned.includes(i.id));
    grid = own.length
      ? own
          .map((i) => {
            const worn = state.avatar.equipped[i.slot] === i.id;
            return `<button class="card owned ${worn ? 'worn' : ''}" data-act="wear-item" data-v="${i.id}">
              ${avatarSvg({ base: state.avatar.base, equipped: { [i.slot]: i.id } })}
              <span class="nm">${i.name}</span>
              <span class="pr">${worn ? '✓ päällä' : 'pue'}</span>
            </button>`;
          })
          .join('')
      : `<div class="rocket-card"><div class="rk">🛍️</div><p>Ei vielä esineitä tässä.<br>Osta niitä kaupasta!</p><button class="btn primary" data-act="shop">Kauppaan</button></div>`;
  }
  return `<div class="screen shop avatar-screen">
    <div class="topbar">
      <button class="icon-btn" data-act="menu" aria-label="Takaisin">⬅</button>
      <button class="chip" data-act="random">🎲 Satunnainen asu</button>
      <button class="chip" data-act="shop">🛍️</button>
    </div>
    <div class="shop-hero">${avatarSvg(avatarView(), 'idle')}</div>
    <div class="tabs">${tabs}</div>
    <div class="grid scroll">${grid}</div>
  </div>`;
}

// ---- vanhempien näkymä
const parent = {
  tab: 'letters' as 'letters' | 'sounds' | 'stats' | 'other',
  letter: 'A',
  snd: 'ph' as 'ph' | 'word' | 'fx', // äänet-välilehden osio: äänteet / sanat / tehosteet
};
let recording: Recording | null = null;
let recordingKey: string | null = null;
const curKey = (l = parent.letter) => (parent.snd === 'word' ? wordKey(l) : l);
const FX: { id: 'ok' | 'wrong' | 'done'; label: string; def: string; play: () => void }[] = [
  { id: 'ok', label: '✅ Oikea vastaus', def: 'oletus: kilahdus', play: sfx.ok },
  { id: 'wrong', label: '❌ Väärä vastaus', def: 'oletus: ei ääntä', play: () => undefined },
  { id: 'done', label: '🏁 Kierros valmis', def: 'oletus: fanfaari', play: sfx.cheer },
];
let installEvent: (Event & { prompt: () => Promise<void> }) | null = null;

function viewParent() {
  const tabs = [
    ['letters', 'Kirjaimet'],
    ['sounds', 'Äänet'],
    ['stats', 'Tilastot'],
    ['other', 'Muut'],
  ]
    .map(([id, name]) => `<button class="tab txt ${parent.tab === id ? 'on' : ''}" data-act="ptab" data-v="${id}">${name}</button>`)
    .join('');
  let body = '';

  if (parent.tab === 'letters') {
    const en = state.settings.enabled;
    body = `
      <div class="chips">
        <button class="chip" data-act="preset" data-v="core">Perus (${CORE.length})</button>
        <button class="chip" data-act="preset" data-v="all">Kaikki</button>
        <button class="chip" data-act="preset" data-v="vowels">Vokaalit</button>
        <button class="chip" data-act="preset" data-v="cons">Konsonantit</button>
        <button class="chip" data-act="preset" data-v="none">Tyhjennä</button>
      </div>
      <div class="lgrid">${ALL.map((l) => `<button class="lt ${en.includes(l) ? 'on' : ''}" data-act="toggle" data-v="${l}">${l}</button>`).join('')}</div>
      <p class="hint">Käytössä <b>${en.length}</b> kirjainta. Vain valitut kysytään – myös väärinvaihtoehdot arvotaan niistä.</p>`;
  }

  if (parent.tab === 'sounds') {
    const sub = [['ph', 'Äänteet'], ['word', 'Sanat'], ['fx', 'Tehosteet']]
      .map(([id, name]) => `<button class="${parent.snd === id ? 'on' : ''}" data-act="snd" data-v="${id}">${name}</button>`)
      .join('');
    body = `<div class="seg wide">${sub}</div>`;
    if (parent.snd === 'fx') {
      body += `<p class="hint">Äänitä oma palauteääni (max 3 s). Jos ei äänitettä, käytetään oletusääntä.</p>` +
        FX.map((f) => {
          const k = fxKey(f.id);
          const has = clipKeys.has(k);
          const rec = recordingKey === k;
          return `<div class="fx-row">
            <div class="fx-name"><b>${f.label}</b><small>${has ? '✓ oma äänite' : f.def}</small></div>
            <button class="btn ${rec ? 'danger' : 'primary'} sm" data-act="fx-rec" data-v="${f.id}">${rec ? '⏹' : '🎤'}</button>
            <button class="btn secondary sm" data-act="fx-play" data-v="${f.id}">▶</button>
            <label class="btn secondary sm">📁<input type="file" accept="audio/*" data-key="${k}" hidden></label>
            <button class="btn ghost sm" data-act="fx-del" data-v="${f.id}" ${has ? '' : 'disabled'} title="Palauta oletus">🗑</button>
          </div>`;
        }).join('');
    } else {
      const l = parent.letter;
      const k = curKey();
      const has = clipKeys.has(k);
      const rec = recordingKey === k;
      const count = ALL.filter((x) => clipKeys.has(curKey(x))).length;
      body += `
        <div class="rec-panel">
          <div class="big">${l}</div>
          ${parent.snd === 'word' ? `<input type="text" id="wordIn" class="word-in" maxlength="30" placeholder="Sana (esim. mustikka) – muistiksi" value="${(state.words[l] ?? '').replace(/"/g, '&quot;')}">` : ''}
          <div class="rec-btns">
            <button class="btn ${rec ? 'danger' : 'primary'}" data-act="rec">${rec ? '⏹ Lopeta' : '🎤 Äänitä'}</button>
            <button class="btn secondary" data-act="rec-play" ${has || parent.snd === 'ph' ? '' : 'disabled'}>▶ Kuuntele</button>
            <label class="btn secondary">📁 Tuo<input type="file" accept="audio/*" data-key="${k}" hidden></label>
            <button class="btn ghost" data-act="rec-del" ${has ? '' : 'disabled'}>🗑</button>
          </div>
          <p class="hint">${parent.snd === 'word'
            ? `Sano sana, joka <b>alkaa</b> kirjaimella ${l} (esim. “mustikka”). Äänitys loppuu itsestään 4 s jälkeen. Sanaa käytetään vihjeenä (💡) tai kysymyksenä.`
            : 'Sano pelkkä äänne (esim. “sssss”, “mmmm”) ~1–2 sekuntia. Äänitys loppuu itsestään 3 s jälkeen.'} Tallennuksen jälkeen siirrytään seuraavaan kirjaimeen.</p>
        </div>
        <div class="lgrid">${ALL.map((x) => `<button class="lt ${clipKeys.has(curKey(x)) ? 'has' : ''} ${parent.letter === x ? 'cur' : ''}" data-act="pl" data-v="${x}">${x}</button>`).join('')}</div>
        <p class="hint">✓ vihreä = äänite tallennettu. Äänitettyjä: <b>${count}</b> / ${ALL.length}</p>`;
    }
  }

  if (parent.tab === 'stats') {
    const conf: [string, string, number][] = [];
    for (const [t, s] of Object.entries(state.stats)) for (const [w, n] of Object.entries(s.confusedWith)) conf.push([t, w, n]);
    conf.sort((a, b) => b[2] - a[2]);
    body = `
      <div class="lgrid stats">${ALL.map((l) => {
        const a = accuracy(l);
        const s = state.stats[l];
        const hue = a === null ? 0 : Math.round(a * 110);
        const bg = a === null ? '#e0e0e0' : `hsl(${hue} 65% 70%)`;
        return `<div class="st" style="background:${bg}"><b>${l}</b><small>${a === null ? '–' : Math.round(a * 100) + '%'}</small><small>${s?.attempts ?? 0}×</small></div>`;
      }).join('')}</div>
      <p class="hint">Väri = onnistuminen viimeisistä ≤10 yrityksestä (ensi yrittämällä oikein). Harmaa = ei vielä kysytty.</p>
      <h3>Yleisimmät sekaannukset</h3>
      ${conf.length ? `<ul class="conf">${conf.slice(0, 8).map(([t, w, n]) => `<li>Ääne <b>${t}</b> → painettiin <b>${w}</b> (${n}×)</li>`).join('')}</ul>` : '<p class="hint">Ei vielä dataa.</p>'}
      <div class="chips">
        <button class="chip" data-act="hide-mastered">Poista käytöstä hallitut (&gt;95 %, ≥10 yritystä)</button>
        <button class="chip" data-act="reset-stats">Nollaa tilastot</button>
      </div>`;
  }

  if (parent.tab === 'other') {
    const s = state.settings;
    const seg = (act: string, vals: number[], cur: number) =>
      `<div class="seg">${vals.map((v) => `<button class="${v === cur ? 'on' : ''}" data-act="${act}" data-v="${v}">${v}</button>`).join('')}</div>`;
    const segS = (act: string, vals: [string, string][], cur: string) =>
      `<div class="seg">${vals.map(([v, n]) => `<button class="${v === cur ? 'on' : ''}" data-act="${act}" data-v="${v}">${n}</button>`).join('')}</div>`;
    const tog = (act: string, on: boolean) => `<button class="switch ${on ? 'on' : ''}" data-act="${act}"><i></i></button>`;
    body = `
      <div class="row"><span>Vaihtoehtoja ruudulla</span>${seg('opt-count', [2, 3, 4, 6], s.optionCount)}</div>
      <div class="row"><span>Kysymyksiä per kierros</span>${seg('opt-round', [5, 10], s.roundSize)}</div>
      <div class="row"><span>Samankaltaiset häiriöt<br><small>esim. M ↔ N, O ↔ Ö</small></span>${tog('opt-similar', s.similar)}</div>
      <div class="row"><span>Toista ääni uudelleen itsestään<br><small>9 s välein, kunnes vastataan</small></span>${tog('opt-auto', s.autoReplay)}</div>
      <div class="row"><span>Vihjenappi 💡<br><small>äänne → soittaa sanan, sana → soittaa äänteen</small></span>${tog('opt-hints', s.hints)}</div>
      <div class="row"><span>Kysymys alkaa<br><small>Sana vaatii äänitetyn sanan kirjaimelle</small></span>${segS('opt-prompt', [['phoneme', 'Äänne'], ['mixed', 'Vuorotellen'], ['word', 'Sana']], s.promptMode)}</div>
      <hr>
      <h3>Palkintojen hinnat (💎)</h3>
      ${EFFECTS.map((e) => `<div class="row"><span>${e.icon} ${e.name}</span><div class="stepper"><button data-act="price" data-v="${e.id}:-10" aria-label="Vähennä">−</button><b>💎 ${priceOf(e)}</b><button data-act="price" data-v="${e.id}:10" aria-label="Lisää">+</button></div></div>`).join('')}
      <hr>
      ${installEvent ? '<button class="btn primary" data-act="install">📲 Asenna sovellus kotinäytölle</button>' : '<p class="hint">Asenna kotinäytölle: Chrome-valikko ⋮ → <b>Asenna sovellus</b> (tai Lisää aloitusnäyttöön).</p>'}
      <div class="chips">
        <button class="chip" data-act="export">⬇ Vie varmuuskopio</button>
        <label class="chip">⬆ Tuo varmuuskopio<input type="file" accept="application/json" id="importIn" hidden></label>
      </div>
      <p class="hint">Varmuuskopio sisältää edistymisen, hahmon ja äänitteet.</p>
      <hr>
      <button class="chip danger" data-act="reset-all">Nollaa kaikki</button>`;
  }

  return `<div class="screen parent">
    <div class="topbar"><button class="icon-btn" data-act="menu" aria-label="Takaisin">⬅</button><h2>Vanhemmille</h2><span></span></div>
    <div class="tabs">${tabs}</div>
    <div class="scroll body">${body}</div>
  </div>`;
}

// ------------------------------------------------------------------ render
function render() {
  if (screen === 'game') return; // pelinäkymä piirretään vain enterGame():ssa
  if (screen !== 'summary') delete document.body.dataset.theme; // talviteema näkyy vain kentässä ja yhteenvedossa
  const prev = screen === lastRendered ? document.querySelector<HTMLElement>('.scroll')?.scrollTop ?? 0 : 0;
  app.innerHTML =
    screen === 'menu' ? viewMenu()
    : screen === 'worlds' ? viewWorlds()
    : screen === 'avatar' ? viewAvatar()
    : screen === 'summary' ? viewSummary()
    : screen === 'shop' ? viewShop()
    : viewParent();
  const sc = document.querySelector<HTMLElement>('.scroll');
  if (sc) sc.scrollTop = prev;
  lastRendered = screen;
  if (screen === 'menu') bindGear();
}

// Vanhempien näkymän suojaus: pidä hammasratasta pohjassa ~1 s
function bindGear() {
  const g = document.getElementById('gear');
  if (!g) return;
  let t: number | undefined;
  const start = () => {
    g.classList.add('hold');
    t = window.setTimeout(() => {
      g.classList.remove('hold');
      parent.tab = 'letters';
      go('parent');
    }, 1000);
  };
  const stop = () => {
    clearTimeout(t);
    g.classList.remove('hold');
  };
  g.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((e) => g.addEventListener(e, stop));
  g.addEventListener('contextmenu', (e) => e.preventDefault());
}

// ------------------------------------------------------------------ toiminnot
const presets: Record<string, () => string[]> = {
  core: () => [...CORE],
  all: () => [...ALL],
  vowels: () => ALL.filter((l) => isVowel(l) && l !== 'Å'),
  cons: () => CORE.filter((l) => !isVowel(l)),
  none: () => [],
};

function toggleLetter(l: string) {
  const en = state.settings.enabled;
  state.settings.enabled = en.includes(l) ? en.filter((x) => x !== l) : sortAlpha([...en, l]);
  save();
}

async function exportBackup() {
  const audio: Record<string, string> = {};
  for (const k of clipKeys) {
    const b = await getClip(k);
    if (b) audio[k] = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result as string); fr.readAsDataURL(b); });
  }
  const blob = new Blob([JSON.stringify({ kind: 'kirjainseikkailu', state, audio })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `kirjainseikkailu-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function importBackup(file: File) {
  try {
    const data = JSON.parse(await file.text());
    if (data.kind !== 'kirjainseikkailu') throw new Error('Väärä tiedosto');
    replaceState(data.state);
    for (const [k, url] of Object.entries<string>(data.audio ?? {})) await saveClip(k, await (await fetch(url)).blob());
    alert('Varmuuskopio tuotu.');
  } catch (e) {
    alert('Tuonti epäonnistui: ' + (e as Error).message);
  }
  render();
}

let startingRecording = false;
async function toggleRecording(key: string, maxMs: number, advance: boolean) {
  if (recording) return recording.stop();
  if (startingRecording) return;
  startingRecording = true;
  const l = parent.letter;
  try {
    const r = await startRecording(maxMs);
    recording = r;
    recordingKey = key;
    startingRecording = false;
    render();
    const blob = await r.done;
    recording = null;
    recordingKey = null;
    await saveClip(key, blob);
    const next = ALL[ALL.indexOf(l) + 1];
    if (advance && parent.letter === l && next) parent.letter = next;
    render();
  } catch (e) {
    recording = null;
    recordingKey = null;
    startingRecording = false;
    alert('Mikrofoni ei ole käytettävissä. Salli mikrofoni selaimen asetuksista. (' + (e as Error).message + ')');
    render();
  }
}

function launch(id: string) {
  if (stockOf(id) <= 0) return;
  state.stock[id]--;
  save();
  render();
  if (id === 'rocket') launchFireworks(() => render());
  else if (id === 'candy') launchCandyRain(() => render());
  else if (id === 'disco') launchDisco(avatarSvg(avatarView(), 'dance'), () => render());
}

app.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el || (el as HTMLButtonElement).disabled) return;
  const v = el.dataset.v ?? '';
  switch (el.dataset.act) {
    case 'play': theme = (v as Theme) || 'snow'; return go('game');
    case 'worlds': return go('worlds');
    case 'avatar': return go('avatar');
    case 'w-tab': wardrobe.tab = v as Slot | 'color'; return render();
    case 'wear-item': {
      const it = itemById(v);
      if (!it) return;
      state.avatar.equipped[it.slot] = state.avatar.equipped[it.slot] === it.id ? null : it.id;
      save();
      return render();
    }
    case 'price': {
      const [id, d] = v.split(':');
      const cur = state.settings.prices[id] ?? 50;
      state.settings.prices[id] = Math.max(10, Math.min(500, cur + Number(d)));
      save();
      return render();
    }
    case 'hint': return busy(el, onHint());
    case 'launch': return launch(v);
    case 'buy-fx': {
      const e = EFFECTS.find((x) => x.id === v);
      if (e && state.gems >= priceOf(e)) {
        state.gems -= priceOf(e);
        state.stock[e.id] = stockOf(e.id) + 1;
        save();
        sfx.buy();
        render();
      }
      return;
    }
    case 'menu': return go('menu');
    case 'shop': shop.selected = null; return go('shop');
    case 'quit': return go('worlds');
    case 'replay': return round ? busy(el, playPrompt(round)) : undefined;
    case 'pick': return onPick(el as HTMLButtonElement);
    // kauppa
    case 'shop-tab': shop.tab = v as Slot | 'fx'; shop.selected = null; return render();
    case 'select': shop.selected = shop.selected === v ? null : v; return render();
    case 'base': state.avatar.base = v; save(); return render();
    case 'buy': {
      const it = itemById(shop.selected);
      if (!it || state.gems < it.price || state.avatar.owned.includes(it.id)) return;
      state.gems -= it.price;
      state.avatar.owned.push(it.id);
      state.avatar.equipped[it.slot] = it.id;
      wardrobe.tab = it.slot; // hahmo-valikko avautuu ostetun esineen välilehdelle
      save();
      sfx.buy();
      return render();
    }
    case 'random': {
      for (const s of SLOTS) {
        const owned = state.avatar.owned.map(itemById).filter((i) => i?.slot === s.slot);
        state.avatar.equipped[s.slot] = owned.length && rng() < 0.7 ? owned[Math.floor(rng() * owned.length)]!.id : null;
      }
      save();
      shop.selected = null;
      return render();
    }
    // vanhempien näkymä
    case 'ptab': parent.tab = v as typeof parent.tab; return render();
    case 'preset': state.settings.enabled = presets[v](); save(); return render();
    case 'toggle': toggleLetter(v); return render();
    case 'snd': parent.snd = v as typeof parent.snd; return render();
    case 'pl': parent.letter = v; if (parent.snd === 'word') void playWord(v); else void playLetter(v); return render();
    case 'rec': return void toggleRecording(curKey(), parent.snd === 'word' ? 4000 : 3000, true);
    case 'rec-play': return void (parent.snd === 'word' ? playWord(parent.letter) : playLetter(parent.letter));
    case 'rec-del': return void deleteClip(curKey()).then(render);
    case 'fx-rec': return void toggleRecording(fxKey(v), 3000, false);
    case 'fx-play': { const f = FX.find((x) => x.id === v)!; return playFx(f.id, f.play); }
    case 'fx-del': return void deleteClip(fxKey(v)).then(render);
    case 'opt-hints': state.settings.hints = !state.settings.hints; save(); return render();
    case 'opt-prompt': state.settings.promptMode = v as typeof state.settings.promptMode; save(); return render();
    case 'opt-count': state.settings.optionCount = +v; save(); return render();
    case 'opt-round': state.settings.roundSize = +v; save(); return render();
    case 'opt-similar': state.settings.similar = !state.settings.similar; save(); return render();
    case 'opt-auto': state.settings.autoReplay = !state.settings.autoReplay; save(); return render();
    case 'hide-mastered': {
      const mastered = state.settings.enabled.filter((l) => {
        const s = state.stats[l];
        return s && s.recent.length >= 10 && (accuracy(l) ?? 0) > 0.95;
      });
      if (!mastered.length) return void alert('Ei vielä kirjaimia, joissa on ≥10 yritystä ja >95 % onnistuminen.');
      if (confirm(`Poista käytöstä: ${mastered.join(' ')}?`)) {
        state.settings.enabled = state.settings.enabled.filter((l) => !mastered.includes(l));
        save();
        render();
      }
      return;
    }
    case 'reset-stats': if (confirm('Nollataanko kaikki tilastot?')) { state.stats = {}; save(); render(); } return;
    case 'reset-all': if (confirm('Nollataanko KAIKKI (tilastot, timantit, hahmo, asetukset)? Äänitteet säilyvät.')) { resetAll(); render(); } return;
    case 'export': return void exportBackup();
    case 'install': return void installEvent?.prompt();
  }
});

app.addEventListener('change', async (e) => {
  const t = e.target as HTMLInputElement;
  if (t.id === 'wordIn') {
    state.words[parent.letter] = t.value.trim();
    save();
    return;
  }
  const f = t.files?.[0];
  if (!f) return;
  if (t.dataset.key) {
    await saveClip(t.dataset.key, f);
    render();
  } else if (t.id === 'importIn') {
    await importBackup(f);
  }
  t.value = '';
});

// ------------------------------------------------------------------ käynnistys
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e as typeof installEvent;
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

refreshClipKeys().finally(() => {
  render();
  preload([...clipKeys]);
});
window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
navigator.storage?.persist?.().catch(() => undefined);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => undefined));
}
