import { t } from "./i18n.js";
import { currentTeamName } from "./engine/career.js";
import { matchDifficulty, momentCount, pickMomentKind, willStartOnCourt } from "./engine/match.js";
import { clamp } from "./engine/util.js";
import { teamKits } from "./ui/kits.js";
import {
  ballSpot,
  clonePeople,
  defendSide,
  drawAimArrow,
  drawFirstPerson,
  drawPowerMeter,
  drawTopScene,
  formation,
  lerpPeople,
  sendAttacker,
} from "./ui/courtDraw.js";
import { playServe } from "./ui/nva-fx/index.js";

const COURT = { left: 0.18, right: 0.82, far: 0.26, near: 0.87, net: 0.56 };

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
  if (save.player.phase === "nva") return 2800;
  if (save.player.phase === "college") return 3300;
  return 3900;
}

function kindLabel(kind) {
  return t(kind) || kind;
}

function mountStage(root, hint) {
  root.innerHTML = `<div class="moment-stage"><div class="moment-hint">${hint}</div><canvas class="court"></canvas></div>`;
  const canvas = root.querySelector("canvas");
  return { canvas, ...fitCanvas(canvas) };
}

function norm(p, w, h) {
  return { x: p.x / w, y: p.y / h };
}

function contactSpot(kind, w, h) {
  const base = ballSpot(kind, w, h);
  const spreadX = kind === "serve" ? w * 0.05 : w * 0.1;
  const spreadY = kind === "serve" ? h * 0.02 : h * 0.04;
  const x = clamp(base.x + (Math.random() - 0.5) * spreadX * 2, w * 0.26, w * 0.74);
  const yMin = kind === "serve" ? h * 0.8 : kind === "set" || kind === "attack" ? h * 0.58 : h * 0.64;
  const y = clamp(base.y + (Math.random() - 0.5) * spreadY * 2, yMin, h * 0.86);
  return { x, y };
}

function placeHero(people, contact, w, h) {
  return people.map((p) => (p.me ? { ...p, x: contact.x / w, y: Math.min(0.86, contact.y / h + 0.03) } : { ...p }));
}

function crossesNet(kind) {
  return kind === "attack" || kind === "serve" || kind === "block";
}

function computeShot(kind, contact, aim, hit, w, h) {
  const start = norm(contact, w, h);
  const mag = Math.hypot(aim.x, aim.y) || 1;
  let dx = aim.x / mag;
  let dy = aim.y / mag;
  dx += -(hit.touchX || 0) * 0.46;
  dy += (hit.touchY || 0) * 0.24;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const power = clamp(aim.power * (0.48 + (hit.quality || 0) * 0.52) * (0.72 + (hit.timing || 0) * 0.28), 0, 1);
  const reach = crossesNet(kind) ? 0.26 + power * 0.46 : kind === "set" ? 0.08 + power * 0.16 : 0.07 + power * 0.18;
  const land = { x: start.x + dx * reach, y: start.y + dy * reach };
  let fault = "";
  if (crossesNet(kind)) {
    if (power < 0.26 || land.y > COURT.net - 0.015 || dy > -0.15) fault = "net";
    else if (land.x < COURT.left || land.x > COURT.right || land.y < COURT.far) fault = "out";
  } else {
    if (land.y < COURT.net + 0.01) fault = "net";
    else if (land.x < COURT.left || land.x > COURT.right || land.y > COURT.near) fault = "out";
  }
  const target = kind === "receive" ? { x: 0.5, y: 0.66 } : kind === "set" ? land : null;
  let quality = 0.08;
  if (!fault && kind === "receive") quality = clamp(1 - Math.hypot(land.x - 0.5, land.y - 0.66) / 0.3, 0.12, 1);
  else if (!fault && kind === "set") {
    const posts = [{ x: 0.34, y: 0.62 }, { x: 0.5, y: 0.6 }, { x: 0.66, y: 0.62 }];
    const near = Math.min(...posts.map((p) => Math.hypot(land.x - p.x, land.y - p.y)));
    quality = clamp(1 - near / 0.24, 0.12, 1);
  } else if (!fault) {
    const depth = clamp((COURT.net - land.y) / 0.24, 0, 1);
    const corner = clamp(Math.abs(land.x - 0.5) / 0.28, 0, 1);
    const sweet = 1 - Math.min(1, Math.abs(power - (kind === "serve" ? 0.7 : 0.64)) / 0.55);
    quality = clamp(0.28 + depth * 0.28 + corner * 0.18 + sweet * 0.16 + (hit.quality || 0) * 0.18, 0, 1);
  }
  return { start, land, power, quality, fault, target, dx, dy };
}

