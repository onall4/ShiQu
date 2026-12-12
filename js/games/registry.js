// 所有已上架的小游戏。首页按此顺序展示。ID 与模式 ID 会作为存储键，发布后不要修改。
import { C } from '../ui/theme.js';
import * as circuit from './circuit/view.js';
import * as codebreaker from './codebreaker/view.js';
import * as memory from './memory/view.js';
import * as schulte from './schulte/view.js';
import * as onestroke from './onestroke/view.js';
import * as twentyfour from './twentyfour/view.js';
import * as queens from './queens/view.js';
import * as shikaku from './shikaku/view.js';
import * as lightsout from './lightsout/view.js';

export const CATEGORIES = [
  { id: 'puzzle', label: '益智', color: C.mint },
  { id: 'decode', label: '解密', color: C.lavender },
  { id: 'casual', label: '休闲', color: C.pink },
  { id: 'focus', label: '专注', color: C.sky },
  { id: 'math', label: '计算', color: C.coral },
];

export function categoryOf(id) {
  return CATEGORIES.find((c) => c.id === id);
}

const m = (id, label, description) => ({ id, label, description });

export const GAMES = [
  {
    id: 'circuit',
    title: '回路',
    tagline: '旋转导线，点亮每一盏灯',
    category: 'puzzle',
    color: C.mint,
    scoreKind: 'timeMs',
    modes: [
      m('size4', '4×4', '入门'),
      m('easy', '5×5', '简单'),
      m('normal', '6×6', '进阶'),
      m('hard', '7×7', '困难'),
      m('size8', '8×8', '烧脑'),
      m('size9', '9×9', '专家'),
      m('size10', '10×10', '大师'),
    ],
    rules: [
      '中央的闪电是电源，每个格子里都是一段导线。',
      '点击格子可将导线顺时针旋转 90°。',
      '让所有导线首尾相接、全部通电（变成黄色）即可过关。',
      '每局电路随机生成，并且只有唯一一种正确接法，可以完全靠推理解开。',
      '卡住时可以用「提示」：每局 3 次，点选一块格子，它会被转到正确方向并锁定。',
      '用时越短成绩越好；使用过提示的对局不计入最佳纪录。',
    ],
    module: circuit,
  },
  {
    id: 'codebreaker',
    title: '密码锁',
    tagline: '根据线索，推理出保险箱密码',
    category: 'decode',
    color: C.lavender,
    scoreKind: 'attempts',
    modes: [
      m('easy', '入门', '3 位 · 数字 1–6 · 不重复'),
      m('lv2', '简单', '4 位 · 数字 1–6 · 不重复'),
      m('lv3', '进阶', '4 位 · 数字 1–8 · 不重复'),
      m('normal', '普通', '4 位 · 数字 0–9 · 不重复'),
      m('lv5', '困难', '5 位 · 数字 0–9 · 不重复'),
      m('lv6', '专家', '6 位 · 数字 0–9 · 不重复'),
      m('hard6', '大师', '6 位 · 数字 0–9 · 可重复'),
    ],
    rules: [
      '保险箱有一个隐藏的数字密码，猜中它就能开锁，不限次数。',
      '点选下方的格子决定填哪一位，输入一组数字后点击「试开」，右侧会出现两个圆点和数字：',
      '绿点「位置对」：有几个数字猜对了，而且位置也对。',
      '黄点「数字对」：有几个数字在密码里，但位置不对。',
      '例如密码是 1 2 3，你猜 1 3 5：1 的位置对，3 在密码里但位置不对，5 不在密码里，所以显示绿点 1、黄点 1。',
      '提示只告诉你数量，不告诉你是哪一位，需要结合多次结果推理。',
      '长按数字键可以把它标记为“已排除”，帮你整理思路。',
      '试开次数越少，成绩越好。',
    ],
    module: codebreaker,
  },
  {
    id: 'memory',
    title: '翻翻乐',
    tagline: '翻开卡牌，找出所有相同的一对',
    category: 'casual',
    color: C.pink,
    scoreKind: 'moves',
    modes: [
      m('easy', '12 张', '轻松 · 6 对卡牌'),
      m('normal', '16 张', '标准 · 8 对卡牌'),
      m('m20', '20 张', '进阶 · 10 对卡牌'),
      m('m24', '24 张', '困难 · 12 对卡牌'),
      m('hard', '30 张', '挑战 · 15 对卡牌'),
      m('m36', '36 张', '大师 · 18 对卡牌'),
    ],
    rules: [
      '每次翻开两张卡牌。',
      '图案相同则配对成功并保持翻开，不同则会自动盖回。',
      '连续配对成功可以触发连击。',
      '找出全部配对即可过关，翻牌步数越少成绩越好。',
    ],
    module: memory,
  },
  {
    id: 'schulte',
    title: '舒尔特方格',
    tagline: '按顺序找出数字，练专注和眼力',
    category: 'focus',
    color: C.sky,
    scoreKind: 'preciseTimeMs',
    modes: [
      m('s3', '3×3', '入门'),
      m('s4', '4×4', '简单'),
      m('s5', '5×5', '标准'),
      m('s6', '6×6', '进阶'),
      m('s7', '7×7', '困难'),
      m('rev', '倒序', '5×5 · 从 25 点到 1'),
      m('shuf', '洗牌', '5×5 · 每点对一个就重新排列'),
    ],
    rules: [
      '方格里打乱排着 1 到 N² 的数字，按从小到大的顺序依次点出来。',
      '顶部「下一个」是该点的数字；点错一次加 1 秒。',
      '「倒序」从最大的数字点到 1；「洗牌」每点对一个，整张表都会重新排列。',
      '用时越短越好。练习时眼睛尽量盯住方格中央，用余光找数字。',
    ],
    module: schulte,
  },
  {
    id: 'onestroke',
    title: '一笔画',
    tagline: '一笔走遍所有格子，不重复不回头',
    category: 'puzzle',
    color: C.lemon,
    scoreKind: 'timeMs',
    modes: [
      m('o4', '4×4', '入门'),
      m('o5', '5×5', '简单'),
      m('o6', '6×6', '进阶'),
      m('o7', '7×7', '困难'),
      m('o8', '8×8', '专家'),
      m('o9', '9×9', '大师'),
    ],
    rules: [
      '从带圆点的起点出发，手指拖动，一笔走遍所有白色格子。',
      '只能上下左右走，每个格子只能经过一次；深色格子是障碍。',
      '往回拖可以退回；点路径上的任意一格，可以从那里重新画。',
      '卡住时可以用「提示」：每局 3 次，点选一个格子，显示路线在这格从哪边来、往哪边去。答案可能不止一种，提示会按同一种固定的走法给出。',
      '每道题都一定有解，用时越短越好；使用过提示的对局不计入最佳纪录。',
    ],
    module: onestroke,
  },
  {
    id: 'twentyfour',
    title: '24点',
    tagline: '四个数字加减乘除，算出 24',
    category: 'math',
    color: C.coral,
    scoreKind: 'timeMs',
    modes: [
      m('t1', '入门', '数字 1–9 · 3 题'),
      m('t2', '简单', '数字 1–10 · 5 题'),
      m('t3', '进阶', '数字 1–13 · 5 题'),
      m('t4', '困难', '数字 1–13 · 5 题 · 解法更少'),
      m('t5', '大师', '数字 1–13 · 3 题 · 必须用到分数'),
    ],
    rules: [
      '每题有 4 个数字，用加、减、乘、除把它们算成 24，每个数字都要用且只能用一次。',
      '点一个数字、点运算符、再点另一个数字，两张牌会合成计算结果；中间结果可以是分数。',
      '算错了可以撤销或重置；实在想不出可以看答案，但这局不计入最佳纪录。',
      '一局有好几题，全部算出的总用时越短越好。',
    ],
    module: twentyfour,
  },
  {
    id: 'queens',
    title: '皇冠',
    tagline: '每行每列每块色区各放一顶，彼此不相邻',
    category: 'decode',
    color: C.lemon,
    scoreKind: 'timeMs',
    modes: [m('q5', '5×5', '入门'), m('q6', '6×6', '简单'), m('q7', '7×7', '进阶'), m('q8', '8×8', '困难'), m('q9', '9×9', '大师')],
    rules: [
      '棋盘被分成了与边长数量相同的彩色区域。',
      '每一行、每一列、每一个彩色区域里，都必须有且只有一顶皇冠。',
      '任意两顶皇冠不能相邻——上下左右和四个斜角都不能挨着。',
      '单击格子或手指拖动在「空白」与「×（排除）」之间切换；双击格子放置皇冠（点击皇冠可取下）。',
      '每道题都有唯一解；卡住时可用「提示」（每局 3 次）揭晓并锁定一格，用过提示不计入最佳纪录。',
    ],
    module: queens,
  },
  {
    id: 'shikaku',
    title: '数方',
    tagline: '按数字大小框出矩形，刚好铺满整张棋盘',
    category: 'math',
    color: C.mint,
    scoreKind: 'timeMs',
    modes: [
      m('sk5', '5×5', '入门'),
      m('sk6', '6×6', '简单'),
      m('sk7', '7×7', '进阶'),
      m('sk8', '8×8', '困难'),
      m('sk9', '9×9', '专家'),
      m('sk10', '10×10', '大师'),
    ],
    rules: [
      '把整个棋盘划分成若干互不重叠的矩形（或正方形）。',
      '每个矩形里必须恰好包含一个数字，且矩形占用的格子总数等于这个数字。',
      '手指在空白处拖动即可框出矩形；不能与已有矩形重叠，点击已有矩形可将其清除。',
      '每道题都有唯一解；每局可用 3 次「提示」直接锁定某一格所属的正确矩形，用过提示不计入最佳纪录。',
    ],
    module: shikaku,
  },
  {
    id: 'lightsout',
    title: '电灯',
    tagline: '牵一发动全身，点亮每一盏电灯',
    category: 'casual',
    color: C.sky,
    scoreKind: 'moves',
    modes: [
      m('lo3', '3×3', '入门 · 最少 2–3 步'),
      m('lo4e', '4×4 简', '简单 · 最少 3–4 步'),
      m('lo4', '4×4', '标准 · 最少 5–7 步'),
      m('lo5e', '5×5 简', '进阶 · 最少 5–7 步'),
      m('lo5', '5×5', '困难 · 最少 8–12 步'),
      m('lo6', '6×6', '大师 · 最少 10–16 步'),
    ],
    rules: [
      '点击任意一格，会同时切换它自己与上下左右相邻格的电灯开关（灭变亮、亮变灭）。',
      '把棋盘上所有电灯全部点亮即可过关，步数越少成绩越好。',
      '每局初始局面都保证有解；卡住时可用「提示」（每局 3 次）标出当前最少步数解法中的一步，用过提示不计入最佳纪录。',
    ],
    module: lightsout,
  },
].map((g) => ({ seedVersion: 1, ...g }));

export function modeById(game, id) {
  return game.modes.find((mm) => mm.id === id) || game.modes[0];
}
