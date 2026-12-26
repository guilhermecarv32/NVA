const TINT = {
  shoe0: "#cfd8d4",
  shoe1: "#e4b23c",
  shoe2: "#2f6fed",
  shoe3: "#d64545",
  acc0: "#8aa099",
  acc1: "#1f8a5b",
  acc2: "#7a4dff",
  kit1: "#2f6fed",
  kit2: "#e4b23c",
  home1: "#1f8a5b",
  home2: "#2f6fed",
  home3: "#e4b23c",
  car1: "#cfd8d4",
  car2: "#d64545",
  rec1: "#7ad7c4",
  rec2: "#9fd0ff",
};

export function itemArt(item) {
  const type = item?.type || item;
  const id = item?.id || type;
  const fill = TINT[id] || "#e4b23c";
  const map = {
    shoe: `<svg viewBox="0 0 72 48" class="art"><ellipse cx="36" cy="40" rx="28" ry="5" fill="rgba(0,0,0,.25)"/><path d="M8 28c10-2 14-12 26-12h16c9 0 15 6 17 13H10c-3 0-4-1-2-1z" fill="${fill}"/><path d="M14 30h46" stroke="#102027" stroke-width="2"/><path d="M28 20l6 8" stroke="#102027" stroke-width="2"/></svg>`,
    acc: `<svg viewBox="0 0 72 48" class="art"><rect x="20" y="10" width="32" height="28" rx="10" fill="${fill}"/><path d="M26 24h20" stroke="#102027" stroke-width="3"/></svg>`,
    kit: `<svg viewBox="0 0 72 48" class="art"><path d="M22 8h28l10 9-7 4v19H19V21l-7-4z" fill="${fill}"/><path d="M36 8v32" stroke="#102027" stroke-opacity=".25" stroke-width="2"/></svg>`,
    home: `<svg viewBox="0 0 72 48" class="art"><path d="M8 24L36 6l28 18v18H8z" fill="${fill}"/><rect x="30" y="28" width="12" height="14" fill="#102027"/></svg>`,
    car: `<svg viewBox="0 0 72 48" class="art"><rect x="8" y="18" width="56" height="14" rx="5" fill="${fill}"/><circle cx="20" cy="34" r="5" fill="#102027"/><circle cx="52" cy="34" r="5" fill="#102027"/><path d="M18 18l8-8h20l8 8" fill="${fill}"/></svg>`,
    rec: `<svg viewBox="0 0 72 48" class="art"><rect x="28" y="6" width="16" height="36" rx="6" fill="${fill}"/><path d="M32 16h8M32 22h8" stroke="#102027" stroke-width="2"/></svg>`,
  };
  return map[type] || map.kit;
}

export function attrArt(attr) {
  const map = {
    serve: `<circle cx="48" cy="18" r="8" fill="#f0b429"/><path d="M16 40c10-16 22-18 40-8" stroke="#e7f6ef" stroke-width="3" fill="none"/>`,
    receive: `<rect x="18" y="28" width="36" height="10" rx="5" fill="#7ad7c4"/><circle cx="36" cy="16" r="7" fill="#f6f3ea"/>`,
    set: `<circle cx="36" cy="16" r="7" fill="#f6f3ea"/><path d="M20 40c6-14 26-14 32 0" stroke="#e4b23c" stroke-width="3" fill="none"/>`,
    attack: `<circle cx="50" cy="18" r="8" fill="#f0b429"/><path d="M12 40l22-16 10 8" stroke="#e7f6ef" stroke-width="3" fill="none"/>`,
    block: `<rect x="14" y="22" width="8" height="18" fill="#e4b23c"/><rect x="32" y="14" width="8" height="26" fill="#e4b23c"/><rect x="50" y="22" width="8" height="18" fill="#e4b23c"/>`,
    physical: `<path d="M16 34h12l8-20 8 20h12" stroke="#7ad7c4" stroke-width="4" fill="none"/>`,
    positioning: `<circle cx="36" cy="27" r="16" fill="none" stroke="#e4b23c" stroke-width="3"/><circle cx="36" cy="27" r="5" fill="#f6f3ea"/>`,
  };
  return `<svg class="attr-art" viewBox="0 0 72 54" aria-hidden="true">${map[attr] || map.serve}</svg>`;
}

