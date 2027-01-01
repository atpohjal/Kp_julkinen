import { emptyEquipped, type Equipped } from './avatar';
import { CORE } from './letters';

export interface Stat {
  attempts: number;
  correct: number; // oikein ensi yrittämällä
  last: number; // aikaleima
  recent: number[]; // viimeiset ≤10 (1 = oikein ensi yrittämällä)
  confusedWith: Record<string, number>; // mitä kirjainta painettiin väärin tämän kohdalla
}

export interface Settings {
  enabled: string[];
  optionCount: number;
  roundSize: number;
  similar: boolean;
  autoReplay: boolean;
  hints: boolean; // vihjenappi: äänteen vihjeenä sana (tai päinvastoin)
  promptMode: 'phoneme' | 'mixed' | 'word'; // alkaako kysymys äänteellä, sanalla vai vuorotellen
  prices: Record<string, number>; // palkintoefektien hinnat timanteissa (säädettävissä asetuksista)
}

export interface State {
  version: 1;
  settings: Settings;
  stats: Record<string, Stat>;
  gems: number;
  stock: Record<string, number>; // ostetut palkintoefektit: rocket / candy / disco
  lastWorld: string; // viimeksi pelattu kenttä (kiertojärjestystä varten)
  words: Record<string, string>; // kirjaimen esimerkkisana tekstinä (vain vanhemmalle muistiksi)
  avatar: { base: string; owned: string[]; equipped: Equipped };
}

const KEY = 'kirjainseikkailu-v1';

const defaults = (): State => ({
  version: 1,
  settings: { enabled: [...CORE], optionCount: 3, roundSize: 10, similar: false, autoReplay: true, hints: true, promptMode: 'phoneme', prices: { candy: 50, disco: 70, rocket: 100 } },
  stats: {},
  gems: 0,
  stock: { rocket: 0, candy: 0, disco: 0 },
  lastWorld: '',
  words: {},
  avatar: { base: 'brown', owned: [], equipped: emptyEquipped() },
});

function merge(saved: Partial<State> | null): State {
  const d = defaults();
  if (!saved) return d;
  return {
    ...d,
    ...saved,
    version: 1,
    settings: { ...d.settings, ...saved.settings, prices: { ...d.settings.prices, ...saved.settings?.prices } },
    words: { ...d.words, ...saved.words },
    stock: {
      ...d.stock,
      // v0.2:n rakettilaskuri siirretään uuteen varastoon
      ...(saved.stock ?? { rocket: Number((saved as { rockets?: number }).rockets) || 0 }),
    },
    avatar: {
      ...d.avatar,
      ...saved.avatar,
      equipped: { ...d.avatar.equipped, ...saved.avatar?.equipped },
    },
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    return merge(raw ? JSON.parse(raw) : null);
  } catch {
    return defaults();
  }
}

export const state: State = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* tallennus voi epäonnistua yksityisessä tilassa – peli toimii silti */
  }
}

export function replaceState(next: Partial<State>) {
  Object.assign(state, merge(next));
  save();
}

export function resetAll() {
  Object.assign(state, defaults());
  save();
}

/** Kirjaa yhden kysymyksen tuloksen kirjaimelle. */
export function recordAnswer(letter: string, firstTry: boolean, wrongPicks: string[]) {
  const s = (state.stats[letter] ??= { attempts: 0, correct: 0, last: 0, recent: [], confusedWith: {} });
  s.attempts++;
  if (firstTry) s.correct++;
  s.last = Date.now();
  s.recent = [...s.recent, firstTry ? 1 : 0].slice(-10);
  for (const w of wrongPicks) s.confusedWith[w] = (s.confusedWith[w] ?? 0) + 1;
  save();
}

/** Tarkkuus viimeisten yritysten perusteella; null jos ei vielä yrityksiä. */
export function accuracy(letter: string): number | null {
  const s = state.stats[letter];
  if (!s || s.recent.length === 0) return null;
  return s.recent.reduce((a, b) => a + b, 0) / s.recent.length;
}
