const paths = {
  play: "M8 5v14l11-7z",
  sim: "M5 5h4v14H5zm10 0h4v14h-4z",
  back: "M15 18l-6-6 6-6",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  eyeOff: "M3 3l18 18M10.6 10.6A3 3 0 0 0 12 15a3 3 0 0 0 2.4-4.4M9.9 5.1A11 11 0 0 1 12 5c6 0 10 7 10 7a18 18 0 0 1-4.2 4.8M6.1 6.1A18 18 0 0 0 2 12s4 7 10 7c1.4 0 2.7-.3 3.9-.8",
  home: "M4 11l8-7 8 7v9h-6v-6H10v6H4z",
  table: "M4 5h16v14H4zm0 5h16M9 5v14",
  train: "M7 7h10v3H7zm-2 5h14v2H5zm3 4h8v3H8z",
  life: "M12 20.4S4.8 16 4.8 10.4A3.8 3.8 0 0 1 12 8.2a3.8 3.8 0 0 1 7.2 2.2C19.2 16 12 20.4 12 20.4z",
  shop: "M5 8h14l-1.2 11H6.2L5 8zm3.2 0V6.4A3.8 3.8 0 0 1 12 2.6a3.8 3.8 0 0 1 3.8 3.8V8",
  logout: "M10 6H6v12h4M14 12H8m6 0l-3-3m3 3l-3 3",
  plus: "M12 5v14M5 12h14",
  check: "M5 12l5 5 9-9",
  star: "M12 3l2.6 6.4L21 10l-5 4.2L17.2 21 12 17.6 6.8 21 8 14.2 3 10l6.4-.6z",
};

export function icon(name, size = 18) {
  const d = paths[name] || paths.check;
  const fill = name === "play" || name === "star" || name === "life" || name === "home" ? "currentColor" : "none";
  const stroke = fill === "none" ? "currentColor" : "none";
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
}

export function googleLogo() {
  return `<svg class="glogo" width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.3 35.1 26.8 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.6 7.1l6.3 5.3C37.3 38.3 44 33 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg>`;
}
