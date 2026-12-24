import './style.css';
import { avatarSvg, BASES, ITEMS, itemById, SLOTS, type Slot } from './avatar';
import {
  clipKeys, deleteClip, getClip, playLetter, refreshClipKeys, saveClip, sfx, startRecording, stopAudio,
  type Recording,
} from './audio';
import { ALL, CORE, isVowel, sortAlpha } from './letters';
import { pickOptions, pickTarget, type RoundCtx } from './selector';
import { accuracy, recordAnswer, replaceState, resetAll, save, state } from './state';

const app = document.getElementById('app')!;
const rng = Math.random;
const debug = location.search.includes('debug');

type Screen = 'menu' | 'game' | 'summary' | 'shop' | 'parent';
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
}
let round: Round | null = null;
const history: string[] = []; // säilyy kierrosten yli (istunnon ajan)
let replayTimer: number | undefined;

function clearReplayTimer() {
  if (replayTimer) clearInterval(replayTimer);
  replayTimer = undefined;
}

const BALLOON_COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#ec407a', '#00acc1'];

function pirateSvg(n: number) {
  let b = '';
  for (let i = 0; i < n; i++) {
    const a = ((-68 + 136 * (n === 1 ? 0.5 : i / (n - 1))) * Math.PI) / 180;
    const R = i % 2 ? 84 : 116;
    const x = 150 + R * Math.sin(a);
    const y = 160 - R * Math.cos(a);
    b += `<g class="balloon" id="bl${i}">
      <line x1="150" y1="178" x2="${x.toFixed(1)}" y2="${(y + 25).toFixed(1)}" stroke="#78909c" stroke-width="2"/>
      <ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="20" ry="25" fill="${BALLOON_COLORS[i % BALLOON_COLORS.length]}"/>
      <ellipse cx="${(x - 6).toFixed(1)}" cy="${(y - 8).toFixed(1)}" rx="5" ry="8" fill="#fff" opacity=".4"/>
    </g>`;
  }
  return `<svg class="pirate" viewBox="0 0 300 290" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    ${b}
    <g transform="translate(150 224)">
      <rect x="-22" y="26" width="44" height="30" rx="10" fill="#c62828"/>
      <rect x="-22" y="34" width="44" height="7" fill="#fff"/>
      <circle r="30" fill="#ffcc80"/>
      <path d="M-30 8 Q0 66 30 8 Q0 26 -30 8Z" fill="#4e342e"/>
      <path d="M-40 -10 Q0 -64 40 -10 Q0 -24 -40 -10Z" fill="#212121"/>
      <circle cy="-31" r="6.5" fill="#fff"/><circle cx="-2.5" cy="-32" r="1.4" fill="#212121"/><circle cx="2.5" cy="-32" r="1.4" fill="#212121"/>
      <circle cx="-11" cy="-3" r="8" fill="#212121"/><line x1="-32" y1="-16" x2="-11" y2="-3" stroke="#212121" stroke-width="3"/>
      <circle cx="11" cy="-3" r="4" fill="#212121"/>
      <path d="M-9 12 Q0 19 9 12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>
  </svg>`;
}

