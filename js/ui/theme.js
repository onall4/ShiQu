// 设计令牌：奶油底 + 墨线描边 + 实色偏移阴影，与 Flutter 版一致。

export const C = {
  cream: '#FFF4E4',
  creamDeep: '#F7E6CC',
  paper: '#FFFFFF',
  ink: '#221D33',
  inkSoft: '#6E6680',
  inkFaint: '#B9B1C4',
  mint: '#7FDDB8',
  lemon: '#FFD84D',
  coral: '#FF8E72',
  lavender: '#B9A3FF',
  sky: '#7CCBFF',
  pink: '#FFA6C9',
  board: '#2B2541',
  boardCell: '#362F50',
};

export const D = {
  border: 2.5,
  radius: 18,
  radiusSm: 12,
  shadow: 4,
};

export const VERSION = '0.1.0';

/** 字体：微信小游戏里只用 normal/bold 两档最稳妥。 */
export function font(size, weight = 500) {
  return `${weight >= 700 ? 'bold' : 'normal'} ${size}px sans-serif`;
}

/** 常用文字样式（对应 Flutter 的 AppText）。 */
export const T = {
  display: { size: 30, weight: 900, color: C.ink },
  title: { size: 20, weight: 900, color: C.ink },
  subtitle: { size: 15, weight: 800, color: C.ink },
  body: { size: 14, weight: 500, color: C.inkSoft },
  caption: { size: 12, weight: 700, color: C.inkSoft },
  number: { size: 22, weight: 900, color: C.ink },
};

/** 按比例混合两个 #RRGGBB 颜色。 */
export function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (p, s) => (p >> s) & 255;
  const m = (s) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t);
  return `#${((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1)}`;
}

/** #RRGGBB → rgba(...) */
export function alpha(hex, a) {
  const p = parseInt(hex.slice(1), 16);
  return `rgba(${(p >> 16) & 255},${(p >> 8) & 255},${p & 255},${a})`;
}
