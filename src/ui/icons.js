// Ícones cheios e grossos. Mesmas funções de antes: icon(nome, tamanho) e googleLogo().
const paths = {
  play: "M7 4l14 8-14 8z",
  sim: "M4 5l8 7-8 7zM12 5l8 7-8 7z",
  back: "M15.5 3.5L7 12l8.5 8.5 2.8-2.8L12.600 12l5.700-5.700z",
  eye: "M12 5c6 0 10 7 10 7s-4 7-10 7S2 12 2 12s4-7 10-7zm0 3.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z",
  eyeOff: "M4.500 3L21 19.500 19.500 21l-3-3c-1.400.600-2.900 1-4.500 1-6 0-10-7-10-7s1.600-2.800 4.400-4.800L3 4.500zM12 5c6 0 10 7 10 7s-.900 1.600-2.600 3.200L9 5.500C10 5.200 11 5 12 5z",
  home: "M12 2.500L1.500 11.500h3V21h5.500v-6h4v6h5.500v-9.500h3z",
  table: "M3 4h18v4.500H3zM3 10h8v4.500H3zM13 10h8v4.500h-8zM3 16h8v4.500H3zM13 16h8v4.500h-8z",
  train: "M10.500 3h3l4 13h-11zM4 18h16v3.500H4z",
  life: "M12 21C4 16 2 12 2.500 8.500 3 4 9 2.500 12 7c3-4.500 9-3 9.500 1.500C22 12 20 16 12 21z",
  shop: "M8 8V6.500a4 4 0 0 1 8 0V8h4l-1.200 13H5.200L4 8zm2 0h4V6.500a2 2 0 0 0-4 0z",
  logout: "M4 3h9v4h-3V6H7v12h3v-1h3v4H4zM15 6.500l6 5.500-6 5.500V14H9.500v-4H15z",
  plus: "M9.500 3h5v6.500H21v5h-6.500V21h-5v-6.500H3v-5h6.500z",
  check: "M3 12.500l3.500-3.500 3.500 3.500L17.500 5 21 8.500 10 19.500z",
  star: "M12 2l3 6.800 7 .700-5.300 4.800 1.600 7.200L12 17.800l-6.300 3.700 1.600-7.200L2 9.500l7-.700z",
};

export function icon(name, size = 18) {
  const d = paths[name] || paths.check;
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${d}"/></svg>`;
}

export function googleLogo() {
  return `<svg class="glogo" width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.3 35.1 26.8 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.6 7.1l6.3 5.3C37.3 38.3 44 33 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg>`;
}
