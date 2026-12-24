import { ATTRS, POS_WEIGHTS } from "../data/world.js";
import { clamp } from "./util.js";

export function attrCap(phase) {
  return phase === "nva" ? 99 : 79;
}

export function overallCap(phase) {
  return phase === "nva" ? 99 : 79;
}

export function computeOverall(attrs, position, phase) {
  const weights = POS_WEIGHTS[position] || POS_WEIGHTS.OH;
  let sum = 0;
  let wsum = 0;
  for (const key of ATTRS) {
    sum += attrs[key] * weights[key];
    wsum += weights[key];
  }
  return clamp(Math.round(sum / wsum), 1, overallCap(phase));
}

export function refreshPlayer(player) {
  const cap = attrCap(player.phase);
  for (const key of ATTRS) player.attrs[key] = clamp(Math.round(player.attrs[key]), 1, cap);
  player.overall = computeOverall(player.attrs, player.position, player.phase);
  return player;
}

export function draftBand(ovr) {
  if (ovr < 50) return { drafted: false };
  if (ovr <= 60) return { drafted: true, min: 24, max: 30 };
  if (ovr <= 65) return { drafted: true, min: 16, max: 23 };
  if (ovr <= 70) return { drafted: true, min: 8, max: 15 };
  return { drafted: true, min: 1, max: 7 };
}
