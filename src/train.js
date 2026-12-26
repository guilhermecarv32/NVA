import { t } from "./i18n.js";
import { clamp } from "./engine/util.js";
import { drawBall, drawTopScene } from "./ui/courtDraw.js";
import { playServe } from "./ui/nva-fx/index.js";

function pointer(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  const src = ev.touches ? ev.touches[0] : ev;
  return { x: (src.clientX - r.left) / r.width, y: (src.clientY - r.top) / r.height };
}

function waitTap(canvas, timeoutMs) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      clearInterval(watch);
      canvas.removeEventListener("pointerdown", on);
      resolve(value);
    };
    const on = (ev) => {
      ev.preventDefault();
      finish(pointer(canvas, ev));
    };
    canvas.addEventListener("pointerdown", on, { passive: false });
    const watch = setInterval(() => {
      if (!canvas.isConnected) finish(null);
    }, 200);
    if (timeoutMs) setTimeout(() => finish(null), timeoutMs);
  });
}

function setup(root, label, livesLeft = 3) {
  const lives = Array.from({ length: 3 }, (_, i) => `<i class="${i < livesLeft ? "" : "off"}"></i>`).join("");
  root.innerHTML = `<div class="stack"><div class="row" style="justify-content:space-between"><div class="muted" id="hint">${label}</div><div class="lives" aria-label="${t("lives")}">${lives}</div></div><div class="court-wrap"><canvas class="court"></canvas></div></div>`;
  const canvas = root.querySelector("canvas");
  const box = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.floor(box.width * devicePixelRatio);
  canvas.height = Math.floor(box.height * devicePixelRatio);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  return {
    canvas,
    ctx,
    w: canvas.width / devicePixelRatio,
    h: canvas.height / devicePixelRatio,
    hint: (text) => {
      const el = root.querySelector("#hint");
      if (el) el.textContent = text;
    },
  };
}

const TRAIN_KITS = {
  homeSide: true,
  mineKit: { shirt: "#e4b23c", trim: "#1a1404" },
  oppKit: { shirt: "#2f6fed", trim: "#f4f8ff" },
};

function drawBase(ctx, w, h) {
  drawTopScene(ctx, w, h, { player: { number: 7 } }, TRAIN_KITS, null);
}

function scale(level) {
  return (level - 1) / 29;
}

async function runServe(view, level) {
  const d = scale(level);
  const target = { x: 0.5 + (Math.random() - 0.5) * (0.18 + d * 0.2), y: 0.28 + d * 0.06, r: 0.07 - d * 0.035 };
  view.hint(t("aim"));
  let running = true;
  const loop = () => {
    if (!running) return;
    drawBase(view.ctx, view.w, view.h);
    view.canvas.dataset.aim = `${target.x},${target.y}`;
    view.ctx.beginPath();
    view.ctx.strokeStyle = "#f0b429";
    view.ctx.arc(view.w * target.x, view.h * target.y, view.w * target.r, 0, Math.PI * 2);
    view.ctx.stroke();
    if (d > 0.25) {
      view.ctx.fillStyle = "rgba(227,106,74,0.7)";
      view.ctx.fillRect(view.w * (0.3 + Math.sin(Date.now() / (420 - d * 180)) * 0.18), view.h * 0.46, 18 + d * 16, 8);
    }
    requestAnimationFrame(loop);
  };
  loop();
  const tap = await waitTap(view.canvas);
  running = false;
  if (!tap) return false;
  return Math.hypot(tap.x - target.x, tap.y - target.y) <= target.r + 0.02;
}

async function runReceive(view, level) {
  const d = scale(level);
  view.hint(t("defend"));
  let y = 0.16;
  const speed = 0.007 + d * 0.012;
  const zone = 0.1 - d * 0.045;
  let running = true;
  const loop = () => {
    if (!running) return;
    y += speed;
    view.canvas.dataset.aim = "0.5,0.74";
    drawBase(view.ctx, view.w, view.h);
    drawBall(view.ctx, view.w * 0.5, view.h * y, 10, 1, y * 8);
    view.ctx.strokeStyle = "#f0b429";
    view.ctx.strokeRect(view.w * 0.38, view.h * (0.74 - zone / 2), view.w * 0.24, view.h * zone);
    requestAnimationFrame(loop);
  };
  loop();
  const tap = await waitTap(view.canvas, 4200 - d * 700);
  running = false;
  return Boolean(tap) && Math.abs(y - 0.74) <= zone / 2 + 0.02;
}

async function runSet(view, level) {
  const d = scale(level);
  view.hint(t("aim"));
  let x = 0.28;
  let dir = 1;
  const speed = 0.0036 + d * 0.008;
  const r = 0.055 - d * 0.025;
  let running = true;
  const loop = () => {
    if (!running) return;
    x += dir * speed;
    if (x > 0.74 || x < 0.26) dir *= -1;
    view.canvas.dataset.aim = `${x},0.28`;
    drawBase(view.ctx, view.w, view.h);
    view.ctx.beginPath();
    view.ctx.strokeStyle = "#f0b429";
    view.ctx.arc(view.w * x, view.h * 0.28, view.w * r, 0, Math.PI * 2);
    view.ctx.stroke();
    requestAnimationFrame(loop);
  };
  loop();
  const tap = await waitTap(view.canvas);
  running = false;
  return Boolean(tap) && Math.hypot(tap.x - x, tap.y - 0.28) <= r + 0.02;
}

