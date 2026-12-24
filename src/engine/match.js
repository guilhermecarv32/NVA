import { clamp, rand, randInt } from "./util.js";

export function matchDifficulty(save) {
  let diff = save.player.phase === "hs" ? 0.08 : save.player.phase === "college" ? 0.02 : -0.04;
  if (save.national?.active) diff -= 0.04;
  if (save.league?.stage === "playoffs" || save.league?.stage === "playin") {
    diff -= 0.035;
    const round = save.league?.playoff?.round;
    if (round === "sf" || round === "semi") diff -= 0.02;
    if (round === "cf") diff -= 0.035;
    if (round === "final") diff -= 0.055;
  }
  return diff;
}

export function teammateSpeed(phase) {
  if (phase === "nva") return 0.028;
  if (phase === "college") return 0.018;
  return 0.01;
}

export function simMatchResult(save, oppStrength, home) {
  let strength = oppStrength;
  if (save.league?.stage === "playoffs" || save.league?.stage === "playin") strength += 6;
  if (save.league?.playoff?.round === "final") strength += 4;
  if (save.national?.active) strength += 5;
  const ovr = save.player.overall + (home ? 2 : 0) + (save.player.relationships.team - 50) / 20;
  const chance = clamp(ovr / (ovr + strength) + matchDifficulty(save) * 0.35, 0.14, 0.84);
  const win = Math.random() < chance;
  const rating = clamp(Math.round(save.player.overall * 0.6 + (win ? 18 : 8) + rand(-8, 8)), 30, 95);
  return { win, rating, setsFor: win ? 3 : randInt(0, 2), setsAgainst: win ? randInt(0, 2) : 3 };
}

export function momentCount(save, onCourt) {
  if (!onCourt) return 0;
  const base = 1;
  const extra =
    (save.player.overall >= 60 ? 1 : 0) +
    (save.player.seasonRating >= 60 ? 1 : 0) +
    (save.player.relationships.team >= 65 ? 1 : 0);
  return clamp(base + extra, 1, 4);
}

export function willStartOnCourt(save) {
  const staff = save.player.relationships.staff;
  const ovr = save.player.overall;
  let chance = 0.35 + ovr / 200 + staff / 300;
  if (save.player.effort === "easy") chance -= 0.18;
  if (save.player.effort === "hard") chance += 0.08;
  return Math.random() < clamp(chance, 0.2, 0.95);
}

export function focusAllows(position, focus, kind) {
  if (position === "L") return kind === "defense";
  if (position === "MB") return kind === "attack";
  if (focus === "attack") return kind === "attack";
  if (focus === "defense") return kind === "defense";
  return true;
}

export function pickMomentKind(save) {
  const pos = save.player.position;
  const focus = pos === "L" ? "defense" : pos === "MB" ? "attack" : save.player.focus;
  if (focus === "defense") return pickDef(pos);
  if (focus === "attack") return pickAtk(pos);
  return Math.random() > 0.5 ? pickAtk(pos) : pickDef(pos);
}

function pickAtk(pos) {
  if (pos === "S") return Math.random() > 0.4 ? "set" : "attack";
  if (pos === "MB") return Math.random() > 0.5 ? "block" : "attack";
  return Math.random() > 0.35 ? "attack" : "serve";
}

function pickDef(pos) {
  if (pos === "L") return Math.random() > 0.3 ? "receive" : "positioning";
  if (pos === "MB") return "block";
  return Math.random() > 0.45 ? "receive" : "block";
}

export function momentQuality(aim, power, hit) {
  return clamp(aim * 0.34 + power * 0.33 + hit * 0.33, 0, 1);
}
