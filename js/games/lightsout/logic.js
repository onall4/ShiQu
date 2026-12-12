// 电灯逻辑，移植自 lib/games/lightsout/lightsout_logic.dart。
// Dart 版用 BigInt 做位运算；这里用 0/1 数组表示位向量，结果与之完全一致
// （避免依赖部分旧机型不支持的 BigInt）。
import { MathRandom, shuffleWith } from '../../core/seed.js';

export function configFor(modeId) {
  switch (modeId) {
    case 'lo3':
      return { size: 3, minSteps: 2, maxSteps: 3 };
    case 'lo4e':
      return { size: 4, minSteps: 3, maxSteps: 4 };
    case 'lo5e':
      return { size: 5, minSteps: 5, maxSteps: 7 };
    case 'lo5':
      return { size: 5, minSteps: 8, maxSteps: 12 };
    case 'lo6':
      return { size: 6, minSteps: 10, maxSteps: 16 };
    default:
      return { size: 4, minSteps: 5, maxSteps: 7 };
  }
}

export const MAX_HINTS = 3;

// ---- 位向量（Uint8Array，第 i 位即下标 i）----
const vec = (m) => new Uint8Array(m);
const ones = (m) => new Uint8Array(m).fill(1);
function xorInto(a, b) {
  for (let i = 0; i < a.length; i++) a[i] ^= b[i];
  return a;
}
function xor(a, b) {
  return xorInto(a.slice(), b);
}
function popcount(a) {
  let c = 0;
  for (let i = 0; i < a.length; i++) c += a[i];
  return c;
}
function isZero(a) {
  for (let i = 0; i < a.length; i++) if (a[i]) return false;
  return true;
}
function equal(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
/** 按数值比较（高位优先），a < b 时为 true。 */
function lessThan(a, b) {
  for (let i = a.length - 1; i >= 0; i--) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}
function parityAnd(a, b) {
  let p = 0;
  for (let i = 0; i < a.length; i++) p ^= a[i] & b[i];
  return p;
}

const solverCache = new Map();

/** GF(2) 高斯—若尔当消元求解器（按边长缓存）。 */
class Gf2Solver {
  static forSize(size) {
    let s = solverCache.get(size);
    if (!s) {
      s = new Gf2Solver(size);
      solverCache.set(size, s);
    }
    return s;
  }

  constructor(size) {
    const m = size * size;
    this.size = size;
    const masks = [];
    for (let i = 0; i < m; i++) {
      const r = Math.floor(i / size);
      const c = i % size;
      const v = vec(m);
      v[i] = 1;
      if (r > 0) v[i - size] = 1;
      if (r < size - 1) v[i + size] = 1;
      if (c > 0) v[i - 1] = 1;
      if (c < size - 1) v[i + 1] = 1;
      masks.push(v);
    }
    const rows = masks.map((v) => v.slice());
    const inv = [];
    for (let i = 0; i < m; i++) {
      const v = vec(m);
      v[i] = 1;
      inv.push(v);
    }
    const pivotRowForCol = new Array(m).fill(-1);
    let rank = 0;
    for (let col = 0; col < m; col++) {
      let sel = -1;
      for (let r = rank; r < m; r++) {
        if (rows[r][col]) {
          sel = r;
          break;
        }
      }
      if (sel === -1) continue;
      [rows[rank], rows[sel]] = [rows[sel], rows[rank]];
      [inv[rank], inv[sel]] = [inv[sel], inv[rank]];
      pivotRowForCol[col] = rank;
      for (let r = 0; r < m; r++) {
        if (r !== rank && rows[r][col]) {
          xorInto(rows[r], rows[rank]);
          xorInto(inv[r], inv[rank]);
        }
      }
      rank++;
    }
    const nullBasis = [];
    for (let f = 0; f < m; f++) {
      if (pivotRowForCol[f] !== -1) continue;
      const v = vec(m);
      v[f] = 1;
      for (let p = 0; p < m; p++) {
        const r = pivotRowForCol[p];
        if (r !== -1 && rows[r][f]) v[p] = 1;
      }
      nullBasis.push(v);
    }
    this.toggleMasks = masks;
    this._pivotRowForCol = pivotRowForCol;
    this._invRows = inv;
    this._rank = rank;
    this._nullBasis = nullBasis;
  }

  /** 把 board 全部熄灭的最少按键（格子下标列表）；无解时返回 null。 */
  minSolution(board) {
    const m = this.size * this.size;
    if (isZero(board)) return [];
    for (let r = this._rank; r < m; r++) {
      if (parityAnd(this._invRows[r], board)) return null;
    }
    const x0 = vec(m);
    for (let p = 0; p < m; p++) {
      const r = this._pivotRowForCol[p];
      if (r !== -1 && parityAnd(this._invRows[r], board)) x0[p] = 1;
    }
    let best = x0;
    let bestWeight = popcount(x0);
    const d = this._nullBasis.length;
    const combos = 1 << d;
    for (let mask = 1; mask < combos; mask++) {
      const cand = x0.slice();
      for (let b = 0; b < d; b++) if (mask & (1 << b)) xorInto(cand, this._nullBasis[b]);
      const w = popcount(cand);
      if (w < bestWeight || (w === bestWeight && lessThan(cand, best))) {
        best = cand;
        bestWeight = w;
      }
    }
    const out = [];
    for (let i = 0; i < m; i++) if (best[i]) out.push(i);
    return out;
  }
}

export class LightsOutGame {
  constructor(size, board, optimalMoves) {
    this.size = size;
    this._board = board;
    this._allOn = ones(size * size);
    this.optimalMoves = optimalMoves;
    this._moves = 0;
    this._hintsUsed = 0;
    this._activeHint = null;
  }

  static generate(config, random) {
    const rng = random || new MathRandom();
    const n = config.size * config.size;
    const solver = Gf2Solver.forSize(config.size);
    const allOn = ones(n);
    for (let attempt = 0; attempt < 300; attempt++) {
      const k = config.minSteps + rng.nextInt(config.maxSteps - config.minSteps + 1);
      const order = [];
      for (let i = 0; i < n; i++) order.push(i);
      shuffleWith(order, rng);
      const board = allOn.slice();
      for (let i = 0; i < k; i++) xorInto(board, solver.toggleMasks[order[i]]);
      if (equal(board, allOn)) continue;
      const opt = solver.minSolution(xor(allOn, board));
      if (opt.length >= config.minSteps && opt.length <= config.maxSteps) {
        return new LightsOutGame(config.size, board, opt.length);
      }
    }
    const k = Math.max(1, config.minSteps);
    const order = [];
    for (let i = 0; i < n; i++) order.push(i);
    shuffleWith(order, rng);
    const board = allOn.slice();
    for (let i = 0; i < k; i++) xorInto(board, solver.toggleMasks[order[i]]);
    if (equal(board, allOn)) xorInto(board, solver.toggleMasks[0]);
    const opt = solver.minSolution(xor(allOn, board));
    return new LightsOutGame(config.size, board, opt.length);
  }

  static fromJson(expectedSize, json) {
    const size = json.size;
    const n = size * size;
    if (size !== expectedSize || size < 2 || size > 8) throw new Error('电灯存档尺寸不匹配');
    const lit = json.lit;
    if (lit.some((i) => i < 0 || i >= n)) throw new Error('电灯存档不合法');
    const board = vec(n);
    for (const i of lit) board[i] = 1;
    const allOn = ones(n);
    if (!equal(board, allOn) && Gf2Solver.forSize(size).minSolution(xor(allOn, board)) == null) {
      throw new Error('电灯存档局面无解');
    }
    const g = new LightsOutGame(size, board, Math.max(1, json.optimal || 1));
    g._moves = json.moves || 0;
    g._hintsUsed = Math.min(MAX_HINTS, Math.max(0, json.hintsUsed || 0));
    const ah = json.activeHint;
    if (ah != null && ah >= 0 && ah < n && !g.solved) g._activeHint = ah;
    return g;
  }

  toJson() {
    const lit = [];
    for (let i = 0; i < this.cellCount; i++) if (this._board[i]) lit.push(i);
    const out = { size: this.size, lit, optimal: this.optimalMoves, moves: this._moves };
    if (this._hintsUsed > 0) out.hintsUsed = this._hintsUsed;
    if (this._activeHint != null) out.activeHint = this._activeHint;
    return out;
  }

  get cellCount() {
    return this.size * this.size;
  }
  get moves() {
    return this._moves;
  }
  get solved() {
    return equal(this._board, this._allOn);
  }
  get litCount() {
    return popcount(this._board);
  }
  isLit(i) {
    return this._board[i] === 1;
  }
  get hintsUsed() {
    return this._hintsUsed;
  }
  get hintsLeft() {
    return MAX_HINTS - this._hintsUsed;
  }
  get activeHint() {
    return this._activeHint;
  }

  solveCurrent() {
    return Gf2Solver.forSize(this.size).minSolution(xor(this._allOn, this._board)) || [];
  }

  toggle(i) {
    if (this.solved || i < 0 || i >= this.cellCount) return false;
    xorInto(this._board, Gf2Solver.forSize(this.size).toggleMasks[i]);
    this._moves++;
    if (this.solved || this._activeHint === i) {
      this._activeHint = null;
    } else if (this._activeHint != null) {
      const next = this.solveCurrent();
      if (!next.includes(this._activeHint)) this._activeHint = next.length ? next[0] : null;
    }
    return true;
  }

  applyHint() {
    if (this.solved) return null;
    if (this._activeHint != null) return this._activeHint;
    if (this.hintsLeft <= 0) return null;
    const next = this.solveCurrent();
    if (next.length === 0) return null;
    this._hintsUsed++;
    this._activeHint = next[0];
    return this._activeHint;
  }
}
