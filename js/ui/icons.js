// 用 Canvas 路径画的图标（对应 Flutter 版用到的 Material 图标）。
// icon(ctx, name, cx, cy, size, color)：以 (cx, cy) 为中心、边长约 size。

const TAU = Math.PI * 2;

function line(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fill();
}

const DRAW = {
  back(ctx, s) {
    line(ctx, [0.32 * s, -0.0, -0.3 * s, 0]);
    line(ctx, [-0.05 * s, -0.27 * s, -0.32 * s, 0, -0.05 * s, 0.27 * s]);
  },
  close(ctx, s) {
    line(ctx, [-0.25 * s, -0.25 * s, 0.25 * s, 0.25 * s]);
    line(ctx, [0.25 * s, -0.25 * s, -0.25 * s, 0.25 * s]);
  },
  check(ctx, s) {
    line(ctx, [-0.28 * s, 0.02 * s, -0.08 * s, 0.22 * s, 0.3 * s, -0.2 * s]);
  },
  question(ctx, s) {
    ctx.beginPath();
    ctx.arc(0, -0.13 * s, 0.17 * s, Math.PI * 1.05, Math.PI * 2.35);
    ctx.lineTo(0, 0.12 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0.3 * s, 0.045 * s, 0, TAU);
    ctx.fill();
  },
  refresh(ctx, s) {
    ctx.beginPath();
    ctx.arc(0, 0, 0.27 * s, -Math.PI * 0.25, Math.PI * 1.45);
    ctx.stroke();
    const a = -Math.PI * 0.25;
    const x = Math.cos(a) * 0.27 * s;
    const y = Math.sin(a) * 0.27 * s;
    poly(ctx, [x + 0.13 * s, y - 0.13 * s, x + 0.14 * s, y + 0.08 * s, x - 0.07 * s, y + 0.07 * s]);
  },
  undo(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(-0.22 * s, -0.08 * s);
    ctx.lineTo(0.08 * s, -0.08 * s);
    ctx.arc(0.08 * s, 0.07 * s, 0.15 * s, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-0.12 * s, 0.22 * s);
    ctx.stroke();
    poly(ctx, [-0.32 * s, -0.08 * s, -0.14 * s, -0.22 * s, -0.14 * s, 0.06 * s]);
  },
  restart(ctx, s) {
    ctx.beginPath();
    ctx.arc(0, 0.03 * s, 0.25 * s, -Math.PI * 0.6, Math.PI * 1.2);
    ctx.stroke();
    poly(ctx, [-0.2 * s, -0.33 * s, -0.02 * s, -0.24 * s, -0.2 * s, -0.08 * s]);
  },
  trophy(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(-0.22 * s, -0.3 * s);
    ctx.lineTo(0.22 * s, -0.3 * s);
    ctx.lineTo(0.2 * s, -0.05 * s);
    ctx.quadraticCurveTo(0.15 * s, 0.12 * s, 0, 0.13 * s);
    ctx.quadraticCurveTo(-0.15 * s, 0.12 * s, -0.2 * s, -0.05 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-0.05 * s, 0.1 * s, 0.1 * s, 0.13 * s);
    ctx.fillRect(-0.17 * s, 0.22 * s, 0.34 * s, 0.08 * s);
    ctx.beginPath();
    ctx.arc(-0.22 * s, -0.14 * s, 0.1 * s, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0.22 * s, -0.14 * s, 0.1 * s, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
  },
  trophyOutline(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(-0.2 * s, -0.28 * s);
    ctx.lineTo(0.2 * s, -0.28 * s);
    ctx.lineTo(0.18 * s, -0.05 * s);
    ctx.quadraticCurveTo(0.13 * s, 0.1 * s, 0, 0.11 * s);
    ctx.quadraticCurveTo(-0.13 * s, 0.1 * s, -0.18 * s, -0.05 * s);
    ctx.closePath();
    ctx.stroke();
    line(ctx, [0, 0.12 * s, 0, 0.24 * s]);
    line(ctx, [-0.14 * s, 0.27 * s, 0.14 * s, 0.27 * s]);
  },
  swipeDown(ctx, s) {
    line(ctx, [0, -0.28 * s, 0, 0.22 * s]);
    line(ctx, [-0.14 * s, 0.08 * s, 0, 0.24 * s, 0.14 * s, 0.08 * s]);
  },
  bulb(ctx, s) {
    ctx.beginPath();
    ctx.arc(0, -0.08 * s, 0.2 * s, Math.PI * 0.8, Math.PI * 2.2);
    ctx.lineTo(0.08 * s, 0.17 * s);
    ctx.lineTo(-0.08 * s, 0.17 * s);
    ctx.closePath();
    ctx.stroke();
    line(ctx, [-0.08 * s, 0.27 * s, 0.08 * s, 0.27 * s]);
  },
  bulbFill(ctx, s) {
    ctx.beginPath();
    ctx.arc(0, -0.08 * s, 0.22 * s, Math.PI * 0.8, Math.PI * 2.2);
    ctx.lineTo(0.09 * s, 0.17 * s);
    ctx.lineTo(-0.09 * s, 0.17 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-0.09 * s, 0.22 * s, 0.18 * s, 0.08 * s);
  },
  copy(ctx, s) {
    ctx.strokeRect(-0.12 * s, -0.16 * s, 0.34 * s, 0.42 * s);
    line(ctx, [-0.22 * s, 0.14 * s, -0.22 * s, -0.28 * s, 0.1 * s, -0.28 * s]);
  },
  tune(ctx, s) {
    for (const [y, k] of [
      [-0.2, 0.12],
      [0, -0.12],
      [0.2, 0.05],
    ]) {
      line(ctx, [-0.3 * s, y * s, 0.3 * s, y * s]);
      ctx.beginPath();
      ctx.arc(k * s, y * s, 0.075 * s, 0, TAU);
      ctx.fill();
    }
  },
  volume(ctx, s) {
    poly(ctx, [-0.3 * s, -0.1 * s, -0.16 * s, -0.1 * s, 0.02 * s, -0.27 * s, 0.02 * s, 0.27 * s, -0.16 * s, 0.1 * s, -0.3 * s, 0.1 * s]);
    ctx.beginPath();
    ctx.arc(0.04 * s, 0, 0.14 * s, -Math.PI / 3.2, Math.PI / 3.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0.04 * s, 0, 0.26 * s, -Math.PI / 3.2, Math.PI / 3.2);
    ctx.stroke();
  },
  vibration(ctx, s) {
    ctx.strokeRect(-0.1 * s, -0.27 * s, 0.2 * s, 0.54 * s);
    line(ctx, [-0.2 * s, -0.12 * s, -0.2 * s, 0.12 * s]);
    line(ctx, [0.2 * s, -0.12 * s, 0.2 * s, 0.12 * s]);
    line(ctx, [-0.3 * s, -0.06 * s, -0.3 * s, 0.06 * s]);
    line(ctx, [0.3 * s, -0.06 * s, 0.3 * s, 0.06 * s]);
  },
  trash(ctx, s) {
    line(ctx, [-0.26 * s, -0.2 * s, 0.26 * s, -0.2 * s]);
    line(ctx, [-0.08 * s, -0.2 * s, -0.08 * s, -0.28 * s, 0.08 * s, -0.28 * s, 0.08 * s, -0.2 * s]);
    line(ctx, [-0.18 * s, -0.2 * s, -0.14 * s, 0.28 * s, 0.14 * s, 0.28 * s, 0.18 * s, -0.2 * s]);
  },
  edit(ctx, s) {
    ctx.save();
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-0.07 * s, -0.3 * s, 0.14 * s, 0.46 * s);
    poly(ctx, [-0.07 * s, 0.18 * s, 0.07 * s, 0.18 * s, 0, 0.32 * s]);
    ctx.restore();
  },
  bolt(ctx, s) {
    poly(ctx, [0.06 * s, -0.34 * s, -0.2 * s, 0.05 * s, -0.02 * s, 0.05 * s, -0.08 * s, 0.34 * s, 0.2 * s, -0.06 * s, 0.02 * s, -0.06 * s]);
  },
  lock(ctx, s) {
    ctx.fillRect(-0.2 * s, -0.04 * s, 0.4 * s, 0.32 * s);
    ctx.beginPath();
    ctx.arc(0, -0.08 * s, 0.13 * s, Math.PI, 0);
    ctx.lineTo(0.13 * s, -0.02 * s);
    ctx.moveTo(-0.13 * s, -0.02 * s);
    ctx.lineTo(-0.13 * s, -0.08 * s);
    ctx.stroke();
  },
  target(ctx, s) {
    ctx.beginPath();
    ctx.arc(0, 0, 0.28 * s, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 0.12 * s, 0, TAU);
    ctx.fill();
  },
  backspace(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(-0.32 * s, 0);
    ctx.lineTo(-0.16 * s, -0.22 * s);
    ctx.lineTo(0.3 * s, -0.22 * s);
    ctx.lineTo(0.3 * s, 0.22 * s);
    ctx.lineTo(-0.16 * s, 0.22 * s);
    ctx.closePath();
    ctx.stroke();
    line(ctx, [-0.02 * s, -0.09 * s, 0.16 * s, 0.09 * s]);
    line(ctx, [0.16 * s, -0.09 * s, -0.02 * s, 0.09 * s]);
  },
  unlock(ctx, s) {
    ctx.fillRect(-0.2 * s, -0.04 * s, 0.4 * s, 0.32 * s);
    ctx.beginPath();
    ctx.arc(0.13 * s, -0.12 * s, 0.13 * s, Math.PI, 0);
    ctx.stroke();
  },
};

export function icon(ctx, name, cx, cy, size, color) {
  const fn = DRAW[name];
  if (!fn) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  fn(ctx, size);
  ctx.restore();
}
