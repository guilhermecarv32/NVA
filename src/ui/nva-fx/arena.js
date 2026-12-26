// Ginásio visto de cima: arquibancada, placas, piso, quadra e rede.
export const COURT = { half: 4.5, length: 18, net: 9, netHeight: 2.43 };

function canvas(w, h, dpr = 1) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * dpr));
  c.height = Math.max(1, Math.round(h * dpr));
  c.getContext("2d").scale(dpr, dpr);
  return c;
}

function seeded(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

/** Vista de cima sem perspectiva: a direção na tela é a direção real da bola. */
export function makeCamera(w, h, compact = false) {
  const top = h * (compact ? 0.16 : 0.19);
  const s = Math.min((w * 0.76) / (COURT.half * 2), (h * (compact ? 0.79 : 0.61)) / COURT.length);
  const base = top + COURT.length * s;
  return { w, h, s, top, base, project: (x, z, y = 0) => ({ x: w / 2 + x * s, y: base - z * s - y * s * 0.3 }) };
}

/** Arquibancada. full=false mostra cadeiras vazias (treino); frame 1 = comemorando. */
export function makeCrowd(w, h, tint = "#e4b23c", frame = 0, seat = 8, full = true) {
  const c = canvas(w, h, 2);
  const g = c.getContext("2d");
  const rand = seeded(91);
  g.fillStyle = full ? "#151b28" : "#0a1150";
  g.fillRect(0, 0, w, h);
  const shirts = [tint, tint, tint, "#f1eee6", "#c22f2f", "#2b55c0", "#3a4150"];
  const skins = ["#f1c7a8", "#d9a06f", "#a86b3c", "#6f4326"];
  const aisle = w / 3;
  for (let r = 0; r * seat < h + seat; r += 1) {
    const y = r * seat + 2;
    for (let x = 2; x < w; x += seat * 0.9) {
      const jitter = rand();
      const shirt = shirts[Math.floor(rand() * shirts.length)];
      const skin = skins[Math.floor(rand() * skins.length)];
      if ((x + aisle / 2) % aisle < seat * 1.8) {
        g.fillStyle = r % 2 ? "#8d93a0" : "#6d737f";
        g.fillRect(x, y - 1, seat, seat);
        continue;
      }
      if (!full) {
        g.fillStyle = "#1c2fa8";
        g.fillRect(x, y + 1, seat * 0.68, seat * 0.55);
        g.fillStyle = "#3450d0";
        g.fillRect(x, y + 1, seat * 0.68, 1.4);
        continue;
      }
      const jy = y - (frame && jitter > 0.45 ? 2 : 0);
      g.fillStyle = shirt;
      g.fillRect(x, jy + seat * 0.42, seat * 0.75, seat * 0.55);
      g.fillStyle = skin;
      g.fillRect(x + seat * 0.17, jy, seat * 0.42, seat * 0.42);
    }
  }
  const shade = g.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "rgba(0,0,0,0.6)");
  shade.addColorStop(0.55, "rgba(0,0,0,0)");
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  return c;
}