function person(x, y, shirt, skin) {
  return `<g transform="translate(${x} ${y})">
    <ellipse cx="0" cy="28" rx="12" ry="4" fill="rgba(0,0,0,.25)"/>
    <rect x="-6" y="12" width="5" height="12" rx="2" fill="#1c2830"/>
    <rect x="2" y="12" width="5" height="12" rx="2" fill="#1c2830"/>
    <rect x="-11" y="-2" width="22" height="16" rx="6" fill="${shirt}"/>
    <circle cx="0" cy="-10" r="8" fill="${skin}"/>
    <path d="M-8 -12a8 8 0 0 1 16 0" fill="#2a2118"/>
  </g>`;
}

export function heroArt() {
  const crowd = Array.from({ length: 18 }, (_, i) => {
    const x = 16 + i * 16;
    const shirt = ["#e4b23c", "#d64545", "#2f6fed", "#f4efe6", "#1f8a5b"][i % 5];
    return `<circle cx="${x}" cy="26" r="3.4" fill="${i % 2 ? "#f1c7a8" : "#e0b089"}"/><ellipse cx="${x}" cy="32" rx="4.2" ry="3" fill="${shirt}"/>`;
  }).join("");
  return `<svg class="hero-art" viewBox="0 0 320 156" aria-hidden="true">
    <rect width="320" height="156" rx="18" fill="#10181c"/>
    <rect x="8" y="10" width="304" height="32" rx="8" fill="#1a2830"/>
    ${crowd}
    <rect x="8" y="42" width="304" height="14" fill="#24343c"/>
    <text x="160" y="52" text-anchor="middle" fill="#e4b23c" font-size="8" font-family="Outfit, sans-serif">NVA</text>
    <rect x="18" y="58" width="284" height="86" rx="6" fill="#c49660"/>
    <rect x="46" y="68" width="228" height="66" rx="2" fill="#1d7f96"/>
    <path d="M46 101h228" stroke="#f7f4ee" stroke-width="3"/>
    <path d="M46 86h228M46 116h228" stroke="#f7f4ee" stroke-opacity=".7" stroke-width="1.4"/>
    <rect x="44" y="98" width="232" height="5" fill="#f4f7f2"/>
    ${person(96, 112, "#e4b23c", "#f1c7a8")}
    ${person(150, 120, "#e4b23c", "#e0b089")}
    ${person(214, 112, "#e4b23c", "#f6d7c3")}
    <g>
      <circle cx="188" cy="80" r="8" fill="#f7f4ee"/>
      <path d="M182 78c4 2 8 2 12 0" stroke="#1f6f8a" fill="none"/>
      <animateTransform attributeName="transform" type="translate" values="0 0; 0 -8; 0 0" dur="1.8s" repeatCount="indefinite"/>
    </g>
  </svg>`;
}

