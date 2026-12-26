const PALETTE = [
  ["#f0b429", "#1a1404"],
  ["#e8eef2", "#102027"],
  ["#d64545", "#fff4f2"],
  ["#2f6fed", "#f4f8ff"],
  ["#1f8a5b", "#f3fff8"],
  ["#7a4dff", "#f7f3ff"],
  ["#ef7a2f", "#1a1008"],
  ["#1b1f24", "#f0b429"],
];

export function teamKits(teamId = "hs0") {
  let n = 0;
  for (const ch of String(teamId)) n += ch.charCodeAt(0);
  const home = PALETTE[n % PALETTE.length];
  const away = PALETTE[(n + 3) % PALETTE.length];
  return {
    home: { shirt: home[0], trim: home[1] },
    away: { shirt: away[0], trim: away[1] },
  };
}
