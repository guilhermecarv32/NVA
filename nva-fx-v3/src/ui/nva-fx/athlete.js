// Jogador pequeno visto de cima (3/4), no estilo dos jogos de carreira clássicos.
export const POSES = { ready: "ready", cheer: "cheer", dive: "dive", serve: "serve" };

/** x,y = pés na tela; size = altura em pixels; jump em pixels; lean = lado do mergulho (-1/1). */
export function drawPlayer(ctx, x, y, size, { kit, pose = "ready", back = false, jump = 0, me = false, lean = 1, bob = 0, skin = "#c98d5e", hair = "#1d140d" } = {}) {
  const u = size / 30;
  const rect = (rx, ry, rw, rh, color, r = 1.5) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, r);
    ctx.fill();
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath();
  ctx.ellipse(3, 0, pose === "dive" ? 15 : 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (me) {
    ctx.strokeStyle = "#ffe066";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.translate(0, -jump / u);
  if (pose === "dive") {
    ctx.translate(0, -5);
    ctx.rotate((Math.PI / 2.15) * lean);
    ctx.translate(0, 13);
  }
  // pernas e tênis
  rect(-5.5, -10, 4, 9, skin);
  rect(1.5, -10, 4, 9, skin);
  rect(-6, -2.5, 5, 3.5, "#f4f4ee");
  rect(1, -2.5, 5, 3.5, "#f4f4ee");
  rect(-6.5, -13, 13, 6, kit.trim || "#101820");
  // braços
  const up = pose === "cheer" || pose === "dive";
  const arm = (side, raised) => {
    ctx.save();
    ctx.translate(side * 6.5, -21);
    ctx.rotate(raised ? side * -2.7 : side * -0.5);
    rect(-2, 0, 4, 6, kit.shirt, 2);
    rect(-1.7, 5, 3.4, 6, skin, 1.7);
    ctx.restore();
  };
  arm(-1, up);
  arm(1, up || pose === "serve");
  // camisa
  rect(-7, -23 + bob, 14, 12, kit.shirt, 3);
  rect(-7, -23 + bob, 14, 3, "rgba(255,255,255,0.22)", 3);
  rect(2, -20 + bob, 5, 9, "rgba(0,0,0,0.18)", 2);
  if (back) rect(-1.2, -19 + bob, 2.4, 5, "#ffffff", 0.6);
  // cabeça
  ctx.fillStyle = back ? hair : skin;
  ctx.beginPath();
  ctx.arc(0, -26.5 + bob, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -27.5 + bob, 4.7, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
