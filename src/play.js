import { t } from "./i18n.js";
import { focusAllows, matchDifficulty, momentCount, momentQuality, pickMomentKind, teammateSpeed, willStartOnCourt } from "./engine/match.js";
import { clamp, rand } from "./engine/util.js";

function drawCourt(ctx, w, h, gender) {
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
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(w * 0.12, h * 0.42, w * 0.76, h * 0.16);

  const bodies = gender === "f" ? "#f2d2c4" : "#e8d3b0";
  const spots = [
    [0.28, 0.72], [0.5, 0.76], [0.72, 0.72],
    [0.28, 0.28], [0.5, 0.24], [0.72, 0.28],
  ];
  spots.forEach(([x, y], i) => {
    ctx.beginPath();
    ctx.fillStyle = i < 3 ? bodies : "#c9ddd4";
    ctx.arc(w * x, h * y, 11, 0, Math.PI * 2);
    ctx.fill();
  });
}

function pointer(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  const src = ev.touches ? ev.touches[0] : ev;
  return { x: (src.clientX - r.left) / r.width, y: (src.clientY - r.top) / r.height };
}

function waitTap(canvas) {
  return new Promise((resolve) => {
    const on = (ev) => {
      ev.preventDefault();
      canvas.removeEventListener("pointerdown", on);
      resolve(pointer(canvas, ev));
    };
    canvas.addEventListener("pointerdown", on, { passive: false });
  });
}

async function aimPhase(canvas, ctx, hint) {
  hint(t("aim"));
  const tap = await waitTap(canvas);
  const targetX = clamp(tap.x, 0.16, 0.84);
  const targetY = clamp(tap.y, 0.1, 0.46);
  const dist = Math.hypot(targetX - 0.5, targetY - 0.28);
  return { quality: clamp(1 - dist * 0.7, 0.25, 1), targetX, targetY };
}

async function powerPhase(canvas, ctx, hint, w, h) {
  hint(t("power"));
  let power = 0;
  let dir = 1;
  let running = true;
  const loop = () => {
    if (!running) return;
    power += dir * 0.035;
    if (power >= 1 || power <= 0) dir *= -1;
    drawCourt(ctx, w, h, "m");
    ctx.fillStyle = "#0b1f24";
    ctx.fillRect(w * 0.18, h * 0.9, w * 0.64, 10);
    ctx.fillStyle = "#f0b429";
    ctx.fillRect(w * 0.18, h * 0.9, w * 0.64 * power, 10);
    requestAnimationFrame(loop);
  };
  loop();
  await waitTap(canvas);
  running = false;
  const quality = 1 - Math.abs(power - 0.72);
  return clamp(quality, 0.15, 1);
}

