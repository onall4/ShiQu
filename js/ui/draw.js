// Canvas 绘制工具：圆角矩形、粗描边盒子、文字（自动缩小/换行）。
import { C, D, font } from './theme.js';

export function rrectPath(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

export function fillRRect(ctx, x, y, w, h, r, color) {
  rrectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

export function strokeRRect(ctx, x, y, w, h, r, color, width) {
  rrectPath(ctx, x + width / 2, y + width / 2, w - width, h - width, Math.max(0, r - width / 2));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

/**
 * 粗描边 + 实色偏移阴影的盒子。h 不含阴影，阴影向下延伸 shadow。
 * pressed 时整体下沉、阴影收起，模拟实体按键。
 */
export function chunky(ctx, x, y, w, h, opts = {}) {
  const {
    color = C.paper,
    radius = D.radius,
    shadow = D.shadow,
    border = C.ink,
    borderWidth = D.border,
    pressed = false,
  } = opts;
  if (pressed) {
    y += shadow;
  } else if (shadow > 0) {
    fillRRect(ctx, x, y + shadow, w, h, radius, border);
  }
  fillRRect(ctx, x, y, w, h, radius, border);
  fillRRect(ctx, x + borderWidth, y + borderWidth, w - borderWidth * 2, h - borderWidth * 2, radius - borderWidth, color);
  return y;
}

/** 文字。maxWidth 不够时自动缩小字号（最小 60%）。返回实际宽度。 */
export function text(ctx, str, x, y, style = {}) {
  const { size = 14, weight = 500, color = C.ink, align = 'left', baseline = 'middle', maxWidth = 0 } = style;
  let s = size;
  ctx.font = font(s, weight);
  let w = ctx.measureText(str).width;
  if (maxWidth > 0 && w > maxWidth) {
    s = Math.max(size * 0.6, (size * maxWidth) / w);
    ctx.font = font(s, weight);
    w = ctx.measureText(str).width;
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
  return w;
}

export function measure(ctx, str, size, weight = 500) {
  ctx.font = font(size, weight);
  return ctx.measureText(str).width;
}

/** 按宽度把文字拆成多行（中文逐字、英文数字尽量不断词）。 */
export function wrapLines(ctx, str, maxWidth, size, weight = 500) {
  ctx.font = font(size, weight);
  const lines = [];
  let line = '';
  const tokens = str.match(/[A-Za-z0-9#.:/×÷+−\-()%]+|\s|./g) || [];
  for (const tok of tokens) {
    const next = line + tok;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line.trimEnd());
      line = tok.trim() ? tok : '';
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** 多行文字，返回总高度。 */
export function paragraph(ctx, str, x, y, maxWidth, style = {}) {
  const { size = 14, weight = 500, color = C.inkSoft, lineHeight = 1.45, align = 'left' } = style;
  const lines = wrapLines(ctx, str, maxWidth, size, weight);
  const lh = size * lineHeight;
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const ax = align === 'center' ? x + maxWidth / 2 : align === 'right' ? x + maxWidth : x;
  lines.forEach((l, i) => ctx.fillText(l, ax, y + lh * i + lh / 2));
  return lines.length * lh;
}

export function paragraphHeight(ctx, str, maxWidth, style = {}) {
  const { size = 14, weight = 500, lineHeight = 1.45 } = style;
  return wrapLines(ctx, str, maxWidth, size, weight).length * size * lineHeight;
}

export function circle(ctx, cx, cy, r, fill, stroke, width) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

/** 小标签（胶囊形）。返回宽度。 */
export function tagChip(ctx, label, x, y, color, align = 'left') {
  const w = measure(ctx, label, 11, 900) + 16 + 3.6;
  const h = 20;
  const left = align === 'right' ? x - w : x;
  fillRRect(ctx, left, y, w, h, h / 2, C.ink);
  fillRRect(ctx, left + 1.8, y + 1.8, w - 3.6, h - 3.6, h / 2, color);
  text(ctx, label, left + w / 2, y + h / 2 + 0.5, { size: 11, weight: 900, align: 'center' });
  return w;
}

/** 虚线圆角框。 */
export function dashedRRect(ctx, x, y, w, h, r, color) {
  ctx.save();
  rrectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  if (ctx.setLineDash) ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.restore();
}
