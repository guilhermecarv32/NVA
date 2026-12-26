// Quadra ao vivo da partida: animação dos pontos simulados.
import { createArena } from "./arena.js";
import { drawPlayer } from "./athlete.js";
import { drawBall3D, drawBallShadow } from "./ball.js";

const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
let cache = null;

export function createCourtView(canvas, { kit, oppKit } = {}) {
  const box = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(1, box.width), h = Math.max(1, box.height);
  const dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const key = `${w}x${h}-${kit.shirt}`;
  if (cache?.key !== key) cache = { key, arena: createArena(w, h, { tint: kit.shirt, compact: true }) };
  const { arena } = cache;
  const { cam } = arena;
  const spots = [[-2.8, 3.4], [0, 2.4], [2.8, 3.4], [-2.8, 7.2], [0.6, 7.6], [2.8, 7.2]];
  const players = [
    ...spots.map(([x, z]) => ({ x, z, home: { x, z }, kit, back: true })),
    ...spots.map(([x, z]) => ({ x: -x, z: 18 - z, home: { x: -x, z: 18 - z }, kit: oppKit, back: false })),
  ];

  function draw(ball = null, now = 0) {
    arena.back(ctx, now);
    const all = [...players].sort((a, b) => b.z - a.z);
    const person = (p, i) => {
      const f = cam.project(p.x, p.z);
      drawPlayer(ctx, f.x, f.y, cam.s * 1.5, { ...p, bob: Math.sin(now / 260 + i) * 0.7 });
    };
    all.forEach((p, i) => p.z >= 9 && person(p, i));
    arena.net(ctx, now);
    all.forEach((p, i) => p.z < 9 && person(p, i));
    if (ball) {
      const f = cam.project(ball.x, ball.z), p = cam.project(ball.x, ball.z, ball.y);
      drawBallShadow(ctx, f.x, f.y, cam.s * 0.35);
      drawBall3D(ctx, p.x, p.y, cam.s * 0.27 * (1 + ball.y * 0.2), now / 90);
    }
  }

  function leg(from, to, ms, peak, runner) {
    return new Promise((resolve) => {
      let start = 0;
      const origin = runner && { x: runner.x, z: runner.z };
      const frame = (now) => {
        if (!canvas.isConnected) return resolve();
        start ||= now;
        const k = Math.min(1, (now - start) / ms);
        if (runner) { runner.x = lerp(origin.x, to.x, k); runner.z = lerp(origin.z, to.z, k); runner.pose = k > 0.7 && to.y < 1.2 ? "dive" : "ready"; }
        draw({ x: lerp(from.x, to.x, k), z: lerp(from.z, to.z, k), y: lerp(from.y, to.y, k) + Math.sin(k * Math.PI) * peak }, now);
        if (k < 1) return requestAnimationFrame(frame);
        if (runner) runner.pose = "ready";
        resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  /** Saque, recepção, levantamento e ataque. homePoint = quem faz o ponto. */
  async function rally(homePoint, speed = 1) {
    const mine = players.slice(0, 6), opp = players.slice(6);
    const [att, def] = homePoint ? [mine, opp] : [opp, mine];
    const flip = (p) => (homePoint ? p : { x: -p.x, z: 18 - p.z, y: p.y });
    const pass = flip({ x: rand(-3, 3), z: rand(13, 15.5), y: 0.8 });
    await leg(flip({ x: 1, z: -0.4, y: 2.6 }), pass, 900 / speed, 2, def[1]);
    const setTo = flip({ x: 0.5, z: 10.4, y: 2.2 });
    await leg(pass, setTo, 650 / speed, 2, def[4]);
    const spike = flip({ x: rand(-3, 3), z: 9.8, y: 2.8 });
    await leg(setTo, spike, 550 / speed, 2, def[rand(0, 1) > 0.5 ? 3 : 5]);
    const over = flip({ x: rand(-3, 3), z: rand(3, 6), y: 0.8 });
    await leg(spike, over, 500 / speed, 0.3, att[1]);
    const set2 = flip({ x: 0.5, z: 7.6, y: 2.2 });
    await leg(over, set2, 600 / speed, 2, att[4]);
    const finisher = att[rand(0, 1) > 0.5 ? 3 : 5];
    const top = flip({ x: rand(-3, 3), z: 8.2, y: 2.9 });
    await leg(set2, top, 550 / speed, 1.8, finisher);
    finisher.jump = 12;
    const floor = flip({ x: rand(-4, 4), z: rand(10.5, 17), y: 0 });
    await leg(top, floor, 420 / speed, 0.2);
    finisher.jump = 0;
    att.forEach((p) => { p.pose = "cheer"; });
    draw({ ...floor }, performance.now());
  }

  return { draw, rally };
}
