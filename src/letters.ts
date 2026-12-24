// Suomen aakkoset. Perusjoukko oletuksena päällä, lainakirjaimet oletuksena pois.
export const ALL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖŠŽ'.split('');

export const CORE = ['A', 'E', 'I', 'O', 'U', 'Y', 'Ä', 'Ö', 'D', 'H', 'J', 'K', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'V'];
export const RARE = ALL.filter((l) => !CORE.includes(l));

export const VOWELS = ['A', 'E', 'I', 'O', 'U', 'Y', 'Å', 'Ä', 'Ö'];
export const isVowel = (l: string) => VOWELS.includes(l);

// Helposti sekoittuvat parit (käytetään häiriövaihtoehtoina, jos asetus on päällä)
export const CONFUSABLE: string[][] = [
  ['M', 'N'],
  ['O', 'Ö'],
  ['A', 'Ä'],
  ['E', 'F'],
  ['P', 'R'],
  ['B', 'D'],
  ['I', 'J'],
  ['U', 'Y'],
];

export const sortAlpha = (ls: string[]) => [...ls].sort((a, b) => ALL.indexOf(a) - ALL.indexOf(b));
