// 回路：逻辑与求解器，移植自 lib/games/circuit/circuit_logic.dart / circuit_solver.dart。
import { MathRandom } from '../../core/seed.js';

/** 方向位掩码：上=1 右=2 下=4 左=8。 */
export const Dir = { up: 1, right: 2, down: 4, left: 8 };
const ALL = [1, 2, 4, 8];

export function opposite(d) {
  return d === 1 ? 4 : d === 2 ? 8 : d === 4 ? 1 : 2;
}

/** 顺时针旋转 times 次 90°。 */
export function rotateMask(mask, times) {
  let m = mask & 0xf;
  const k = ((times % 4) + 4) % 4;
  for (let i = 0; i < k; i++) m = ((m << 1) | (m >> 3)) & 0xf;
  return m;
}

export function bitCount(mask) {
  let c = 0;
  for (let m = mask; m !== 0; m &= m - 1) c++;
  return c;
}

function neighbor(size, cell, d) {
  const r = Math.floor(cell / size);
  const c = cell % size;
  switch (d) {
    case 1:
      return r > 0 ? cell - size : -1;
    case 4:
      return r < size - 1 ? cell + size : -1;
    case 8:
      return c > 0 ? cell - 1 : -1;
    case 2:
      return c < size - 1 ? cell + 1 : -1;
    default:
      return -1;
  }
}

export const MAX_HINTS = 3;

export class CircuitPuzzle {
  constructor(size, source, tiles, turns) {
    this.size = size;
    this.source = source;
    this._tiles = tiles;
    this._turns = turns;
    this._hinted = new Set();
    this._powered = new Set();
    this._moves = 0;
    this._recompute();
  }

  static generate(size, random) {
    const rng = random || new MathRandom();
    const n = size * size;
    const source = Math.floor(size / 2) * size + Math.floor(size / 2);
    let tiles = randomTree(size, source, rng);
    for (let attempt = 0; attempt < 500; attempt++) {
      if (countCircuitSolutions(size, tiles) === 1) break;
      tiles = randomTree(size, source, rng);
    }
    let puzzle;
    do {
      const turns = [];
      for (let i = 0; i < n; i++) turns.push(rng.nextInt(4));
      puzzle = new CircuitPuzzle(size, source, tiles.slice(), turns);
    } while (puzzle.solved);
    return puzzle;
  }

  static fromJson(json) {
    const size = json.size;
    const tiles = json.tiles.slice();
    const turns = json.turns.slice();
    const source = json.source;
    if (tiles.length !== size * size || turns.length !== tiles.length) {
      throw new Error('回路存档尺寸不匹配');
    }
    const p = new CircuitPuzzle(size, source, tiles, turns);
    for (const i of json.hinted || []) p._hinted.add(i);
    p._moves = json.moves || 0;
    return p;
  }

  toJson() {
    return {
      size: this.size,
      source: this.source,
      tiles: this._tiles.slice(),
      turns: this._turns.map((t) => ((t % 4) + 4) % 4),
      hinted: [...this._hinted],
      moves: this._moves,
    };
  }

  get cellCount() {
    return this.size * this.size;
  }
  get moves() {
    return this._moves;
  }
  get poweredCount() {
    return this._powered.size;
  }
  get solved() {
    return this._powered.size === this.cellCount;
  }
  baseMask(i) {
    return this._tiles[i];
  }
  turnsAt(i) {
    return this._turns[i];
  }
  maskAt(i) {
    return rotateMask(this._tiles[i], this._turns[i]);
  }
  isPowered(i) {
    return this._powered.has(i);
  }
  isHinted(i) {
    return this._hinted.has(i);
  }
  isEndpoint(i) {
    return bitCount(this._tiles[i]) === 1 && i !== this.source;
  }
  get hintsUsed() {
    return this._hinted.size;
  }
  get hintsLeft() {
    return MAX_HINTS - this._hinted.size;
  }

  rotate(i) {
    if (this.solved || this._hinted.has(i)) return false;
    this._turns[i]++;
    this._moves++;
    this._recompute();
    return true;
  }

  /** 把第 i 格转到正确方向并锁定，返回补转次数；不能提示时返回 null。 */
  applyHint(i) {
    if (this.solved || this.hintsLeft <= 0 || this._hinted.has(i)) return null;
    let k = 0;
    while (rotateMask(this._tiles[i], this._turns[i] + k) !== this._tiles[i]) k++;
    this._turns[i] += k;
    this._hinted.add(i);
    this._recompute();
    return k;
  }

  _recompute() {
    const seen = new Set([this.source]);
    const queue = [this.source];
    let head = 0;
    while (head < queue.length) {
      const cell = queue[head++];
      const mask = this.maskAt(cell);
      for (const d of ALL) {
        if ((mask & d) === 0) continue;
        const nb = neighbor(this.size, cell, d);
        if (nb < 0 || seen.has(nb)) continue;
        if ((this.maskAt(nb) & opposite(d)) === 0) continue;
        seen.add(nb);
        queue.push(nb);
      }
    }
    this._powered = seen;
  }
}

