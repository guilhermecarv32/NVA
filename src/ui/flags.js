export function flagImg(code, size = 22) {
  const cc = String(code || "un").toLowerCase();
  return `<img class="flag" src="https://flagcdn.com/w40/${cc}.png" width="${size}" height="${Math.round(size * 0.72)}" alt="" />`;
}

export function langMeta(lang) {
  return lang === "en"
    ? { code: "en", flag: "us", name: "English" }
    : { code: "pt", flag: "br", name: "Português-BR" };
}
