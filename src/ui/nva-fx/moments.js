// Lances (partida e treino) na mesma visão de cima do saque.
import { t } from "../../i18n.js";
import { COURT } from "./arena.js";
import { labels as fxLabels } from "./labels.js";
import { playServe } from "./serve.js";
import { clamp, dist, lerp, runStage } from "./stage.js";

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const inCourt = (p) => Math.abs(p.x) <= COURT.half + 0.05 && p.z >= -0.05 && p.z <= COURT.length + 0.05;

/** Move jogadores até um ponto; usado nos update(k) dos voos. */
function runTo(player, to, pose) {
  const from = { x: player.x, z: player.z };
  return (k) => {
    player.x = lerp(from.x, to.x, clamp(k, 0, 1));
    player.z = lerp(from.z, to.z, clamp(k, 0, 1));
    if (pose && k > 0.6) { player.pose = pose; player.lean = to.x >= from.x ? 1 : -1; }
  };
}
const nearest = (list, p) => list.reduce((best, q) => (dist(q, p) < dist(best, p) ? q : best));

async function attack(s, level) {
  const { L } = s;
  const { mine, opp } = s.teams();
  const side = pick([-1, 1]);
  const me = mine[side < 0 ? 3 : 5];
  me.me = true;
  me.z = 6.2;
  const setter = mine[4];
  const scene = { mine, opp, hint: "" };
  const spot = { x: side * 2.7, z: 7.8 };
  await s.fly(scene, { x: setter.x, z: setter.z, y: 2.2 }, { ...spot, y: 2.4 }, { ms: 1000, peak: 2, update: runTo(me, spot) });
  // bloqueadores se posicionam
  const blockers = [opp[3], opp[4]];
  const center = clamp(spot.x + rand(-1.6, 1.6) * (1 - level * 0.6), -3.4, 3.4);
  blockers[0].x = center - 0.55;
  blockers[1].x = center + 0.55;
  blockers.forEach((b) => { b.z = 9.6; });
  scene.hint = L.aimAttack;
  const a = await s.aim(scene, spot);
  const hit = await s.close("drop", L.hitAttack, 4000 - level * 700);
  const power = clamp(a.power * (0.85 + hit.quality * 0.15 + hit.timing * 0.08), 0, 1);
  const reach = 3 + power * 9.5;
  const land = { x: spot.x + a.dx * reach - (hit.x || 0) * 1.2, z: spot.z + a.dz * reach };
  let fault = hit.missed ? "miss" : "";
  if (!fault && (a.dz <= 0.1 || land.z < COURT.net + 0.4 || hit.y < -0.7)) fault = "net";
  else if (!fault && !inCourt(land)) fault = "out";
  const atNet = (COURT.net - spot.z) / Math.max(0.1, land.z - spot.z);
  const crossX = lerp(spot.x, land.x, clamp(atNet, 0, 1));
  // tocar embaixo da bola passa por cima do bloqueio
  const blocked = !fault && hit.y < 0.45 && blockers.some((b) => Math.abs(b.x - crossX) < 0.6);
  blockers.forEach((b) => { b.jump = 16; b.pose = "cheer"; });
  me.jump = 18;
  me.pose = "serve";
  scene.hint = "";
  const from = { ...spot, y: 2.8 };
  if (fault === "miss") await s.fly(scene, from, { ...spot, y: 0 }, { ms: 450, peak: 0 });
  else if (fault === "net") await s.fly(scene, from, { x: crossX, z: COURT.net - 0.3, y: 0.3 }, { ms: 550, peak: 0.4 });
  else if (blocked) {
    await s.fly(scene, from, { x: crossX, z: COURT.net + 0.2, y: 2.6 }, { ms: 260, peak: 0 });
    await s.fly(scene, { x: crossX, z: COURT.net + 0.2, y: 2.6 }, { x: crossX - a.dx, z: 6.8, y: 0 }, { ms: 500, peak: 0.6 });
  }
  let dug = false;
  if (!fault && !blocked) {
    const keeper = nearest([opp[0], opp[1], opp[2], opp[5]], land);
    dug = dist(keeper, land) < 2.2 - power * 1.1;
    await s.fly(scene, from, land, { ms: 800 - power * 350, peak: 0.2 + Math.max(0, hit.y) * 1.6, update: runTo(keeper, dug ? land : { x: lerp(keeper.x, land.x, 0.6), z: lerp(keeper.z, land.z, 0.6) }, "dive") });
  }
  me.jump = 0;
  blockers.forEach((b) => { b.jump = 0; b.pose = "ready"; });
  const outcome = fault || (blocked ? "blocked" : dug ? "inPlay" : "point");
  const quality = fault ? 0.06 : blocked ? 0.15 : clamp(0.35 + power * 0.25 + hit.quality * 0.2 + (dug ? 0 : 0.2), 0, 1);
  // "defenderam" conta como bom ataque no treino; a partida decide pelo judge
  return s.finish(scene, { title: L[outcome], sub: L.attack, win: outcome === "point", fault: blocked ? "out" : fault, outcome, quality, land });
}

