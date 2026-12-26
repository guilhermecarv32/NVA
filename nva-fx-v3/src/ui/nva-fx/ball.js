// Bola de vôlei 3D: cada quadro é sombreado pixel a pixel uma vez e guardado em cache.
const FRAMES = 36;
const SIZE = 192;
const COLORS = [[247, 196, 48], [32, 92, 190], [246, 244, 236]];
let cache = null;

function build() {
  const frames = [];
  const L = [-0.45, -0.6, 0.66];
  const axis = [0.78, 0.36, 0.51];
  const n = Math.hypot(...axis);
  const [ax, ay, az] = axis.map((v) => v / n);
  for (let f = 0; f < FRAMES; f += 1) {
    const a = (f / FRAMES) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a), k = 1 - c;
    const m = [
      c + ax * ax * k, ax * ay * k - az * s, ax * az * k + ay * s,
      ay * ax * k + az * s, c + ay * ay * k, ay * az * k - ax * s,
      az * ax * k - ay * s, az * ay * k + ax * s, c + az * az * k,
    ];
    const cv = document.createElement("canvas");
    cv.width = cv.height = SIZE;
    const g = cv.getContext("2d");
    const img = g.createImageData(SIZE, SIZE);
    const R = SIZE / 2 - 2;
    for (let py = 0; py < SIZE; py += 1) {
      for (let px = 0; px < SIZE; px += 1) {
        const x = (px - SIZE / 2 + 0.5) / R;
        const y = (py - SIZE / 2 + 0.5) / R;
        const d2 = x * x + y * y;
        const edge = (1 - Math.sqrt(d2)) * R;
        if (edge < -1) continue;
        const z = Math.sqrt(Math.max(0, 1 - d2));
        const p = [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
        // 6 faces de um cubo, cada uma com 3 gomos
        const abs = p.map(Math.abs);
        const major = abs.indexOf(Math.max(...abs));
        const u = p[(major + 1) % 3] / abs[major];
        const v = p[(major + 2) % 3] / abs[major];
        const strip = Math.min(2, Math.floor(((u + 1) / 2) * 3));
        const col = strip === 1 ? COLORS[2] : COLORS[major === 1 ? 0 : major === 2 ? 1 : 0];
        const su = Math.abs((((u + 1) / 2) * 3) % 1 - 0.5);
        const seam = Math.max(
          su > 0.465 && Math.abs(u) < 0.9 ? 1 : 0,
          1 - Math.min(1, (1 - Math.abs(v)) / 0.045),
          1 - Math.min(1, (1 - Math.abs(u)) / 0.045),
        );
        const diff = Math.max(0, x * L[0] + y * L[1] + z * L[2]);
        const rim = Math.pow(1 - z, 3);
        const spec = Math.pow(Math.max(0, 2 * diff * z - L[2]), 18);
        const lum = (0.38 + 0.7 * diff) * (1 - seam * 0.55);
        const i = (py * SIZE + px) * 4;
        for (let ch = 0; ch < 3; ch += 1) {
          img.data[i + ch] = col[ch] * lum + spec * 190 + rim * [40, 60, 90][ch];
        }
        img.data[i + 3] = 255 * Math.max(0, Math.min(1, edge + 0.5));
      }
    }
    g.putImageData(img, 0, 0);
    frames.push(cv);
  }
  return frames;
}

export function drawBall3D(ctx, x, y, r, spin = 0, alpha = 1) {
  cache ||= build();
  const turn = ((spin / (Math.PI * 2)) % 1 + 1) % 1;
  const frame = cache[Math.floor(turn * FRAMES) % FRAMES];
  const size = r * 2 * (SIZE / (SIZE - 4));
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  ctx.drawImage(frame, x - size / 2, y - size / 2, size, size);
  ctx.globalAlpha = before;
}

export function drawBallShadow(ctx, x, y, r, strength = 0.4) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(0,0,0,${strength})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.25, 0.45);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
