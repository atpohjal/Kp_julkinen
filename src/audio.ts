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

export function stopAudio() {
  current?.pause();
  current = null;
  window.speechSynthesis?.cancel();
}

export async function playLetter(l: string): Promise<void> {
  stopAudio();
  let url = urls.get(l);
  if (!url) {
    const blob = clipKeys.has(l) ? await getClip(l).catch(() => undefined) : undefined;
    if (blob) {
      url = URL.createObjectURL(blob);
      urls.set(l, url);
    }
  }
  if (url) {
    const a = new Audio(url);
    current = a;
    await a.play().catch(() => undefined);
    return;
  }
  // Varaääni
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(l.toLowerCase());
    u.lang = 'fi-FI';
    u.rate = 0.7;
    window.speechSynthesis.speak(u);
  }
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
export const sfx = {
  pop: () => tone(700, 0.12, 0, 'triangle', 120, 0.25),
  ok: () => [523, 659, 784].forEach((f, i) => tone(f, 0.18, i * 0.09)),
  buy: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.15, i * 0.07, 'square', undefined, 0.08)),
  cheer: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.2, i * 0.11)),
};
