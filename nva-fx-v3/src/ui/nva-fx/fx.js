// Faixa de resultado animada ("ACE!", "FORA!"...).
import { drawBall3D } from "./ball.js";

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const back = (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Desenha um quadro da faixa; ms = tempo desde o início. */
export function drawBanner(ctx, w, h, ms, { title, sub = "", win = true }) {
  const cy = h * 0.55;
  const band = Math.min(190, h * 0.25);
  const inT = easeOut(clamp01(ms / 260));
  ctx.save();
  ctx.fillStyle = `rgba(2,6,14,${0.62 * inT})`;
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2, cy);
  ctx.rotate(-0.1);

  const g = ctx.createLinearGradient(0, -band / 2, 0, band / 2);
  const tone = win ? "255,196,40" : "226,52,52";
  g.addColorStop(0, `rgba(${tone},0)`);
  g.addColorStop(0.5, `rgba(${tone},0.55)`);
  g.addColorStop(1, `rgba(${tone},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-w, -band / 2 * inT, w * 2, band * inT);
  // linhas de velocidade
  for (let i = 0; i < 16; i += 1) {
    const y = ((i * 37) % 100 / 100 - 0.5) * band * 0.85;
    const len = w * (0.2 + ((i * 53) % 40) / 100);
    const x = ((ms * (0.7 + (i % 5) * 0.22) + i * 131) % (w * 2 + len)) - w - len;
    const s = ctx.createLinearGradient(x, 0, x + len, 0);
    s.addColorStop(0, "rgba(255,255,255,0)");
    s.addColorStop(1, `rgba(255,255,255,${0.55 * inT})`);
    ctx.fillStyle = s;
    ctx.fillRect(x, y, len, 1.5 + (i % 3));
  }

  const bx = -w * 0.8 + w * 0.56 * back(clamp01(ms / 430));
  const r = Math.min(62, w * 0.15);
  const burst = clamp01((ms - 260) / 300);
  if (win && burst > 0) {
    ctx.save();
    ctx.translate(bx, 0);
    ctx.rotate(ms / 1400);
    for (let i = 0; i < 16; i += 1) {
      ctx.rotate(Math.PI / 8);
      const long = r * (1.5 + (i % 2) * 0.9) * easeOut(burst);
      const ray = ctx.createLinearGradient(0, 0, long, 0);
      ray.addColorStop(0, "rgba(255,255,240,0.85)");
      ray.addColorStop(1, "rgba(255,230,150,0)");
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(long, -r * 0.16);
      ctx.lineTo(long, r * 0.16);
      ctx.lineTo(0, 3);
      ctx.fill();
    }
    ctx.restore();
  }
  // malha balançando atrás da bola no ponto
  if (win && burst > 0) {
    const wave = (x, y) => Math.sin(x * 0.09 + y * 0.07 - ms / 70) * 5 * Math.max(0, 1 - ms / 1500);
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * burst})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = -r; y <= r; y += 11) {
      for (let x = -r * 1.5; x <= -r * 0.2; x += 11) {
        ctx.moveTo(bx + x + wave(x, y), y);
        ctx.lineTo(bx + x + 11 + wave(x + 11, y), y + 6);
        ctx.moveTo(bx + x + wave(x, y), y + 6);
        ctx.lineTo(bx + x + 11 + wave(x + 11, y), y);
      }
    }
    ctx.stroke();
  }
  drawBall3D(ctx, bx, win ? 0 : Math.abs(Math.sin(ms / 170)) * -30 * Math.max(0, 1 - ms / 1500), r, ms / (win ? 130 : 280));

  const t = clamp01((ms - 120) / 320);
  if (t > 0) {
    ctx.save();
    ctx.translate(w * 0.19 + (1 - back(t)) * w, 0);
    let size = Math.min(58, w * 0.15);
    ctx.font = `italic 800 ${size}px Syne, Outfit, sans-serif`;
    const max = w * 0.54;
    const wide = ctx.measureText(title).width;
    if (wide > max) {
      size *= max / wide;
      ctx.font = `italic 800 ${size}px Syne, Outfit, sans-serif`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 9;
    ctx.strokeStyle = "#0a1020";
    ctx.strokeText(title, 3, 4);
    ctx.strokeText(title, 0, 0);
    const fill = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
    fill.addColorStop(0, "#fff");
    fill.addColorStop(1, win ? "#ffbe1c" : "#ff5a4a");
    ctx.fillStyle = fill;
    ctx.fillText(title, 0, 0);
    if (sub) {
      ctx.font = "italic 700 15px Outfit, sans-serif";
      ctx.lineWidth = 4;
      ctx.strokeText(sub, 0, size * 0.85);
      ctx.fillStyle = "#fff";
      ctx.fillText(sub, 0, size * 0.85);
    }
    ctx.restore();
  }
  ctx.restore();
  if (win) {
    for (let i = 0; i < 60; i += 1) {
      const p = clamp01((ms - 260 - (i % 7) * 40) / 1400);
      if (!p) continue;
      ctx.fillStyle = ["#ffd257", "#4a8dff", "#fff"][i % 3];
      ctx.save();
      ctx.translate(((i * 97) % 101 / 101) * w, cy - 60 - Math.sin(p * Math.PI) * (40 + (i % 9) * 18) + p * p * 260);
      ctx.rotate(ms / 120 + i);
      ctx.globalAlpha = 1 - p * p;
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
  }
}

/** Faixa por cima de qualquer tela. Resolve quando termina (ou ao tocar). */
export function showBanner(container, opts, duration = 1900) {
  const c = document.createElement("canvas");
  c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:5;touch-action:none";
  if (getComputedStyle(container).position === "static") container.style.position = "relative";
  container.appendChild(c);
  const { width: w, height: h } = container.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  c.width = w * dpr;
  c.height = h * dpr;
  const ctx = c.getContext("2d");
  ctx.scale(dpr, dpr);
  return new Promise((resolve) => {
    let start = 0;
    let skip = false;
    c.addEventListener("pointerdown", () => { skip = start && performance.now() - start > 600; });
    const loop = (now) => {
      start ||= now;
      ctx.clearRect(0, 0, w, h);
      drawBanner(ctx, w, h, now - start, opts);
      if (now - start < duration && !skip && c.isConnected) return requestAnimationFrame(loop);
      c.remove();
      resolve();
    };
    requestAnimationFrame(loop);
  });
}