export function actionArt(kind) {
  const map = {
    play: `<rect width="120" height="78" rx="14" fill="#14343a"/><circle cx="60" cy="36" r="16" fill="#e4b23c"/><path d="M54 28l16 8-16 8z" fill="#1a1404"/>`,
    sim: `<rect width="120" height="78" rx="14" fill="#14343a"/><rect x="34" y="22" width="16" height="34" rx="3" fill="#7ad7c4"/><rect x="70" y="22" width="16" height="34" rx="3" fill="#7ad7c4"/>`,
    hard: `<rect width="120" height="78" rx="14" fill="#3a2418"/><path d="M60 16l22 40H38z" fill="#ff6a4a"/>`,
    mid: `<rect width="120" height="78" rx="14" fill="#1a3330"/><circle cx="60" cy="38" r="16" fill="#e4b23c"/>`,
    easy: `<rect width="120" height="78" rx="14" fill="#163038"/><path d="M60 60L38 22h44z" fill="#7ad7c4"/>`,
    attackF: `<rect width="120" height="78" rx="14" fill="#1a2830"/><circle cx="78" cy="24" r="10" fill="#f7f4ee"/><path d="M28 58l30-24 14 10" stroke="#e4b23c" stroke-width="4" fill="none"/>`,
    defenseF: `<rect width="120" height="78" rx="14" fill="#1a2830"/><rect x="28" y="40" width="64" height="12" rx="6" fill="#7ad7c4"/><circle cx="60" cy="24" r="9" fill="#f7f4ee"/>`,
    balanceF: `<rect width="120" height="78" rx="14" fill="#1a2830"/><circle cx="60" cy="38" r="18" fill="none" stroke="#e4b23c" stroke-width="4"/><circle cx="60" cy="38" r="5" fill="#f7f4ee"/>`,
    family: `<rect width="120" height="78" rx="14" fill="#1a2830"/><circle cx="44" cy="30" r="8" fill="#f1c7a8"/><circle cx="70" cy="28" r="10" fill="#e0b089"/><rect x="32" y="42" width="24" height="16" rx="6" fill="#e4b23c"/><rect x="56" y="42" width="30" height="18" rx="6" fill="#2f6fed"/>`,
    team: `<rect width="120" height="78" rx="14" fill="#1a2830"/><circle cx="40" cy="34" r="8" fill="#f1c7a8"/><circle cx="60" cy="30" r="9" fill="#e0b089"/><circle cx="80" cy="34" r="8" fill="#f6d7c3"/><rect x="30" y="46" width="20" height="14" rx="5" fill="#e4b23c"/><rect x="50" y="44" width="22" height="16" rx="5" fill="#e4b23c"/><rect x="72" y="46" width="20" height="14" rx="5" fill="#e4b23c"/>`,
    staff: `<rect width="120" height="78" rx="14" fill="#1a2830"/><rect x="34" y="22" width="52" height="36" rx="6" fill="#7ad7c4"/><path d="M44 40h32" stroke="#102027" stroke-width="3"/>`,
    fans: `<rect width="120" height="78" rx="14" fill="#1a2830"/><circle cx="36" cy="36" r="7" fill="#f1c7a8"/><circle cx="60" cy="30" r="8" fill="#e0b089"/><circle cx="84" cy="36" r="7" fill="#f6d7c3"/><rect x="28" y="46" width="16" height="12" rx="4" fill="#d64545"/><rect x="52" y="42" width="16" height="14" rx="4" fill="#e4b23c"/><rect x="76" y="46" width="16" height="12" rx="4" fill="#2f6fed"/>`,
    partner: `<rect width="120" height="78" rx="14" fill="#1a2830"/><path d="M60 58s-22-12-22-26a12 12 0 0 1 22-6 12 12 0 0 1 22 6c0 14-22 26-22 26z" fill="#ff6a4a"/>`,
    sponsors: `<rect width="120" height="78" rx="14" fill="#1a2830"/><rect x="28" y="24" width="64" height="30" rx="6" fill="#e4b23c"/><circle cx="60" cy="39" r="8" fill="#1a1404"/>`,
    agent: `<rect width="120" height="78" rx="14" fill="#1a2830"/><circle cx="60" cy="28" r="10" fill="#f1c7a8"/><rect x="40" y="42" width="40" height="16" rx="6" fill="#2f6fed"/>`,
  };
  return `<svg class="tile-art" viewBox="0 0 120 78" aria-hidden="true">${map[kind] || map.play}</svg>`;
}

export function tryoutArt() {
  return `<svg class="hero-art" viewBox="0 0 320 140" aria-hidden="true">
    <rect width="320" height="140" rx="18" fill="#152228"/>
    <rect x="18" y="18" width="284" height="24" rx="6" fill="#24343c"/>
    ${Array.from({ length: 12 }, (_, i) => `<circle cx="${32 + i * 22}" cy="28" r="4" fill="#f1c7a8"/><rect x="${27 + i * 22}" y="32" width="10" height="6" rx="2" fill="${i % 2 ? "#2f6fed" : "#e4b23c"}"/>`).join("")}
    <rect x="28" y="54" width="264" height="70" rx="6" fill="#c8a36a"/>
    <rect x="46" y="64" width="228" height="50" fill="#1f6f8a"/>
    ${person(86, 92, "#e4b23c", "#f1c7a8")}
    ${person(160, 86, "#2f6fed", "#e0b089")}
    ${person(234, 92, "#d64545", "#f6d7c3")}
    <circle cx="198" cy="58" r="8" fill="#f7f4ee"/>
  </svg>`;
}
