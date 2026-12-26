// Base comum dos lances: canvas, quadra com jogadores, HUD, mira, close e resultado.
import { drawBall3D, drawBallShadow } from "./ball.js";
import { drawPlayer } from "./athlete.js";
import { COURT, createArena, drawAdBoard, makeCrowd } from "./arena.js";
import { drawBanner } from "./fx.js";
import { labels } from "./labels.js";

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

class Gone extends Error {}

/** Roda o roteiro do lance; devolve null se a tela for fechada no meio. */
export async function runStage(container, options, script) {
  const stage = createStage(container, options);
  try {
    return await script(stage);
  } catch (e) {
    if (e instanceof Gone) return null;
    throw e;
  }
}

function createStage(container, options) {
  const L = labels();
  const kit = options.kit || { shirt: "#e4b23c", trim: "#1a1404" };
  const oppKit = options.oppKit || { shirt: "#2f6fed", trim: "#0c2250" };
  const speed = options.speed || 1;
  const night = options.night ?? options.lives === null;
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
  const arena = createArena(w, h, { tint: kit.shirt, full: night });
  const { cam } = arena;
  const crowd = makeCrowd(w, h * 0.27, kit.shirt, 0, Math.max(7, w / 48), night);

  const P = (side, x, z, extra = {}) => ({ x, z, kit: side === "mine" ? kit : oppKit, back: side === "mine", pose: "ready", jump: 0, ...extra });
  const teams = () => ({
    mine: [P("mine", -2.8, 3.6), P("mine", 0, 2.4), P("mine", 2.8, 3.6), P("mine", -3, 7), P("mine", 0.8, 7.5), P("mine", 3, 7)],
    opp: [P("opp", -2.8, 14.4), P("opp", 0, 15.8), P("opp", 2.8, 14.4), P("opp", -2.6, 10.4), P("opp", 0, 10.2), P("opp", 2.6, 10.4)],
  });

  let input = {};
  const point = (ev) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * w, y: ((ev.clientY - r.top) / r.height) * h };
  };
  canvas.addEventListener("pointerdown", (ev) => { ev.preventDefault(); canvas.setPointerCapture?.(ev.pointerId); input.down?.(point(ev)); });
  canvas.addEventListener("pointermove", (ev) => input.move?.(point(ev)));
  canvas.addEventListener("pointerup", (ev) => input.up?.(point(ev)));
  canvas.addEventListener("pointercancel", () => input.cancel?.());
  const toWorld = (p) => ({ x: (p.x - w / 2) / cam.s, z: (cam.base - p.y) / cam.s });

  /** Chama draw(ms) a cada quadro até ele devolver algo diferente de undefined. */
  function loop(draw) {
    return new Promise((resolve, reject) => {
      let start = 0;
      const frame = (now) => {
        if (!canvas.isConnected) return reject(new Gone());
        start ||= now;
        ctx.clearRect(0, 0, w, h);
        const out = draw(now - start, now);
        if (out !== undefined) { input = {}; return resolve(out); }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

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

  function scoreboard() {
    const sc = options.score;
    if (!sc) return;
    const bw = Math.min(280, w * 0.74);
    const x = (w - bw) / 2;
    const side = (bw - 30) / 2;
    [["#d01f1f", sc.home, sc.homePoints, x], ["#1b2fd0", sc.away, sc.awayPoints, x + side + 30]].forEach(([color, name, points, px], i) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(px, 6, side, 22, 4);
      ctx.fill();
      text(String(name).slice(0, 10).toUpperCase(), i ? px + side - 8 : px + 8, 18, 12, "#fff", i ? "right" : "left");
      text(String(points), i ? px + 12 : px + side - 12, 18, 14);
    });
    ctx.fillStyle = "#dfe3ea";
    ctx.fillRect(x + side + 2, 5, 26, 24);
    text(String(sc.set ?? ""), x + side + 15, 18, 13, "#151a24");
  }

  function ballPanel() {
    if (options.lives === null) return;
    pill(12, h - 70, 108, 58);
    for (let i = 0; i < 3; i += 1) drawBall3D(ctx, 34 + i * 32, h - 56, 15, 0.6, i < lives ? 1 : 0.18);
    text(L.vidas, 66, h - 25, 13, "#e6ecf5");
  }

  function hud(hint) {
    scoreboard();
    if (hint) {
      ctx.font = "italic 700 13px Outfit, sans-serif";
      const pw = Math.min(w - 16, ctx.measureText(hint).width + 28);
      pill((w - pw) / 2, h * 0.152, pw, 24);
      text(hint, w / 2, h * 0.152 + 13);
    }
    ballPanel();
  }

  function ring(x, z, r, color, fill = false) {
    ctx.beginPath();
    const p = cam.project(x, z);
    ctx.arc(p.x, p.y, Math.max(1, r * cam.s), 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = color; ctx.fill(); } else { ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke(); }
  }

  function drawBallAt(b, spin) {
    const floor = cam.project(b.x, b.z);
    drawBallShadow(ctx, floor.x, floor.y, cam.s * 0.3);
    const p = cam.project(b.x, b.z, b.y);
    drawBall3D(ctx, p.x, p.y, cam.s * 0.22 * (1 + (b.y || 0) * 0.2), spin);
  }

  /** scene = {mine, opp, ball, under(), over(), hint} */
  function court(scene, now) {
    arena.back(ctx, now, scene.excited);
    scene.under?.();
    const all = [...scene.mine, ...scene.opp].sort((a, b) => b.z - a.z);
    const draw = (p, i) => {
      const foot = cam.project(p.x, p.z);
      drawPlayer(ctx, foot.x, foot.y, cam.s * 1.35, { ...p, bob: Math.sin(now / 260 + i) * 0.7 });
    };
    all.forEach((p, i) => p.z >= COURT.net && draw(p, i));
    arena.net(ctx, now);
    all.forEach((p, i) => p.z < COURT.net && draw(p, i));
    scene.over?.();
    if (scene.ball) drawBallAt(scene.ball, now / 90);
    hud(scene.hint);
  }

  /** Voo da bola. peak = altura extra no meio do caminho; update(k) move os jogadores. */
  function fly(scene, from, to, { ms = 900, peak = 2, update } = {}) {
    return loop((age, now) => {
      const k = clamp(age / (ms / speed), 0, 1);
      update?.(k);
      scene.ball = { x: lerp(from.x, to.x, k), z: lerp(from.z, to.z, k), y: lerp(from.y ?? 0, to.y ?? 0, k) + Math.sin(k * Math.PI) * peak };
      court(scene, now);
      if (k >= 1) return true;
    });
  }

  function arrow(from, angle, power) {
    const len = cam.s * (1.6 + power * 4);
    ctx.save();
    ctx.translate(from.x, from.y);
    ctx.rotate(angle - Math.PI / 2);
    ctx.fillStyle = power > 0.82 ? "#e01b12" : power > 0.5 ? "#d9400f" : "#e8870c";
    ctx.strokeStyle = "rgba(30,0,0,0.75)";
    ctx.lineWidth = 1.5;
    for (let x = 14; x < len - 8; x += 11) {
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
    ctx.setLineDash([3, 9]);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(len + 22, 0);
    ctx.lineTo(len + cam.s * 3, 0);
    ctx.stroke();
    ctx.restore();
  }

  /** Arrastar para trás e soltar. Devolve {dx, dz (direção real), power}. */
  function aim(scene, from) {
    let start = null;
    let pull = null;
    let done = null;
    const read = (p) => {
      const x = start.x - p.x, y = start.y - p.y;
      pull = { x, y, power: clamp(Math.hypot(x, y) / Math.min(120, h * 0.17), 0, 1) };
    };
    input = {
      down: (p) => { start = p; pull = null; },
      move: (p) => start && read(p),
      up: (p) => {
        if (!start) return;
        read(p);
        start = null;
        const m = Math.hypot(pull.x, pull.y);
        if (pull.power > 0.12) done = { dx: pull.x / m, dz: -pull.y / m, power: pull.power };
      },
      cancel: () => { start = null; },
    };
    return loop((age, now) => {
      court(scene, now);
      const o = cam.project(from.x, from.z);
      ctx.fillStyle = "rgba(80,255,110,0.3)";
      ctx.beginPath();
      ctx.arc(o.x, o.y, 15 + Math.sin(now / 170) * 3, 0, Math.PI * 2);
      ctx.fill();
      if (start && pull && pull.power > 0.04) arrow(o, Math.atan2(pull.x, -pull.y), pull.power);
      drawBall3D(ctx, o.x, o.y, cam.s * 0.26, 0.6);
      if (done) return done;
    });
  }

  function cloud(x, y, size, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * 0.2, 0, 0, Math.PI * 2);
    ctx.ellipse(x + size * 0.3, y - size * 0.12, size * 0.45, size * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function sideView(now) {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.45);
    sky.addColorStop(0, night ? "#10131c" : "#1583f2");
    sky.addColorStop(1, night ? "#252b3a" : "#b9ddff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    [[0.2, 0.24, 46], [0.7, 0.2, 60], [0.45, 0.33, 38], [0.9, 0.36, 50]].forEach(([x, y, size], i) => {
      cloud((w * x + now * 0.004 * (i + 1)) % (w + 120) - 40, h * y, size, night ? "rgba(90,102,128,0.28)" : "rgba(255,255,255,0.6)");
    });
    const roof = h * 0.45;
    ctx.fillStyle = "#c9ced8";
    ctx.fillRect(0, roof, w, h * 0.035);
    text("★  NATIONAL VOLLEYBALL ASTRO  ★", w / 2, roof + h * 0.018, 14, "#3b404c");
    for (const x of [0.06, 0.12, 0.18, 0.82, 0.88, 0.94]) {
      ctx.fillStyle = night ? "#fffbe8" : "#39414f";
      ctx.beginPath();
      ctx.arc(w * x, roof - 6, night ? 8 : 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.drawImage(crowd, 0, roof + h * 0.035, w, h * 0.27);
    drawAdBoard(ctx, 0, h * 0.755, w, h * 0.04, now);
    const floor = ctx.createLinearGradient(0, h * 0.795, 0, h);
    floor.addColorStop(0, "#d9883c");
    floor.addColorStop(1, "#5a3110");
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * 0.795, w, h * 0.205);
  }

  const PATHS = {
    drop: (u) => ({ x: 0.3 + u * 0.22, y: 0.2 + u * u * 0.58 }),
    set: (u) => ({ x: 0.12 + u * 0.68, y: 0.6 - Math.sin(u * Math.PI) * 0.36 + u * u * 0.14 }),
    incoming: (u) => ({ x: 0.9 - u * 0.66, y: 0.18 + u * u * 0.6 }),
  };

  /** Close da bola: devolve onde e quando o jogador tocou. */
  function close(path, hint, ms = 2200) {
    let hit = null;
    let ball = null;
    let u = 0;
    input = {
      down: (p) => {
        if (hit || !ball) return;
        const dx = (p.x - ball.x) / ball.r, dy = (p.y - ball.y) / ball.r;
        const d = Math.hypot(dx, dy);
        if (d > 1.2) return;
        hit = { x: clamp(dx, -1, 1), y: clamp(dy, -1, 1), quality: clamp(1 - d, 0.18, 1), timing: clamp(1 - Math.abs(u - 0.6) / 0.45, 0.2, 1), at: p };
      },
    };
    let hitAt = 0;
    return loop((age, now) => {
      if (!hit) u = clamp(age / (ms / speed), 0, 1);
      const at = PATHS[path](u);
      ball = { x: w * at.x, y: h * at.y, r: Math.min(52, w * 0.125) };
      sideView(now);
      if (path !== "incoming") {
        // rede de perfil ao lado, para dar referência
        const nx = w * 0.9, top = h * 0.5;
        ctx.fillStyle = "#e9eef5";
        ctx.fillRect(nx, top, 5, h * 0.33);
        ctx.fillStyle = "rgba(10,14,22,0.6)";
        ctx.fillRect(nx - 3, top, 3, h * 0.16);
        ctx.fillStyle = "#fff";
        ctx.fillRect(nx - 5, top - 4, 12, 6);
      }
      drawBallShadow(ctx, ball.x, h * 0.83, ball.r * 0.9, 0.45);
      drawBall3D(ctx, ball.x, ball.y, ball.r, u * 7);
      const tx = options.lives === null ? 16 : 132;
      pill(tx, h - 57, 140, 22);
      ctx.fillStyle = u > 0.7 ? "#ff5a3c" : "#22bdf5";
      ctx.fillRect(tx + 14, h - 52, 114 * (1 - u), 12);
      hud(hint);
      if (hit) {
        hitAt ||= age;
        const k = (age - hitAt) / 240;
        ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 1 - k)})`;
        ctx.lineWidth = 6 * Math.max(0, 1 - k) + 1;
        for (const r of [8 + k * 90, 4 + k * 55]) {
          ctx.beginPath();
          ctx.arc(hit.at.x, hit.at.y, Math.max(1, r), 0, Math.PI * 2);
          ctx.stroke();
        }
        if (k >= 1) return hit;
      } else if (u >= 1) return { x: 0, y: 0, quality: 0, timing: 0, missed: true };
    });
  }

  /** Faixa final sobre a quadra parada. */
  async function finish(scene, result) {
    const verdict = { sub: "", ...result, ...options.judge?.(result) };
    scene.excited = verdict.win;
    scene.hint = "";
    for (const p of verdict.win ? scene.mine : scene.opp) if (p.pose !== "dive") p.pose = "cheer";
    let skip = false;
    input = { down: () => { skip = true; } };
    await loop((age, now) => {
      court(scene, now);
      drawBanner(ctx, w, h, age, verdict);
      ballPanel();
      if (age > 1800 / speed || (skip && age > 700)) return true;
    });
    return { fault: result.fault || "", quality: result.quality, outcome: result.outcome, land: result.land, won: verdict.win };
  }

  return {
    L, w, h, cam, ctx, canvas, speed, options, teams, player: P, loop, court, fly, aim, close, finish,
    ring, text, pill, toWorld, setInput: (next) => { input = next; },
  };
}
