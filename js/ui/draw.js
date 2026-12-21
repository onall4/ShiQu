// Canvas 绘制工具：圆角矩形、描边面板、文字（自动缩小/换行）、标签与印章。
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

/** 描边面板。border 为 null 时只填色。 */
export function panel(ctx, x, y, w, h, opts = {}) {
  const { color = C.paper, radius = D.radius, border = C.ink, borderWidth = D.border } = opts;
  if (!border) {
    fillRRect(ctx, x, y, w, h, radius, color);
    return;
  }
  fillRRect(ctx, x, y, w, h, radius, border);
  fillRRect(ctx, x + borderWidth, y + borderWidth, w - borderWidth * 2, h - borderWidth * 2, Math.max(0, radius - borderWidth), color);
}

/** 文字。maxWidth 不够时自动缩小字号（最小 60%）。返回实际宽度。 */
export function text(ctx, str, x, y, style = {}) {
  const { size = 14, weight = 400, color = C.ink, align = 'left', baseline = 'middle', maxWidth = 0, serif = false } = style;
  let s = size;
  ctx.font = font(s, weight, serif);
  let w = ctx.measureText(str).width;
  if (maxWidth > 0 && w > maxWidth) {
    s = Math.max(size * 0.6, (size * maxWidth) / w);
    ctx.font = font(s, weight, serif);
    w = ctx.measureText(str).width;
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
  return w;
}

export function measure(ctx, str, size, weight = 400, serif = false) {
  ctx.font = font(size, weight, serif);
  return ctx.measureText(str).width;
}

// 不能出现在行首的标点（避头点）：宁可让它略微超出行宽，也挂在上一行末尾。
const NO_LINE_START = /^[，。、；：！？）」』》,.;:!?)]$/;

/** 按宽度把文字拆成多行（中文逐字、英文数字尽量不断词、标点不出现在行首）。 */
export function wrapLines(ctx, str, maxWidth, size, weight = 400) {
  ctx.font = font(size, weight);
  const lines = [];
  let line = '';
  const tokens = str.match(/[A-Za-z0-9#.:/×÷+−\-()%]+|\s|./g) || [];
  for (const tok of tokens) {
    const next = line + tok;
    if (ctx.measureText(next).width > maxWidth && line && !NO_LINE_START.test(tok)) {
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
  const { size = 14, weight = 400, color = C.inkSoft, lineHeight = 1.5, align = 'left' } = style;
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
  const { size = 14, weight = 400, lineHeight = 1.5 } = style;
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

/** 小标签：细线方角，像印在纸上的分类签。tone: 'ink' | 'seal' | 'soft'。返回宽度。 */
export function tag(ctx, label, x, y, tone = 'ink', align = 'left') {
  const color = tone === 'seal' ? C.seal : tone === 'soft' ? C.inkSoft : C.ink;
  const w = measure(ctx, label, 11) + 12;
  const h = 18;
  const left = align === 'right' ? x - w : x;
  strokeRRect(ctx, left, y, w, h, 3, color, 1);
  text(ctx, label, left + w / 2, y + h / 2 + 0.5, { size: 11, color, align: 'center' });
  return w;
}

/**
 * 朱红印章：方形、留白字、内框线。chars 为一、两或四个字：两个字竖排；
 * 四个字排成 2×2，按行从左到右读，与旁边横排的书名读法一致。
 * rotate 为弧度；alpha 用于盖章动画的淡入。
 */
export function seal(ctx, cx, cy, size, chars, { rotate = 0, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  if (rotate) ctx.rotate(rotate);
  const h = size / 2;
  fillRRect(ctx, -h, -h, size, size, size * 0.1, C.seal);
  const inset = size * 0.08;
  strokeRRect(ctx, -h + inset, -h + inset, size - inset * 2, size - inset * 2, size * 0.05, C.paper, Math.max(1, size * 0.035));
  const list = [...chars];
  const grid = list.length === 4;
  const fs = grid ? size * 0.34 : list.length > 1 ? size * 0.36 : size * 0.56;
  list.forEach((ch, i) => {
    let dx = 0;
    let dy = 0;
    if (grid) {
      dx = ((i % 2) - 0.5) * fs * 1.05;
      dy = (Math.floor(i / 2) - 0.5) * fs * 1.05;
    } else if (list.length > 1) {
      dy = (i - (list.length - 1) / 2) * fs * 1.05;
    }
    text(ctx, ch, dx, dy + fs * 0.04, { size: fs, weight: 700, color: C.paper, align: 'center', serif: true });
  });
  ctx.restore();
}

/** 横向细分隔线。 */
export function rule(ctx, x, y, w, color = C.rule) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, 1);
}
