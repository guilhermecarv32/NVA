const SKINS = ["#f1c7a8", "#e0b089", "#c68642", "#8d5524", "#f6d7c3"];
const HAIR = ["#2a2118", "#1a140f", "#5a3a22", "#3d2a1c", "#111111", "#6a4a28"];
const CROWD = ["#f4efe6", "#e4b23c", "#d64545", "#2f6fed", "#1f8a5b", "#7a4dff", "#ef7a2f", "#f7f4ee"];

function shade(hex, amount) {
  const n = String(hex || "#888888").replace("#", "");
  const full = n.length === 3 ? n.split("").map((c) => c + c).join("") : n;
  const num = parseInt(full, 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

export function drawBall(ctx, x, y, r, alpha = 1, spin = 0) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(x + r * 0.12, y + r * 0.72, r * 0.78, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  body.addColorStop(0, "#fffdf8");
  body.addColorStop(0.55, "#f3efe4");
  body.addColorStop(1, "#cfc6b4");
  ctx.beginPath();
  ctx.fillStyle = body;
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r - 0.6, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.lineWidth = Math.max(1.2, r * 0.08);
  ctx.strokeStyle = "#1f6f8a";
  ctx.beginPath();
  ctx.arc(-r * 0.15, 0, r * 0.72, -0.9, 1.3);
  ctx.stroke();
  ctx.strokeStyle = "#e4b23c";
  ctx.beginPath();
  ctx.arc(r * 0.2, r * 0.05, r * 0.7, 1.6, 3.8);
  ctx.stroke();
  ctx.strokeStyle = "rgba(40, 52, 58, 0.55)";
  ctx.beginPath();
  ctx.moveTo(-r * 0.15, -r);
  ctx.quadraticCurveTo(r * 0.1, 0, -r * 0.05, r);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.strokeStyle = "rgba(28, 36, 40, 0.8)";
  ctx.lineWidth = Math.max(1.4, r * 0.08);
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.ellipse(x - r * 0.32, y - r * 0.34, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawAthlete(ctx, x, y, kit, number, seed = 0, scale = 1, highlight = false, jump = 0) {
  const skin = SKINS[seed % SKINS.length];
  const hair = HAIR[seed % HAIR.length];
  ctx.save();
  ctx.translate(x, y - jump * 12);
  ctx.scale(scale, scale);

  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(1, 15, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (highlight) {
    ctx.strokeStyle = "rgba(228,178,60,0.95)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 4, 16, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = shade(kit.shirt, -30);
  ctx.beginPath();
  ctx.ellipse(-5, 12, 3.2, 5.5, 0.2, 0, Math.PI * 2);
  ctx.ellipse(5, 12, 3.2, 5.5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(-7.2, 10, 4.4, 2.2);
  ctx.fillRect(2.8, 10, 4.4, 2.2);

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(-13, 1, 3.6, 5.4, 0.45, 0, Math.PI * 2);
  ctx.ellipse(13, 1, 3.6, 5.4, -0.45, 0, Math.PI * 2);
  ctx.fill();

  const jersey = ctx.createLinearGradient(-10, -10, 10, 10);
  jersey.addColorStop(0, shade(kit.shirt, 28));
  jersey.addColorStop(1, shade(kit.shirt, -18));
  ctx.fillStyle = jersey;
  ctx.beginPath();
  ctx.moveTo(-11, -7);
  ctx.quadraticCurveTo(0, -12, 11, -7);
  ctx.lineTo(10, 8);
  ctx.quadraticCurveTo(0, 12, -10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = kit.trim || "#102027";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = kit.trim || "#102027";
  ctx.font = "700 8px Outfit, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(number ?? ""), 0, 1);

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -12, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -13.2, 6.2, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(30,22,16,0.7)";
  ctx.fillRect(-2.6, -12.2, 1.3, 1.3);
  ctx.fillRect(1.3, -12.2, 1.3, 1.3);
  ctx.restore();
}

function drawCrowdBand(ctx, x, y, w, h, tint) {
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, "#1a242c");
  bg.addColorStop(1, "#10181e");
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  const rows = Math.max(2, Math.floor(h / 11));
  const cols = Math.max(6, Math.floor(w / 11));
  for (let r = 0; r < rows; r += 1) {
    ctx.fillStyle = r % 2 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.12)";
    ctx.fillRect(x, y + r * (h / rows), w, h / rows);
    for (let c = 0; c < cols; c += 1) {
      const px = x + 6 + c * ((w - 8) / cols) + ((r % 2) * 3);
      const py = y + 7 + r * (h / rows);
      const shirt = (c * 3 + r) % 5 === 0 ? tint : CROWD[(c + r * 2) % CROWD.length];
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.ellipse(px, py + 3, 3.4, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = SKINS[(c + r) % SKINS.length];
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWood(ctx, x, y, w, h) {
  const wood = ctx.createLinearGradient(x, y, x + w, y + h);
  wood.addColorStop(0, "#d7b07a");
  wood.addColorStop(0.5, "#c49660");
  wood.addColorStop(1, "#b7844c");
  ctx.fillStyle = wood;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "rgba(90, 52, 22, 0.12)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 18; i += 1) {
    const yy = y + 8 + i * (h / 18);
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy + 6);
    ctx.stroke();
  }
}

export function courtBox(w, h) {
  return { x: w * 0.16, y: h * 0.24, w: w * 0.68, h: h * 0.64, net: h * 0.56 };
}

export function drawTopScene(ctx, w, h, save, kits, ball, overlay) {
  const homeKit = kits.homeSide ? kits.mineKit : kits.oppKit;
  ctx.fillStyle = "#0c1418";
  ctx.fillRect(0, 0, w, h);

  drawCrowdBand(ctx, 0, 0, w, h * 0.15, homeKit.shirt);
  drawCrowdBand(ctx, 0, h * 0.15, w * 0.07, h * 0.78, homeKit.shirt);
  drawCrowdBand(ctx, w * 0.93, h * 0.15, w * 0.07, h * 0.78, homeKit.shirt);

  ctx.fillStyle = "#1a120c";
  ctx.fillRect(0, h * 0.93, w, h * 0.07);
  drawWood(ctx, w * 0.07, h * 0.15, w * 0.86, h * 0.78);

  const court = courtBox(w, h);
  const floor = ctx.createLinearGradient(court.x, court.y, court.x, court.y + court.h);
  floor.addColorStop(0, "#1d7f96");
  floor.addColorStop(1, "#17687c");
  ctx.fillStyle = floor;
  ctx.fillRect(court.x, court.y, court.w, court.h);
  ctx.fillStyle = "rgba(255,255,255,0.04)";
  for (let i = 0; i < 8; i += 1) ctx.fillRect(court.x, court.y + i * (court.h / 8), court.w, 1);

  ctx.strokeStyle = "#f7f4ee";
  ctx.lineWidth = 2.4;
  ctx.strokeRect(court.x, court.y, court.w, court.h);
  ctx.beginPath();
  ctx.moveTo(court.x, court.net);
  ctx.lineTo(court.x + court.w, court.net);
  ctx.stroke();
  ctx.strokeStyle = "rgba(247,244,238,0.75)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(court.x, h * 0.46);
  ctx.lineTo(court.x + court.w, h * 0.46);
  ctx.moveTo(court.x, h * 0.66);
  ctx.lineTo(court.x + court.w, h * 0.66);
  ctx.stroke();

  ctx.fillStyle = "#f4f7f2";
  ctx.fillRect(court.x - 2, court.net - 3, court.w + 4, 6);
  ctx.fillStyle = "#243038";
  for (let i = 0; i < 22; i += 1) ctx.fillRect(court.x + (i * court.w) / 22, court.net - 2, 1, 4);
  ctx.fillStyle = "#e8eef2";
  ctx.fillRect(court.x - 5, court.net - 8, 5, 16);
  ctx.fillRect(court.x + court.w, court.net - 8, 5, 16);

  ctx.fillStyle = "rgba(12, 28, 32, 0.82)";
  ctx.fillRect(w * 0.08, h * 0.155, w * 0.84, 14);
  ctx.fillStyle = "#e4b23c";
  ctx.font = "700 9px Outfit, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("NVA  ·  QUADRA", w * 0.5, h * 0.155 + 10);

  const people = arguments[7] || formation(save);
  people.forEach((p) => {
    const kit = p.side === "mine" ? kits.mineKit : kits.oppKit;
    const num = p.me ? save.player?.number || 7 : p.num;
    drawAthlete(ctx, p.x * w, p.y * h, kit, num, p.seed, p.side === "mine" ? 0.92 : 0.84, Boolean(p.me), p.jump || 0);
  });

  if (ball) drawBall(ctx, ball.x, ball.y, ball.r || 11, ball.alpha ?? 1, ball.spin || 0);
  if (overlay) overlay(ctx, w, h);
}

export function drawAimArrow(ctx, x, y, nx, ny, power) {
  const reach = 26 + power * 78;
  ctx.save();
  ctx.strokeStyle = "#ff6a4a";
  ctx.fillStyle = "#ff6a4a";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + nx * reach, y + ny * reach);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + nx * (reach + 14), y + ny * (reach + 14));
  ctx.lineTo(x + nx * reach - ny * 9, y + ny * reach + nx * 9);
  ctx.lineTo(x + nx * reach + ny * 9, y + ny * reach - nx * 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawPowerMeter(ctx, w, h, power) {
  ctx.fillStyle = "rgba(8,16,18,0.72)";
  ctx.fillRect(16, h - 26, w - 32, 10);
  ctx.fillStyle = power > 0.82 ? "#ff6a4a" : "#e4b23c";
  ctx.fillRect(16, h - 26, (w - 32) * power, 10);
}

export function drawFirstPerson(ctx, w, h, kits, ball, opts = {}) {
  const night = opts.night !== false;
  const homeKit = kits.homeSide ? kits.mineKit : kits.oppKit;
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.42);
  if (night) {
    sky.addColorStop(0, "#0b1218");
    sky.addColorStop(1, "#1a2830");
  } else {
    sky.addColorStop(0, "#8eb7d4");
    sky.addColorStop(1, "#d7e6ef");
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  if (night) {
    ctx.fillStyle = "rgba(255, 236, 190, 0.16)";
    ctx.beginPath();
    ctx.moveTo(w * 0.18, 0);
    ctx.lineTo(w * 0.34, h * 0.34);
    ctx.lineTo(w * 0.08, h * 0.34);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.82, 0);
    ctx.lineTo(w * 0.92, h * 0.34);
    ctx.lineTo(w * 0.66, h * 0.34);
    ctx.fill();
    ctx.fillStyle = "#fff6d8";
    ctx.fillRect(w * 0.16, 10, 46, 8);
    ctx.fillRect(w * 0.72, 10, 46, 8);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(w * 0.08, 16, 54, 28);
    ctx.fillRect(w * 0.74, 16, 54, 28);
  }

  drawCrowdBand(ctx, 0, h * 0.08, w, h * 0.26, homeKit.shirt);

  ctx.fillStyle = night ? "#24343c" : "#c5b08a";
  ctx.fillRect(0, h * 0.34, w, 16);
  ctx.fillStyle = "#e4b23c";
  ctx.font = "700 10px Outfit, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("NATIONAL VOLLEYBALL ASTRO", w * 0.5, h * 0.34 + 12);

  drawWood(ctx, 0, h * 0.38, w, h * 0.62);
  ctx.fillStyle = night ? "#17687c" : "#1d7f96";
  ctx.beginPath();
  ctx.moveTo(w * 0.2, h * 0.46);
  ctx.lineTo(w * 0.8, h * 0.46);
  ctx.lineTo(w * 0.98, h);
  ctx.lineTo(w * 0.02, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(247,244,238,0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.22, h * 0.52);
  ctx.lineTo(w * 0.78, h * 0.52);
  ctx.stroke();

  ctx.fillStyle = "rgba(18, 24, 28, 0.5)";
  ctx.fillRect(0, h * 0.4, w, h * 0.07);
  ctx.strokeStyle = "rgba(244,247,242,0.4)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 30; i += 1) {
    const x = (w / 29) * i;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.4);
    ctx.lineTo(x, h * 0.47);
    ctx.stroke();
  }
  ctx.fillStyle = "#f7f4ee";
  ctx.fillRect(0, h * 0.392, w, 7);
  ctx.fillStyle = "#d9dde2";
  ctx.fillRect(0, h * 0.392, 10, h * 0.13);
  ctx.fillRect(w - 10, h * 0.392, 10, h * 0.13);

  if (ball) {
    const grow = ball.scale || 1;
    drawBall(ctx, ball.x, ball.y, (ball.r || 16) * grow, ball.alpha ?? 1, ball.spin || 0);
  }

  if (opts.timer != null) {
    const left = Math.max(0, Math.min(1, opts.timer));
    ctx.fillStyle = "rgba(8,14,16,0.78)";
    ctx.fillRect(14, h - 28, 132, 14);
    ctx.fillStyle = left < 0.28 ? "#ff6a4a" : "#7ad7c4";
    ctx.fillRect(16, h - 26, 128 * left, 10);
  }
}

export function ballSpot(kind, w, h) {
  if (kind === "receive") return { x: w * 0.42, y: h * 0.74 };
  if (kind === "set") return { x: w * 0.5, y: h * 0.64 };
  if (kind === "block" || kind === "positioning") return { x: w * 0.5, y: h * 0.6 };
  if (kind === "serve") return { x: w * 0.5, y: h * 0.84 };
  return { x: w * 0.62, y: h * 0.62 };
}

export function formation(save) {
  const me = save?.player?.number || 7;
  return [
    { side: "mine", role: "back", lane: 0, x: 0.28, y: 0.8, num: 2, seed: 2 },
    { side: "mine", role: "back", lane: 1, x: 0.5, y: 0.83, num: me, seed: 4, me: true },
    { side: "mine", role: "back", lane: 2, x: 0.72, y: 0.8, num: 5, seed: 5 },
    { side: "mine", role: "front", lane: 0, x: 0.34, y: 0.66, num: 8, seed: 6 },
    { side: "mine", role: "front", lane: 1, x: 0.5, y: 0.64, num: 9, seed: 7 },
    { side: "mine", role: "front", lane: 2, x: 0.66, y: 0.66, num: 11, seed: 8 },
    { side: "opp", role: "back", lane: 0, x: 0.28, y: 0.32, num: 1, seed: 11 },
    { side: "opp", role: "back", lane: 1, x: 0.5, y: 0.3, num: 3, seed: 12 },
    { side: "opp", role: "back", lane: 2, x: 0.72, y: 0.32, num: 4, seed: 13 },
    { side: "opp", role: "front", lane: 0, x: 0.34, y: 0.46, num: 6, seed: 14 },
    { side: "opp", role: "front", lane: 1, x: 0.5, y: 0.44, num: 7, seed: 15 },
    { side: "opp", role: "front", lane: 2, x: 0.66, y: 0.46, num: 10, seed: 16 },
  ];
}

export function clonePeople(people) {
  return people.map((p) => ({ ...p }));
}

export function defendSide(people, side, ball) {
  const netY = side === "opp" ? 0.5 : 0.61;
  const backY = side === "opp" ? 0.33 : 0.78;
  return people.map((p) => {
    if (p.side !== side) return { ...p, jump: 0 };
    const spread = p.role === "front" ? 0.07 : 0.12;
    const x = Math.max(0.24, Math.min(0.76, ball.x + (p.lane - 1) * spread));
    return {
      ...p,
      x,
      y: p.role === "front" ? netY : backY,
      jump: p.role === "front" ? 1 : 0,
    };
  });
}

export function sendAttacker(people, land) {
  let best = -1;
  let bestDist = 9;
  people.forEach((p, i) => {
    if (p.side !== "mine" || p.role !== "front") return;
    const d = Math.hypot(p.x - land.x, p.y - land.y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return people.map((p, i) => (i === best ? { ...p, x: land.x, y: Math.max(0.6, land.y), jump: 1 } : { ...p }));
}

export function lerpPeople(from, to, t) {
  const k = Math.max(0, Math.min(1, t));
  return from.map((p, i) => ({
    ...p,
    x: p.x + ((to[i]?.x ?? p.x) - p.x) * k,
    y: p.y + ((to[i]?.y ?? p.y) - p.y) * k,
    jump: (p.jump || 0) + (((to[i]?.jump || 0) - (p.jump || 0)) * k),
  }));
}
