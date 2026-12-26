// Atleta articulado. Coordenadas em metros, origem nos pés, y para cima.
// Cada pose define: quadril, cotovelos, mãos, joelhos e pés.
export const POSES = {
  ready:  { hip: 0.84, eL: [-0.36, 1.04], hL: [-0.22, 0.84], eR: [0.36, 1.04], hR: [0.22, 0.84], kL: [-0.27, 0.46], fL: [-0.3, 0], kR: [0.27, 0.46], fR: [0.3, 0] },
  stand:  { hip: 0.94, eL: [-0.3, 1.16], hL: [-0.33, 0.86], eR: [0.3, 1.16], hR: [0.33, 0.86], kL: [-0.15, 0.5], fL: [-0.17, 0], kR: [0.15, 0.5], fR: [0.17, 0] },
  pass:   { hip: 0.68, eL: [-0.2, 0.86], hL: [-0.04, 0.66], eR: [0.2, 0.86], hR: [0.04, 0.66], kL: [-0.36, 0.4], fL: [-0.34, 0], kR: [0.36, 0.4], fR: [0.34, 0] },
  toss:   { hip: 0.9, eL: [-0.3, 1.72], hL: [-0.18, 2.05], eR: [0.42, 1.3], hR: [0.5, 1.56], kL: [-0.18, 0.48], fL: [-0.2, 0], kR: [0.2, 0.46], fR: [0.24, 0] },
  spike:  { hip: 1.0, eL: [-0.38, 1.6], hL: [-0.34, 1.9], eR: [0.44, 1.76], hR: [0.3, 2.06], kL: [-0.2, 0.62], fL: [-0.3, 0.28], kR: [0.2, 0.58], fR: [0.34, 0.24] },
  follow: { hip: 0.92, eL: [-0.34, 1.14], hL: [-0.3, 0.9], eR: [0.04, 1.16], hR: [-0.2, 0.92], kL: [-0.2, 0.48], fL: [-0.22, 0], kR: [0.22, 0.46], fR: [0.26, 0] },
  cheer:  { hip: 0.98, eL: [-0.46, 1.74], hL: [-0.5, 2.06], eR: [0.46, 1.74], hR: [0.5, 2.06], kL: [-0.18, 0.54], fL: [-0.22, 0.06], kR: [0.18, 0.54], fR: [0.22, 0.06] },
};

export function mixPose(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) {
    out[k] = Array.isArray(a[k]) ? [a[k][0] + (b[k][0] - a[k][0]) * t, a[k][1] + (b[k][1] - a[k][1]) * t] : a[k] + (b[k] - a[k]) * t;
  }
  return out;
}

function limb(ctx, points, width, color) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [w, c] of [[width + 0.045, "#111a22"], [width, color]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    points.slice(1).forEach((p) => ctx.lineTo(...p));
    ctx.stroke();
  }
}

/** x,y = posição dos pés na tela; unit = pixels por metro; jump em metros. */
export function drawPlayer(ctx, x, y, unit, { kit, number = "", pose = POSES.ready, back = false, skin = "#c98d5e", hair = "#241a12", jump = 0, me = false } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = `rgba(0,0,0,${0.34 - Math.min(0.18, jump * 0.2)})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, unit * 0.46, unit * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  if (me) {
    ctx.strokeStyle = "#ffd257";
    ctx.lineWidth = Math.max(2, unit * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, 0, unit * 0.58, unit * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.scale(unit, -unit);
  ctx.translate(0, jump);

  const hip = pose.hip;
  const chest = hip + 0.52;
  const head = chest + 0.29;
  const shL = [-0.23, chest - 0.02], shR = [0.23, chest - 0.02];

  for (const [side, knee, foot] of [[-1, pose.kL, pose.fL], [1, pose.kR, pose.fR]]) {
    limb(ctx, [[side * 0.11, hip], knee, [foot[0], foot[1] + 0.07]], 0.13, skin);
    limb(ctx, [[knee[0], knee[1] + 0.03], [knee[0], knee[1] - 0.05]], 0.15, "#1b242d");
    limb(ctx, [[foot[0] - 0.03, foot[1] + 0.05], [foot[0] + side * 0.07, foot[1] + 0.05]], 0.11, "#f4f4ef");
  }
  // shorts
  limb(ctx, [[-0.13, hip - 0.13], [-0.08, hip + 0.03], [0.08, hip + 0.03], [0.13, hip - 0.13]], 0.17, kit.trim || "#10202a");

  const arms = () => {
    for (const [sh, el, hand] of [[shL, pose.eL, pose.hL], [shR, pose.eR, pose.hR]]) {
      limb(ctx, [sh, el, hand], 0.1, skin);
      limb(ctx, [sh, [(sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2]], 0.125, kit.shirt);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(hand[0], hand[1], 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  if (!back) arms();

  const shirt = new Path2D();
  shirt.moveTo(-0.29, chest + 0.02);
  shirt.quadraticCurveTo(0, chest + 0.14, 0.29, chest + 0.02);
  shirt.lineTo(0.17, hip + 0.02);
  shirt.quadraticCurveTo(0, hip - 0.04, -0.17, hip + 0.02);
  shirt.closePath();
  ctx.fillStyle = kit.shirt;
  ctx.fill(shirt);
  const shine = ctx.createLinearGradient(-0.3, chest, 0.3, hip);
  shine.addColorStop(0, "rgba(255,255,255,0.32)");
  shine.addColorStop(0.5, "rgba(255,255,255,0)");
  shine.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = shine;
  ctx.fill(shirt);
  ctx.strokeStyle = "#111a22";
  ctx.lineWidth = 0.028;
  ctx.stroke(shirt);
  if (back) arms();

  limb(ctx, [[0, chest + 0.06], [0, chest + 0.14]], 0.1, skin);
  ctx.fillStyle = back ? hair : skin;
  ctx.strokeStyle = "#111a22";
  ctx.beginPath();
  ctx.arc(0, head, 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!back) {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(0, head + 0.01, 0.175, 0.15, Math.PI - 0.15);
    ctx.fill();
    ctx.fillStyle = "#1a1210";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 0.06, head - 0.01, 0.022, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.scale(1, -1);
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 0.035;
  ctx.font = "800 0.24px Outfit, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // fontes abaixo de 1px são ignoradas por alguns navegadores: desenha ampliado
  ctx.scale(0.01, 0.01);
  ctx.font = "800 25px Outfit, sans-serif";
  ctx.lineWidth = 4;
  ctx.strokeText(String(number), 0, -(chest - 0.2) * 100);
  ctx.fillText(String(number), 0, -(chest - 0.2) * 100);
  ctx.restore();
}