export function drawAdBoard(ctx, x, y, w, h, time, words = ["NVA", "★ ASTRO ★", "VÔLEI"]) {
  const cell = h * 5.6;
  const off = (time * 0.02) % (cell * words.length);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.font = `italic 800 ${Math.round(h * 0.7)}px Outfit, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i * cell - off < w; i += 1) {
    const px = x + i * cell - off;
    const k = i % words.length;
    ctx.fillStyle = k === 1 ? "#c4231f" : "#1731b5";
    ctx.fillRect(px, y, cell, h);
    ctx.fillStyle = k === 2 ? "#ffe14a" : "#fff";
    ctx.fillText(words[k], px + cell / 2, y + h / 2 + 1);
  }
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fillRect(x, y, w, h * 0.3);
  ctx.restore();
}

function makeFloor(cam, dpr) {
  const { w, h, s } = cam;
  const c = canvas(w, h, dpr);
  const g = c.getContext("2d");
  const rand = seeded(7);
  const P = (x, z) => cam.project(x, z);
  const area = (x0, z0, x1, z1, color) => {
    const a = P(x0, z1), b = P(x1, z0);
    g.fillStyle = color;
    g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  };
  g.fillStyle = "#1c5a9c";
  g.fillRect(0, 0, w, h);
  const { half, length, net } = COURT;
  area(-half, 0, half, length, "#d9742a");
  area(-half, net - 3, half, net + 3, "#c96320");
  // manchas e grão dão textura ao piso
  for (let i = 0; i < 90; i += 1) {
    const x = rand() * w, y = rand() * h, r = 20 + rand() * 55;
    const blot = g.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, rand() > 0.5 ? "rgba(255,240,210,0.07)" : "rgba(0,0,0,0.09)");
    blot.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = blot;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < (w * h) / 26; i += 1) {
    g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.1)";
    g.fillRect(rand() * w, rand() * h, 1.2, 2.4);
  }
  g.strokeStyle = "rgba(255,255,255,0.92)";
  g.lineWidth = Math.max(2, s * 0.1);
  const line = (x0, z0, x1, z1) => {
    const a = P(x0, z0), b = P(x1, z1);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
  };
  for (const z of [0, net - 3, net, net + 3, length]) line(-half, z, half, z);
  for (const x of [-half, half]) line(x, 0, x, length);
  const light = g.createRadialGradient(w / 2, h * 0.5, w * 0.2, w / 2, h * 0.5, h * 0.62);
  light.addColorStop(0, "rgba(0,0,0,0)");
  light.addColorStop(1, "rgba(0,4,12,0.62)");
  g.fillStyle = light;
  g.fillRect(0, 0, w, h);
  return c;
}

export function createArena(w, h, { tint = "#e4b23c", full = true, compact = false } = {}) {
  const cam = makeCamera(w, h, compact);
  const dpr = window.devicePixelRatio || 1;
  const standY = h * 0.035;
  const standH = h * 0.085;
  const crowd = [0, 1].map((f) => makeCrowd(w, standH, tint, f, Math.max(6, w / 54), full));
  const floor = makeFloor(cam, dpr);
  return {
    cam,
    back(ctx, time = 0, excited = false) {
      ctx.drawImage(floor, 0, 0, w, h);
      ctx.fillStyle = "#262626";
      ctx.fillRect(0, 0, w, standY);
      ctx.drawImage(crowd[excited && Math.floor(time / 150) % 2 ? 1 : 0], 0, standY, w, standH);
      drawAdBoard(ctx, 0, standY + standH, w, Math.max(11, h * 0.022), time);
    },
    /** shake: 0..1, balança a malha quando a bola bate. */
    net(ctx, time = 0, shake = 0, hitX = 0) {
      const { half, net } = COURT;
      const s = cam.s;
      const y = cam.project(0, net).y;
      const x0 = w / 2 - (half + 0.5) * s;
      const x1 = w / 2 + (half + 0.5) * s;
      const lift = s * 0.75;
      const bend = (x) => shake * Math.sin(time / 35) * s * 0.3 * Math.max(0, 1 - Math.abs(x - (w / 2 + hitX * s)) / (s * 2.5));
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(x0 + 4, y + 1, x1 - x0, 4);
      ctx.strokeStyle = "rgba(235,240,248,0.45)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 5) { ctx.moveTo(x, y - lift + bend(x)); ctx.lineTo(x, y - 2 + bend(x)); }
      for (let k = 2; k < lift; k += 5) {
        for (let x = x0; x <= x1; x += 8) x === x0 ? ctx.moveTo(x, y - k + bend(x)) : ctx.lineTo(x, y - k + bend(x));
      }
      ctx.stroke();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 8) x === x0 ? ctx.moveTo(x, y - lift + bend(x)) : ctx.lineTo(x, y - lift + bend(x));
      ctx.stroke();
      for (const x of [x0, x1]) {
        ctx.fillStyle = "#dfe6ee";
        ctx.fillRect(x - 2.5, y - lift - 7, 5, lift + 9);
        ctx.fillStyle = "#e0332c";
        ctx.fillRect(x - 2.5, y - lift - 7, 5, 4);
      }
    },
  };
}
