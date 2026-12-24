import { describe, expect, it } from 'vitest';
import { CORE } from './letters';
import { maxPerRound, pickOptions, pickTarget, type RoundCtx, type StatLike } from './selector';

// Deterministinen satunnaisgeneraattori (mulberry32)
function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Simuloi kierroksia: lapsi sekoaa aina M/N-kirjaimiin (väärin), muut menevät oikein. */
function simulate(opts: { enabled: string[]; rounds: number; roundSize?: number; seed?: number }) {
  const roundSize = opts.roundSize ?? 10;
  const rng = mulberry(opts.seed ?? 1);
  const stats: Record<string, StatLike> = {};
  const history: string[] = [];
  const seen = new Set<string>();
  const perRound: Record<string, number>[] = [];
  let consecutiveRepeats = 0;

  for (let r = 0; r < opts.rounds; r++) {
    const ctx: RoundCtx = {
      enabled: opts.enabled,
      stats,
      history,
      roundCounts: {},
      retryQueue: [],
      qIndex: 0,
      roundSize,
      rng,
    };
    const retried = new Set<string>();
    for (let q = 0; q < roundSize; q++) {
      ctx.qIndex = q;
      const t = pickTarget(ctx);
      if (history[history.length - 1] === t) consecutiveRepeats++;
      history.push(t);
      seen.add(t);
      ctx.roundCounts[t] = (ctx.roundCounts[t] ?? 0) + 1;
      const wrong = t === 'M' || t === 'N';
      const s = (stats[t] ??= { attempts: 0, correct: 0, recent: [] });
      s.attempts++;
      if (!wrong) s.correct++;
      s.recent = [...s.recent, wrong ? 0 : 1].slice(-10);
      if (wrong && !retried.has(t)) {
        retried.add(t);
        ctx.retryQueue.push({ letter: t, notBefore: q + 4 });
      }
    }
    perRound.push(ctx.roundCounts);
  }
  return { history, seen, perRound, consecutiveRepeats, roundSize };
}

describe('pickTarget', () => {
  it('ei koskaan toista samaa kirjainta peräkkäin', () => {
    const res = simulate({ enabled: CORE, rounds: 200 });
    expect(res.consecutiveRepeats).toBe(0);
  });

  it('kirjain esiintyy kierroksella enintään katon verran (M/N ei jumita)', () => {
    const res = simulate({ enabled: CORE, rounds: 200 });
    const cap = maxPerRound(CORE.length, res.roundSize);
    for (const counts of res.perRound) {
      for (const n of Object.values(counts)) expect(n).toBeLessThanOrEqual(cap);
    }
  });

  it('kaikki käytössä olevat kirjaimet tulevat vastaan', () => {
    const res = simulate({ enabled: CORE, rounds: 30 });
    expect([...res.seen].sort()).toEqual([...CORE].sort());
  });

  it('vaikeat kirjaimet saavat enemmän harjoitusta mutta eivät yli kaksinkertaisesti', () => {
    const res = simulate({ enabled: CORE, rounds: 300 });
    const count = (l: string) => res.history.filter((x) => x === l).length;
    const avgOthers = CORE.filter((l) => l !== 'M' && l !== 'N').reduce((a, l) => a + count(l), 0) / (CORE.length - 2);
    expect(count('M')).toBeGreaterThan(avgOthers); // painotus toimii
    expect(count('M')).toBeLessThan(avgOthers * 2.2); // mutta ei dominoi
  });

  it('toimii pienellä kirjainmäärällä', () => {
    const res = simulate({ enabled: ['A', 'S', 'M'], rounds: 50 });
    expect(res.consecutiveRepeats).toBe(0);
    expect(simulate({ enabled: ['A', 'S'], rounds: 20 }).consecutiveRepeats).toBe(0);
  });

  it('yhdellä kirjaimella palauttaa sen', () => {
    const rng = mulberry(3);
    const ctx: RoundCtx = { enabled: ['A'], stats: {}, history: ['A'], roundCounts: {}, retryQueue: [], qIndex: 0, roundSize: 10, rng };
    expect(pickTarget(ctx)).toBe('A');
  });

  it('väärin mennyt kirjain palaa aikaisintaan 3 kysymyksen päästä', () => {
    const rng = mulberry(5);
    const ctx: RoundCtx = {
      enabled: CORE, stats: {}, history: [], roundCounts: {},
      retryQueue: [{ letter: 'Ö', notBefore: 4 }], qIndex: 0, roundSize: 10, rng,
    };
    for (let q = 1; q <= 3; q++) {
      ctx.qIndex = q;
      const t = pickTarget(ctx);
      ctx.history.push(t);
      if (q < 4) expect(ctx.retryQueue.length).toBe(1);
    }
    ctx.qIndex = 4;
    expect(pickTarget(ctx)).toBe('Ö');
  });
});

describe('pickOptions', () => {
  const rng = mulberry(9);
  it('sisältää kohteen, oikean määrän vaihtoehtoja, ei duplikaatteja', () => {
    for (const count of [3, 4, 6]) {
      const o = pickOptions('K', CORE, count, false, rng);
      expect(o).toContain('K');
      expect(o.length).toBe(count);
      expect(new Set(o).size).toBe(count);
    }
  });
  it('samankaltaiset häiriöt: M-kohteen kanssa mukana N', () => {
    for (let i = 0; i < 20; i++) expect(pickOptions('M', CORE, 3, true, rng)).toContain('N');
  });
  it('vähillä kirjaimilla vaihtoehtoja on vain käytössä olevien verran', () => {
    expect(pickOptions('A', ['A', 'S'], 4, false, rng).length).toBe(2);
  });
});
