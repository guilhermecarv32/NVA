import { t } from "./i18n.js";
import { currentTeamName } from "./engine/career.js";
import { matchDifficulty, momentCount, pickMomentKind, willStartOnCourt } from "./engine/match.js";
import { clamp } from "./engine/util.js";
import { teamKits } from "./ui/kits.js";
import { ballSpot, courtBox, drawAimArrow, drawFirstPerson, drawPowerMeter, drawTopScene } from "./ui/courtDraw.js";

function speedOf(save) {
  return save.player.matchSpeed || 1;
}

function wait(ms, save) {
  return new Promise((r) => setTimeout(r, ms / speedOf(save)));
}

function kitsFor(save, opp, home) {
  const mine = teamKits(save.player.teamId);
  const theirs = teamKits(opp.id || "opp");
  const mineKit = mine[save.player.kits?.mine || (home ? "home" : "away")];
  const oppKit = theirs[save.player.kits?.opp || (home ? "away" : "home")];
  return { mineKit, oppKit, homeSide: Boolean(home) };
}

function pointer(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  const src = ev.changedTouches ? ev.changedTouches[0] : ev;
  return { x: src.clientX - r.left, y: src.clientY - r.top };
}

function fitCanvas(canvas) {
  const box = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.floor(Math.max(1, box.width) * devicePixelRatio);
  canvas.height = Math.floor(Math.max(1, box.height) * devicePixelRatio);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  return { ctx, w: canvas.width / devicePixelRatio, h: canvas.height / devicePixelRatio };
}

function flightMs(save) {
  if (save.player.phase === "nva") return 1500;
  if (save.player.phase === "college") return 1900;
  return 2500;
}

function idealAim(kind) {
  if (kind === "receive") return { x: 0.08, y: -0.92 };
  if (kind === "set") return { x: 0.55, y: -0.7 };
  if (kind === "block" || kind === "positioning") return { x: 0, y: -0.4 };
  return { x: 0.12, y: -0.98 };
}

function scoreAim(kind, aim) {
  const ideal = idealAim(kind);
  const mag = Math.hypot(aim.x, aim.y) || 1;
  const dot = (aim.x / mag) * ideal.x + (aim.y / mag) * ideal.y;
  const dir = clamp((dot + 1) / 2, 0, 1);
  const powerTarget = kind === "attack" || kind === "serve" ? 0.72 : 0.5;
  const power = 1 - Math.min(1, Math.abs(aim.power - powerTarget) / 0.7);
  return clamp(dir * 0.7 + power * 0.3, 0, 1);
}

function mountStage(root, hint) {
  root.innerHTML = `<div class="moment-stage"><div class="moment-hint">${hint}</div><canvas class="court"></canvas></div>`;
  const canvas = root.querySelector("canvas");
  return { canvas, ...fitCanvas(canvas) };
}

function kindLabel(kind) {
  return t(kind) || kind;
}

async function slingshotAim(root, save, kits, kind) {
  const { canvas, ctx, w, h } = mountStage(root, `${kindLabel(kind)} · ${t("slingHint")}`);
  const ball = ballSpot(kind, w, h);
  let dragging = false;
  let pull = { x: 0, y: 0 };
  let pulse = 0;
  let live = true;

  const draw = () => {
    const send = { x: -pull.x, y: -pull.y };
    const len = Math.hypot(send.x, send.y);
    const power = clamp(len / (Math.min(w, h) * 0.28), 0, 1);
    drawTopScene(ctx, w, h, save, kits, { ...ball, r: 12, spin: pulse }, (c) => {
      c.beginPath();
      c.strokeStyle = "rgba(228,178,60,0.9)";
      c.lineWidth = 2;
      c.arc(ball.x, ball.y, 18 + Math.sin(pulse * 4) * 2, 0, Math.PI * 2);
      c.stroke();
      if (len >= 6) {
        drawAimArrow(c, ball.x, ball.y, send.x / len, send.y / len, power);
        drawPowerMeter(c, w, h, power);
      }
    });
    canvas.dataset.aim = `${(-pull.x).toFixed(1)},${(-pull.y).toFixed(1)},${power.toFixed(2)}`;
  };

  const tick = () => {
    if (!live) return;
    pulse += 0.04;
    draw();
    requestAnimationFrame(tick);
  };
  tick();

  return new Promise((resolve) => {
    const down = (ev) => {
      ev.preventDefault();
      dragging = true;
      canvas.setPointerCapture?.(ev.pointerId);
      const p = pointer(canvas, ev);
      pull = { x: p.x - ball.x, y: p.y - ball.y };
    };
    const move = (ev) => {
      if (!dragging) return;
      ev.preventDefault();
      const p = pointer(canvas, ev);
      pull = { x: p.x - ball.x, y: p.y - ball.y };
    };
    const up = (ev) => {
      if (!dragging) return;
      dragging = false;
      live = false;
      const p = pointer(canvas, ev);
      pull = { x: p.x - ball.x, y: p.y - ball.y };
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      const send = { x: -pull.x, y: -pull.y };
      const power = clamp(Math.hypot(send.x, send.y) / (Math.min(w, h) * 0.28), 0, 1);
      resolve({ x: send.x, y: send.y, power });
    };
    canvas.addEventListener("pointerdown", down, { passive: false });
    canvas.addEventListener("pointermove", move, { passive: false });
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
  });
}

