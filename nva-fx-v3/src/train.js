import { t } from "./i18n.js";
import { clamp } from "./engine/util.js";
import { playMomentFx } from "./ui/nva-fx/index.js";

export async function playTraining(root, attr, level) {
  let hits = 0;
  for (let chance = 1; chance <= 3; chance += 1) {
    if (!root.isConnected) return { hits };
    const top = root.getBoundingClientRect().top;
    const height = Math.max(420, Math.floor(window.innerHeight - top - 12));
    root.innerHTML = `<div style="position:relative;height:${height}px;border-radius:16px;overflow:hidden"></div>`;
    root.scrollIntoView({ block: "nearest" });
    const result = await playMomentFx(root.firstElementChild, attr, { lives: 4 - chance, level: (level - 1) / 29 });
    if (!result) return { hits };
    if (result.won) hits += 1;
  }
  return { hits: clamp(hits, 0, 3) };
}
