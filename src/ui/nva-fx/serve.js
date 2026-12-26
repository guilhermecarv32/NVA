// Saque completo: mirar (arrastar) -> close da bola (tocar) -> voo -> faixa.
import { drawBall3D, drawBallShadow } from "./ball.js";
import { drawPlayer } from "./athlete.js";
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
  lives: "Vidas",
  kind: "Saque",
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const START_Z = -0.4;
const CONTACT = 3.1;

/** Física do saque. aim = {x,y,power} em pixels; touch = ponto tocado na bola (-1..1). */
export function computeServe(aim, touch) {
  if (touch.missed) return { fault: "miss", quality: 0, land: { x: 0, z: 3 }, curve: 0, arc: 1, power: aim.power };
  const power = clamp(aim.power * (0.82 + touch.quality * 0.12 + touch.timing * 0.1), 0, 1);
  const angle = aimAngle(aim);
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

function aimAngle(aim) {
  return clamp(Math.atan2(aim.x, Math.max(1, -aim.y)), -0.9, 0.9);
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

  const closeCrowd = makeCrowd(w, h * 0.27, kit.shirt, 0, Math.max(7, w / 48), options.night ?? options.lives === null);
  const arena = createArena(w, h, { tint: kit.shirt, full: options.night ?? options.lives === null });
  const { cam } = arena;
  // partida (sem vidas) = noite com torcida; treino = dia com cadeiras vazias
  const night = options.night ?? options.lives === null;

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

  function ballPanel() {
    if (options.lives === null) return;
    pill(12, h - 70, 108, 58);
    for (let i = 0; i < 3; i += 1) drawBall3D(ctx, 34 + i * 32, h - 56, 15, 0.6, i < lives ? 1 : 0.18);
    text(labels.lives, 66, h - 25, 13, "#e6ecf5");
  }

  function scoreboard() {
    const sc = options.score;
    if (!sc) return false;
    const bw = Math.min(280, w * 0.74);
    const x = (w - bw) / 2;
    const side = (bw - 30) / 2;
    [["#d01f1f", sc.home, sc.homePoints, x], ["#1b2fd0", sc.away, sc.awayPoints, x + side + 30]].forEach(([color, name, points, px], i) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(px, 6, side, 22, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.fillRect(px + 2, 7, side - 4, 7);
      text(String(name).slice(0, 10).toUpperCase(), i ? px + side - 8 : px + 8, 18, 12, "#fff", i ? "right" : "left");
      text(String(points), i ? px + 12 : px + side - 12, 18, 14);
    });
    ctx.fillStyle = "#dfe3ea";
    ctx.fillRect(x + side + 2, 5, 26, 24);
    text(String(sc.set ?? ""), x + side + 15, 18, 13, "#151a24");
    return true;
  }

  function hint(str) {
    ctx.font = "italic 700 13px Outfit, sans-serif";
    const pw = Math.min(w - 16, ctx.measureText(str).width + 28);
    const y = h * 0.152;
    pill((w - pw) / 2, y, pw, 24);
    text(str, w / 2, y + 13);
  }

  function hud(str) {
    scoreboard();
    hint(str);
    ballPanel();
  }

  function people(t) {
    const all = [];
    const hop = (i, size) => Math.abs(Math.sin(now / 150 + i)) * size;
    opponents.forEach((p, i) => {
      let { x, z } = p;
      let pose = "ready";
      let lean = 1;
      if (receiver === p && t > 0.3) {
        const k = clamp((t - 0.3) / 0.62, 0, 1);
        x = lerp(p.x, shot.land.x, k);
        z = lerp(p.z, shot.land.z, k);
        lean = shot.land.x >= p.x ? 1 : -1;
        if (k > 0.45) pose = "dive";
      }
      const happy = verdict && !verdict.win && pose !== "dive";
      all.push({ x, z, kit: oppKit, pose: happy ? "cheer" : pose, lean, jump: happy ? hop(i, 7) : 0, bob: Math.sin(now / 260 + i) * 0.7 });
    });
    mates.forEach((p, i) => {
      const happy = verdict?.win;
      all.push({ x: p.x, z: p.z, kit, back: true, pose: happy ? "cheer" : "ready", jump: happy ? hop(i, 8) : 0, bob: Math.sin(now / 260 + i * 2) * 0.7 });
    });
    let pose = "ready";
    let jump = 0;
    if (phase === "flight") {
      pose = "serve";
      jump = 14 * (1 - clamp(t * 3, 0, 1));
    }
    if (verdict?.win) { pose = "cheer"; jump = hop(0, 10); }
    all.push({ x: -0.45, z: START_Z - 0.35, kit, back: true, pose, jump, me: true });
    return all.sort((a, b) => b.z - a.z);
  }

  function drawPerson(p) {
    const foot = cam.project(p.x, p.z);
    drawPlayer(ctx, foot.x, foot.y, cam.s * 1.35, p);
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
    const r = cam.s * 0.22 * (1 + b.y * 0.2);
    const floor = cam.project(b.x, b.z);
    drawBallShadow(ctx, floor.x, floor.y, cam.s * 0.3);
    trail.forEach((p, i) => {
      ctx.fillStyle = `rgba(255,236,170,${(i / trail.length) * 0.4})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * (i / trail.length) * 0.85, 0, Math.PI * 2);
      ctx.fill();
    });
    const p = cam.project(b.x, b.z, b.y);
    drawBall3D(ctx, p.x, p.y, r, now / 90);
  }

  // seta segmentada: aponta exatamente para onde a bola vai
  function arrow(from, angle, power) {
    const len = cam.s * (1.6 + power * 4);
    ctx.save();
    ctx.translate(from.x, from.y);
    ctx.rotate(angle - Math.PI / 2);
    ctx.fillStyle = power > 0.82 ? "#e01b12" : power > 0.5 ? "#d9400f" : "#e8870c";
    ctx.strokeStyle = "rgba(30,0,0,0.75)";
    ctx.lineWidth = 1.5;
    for (let x = 14, i = 0; x < len - 8; x += 11, i += 1) {
      const half = 3.5 + (x / len) * 3;
      ctx.fillRect(x, -half, 8, half * 2);
      ctx.strokeRect(x, -half, 8, half * 2);
    }
    ctx.beginPath();
    ctx.moveTo(len - 4, -14);
    ctx.lineTo(len + 17, 0);
    ctx.lineTo(len - 4, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // guia tracejada para enxergar a direção até o outro lado
    ctx.setLineDash([3, 9]);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(len + 22, 0);
    ctx.lineTo(len + cam.s * 4, 0);
    ctx.stroke();
    ctx.restore();
  }

  const handSpot = () => cam.project(0, START_Z);

  function drawAim() {
    courtScene();
    const from = handSpot();
    ctx.fillStyle = "rgba(80,255,110,0.3)";
    ctx.beginPath();
    ctx.arc(from.x, from.y, 15 + Math.sin(now / 170) * 3, 0, Math.PI * 2);
    ctx.fill();
    // ângulo na tela = ângulo da bola (0 = reto para cima)
    if (drag && aim.power > 0.04 && aim.y < 0) arrow(from, aimAngle(aim), aim.power);
    drawBall3D(ctx, from.x, from.y, cam.s * 0.26, 0.6);
    hud(labels.aim);
  }

  const closeDuration = () => 2600 / speed;

  function closeBall(u) {
    const r = Math.min(52, w * 0.125);
    return {
      x: w * (0.1 + u * 0.8),
      y: h * 0.77 - Math.sin(u * Math.PI) * h * (0.4 + aim.power * 0.1),
      r,
    };
  }

  function cloud(x, y, size, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * 0.2, 0, 0, Math.PI * 2);
    ctx.ellipse(x + size * 0.3, y - size * 0.12, size * 0.45, size * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClose(u) {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.45);
    sky.addColorStop(0, night ? "#10131c" : "#1583f2");
    sky.addColorStop(1, night ? "#252b3a" : "#b9ddff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    [[0.2, 0.24, 46], [0.7, 0.2, 60], [0.45, 0.33, 38], [0.9, 0.36, 50], [0.08, 0.38, 34]].forEach(([x, y, size], i) => {
      cloud((w * x + now * 0.004 * (i + 1)) % (w + 120) - 40, h * y, size, night ? "rgba(90,102,128,0.28)" : "rgba(255,255,255,0.6)");
    });
    if (night) {
      const moon = ctx.createRadialGradient(w * 0.86, h * 0.22, 4, w * 0.86, h * 0.22, 56);
      moon.addColorStop(0, "#fff");
      moon.addColorStop(0.28, "#f2f6ff");
      moon.addColorStop(0.34, "rgba(200,215,255,0.35)");
      moon.addColorStop(1, "rgba(200,215,255,0)");
      ctx.fillStyle = moon;
      ctx.fillRect(w * 0.86 - 60, h * 0.22 - 60, 120, 120);
    }
    // cobertura e refletores
    const roof = h * 0.45;
    ctx.fillStyle = "#c9ced8";
    ctx.fillRect(0, roof, w, h * 0.035);
    ctx.fillStyle = "#6c7280";
    for (let x = 6; x < w; x += 24) ctx.fillRect(x, roof + 2, 2, h * 0.035 - 4);
    text("★  NATIONAL VOLLEYBALL ASTRO  ★", w / 2, roof + h * 0.018, 14, "#3b404c");
    for (const x of [0.06, 0.12, 0.18, 0.82, 0.88, 0.94]) {
      const glow = ctx.createRadialGradient(w * x, roof - 6, 1, w * x, roof - 6, night ? 20 : 7);
      glow.addColorStop(0, night ? "#fff" : "#39414f");
      glow.addColorStop(1, night ? "rgba(255,255,255,0)" : "#39414f");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(w * x, roof - 6, night ? 20 : 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.drawImage(closeCrowd, 0, roof + h * 0.035, w, h * 0.27);
    drawAdBoard(ctx, 0, h * 0.755, w, h * 0.04, now);
    const floor = ctx.createLinearGradient(0, h * 0.795, 0, h);
    floor.addColorStop(0, "#d9883c");
    floor.addColorStop(1, "#5a3110");
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * 0.795, w, h * 0.205);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(0, h * 0.825, w, 3);
    const b = closeBall(u);
    drawBallShadow(ctx, b.x, h * 0.83, b.r * 0.9, 0.45);
    drawBall3D(ctx, b.x, b.y, b.r, u * 7);
    stopwatch(1 - u);
    hud(labels.hit);
  }

  function stopwatch(left) {
    const y = h - 46;
    const x = options.lives === null ? 16 : 132;
    pill(x + 10, y - 11, 132, 22);
    ctx.fillStyle = left < 0.3 ? "#ff5a3c" : "#22bdf5";
    ctx.fillRect(x + 24, y - 6, 112 * Math.max(0, left), 12);
    ctx.fillStyle = "#eef1f6";
    ctx.beginPath();
    ctx.arc(x + 12, y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#222a38";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 12, y);
    const a = (1 - left) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(x + 12 + Math.cos(a) * 9, y + Math.sin(a) * 9);
    ctx.stroke();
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
        touch = { x: clamp(dx, -1, 1), y: clamp(dy, -1, 1), quality: clamp(1 - dist, 0.18, 1), timing: clamp(1 - Math.abs(u - 0.5) / 0.46, 0.2, 1), at: p, u };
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
        scoreboard();
        drawBanner(ctx, w, h, age, verdict);
        if (age > 350 && shot.fault !== "miss") {
          const meters = Math.hypot(shot.land.x, shot.land.z - START_Z).toFixed(1);
          const y = h - (options.lives === null ? 52 : 112);
          pill(12, y, 150, 28);
          drawBall3D(ctx, 28, y + 14, 12, 0.6);
          text(labels.kind, 92, y + 15);
          pill(170, y, 72, 28);
          text(`${meters} m`, 206, y + 15);
        }
        ballPanel();
        if (age > 1900 / speed) return resolve({ ...shot, outcome: outcomeOf(), won: verdict.win });
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
