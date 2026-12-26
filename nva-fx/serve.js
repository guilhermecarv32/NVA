// Saque completo: mirar (arrastar) -> close da bola (tocar) -> voo -> faixa.
import { drawBall3D, drawBallShadow } from "./ball.js";
import { POSES, drawPlayer, mixPose } from "./athlete.js";
import { COURT, createArena, drawAdBoard, makeCrowd } from "./arena.js";
import { drawBanner } from "./fx.js";

export const LABELS = {
  aim: "Arraste para trás e solte para mirar",
  hit: "Toque na bola para sacar",
  ace: "ACE!",
  in: "DENTRO!",
  out: "FORA!",
  net: "NA REDE!",
  miss: "ERROU!",
  target: "NO ALVO!",
  offTarget: "FORA DO ALVO",
  power: "FORÇA",
  lives: "Chances",
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const START_Z = -0.4;
const CONTACT = 3.1;

/** Física do saque. aim = {x,y,power} em pixels; touch = ponto tocado na bola (-1..1). */
export function computeServe(aim, touch) {
  if (touch.missed) return { fault: "miss", quality: 0, land: { x: 0, z: 3 }, curve: 0, arc: 1, power: aim.power };
  const power = clamp(aim.power * (0.82 + touch.quality * 0.12 + touch.timing * 0.1), 0, 1);
  const angle = clamp(Math.atan2(aim.x, Math.max(1, -aim.y)), -0.8, 0.8) * 0.75;
  const dist = 7 + power * 13;
  const curve = -touch.x * 1.8;
  const land = { x: Math.sin(angle) * dist + curve, z: START_Z + Math.cos(angle) * dist };
  // folga acima da rede: tocar embaixo da bola levanta; força demais abaixa
  const clearance = 0.35 + touch.y * 0.8 - Math.max(0, power - 0.85) * 1.6;
  const atNet = (COURT.net - START_Z) / (land.z - START_Z);
  const top = COURT.netHeight + 0.1;
  const arc = atNet < 0.92 ? clamp((top + clearance - CONTACT * (1 - atNet)) / (4 * atNet * (1 - atNet)), 0, 3.4) : 0.6;
  let fault = "";
  if (aim.y >= 0 || atNet >= 0.92 || clearance < 0) fault = "net";
  else if (Math.abs(land.x) > COURT.half + 0.05 || land.z > COURT.length + 0.05) fault = "out";
  const depth = clamp((land.z - COURT.net) / 9, 0, 1);
  const corner = clamp(Math.abs(land.x) / COURT.half, 0, 1);
  const quality = fault ? 0.08 : clamp(0.2 + depth * 0.25 + corner * 0.2 + power * 0.15 + touch.quality * 0.2, 0, 1);
  return { fault, quality, land, curve, arc, power };
}

function serveHeight(s, arc) {
  return CONTACT * (1 - s) + arc * 4 * s * (1 - s);
}

/**
 * Roda um saque dentro de `container` (precisa ter altura definida).
 * options: kit, oppKit, number, labels, lives (0..3), speed,
 *          judge(result) -> {title, sub, win}
 * Retorna o resultado, ou null se o container sair da tela.
 */
export function playServe(container, options = {}) {
  const labels = { ...LABELS, ...options.labels };
  const kit = options.kit || { shirt: "#e4b23c", trim: "#1a1404" };
  const oppKit = options.oppKit || { shirt: "#2f6fed", trim: "#0c2250" };
  const speed = options.speed || 1;
  const lives = options.lives ?? 3;

  const canvas = document.createElement("canvas");
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;user-select:none";
  container.innerHTML = "";
  container.appendChild(canvas);
  const box = container.getBoundingClientRect();
  const w = Math.max(280, box.width);
  const h = Math.max(420, box.height);
  const dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  const arena = createArena(w, h, { tint: kit.shirt });
  const { cam } = arena;
  const horizonY = h * 0.5;
  const closeCrowd = makeCrowd(w, h * 0.34, kit.shirt, 0, Math.max(14, w / 24));

  const opponents = [[-2.8, 15], [0, 16], [2.8, 15], [-2.2, 11], [0, 10.4], [2.2, 11]].map(([x, z], i) => ({ x, z, num: [1, 3, 4, 6, 8, 10][i] }));
  const mates = [[-2.6, 4], [2.6, 4], [-2.4, 7.4], [0, 7.8], [2.4, 7.4]].map(([x, z], i) => ({ x, z, num: [2, 5, 9, 11, 12][i] }));

  let phase = "aim";
  let since = 0;
  let now = 0;
  let drag = null;
  let aim = { x: 0, y: 0, power: 0 };
  let touch = null;
  let shot = null;
  let verdict = null;
  let receiver = null;
  const trail = [];

  const go = (next) => { phase = next; since = now; };

  function pill(x, y, pw, ph) {
    const g = ctx.createLinearGradient(0, y, 0, y + ph);
    g.addColorStop(0, "rgba(46,58,78,0.94)");
    g.addColorStop(1, "rgba(8,12,22,0.94)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, pw, ph, 9);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function text(str, x, y, size = 13, color = "#fff", align = "center") {
    ctx.font = `italic 700 ${size}px Outfit, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(str, x, y);
  }

  function hud(hint) {
    pill(w / 2 - Math.min(150, w * 0.45), 10, Math.min(300, w * 0.9), 30);
    text(hint, w / 2, 25);
    if (options.lives === null) return;
    pill(10, h - 62, 112, 52);
    for (let i = 0; i < 3; i += 1) drawBall3D(ctx, 33 + i * 33, h - 42, 14, 0.6, i < lives ? 1 : 0.2);
    text(labels.lives, 66, h - 19, 12, "#cbd5e4");
  }

  function people(t) {
    const all = [];
    opponents.forEach((p, i) => {
      let pose = mixPose(POSES.ready, POSES.stand, (Math.sin(now / 320 + i) + 1) * 0.12);
      let { x, z } = p;
      if (receiver === p && t > 0.25) {
        const k = clamp((t - 0.25) / 0.6, 0, 1);
        x = lerp(p.x, shot.land.x, k);
        z = lerp(p.z, shot.land.z, k);
        pose = mixPose(POSES.ready, POSES.pass, k);
      }
      if (verdict && !verdict.win) pose = POSES.cheer;
      all.push({ x, z, num: p.num, kit: oppKit, pose, jump: verdict && !verdict.win ? Math.abs(Math.sin(now / 160 + i)) * 0.25 : 0 });
    });
    mates.forEach((p, i) => {
      const cheer = verdict?.win;
      all.push({ x: p.x, z: p.z, num: p.num, kit, back: true, pose: cheer ? POSES.cheer : POSES.ready, jump: cheer ? Math.abs(Math.sin(now / 150 + i)) * 0.3 : 0 });
    });
    let pose = POSES.stand;
    let jump = 0;
    if (phase === "aim") pose = mixPose(POSES.stand, POSES.ready, drag ? aim.power : 0);
    if (phase === "flight") {
      const k = clamp(t * 3, 0, 1);
      pose = mixPose(POSES.spike, POSES.follow, k);
      jump = 0.7 * (1 - k);
    }
    if (verdict?.win) { pose = POSES.cheer; jump = Math.abs(Math.sin(now / 150)) * 0.35; }
    all.push({ x: 0, z: START_Z - 0.3, num: options.number ?? 7, kit, back: true, pose, jump, me: true });
    return all.sort((a, b) => b.z - a.z);
  }

  function drawPerson(p) {
    const foot = cam.project(p.x, p.z);
    drawPlayer(ctx, foot.x, foot.y, cam.scale(p.z) * 1.15, { kit: p.kit, number: p.num, pose: p.pose, back: p.back, jump: p.jump, me: p.me });
  }

  function drawTarget({ x, z, r }) {
    const ring = (radius, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i <= 32; i += 1) {
        const a = (i / 32) * Math.PI * 2;
        const p = cam.project(x + Math.cos(a) * radius, z + Math.sin(a) * radius);
        i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
      }
      ctx.fill();
    };
    const pulse = 1 + Math.sin(now / 200) * 0.05;
    ring(r * pulse, "rgba(255,70,50,0.75)");
    ring(r * 0.66, "rgba(255,255,255,0.85)");
    ring(r * 0.33, "rgba(255,70,50,0.9)");
  }

  function courtScene(t = 0, ball = null, shake = 0) {
    arena.back(ctx, now, Boolean(verdict?.win));
    if (options.target) drawTarget(options.target);
    const all = people(t);
    all.filter((p) => p.z >= COURT.net).forEach(drawPerson);
    const behind = ball && ball.z >= COURT.net;
    if (behind) drawFlyingBall(ball);
    arena.net(ctx, now, shake, shot?.land.x || 0);
    all.filter((p) => p.z < COURT.net).forEach(drawPerson);
    if (ball && !behind) drawFlyingBall(ball);
  }

  function drawFlyingBall(b) {
    const r = Math.max(6, cam.scale(b.z) * 0.24);
    const floor = cam.project(b.x, b.z);
    drawBallShadow(ctx, floor.x, floor.y, r * 1.2);
    trail.forEach((p, i) => {
      ctx.fillStyle = `rgba(255,236,170,${(i / trail.length) * 0.4})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * (i / trail.length) * 0.85, 0, Math.PI * 2);
      ctx.fill();
    });
    const p = cam.project(b.x, b.z, b.y);
    drawBall3D(ctx, p.x, p.y, r, now / 90);
  }

  function arrow(from, dx, dy, power) {
    const len = 30 + power * h * 0.2;
    ctx.save();
    ctx.translate(from.x, from.y);
    ctx.rotate(Math.atan2(dy, dx));
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, "rgba(255,210,70,0.25)");
    g.addColorStop(1, power > 0.82 ? "#e8231c" : power > 0.5 ? "#ff6a1f" : "#ffc229");
    ctx.fillStyle = g;
    ctx.strokeStyle = "rgba(20,8,0,0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, -5);
    ctx.lineTo(len, -10);
    ctx.lineTo(len, -22);
    ctx.lineTo(len + 28, 0);
    ctx.lineTo(len, 22);
    ctx.lineTo(len, 10);
    ctx.lineTo(14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    for (let x = 24 + ((now / 30) % 18); x < len - 6; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, -6);
      ctx.lineTo(x + 8, 0);
      ctx.lineTo(x, 6);
      ctx.lineTo(x + 3, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  const handSpot = () => cam.project(0.45, START_Z, 1.25);

  function drawAim() {
    courtScene();
    const from = handSpot();
    const pulse = 18 + Math.sin(now / 170) * 4;
    ctx.fillStyle = "rgba(90,230,120,0.28)";
    ctx.beginPath();
    ctx.arc(from.x, from.y, pulse + 8, 0, Math.PI * 2);
    ctx.fill();
    if (drag && aim.power > 0.04) arrow(from, aim.x, aim.y, aim.power);
    drawBall3D(ctx, from.x, from.y, 13, 0.6);
    hud(labels.aim);
    if (drag) {
      pill(w - 58, h - 190, 46, 178);
      const g = ctx.createLinearGradient(0, h - 42, 0, h - 182);
      g.addColorStop(0, "#35d06a");
      g.addColorStop(0.6, "#ffc229");
      g.addColorStop(1, "#e8231c");
      ctx.fillStyle = g;
      ctx.fillRect(w - 46, h - 36 - 144 * aim.power, 22, 144 * aim.power);
      text(labels.power, w - 35, h - 23, 10);
    }
  }

  const closeDuration = () => 2600 / speed;

  function closeBall(u) {
    const r = Math.min(64, w * 0.15);
    return {
      x: w * (0.36 + u * 0.24),
      y: h * 0.78 - Math.sin(u * Math.PI * 0.86) * h * (0.42 + aim.power * 0.08),
      r: r * (0.8 + u * 0.3),
    };
  }

  function drawClose(u) {
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, "#05091a");
    sky.addColorStop(1, "#1d3566");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    for (const x of [0.16, 0.84]) {
      const glow = ctx.createRadialGradient(w * x, h * 0.13, 2, w * x, h * 0.13, w * 0.34);
      glow.addColorStop(0, "rgba(255,250,225,0.95)");
      glow.addColorStop(0.12, "rgba(255,240,190,0.4)");
      glow.addColorStop(1, "rgba(255,240,190,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h * 0.5);
    }
    ctx.drawImage(closeCrowd, 0, horizonY - h * 0.24, w, h * 0.34);
    drawAdBoard(ctx, 0, horizonY + h * 0.1, w, h * 0.045, now);
    const floor = ctx.createLinearGradient(0, h * 0.645, 0, h);
    floor.addColorStop(0, "#8d5a2c");
    floor.addColorStop(1, "#e0a862");
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * 0.645, w, h);
    ctx.fillStyle = "#1f6fb4";
    ctx.beginPath();
    ctx.moveTo(w * 0.2, h * 0.67);
    ctx.lineTo(w * 0.8, h * 0.67);
    ctx.lineTo(w * 1.35, h);
    ctx.lineTo(-w * 0.35, h);
    ctx.fill();
    // rede à frente, vista de quem saca
    const top = h * 0.53;
    ctx.fillStyle = "rgba(4,8,16,0.28)";
    ctx.fillRect(0, top, w, h * 0.1);
    ctx.strokeStyle = "rgba(2,5,10,0.85)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 13) { ctx.moveTo(x, top); ctx.lineTo(x, top + h * 0.1); }
    for (let y = top; y <= top + h * 0.1; y += 11) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, top - 5, w, 9);
    ctx.fillRect(0, top + h * 0.1, w, 4);
    const b = closeBall(u);
    drawBallShadow(ctx, b.x, h * 0.86, b.r * (0.5 + u * 0.4), 0.35);
    drawBall3D(ctx, b.x, b.y, b.r, u * 7);
    // cronômetro
    const tw = Math.min(230, w * 0.62);
    const tx = (w - tw) / 2;
    pill(tx - 16, h - 118, tw + 32, 26);
    const left = 1 - u;
    ctx.fillStyle = left < 0.3 ? "#ff5a3c" : "#27c4f5";
    ctx.beginPath();
    ctx.roundRect(tx + 8, h - 111, Math.max(0, (tw - 8) * left), 12, 6);
    ctx.fill();
    hud(labels.hit);
  }

  function ballAt(s) {
    const x = shot.curve * s * s + (shot.land.x - shot.curve) * s;
    const z = lerp(START_Z, shot.land.z, s);
    let y = serveHeight(s, shot.arc);
    const netS = (COURT.net - START_Z) / (shot.land.z - START_Z);
    if (shot.fault === "net") {
      const stop = Math.min(0.8, Number.isFinite(netS) && netS > 0 ? netS : 0.8);
      if (s >= stop) {
        const k = (s - stop) / (1 - stop);
        return { x: shot.curve * stop * stop + (shot.land.x - shot.curve) * stop, z: Math.min(COURT.net - 0.2, lerp(START_Z, shot.land.z, stop)) - k * 0.8, y: Math.max(0.2, Math.min(2.2, serveHeight(stop, shot.arc)) * (1 - k * k)) };
      }
      y = Math.min(y, lerp(CONTACT, 2.2, s / stop) + shot.arc * Math.sin((s / stop) * Math.PI));
    }
    return { x, z, y: Math.max(0.2, y) };
  }

  const flightDuration = () => (shot.fault === "miss" ? 500 : lerp(1500, 850, shot.power)) / speed;

  function finish() {
    const outcome = outcomeOf();
    const base = { title: labels[outcome], sub: "", win: ["ace", "in", "target"].includes(outcome) };
    verdict = { ...base, ...options.judge?.({ ...shot, outcome }) };
    go("banner");
  }

  function outcomeOf() {
    if (shot.fault) return shot.fault;
    if (!options.target) return shot.ace ? "ace" : "in";
    return shot.onTarget ? "target" : "offTarget";
  }

  return new Promise((resolve) => {
    const point = (ev) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((ev.clientX - r.left) / r.width) * w, y: ((ev.clientY - r.top) / r.height) * h };
    };
    const pull = (ev) => {
      const p = point(ev);
      const x = drag.x - p.x;
      const y = drag.y - p.y;
      aim = { x, y, power: clamp(Math.hypot(x, y) / Math.min(120, h * 0.17), 0, 1) };
    };
    canvas.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      if (phase === "aim") {
        drag = point(ev);
        canvas.setPointerCapture?.(ev.pointerId);
      } else if (phase === "close") {
        const u = clamp((now - since) / closeDuration(), 0, 1);
        const b = closeBall(u);
        const p = point(ev);
        const dx = (p.x - b.x) / b.r;
        const dy = (p.y - b.y) / b.r;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.15) return;
        touch = { x: clamp(dx, -1, 1), y: clamp(dy, -1, 1), quality: clamp(1 - dist, 0.18, 1), timing: clamp(1 - Math.abs(u - 0.58) / 0.42, 0.2, 1), at: p, u };
        go("impact");
      } else if (phase === "banner" && now - since > 700) {
        since = -1e9;
      }
    });
    canvas.addEventListener("pointermove", (ev) => { if (drag && phase === "aim") pull(ev); });
    canvas.addEventListener("pointercancel", () => { drag = null; });
    canvas.addEventListener("pointerup", (ev) => {
      if (!drag || phase !== "aim") return;
      pull(ev);
      drag = null;
      if (aim.power < 0.12 || aim.y >= 0) return;
      go("close");
    });

    function launch() {
      shot = computeServe(aim, touch);
      shot.aim = aim;
      shot.touch = touch;
      const goal = options.target;
      shot.onTarget = Boolean(goal) && !shot.fault && Math.hypot(shot.land.x - goal.x, shot.land.z - goal.z) <= goal.r;
      if (!shot.fault) {
        const near = opponents.map((p) => ({ p, d: Math.hypot(p.x - shot.land.x, p.z - shot.land.z) })).sort((a, b) => a.d - b.d)[0];
        shot.ace = near.d > 2.1 - shot.power * 0.7;
        receiver = shot.ace ? null : near.p;
      }
      go("flight");
    }

    function frame(time) {
      if (!canvas.isConnected) return resolve(null);
      now = time;
      since ||= time;
      const age = now - since;
      ctx.clearRect(0, 0, w, h);
      if (phase === "aim") drawAim();
      else if (phase === "close") {
        const u = age / closeDuration();
        drawClose(clamp(u, 0, 1));
        if (u >= 1) { touch = { missed: true }; launch(); }
      } else if (phase === "impact") {
        drawClose(touch.u);
        const k = age / 240;
        ctx.strokeStyle = `rgba(255,255,255,${1 - k})`;
        ctx.lineWidth = 6 * (1 - k) + 1;
        ctx.beginPath();
        ctx.arc(touch.at.x, touch.at.y, 8 + k * 90, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 10; i += 1) {
          const a = (i / 10) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(touch.at.x + Math.cos(a) * (14 + k * 50), touch.at.y + Math.sin(a) * (14 + k * 50));
          ctx.lineTo(touch.at.x + Math.cos(a) * (30 + k * 80), touch.at.y + Math.sin(a) * (30 + k * 80));
          ctx.stroke();
        }
        if (k >= 1) launch();
      } else if (phase === "flight") {
        const s = clamp(age / flightDuration(), 0, 1);
        const ball = shot.fault === "miss" ? { x: 0.45, z: START_Z, y: lerp(2.2, 0.2, s) } : ballAt(s);
        const netS = (COURT.net - START_Z) / (shot.land.z - START_Z);
        const shake = shot.fault === "net" && s > netS ? Math.max(0, 1 - (s - netS) * 3) : 0;
        courtScene(s, ball, shake);
        trail.push(cam.project(ball.x, ball.z, ball.y));
        if (trail.length > 12) trail.shift();
        if (s >= 1) finish();
      } else {
        courtScene(1, shot.fault === "miss" ? null : ballAt(1));
        drawBanner(ctx, w, h, age, verdict);
        if (age > 1900 / speed) return resolve({ ...shot, outcome: outcomeOf(), won: verdict.win });
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