async function setBall(s, level) {
  const { L } = s;
  const { mine, opp } = s.teams();
  const setter = mine[4];
  setter.me = true;
  const spot = { x: 0.8, z: 7.6 };
  const hitters = [mine[3], mine[5], mine[1]];
  hitters[0].x = -3.4; hitters[0].z = 6.6;
  hitters[1].x = 3.6; hitters[1].z = 6.6;
  hitters[2].x = -0.6; hitters[2].z = 4.6;
  const wanted = s.options.lives === null ? null : pick(hitters);
  const scene = { mine, opp, hint: "", under: () => { if (wanted) s.ring(wanted.x, wanted.z, 0.8 - level * 0.35, "#ffe14a"); } };
  await s.fly(scene, { x: rand(-2.5, 2.5), z: 3, y: 0.8 }, { ...spot, y: 2 }, { ms: 1100, peak: 2.6, update: runTo(setter, spot) });
  scene.hint = wanted ? L.aimSetTarget : L.aimSet;
  const a = await s.aim(scene, spot);
  const hit = await s.close("set", L.hitSet, 4000 - level * 700);
  const reach = a.power * 6;
  const land = { x: spot.x + a.dx * reach - (hit.x || 0) * 0.8, z: spot.z + a.dz * reach };
  const hitter = nearest(wanted ? [wanted] : hitters, land);
  const off = dist(hitter, land);
  const limit = wanted ? 1.6 - level * 0.8 : 2;
  let fault = hit.missed ? "miss" : "";
  if (!fault && land.z > COURT.net - 0.15) fault = "net";
  else if (!fault && !inCourt(land)) fault = "out";
  const good = !fault && off <= limit;
  const quality = fault ? 0.06 : clamp(1 - off / 2.6 - (hit.y < 0 ? 0.15 : 0), 0.1, 1);
  scene.hint = "";
  scene.under = null;
  await s.fly(scene, { ...spot, y: 2 }, { ...land, y: good ? 2.6 : 0 }, { ms: fault === "miss" ? 450 : 900, peak: fault ? 1 : 2.4, update: good ? runTo(hitter, land) : undefined });
  if (good) {
    hitter.jump = 18;
    hitter.pose = "serve";
    await s.fly(scene, { ...land, y: 2.8 }, { x: rand(-3.5, 3.5), z: rand(11.5, 16) }, { ms: 520, peak: 0.2 });
    hitter.jump = 0;
  }
  const outcome = fault || (good ? (quality > 0.65 ? "perfect" : "setOk") : "noOne");
  return s.finish(scene, { title: L[outcome], sub: L.set, win: good, fault: good ? "" : fault || "out", outcome, quality: good ? quality : 0.1, land });
}

