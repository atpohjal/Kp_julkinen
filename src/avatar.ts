// Hahmo: SVG-kerroksia samassa koordinaatistossa. Kauppa on dataohjattu (ITEMS) –
// uuden esineen lisääminen ei vaadi muuta koodia kuin yhden rivin tänne.
export type Slot = 'head' | 'face' | 'neck' | 'body' | 'back' | 'hand' | 'feet';
export type Equipped = Record<Slot, string | null>;

export interface Item {
  id: string;
  slot: Slot;
  name: string;
  price: number;
  svg: string;
}

export const SLOTS: { slot: Slot; icon: string; label: string }[] = [
  { slot: 'head', icon: '🎩', label: 'Hatut' },
  { slot: 'face', icon: '😎', label: 'Kasvot' },
  { slot: 'neck', icon: '🎀', label: 'Kaula' },
  { slot: 'body', icon: '👕', label: 'Vaatteet' },
  { slot: 'back', icon: '🦸', label: 'Selkä' },
  { slot: 'hand', icon: '🪄', label: 'Käsi' },
  { slot: 'feet', icon: '👟', label: 'Kengät' },
];

export const BASES = [
  { id: 'brown', color: '#b5835a' },
  { id: 'orange', color: '#ffa726' },
  { id: 'pink', color: '#f48fb1' },
  { id: 'blue', color: '#64b5f6' },
  { id: 'green', color: '#81c784' },
  { id: 'purple', color: '#ba68c8' },
];

