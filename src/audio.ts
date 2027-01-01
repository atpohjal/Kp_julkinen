// Äänite per kirjain tallennetaan IndexedDB:hen (äänitys suoraan puhelimella tai tiedoston tuonti).
// Jos äänitettä ei ole, käytetään tilapäisesti selaimen puhesyntetisaattoria – se lausuu usein
// kirjaimen NIMEN eikä äännettä, joten se on vain varalla, ei opetuskäyttöön.
const DB_NAME = 'kirjainseikkailu-audio';
const STORE = 'clips';

let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  return (dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const r = fn(d.transaction(STORE, mode).objectStore(STORE));
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      }),
  );
}

export const clipKeys = new Set<string>();
const urls = new Map<string, string>();

export async function refreshClipKeys() {
  try {
    const keys = (await tx('readonly', (s) => s.getAllKeys())) as string[];
    clipKeys.clear();
    keys.forEach((k) => clipKeys.add(k));
  } catch {
    /* IndexedDB ei käytössä */
  }
}

export const getClip = (l: string) => tx<Blob | undefined>('readonly', (s) => s.get(l));

function dropUrl(l: string) {
  const u = urls.get(l);
  if (u) URL.revokeObjectURL(u);
  urls.delete(l);
  els.delete(l);
}

export async function saveClip(l: string, blob: Blob) {
  await tx('readwrite', (s) => s.put(blob, l));
  dropUrl(l);
  clipKeys.add(l);
}

export async function deleteClip(l: string) {
  await tx('readwrite', (s) => s.delete(l));
  dropUrl(l);
  clipKeys.delete(l);
}

let current: HTMLAudioElement | null = null;
let fxEl: HTMLAudioElement | null = null;

export function stopAudio() {
  current?.pause();
  current = null;
  window.speechSynthesis?.cancel();
}

// Avaimet: kirjain ("A") = äänne, "w:A" = esimerkkisana, "sfx:ok|wrong|done" = omat tehosteäänet
export const wordKey = (l: string) => 'w:' + l;
export const fxKey = (name: string) => 'sfx:' + name;

async function urlFor(key: string): Promise<string | undefined> {
  let url = urls.get(key);
  if (!url && clipKeys.has(key)) {
    const blob = await getClip(key).catch(() => undefined);
    if (blob) {
      url = URL.createObjectURL(blob);
      urls.set(key, url);
    }
  }
  return url;
}

// Audio-elementit pidetään muistissa, jotta toisto alkaa heti (ei tietokantalukua painalluksen jälkeen)
const els = new Map<string, HTMLAudioElement>();

async function elFor(key: string): Promise<HTMLAudioElement | undefined> {
  const have = els.get(key);
  if (have) return have;
  const url = await urlFor(key);
  if (!url) return undefined;
  const el = new Audio(url);
  el.preload = 'auto';
  els.set(key, el);
  return el;
}

/** Lataa äänitteet valmiiksi muistiin. */
export function preload(keys: string[]) {
  for (const k of keys) if (clipKeys.has(k)) void elFor(k);
}

/** Soittaa tallenteen ja palaa kun toisto loppuu. channel 'fx' ei keskeytä puhetta. false = ei tallennetta. */
export async function playKey(key: string, channel: 'main' | 'fx' = 'main'): Promise<boolean> {
  if (channel === 'main') stopAudio();
  const a = await elFor(key);
  if (!a) return false;
  if (channel === 'main') current = a;
  else {
    if (fxEl && fxEl !== a) fxEl.pause();
    fxEl = a;
  }
  a.currentTime = 0;
  await new Promise<void>((res) => {
    const done = () => {
      a.removeEventListener('ended', done);
      a.removeEventListener('pause', done);
      res();
    };
    a.addEventListener('ended', done);
    a.addEventListener('pause', done);
    a.play().catch(done);
  });
  return true;
}

export async function playLetter(l: string): Promise<void> {
  if (await playKey(l)) return;
  // Varaääni
  if ('speechSynthesis' in window) {
    await new Promise<void>((res) => {
      const u = new SpeechSynthesisUtterance(l.toLowerCase());
      u.lang = 'fi-FI';
      u.rate = 0.7;
      u.onend = () => res();
      u.onerror = () => res();
      window.speechSynthesis.speak(u);
    });
  }
}

export const playWord = (l: string) => playKey(wordKey(l));

/** Omat palauteäänet: jos käyttäjä on äänittänyt, soitetaan se, muuten oletus. */
export function playFx(name: 'ok' | 'wrong' | 'done', fallback?: () => void) {
  if (clipKeys.has(fxKey(name))) void playKey(fxKey(name), 'fx');
  else fallback?.();
}

export interface Recording {
  stop: () => void;
  done: Promise<Blob>;
}

/** Aloittaa äänityksen mikrofonilla. Pysähtyy itse maxMs jälkeen. Vaatii HTTPS:n (tai localhostin). */
export async function startRecording(maxMs = 3000): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((resolve) => {
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
    };
  });
  rec.start();
  const timer = setTimeout(() => rec.state !== 'inactive' && rec.stop(), maxMs);
  return {
    done,
    stop: () => {
      clearTimeout(timer);
      if (rec.state !== 'inactive') rec.stop();
    },
  };
}

// ---- Pienet äänitehosteet (WebAudio, ei tiedostoja)
let ctx: AudioContext | null = null;
function tone(freq: number, dur: number, start = 0, type: OscillatorType = 'sine', endFreq?: number, vol = 0.18) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const t = ctx.currentTime + start;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {
    /* hiljaa */
  }
}
function noise(dur: number, vol = 0.3, start = 0) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(g).connect(ctx.destination);
    src.start(ctx.currentTime + start);
  } catch {
    /* hiljaa */
  }
}
export const sfx = {
  unlock: () => {
    try {
      ctx ??= new AudioContext();
      void ctx.resume();
    } catch {
      /* hiljaa */
    }
  },
  ignite: () => {
    noise(0.35, 0.2);
    tone(180, 0.45, 0, 'sawtooth', 560, 0.07);
  },
  chop: () => {
    noise(0.07, 0.25);
    tone(200, 0.09, 0, 'triangle', 90, 0.2);
  },
  thud: () => {
    noise(0.55, 0.3);
    tone(70, 0.45, 0, 'sine', 32, 0.45);
  },
  splash: () => {
    noise(0.7, 0.28);
    tone(420, 0.35, 0, 'triangle', 90, 0.18);
  },
  candy: () => tone([784, 880, 988, 1175, 1319][Math.floor(Math.random() * 5)], 0.14, 0, 'sine', undefined, 0.07),
  kick: () => tone(160, 0.18, 0, 'sine', 45, 0.35),
  hat: () => noise(0.05, 0.07),
  bass: (f: number) => tone(f, 0.22, 0, 'sawtooth', undefined, 0.07),
  whistle: () => tone(320, 0.8, 0, 'sine', 1500, 0.05),
  boom: () => {
    noise(0.9, 0.32);
    tone(110, 0.5, 0, 'sine', 40, 0.3);
  },
  pop: () => tone(700, 0.12, 0, 'triangle', 120, 0.25),
  ok: () => [523, 659, 784].forEach((f, i) => tone(f, 0.18, i * 0.09)),
  buy: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.15, i * 0.07, 'square', undefined, 0.08)),
  cheer: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.2, i * 0.11)),
};
