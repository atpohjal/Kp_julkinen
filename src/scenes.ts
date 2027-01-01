// Kenttien grafiikka (SVG). Jokainen teema on vain visuaalinen "skin" samalle kysymyslogiikalle.
import { avatarSvg, type AvatarView } from './avatar';

export type Theme = 'pirate' | 'snow' | 'tree' | 'bubble' | 'ski';

const BALLOON_COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#ec407a', '#00acc1'];

export function pirateSvg(n: number) {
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

/** Lumiukko: oma hahmo vierittää palloja, ja lumiukko kasvaa osa kerrallaan. */
export const SNOW_PARTS = 10;

export function snowSvg(av: AvatarView) {
  // oma hahmo upotettuna kenttään
  const avatar = avatarSvg(av).replace('<svg class="avatar ', '<svg x="8" y="112" width="130" height="162" class="avatar ');
  const flakes = Array.from({ length: 16 }, (_, i) => {
    const x = (i * 53) % 400;
    const d = (i * 0.7) % 5;
    const r = 1.6 + (i % 3);
    return `<circle class="flake" cx="${x}" cy="-10" r="${r}" style="animation-delay:-${d.toFixed(1)}s;animation-duration:${(5 + (i % 4)).toString()}s"/>`;
  }).join('');
  const parts = [
    `<circle cx="300" cy="236" r="50" fill="#fff" stroke="#cfd8dc" stroke-width="3"/>`,
    `<circle cx="300" cy="168" r="38" fill="#fff" stroke="#cfd8dc" stroke-width="3"/>`,
    `<circle cx="300" cy="112" r="28" fill="#fff" stroke="#cfd8dc" stroke-width="3"/>`,
    `<circle cx="291" cy="106" r="3.4" fill="#263238"/><circle cx="309" cy="106" r="3.4" fill="#263238"/>`,
    `<polygon points="300,113 332,119 300,124" fill="#ff9800"/>`,
    `<g fill="#263238"><circle cx="288" cy="121" r="2"/><circle cx="293" cy="126" r="2"/><circle cx="300" cy="128" r="2"/><circle cx="307" cy="126" r="2"/><circle cx="312" cy="121" r="2"/></g>`,
    `<g fill="#263238"><circle cx="300" cy="154" r="4.5"/><circle cx="300" cy="170" r="4.5"/><circle cx="300" cy="186" r="4.5"/></g>`,
    `<rect x="280" y="66" width="40" height="30" rx="3" fill="#263238"/><rect x="270" y="90" width="60" height="8" rx="4" fill="#263238"/><rect x="280" y="83" width="40" height="6" fill="#e53935"/>`,
    `<rect x="268" y="134" width="64" height="13" rx="6.5" fill="#e53935"/><rect x="312" y="140" width="13" height="32" rx="5" fill="#c62828"/>`,
    `<path d="M263 166 L224 136 M232 142 L221 128 M256 160 L246 139 M337 166 L376 136 M368 142 L379 128 M344 160 L354 139" stroke="#6d4c41" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  ];
  const partsSvg = parts.map((p, i) => `<g class="part" id="pt${i}">${p}</g>`).join('');
  return `<svg class="snowscene" viewBox="0 0 400 290" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="200" cy="272" rx="198" ry="24" fill="#fff"/>
    <ellipse cx="200" cy="276" rx="150" ry="14" fill="#e3f2fd"/>
    <g id="snowAv">${avatar}</g>
    ${partsSvg}
    <circle id="ball" cx="150" cy="248" r="15" fill="#fff" stroke="#cfd8dc" stroke-width="3" opacity="0"/>
    <g id="sparkles" class="sparkles" fill="#ffd54f" font-size="26" text-anchor="middle">
      <text x="230" y="70">✦</text><text x="370" y="90">✦</text><text x="250" y="200">✦</text><text x="360" y="215">✦</text><text x="300" y="40">✦</text>
    </g>
    ${flakes}
  </svg>`;
}

/** Merirosvokenttä: merirosvo roikkuu ilmassa, laskeutuu pallo kerrallaan ja putoaa lopuksi mereen. */
export function pirateScene(n: number) {
  const wave = (y: number) =>
    `M-100 ${y} Q-75 ${y - 14} -50 ${y} T0 ${y} T50 ${y} T100 ${y} T150 ${y} T200 ${y} T250 ${y} T300 ${y} T350 ${y} T400 ${y} V80 H-100Z`;
  return `<div class="sea-stage">
    <div class="pirate-center"><div class="lift" id="lift">${pirateSvg(n)}</div></div>
    <div class="splash" id="splash"><i style="--dx:-60px"></i><i style="--dx:-35px"></i><i style="--dx:-12px"></i><i style="--dx:12px"></i><i style="--dx:35px"></i><i style="--dx:60px"></i></div>
    <div class="sea"><svg viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true">
      <path class="wave w1" d="${wave(16)}" fill="#29b6f6" opacity=".9"/>
      <path class="wave w2" d="${wave(30)}" fill="#0288d1"/>
      <rect x="0" y="44" width="300" height="40" fill="#01579b"/>
    </svg></div>
  </div>`;
}

/** Joulukuusi: hahmo hakkaa kirveellä, kunnes kuusi kaatuu. */
export function treeSvg(av: AvatarView) {
  const avatar = avatarSvg(av).replace('<svg class="avatar ', '<svg x="40" y="147" width="100" height="125" class="avatar ');
  const flakes = Array.from({ length: 14 }, (_, i) => {
    const x = (i * 59) % 400;
    const d = (i * 0.7) % 5;
    return `<circle class="flake" cx="${x}" cy="-10" r="${1.6 + (i % 3)}" style="animation-delay:-${d.toFixed(1)}s;animation-duration:${5 + (i % 4)}s"/>`;
  }).join('');
  return `<svg class="snowscene treescene" viewBox="0 0 400 290" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse cx="200" cy="272" rx="198" ry="24" fill="#fff"/>
    <ellipse cx="200" cy="276" rx="150" ry="14" fill="#e3f2fd"/>
    <g id="snowAv">${avatar}</g>
    <rect x="205" y="250" width="20" height="14" fill="#6d4c41"/><ellipse cx="215" cy="250" rx="10" ry="3.2" fill="#d7ccc8"/>
    <g id="tree"><g id="treeWob"><g transform="translate(215 262) scale(.9) translate(-215 -262)">
      <rect x="204" y="214" width="22" height="50" fill="#6d4c41"/>
      <polygon id="notch" points="204,234 204,258 226,246" fill="#3e2723" style="transform-box:fill-box;transform-origin:0% 50%;transform:scale(var(--p,.05))"/>
      <polygon points="215,132 170,224 260,224" fill="#2e7d32"/>
      <polygon points="215,96 177,180 253,180" fill="#388e3c"/>
      <polygon points="215,62 189,136 241,136" fill="#43a047"/>
      <path class="cap" d="M190 136 Q215 126 240 136 L236 144 Q215 136 194 144Z" fill="#fff"/>
      <path class="cap" d="M178 180 Q215 166 252 180 L246 190 Q215 178 184 190Z" fill="#fff"/>
      <path class="cap" d="M172 222 Q215 208 258 222 L252 232 Q215 220 178 232Z" fill="#fff"/>
      <g fill="#fff" class="cap"><ellipse cx="200" cy="120" rx="6" ry="3"/><ellipse cx="228" cy="110" rx="5" ry="2.6"/><ellipse cx="196" cy="168" rx="7" ry="3"/><ellipse cx="236" cy="172" rx="6" ry="3"/><ellipse cx="190" cy="212" rx="8" ry="3.4"/><ellipse cx="240" cy="214" rx="7" ry="3"/></g>
    </g></g></g>
    <g id="axe" class="axe">
      <line x1="109" y1="238" x2="109" y2="166" stroke="#8d6e63" stroke-width="6" stroke-linecap="round"/>
      <polygon points="100,166 118,166 124,142 94,142" fill="#b0bec5" stroke="#78909c" stroke-width="2"/>
      <rect x="96" y="144" width="26" height="4" fill="#eceff1" opacity=".8"/>
    </g>
    <g id="chips"></g><g id="clumps"></g><g id="puffs"></g>
    <g id="sparkles" class="sparkles" fill="#ffd54f" font-size="26" text-anchor="middle">
      <text x="300" y="120">✦</text><text x="360" y="200">✦</text><text x="330" y="60">✦</text><text x="270" y="230">✦</text>
    </g>
    ${flakes}
  </svg>`;
}

/** Hiihto pimeässä metsässä: jokainen oikea vastaus sytyttää nuotion, näkyvyys kasvaa ja hahmo hiihtää eteenpäin. */
export const SKI_TOTAL = 520; // metsän läpi hiihdettävä matka (px)
export const SKI_FINAL = SKI_TOTAL + 340; // loppu: ulos metsästä

export function skiSvg(av: AvatarView, n: number) {
  const avatar = avatarSvg(av).replace('<svg class="avatar ', '<svg x="60" y="145" width="100" height="125" class="avatar ');
  const pine = (x: number, y: number, h: number) => {
    const w = h * 0.5;
    return `<g><polygon points="${x},${y - h} ${x - w * 0.55},${y - h * 0.5} ${x + w * 0.55},${y - h * 0.5}"/><polygon points="${x},${y - h * 0.75} ${x - w * 0.8},${y - h * 0.2} ${x + w * 0.8},${y - h * 0.2}"/><polygon points="${x},${y - h * 0.5} ${x - w},${y} ${x + w},${y}"/></g>`;
  };
  let near = '';
  for (let i = 0, x = 170; x < SKI_TOTAL + 240; i++, x += 30 + ((i * 7) % 13)) near += pine(x, 264, 105 + ((i * 17) % 46));
  let far = '';
  for (let i = 0, x = 40; x < SKI_TOTAL * 0.5 + 420; i++, x += 24 + ((i * 5) % 9)) far += pine(x, 252, 58 + ((i * 11) % 30));
  const d = SKI_TOTAL / n;
  let fires = '';
  for (let k = 0; k < n; k++) {
    const x = 235 + k * d;
    fires += `<g id="fire${k}" class="fire" transform="translate(${x.toFixed(1)} 262)">
      <circle class="glow" r="62" cy="-12" fill="url(#glow)"/>
      <rect x="-9" y="-5" width="18" height="5" rx="2" fill="#5d4037" transform="rotate(-12)"/>
      <rect x="-9" y="-5" width="18" height="5" rx="2" fill="#6d4c41" transform="rotate(12)"/>
      <g class="flame"><path d="M0 -6 C-9 -14 -5 -24 0 -32 C6 -24 9 -14 0 -6Z" fill="#ff9800"/><path d="M0 -6 C-4 -11 -2 -17 0 -21 C3 -17 4 -11 0 -6Z" fill="#ffee58"/></g>
    </g>`;
  }
  const stars = Array.from({ length: 16 }, (_, i) => `<circle cx="${(i * 67) % 400}" cy="${10 + ((i * 41) % 110)}" r="${0.8 + (i % 3) * 0.5}" fill="#fff" opacity=".85"/>`).join('');
  const bumps = Array.from({ length: Math.ceil((SKI_FINAL + 400) / 55) }, (_, i) => `<ellipse cx="${i * 55 + 20}" cy="${272 + ((i * 7) % 9)}" rx="${16 + ((i * 3) % 10)}" ry="3" fill="#fff" opacity=".7"/>`).join('');
  return `<svg id="skiscene" class="skiscene" viewBox="0 0 400 290" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="skyN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070b1f"/><stop offset="1" stop-color="#1b2a4e"/></linearGradient>
      <linearGradient id="skyD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5aa9e6"/><stop offset=".65" stop-color="#ffd9a0"/><stop offset="1" stop-color="#ffb27a"/></linearGradient>
      <radialGradient id="lg"><stop offset=".5" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#ffb74d" stop-opacity=".9"/><stop offset="1" stop-color="#ffb74d" stop-opacity="0"/></radialGradient>
      <mask id="nightmask"><rect width="400" height="290" fill="#fff"/><circle id="light" class="lightc" cx="112" cy="205" r="70" fill="url(#lg)"/></mask>
    </defs>
    <rect width="400" height="290" fill="url(#skyN)"/>
    <rect id="skyD" class="skyD" width="400" height="290" fill="url(#skyD)" opacity="0"/>
    <g id="stars" class="stars">${stars}</g>
    <circle id="sun" class="sun" cx="330" cy="330" r="34" fill="#ffe082"/>
    <g id="farL" class="world treeF">${far}</g>
    <path d="M0 262 Q100 248 200 256 T400 254 V290 H0Z" fill="#dfe9f3"/>
    <g id="grnd" class="world">${bumps}</g>
    <g id="nearL" class="world treeN">${near}</g>
    <g id="skier" class="skier">
      <rect x="46" y="259" width="104" height="6" rx="3" fill="#ffb300"/><path d="M150 259 Q162 256 166 252 L164 260Z" fill="#ffb300"/>
      ${avatar}
      <line x1="91" y1="238" x2="62" y2="266" stroke="#8d6e63" stroke-width="3" stroke-linecap="round"/>
      <line x1="131" y1="238" x2="104" y2="268" stroke="#8d6e63" stroke-width="3" stroke-linecap="round"/>
    </g>
    <rect id="night" class="night" width="400" height="290" fill="#050818" opacity=".94" mask="url(#nightmask)"/>
    <g id="fireL" class="world">${fires}</g>
    <g id="sparkles" class="sparkles" fill="#ffd54f" font-size="26" text-anchor="middle">
      <text x="250" y="80">✦</text><text x="340" y="120">✦</text><text x="300" y="50">✦</text><text x="210" y="140">✦</text>
    </g>
  </svg>`;
}