function enterGame() {
  const s = state.settings;
  if (s.enabled.length < 2) {
    alert('Valitse vähintään 2 kirjainta (⚙️ → Kirjaimet).');
    return go('menu');
  }
  round = {
    q: 0, size: s.roundSize, counts: {}, retry: [], retried: new Set(), target: '', options: [],
    wrong: [], locked: true, popped: 0, misses: 0, earned: 0, results: [],
  };
  lastRendered = 'game';
  app.innerHTML = `
    <div class="screen game">
      <div class="topbar">
        <button class="icon-btn" data-act="quit" aria-label="Lopeta">✕</button>
        <div class="dots" id="dots"></div>
        ${gemBadge('gems')}
      </div>
      <div class="stage"><div class="lift" id="lift">${pirateSvg(round.size)}</div></div>
      <button class="replay" data-act="replay">🔊 Kuuntele uudelleen</button>
      <div class="options" id="options"></div>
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
  el.className = `options n${r.options.length}`;
  if (debug) el.dataset.target = r.target;
  el.innerHTML = r.options.map((l) => `<button class="opt" data-act="pick" data-l="${l}">${l}</button>`).join('');
  updateDots();
  playLetter(r.target);

  clearReplayTimer();
  if (state.settings.autoReplay) replayTimer = window.setInterval(() => !r.locked && playLetter(r.target), 9000);
}

function popBalloon() {
  const r = round!;
  const b = document.getElementById(`bl${r.popped}`);
  r.popped++;
  b?.classList.add('pop');
  sfx.pop();
  const lift = document.getElementById('lift');
  if (lift) lift.style.transform = `translateY(${Math.round((r.popped / r.size) * 36)}px)`;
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
  setTimeout(() => screen === 'game' && round === r && nextQuestion(), ok ? 900 : 1700);
}

function onPick(btn: HTMLButtonElement) {
  const r = round;
  if (!r || r.locked) return;
  const l = btn.dataset.l!;
  if (l === r.target) {
    btn.classList.add('right');
    sfx.ok();
    popBalloon();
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
    if (r.wrong.length >= 2) {
      document.querySelector<HTMLElement>(`.opt[data-l="${r.target}"]`)?.classList.add('reveal');
      playLetter(r.target);
      finishQuestion(false);
    } else {
      setTimeout(() => !r.locked && playLetter(r.target), 450);
    }
  }
}

function endRound() {
  const r = round!;
  r.locked = true;
  // jäljelle jääneet pallot poksahtavat itsestään ja merirosvo laskeutuu hellästi
  const left = r.size - r.popped;
  for (let i = 0; i < left; i++) setTimeout(() => screen === 'game' && popBalloon(), 140 * i);
  setTimeout(() => {
    if (screen !== 'game') return;
    const bonus = r.misses === 0 ? 5 : 0;
    state.gems += bonus;
    r.earned += bonus;
    save();
    sfx.cheer();
    screen = 'summary';
    render();
  }, 140 * left + 1300);
}

// ------------------------------------------------------------------ näkymät
function viewMenu() {
  const missing = letterStatus();
  const warn = missing.length
    ? `<p class="warn">🎤 Äänite puuttuu ${missing.length} kirjaimelta – käytössä tilapäinen puhesyntetisaattori.<br>Vanhempi: pidä ⚙️ pohjassa → Äänet.</p>`
    : '';
  return `<div class="screen menu">
    <button class="gear" id="gear" aria-label="Vanhempien asetukset">⚙️<span class="ring"></span></button>
    ${gemBadge()}
    <h1>Kirjain&shy;seikkailu</h1>
    <div class="hero">${avatarSvg(avatarView(), 'idle')}</div>
    <button class="btn primary huge" data-act="play">🎈 Pelaa</button>
    <button class="btn secondary big" data-act="shop">🛍️ Kauppa</button>
    ${warn}
  </div>`;
}

function viewSummary() {
  const r = round!;
  const canBuy = state.gems >= cheapestUnowned();
  return `<div class="screen summary">
    <h2>${r.misses === 0 ? 'Täydellistä! 🎉' : 'Hienoa! 🎉'}</h2>
    <div class="hero">${avatarSvg(avatarView(), 'jump')}</div>
    <div class="earned">💎 +${r.earned}</div>
    <p class="sub">Timantteja yhteensä: <b>${state.gems}</b></p>
    ${canBuy ? '<p class="hint-good">Sinulla on tarpeeksi uuteen esineeseen!</p>' : ''}
    <button class="btn primary huge" data-act="play">🎈 Uudestaan</button>
    <button class="btn ${canBuy ? 'primary' : 'secondary'} big" data-act="shop">🛍️ Kauppa</button>
    <button class="btn ghost" data-act="menu">Valikkoon</button>
  </div>`;
}

// ---- kauppa + vaatekaappi
const shop = { tab: 'head' as Slot | 'color', selected: null as string | null };

function viewShop() {
  const eq = { ...state.avatar.equipped };
  const sel = itemById(shop.selected);
  if (sel) eq[sel.slot] = sel.id;
  const tabs = [...SLOTS.map((s) => ({ id: s.slot as string, icon: s.icon })), { id: 'color', icon: '🎨' }]
    .map((t) => `<button class="tab ${shop.tab === t.id ? 'on' : ''}" data-act="shop-tab" data-v="${t.id}">${t.icon}</button>`)
    .join('');

  let grid: string;
  if (shop.tab === 'color') {
    grid = BASES.map(
      (b) => `<button class="swatch ${state.avatar.base === b.id ? 'on' : ''}" style="background:${b.color}" data-act="base" data-v="${b.id}" aria-label="${b.id}"></button>`,
    ).join('');
  } else {
    grid = ITEMS.filter((i) => i.slot === shop.tab)
      .map((i) => {
        const owned = state.avatar.owned.includes(i.id);
        const worn = state.avatar.equipped[i.slot] === i.id;
        return `<button class="card ${owned ? 'owned' : ''} ${worn ? 'worn' : ''} ${shop.selected === i.id ? 'sel' : ''}" data-act="select" data-v="${i.id}">
          ${avatarSvg({ base: state.avatar.base, equipped: { [i.slot]: i.id } })}
          <span class="nm">${i.name}</span>
          <span class="pr">${worn ? '✓ päällä' : owned ? 'omistat' : `💎 ${i.price}`}</span>
        </button>`;
      })
      .join('');
  }

  let bar = '<p class="hint">Valitse esine nähdäksesi sen hahmolla 👆</p>';
  if (sel) {
    const owned = state.avatar.owned.includes(sel.id);
    const worn = state.avatar.equipped[sel.slot] === sel.id;
    if (owned) bar = `<button class="btn primary big" data-act="wear">${worn ? 'Riisu' : 'Pue päälle'}</button>`;
    else if (state.gems >= sel.price) bar = `<button class="btn primary big" data-act="buy">Osta 💎 ${sel.price}</button>`;
    else bar = `<button class="btn disabled big" disabled>Vielä ${sel.price - state.gems} 💎 puuttuu</button>`;
  }

  return `<div class="screen shop">
    <div class="topbar">
      <button class="icon-btn" data-act="menu" aria-label="Takaisin">⬅</button>
      <button class="chip" data-act="random">🎲 Satunnainen asu</button>
      ${gemBadge()}
    </div>
    <div class="shop-hero">${avatarSvg({ base: state.avatar.base, equipped: eq }, 'idle')}</div>
    <div class="tabs">${tabs}</div>
    <div class="grid scroll">${grid}</div>
    <div class="shop-bar">${bar}</div>
  </div>`;
}

// ---- vanhempien näkymä
const parent = { tab: 'letters' as 'letters' | 'sounds' | 'stats' | 'other', letter: 'A' };
let recording: Recording | null = null;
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
    const l = parent.letter;
    const has = clipKeys.has(l);
    body = `
      <div class="rec-panel">
        <div class="big">${l}</div>
        <div class="rec-btns">
          <button class="btn ${recording ? 'danger' : 'primary'}" data-act="rec">${recording ? '⏹ Lopeta' : '🎤 Äänitä'}</button>
          <button class="btn secondary" data-act="rec-play" ${has ? '' : 'disabled'}>▶ Kuuntele</button>
          <label class="btn secondary">📁 Tuo<input type="file" accept="audio/*" id="fileIn" hidden></label>
          <button class="btn ghost" data-act="rec-del" ${has ? '' : 'disabled'}>🗑</button>
        </div>
        <p class="hint">Sano pelkkä äänne (esim. “sssss”, “mmmm”) ~1–2 sekuntia. Äänitys loppuu itsestään 3 s jälkeen. Tallennuksen jälkeen siirrytään seuraavaan kirjaimeen.</p>
      </div>
      <div class="lgrid">${ALL.map((x) => `<button class="lt ${clipKeys.has(x) ? 'has' : ''} ${parent.letter === x ? 'cur' : ''}" data-act="pl" data-v="${x}">${x}</button>`).join('')}</div>
      <p class="hint">✓ vihreä = äänite tallennettu. Äänitettyjä: <b>${clipKeys.size}</b> / ${ALL.length}</p>`;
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
    const tog = (act: string, on: boolean) => `<button class="switch ${on ? 'on' : ''}" data-act="${act}"><i></i></button>`;
    body = `
      <div class="row"><span>Vaihtoehtoja ruudulla</span>${seg('opt-count', [2, 3, 4, 6], s.optionCount)}</div>
      <div class="row"><span>Kysymyksiä per kierros</span>${seg('opt-round', [5, 10], s.roundSize)}</div>
      <div class="row"><span>Samankaltaiset häiriöt<br><small>esim. M ↔ N, O ↔ Ö</small></span>${tog('opt-similar', s.similar)}</div>
      <div class="row"><span>Toista ääni uudelleen itsestään<br><small>9 s välein, kunnes vastataan</small></span>${tog('opt-auto', s.autoReplay)}</div>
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
  const prev = screen === lastRendered ? document.querySelector<HTMLElement>('.scroll')?.scrollTop ?? 0 : 0;
  app.innerHTML =
    screen === 'menu' ? viewMenu()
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
async function toggleRecording() {
  if (recording) return recording.stop();
  if (startingRecording) return;
  startingRecording = true;
  const l = parent.letter;
  try {
    const r = await startRecording(3000);
    recording = r;
    startingRecording = false;
    render();
    const blob = await r.done;
    recording = null;
    await saveClip(l, blob);
    const next = ALL[ALL.indexOf(l) + 1];
    if (parent.letter === l && next) parent.letter = next;
    render();
  } catch (e) {
    recording = null;
    startingRecording = false;
    alert('Mikrofoni ei ole käytettävissä. Salli mikrofoni selaimen asetuksista. (' + (e as Error).message + ')');
    render();
  }
}

app.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el || (el as HTMLButtonElement).disabled) return;
  const v = el.dataset.v ?? '';
  switch (el.dataset.act) {
    case 'play': return go('game');
    case 'menu': return go('menu');
    case 'shop': shop.selected = null; return go('shop');
    case 'quit': return go('menu');
    case 'replay': return void (round && playLetter(round.target));
    case 'pick': return onPick(el as HTMLButtonElement);
    // kauppa
    case 'shop-tab': shop.tab = v as Slot | 'color'; shop.selected = null; return render();
    case 'select': shop.selected = shop.selected === v ? null : v; return render();
    case 'base': state.avatar.base = v; save(); return render();
    case 'buy': {
      const it = itemById(shop.selected);
      if (!it || state.gems < it.price || state.avatar.owned.includes(it.id)) return;
      state.gems -= it.price;
      state.avatar.owned.push(it.id);
      state.avatar.equipped[it.slot] = it.id;
      save();
      sfx.buy();
      return render();
    }
    case 'wear': {
      const it = itemById(shop.selected);
      if (!it) return;
      state.avatar.equipped[it.slot] = state.avatar.equipped[it.slot] === it.id ? null : it.id;
      save();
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
    case 'pl': parent.letter = v; playLetter(v); return render();
    case 'rec': return void toggleRecording();
    case 'rec-play': return void playLetter(parent.letter);
    case 'rec-del': return void deleteClip(parent.letter).then(render);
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
  const f = t.files?.[0];
  if (!f) return;
  if (t.id === 'fileIn') {
    await saveClip(parent.letter, f);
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

refreshClipKeys().finally(render);
navigator.storage?.persist?.().catch(() => undefined);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => undefined));
}