function animateFlight(canvas, save, kits, peopleFrom, peopleTo, from, to, ms, paintExtra) {
  const { ctx, w, h } = fitCanvas(canvas);
  const duration = ms / speedOf(save);
  const t0 = performance.now();
  return new Promise((resolve) => {
    const loop = (now) => {
      const p = clamp((now - t0) / duration, 0, 1);
      const ease = p * p * (3 - 2 * p);
      const x = from.x + (to.x - from.x) * ease;
      const ground = from.y + (to.y - from.y) * ease;
      const lift = Math.sin(ease * Math.PI) * (0.04 + Math.hypot(to.x - from.x, to.y - from.y) * 0.08);
      const people = lerpPeople(peopleFrom, peopleTo, clamp(ease * 1.15, 0, 1));
      drawTopScene(ctx, w, h, save, kits, { x: x * w, y: (ground - lift) * h, r: 10 + lift * 18, spin: p * 12 }, paintExtra ? (c) => paintExtra(c, p) : null, people);
      if (p < 1) requestAnimationFrame(loop);
      else resolve(people);
    };
    requestAnimationFrame(loop);
  });
}

async function incomingBall(canvas, save, kits, kind, contact) {
  const { w, h } = fitCanvas(canvas);
  const people = placeHero(formation(save), contact, w, h);
  const from = kind === "serve" ? { x: contact.x / w, y: 0.9 } : { x: 0.5 + (contact.x / w - 0.5) * 0.3, y: 0.36 };
  const to = norm(contact, w, h);
  await animateFlight(canvas, save, kits, people, people, from, to, kind === "serve" ? 900 : 1600);
}

async function slingshotAim(root, save, kits, kind, contact, people) {
  const { canvas, ctx, w, h } = mountStage(root, `${kindLabel(kind)} · ${t("slingHint")}`);
  const ball = contact;
  let dragging = false;
  let pull = { x: 0, y: 0 };
  let pulse = 0;
  let live = true;
  const shown = placeHero(people, contact, w, h);

  const draw = () => {
    const send = { x: -pull.x, y: -pull.y };
    const len = Math.hypot(send.x, send.y);
    const power = clamp(len / (Math.min(w, h) * 0.32), 0, 1);
    drawTopScene(ctx, w, h, save, kits, { ...ball, r: 12, spin: pulse }, (c) => {
      c.beginPath();
      c.strokeStyle = "rgba(228,178,60,0.9)";
      c.lineWidth = 2;
      c.arc(ball.x, ball.y, 18 + Math.sin(pulse * 3) * 2, 0, Math.PI * 2);
      c.stroke();
      if (len >= 6) {
        const reach = (0.18 + power * 0.42) * Math.min(w, h);
        c.strokeStyle = "rgba(246,243,234,0.45)";
        c.setLineDash([5, 6]);
        c.beginPath();
        c.moveTo(ball.x, ball.y);
        c.lineTo(ball.x + (send.x / len) * reach, ball.y + (send.y / len) * reach);
        c.stroke();
        c.setLineDash([]);
        drawAimArrow(c, ball.x, ball.y, send.x / len, send.y / len, power);
        drawPowerMeter(c, w, h, power);
      }
    }, shown);
    canvas.dataset.aim = `${(-pull.x).toFixed(1)},${(-pull.y).toFixed(1)},${power.toFixed(2)}`;
  };

  const tick = () => {
    if (!live) return;
    pulse += 0.03;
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
      const power = clamp(Math.hypot(send.x, send.y) / (Math.min(w, h) * 0.32), 0, 1);
      resolve({ x: send.x, y: send.y, power });
    };
    canvas.addEventListener("pointerdown", down, { passive: false });
    canvas.addEventListener("pointermove", move, { passive: false });
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
  });
}

