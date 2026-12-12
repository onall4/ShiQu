// 设计令牌：「谜题小册」——纸、墨，和一枚朱红印章。
// 朱红是唯一的强调色，只留给「当前」「完成」「新纪录」这类需要一眼看到的东西。

export const C = {
  // 纸与墨
  cream: '#F3EEE4', // 页面底色（纸）
  creamDeep: '#E7DFCF', // 凹下去的纸：空位、槽、未选中
  paper: '#FBF8F2', // 浮起来的纸：可点的面
  ink: '#1F1C19',
  inkSoft: '#6B645B',
  inkFaint: '#B4AB9D',
  rule: '#D6CDBC', // 分隔线
  seal: '#C23B22', // 朱红

  // 棋盘功能色：降了饱和度的印刷油墨，只在棋盘里区分状态
  mint: '#8DBFA3',
  lemon: '#E5B53A',
  coral: '#D9734E',
  lavender: '#A99CC9',
  sky: '#7FA9C9',
  pink: '#D99AA6',
  board: '#28241F',
  boardCell: '#38332C',
  boardEdge: '#524A40', // 深色棋盘上的未激活描边
  boardMute: '#7D7366', // 深色棋盘上的未激活图形
};

/** 色区底色：淡印刷色，皇冠的色区、数方的矩形共用；彼此要分得清，又不抢棋子的戏。 */
export const TINTS = ['#F1DC9C', '#BFD8C4', '#BCD2E3', '#D3CBE3', '#EBC6CC', '#EDC1A9', '#D2DDA9', '#B9D9D6', '#EED2A8', '#DCC5DE'];

export const D = {
  border: 1.5,
  radius: 10,
  radiusSm: 8,
};

export const VERSION = '0.1.0';

// 标题用宋体，其余用系统无衬线。没有宋体的设备会回落到 serif。
const SERIF = "'Songti SC','Source Han Serif SC','Source Han Serif SC Heavy','Noto Serif CJK SC','Noto Serif SC','STSong',serif";
const SANS = 'sans-serif';

/** 字体：微信小游戏里只用 normal/bold 两档最稳妥，所以层级主要靠字体、字号和颜色。 */
export function font(size, weight = 400, serif = false) {
  return `${weight >= 700 ? 'bold' : 'normal'} ${size}px ${serif ? SERIF : SANS}`;
}

/** 常用文字样式。粗体只给标题和数字。 */
export const T = {
  display: { size: 30, weight: 700, color: C.ink, serif: true },
  title: { size: 20, weight: 700, color: C.ink, serif: true },
  subtitle: { size: 15, weight: 400, color: C.ink },
  body: { size: 14, weight: 400, color: C.inkSoft },
  caption: { size: 12, weight: 400, color: C.inkSoft },
  number: { size: 22, weight: 700, color: C.ink },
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
