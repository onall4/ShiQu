// 常用组件：可按压的粗描边按钮、图标按钮、文字按钮、数据块、提示按钮。
import { C, D, mix, T } from './theme.js';
import { chunky, text, measure, fillRRect } from './draw.js';
import { icon } from './icons.js';

/**
 * 可按压的盒子。总占高 = h + shadow（预留阴影空间，按下时下沉）。
 * content(ctx, x, y, w, h) 在盒子内容区绘制（已计入下沉）。
 */
export function pressable(ctx, ui, id, x, y, w, h, opts, content) {
  const { color = C.paper, radius = D.radius, shadow = D.shadow, enabled = true, onTap, onLongPress, borderWidth } = opts;
  const active = enabled && (onTap || onLongPress);
  const pressed = active ? ui.region(id, x, y, w, h + shadow, { onTap, onLongPress }) : false;
  const by = chunky(ctx, x, y, w, h, {
    color: enabled ? color : mix(color, C.creamDeep, 0.6),
    radius,
    shadow: pressed || !enabled ? 0 : shadow,
    border: enabled ? C.ink : C.inkFaint,
    borderWidth,
    pressed: pressed,
  });
  if (!enabled && shadow > 0 && !pressed) {
    // 禁用时没有阴影，但位置不变
  }
  if (content) content(ctx, x, by, w, h, pressed);
  return pressed;
}

/** 方形图标按钮（44×44，阴影 3）。 */
export function iconButton(ctx, ui, id, x, y, name, onTap, opts = {}) {
  const { color = C.paper, size = 44, enabled = true } = opts;
  pressable(ctx, ui, id, x, y, size, size, { color, radius: D.radiusSm, shadow: 3, onTap, enabled }, (c, bx, by) => {
    icon(c, name, bx + size / 2, by + size / 2, size * 0.5, enabled ? C.ink : C.inkFaint);
  });
  return size + 3;
}

export const BUTTON_H = 48;

/** 文字按钮（可带图标）。返回总高度（含阴影）。 */
export function button(ctx, ui, id, x, y, w, label, onTap, opts = {}) {
  const { color = C.lemon, iconName = null, enabled = true, h = BUTTON_H, size = 15 } = opts;
  pressable(ctx, ui, id, x, y, w, h, { color, radius: 16, onTap, enabled }, (c, bx, by) => {
    const tw = measure(c, label, size, 800);
    const iw = iconName ? 28 : 0;
    const left = bx + (w - tw - iw) / 2;
    if (iconName) icon(c, iconName, left + 10, by + h / 2, 20, enabled ? C.ink : C.inkFaint);
    text(c, label, left + iw, by + h / 2 + 0.5, { size, weight: 800, color: enabled ? C.ink : C.inkFaint, maxWidth: w - 16 - iw });
  });
  return h + D.shadow;
}

/** 文字按钮的自然宽度。 */
export function buttonWidth(ctx, label, iconName) {
  return measure(ctx, label, 15, 800) + 40 + (iconName ? 28 : 0);
}

export const PILL_H = 48;

/** 抬头数据块，如“用时 01:23”。高 PILL_H，阴影 3。 */
export function statPill(ctx, x, y, w, iconName, label, value, color = C.paper) {
  chunky(ctx, x, y, w, PILL_H, { color, radius: 14, shadow: 3 });
  const pad = 12;
  icon(ctx, iconName, x + pad + 9, y + PILL_H / 2, 18, C.ink);
  const tx = x + pad + 24;
  const maxW = w - (tx - x) - 8;
  text(ctx, label, tx, y + 15, { size: 10, weight: 700, color: C.inkSoft, maxWidth: maxW });
  text(ctx, value, tx, y + 32, { size: 16, weight: 900, color: C.ink, maxWidth: maxW });
}

/** 一行等宽数据块。items: [{icon, label, value, color?}] */
export function statBar(ctx, x, y, w, items) {
  const gap = 10;
  const iw = (w - gap * (items.length - 1)) / items.length;
  items.forEach((it, i) => statPill(ctx, x + i * (iw + gap), y, iw, it.icon, it.label, it.value, it.color));
  return PILL_H + 3;
}

/** 提示按钮：显示剩余次数；选格子期间变成「取消」。返回宽度。 */
export function hintButton(ctx, ui, id, x, y, { left, picking, enabled, onTap, align = 'left' }) {
  const label = picking ? '取消' : `提示 ${left}`;
  const w = measure(ctx, label, 14, 800) + 14 * 2 + 24;
  const h = 40;
  const bx0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  pressable(ctx, ui, id, bx0, y, w, h, { color: picking ? C.lemon : C.paper, radius: 14, shadow: 3, onTap, enabled }, (c, bx, by) => {
    const col = enabled ? C.ink : C.inkFaint;
    icon(c, picking ? 'close' : 'bulb', bx + 14 + 9, by + h / 2, 18, col);
    text(c, label, bx + 14 + 24, by + h / 2 + 0.5, { size: 14, weight: 800, color: col });
  });
  return w;
}

/** 小号文字按钮（如「撤销」「重置」），高 40。返回宽度。 */
export function smallButton(ctx, ui, id, x, y, label, iconName, onTap, opts = {}) {
  const { enabled = true, color = C.paper, align = 'left', w: fixedW } = opts;
  const w = fixedW || measure(ctx, label, 14, 800) + 28 + (iconName ? 24 : 0);
  const h = 40;
  const bx0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  pressable(ctx, ui, id, bx0, y, w, h, { color, radius: 14, shadow: 3, onTap, enabled }, (c, bx, by) => {
    const col = enabled ? C.ink : C.inkFaint;
    const tw = measure(c, label, 14, 800);
    const start = bx + (w - tw - (iconName ? 24 : 0)) / 2;
    if (iconName) icon(c, iconName, start + 9, by + h / 2, 18, col);
    text(c, label, start + (iconName ? 24 : 0), by + h / 2 + 0.5, { size: 14, weight: 800, color: col });
  });
  return w;
}

/** 开关（设置页）。 */
export function toggleSwitch(ctx, x, y, on) {
  const w = 52;
  const h = 30;
  fillRRect(ctx, x, y, w, h, h / 2, C.ink);
  fillRRect(ctx, x + 2, y + 2, w - 4, h - 4, h / 2 - 2, on ? C.mint : C.paper);
  const r = on ? 11 : 8;
  const cx = on ? x + w - 15 : x + 15;
  ctx.beginPath();
  ctx.arc(cx, y + h / 2, r, 0, Math.PI * 2);
  ctx.fillStyle = on ? C.paper : C.ink;
  ctx.fill();
  if (on) {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export { T };