export const ITEMS: Item[] = [
  // ---- päähineet
  { id: 'hat_party', slot: 'head', name: 'Juhlahattu', price: 3,
    svg: `<polygon points="100,-18 70,56 130,56" fill="#e91e63"/><circle cx="100" cy="-20" r="8" fill="#ffeb3b"/><circle cx="92" cy="28" r="4" fill="#ffeb3b"/><circle cx="108" cy="40" r="4" fill="#4fc3f7"/>` },
  { id: 'hat_cap', slot: 'head', name: 'Lippis', price: 4,
    svg: `<path d="M52 56 Q52 6 100 6 Q148 6 148 56Z" fill="#1e88e5"/><path d="M108 50 Q172 42 174 58 L108 60Z" fill="#0d47a1"/><circle cx="100" cy="6" r="5" fill="#0d47a1"/>` },
  { id: 'hat_pirate', slot: 'head', name: 'Merirosvohattu', price: 6,
    svg: `<path d="M40 58 Q100 -28 160 58 Q100 40 40 58Z" fill="#212121"/><rect x="46" y="50" width="108" height="10" rx="5" fill="#212121"/><circle cx="100" cy="22" r="10" fill="#fff"/><circle cx="96" cy="21" r="2" fill="#212121"/><circle cx="104" cy="21" r="2" fill="#212121"/><rect x="95" y="29" width="10" height="4" fill="#fff"/>` },
  { id: 'hat_banana', slot: 'head', name: 'Banaanihattu', price: 8,
    svg: `<path d="M44 52 Q100 -34 156 52 Q100 6 44 52Z" fill="#fdd835" stroke="#f9a825" stroke-width="3"/><rect x="94" y="-8" width="12" height="12" rx="3" fill="#6d4c41"/>` },
  { id: 'hat_top', slot: 'head', name: 'Silkkihattu', price: 10,
    svg: `<rect x="68" y="-8" width="64" height="58" rx="4" fill="#212121"/><rect x="50" y="46" width="100" height="10" rx="5" fill="#212121"/><rect x="68" y="32" width="64" height="9" fill="#d32f2f"/>` },
  { id: 'wig_rainbow', slot: 'head', name: 'Sateenkaariperuukki', price: 12,
    svg: `<circle cx="56" cy="58" r="18" fill="#e53935"/><circle cx="70" cy="36" r="20" fill="#fb8c00"/><circle cx="100" cy="26" r="22" fill="#fdd835"/><circle cx="130" cy="36" r="20" fill="#43a047"/><circle cx="144" cy="58" r="18" fill="#1e88e5"/>` },
  { id: 'hat_crown', slot: 'head', name: 'Kruunu', price: 15,
    svg: `<polygon points="60,52 62,10 84,32 100,2 116,32 138,10 140,52" fill="#fbc02d" stroke="#f57f17" stroke-width="3"/><circle cx="100" cy="30" r="5" fill="#e53935"/><circle cx="76" cy="40" r="4" fill="#1e88e5"/><circle cx="124" cy="40" r="4" fill="#43a047"/>` },
  // ---- kasvot
  { id: 'nose_clown', slot: 'face', name: 'Pellen nenä', price: 3,
    svg: `<circle cx="100" cy="99" r="12" fill="#f44336"/><circle cx="96" cy="95" r="3.5" fill="#fff" opacity=".6"/>` },
  { id: 'glasses_sun', slot: 'face', name: 'Aurinkolasit', price: 5,
    svg: `<rect x="56" y="70" width="40" height="26" rx="10" fill="#111"/><rect x="104" y="70" width="40" height="26" rx="10" fill="#111"/><rect x="94" y="76" width="12" height="5" fill="#111"/><path d="M63 77h10M111 77h10" stroke="#fff" stroke-width="3" opacity=".5"/>` },
  { id: 'glasses_heart', slot: 'face', name: 'Sydänlasit', price: 6,
    svg: `<text x="76" y="100" font-size="44" text-anchor="middle" fill="#e91e63">♥</text><text x="124" y="100" font-size="44" text-anchor="middle" fill="#e91e63">♥</text><rect x="94" y="80" width="12" height="4" fill="#e91e63"/>` },
  { id: 'moustache', slot: 'face', name: 'Viikset', price: 7,
    svg: `<path d="M66 110 Q82 96 100 108 Q118 96 134 110 Q118 120 100 114 Q82 120 66 110Z" fill="#3e2723"/>` },
  // ---- kaula
  { id: 'neck_bow', slot: 'neck', name: 'Iso rusetti', price: 4,
    svg: `<polygon points="100,140 70,124 70,156" fill="#e53935"/><polygon points="100,140 130,124 130,156" fill="#e53935"/><circle cx="100" cy="140" r="8" fill="#b71c1c"/>` },
  { id: 'neck_scarf', slot: 'neck', name: 'Kaulaliina', price: 5,
    svg: `<rect x="60" y="130" width="80" height="16" rx="8" fill="#43a047"/><rect x="112" y="138" width="16" height="38" rx="7" fill="#388e3c"/><path d="M72 130v16M90 130v16M108 130v16" stroke="#a5d6a7" stroke-width="3"/>` },
  { id: 'neck_ruffle', slot: 'neck', name: 'Pellen kauluri', price: 8,
    svg: `<g fill="#fff" stroke="#bdbdbd" stroke-width="2"><circle cx="68" cy="140" r="12"/><circle cx="84" cy="146" r="12"/><circle cx="100" cy="148" r="12"/><circle cx="116" cy="146" r="12"/><circle cx="132" cy="140" r="12"/></g>` },
  // ---- vaatteet
  { id: 'shirt_stripes', slot: 'body', name: 'Raitapaita', price: 4,
    svg: `<rect x="60" y="134" width="80" height="92" rx="30" fill="#fff"/><rect x="62" y="150" width="76" height="11" fill="#e53935"/><rect x="62" y="172" width="76" height="11" fill="#e53935"/><rect x="62" y="194" width="76" height="11" fill="#e53935"/>` },
  { id: 'shirt_hero', slot: 'body', name: 'Supersankarin asu', price: 9,
    svg: `<rect x="60" y="134" width="80" height="92" rx="30" fill="#1e88e5"/><polygon points="100,160 106,174 121,175 109,184 113,199 100,191 87,199 91,184 79,175 94,174" fill="#fdd835"/>` },
  { id: 'shirt_clown', slot: 'body', name: 'Pellepuku', price: 10,
    svg: `<rect x="60" y="134" width="80" height="92" rx="30" fill="#fff59d"/><circle cx="80" cy="165" r="7" fill="#e53935"/><circle cx="118" cy="160" r="7" fill="#1e88e5"/><circle cx="100" cy="195" r="7" fill="#43a047"/><circle cx="76" cy="205" r="7" fill="#1e88e5"/><circle cx="124" cy="204" r="7" fill="#e53935"/>` },
  // ---- selkä
  { id: 'back_pack', slot: 'back', name: 'Reppu', price: 5,
    svg: `<rect x="122" y="140" width="46" height="74" rx="14" fill="#ff7043"/><rect x="132" y="158" width="26" height="20" rx="5" fill="#ffab91"/>` },
  { id: 'back_cape', slot: 'back', name: 'Viitta', price: 9,
    svg: `<path d="M62 135 Q16 190 26 252 Q100 228 174 252 Q184 190 138 135Z" fill="#d32f2f"/>` },
  { id: 'back_wings', slot: 'back', name: 'Enkelinsiivet', price: 14,
    svg: `<ellipse cx="34" cy="165" rx="34" ry="54" fill="#fff" stroke="#cfd8dc" stroke-width="3" transform="rotate(-20 34 165)"/><ellipse cx="166" cy="165" rx="34" ry="54" fill="#fff" stroke="#cfd8dc" stroke-width="3" transform="rotate(20 166 165)"/>` },
  // ---- käsi
  { id: 'hand_balloon', slot: 'hand', name: 'Ilmapallo', price: 3,
    svg: `<line x1="152" y1="190" x2="170" y2="120" stroke="#555" stroke-width="2"/><ellipse cx="172" cy="98" rx="20" ry="25" fill="#e53935"/><ellipse cx="165" cy="90" rx="5" ry="8" fill="#fff" opacity=".4"/>` },
  { id: 'hand_icecream', slot: 'hand', name: 'Jäätelö', price: 6,
    svg: `<polygon points="150,190 178,190 164,232" fill="#d7a566"/><circle cx="164" cy="180" r="15" fill="#f8bbd0"/><circle cx="164" cy="164" r="12" fill="#fff59d"/><circle cx="164" cy="152" r="4" fill="#e53935"/>` },
  { id: 'hand_wand', slot: 'hand', name: 'Taikasauva', price: 10,
    svg: `<line x1="150" y1="192" x2="178" y2="140" stroke="#8d6e63" stroke-width="7" stroke-linecap="round"/><text x="180" y="146" font-size="40" text-anchor="middle" fill="#fdd835">★</text>` },
  // ---- kengät
  { id: 'feet_rain', slot: 'feet', name: 'Kumisaappaat', price: 4,
    svg: `<rect x="62" y="212" width="34" height="36" rx="9" fill="#fdd835"/><rect x="104" y="212" width="34" height="36" rx="9" fill="#fdd835"/>` },
  { id: 'feet_duck', slot: 'feet', name: 'Ankanjalat', price: 7,
    svg: `<polygon points="84,222 48,248 104,248" fill="#ffb300"/><polygon points="116,222 96,248 152,248" fill="#ffb300"/>` },
  { id: 'feet_clown', slot: 'feet', name: 'Jättitossut', price: 8,
    svg: `<ellipse cx="68" cy="238" rx="34" ry="16" fill="#ff6f00"/><ellipse cx="132" cy="238" rx="34" ry="16" fill="#ff6f00"/>` },
];

