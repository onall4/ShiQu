// 所有已上架的小游戏。首页按此顺序展示。ID 与模式 ID 会作为存储键，发布后不要修改。
import * as circuit from './circuit/view.js';
import * as codebreaker from './codebreaker/view.js';
import * as memory from './memory/view.js';
import * as schulte from './schulte/view.js';
import * as onestroke from './onestroke/view.js';
import * as twentyfour from './twentyfour/view.js';
import * as queens from './queens/view.js';
import * as shikaku from './shikaku/view.js';
import * as lightsout from './lightsout/view.js';

// 分类：首页按此筛选。颜色不再区分分类，只保留 id 与名称。
export const CATEGORIES = [
  { id: 'puzzle', label: '益智' },
  { id: 'decode', label: '解密' },
  { id: 'casual', label: '休闲' },
  { id: 'focus', label: '专注' },
  { id: 'math', label: '计算' },
];

export function categoryOf(id) {
  return CATEGORIES.find((c) => c.id === id);
}

const m = (id, label, description) => ({ id, label, description });

export const GAMES = [
  {
    id: 'circuit',
    title: '回路',
    tagline: '转导线，接通整块电路',
    category: 'puzzle',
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
      '点格子，导线顺时针转 90°。',
      '从中央的闪电出发，让所有导线首尾相接、全部通电（变黄）就过关。',
      '每局只有一种接法，可以完全靠推理解开。',
      '提示每局 3 次：点一块格子，把它转到正确方向并锁定。用过提示的对局不计最佳。',
    ],
    module: circuit,
  },
  {
    id: 'codebreaker',
    title: '密码锁',
    tagline: '猜一次，得一条线索',
    category: 'decode',
    scoreKind: 'attempts',
    modes: [
      m('easy', '入门', '3 位 · 数字 1–6 · 不重复'),
      m('lv2', '简单', '4 位 · 数字 1–6 · 不重复'),
      m('lv3', '普通', '4 位 · 数字 1–8 · 不重复'),
      m('normal', '进阶', '4 位 · 数字 0–9 · 不重复'),
      m('lv5', '困难', '5 位 · 数字 0–9 · 不重复'),
      m('lv6', '专家', '6 位 · 数字 0–9 · 不重复'),
      m('hard6', '大师', '6 位 · 数字 0–9 · 可重复'),
    ],
    rules: [
      '猜出隐藏的数字密码，次数不限，越少越好。',
      '点下方的格子选位置，输入数字后点「试开」。',
      '● 位置对：数字对、位置也对的个数。○ 数字对：数字在密码里、但位置不对的个数。',
      '例：密码 1 2 3，猜 1 3 5，得 ● 1、○ 1。线索只给个数，不说是哪一位。',
      '长按数字键可以标成「已排除」。',
    ],
    module: codebreaker,
  },
  {
    id: 'memory',
    title: '翻翻乐',
    tagline: '记住每张牌的位置',
    category: 'casual',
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
      '每次翻两张，相同就留下，不同会自动盖回。',
      '连续配对算连击。',
      '全部配完过关，翻牌步数越少越好。',
    ],
    module: memory,
  },
  {
    id: 'schulte',
    title: '舒尔特方格',
    tagline: '从 1 点到最后一个',
    category: 'focus',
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
      '按从小到大的顺序点出所有数字，点错一次加 1 秒。',
      '「倒序」从最大点到 1；「洗牌」每点对一个，整张表重新排列。',
      '练习时盯住中央，用余光找数字。',
    ],
    module: schulte,
  },
  {
    id: 'onestroke',
    title: '一笔画',
    tagline: '不抬手，走完所有格子',
    category: 'puzzle',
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
      '从圆点出发，拖动手指走遍所有空白格，每格只经过一次；深色格是障碍。',
      '往回拖可以退回；点路径上任意一格，从那里重画。',
      '提示每局 3 次：点一格，显示路线在这格的来去方向。答案可能不止一种，提示按其中固定的一种给出。用过提示的对局不计最佳。',
    ],
    module: onestroke,
  },
  {
    id: 'twentyfour',
    title: '24点',
    tagline: '四个数，算出 24',
    category: 'math',
    scoreKind: 'timeMs',
    modes: [
      m('t1', '入门', '数字 1–9 · 3 题'),
      m('t2', '简单', '数字 1–10 · 5 题'),
      m('t3', '进阶', '数字 1–13 · 5 题'),
      m('t4', '困难', '数字 1–13 · 5 题 · 解法更少'),
      m('t5', '大师', '数字 1–13 · 3 题 · 必须用到分数'),
    ],
    rules: [
      '四个数字各用一次，加减乘除算出 24；中间结果可以是分数。',
      '点数字、点运算符、再点另一个数字，两张合成一张。',
      '可以撤销、重置，也可以看答案，但看过答案的对局不计最佳。',
      '一局有几道题，总用时越短越好。',
    ],
    module: twentyfour,
  },
  {
    id: 'queens',
    title: '皇冠',
    tagline: '每行每列每色区，各放一顶',
    category: 'decode',
    scoreKind: 'timeMs',
    modes: [m('q5', '5×5', '入门'), m('q6', '6×6', '简单'), m('q7', '7×7', '进阶'), m('q8', '8×8', '困难'), m('q9', '9×9', '大师')],
    rules: [
      '每行、每列、每块色区，都恰好放一顶皇冠。',
      '任意两顶皇冠不能挨着，斜角也不行。',
      '单击或拖动标 ×，双击放皇冠，点皇冠取下。',
      '每题唯一解。提示每局 3 次，揭晓并锁定一格；用过提示的对局不计最佳。',
    ],
    module: queens,
  },
  {
    id: 'shikaku',
    title: '数方',
    tagline: '数字几，矩形就占几格',
    category: 'math',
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
      '把棋盘切成矩形，每块恰好含一个数字，面积等于这个数字。',
      '在空白处拖动框出矩形；点已有矩形清除。',
      '每题唯一解。提示每局 3 次，锁定某格所属的矩形；用过提示的对局不计最佳。',
    ],
    module: shikaku,
  },
  {
    id: 'lightsout',
    title: '电灯',
    tagline: '按一下，十字一起翻',
    category: 'casual',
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
      '点一格，它和上下左右四格一起切换亮灭。',
      '全部点亮过关，步数越少越好。',
      '每局都有解。提示每局 3 次，标出最短解法里的一步；用过提示的对局不计最佳。',
    ],
    module: lightsout,
  },
].map((g) => ({ seedVersion: 1, ...g }));

export function modeById(game, id) {
  return game.modes.find((mm) => mm.id === id) || game.modes[0];
}
