// Kenttien kiertojärjestys. Seuraavaksi tarjottava kenttä on aina eri kuin edellinen pelattu.
export const WORLD_ORDER = ['snow', 'tree', 'pirate', 'bubble', 'ski'] as const;
export type WorldId = (typeof WORLD_ORDER)[number];

/** Järjestyksessä seuraava kenttä edellisen jälkeen; tuntematon/tyhjä → ensimmäinen. */
export function nextWorld(last: string | null | undefined): WorldId {
  const i = WORLD_ORDER.indexOf(last as WorldId);
  return WORLD_ORDER[(i + 1) % WORLD_ORDER.length];
}

/** Kaikki kentät kiertojärjestyksessä niin, että tarjottava seuraava on ensimmäisenä. */
export function rotated(last: string | null | undefined): WorldId[] {
  const start = WORLD_ORDER.indexOf(nextWorld(last));
  return WORLD_ORDER.map((_, k) => WORLD_ORDER[(start + k) % WORLD_ORDER.length]);
}
