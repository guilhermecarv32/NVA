// Ginásio: arquibancada com torcida, placas, quadra em perspectiva e rede.
export const COURT = { half: 4.5, length: 18, net: 9, netHeight: 2.43 };
const CAM_D = 22;

/** Projeta metros (x lateral, z profundidade, y altura) para pixels. */
export function makeCamera(w, h) {
  const nearY = h * 0.8;
  const farY = h * 0.31;
  const f = (w * 0.9 * CAM_D) / (COURT.half * 2);
  const k = (nearY - farY) / (1 / CAM_D - 1 / (CAM_D + COURT.length));
  const horizon = farY - k / (CAM_D + COURT.length);
  const camH = k / f;
  return {
    w, h,
    scale: (z) => f / (z + CAM_D),
    project: (x, z, y = 0) => ({ x: w / 2 + (f * x) / (z + CAM_D), y: horizon + (f * (camH - y)) / (z + CAM_D) }),
  };
}

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function seeded(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

/** Torcida pré-desenhada. frame 0 = sentada, 1 = comemorando. */
export function makeCrowd(w, h, tint, frame = 0, seat = 13) {
  const c = canvas(w, h);
  const g = c.getContext("2d");
  const rand = seeded(91);
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#070c14");
  bg.addColorStop(1, "#1b2740");
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  const shirts = [tint, tint, "#e9e6dc", "#c93a3a", "#2b62c9", "#20865a", "#8a58d6", "#e07b2c", "#39424f"];
  const skins = ["#f1c7a8", "#d9a06f", "#a86b3c", "#6f4326"];
  const rows = Math.ceil(h / (seat * 0.95)) + 1;
  for (let r = 0; r < rows; r += 1) {
    const y = r * seat * 0.95;
    g.fillStyle = "rgba(0,0,0,0.45)";
    g.fillRect(0, y + seat * 0.45, w, seat * 0.3);
    for (let x = (r % 2) * (seat / 2); x < w + seat; x += seat) {
      const up = frame && rand() > 0.4;
      const jx = x + (rand() - 0.5) * 3;
      const jy = y + (rand() - 0.5) * 2 - (up ? seat * 0.18 : 0);
      const shirt = shirts[Math.floor(rand() * shirts.length)];
      const skin = skins[Math.floor(rand() * skins.length)];
      g.fillStyle = shirt;
      g.beginPath();
      g.ellipse(jx, jy + seat * 0.42, seat * 0.42, seat * 0.34, 0, Math.PI, 0);
      g.rect(jx - seat * 0.42, jy + seat * 0.41, seat * 0.84, seat * 0.18);
      g.fill();
      if (up) {
        g.strokeStyle = skin;
        g.lineWidth = seat * 0.14;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(jx - seat * 0.3, jy + seat * 0.2);
        g.lineTo(jx - seat * 0.45, jy - seat * 0.25);
        g.moveTo(jx + seat * 0.3, jy + seat * 0.2);
        g.lineTo(jx + seat * 0.45, jy - seat * 0.25);
        g.stroke();
      }
      g.fillStyle = skin;
      g.beginPath();
      g.arc(jx, jy, seat * 0.22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(20,12,8,0.85)";
      g.beginPath();
      g.arc(jx, jy - seat * 0.04, seat * 0.23, Math.PI * 1.05, Math.PI * 1.95);
      g.fill();
    }
  }
  const shade = g.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "rgba(3,6,12,0.75)");
  shade.addColorStop(0.6, "rgba(3,6,12,0.1)");
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  return c;
}

export function drawAdBoard(ctx, x, y, w, h, time, words = ["NVA", "★ ASTRO ★", "VÔLEI"]) {
  const cell = h * 6;
  const off = (time * 0.025) % (cell * words.length);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.font = `italic 800 ${Math.round(h * 0.66)}px Outfit, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i * cell - off < w; i += 1) {
    const px = x + i * cell - off;
    const gold = i % words.length === 1;
    ctx.fillStyle = gold ? "#e4a91f" : "#1b4fae";
    ctx.fillRect(px, y, cell, h);
    ctx.fillStyle = gold ? "#14110a" : "#fff";
    ctx.fillText(words[i % words.length], px + cell / 2, y + h / 2 + 1);
  }
  const gloss = ctx.createLinearGradient(0, y, 0, y + h);
  gloss.addColorStop(0, "rgba(255,255,255,0.35)");
  gloss.addColorStop(0.5, "rgba(255,255,255,0)");
  ctx.fillStyle = gloss;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function quad(ctx, cam, x0, z0, x1, z1, color) {
  const pts = [cam.project(x0, z0), cam.project(x1, z0), cam.project(x1, z1), cam.project(x0, z1)];
  ctx.fillStyle = color;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
}

function makeFloor(cam) {
  const c = canvas(cam.w, cam.h);
  const g = c.getContext("2d");
  const rand = seeded(7);
  const top = cam.project(0, 22).y;
  g.fillStyle = "#b67a3e";
  g.fillRect(0, top, cam.w, cam.h - top);
  for (let x = -16; x < 16; x += 0.55) {
    for (let z = -9 + rand() * 3; z < 22; z += 3.5) {
      const tone = 130 + rand() * 40;
      quad(g, cam, x, z, x + 0.53, Math.min(22, z + 3.46), `rgb(${tone + 58},${tone - 4},${tone - 70})`);
    }
  }
  const { half, length, net } = COURT;
  quad(g, cam, -half, 0, half, length, "#1f6fb4");
  quad(g, cam, -half, net - 3, half, net + 3, "#e3862f");
  const line = (x0, z0, x1, z1) => quad(g, cam, x0, z0, x1, z1, "#f8f6ee");
  for (const z of [0, net - 3, net, net + 3, length]) line(-half, z - 0.05, half, z + 0.05);
  for (const x of [-half, half]) line(x - 0.04, 0, x + 0.04, length);
  const light = g.createRadialGradient(cam.w / 2, cam.h * 0.55, cam.w * 0.1, cam.w / 2, cam.h * 0.55, cam.h * 0.65);
  light.addColorStop(0, "rgba(255,246,220,0.16)");
  light.addColorStop(1, "rgba(0,6,14,0.55)");
  g.fillStyle = light;
  g.fillRect(0, top, cam.w, cam.h - top);
  return c;
}

export function createArena(w, h, { tint = "#e4b23c" } = {}) {
  const cam = makeCamera(w, h);
  const wallY = cam.project(0, 22).y;
  const boardH = Math.max(12, h * 0.028);
  const crowd = [0, 1].map((f) => makeCrowd(w, wallY, tint, f, Math.max(9, w / 34)));
  const floor = makeFloor(cam);
  return {
    cam,
    back(ctx, time = 0, excited = false) {
      ctx.drawImage(floor, 0, 0, w, h);
      ctx.drawImage(crowd[excited && Math.floor(time / 160) % 2 ? 1 : 0], 0, 0, w, wallY);
      drawAdBoard(ctx, 0, wallY - boardH, w, boardH, time);
    },
    /** shake: 0..1, balança a malha quando a bola bate. */
    net(ctx, time = 0, shake = 0, hitX = 0) {
      const { half, net, netHeight } = COURT;
      const edge = half + 0.45;
      const bulge = (x) => shake * Math.sin(time / 35) * 0.22 * Math.max(0, 1 - Math.abs(x - hitX) / 2.5);
      const at = (x, y) => cam.project(x, net, y + bulge(x));
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(10,16,24,0.6)";
      ctx.beginPath();
      for (let x = -edge; x <= edge + 0.01; x += 0.3) {
        const a = at(x, netHeight - 1), b = at(x, netHeight);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      for (let y = netHeight - 1; y <= netHeight; y += 0.2) {
        for (let x = -edge; x <= edge + 0.01; x += 0.45) {
          const p = at(x, y);
          x === -edge ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = Math.max(3, cam.scale(net) * 0.09);
      ctx.beginPath();
      for (let x = -edge; x <= edge + 0.01; x += 0.45) {
        const p = at(x, netHeight);
        x === -edge ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      for (const side of [-1, 1]) {
        const foot = cam.project(side * edge, net), top = cam.project(side * edge, net, netHeight + 0.15);
        ctx.strokeStyle = "#c9d3de";
        ctx.lineWidth = Math.max(4, cam.scale(net) * 0.16);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(foot.x, foot.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
        for (let i = 0; i < 8; i += 1) {
          const a = cam.project(side * half, net, netHeight + i * 0.1), b = cam.project(side * half, net, netHeight + (i + 1) * 0.1);
          ctx.strokeStyle = i % 2 ? "#fff" : "#e23b34";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    },
  };
}