export const itemById = (id: string | null | undefined) => ITEMS.find((i) => i.id === id);
export const emptyEquipped = (): Equipped => ({ head: null, face: null, neck: null, body: null, back: null, hand: null, feet: null });

export interface AvatarView {
  base: string;
  equipped: Partial<Record<Slot, string | null>>;
}

export function avatarSvg(av: AvatarView, cls = ''): string {
  const color = (BASES.find((b) => b.id === av.base) ?? BASES[0]).color;
  const it = (slot: Slot) => itemById(av.equipped[slot])?.svg ?? '';
  const feet =
    it('feet') ||
    `<ellipse cx="80" cy="236" rx="19" ry="11" fill="${color}"/><ellipse cx="120" cy="236" rx="19" ry="11" fill="${color}"/>`;
  return `<svg class="avatar ${cls}" viewBox="-20 -34 240 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    ${it('back')}
    ${feet}
    <rect x="62" y="134" width="76" height="96" rx="32" fill="${color}"/>
    <ellipse cx="100" cy="185" rx="26" ry="36" fill="#fff" opacity=".3"/>
    <ellipse cx="56" cy="184" rx="13" ry="26" fill="${color}" transform="rotate(12 56 184)"/>
    <ellipse cx="144" cy="184" rx="13" ry="26" fill="${color}" transform="rotate(-12 144 184)"/>
    ${it('body')}
    <circle cx="58" cy="50" r="19" fill="${color}"/><circle cx="58" cy="50" r="10" fill="#fff" opacity=".4"/>
    <circle cx="142" cy="50" r="19" fill="${color}"/><circle cx="142" cy="50" r="10" fill="#fff" opacity=".4"/>
    <circle cx="100" cy="90" r="52" fill="${color}"/>
    <ellipse cx="100" cy="107" rx="25" ry="18" fill="#fff" opacity=".55"/>
    <ellipse cx="100" cy="99" rx="8" ry="5.5" fill="#3e2723"/>
    <circle cx="82" cy="80" r="6.5" fill="#3e2723"/><circle cx="118" cy="80" r="6.5" fill="#3e2723"/>
    <circle cx="84" cy="78" r="2.2" fill="#fff"/><circle cx="120" cy="78" r="2.2" fill="#fff"/>
    <path d="M88 112 Q100 123 112 112" stroke="#3e2723" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    ${it('neck')}
    ${it('face')}
    ${it('head')}
    ${it('hand')}
  </svg>`;
}

/** Pelkkä pää ja hartiat (valikkokuvake): sama hahmo rajattuna. */
export function avatarHead(av: AvatarView, cls = ''): string {
  return avatarSvg(av, cls).replace('viewBox="-20 -34 240 300"', 'viewBox="16 -36 168 184"');
}
