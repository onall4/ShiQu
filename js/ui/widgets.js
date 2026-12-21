// 常用组件：可按压的面板、图标按钮、文字按钮、数据行、提示按钮、开关。
import { C, D, mix } from './theme.js';
import { panel, text, measure, fillRRect, circle } from './draw.js';
import { icon } from './icons.js';

function isDark(hex) {
  const p = parseInt(hex.slice(1), 16);
  return ((p >> 16) & 255) * 0.3 + ((p >> 8) & 255) * 0.59 + (p & 255) * 0.11 < 128;
}

/** 按下时的填色：浅色压暗一点，深色提亮一点。 */
function pressedFill(color) {
  return isDark(color) ? mix(color, C.paper, 0.18) : mix(color, C.ink, 0.08);
}

/**
 * 可按压的面板。按下时只改变填色，不位移。
 * content(ctx, x, y, w, h, pressed) 在面板内容区绘制。
 */
export function pressable(ctx, ui, id, x, y, w, h, opts, content) {
  const { color = C.paper, radius = D.radius, enabled = true, onTap, onLongPress, border = C.ink, borderWidth } = opts;
  const active = enabled && (onTap || onLongPress);
  const pressed = active ? ui.region(id, x, y, w, h, { onTap, onLongPress }) : false;
  const fill = !enabled ? mix(color, C.creamDeep, 0.6) : pressed ? pressedFill(color) : color;
  panel(ctx, x, y, w, h, { color: fill, radius, border: border && (enabled ? border : C.inkFaint), borderWidth });
  if (content) content(ctx, x, y, w, h, pressed);
  return pressed;
}

/** 图标按钮：不加框，按下时垫一个浅圆。tone 为 'seal' 时图标用朱红。返回占宽。 */
export function iconButton(ctx, ui, id, x, y, name, onTap, opts = {}) {
  const { size = 44, enabled = true, tone = 'ink' } = opts;
  const pressed = enabled ? ui.region(id, x, y, size, size, { onTap }) : false;
  if (pressed) circle(ctx, x + size / 2, y + size / 2, size * 0.44, C.creamDeep);
  const color = !enabled ? C.inkFaint : tone === 'seal' ? C.seal : C.ink;
  icon(ctx, name, x + size / 2, y + size / 2, size * 0.5, color);
  return size;
}

export const BUTTON_H = 48;

// 按钮变体：[底色, 字色, 描边]
const VARIANTS = {
  primary: [C.ink, C.paper, C.ink],
  secondary: [C.paper, C.ink, C.ink],
  danger: [C.paper, C.seal, C.seal],
};

/** 文字按钮（可带图标）。variant: primary | secondary | danger。返回高度。 */
export function button(ctx, ui, id, x, y, w, label, onTap, opts = {}) {
  const { variant = 'primary', iconName = null, enabled = true, h = BUTTON_H, size = 15 } = opts;
  const [bg, fg, border] = enabled ? VARIANTS[variant] : [C.creamDeep, C.inkFaint, C.inkFaint];
  pressable(ctx, ui, id, x, y, w, h, { color: bg, border, radius: D.radiusSm, onTap, enabled }, (c, bx, by) => {
    const weight = variant === 'primary' ? 700 : 400;
    const tw = measure(c, label, size, weight);
    const iw = iconName ? 26 : 0;
    const left = bx + (w - tw - iw) / 2;
    if (iconName) icon(c, iconName, left + 9, by + h / 2, 18, fg);
    text(c, label, left + iw, by + h / 2 + 0.5, { size, weight, color: fg, maxWidth: w - 16 - iw });
  });
  return h;
}

export const STAT_H = 40;

/**
 * 一行数据：小字标签在上、数字在下，列之间用细竖线隔开。
 * items: [{ label, value, accent? }]，accent 为真时数字用朱红。
 */
export function statBar(ctx, x, y, w, items) {
  const cw = w / items.length;
  items.forEach((it, i) => {
    const cx = x + i * cw;
    if (i > 0) {
      ctx.fillStyle = C.rule;
      ctx.fillRect(cx, y + 4, 1, STAT_H - 8);
    }
    const tx = i === 0 ? cx : cx + 14;
    const maxWidth = cw - (i === 0 ? 8 : 20);
    text(ctx, it.label, tx, y + 9, { size: 11, color: C.inkSoft, maxWidth });
    text(ctx, it.value, tx, y + 29, { size: 18, weight: 700, color: it.accent ? C.seal : C.ink, maxWidth });
  });
  return STAT_H;
}

const SMALL_H = 40;

/** 提示按钮：显示剩余次数；选格子期间变成「取消」。返回宽度。 */
export function hintButton(ctx, ui, id, x, y, { left, picking, enabled, onTap, align = 'left' }) {
  const label = picking ? '取消' : `提示 ${left}`;
  const w = measure(ctx, label, 14) + 14 * 2 + 22;
  const bx0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  const bg = picking ? C.ink : C.paper;
  pressable(ctx, ui, id, bx0, y, w, SMALL_H, { color: bg, radius: D.radiusSm, onTap, enabled }, (c, bx, by) => {
    const col = !enabled ? C.inkFaint : picking ? C.paper : C.ink;
    icon(c, picking ? 'close' : 'bulb', bx + 14 + 8, by + SMALL_H / 2, 16, col);
    text(c, label, bx + 14 + 22, by + SMALL_H / 2 + 0.5, { size: 14, color: col });
  });
  return w;
}

/** 小号文字按钮（如「撤销」「重置」），高 40。返回宽度。 */
export function smallButton(ctx, ui, id, x, y, label, iconName, onTap, opts = {}) {
  const { enabled = true, align = 'left', w: fixedW } = opts;
  const w = fixedW || measure(ctx, label, 14) + 28 + (iconName ? 22 : 0);
  const bx0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  pressable(ctx, ui, id, bx0, y, w, SMALL_H, { color: C.paper, radius: D.radiusSm, onTap, enabled }, (c, bx, by) => {
    const col = enabled ? C.ink : C.inkFaint;
    const tw = measure(c, label, 14);
    const start = bx + (w - tw - (iconName ? 22 : 0)) / 2;
    if (iconName) icon(c, iconName, start + 8, by + SMALL_H / 2, 16, col);
    text(c, label, start + (iconName ? 22 : 0), by + SMALL_H / 2 + 0.5, { size: 14, color: col });
  });
  return w;
}

/** 开关（设置页）。 */
export function toggleSwitch(ctx, x, y, on) {
  const w = 46;
  const h = 26;
  if (on) {
    fillRRect(ctx, x, y, w, h, h / 2, C.ink);
  } else {
    fillRRect(ctx, x, y, w, h, h / 2, C.inkFaint);
    fillRRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, h / 2 - 1.5, C.creamDeep);
  }
  circle(ctx, on ? x + w - h / 2 : x + h / 2, y + h / 2, h / 2 - 4, on ? C.paper : C.inkSoft);
}
