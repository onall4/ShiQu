// 24点逻辑，移植自 lib/games/twentyfour/twentyfour_logic.dart。
import { MathRandom, shuffleWith } from '../../core/seed.js';

function gcd(a, b) {
  while (b !== 0) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a === 0 ? 1 : a;
}

/** 分数，总是约到最简、分母为正。 */
export class Fraction {
  constructor(numerator, denominator = 1) {
    if (denominator === 0) throw new Error('分母不能为 0');
    if (denominator < 0) {
      numerator = -numerator;
      denominator = -denominator;
    }
    const g = gcd(Math.abs(numerator), denominator);
    this.n = Math.trunc(numerator / g) + 0;
    this.d = Math.trunc(denominator / g);
  }

  static parse(s) {
    const parts = String(s).split('/');
    return new Fraction(parseInt(parts[0], 10), parts.length > 1 ? parseInt(parts[1], 10) : 1);
  }

  get isInteger() {
    return this.d === 1;
  }
  add(o) {
    return new Fraction(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o) {
    return new Fraction(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  mul(o) {
    return new Fraction(this.n * o.n, this.d * o.d);
  }
  /** 除以 o；除数为 0 时返回 null。 */
  div(o) {
    return o.n === 0 ? null : new Fraction(this.n * o.d, this.d * o.n);
  }
  equalsInt(v) {
    return this.d === 1 && this.n === v;
  }
  toString() {
    return this.d === 1 ? `${this.n}` : `${this.n}/${this.d}`;
  }
}

export const OPS = [
  { id: 'add', symbol: '+' },
  { id: 'sub', symbol: '−' },
  { id: 'mul', symbol: '×' },
  { id: 'div', symbol: '÷' },
];

export function applyOp(op, a, b) {
  switch (op) {
    case 'add':
      return a.add(b);
    case 'sub':
      return a.sub(b);
    case 'mul':
      return a.mul(b);
    default:
      return a.div(b);
  }
}

export const LEVELS = {
  beginner: { id: 'beginner', maxNumber: 9, puzzles: 3 },
  easy: { id: 'easy', maxNumber: 10, puzzles: 5 },
  medium: { id: 'medium', maxNumber: 13, puzzles: 5 },
  hard: { id: 'hard', maxNumber: 13, puzzles: 5 },
  master: { id: 'master', maxNumber: 13, puzzles: 3 },
};

export function levelFor(modeId) {
  switch (modeId) {
    case 't1':
      return LEVELS.beginner;
    case 't2':
      return LEVELS.easy;
    case 't4':
      return LEVELS.hard;
    case 't5':
      return LEVELS.master;
    default:
      return LEVELS.medium;
  }
}

function accepts(level, s) {
  if (s.solutions <= 0) return false;
  switch (level.id) {
    case 'beginner':
      return !s.needsDivision && s.solutions >= 40;
    case 'easy':
      return !s.needsDivision && s.solutions >= 8;
    case 'medium':
      return !s.needsFraction;
    case 'hard':
      return !s.needsFraction && (s.needsDivision || s.solutions <= 6);
    default:
      return s.needsFraction;
  }
}

export const GOAL = 24;

/** 统计 numbers 能怎样算出 24。 */
export function analyze(numbers) {
  let count = 0;
  let noDiv = false;
  let anyInt = false;
  const search = (items) => {
    if (items.length === 1) {
      const [v, usesDiv, allInt] = items[0];
      if (!v.equalsInt(GOAL)) return;
      count++;
      if (allInt) anyInt = true;
      if (!usesDiv) noDiv = true;
      return;
    }
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const rest = items.filter((_, k) => k !== i && k !== j);
        const [a, da, ia] = items[i];
        const [b, db, ib] = items[j];
        const push = (v, div) => {
          if (v == null) return;
          search([...rest, [v, da || db || div, ia && ib && v.isInteger]]);
        };
        push(a.add(b), false);
        push(a.mul(b), false);
        push(a.sub(b), false);
        push(b.sub(a), false);
        push(a.div(b), true);
        push(b.div(a), true);
      }
    }
  };
  search(numbers.map((n) => [new Fraction(n), false, true]));
  return {
    solutions: count,
    needsDivision: count > 0 && !noDiv,
    needsFraction: count > 0 && !anyInt,
  };
}

/** 列出算出 24 的全部写法 {expression, usesDivision, fractional}。 */
export function solutions(numbers) {
  const found = new Map();
  const search = (items) => {
    if (items.length === 1) {
      const [v, expr, , div, frac] = items[0];
      if (v.equalsInt(GOAL) && !found.has(expr)) {
        found.set(expr, { expression: expr, usesDivision: div, fractional: frac });
      }
      return;
    }
    for (let i = 0; i < items.length; i++) {
      for (let j = 0; j < items.length; j++) {
        if (i === j) continue;
        const rest = items.filter((_, k) => k !== i && k !== j);
        const [a, ea, pa, da, fa] = items[i];
        const [b, eb, pb, db, fb] = items[j];
        for (const op of OPS) {
          if ((op.id === 'add' || op.id === 'mul') && i > j) continue;
          const v = applyOp(op.id, a, b);
          if (v == null) continue;
          let l;
          let r;
          let p;
          switch (op.id) {
            case 'add':
              l = ea;
              r = eb;
              p = 1;
              break;
            case 'sub':
              l = ea;
              r = pb <= 1 ? `(${eb})` : eb;
              p = 1;
              break;
            case 'mul':
              l = pa <= 1 ? `(${ea})` : ea;
              r = pb <= 1 ? `(${eb})` : eb;
              p = 2;
              break;
            default:
              l = pa <= 1 ? `(${ea})` : ea;
              r = pb <= 2 ? `(${eb})` : eb;
              p = 2;
          }
          search([...rest, [v, `${l} ${op.symbol} ${r}`, p, da || db || op.id === 'div', fa || fb || !v.isInteger]]);
        }
      }
    }
  };
  search(numbers.map((n) => [new Fraction(n), `${n}`, 3, false, false]));
  return [...found.values()];
}

/** 最容易理解的一种写法：优先不经过分数、不用除法、写法最短。 */
export function bestSolution(numbers) {
  let best = null;
  const score = (s) => (s.fractional ? 1000 : 0) + (s.usesDivision ? 100 : 0) + s.expression.length;
  for (const s of solutions(numbers)) {
    if (best == null || score(s) < score(best)) best = s;
  }
  return best;
}

/** 1–13 中所有“必须经过分数才能算出 24”的组合。 */
export const FRACTION_ONLY_SETS = [
  [1, 3, 4, 6], [1, 4, 5, 6], [1, 5, 5, 5], [1, 6, 6, 8],
  [1, 8, 12, 12], [2, 2, 11, 11], [2, 2, 13, 13], [2, 3, 5, 12],
  [2, 4, 10, 10], [2, 5, 5, 10], [2, 7, 7, 10], [3, 3, 7, 7],
  [3, 3, 8, 8], [4, 4, 7, 7], [5, 5, 7, 11], [5, 7, 7, 11],
];

export function generatePuzzles(level, random) {
  const puzzles = [];
  const seen = new Set();
  while (puzzles.length < level.puzzles) {
    let numbers;
    if (level.id === 'master') {
      numbers = FRACTION_ONLY_SETS[random.nextInt(FRACTION_ONLY_SETS.length)].slice();
      shuffleWith(numbers, random);
    } else {
      numbers = [];
      for (let i = 0; i < 4; i++) numbers.push(1 + random.nextInt(level.maxNumber));
    }
    const key = numbers
      .slice()
      .sort((a, b) => a - b)
      .join(',');
    if (seen.has(key)) continue;
    if (!accepts(level, analyze(numbers))) continue;
    seen.add(key);
    puzzles.push(numbers);
  }
  return puzzles;
}

export class TwentyFourGame {
  constructor(level, random, puzzles) {
    this.level = level;
    this.puzzles = puzzles || generatePuzzles(level, random || new MathRandom());
    this._index = 0;
    this._slots = [];
    this._undo = [];
    this._revealed = new Set();
    if (!puzzles || random !== 'restore') this._loadPuzzle();
  }