/** Jogador corre até onde o dedo tocar. */
function steer(s, me, speedMs) {
  let goal = { x: me.x, z: me.z };
  let last = null;
  s.setInput({ down: (p) => { const q = s.toWorld(p); goal = { x: clamp(q.x, -5, 5), z: clamp(q.z, -0.8, 8.6) }; } });
  return {
    step(now) {
      const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      const d = dist(goal, me);
      const go = Math.min(d, speedMs * dt);
      if (d > 0.01) { me.x += ((goal.x - me.x) / d) * go; me.z += ((goal.z - me.z) / d) * go; }
    },
  };
}

async function receive(s, level) {
  const { L } = s;
  const { mine, opp } = s.teams();
  const me = mine[1];
  me.me = true;
  const hitter = opp[pick([3, 4, 5])];
  const scene = { mine, opp, hint: L.move };
  const from = { x: hitter.x, z: 10, y: 2.9 };
  await s.fly(scene, { x: 0, z: 12.5, y: 2 }, from, { ms: 800, peak: 1.6 });
  hitter.jump = 18;
  hitter.pose = "serve";
  const land = { x: rand(-3.8, 3.8), z: rand(1, 6.2) };
  const total = (1700 - level * 700) / s.speed;
  const runner = steer(s, me, 6 * s.speed);
  await s.loop((age, now) => {
    const k = clamp(age / total, 0, 1);
    runner.step(now);
    scene.ball = { x: lerp(from.x, land.x, k), z: lerp(from.z, land.z, k), y: lerp(from.y, 0.6, k) + Math.sin(k * Math.PI) * 1.2 };
    scene.under = () => { s.ring(land.x, land.z, 0.55, "rgba(255,70,50,0.9)"); s.ring(land.x, land.z, 0.55 + (1 - k) * 2, "rgba(255,255,255,0.7)"); };
    s.court(scene, now);
    if (k >= 1) return true;
  });
  hitter.jump = 0;
  scene.under = null;
  const gap = dist(me, land);
  const reached = gap <= 1.5 - level * 0.6;
  let hit = { missed: true };
  if (reached) {
    me.pose = "dive";
    me.lean = land.x >= me.x ? 1 : -1;
    hit = await s.close("incoming", L.hitReceive, 3400 - level * 600);
    me.pose = "ready";
  }
  const good = !hit.missed;
  const target = good ? { x: clamp(0.8 - hit.x * 2.5, -4, 4), z: clamp(7.4 - hit.y * 2, 4, 8.6) } : { x: land.x, z: land.z };
  const quality = good ? clamp(1 - Math.hypot(target.x - 0.8, target.z - 7.4) / 4 + hit.quality * 0.1, 0.2, 1) : 0.05;
  scene.hint = "";
  if (good) await s.fly(scene, { ...land, y: 0.8 }, { ...target, y: 2 }, { ms: 950, peak: 2.6, update: runTo(mine[4], target) });
  else await s.fly(scene, { ...land, y: 0.6 }, { x: land.x + rand(-1, 1), z: land.z - 1.5 }, { ms: 500, peak: 0.8 });
  const outcome = good ? "dig" : "dropped";
  return s.finish(scene, { title: L[outcome], sub: L.receive, win: good, fault: good ? "" : "out", outcome, quality, land: target });
}

