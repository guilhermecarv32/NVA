import { t } from "./i18n.js";
import { clamp } from "./engine/util.js";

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
      canvas.removeEventListener("pointerdown", on);
      resolve(value);
    };
    const on = (ev) => {
      ev.preventDefault();
      finish(pointer(canvas, ev));
    };
    canvas.addEventListener("pointerdown", on, { passive: false });
    if (timeoutMs) setTimeout(() => finish(null), timeoutMs);
  });
}

function setup(root, label) {
  root.innerHTML = `<div class="stack"><div class="muted" id="hint">${label}</div><div class="court-wrap"><canvas class="court"></canvas></div></div>`;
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
      root.querySelector("#hint").textContent = text;
    },
  };
}

function drawBase(ctx, w, h) {
  ctx.fillStyle = "#0f2a28";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#1f6b57";
  ctx.fillRect(w * 0.12, h * 0.08, w * 0.76, h * 0.84);
  ctx.strokeStyle = "#e7f6ef";
  ctx.lineWidth = 3;
  ctx.strokeRect(w * 0.12, h * 0.08, w * 0.76, h * 0.84);
  ctx.beginPath();
  ctx.moveTo(w * 0.12, h * 0.5);
  ctx.lineTo(w * 0.88, h * 0.5);
  ctx.stroke();
}

function scale(level) {
  return (level - 1) / 29;
}

async function runServe(view, level) {
  const d = scale(level);
  const target = { x: 0.5 + (Math.random() - 0.5) * (0.18 + d * 0.2), y: 0.18 + d * 0.08, r: 0.07 - d * 0.035 };
  view.hint(t("aim"));
  let running = true;
  const loop = () => {
    if (!running) return;
    drawBase(view.ctx, view.w, view.h);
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
  const speed = 0.012 + d * 0.02;
  const zone = 0.1 - d * 0.045;
  let running = true;
  const loop = () => {
    if (!running) return;
    y += speed;
    drawBase(view.ctx, view.w, view.h);
    view.ctx.beginPath();
    view.ctx.fillStyle = "#f4f7f2";
    view.ctx.arc(view.w * 0.5, view.h * y, 10, 0, Math.PI * 2);
    view.ctx.fill();
    view.ctx.strokeStyle = "#f0b429";
    view.ctx.strokeRect(view.w * 0.38, view.h * (0.74 - zone / 2), view.w * 0.24, view.h * zone);
    requestAnimationFrame(loop);
  };
  loop();
  const tap = await waitTap(view.canvas, 2800 - d * 600);
  running = false;
  return Boolean(tap) && Math.abs(y - 0.74) <= zone / 2 + 0.02;
}

async function runSet(view, level) {
  const d = scale(level);
  view.hint(t("aim"));
  let x = 0.28;
  let dir = 1;
  const speed = 0.006 + d * 0.014;
  const r = 0.055 - d * 0.025;
  let running = true;
  const loop = () => {
    if (!running) return;
    x += dir * speed;
    if (x > 0.74 || x < 0.26) dir *= -1;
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
  const speed = 0.016 + d * 0.02;
  const window = 0.08 - d * 0.04;
  let running = true;
  const loop = () => {
    if (!running) return;
    x += dir * speed;
    if (x > 0.8 || x < 0.2) dir *= -1;
    drawBase(view.ctx, view.w, view.h);
    view.ctx.beginPath();
    view.ctx.fillStyle = "#f4f7f2";
    view.ctx.arc(view.w * 0.5, view.h * 0.62, 22 - d * 6, 0, Math.PI * 2);
    view.ctx.fill();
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
  const speed = 0.014 + d * 0.022;
  const window = 0.07 - d * 0.03;
  let running = true;
  const loop = () => {
    if (!running) return;
    y += speed;
    drawBase(view.ctx, view.w, view.h);
    view.ctx.beginPath();
    view.ctx.fillStyle = "#f4f7f2";
    view.ctx.arc(view.w * 0.5, view.h * y, 10, 0, Math.PI * 2);
    view.ctx.fill();
    view.ctx.strokeStyle = "#f0b429";
    view.ctx.beginPath();
    view.ctx.moveTo(view.w * 0.3, view.h * 0.5);
    view.ctx.lineTo(view.w * 0.7, view.h * 0.5);
    view.ctx.stroke();
    requestAnimationFrame(loop);
  };
  loop();
  await waitTap(view.canvas, 2400 - d * 500);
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

export async function playTraining(root, attr, level) {
  let hits = 0;
  for (let chance = 1; chance <= 3; chance += 1) {
    const view = setup(root, `${t(attr)} · ${t("level")} ${level}/30 · ${t("chance")} ${chance}/3`);
    const ok = await RUNNERS[attr](view, level);
    if (ok) hits += 1;
    view.hint(ok ? t("good") : t("bad"));
    await new Promise((r) => setTimeout(r, 420));
  }
  return { hits: clamp(hits, 0, 3) };
}