  static fromJson(level, json) {
    const puzzles = json.puzzles.map((p) => p.slice());
    if (puzzles.length !== level.puzzles || puzzles.some((p) => p.length !== 4)) {
      throw new Error('24点存档与当前模式不匹配');
    }
    const parseSlots = (raw) => raw.map((s) => (s == null ? null : Fraction.parse(s)));
    const g = new TwentyFourGame(level, 'restore', puzzles);
    g._index = json.index;
    if (g._index < 0 || g._index > puzzles.length) throw new Error('24点存档进度不合法');
    for (const i of json.revealed || []) g._revealed.add(i);
    if (!g.completed) {
      g._slots = parseSlots(json.slots);
      if (g._slots.length !== 4) throw new Error('24点存档不合法');
      for (const u of json.undo || []) g._undo.push(parseSlots(u));
    }
    return g;
  }

  toJson() {
    return {
      puzzles: this.puzzles.map((p) => p.slice()),
      index: this._index,
      slots: this._slots.map((s) => (s ? s.toString() : null)),
      undo: this._undo.map((u) => u.map((s) => (s ? s.toString() : null))),
      revealed: [...this._revealed],
    };
  }

  get index() {
    return this._index;
  }
  get total() {
    return this.puzzles.length;
  }
  get completed() {
    return this._index >= this.puzzles.length;
  }
  get slots() {
    return this._slots;
  }
  get canUndo() {
    return this._undo.length > 0;
  }
  get answersShown() {
    return this._revealed.size;
  }
  get answerShown() {
    return this._revealed.has(this._index);
  }

  _loadPuzzle() {
    this._undo = [];
    this._slots = this.completed ? [] : this.puzzles[this._index].map((n) => new Fraction(n));
  }

  /** 第 a 张与第 b 张运算，结果放到 b，a 移走。返回 combined/solved/wrong/divideByZero/invalid。 */
  combine(a, op, b) {
    const s = this._slots;
    if (this.completed || a === b || a < 0 || b < 0 || a >= 4 || b >= 4 || !s[a] || !s[b]) {
      return 'invalid';
    }
    const v = applyOp(op, s[a], s[b]);
    if (v == null) return 'divideByZero';
    this._undo.push(s.slice());
    s[b] = v;
    s[a] = null;
    if (s.filter((x) => x != null).length > 1) return 'combined';
    if (!v.equalsInt(GOAL)) return 'wrong';
    this._index++;
    this._loadPuzzle();
    return 'solved';
  }

  undo() {
    if (this._undo.length === 0 || this.completed) return false;
    this._slots = this._undo.pop();
    return true;
  }

  reset() {
    if (this._undo.length === 0 || this.completed) return false;
    this._loadPuzzle();
    return true;
  }

  revealAnswer() {
    this._revealed.add(this._index);
    return bestSolution(this.puzzles[this._index]).expression;
  }
}
