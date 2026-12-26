// Ilustrações da interface (SVG). Mesmas funções de antes: itemArt, attrArt, heroArt, actionArt, tryoutArt.
const INK = "#0b1220";
const GOLD = "#ffc62e", GOLD2 = "#d98e08", BLUE = "#2d74de", BLUE2 = "#153f8e", WHITE = "#f8f6ee", RED = "#e8453a", GREEN = "#2fbf6b";
let uid = 0;

/** Bola de vôlei com volume. */
function ball(x, y, r) {
  const id = `b${(uid += 1)}`;
  return `<g transform="translate(${x} ${y}) scale(${r / 20})">
    <defs><radialGradient id="${id}" cx=".32" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient></defs>
    <circle r="20" fill="${WHITE}"/>
    <path d="M-19 -6C-8 -10 4 -4 7 8c1 5 0 9-2 11 8-2 14-8 15-17C13-8 2-15-12-16c-3 2-6 6-7 10z" fill="${GOLD}"/>
    <path d="M-20 1c9-1 18 4 21 19-6 1-12-1-16-6-3-4-5-8-5-13zM-9-18c10-4 20 0 26 7-7-3-16-4-26-7z" fill="${BLUE}"/>
    <circle r="20" fill="url(#${id})"/><circle r="20" fill="none" stroke="${INK}" stroke-width="2"/>
  </g>`;
}