async function block(s, level) {
  const { L } = s;
  const { mine, opp } = s.teams();
  const me = mine[4];
  me.me = true;
  me.x = 0; me.z = 8.4;
  [mine[3], mine[5]].forEach((p) => { p.z = 6.4; });
  const lane = pick([-3, 0, 3]);
  const hitter = opp[lane < 0 ? 3 : lane > 0 ? 5 : 4];
  const scene = { mine, opp, hint: L.blockMove, under: () => s.ring(me.x, me.z, 0.55, "#ffe14a") };
  const runner = steer(s, me, 7 * s.speed);
  const setFrom = { x: 0.6, z: 11.2, y: 2 };
  const setTo = { x: lane, z: 9.8, y: 2.8 };
  const flight = (1500 - level * 650) / s.speed;
  await s.loop((age, now) => {
    const k = clamp(age / flight, 0, 1);
    runner.step(now);
    me.z = 8.4;
    scene.ball = { x: lerp(setFrom.x, setTo.x, k), z: lerp(setFrom.z, setTo.z, k), y: lerp(2, 2.8, k) + Math.sin(k * Math.PI) * 2.4 };
    hitter.x = lerp(hitter.x, lane, Math.min(1, k * 0.2));
    s.court(scene, now);
    if (k >= 1) return true;
  });
  hitter.x = lane;
  hitter.jump = 18;
  hitter.pose = "serve";
  scene.hint = L.blockJump;
  const beat = 750 / s.speed;
  let jumpedAt = null;
  let clock = 0;
  s.setInput({ down: () => { jumpedAt ??= clock; } });
  await s.loop((age, now) => {
    clock = age / beat;
    scene.over = () => {
      const r = Math.max(0.5, 2.4 - clock * 2.4);
      s.ring(me.x, me.z, r, jumpedAt === null ? "#fff" : "#4cff7a");
      s.ring(me.x, me.z, 0.55, "#ffe14a");
    };
    if (jumpedAt !== null) { me.jump = Math.sin(clamp((clock - jumpedAt) * 2, 0, 1) * Math.PI / 2) * 20; me.pose = "cheer"; }
    s.court(scene, now);
    if (clock >= 0.82) return true;
  });
  scene.over = null;
  scene.under = null;
  const timing = jumpedAt === null ? 0 : clamp(1 - Math.abs(jumpedAt - 0.62) / (0.42 - level * 0.2), 0, 1);
  const good = timing > 0 && Math.abs(me.x - lane) < 1.1 - level * 0.4;
  scene.hint = "";
  let land;
  if (good) {
    land = { x: me.x + rand(-1, 1), z: rand(10.5, 12.5) };
    await s.fly(scene, { ...setTo }, { x: me.x, z: COURT.net, y: 2.7 }, { ms: 220, peak: 0 });
    await s.fly(scene, { x: me.x, z: COURT.net, y: 2.7 }, land, { ms: 420, peak: 0.3 });
  } else {
    land = { x: clamp(lane + rand(-2, 2), -4, 4), z: rand(2, 6) };
    await s.fly(scene, { ...setTo }, land, { ms: 600, peak: 0.2, update: runTo(mine[1], land, "dive") });
  }
  me.jump = 0;
  hitter.jump = 0;
  const outcome = good ? "stuff" : "passed";
  return s.finish(scene, { title: L[outcome], sub: L.block, win: good, fault: good ? "" : "out", outcome, quality: good ? clamp(0.55 + timing * 0.45, 0, 1) : 0.08, land });
}

async function physical(s, level) {
  const { L } = s;
  const { mine } = s.teams();
  const me = mine[1];
  me.me = true;
  const need = 4 + Math.round(level * 5);
  const total = (need * (1150 - level * 420)) / s.speed;
  let got = 0;
  const spawn = () => ({ x: rand(-3.8, 3.8), z: rand(1, 8) });
  let goal = spawn();
  let run = null;
  s.setInput({
    down: (p) => {
      const q = s.toWorld(p);
      if (dist(q, goal) > 1.1) return;
      got += 1;
      run = runTo(me, goal);
      run.t = 0;
      goal = spawn();
    },
  });
  const scene = { mine: [me], opp: [], hint: L.run };
  await s.loop((age, now) => {
    if (run) { run.t = Math.min(1, run.t + 0.12); run(run.t); }
    scene.ball = { ...goal, y: 0.3 + Math.abs(Math.sin(now / 150)) * 0.4 };
    scene.under = () => s.ring(goal.x, goal.z, 0.7 + Math.sin(now / 120) * 0.08, "#ffe14a");
    scene.over = () => {
      const bw = s.w * 0.56, x = (s.w - bw) / 2, y = s.h * 0.82;
      s.pill(x, y, bw, 20);
      s.ctx.fillStyle = age / total > 0.7 ? "#ff5a3c" : "#22bdf5";
      s.ctx.fillRect(x + 6, y + 5, (bw - 12) * Math.max(0, 1 - age / total), 10);
      s.text(`${got} / ${need}`, s.w / 2, y - 14, 18);
    };
    s.court(scene, now);
    if (got >= need || age >= total) return true;
  });
  scene.under = scene.over = scene.ball = null;
  const good = got >= need;
  return s.finish(scene, { title: good ? L.done : L.slow, sub: `${got} / ${need}`, win: good, fault: good ? "" : "out", outcome: good ? "done" : "slow", quality: clamp(got / need, 0, 1) });
}