async function firstPersonHit(root, save, kits, aim, contact, wHint, hHint) {
  const { canvas, ctx, w, h } = mountStage(root, t("hit"));
  const side = contact.x / (wHint || w) - 0.5;
  const aimMag = Math.hypot(aim.x, aim.y) || 1;
  const duration = flightMs(save) / (0.9 + aim.power * 0.22);
  const startX = w * clamp(0.5 + side * 0.7 - (aim.x / aimMag) * 0.08, 0.12, 0.88);
  const endX = w * clamp(0.5 + side * 0.18, 0.32, 0.68);
  const high = contact.y / (hHint || h);
  const peak = h * (0.18 + high * 0.16 + (1 - aim.power) * 0.08);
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
      const u = Math.min(1, Math.max(0, p));
      const x = startX + (endX - startX) * u;
      const y = h * 0.74 - Math.sin(u * Math.PI) * (h * 0.74 - peak) + (contact.y / (hHint || h) - 0.7) * h * 0.08;
      const scale = 0.55 + u * 0.7;
      const radius = 30 * scale;
      let alpha = 1;
      if (p > 0.94) alpha = Math.max(0, 1 - (p - 0.94) / 0.16);
      canvas.dataset.aim = `${(x / w).toFixed(3)},${(y / h).toFixed(3)}`;
      drawFirstPerson(ctx, w, h, kits, { x, y, r: 22, alpha, scale, spin: p * 6 }, { night: true, timer: 1 - Math.min(1, p) });
      if (tapped) {
        const dx = tapped.x - x;
        const dy = tapped.y - y;
        const dist = Math.hypot(dx, dy);
        canvas.removeEventListener("pointerdown", on);
        if (dist > radius * 1.08) {
          resolve({ quality: 0, touchX: 0, touchY: 0, timing: 0, missed: true });
          return;
        }
        const window = 1 - Math.min(1, Math.abs(u - 0.78) / 0.34);
        resolve({
          quality: clamp(1 - dist / radius, 0.18, 1),
          touchX: clamp(dx / radius, -1, 1),
          touchY: clamp(dy / radius, -1, 1),
          timing: clamp(window, 0.2, 1),
          missed: false,
        });
        return;
      }
      if (p >= 1.1) {
        canvas.removeEventListener("pointerdown", on);
        resolve({ quality: 0, touchX: 0, touchY: 0, timing: 0, missed: true });
        return;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

async function showResult(root, save, kits, kind, contact, shot, won) {
  const { canvas, w, h } = mountStage(root, kindLabel(kind));
  let people = placeHero(formation(save), { x: shot.start.x * w, y: shot.start.y * h }, w, h);
  let targets = people;
  if (kind === "set" && !shot.fault) targets = sendAttacker(people, shot.land);
  else if (crossesNet(kind) && !shot.fault) targets = defendSide(people, "opp", shot.land);
  const end = shot.fault === "net" ? { x: shot.land.x, y: COURT.net } : shot.land;
  const ms = 1600 + (1 - shot.power) * 900;
  people = await animateFlight(canvas, save, kits, people, targets, shot.start, end, ms, (c, p) => {
    if (p < 0.72) return;
    c.fillStyle = "rgba(8,14,16,0.55)";
    c.fillRect(0, h * 0.4, w, 78);
    c.fillStyle = won ? "#e4b23c" : "#ff6a4a";
    c.font = "800 34px Syne, sans-serif";
    c.textAlign = "center";
    c.fillText(won ? t("pointWon") : t("pointLost"), w / 2, h * 0.4 + 40);
    c.fillStyle = "#f6f3ea";
    c.font = "600 14px Outfit, sans-serif";
    const note = shot.fault === "net" ? t("faultNet") : shot.fault === "out" ? t("faultOut") : kindLabel(kind);
    c.fillText(note, w / 2, h * 0.4 + 64);
  });
  await wait(700, save);
  return people;
}

async function serveMoment(root, save, kits, decide) {
  root.innerHTML = `<div style="position:relative;height:100dvh"></div>`;
  let won = false;
  const r = await playServe(root.firstElementChild, {
    kit: kits.mineKit,
    oppKit: kits.oppKit,
    number: save.player.number || 7,
    speed: speedOf(save),
    lives: null,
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
    judge: (shot) => {
      won = !shot.fault && decide(shot.quality);
      const title = won ? t("pointWon") : t("pointLost");
      const sub = shot.fault === "net" ? t("faultNet") : shot.fault === "out" ? t("faultOut") : shot.fault ? t("missBall") : t("serve");
      return { title, sub, win: won };
    },
  });
  const fault = !r ? "out" : r.fault === "miss" ? "out" : r.fault;
  return { kind: "serve", shot: { fault }, quality: fault ? 0 : r.quality, missed: Boolean(fault), fxWon: won };
}

export async function playMoment(root, save, kits, decide) {
  const kind = pickMomentKind(save);
  if (kind === "serve") return serveMoment(root, save, kits, decide);
  const stage = mountStage(root, kindLabel(kind));
  const contact = contactSpot(kind, stage.w, stage.h);
  await incomingBall(stage.canvas, save, kits, kind, contact);
  const people = placeHero(formation(save), contact, stage.w, stage.h);
  const aim = await slingshotAim(root, save, kits, kind, contact, people);
  const view = { w: stage.w, h: stage.h };
  if (!aim || aim.power < 0.08) {
    const shot = { start: norm(contact, view.w, view.h), land: norm(contact, view.w, view.h), power: 0, quality: 0, fault: "out" };
    return { kind, aim, contact, shot, quality: 0, assist: false, missed: true };
  }
  const hit = await firstPersonHit(root, save, kits, aim, contact, view.w, view.h);
  if (hit.missed) {
    const shot = computeShot(kind, contact, aim, { quality: 0.1, touchX: 0.8, touchY: 0.4, timing: 0.2 }, view.w, view.h);
    shot.fault = shot.fault || "out";
    shot.quality = 0.06;
    return { kind, aim, contact, shot, hit, quality: 0, assist: false, missed: true };
  }
  const shot = computeShot(kind, contact, aim, hit, view.w, view.h);
  const assist = kind === "set" && !shot.fault && shot.quality > 0.45;
  return { kind, aim, contact, shot, hit, quality: assist ? clamp(shot.quality + 0.06, 0, 1) : shot.quality, assist, missed: Boolean(shot.fault) };
}

function lineFor(save, opp, homeTurn) {
  const name = save.player.name;
  const oppName = opp.city ? `${opp.city} ${opp.name}` : opp.name;
  const pool = homeTurn
    ? [t("lineWatch").replace("{name}", name), t("lineBuild"), t("lineRally")]
    : [t("lineOppServe").replace("{opp}", oppName), t("lineOppDef"), t("lineAlive")];
  return { text: pool[Math.floor(Math.random() * pool.length)], mine: homeTurn };
}

async function playRally(canvas, save, kits, homePoint) {
  if (!canvas) return;
  const { w, h } = fitCanvas(canvas);
  let people = formation(save);
  const serveFrom = homePoint ? { x: 0.5, y: 0.84 } : { x: 0.5, y: 0.28 };
  const receive = homePoint ? { x: 0.42 + Math.random() * 0.16, y: 0.34 } : { x: 0.4 + Math.random() * 0.2, y: 0.76 };
  const setter = homePoint ? { x: 0.5, y: 0.38 } : { x: 0.5, y: 0.66 };
  const attack = homePoint
    ? { x: 0.34 + Math.random() * 0.32, y: 0.3 + Math.random() * 0.08 }
    : { x: 0.32 + Math.random() * 0.36, y: 0.74 + Math.random() * 0.06 };
  const firstDef = homePoint ? defendSide(people, "opp", receive) : people;
  people = await animateFlight(canvas, save, kits, people, firstDef, serveFrom, receive, 1100);
  const second = homePoint ? people : defendSide(formation(save), "opp", attack);
  people = await animateFlight(canvas, save, kits, people, homePoint ? people : second, receive, setter, 900);
  const finishDef = homePoint ? defendSide(people, "opp", attack) : people;
  await animateFlight(canvas, save, kits, people, finishDef, setter, attack, 1000);
  void w;
  void h;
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
  let mounted = false;
  let call = "";
  const feed = [];

  const paint = (setNo, a, b) => {
    const canFocus = save.player.position !== "L" && save.player.position !== "MB";
    if (!mounted) {
      root.innerHTML = `
      <div class="match-app">
        <div class="scorebar">
          <button class="btn ghost" id="leave">${t("back")}</button>
          <div class="score-mid">
            <strong id="scA">${a}</strong>
            <span id="scSet">${t("setN")} ${setNo} · ${setsFor}–${setsAgainst}</span>
            <strong id="scB">${b}</strong>
          </div>
          <div class="row speed">
            ${[1, 1.5, 2].map((s) => `<button class="btn ${speedOf(save) === s ? "on" : ""}" data-spd="${s}">${s}x</button>`).join("")}
          </div>
        </div>
        <div class="energy-strip"><i style="width:${save.player.energy}%"></i><span>${t("energy")} ${save.player.energy}</span></div>
        <div class="match-names"><span>${mineName}</span><span id="courtState">${onCourt ? t("court") : t("bench")}</span><span>${oppName}</span></div>
        <div class="match-court"><canvas class="court" id="live"></canvas></div>
        <p class="call" id="call">${call}</p>
        ${!onCourt ? `<button class="btn" id="simbench">${t("simBench")}</button>` : ""}
        <div class="match-dock">
          <div class="icon-row" id="effortRow">
            ${[["hard", "▲"], ["mid", "●"], ["easy", "▼"]].map(([e, glyph]) => `<button class="icon-pick ${save.player.effort === e ? "on" : ""}" data-effort="${e}" aria-label="${t(e)}"><b>${glyph}</b><span>${t(e)}</span></button>`).join("")}
          </div>
          ${canFocus ? `<div class="icon-row" id="focusRow">
            ${[["attack", "✦"], ["defense", "▣"], ["balance", "◎"]].map(([id, glyph]) => `<button class="icon-pick ${save.player.focus === id ? "on" : ""}" data-focus="${id}" aria-label="${t(id === "attack" ? "attackF" : id === "defense" ? "defenseF" : "balanceF")}"><b>${glyph}</b><span>${t(id === "attack" ? "attackF" : id === "defense" ? "defenseF" : "balanceF")}</span></button>`).join("")}</div>` : ""}
        </div>
      </div>`;
      mounted = true;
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
          root.querySelectorAll("[data-effort]").forEach((el) => el.classList.toggle("on", el.dataset.effort === save.player.effort));
        };
      });
      root.querySelectorAll("[data-focus]").forEach((btn) => {
        btn.onclick = () => {
          save.player.focus = btn.dataset.focus;
          onPersist?.();
          root.querySelectorAll("[data-focus]").forEach((el) => el.classList.toggle("on", el.dataset.focus === save.player.focus));
        };
      });
      const leave = root.querySelector("#leave");
      if (leave) leave.onclick = () => { leftMatch = true; onLeave?.(); };
    }
    const scA = root.querySelector("#scA");
    if (scA) scA.textContent = String(a);
    const scB = root.querySelector("#scB");
    if (scB) scB.textContent = String(b);
    const scSet = root.querySelector("#scSet");
    if (scSet) scSet.textContent = `${t("setN")} ${setNo} · ${setsFor}–${setsAgainst}`;
    const courtState = root.querySelector("#courtState");
    if (courtState) courtState.textContent = onCourt ? t("court") : t("bench");
    const callEl = root.querySelector("#call");
    if (callEl) callEl.textContent = call;
    const bench = root.querySelector("#simbench");
    if (bench) bench.onclick = () => { skipBench = true; onBenchSim?.(); };
    const live = root.querySelector("#live");
    if (live) {
      const view = fitCanvas(live);
      drawTopScene(view.ctx, view.w, view.h, save, kits, null, null, formation(save));
    }
  };

  const openMoment = () => {
    mounted = false;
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
        const line = lineFor(save, opp, false);
        call = line.text;
        feed.push({ ...line, n: pointNo });
        paint(set, a, b);
        if (!skipBench) await playRally(root.querySelector("#live"), save, kits, false);
        if (leftMatch) return null;
        if (!skipBench && Math.random() < 0.08 && !entered) {
          onCourt = true;
          entered = true;
          momentsLeft = momentCount(save, true);
          mounted = false;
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
        const benchPoint = clamp(0.46 + (save.player.overall - oppStr) / 180 + diff - 0.01, 0.28, 0.72);
        if (Math.random() < benchPoint) a += 1;
        else b += 1;
        continue;
      } else if (momentsLeft > 0 && Math.random() < 0.28) {
        pointNo += 1;
        call = `${t("chanceFor")} ${save.player.name}!`;
        feed.push({ text: call, mine: true, n: pointNo });
        paint(set, a, b);
        await wait(900, save);
        if (leftMatch) return null;
        const stage = openMoment();
        const decide = (quality) => Math.random() < clamp(0.18 + quality * 0.64 + diff, 0.12, 0.9);
        const moment = await playMoment(stage, save, kits, decide);
        if (leftMatch) return null;
        momentsLeft -= 1;
        ratingSum += moment.quality * 100;
        ratingN += 1;
        let won = false;
        if (moment.missed || moment.shot?.fault) {
          call = moment.shot?.fault === "net" ? t("faultNet") : moment.shot?.fault === "out" ? t("faultOut") : t("missBall");
          feed.push({ text: call, mine: false, n: pointNo });
          b += 1;
        } else {
          won = moment.fxWon ?? decide(moment.quality);
          if (won) a += 1;
          else b += 1;
          call = won ? t("lineWin").replace("{name}", save.player.name) : t("lineLose");
          feed.push({ text: call, mine: won, n: pointNo });
        }
        if (moment.fxWon === undefined) await showResult(stage, save, kits, moment.kind, moment.contact, moment.shot, won && !moment.missed);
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
      const line = lineFor(save, opp, homePoint);
      call = line.text;
      feed.push({ ...line, n: pointNo });
      paint(set, a, b);
      await playRally(root.querySelector("#live"), save, kits, homePoint);
      if (leftMatch) return null;

      if (onCourt && momentsLeft === 0 && Math.random() < 0.04 && !left && a + b > 8) {
        onCourt = false;
        left = true;
        mounted = false;
      }
    }
    if (a > b) setsFor += 1;
    else setsAgainst += 1;
  }

  const win = setsFor > setsAgainst;
  const rating = ratingN ? Math.round(ratingSum / ratingN) : Math.round(save.player.overall * 0.7);
  return { win, rating, setsFor, setsAgainst };
}