/** Bonequinho atleta; arms: "up" | "down" | "pass" | "hit". */
function athlete(x, y, s, shirt = GOLD, arms = "down", skin = "#c98d5e") {
  const paths = {
    down: "M-8 -24L-13 -14M8 -24L13 -14",
    up: "M-8 -26L-13 -40M8 -26L13 -40",
    pass: "M-8 -24L0 -12M8 -24L0 -12",
    hit: "M-8 -25L-16 -32M8 -26L14 -42",
  };
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse cy="2" rx="13" ry="3.5" fill="#000" opacity=".35"/>
    <path d="M-4 -12L-7 0M4 -12L7 0" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M-4 -12L-7 0M4 -12L7 0" stroke="${skin}" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M-10 0h7M3 0h7" stroke="${WHITE}" stroke-width="4" stroke-linecap="round"/>
    <path d="${paths[arms]}" fill="none" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/>
    <path d="${paths[arms]}" fill="none" stroke="${skin}" stroke-width="4" stroke-linecap="round"/>
    <rect x="-8" y="-16" width="16" height="7" rx="2" fill="${INK}"/>
    <rect x="-9" y="-29" width="18" height="15" rx="5" fill="${shirt}" stroke="${INK}" stroke-width="1.5"/>
    <rect x="-9" y="-29" width="18" height="5" rx="3" fill="#fff" opacity=".28"/>
    <circle cy="-35" r="6.5" fill="${skin}" stroke="${INK}" stroke-width="1.5"/>
    <path d="M-6.5 -36a6.5 6.5 0 0 1 13 0c-4-3-9-3-13 0z" fill="#20150e"/>
  </g>`;
}

const net = (x, y, w, h) => `<g stroke="#fff" stroke-opacity=".55" stroke-width="1">${Array.from({ length: Math.floor(w / 7) + 1 }, (_, i) => `<path d="M${x + i * 7} ${y}v${h}"/>`).join("")}<path d="M${x} ${y + h / 2}h${w}M${x} ${y + h}h${w}"/></g><path d="M${x} ${y}h${w}" stroke="#fff" stroke-width="3.5"/>`;
const speed = (x, y) => `<path d="M${x} ${y}h16M${x - 6} ${y + 7}h18M${x + 2} ${y + 14}h12" stroke="#fff" stroke-opacity=".75" stroke-width="2.5" stroke-linecap="round"/>`;
const shadow = (x, y, rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx / 6}" fill="#000" opacity=".35"/>`;
const coin = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="${GOLD2}" stroke-width="2"/>`;
const heart = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 10C-10 3-14-2-11-8s9-5 11 0c2-5 8-6 11 0s-1 11-11 18z" fill="${RED}" stroke="${INK}" stroke-width="1.5"/>`;

const ATTR = {
  serve: () => speed(4, 14) + athlete(20, 52, 0.95, GOLD, "hit") + ball(52, 16, 12),
  receive: () => athlete(30, 52, 1, GOLD, "pass") + ball(54, 30, 12) + `<path d="M62 6q2 10-4 16" stroke="#fff" stroke-width="2.5" fill="none" stroke-dasharray="3 4"/>`,
  set: () => athlete(36, 54, 0.95, GOLD, "up") + ball(36, 10, 10),
  attack: () => net(36, 34, 34, 16) + athlete(24, 46, 0.95, GOLD, "hit") + ball(52, 15, 11),
  block: () => athlete(24, 54, 0.9, BLUE, "up") + athlete(48, 54, 0.9, BLUE, "up") + net(6, 22, 60, 12) + ball(36, 9, 8),
  physical: () => `<g stroke="${INK}" stroke-width="2"><rect x="8" y="20" width="10" height="20" rx="3" fill="${BLUE}"/><rect x="54" y="20" width="10" height="20" rx="3" fill="${BLUE}"/><rect x="18" y="24" width="7" height="12" rx="2" fill="${GOLD}"/><rect x="47" y="24" width="7" height="12" rx="2" fill="${GOLD}"/><rect x="25" y="27" width="22" height="6" fill="${WHITE}"/></g>`,
  positioning: () => `<rect x="8" y="6" width="56" height="42" rx="4" fill="#d9742a" stroke="${INK}" stroke-width="2"/><path d="M8 27h56" stroke="#fff" stroke-width="2"/><circle cx="46" cy="38" r="9" fill="none" stroke="${RED}" stroke-width="3"/><circle cx="46" cy="38" r="3" fill="${WHITE}"/><path d="M22 14l18 19" stroke="#fff" stroke-width="2.5" stroke-dasharray="4 4"/>${ball(21, 13, 8)}`,
};

export function attrArt(attr) {
  return `<svg class="attr-art" viewBox="0 0 72 56" aria-hidden="true">${(ATTR[attr] || ATTR.serve)()}</svg>`;
}

const shoe = (c, c2) => `${shadow(36, 42, 30)}<path d="M7 33c0-8 3-14 8-16l10 6 8-9c8 8 18 12 28 13 6 1 8 4 7 10H9c-2 0-2-2-2-4z" fill="${c}" stroke="${INK}" stroke-width="2"/><path d="M8 37h60v4c0 1-1 2-3 2H11c-2 0-3-1-3-3z" fill="${WHITE}" stroke="${INK}" stroke-width="2"/><path d="M29 20l6 6M34 17l7 7" stroke="${WHITE}" stroke-width="2.5"/><path d="M14 30c14 6 28 3 40-1" stroke="${c2}" stroke-width="3" fill="none"/>`;
const ITEM = {
  shoe0: () => shoe("#aab4c0", "#5b6676"), shoe1: () => shoe(GOLD, WHITE), shoe2: () => shoe(BLUE, GOLD), shoe3: () => shoe(RED, INK),
  acc0: () => `<circle cx="36" cy="24" r="17" fill="none" stroke="#8b96a8" stroke-width="5"/><path d="M24 36l24-24" stroke="#8b96a8" stroke-width="5"/>`,
  acc1: () => `${shadow(36, 44, 18)}<path d="M23 8h26l-3 34H26z" fill="#1c2534" stroke="${INK}" stroke-width="2"/><rect x="25" y="17" width="22" height="15" rx="7" fill="${GREEN}" stroke="${INK}" stroke-width="2"/>`,
  acc2: () => `<path d="M14 36L50 7l10 11-37 25z" fill="#7a4dff" stroke="${INK}" stroke-width="2"/><path d="M22 31l8 9M43 14l9 10" stroke="${WHITE}" stroke-width="3"/>`,
  kit: (c) => `${shadow(36, 45, 24)}<path d="M25 6h22l15 9-7 10-6-3v21H23V22l-6 3-7-10z" fill="${c}" stroke="${INK}" stroke-width="2"/><path d="M29 6q7 8 14 0" fill="none" stroke="${WHITE}" stroke-width="3"/><path d="M33 23h7l-4 13" stroke="${WHITE}" stroke-width="3" fill="none"/>`,
  home1: () => `${shadow(36, 44, 28)}<path d="M15 23h42v20H15z" fill="#e9d9b4" stroke="${INK}" stroke-width="2"/><path d="M9 25L36 5l27 20z" fill="${RED}" stroke="${INK}" stroke-width="2"/><rect x="31" y="29" width="10" height="14" fill="#7a4a24"/><rect x="19" y="28" width="8" height="8" fill="${BLUE}"/><rect x="45" y="28" width="8" height="8" fill="${BLUE}"/>`,
  home2: () => `${shadow(36, 45, 22)}<rect x="20" y="4" width="32" height="40" fill="#b9c4d4" stroke="${INK}" stroke-width="2"/>${[10, 19, 28].map((y) => [25, 33, 41].map((x) => `<rect x="${x}" y="${y}" width="6" height="6" fill="${(x + y) % 3 ? BLUE : GOLD}"/>`).join("")).join("")}<rect x="32" y="36" width="8" height="8" fill="${INK}"/>`,
  home3: () => `${shadow(36, 44, 32)}<path d="M8 22h34v21H8z" fill="${WHITE}" stroke="${INK}" stroke-width="2"/><path d="M42 27h22v16H42z" fill="#cbd5e4" stroke="${INK}" stroke-width="2"/><path d="M5 23L25 8l20 15z" fill="${BLUE}" stroke="${INK}" stroke-width="2"/><rect x="46" y="32" width="14" height="11" fill="#5b6676"/><rect x="20" y="29" width="10" height="14" fill="${GOLD}"/>`,
  car: (c) => `${shadow(36, 40, 32)}<path d="M7 27l9-2 9-12h22l11 13 8 3v9H7z" fill="${c}" stroke="${INK}" stroke-width="2"/><path d="M27 17h9v9H21zM40 17h6l8 9H40z" fill="#bfe3ff"/><circle cx="20" cy="37" r="7" fill="${INK}"/><circle cx="53" cy="37" r="7" fill="${INK}"/><circle cx="20" cy="37" r="3" fill="#c9d3de"/><circle cx="53" cy="37" r="3" fill="#c9d3de"/>`,
  rec1: () => `${shadow(36, 45, 14)}<path d="M28 13h16l3 7v22q0 3-3 3H28q-3 0-3-3V20z" fill="${GREEN}" stroke="${INK}" stroke-width="2"/><rect x="30" y="4" width="12" height="9" rx="2" fill="${WHITE}" stroke="${INK}" stroke-width="2"/><path d="M38 21l-8 12h6l-3 9 10-13h-6z" fill="${GOLD}"/>`,
  rec2: () => `${shadow(36, 44, 24)}<g stroke="${INK}" stroke-width="2"><rect x="16" y="20" width="22" height="22" rx="4" fill="#9fd8ff"/><rect x="34" y="12" width="22" height="22" rx="4" fill="#d3efff"/></g><path d="M20 26l8-2M39 18l9-1" stroke="#fff" stroke-width="3"/>`,
};

export function itemArt(item) {
  const id = item?.id || item;
  const type = item?.type || item;
  let body;
  if (ITEM[id]) body = ITEM[id]();
  else if (type === "kit") body = ITEM.kit(id === "kit2" ? GOLD : BLUE);
  else if (type === "car") body = ITEM.car(id === "car1" ? "#8fa0b6" : RED);
  else body = ({ shoe: ITEM.shoe2, acc: ITEM.acc1, home: ITEM.home1, rec: ITEM.rec1 }[type] || (() => ITEM.kit(BLUE)))();
  return `<svg class="art" viewBox="0 0 72 48" aria-hidden="true">${body}</svg>`;
}

const person = (x, y, s, shirt, skin) => athlete(x, y, s, shirt, "down", skin);
const ACTION = {
  play: () => speed(18, 30) + ball(66, 38, 25) + `<path d="M58 27l20 11-20 11z" fill="${RED}" stroke="#fff" stroke-width="2.5"/>`,
  sim: () => `<g fill="${WHITE}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M24 16l30 23-30 23z"/><path d="M56 16l30 23-30 23z"/><rect x="88" y="16" width="9" height="46"/></g>`,
  hard: () => `<path d="M62 8c4 14 22 20 20 40-1 14-11 22-23 22S36 62 37 48c1-10 7-14 11-20 1 7 4 9 7 10 6-10 3-20 7-30z" fill="${RED}" stroke="${INK}" stroke-width="3"/><path d="M60 40c8 9 11 13 10 19-1 5-5 8-10 8s-10-4-10-9 6-10 10-18z" fill="${GOLD}"/>`,
  mid: () => ball(60, 39, 28),
  easy: () => `<path d="M62 10c-22 0-36 14-36 32 0 12 8 22 8 22s2-20 26-32c-16 14-20 26-20 34 24 4 40-12 38-34-1-10 4-18 4-18s-10-4-20-4z" fill="${GREEN}" stroke="${INK}" stroke-width="3"/>`,
  attackF: () => net(58, 44, 49, 22) + athlete(40, 66, 1.25, GOLD, "hit") + ball(84, 22, 14),
  defenseF: () => athlete(46, 70, 1.3, BLUE, "pass") + ball(82, 40, 15) + `<path d="M98 8q0 14-10 22" stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="4 5"/>`,
  balanceF: () => `<g stroke="${WHITE}" stroke-width="4" fill="none" stroke-linecap="round"><path d="M60 14v52M42 66h36M28 24h64"/></g>${ball(30, 46, 13)}<rect x="80" y="34" width="22" height="24" rx="4" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><path d="M28 24l-8 14M28 24l8 14M92 24l-8 10M92 24l8 10" stroke="${WHITE}" stroke-width="2"/>`,
  family: () => person(38, 68, 1.3, RED, "#e0b089") + person(66, 68, 1.35, BLUE, "#a86b3c") + person(90, 68, 0.95, GOLD, "#c98d5e") + heart(92, 16, 1),
  team: () => athlete(30, 68, 1.2, GOLD, "up") + athlete(90, 68, 1.2, GOLD, "up") + athlete(60, 70, 1.4, GOLD, "up") + ball(60, 8, 8),
  staff: () => `<rect x="34" y="12" width="52" height="58" rx="5" fill="#b77a3c" stroke="${INK}" stroke-width="3"/><rect x="40" y="20" width="40" height="44" fill="${WHITE}"/><rect x="48" y="7" width="24" height="12" rx="3" fill="#c9d3de" stroke="${INK}" stroke-width="2"/><path d="M46 32l8 8M54 32l-8 8" stroke="${RED}" stroke-width="3"/><circle cx="70" cy="52" r="5" fill="none" stroke="${BLUE}" stroke-width="3"/><path d="M52 52q14 0 16-16" stroke="${INK}" stroke-width="2" fill="none" stroke-dasharray="4 3"/>`,
  fans: () => [22, 46, 74, 98].map((x, i) => athlete(x, 70 - (i % 2) * 5, 1.05, [RED, GOLD, BLUE, GREEN][i], "up", ["#f1c7a8", "#a86b3c", "#e0b089", "#6f4326"][i])).join(""),
  partner: () => heart(60, 38, 2.7) + heart(94, 20, 1) + heart(26, 56, 0.8),
  sponsors: () => coin(40, 48, 20) + coin(66, 36, 22) + `<path d="M86 10l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="${WHITE}" stroke="${INK}" stroke-width="2"/>`,
  agent: () => `<rect x="30" y="30" width="60" height="38" rx="6" fill="#8a5a2b" stroke="${INK}" stroke-width="3"/><path d="M47 30v-10h26v10" stroke="${INK}" stroke-width="6" fill="none"/><path d="M30 46h60" stroke="${INK}" stroke-width="2"/><rect x="52" y="40" width="16" height="12" rx="2" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>`,
};

export function actionArt(kind) {
  return `<svg class="tile-art" viewBox="0 0 120 78" aria-hidden="true">${(ACTION[kind] || ACTION.play)()}</svg>`;
}

/** Cena de ginásio; players = lista de desenhos sobre a quadra. */
function arena(h, players) {
  const rows = [16, 25, 34, 43];
  const shirts = [GOLD, RED, BLUE, WHITE, GOLD, "#3a4150"];
  const crowd = rows.map((y, r) => Array.from({ length: 34 }, (_, i) => {
    const x = 6 + i * 9.4 + (r % 2) * 4;
    return `<rect x="${x - 3.5}" y="${y}" width="7" height="6" rx="2" fill="${shirts[(i * 7 + r * 3) % 6]}"/><circle cx="${x}" cy="${y - 1}" r="2.3" fill="${["#f1c7a8", "#c98d5e", "#6f4326"][(i + r) % 3]}"/>`;
  }).join("")).join("");
  return `<svg class="hero-art" viewBox="0 0 320 ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="320" height="${h}" fill="#141c2c"/>${crowd}
    <rect y="50" width="320" height="15" fill="#1731b5"/><rect x="106" y="50" width="108" height="15" fill="#c4231f"/>
    <text x="160" y="61" text-anchor="middle" fill="#fff" font-size="10" font-style="italic" font-weight="800" font-family="Outfit, sans-serif">★ NVA ASTRO ★</text>
    <rect y="65" width="320" height="${h - 65}" fill="#1c5a9c"/>
    <path d="M62 72h196l34 ${h - 76}H28z" fill="#d9742a" stroke="#fff" stroke-width="2"/>
    <path d="M52 ${h - 40}h216" stroke="#fff" stroke-width="1.6"/>
    ${players}
  </svg>`;
}

export function heroArt() {
  return arena(156, athlete(92, 118, 0.75, BLUE) + athlete(228, 118, 0.75, BLUE, "up") + net(48, 100, 224, 16)
    + athlete(66, 148, 1.05, GOLD, "pass") + athlete(150, 140, 1.3, GOLD, "hit") + athlete(252, 148, 1.05, GOLD)
    + speed(152, 76) + ball(194, 82, 16));
}

export function tryoutArt() {
  return arena(150, net(48, 92, 224, 14) + athlete(80, 138, 1.15, GOLD, "pass") + athlete(160, 140, 1.15, BLUE, "up") + athlete(240, 138, 1.15, RED) + ball(196, 78, 13));
}
