// 各游戏画面共用的布局与工具。
import { C, T } from '../ui/theme.js';
import { text, wrapLines } from '../ui/draw.js';
import { statBar, hintButton, PILL_H } from '../ui/widgets.js';
import { formatDuration } from '../core/score.js';

export const STAT_H = PILL_H + 3;

/** 标准布局：顶部数据条、中间正方形棋盘、底部操作行。 */
export function standardLayout(x, y, w, h, bottomH = 43) {
  const boardTop = y + STAT_H + 16;
  const boardBottom = y + h - bottomH - 12;
  const avail = Math.max(60, boardBottom - boardTop);
  const side = Math.min(w, avail);
  return {
    statY: y,
    board: { x: x + (w - side) / 2, y: boardTop + (avail - side) / 2, side },
    bottomY: y + h - bottomH,
  };
}

/** 用时数据块的值。 */
export function clockItem(clock, format = formatDuration, extraMs = 0) {
  return { icon: 'timer', label: '用时', value: format(clock.elapsedMs + extraMs) };
}

export function drawStats(ctx, x, y, w, items) {
  statBar(ctx, x, y, w, items);
}

/** 底部：提示按钮 + 状态文字。 */
export function hintRow(ctx, ui, x, y, w, { left, picking, enabled, onTap, status }) {
  const bw = hintButton(ctx, ui, 'hint', x, y, { left, picking, enabled, onTap });
  statusText(ctx, status, x + bw + 12, y + 20, w - bw - 12, picking);
}

export function statusText(ctx, s, x, cy, w, strong = false) {
  const lines = wrapLines(ctx, s, w, 12, 700).slice(0, 2);
  const lh = 15;
  const top = cy - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => text(ctx, l, x, top + i * lh, { ...T.caption, color: strong ? C.ink : C.inkSoft }));
}

/** 方格坐标 → 下标（不在棋盘内返回 -1）。 */
export function cellAt(lx, ly, side, n, pad = 0, gap = 0) {
  const inner = side - pad * 2;
  const cell = (inner - gap * (n - 1)) / n;
  const c = Math.floor((lx - pad) / (cell + gap));
  const r = Math.floor((ly - pad) / (cell + gap));
  if (c < 0 || r < 0 || c >= n || r >= n) return -1;
  return r * n + c;
}

/** 方格几何：返回 { cell, pos(i) → {x, y} }。 */
export function grid(bx, by, side, n, pad, gap) {
  const inner = side - pad * 2;
  const cell = (inner - gap * (n - 1)) / n;
  return {
    cell,
    pos(i) {
      const r = Math.floor(i / n);
      const c = i % n;
      return { x: bx + pad + c * (cell + gap), y: by + pad + r * (cell + gap) };
    },
  };
}