async function hitPhase(canvas, ctx, hint, w, h, slow) {
  hint(t("hit"));
  let x = 0.2;
  let dir = 1;
  const speed = slow ? 0.012 : 0.02;
  let running = true;
  const loop = () => {
    if (!running) return;
    x += dir * speed;
    if (x > 0.8 || x < 0.2) dir *= -1;
    drawCourt(ctx, w, h, "m");
    ctx.beginPath();
    ctx.fillStyle = "#f4f7f2";
    ctx.arc(w * 0.5, h * 0.62, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = "#e36a4a";
    ctx.arc(w * x, h * 0.62, 7, 0, Math.PI * 2);
    ctx.fill();
    requestAnimationFrame(loop);
  };
  loop();
  await waitTap(canvas);
  running = false;
  const quality = 1 - Math.abs(x - 0.5) * 2.2;
  return clamp(quality, 0.1, 1);
}

async function defendPhase(canvas, ctx, hint, w, h) {
  hint(t("defend"));
  let y = 0.18;
  let running = true;
  const loop = () => {
    if (!running) return;
    y += 0.018;
    drawCourt(ctx, w, h, "m");
    ctx.beginPath();
    ctx.fillStyle = "#f4f7f2";
    ctx.arc(w * 0.5, h * y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f0b429";
    ctx.strokeRect(w * 0.38, h * 0.68, w * 0.24, h * 0.1);
    requestAnimationFrame(loop);
  };
  loop();
  await waitTap(canvas);
  running = false;
  const quality = 1 - Math.abs(y - 0.72) * 2.4;
  return clamp(quality, 0.1, 1);
}

export async function playMoment(root, save, homeCrowd) {
  const kind = pickMomentKind(save);
  const wrap = document.createElement("div");
  wrap.className = "stack";
  wrap.innerHTML = `<div class="muted" id="hint"></div><div class="court-wrap"><canvas class="court"></canvas></div>`;
  root.innerHTML = "";
  root.appendChild(wrap);
  const canvas = wrap.querySelector("canvas");
  const hint = (text) => {
    wrap.querySelector("#hint").textContent = text;
  };
  const fit = () => {
    const box = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.floor(box.width * devicePixelRatio);
    canvas.height = Math.floor(box.height * devicePixelRatio);
  };
  fit();
  const ctx = canvas.getContext("2d");
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  const w = canvas.width / devicePixelRatio;
  const h = canvas.height / devicePixelRatio;
  drawCourt(ctx, w, h, save.player.gender);

  let quality = 0.5;
  let assist = false;
  if (kind === "receive" || kind === "block" || kind === "positioning") {
    quality = await defendPhase(canvas, ctx, hint, w, h);
  } else {
    const aim = await aimPhase(canvas, ctx, hint);
    const power = await powerPhase(canvas, ctx, hint, w, h);
    const slow = homeCrowd && save.player.relationships.fans >= 60 && Math.random() < 0.45;
    const hit = await hitPhase(canvas, ctx, hint, w, h, slow);
    quality = momentQuality(aim.quality, power, hit);
    if (homeCrowd && save.player.relationships.fans >= 60 && Math.random() < 0.4) quality = clamp(quality + 0.06, 0, 1);
    if (kind === "set") {
      assist = await assistPhase(canvas, ctx, hint, w, h, save, aim, quality);
      if (assist) quality = clamp(quality + 0.12, 0, 1);
    }
  }
  return { kind, quality, assist };
}

async function assistPhase(canvas, ctx, hint, w, h, save, aim, quality) {
  hint(t("assist"));
  const mates = [
    { x: 0.28, y: 0.72 },
    { x: 0.5, y: 0.76 },
    { x: 0.72, y: 0.72 },
  ];
  let nearest = mates[0];
  let best = 99;
  for (const mate of mates) {
    const dist = Math.hypot(mate.x - aim.targetX, mate.y - aim.targetY);
    if (dist < best) {
      best = dist;
      nearest = { ...mate };
    }
  }
  const speed = teammateSpeed(save.player.phase);
  const target = { x: aim.targetX, y: Math.min(0.46, aim.targetY + 0.08) };
  let running = true;
  const loop = () => {
    if (!running) return;
    nearest.x += (target.x - nearest.x) * speed * 8;
    nearest.y += (target.y - nearest.y) * speed * 8;
    drawCourt(ctx, w, h, save.player.gender);
    ctx.beginPath();
    ctx.fillStyle = "#f0b429";
    ctx.arc(w * nearest.x, h * nearest.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = "#f4f7f2";
    ctx.arc(w * target.x, h * target.y, 8, 0, Math.PI * 2);
    ctx.fill();
    requestAnimationFrame(loop);
  };
  loop();
  const travel = Math.hypot(target.x - 0.5, target.y - 0.74) / speed;
  await new Promise((r) => setTimeout(r, clamp(travel * 90, 420, 1400)));
  running = false;
  const arrived = Math.hypot(nearest.x - target.x, nearest.y - target.y) < 0.08;
  return arrived && quality >= 0.42 && Math.random() < clamp(0.35 + quality * 0.5 + speed * 8, 0.25, 0.92);
}

export async function playInteractiveMatch(root, save, opp, home, onBenchSim) {
  let setsFor = 0;
  let setsAgainst = 0;
  let ratingSum = 0;
  let ratingN = 0;
  let onCourt = willStartOnCourt(save);
  let entered = onCourt;
  let left = false;
  let skipBench = false;

  const hud = (setNo, a, b, extra) => {
    root.innerHTML = `
      <div class="stack">
        <div class="card">
          <div class="muted">${t("setN")} ${setNo} · ${onCourt ? t("court") : t("bench")}</div>
          <div class="hero-num">${a}–${b}</div>
          <div>${setsFor}–${setsAgainst}</div>
          <div class="muted">${extra || ""}</div>
        </div>
        <div id="stage"></div>
        <div class="row">
          ${!onCourt ? `<button class="btn" id="simbench">${t("simBench")}</button>` : ""}
        </div>
      </div>`;
    const btn = root.querySelector("#simbench");
    if (btn) {
      btn.onclick = () => {
        skipBench = true;
        onBenchSim?.();
      };
    }
  };

  for (let set = 1; set <= 5; set += 1) {
    if (setsFor === 3 || setsAgainst === 3) break;
    const target = set === 5 ? 15 : 25;
    let a = 0;
    let b = 0;
    onCourt = set === 1 ? onCourt : willStartOnCourt(save);
    entered = onCourt;
    left = false;
    let momentsLeft = momentCount(save, onCourt);
    const oppStr = opp.strength || 55;
    const diff = matchDifficulty(save);

    while (!((a >= target || b >= target) && Math.abs(a - b) >= 2)) {
      hud(set, a, b);
      if (!onCourt) {
        if (!skipBench) await new Promise((r) => setTimeout(r, 28));
        if (!skipBench && Math.random() < 0.08 && !entered) {
          onCourt = true;
          entered = true;
          momentsLeft = momentCount(save, true);
        }
        if (skipBench) {
          while (!((a >= target || b >= target) && Math.abs(a - b) >= 2)) {
            const p = clamp(0.46 + (save.player.overall - oppStr) / 180 + diff - 0.01, 0.28, 0.72);
            if (Math.random() < p) a += 1;
            else b += 1;
          }
          skipBench = false;
          break;
        }
      } else if (momentsLeft > 0 && Math.random() < 0.28) {
        const stage = root.querySelector("#stage");
        const moment = await playMoment(stage, save, home);
        momentsLeft -= 1;
        ratingSum += moment.quality * 100;
        ratingN += 1;
        const winPoint = Math.random() < clamp(0.38 + moment.quality * 0.4 + diff, 0.2, 0.88);
        if (winPoint) a += 1;
        else b += 1;
        if (save.player.effort === "easy" && Math.random() < 0.12 && !left) {
          onCourt = false;
          left = true;
        }
        continue;
      }

      const p = clamp(0.46 + (save.player.overall - oppStr) / 180 + diff + (onCourt ? 0.03 : -0.01), 0.28, 0.72);
      if (Math.random() < p) a += 1;
      else b += 1;

      if (onCourt && momentsLeft === 0 && Math.random() < 0.04 && !left && a + b > 8) {
        onCourt = false;
        left = true;
      }
      if ((a >= target - 1 || b >= target - 1) && Math.random() < 0.08) {
        onCourt = false;
      }
      if (onCourt) await new Promise((r) => setTimeout(r, 10));
    }
    if (a > b) setsFor += 1;
    else setsAgainst += 1;
  }

  const win = setsFor > setsAgainst;
  const rating = ratingN ? Math.round(ratingSum / ratingN) : Math.round(save.player.overall * 0.7);
  return { win, rating, setsFor, setsAgainst };
}

export function kindAllowed(save, kind) {
  const attackKinds = ["attack", "serve", "set", "block"];
  const type = attackKinds.includes(kind) && kind !== "block" ? "attack" : kind === "block" ? "defense" : "defense";
  return focusAllows(save.player.position, save.player.focus, type);
}
