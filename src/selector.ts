// Kirjaimen valinta – pelin tärkein algoritmi (ks. SPEC.md luku 5).
// Tavoite: vaikeita kirjaimia harjoitellaan enemmän, mutta yksittäinen kirjain ei koskaan dominoi.
import { CONFUSABLE } from './letters';

export interface StatLike {
  attempts: number;
  correct: number;
  recent: number[]; // viimeiset ≤10 tulosta (1 = oikein ensi yrittämällä)
}

export interface RoundCtx {
  enabled: string[];
  stats: Record<string, StatLike | undefined>;
  history: string[]; // aiemmat kohteet (vanhin ensin), säilyy kierrosten yli
  roundCounts: Record<string, number>; // montako kertaa kirjain on kysytty tällä kierroksella
  retryQueue: { letter: string; notBefore: number }[]; // väärin menneet, palautuvat myöhemmin
  qIndex: number; // montako kysymystä tällä kierroksella on jo kysytty
  roundSize: number;
  rng: () => number;
}

// Painokertoimet: A = vaikeus, B = uutuus, C = vaimennus viimeaikaisille
const A = 1.5;
const B = 1.0;
const C = 2.0;

export const maxPerRound = (enabledCount: number, roundSize: number) =>
  Math.max(2, Math.ceil(roundSize / Math.max(1, enabledCount)));

export function weight(letter: string, ctx: RoundCtx): number {
  const s = ctx.stats[letter];
  const acc = s && s.recent.length ? (s.recent.reduce((x, y) => x + y, 0) + 1) / (s.recent.length + 2) : 0.5;
  const novelty = !s || s.attempts < 3 ? 1 : 0;
  const recent = ctx.history.slice(-10).filter((x) => x === letter).length;
  return ((1 + A * (1 - acc)) * (1 + B * novelty)) / (1 + C * recent);
}

function weightedPick(items: string[], ctx: RoundCtx): string {
  const ws = items.map((l) => weight(l, ctx));
  let r = ctx.rng() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) {
    r -= ws[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/** Valitsee seuraavan kohdekirjaimen. Muokkaa ctx.retryQueue-jonoa, jos palautus otetaan. */
export function pickTarget(ctx: RoundCtx): string {
  const { enabled } = ctx;
  if (enabled.length === 0) throw new Error('Ei kirjaimia käytössä');
  if (enabled.length === 1) return enabled[0];

  const last = ctx.history[ctx.history.length - 1];
  const cap = maxPerRound(enabled.length, ctx.roundSize);
  const count = (l: string) => ctx.roundCounts[l] ?? 0;

  // 1) Väärin mennyt kirjain palaa vasta kun ≥3 muuta kysymystä on välissä
  const dueIdx = ctx.retryQueue.findIndex(
    (r) => r.notBefore <= ctx.qIndex && enabled.includes(r.letter) && r.letter !== last && count(r.letter) < cap,
  );
  if (dueIdx >= 0) return ctx.retryQueue.splice(dueIdx, 1)[0].letter;

  // 2) Painotettu arvonta kovilla rajoilla (ei peräkkäin, kierroskohtainen katto)
  let pool = enabled.filter((l) => l !== last && count(l) < cap);
  if (pool.length === 0) pool = enabled.filter((l) => l !== last); // viimeinen oljenkorsi: höllennä kattoa
  return weightedPick(pool, ctx);
}

export function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Vaihtoehdot: kohde + (count-1) häiriötä käytössä olevista kirjaimista. */
export function pickOptions(
  target: string,
  enabled: string[],
  count: number,
  similar: boolean,
  rng: () => number,
): string[] {
  const pool = shuffle(
    enabled.filter((l) => l !== target),
    rng,
  );
  const n = Math.max(1, Math.min(count, enabled.length) - 1);
  const picked: string[] = [];
  if (similar) {
    const group = CONFUSABLE.find((g) => g.includes(target));
    const twin = group?.find((l) => l !== target && pool.includes(l));
    if (twin) picked.push(twin);
  }
  for (const l of pool) {
    if (picked.length >= n) break;
    if (!picked.includes(l)) picked.push(l);
  }
  return shuffle([target, ...picked], rng);
}