async function positioning(s, level) {
  const { L } = s;
  const { mine, opp } = s.teams();
  const me = mine[1];
  me.me = true;
  const hitter = opp[pick([3, 4, 5])];
  hitter.jump = 16;
  hitter.pose = "serve";
  const land = { x: rand(-3.6, 3.6), z: rand(1.2, 6.4) };
  const from = { x: hitter.x, z: 10 };
  const scene = { mine, opp, hint: L.read };
  const show = (900 - level * 550) / s.speed;
  await s.loop((age, now) => {
    // a mira do atacante aparece por pouco tempo
    scene.over = () => {
      const a = s.cam.project(from.x, from.z), b = s.cam.project(lerp(from.x, land.x, 0.55), lerp(from.z, land.z, 0.55));
      s.ctx.strokeStyle = "#ff5a2a";
      s.ctx.lineWidth = 6;
      s.ctx.setLineDash([9, 6]);
      s.ctx.beginPath();
      s.ctx.moveTo(a.x, a.y);
      s.ctx.lineTo(b.x, b.y);
      s.ctx.stroke();
      s.ctx.setLineDash([]);
    };
    s.court(scene, now);
    if (age >= show) return true;
  });
  scene.over = null;
  scene.hint = L.guess;
  let guess = null;
  s.setInput({ down: (p) => { const q = s.toWorld(p); if (q.z < COURT.net) guess = q; } });
  await s.loop((age, now) => {
    s.court(scene, now);
    if (guess || age > 2600 / s.speed) return true;
  });
  const radius = 1.7 - level * 0.8;
  scene.hint = "";
  scene.under = () => { if (guess) s.ring(guess.x, guess.z, radius, "rgba(255,225,74,0.9)"); };
  const move = guess ? runTo(me, guess) : undefined;
  await s.fly(scene, { ...from, y: 2.9 }, land, { ms: 800, peak: 0.4, update: move });
  hitter.jump = 0;
  const off = guess ? dist(guess, land) : 9;
  const good = off <= radius;
  const outcome = good ? "read_ok" : "read_bad";
  return s.finish(scene, { title: L[outcome], sub: L.positioning, win: good, fault: good ? "" : "out", outcome, quality: clamp(1 - off / 3.5, 0.08, 1), land });
}

const MOMENTS = { attack, set: setBall, receive, block, physical, positioning };

/**
 * Roda qualquer lance dentro de `container`. kind: serve | receive | set | attack | block | physical | positioning.
 * options: as mesmas de playServe + level (0 a 1).
 * Devolve {fault, quality, won, outcome, land} ou null se a tela for fechada.
 */
export function playMomentFx(container, kind, options = {}) {
  const level = clamp(options.level ?? 0.2, 0, 1);
  if (kind === "serve") {
    const target = options.lives === null ? undefined : { x: rand(-2.5, 2.5), z: 13 + level * 2.5 + Math.random(), r: 2.4 - level * 1.5 };
    // textos do saque nos idiomas do jogo (chaves já existentes em i18n.js)
    const keys = { aim: "serveAim", hit: "serveHit", ace: "serveAce", in: "serveIn", out: "serveOut", net: "serveNet", miss: "serveMiss", target: "serveTarget", offTarget: "serveOffTarget", power: "servePower" };
    const labels = Object.fromEntries(Object.entries(keys).map(([name, key]) => [name, t(key)]));
    labels.lives = fxLabels().vidas;
    labels.kind = fxLabels().serve;
    return playServe(container, { target, labels, ...options });
  }
  return runStage(container, options, (stage) => MOMENTS[kind](stage, level));
}