async function firstPersonHit(root, save, kits, aim) {
  const { canvas, ctx, w, h } = mountStage(root, t("hit"));
  const duration = flightMs(save) / (0.72 + aim.power * 0.55);
  const startX = w * clamp(0.16 + aim.x / (Math.min(w, h) * 0.8), 0.1, 0.28);
  const endX = w * clamp(0.82 + aim.x / (Math.min(w, h) * 0.9), 0.7, 0.92);
  const peak = h * (0.24 + (1 - aim.power) * 0.1);
  let t0 = 0;
  let tapped = null;

  const on = (ev) => {
    ev.preventDefault();
    tapped = pointer(canvas, ev);
  };
  canvas.addEventListener("pointerdown", on, { passive: false });

  return new Promise((resolve) => {
    const loop = (now) => {
      if (!t0) t0 = now;
      const p = (now - t0) / duration;
      const x = startX + (endX - startX) * p;
      const y = h * 0.72 - Math.sin(Math.min(1, Math.max(0, p)) * Math.PI) * (h * 0.72 - peak);
      const scale = 0.72 + Math.min(1, Math.max(0, p)) * 0.55;
      let alpha = 1;
      if (p > 0.9) alpha = Math.max(0, 1 - (p - 0.9) / 0.18);
      canvas.dataset.aim = `${(x / w).toFixed(3)},${(y / h).toFixed(3)}`;
      drawFirstPerson(ctx, w, h, kits, { x, y, r: 28, alpha, scale, spin: p * 8 }, { night: true, timer: 1 - Math.min(1, p) });
      if (tapped) {
        const dist = Math.hypot(tapped.x - x, tapped.y - y);
        const radius = 46 * scale;
        canvas.removeEventListener("pointerdown", on);
        resolve(dist < radius ? clamp(1 - dist / radius, 0.35, 1) : 0.1);
        return;
      }
      if (p >= 1.08) {
        canvas.removeEventListener("pointerdown", on);
        resolve(0);
        return;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

async function showResult(root, save, kits, kind, aim, won, missed) {
  const { canvas, ctx, w, h } = mountStage(root, kindLabel(kind));
  const start = ballSpot(kind, w, h);
  const court = courtBox(w, h);
  const mag = Math.hypot(aim?.x || 0, aim?.y || -1) || 1;
  const nx = (aim?.x || 0) / mag;
  const ny = (aim?.y || -1) / mag;
  const end = missed || !won
    ? { x: start.x + nx * 40, y: Math.min(h * 0.9, start.y + 36) }
    : { x: clamp(court.x + court.w * (0.5 + nx * 0.28), court.x + 16, court.x + court.w - 16), y: court.y + court.h * 0.18 };
  const duration = 700 / speedOf(save);
  const t0 = performance.now();

  await new Promise((resolve) => {
    const loop = (now) => {
      const p = clamp((now - t0) / duration, 0, 1);
      const x = start.x + (end.x - start.x) * p;
      const y = start.y + (end.y - start.y) * p;
      drawTopScene(ctx, w, h, save, kits, { x, y, r: 11, spin: p * 10 }, (c) => {
        c.strokeStyle = won && !missed ? "rgba(228,178,60,0.7)" : "rgba(255,106,74,0.7)";
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(start.x, start.y);
        c.lineTo(x, y);
        c.stroke();
        if (p > 0.72) {
          c.fillStyle = "rgba(8,14,16,0.55)";
          c.fillRect(0, h * 0.4, w, 78);
          c.fillStyle = won && !missed ? "#e4b23c" : "#ff6a4a";
          c.font = "800 34px Syne, sans-serif";
          c.textAlign = "center";
          c.fillText(won && !missed ? t("pointWon") : t("pointLost"), w / 2, h * 0.4 + 40);
          c.fillStyle = "#f6f3ea";
          c.font = "600 14px Outfit, sans-serif";
          c.fillText(kindLabel(kind), w / 2, h * 0.4 + 64);
        }
      });
      if (p < 1) requestAnimationFrame(loop);
      else resolve();
    };
    requestAnimationFrame(loop);
  });
  await wait(520, save);
}

export async function playMoment(root, save, kits) {
  const kind = pickMomentKind(save);
  const aim = await slingshotAim(root, save, kits, kind);
  if (!aim || aim.power < 0.08) return { kind, aim, quality: 0, assist: false, missed: true };
  const hit = await firstPersonHit(root, save, kits, aim);
  if (hit <= 0.05) return { kind, aim, quality: 0, assist: false, missed: true };
  const quality = clamp(0.2 + scoreAim(kind, aim) * 0.4 + hit * 0.4, 0, 1);
  const assist = kind === "set" && quality > 0.45;
  return { kind, aim, quality: assist ? clamp(quality + 0.08, 0, 1) : quality, assist, missed: false };
}

function lineFor(save, opp, homeTurn) {
  const name = save.player.name;
  const oppName = opp.city ? `${opp.city} ${opp.name}` : opp.name;
  const pool = homeTurn
    ? [t("lineWatch").replace("{name}", name), t("lineBuild"), t("lineRally")]
    : [t("lineOppServe").replace("{opp}", oppName), t("lineOppDef"), t("lineAlive")];
  return { text: pool[Math.floor(Math.random() * pool.length)], mine: homeTurn };
}

export async function playInteractiveMatch(root, save, opp, home, onBenchSim, onLeave, onPersist) {
  const kits = kitsFor(save, opp, home);
  const mineName = currentTeamName(save);
  const oppName = opp.city ? `${opp.city} ${opp.name}` : opp.name;
  let setsFor = 0;
  let setsAgainst = 0;
  let ratingSum = 0;
  let ratingN = 0;
  let onCourt = willStartOnCourt(save);
  let entered = onCourt;
  let left = false;
  let skipBench = false;
  let leftMatch = false;
  let pointNo = 0;
  const feed = [];

  const paint = (setNo, a, b) => {
    const canFocus = save.player.position !== "L" && save.player.position !== "MB";
    root.innerHTML = `
      <div class="match-app">
        <div class="scorebar">
          <button class="btn ghost" id="leave">${t("back")}</button>
          <div class="score-mid">
            <strong>${a}</strong>
            <span>${t("setN")} ${setNo} · ${setsFor}–${setsAgainst}</span>
            <strong>${b}</strong>
          </div>
          <div class="row speed">
            ${[1, 1.5, 2].map((s) => `<button class="btn ${speedOf(save) === s ? "on" : ""}" data-spd="${s}">${s}x</button>`).join("")}
          </div>
        </div>
        <div class="energy-strip"><i style="width:${save.player.energy}%"></i><span>${t("energy")} ${save.player.energy}</span></div>
        <div class="match-names"><span>${mineName}</span><span>${onCourt ? t("court") : t("bench")}</span><span>${oppName}</span></div>
        <div class="feed" id="feed">${feed.slice(-7).map((x) => `<p class="${x.mine ? "mine" : "opp"}"><b>${x.n}</b>${x.text}</p>`).join("")}</div>
        <div id="stage"></div>
        ${!onCourt ? `<button class="btn" id="simbench">${t("simBench")}</button>` : ""}
        <div class="match-dock">
          <div class="muted">${t("effort")}</div>
          <div class="row">${["hard", "mid", "easy"].map((e) => `<button class="pick ${save.player.effort === e ? "on" : ""}" data-effort="${e}">${t(e)}</button>`).join("")}</div>
          ${canFocus ? `<div class="muted">${t("focus")}</div>
          <div class="row">${[["attack", "attackF"], ["defense", "defenseF"], ["balance", "balanceF"]].map(([id, label]) => `<button class="pick ${save.player.focus === id ? "on" : ""}" data-focus="${id}">${t(label)}</button>`).join("")}</div>` : ""}
        </div>
      </div>`;
    root.querySelectorAll("[data-spd]").forEach((btn) => {
      btn.onclick = () => {
        save.player.matchSpeed = Number(btn.dataset.spd);
        root.querySelectorAll("[data-spd]").forEach((el) => el.classList.toggle("on", Number(el.dataset.spd) === save.player.matchSpeed));
      };
    });
    root.querySelectorAll("[data-effort]").forEach((btn) => {
      btn.onclick = () => {
        save.player.effort = btn.dataset.effort;
        onPersist?.();
        paint(setNo, a, b);
      };
    });
    root.querySelectorAll("[data-focus]").forEach((btn) => {
      btn.onclick = () => {
        save.player.focus = btn.dataset.focus;
        onPersist?.();
        paint(setNo, a, b);
      };
    });
    const bench = root.querySelector("#simbench");
    if (bench) bench.onclick = () => { skipBench = true; onBenchSim?.(); };
    const leave = root.querySelector("#leave");
    if (leave) leave.onclick = () => { leftMatch = true; onLeave?.(); };
  };

  const openMoment = () => {
    root.innerHTML = `<div class="match-app moment-mode" id="momentroot"></div>`;
    return root.querySelector("#momentroot");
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
      if (leftMatch) return null;
      paint(set, a, b);
      if (!onCourt) {
        pointNo += 1;
        feed.push({ ...lineFor(save, opp, false), n: pointNo });
        if (!skipBench) await wait(700, save);
        if (leftMatch) return null;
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
        pointNo += 1;
        feed.push({ text: `${t("chanceFor")} ${save.player.name}!`, mine: true, n: pointNo });
        paint(set, a, b);
        await wait(1000, save);
        if (leftMatch) return null;
        const stage = openMoment();
        const moment = await playMoment(stage, save, kits);
        if (leftMatch) return null;
        momentsLeft -= 1;
        ratingSum += moment.quality * 100;
        ratingN += 1;
        let won = false;
        if (moment.missed) {
          feed.push({ text: t("missBall"), mine: false, n: pointNo });
          b += 1;
        } else {
          won = Math.random() < clamp(0.38 + moment.quality * 0.4 + diff, 0.2, 0.88);
          if (won) a += 1;
          else b += 1;
          feed.push({ text: won ? t("lineWin").replace("{name}", save.player.name) : t("lineLose"), mine: won, n: pointNo });
        }
        await showResult(stage, save, kits, moment.kind, moment.aim, won, moment.missed);
        if (save.player.effort === "easy" && Math.random() < 0.12 && !left) {
          onCourt = false;
          left = true;
        }
        continue;
      }

      pointNo += 1;
      const p = clamp(0.46 + (save.player.overall - oppStr) / 180 + diff + (onCourt ? 0.03 : -0.01), 0.28, 0.72);
      const homePoint = Math.random() < p;
      if (homePoint) a += 1;
      else b += 1;
      feed.push({ ...lineFor(save, opp, homePoint), n: pointNo });
      await wait(520, save);
      if (leftMatch) return null;

      if (onCourt && momentsLeft === 0 && Math.random() < 0.04 && !left && a + b > 8) {
        onCourt = false;
        left = true;
      }
    }
    if (a > b) setsFor += 1;
    else setsAgainst += 1;
  }

  const win = setsFor > setsAgainst;
  const rating = ratingN ? Math.round(ratingSum / ratingN) : Math.round(save.player.overall * 0.7);
  return { win, rating, setsFor, setsAgainst };
}