function randomTree(size, source, rng) {
  const n = size * size;
  const tiles = new Array(n).fill(0);
  const inTree = new Array(n).fill(false);
  inTree[source] = true;
  const frontier = [];
  const addFrontier = (cell) => {
    for (const d of ALL) {
      const nb = neighbor(size, cell, d);
      if (nb >= 0 && !inTree[nb]) frontier.push([cell, d]);
    }
  };
  addFrontier(source);
  while (frontier.length > 0) {
    const idx = rng.nextInt(frontier.length);
    const [from, d] = frontier.splice(idx, 1)[0];
    const to = neighbor(size, from, d);
    if (inTree[to]) continue;
    if (bitCount(tiles[from]) >= 3 && rng.nextDouble() < 0.6) {
      frontier.push([from, d]);
      if (frontier.length > 1) continue;
      frontier.pop();
    }
    tiles[from] |= d;
    tiles[to] |= opposite(d);
    inTree[to] = true;
    addFrontier(to);
  }
  return tiles;
}

// ---------------------------------------------------------------------------
// 求解器：统计解数（最多数到 limit 种）；超出 budget 返回 null。

export function countCircuitSolutions(size, tiles, limit = 2, budget = 50000) {
  const n = size * size;
  let solutions = 0;
  let nodes = 0;
  let exhausted = false;

  const nb = (i, d) => neighbor(size, i, d);
  const fitsBorder = (i, m) => {
    const r = Math.floor(i / size);
    const c = i % size;
    if (r === 0 && m & 1) return false;
    if (r === size - 1 && m & 4) return false;
    if (c === 0 && m & 8) return false;
    if (c === size - 1 && m & 2) return false;
    return true;
  };

  const propagate = (cand, queue) => {
    while (queue.length > 0) {
      const i = queue.pop();
      const set = cand[i];
      if (set === 0) return false;
      const any = anyOf(set);
      const all = allOf(set);
      for (const d of ALL) {
        const j = nb(i, d);
        if (j < 0) continue;
        const opp = opposite(d);
        const old = cand[j];
        let filtered = 0;
        for (let m = 0; m < 16; m++) {
          if ((old & (1 << m)) === 0) continue;
          const has = (m & opp) !== 0;
          if (has && (any & d) === 0) continue;
          if (!has && (all & d) !== 0) continue;
          filtered |= 1 << m;
        }
        if (filtered !== old) {
          if (filtered === 0) return false;
          cand[j] = filtered;
          queue.push(j);
        }
      }
    }
    return true;
  };

  const structureOk = (cand) => {
    const parent = [];
    for (let i = 0; i < n; i++) parent.push(i);
    const find = (x) => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    for (let i = 0; i < n; i++) {
      const all = allOf(cand[i]);
      for (const d of [2, 4]) {
        if ((all & d) === 0) continue;
        const j = nb(i, d);
        const a = find(i);
        const b = find(j);
        if (a === b) return false;
        parent[a] = b;
      }
    }
    const open = new Array(n).fill(false);
    const roots = new Set();
    for (let i = 0; i < n; i++) {
      const root = find(i);
      roots.add(root);
      const any = anyOf(cand[i]);
      const all = allOf(cand[i]);
      for (const d of ALL) {
        if ((any & d) === 0 || (all & d) !== 0) continue;
        const j = nb(i, d);
        if (j >= 0 && find(j) !== root) open[root] = true;
      }
    }
    if (roots.size === 1) return true;
    for (const r of roots) if (!open[r]) return false;
    return true;
  };

  const search = (cand) => {
    if (solutions >= limit || exhausted) return;
    if (++nodes > budget) {
      exhausted = true;
      return;
    }
    let best = -1;
    let bestCount = 99;
    for (let i = 0; i < n; i++) {
      const c = bitCount(cand[i]);
      if (c > 1 && c < bestCount) {
        best = i;
        bestCount = c;
        if (c === 2) break;
      }
    }
    if (best === -1) {
      solutions++;
      return;
    }
    for (let m = 0; m < 16; m++) {
      if ((cand[best] & (1 << m)) === 0) continue;
      const next = cand.slice();
      next[best] = 1 << m;
      if (propagate(next, [best]) && structureOk(next)) search(next);
      if (solutions >= limit || exhausted) return;
    }
  };

  const cand = new Array(n);
  for (let i = 0; i < n; i++) {
    let set = 0;
    for (let t = 0; t < 4; t++) {
      const m = rotateMask(tiles[i], t);
      if (fitsBorder(i, m)) set |= 1 << m;
    }
    if (set === 0) return 0;
    cand[i] = set;
  }
  const all = [];
  for (let i = 0; i < n; i++) all.push(i);
  if (propagate(cand, all) && structureOk(cand)) search(cand);
  return exhausted ? null : solutions;
}

function anyOf(set) {
  let r = 0;
  for (let m = 0; m < 16; m++) if (set & (1 << m)) r |= m;
  return r;
}

function allOf(set) {
  let r = 0xf;
  for (let m = 0; m < 16; m++) if (set & (1 << m)) r &= m;
  return r;
}
