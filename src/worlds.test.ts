import { describe, expect, it } from 'vitest';
import { nextWorld, rotated, WORLD_ORDER } from './worlds';

describe('kenttien kierto', () => {
  it('seuraava on aina eri kuin edellinen', () => {
    for (const w of WORLD_ORDER) expect(nextWorld(w)).not.toBe(w);
  });
  it('kiertää järjestyksessä ja palaa alkuun', () => {
    let w: string = WORLD_ORDER[0];
    const seen: string[] = [];
    for (let i = 0; i < WORLD_ORDER.length * 2; i++) {
      w = nextWorld(w);
      seen.push(w);
    }
    expect(seen.slice(0, WORLD_ORDER.length)).toEqual([...WORLD_ORDER.slice(1), WORLD_ORDER[0]]);
    expect(seen.slice(WORLD_ORDER.length)).toEqual(seen.slice(0, WORLD_ORDER.length));
  });
  it('tyhjä tai tuntematon aloittaa ensimmäisestä', () => {
    expect(nextWorld('')).toBe(WORLD_ORDER[0]);
    expect(nextWorld(undefined)).toBe(WORLD_ORDER[0]);
    expect(nextWorld('olematon')).toBe(WORLD_ORDER[0]);
  });
  it('rotated: seuraava ensin, kaikki mukana tasan kerran', () => {
    for (const w of WORLD_ORDER) {
      const r = rotated(w);
      expect(r[0]).toBe(nextWorld(w));
      expect([...r].sort()).toEqual([...WORLD_ORDER].sort());
      expect(r[r.length - 1]).toBe(w); // edellinen pelattu vasta viimeisenä
    }
  });
});