async function runAttack(view, level) {
  const d = scale(level);
  view.hint(t("hit"));
  let x = 0.2;
  let dir = 1;
  const speed = 0.009 + d * 0.012;
  const window = 0.08 - d * 0.04;
  let running = true;
  const loop = () => {
    if (!running) return;
    x += dir * speed;
    if (x > 0.8 || x < 0.2) dir *= -1;
    view.canvas.dataset.aim = "0.5,0.62";
    drawBase(view.ctx, view.w, view.h);
    drawBall(view.ctx, view.w * 0.5, view.h * 0.62, 22 - d * 6, 1, x * 6);
    view.ctx.beginPath();
    view.ctx.fillStyle = "#e36a4a";
    view.ctx.arc(view.w * x, view.h * 0.62, 7, 0, Math.PI * 2);
    view.ctx.fill();
    requestAnimationFrame(loop);
  };
  loop();
  await waitTap(view.canvas);
  running = false;
  return Math.abs(x - 0.5) <= window;
}

async function runBlock(view, level) {
  const d = scale(level);
  view.hint(t("defend"));
  let y = 0.18;
  const speed = 0.008 + d * 0.012;
  const window = 0.07 - d * 0.03;
  let running = true;
  const loop = () => {
    if (!running) return;
    y += speed;
    view.canvas.dataset.aim = "0.5,0.5";
    drawBase(view.ctx, view.w, view.h);
    drawBall(view.ctx, view.w * 0.5, view.h * y, 10, 1, y * 8);
    view.ctx.strokeStyle = "#f0b429";
    view.ctx.beginPath();
    view.ctx.moveTo(view.w * 0.3, view.h * 0.53);
    view.ctx.lineTo(view.w * 0.7, view.h * 0.53);
    view.ctx.stroke();
    requestAnimationFrame(loop);
  };
  loop();
  await waitTap(view.canvas, 3800 - d * 600);
  running = false;
  return Math.abs(y - 0.5) <= window;
}

async function runPhysical(view, level) {
  const d = scale(level);
  const need = 4 + Math.round(d * 6);
  view.hint(`${t("physical")} ${need}`);
  let hits = 0;
  const end = Date.now() + (2600 - d * 700);
  while (hits < need && Date.now() < end) {
    let x = 0.25 + Math.random() * 0.5;
    let y = 0.3 + Math.random() * 0.4;
    const r = 0.06 - d * 0.025;
    let running = true;
    const loop = () => {
      if (!running) return;
      view.canvas.dataset.aim = `${x},${y}`;
      drawBase(view.ctx, view.w, view.h);
      view.ctx.beginPath();
      view.ctx.fillStyle = "#f0b429";
      view.ctx.arc(view.w * x, view.h * y, view.w * r, 0, Math.PI * 2);
      view.ctx.fill();
      requestAnimationFrame(loop);
    };
    loop();
    const tap = await waitTap(view.canvas, Math.max(280, 700 - d * 280));
    running = false;
    if (tap && Math.hypot(tap.x - x, tap.y - y) <= r + 0.02) hits += 1;
  }
  return hits >= need;
}

async function runPositioning(view, level) {
  const d = scale(level);
  const steps = d > 0.45 ? 2 : 1;
  view.hint(t("positioning"));
  for (let i = 0; i < steps; i += 1) {
    const zone = {
      x: 0.28 + Math.random() * 0.44,
      y: 0.58 + Math.random() * 0.22,
      r: 0.07 - d * 0.03,
    };
    let running = true;
    const loop = () => {
      if (!running) return;
      view.canvas.dataset.aim = `${zone.x},${zone.y}`;
      drawBase(view.ctx, view.w, view.h);
      view.ctx.beginPath();
      view.ctx.strokeStyle = "#f0b429";
      view.ctx.arc(view.w * zone.x, view.h * zone.y, view.w * zone.r, 0, Math.PI * 2);
      view.ctx.stroke();
      requestAnimationFrame(loop);
    };
    loop();
    const tap = await waitTap(view.canvas, 1400 - d * 600);
    running = false;
    if (!tap || Math.hypot(tap.x - zone.x, tap.y - zone.y) > zone.r + 0.015) return false;
  }
  return true;
}

const RUNNERS = {
  serve: runServe,
  receive: runReceive,
  set: runSet,
  attack: runAttack,
  block: runBlock,
  physical: runPhysical,
  positioning: runPositioning,
};

async function serveDrill(root, level, chance) {
  const d = scale(level);
  const top = root.getBoundingClientRect().top;
  const height = Math.max(420, Math.floor(window.innerHeight - top - 12));
  root.innerHTML = `<div style="position:relative;height:${height}px;border-radius:16px;overflow:hidden"></div>`;
  const target = { x: (Math.random() - 0.5) * 5, z: 13 + d * 2.5 + Math.random(), r: 2.4 - d * 1.5 };
  return playServe(root.firstElementChild, {
    lives: 4 - chance,
    target,
    labels: {
      aim: t("serveAim"),
      hit: t("serveHit"),
      ace: t("serveAce"),
      in: t("serveIn"),
      out: t("serveOut"),
      net: t("serveNet"),
      miss: t("serveMiss"),
      target: t("serveTarget"),
      offTarget: t("serveOffTarget"),
      power: t("servePower"),
      lives: t("lives"),
    },
  });
}

export async function playTraining(root, attr, level) {
  let hits = 0;
  for (let chance = 1; chance <= 3; chance += 1) {
    if (!root.isConnected) return { hits };
    if (attr === "serve") {
      const shot = await serveDrill(root, level, chance);
      if (!shot) return { hits };
      if (shot.won) hits += 1;
      continue;
    }
    const view = setup(root, `${t(attr)} · ${t("level")} ${level}/30 · ${t("chance")} ${chance}/3`, 4 - chance);
    const ok = await RUNNERS[attr](view, level);
    if (ok) hits += 1;
    view.hint(ok ? t("good") : t("bad"));
    await new Promise((r) => setTimeout(r, 780));
  }
  return { hits: clamp(hits, 0, 3) };
}
