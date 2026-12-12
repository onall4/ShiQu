// 皇冠逻辑，移植自 lib/games/queens/queens_logic.dart。
import { MathRandom, shuffleWith } from '../../core/seed.js';

export function sizeFor(modeId) {
  switch (modeId) {
    case 'q5':
      return 5;
    case 'q7':
      return 7;
    case 'q8':
      return 8;
    case 'q9':
      return 9;
    default:
      return 6;
  }
}

/** 单格状态：0 空白，1 ×，2 皇冠（与存档里的数值一致）。 */
export const EMPTY = 0;
export const CROSS = 1;
export const CROWN = 2;
export const MAX_HINTS = 3;

export class QueensPuzzle {
  constructor(size, regions, solution, marks) {
    this.size = size;
    this.regions = regions;
    this._solution = solution;
    this._marks = marks;
    this._hinted = new Set();
    this._conflicts = new Set();
    this._crownCount = 0;
  }

  static generate(size, random) {
    const rng = random || new MathRandom();
    const blank = () => new Array(size * size).fill(EMPTY);
    for (let attempt = 0; attempt < 200; attempt++) {
      const queens = randomQueens(size, rng);
      if (!queens) continue;
      const regions = growRegions(size, queens, rng);
      if (refineToUnique(size, regions, queens, rng)) {
        return new QueensPuzzle(size, regions, queens, blank());
      }
    }
    for (;;) {
      const queens = randomQueens(size, rng);
      if (!queens) continue;
      const regions = growRegions(size, queens, rng);
      if (countQueensSolutions(size, regions) === 1) {
        return new QueensPuzzle(size, regions, queens, blank());
      }
    }
  }

  static fromJson(json) {
    const size = json.size;
    const n = size * size;
    const regions = json.regions.slice();
    const solution = json.solution.slice();
    const raw = json.marks;
    if (
      size < 4 ||
      regions.length !== n ||
      solution.length !== size ||
      raw.length !== n ||
      regions.some((r) => r < 0 || r >= size) ||
      !isValidSolution(size, regions, solution)
    ) {
      throw new Error('皇冠存档不合法');
    }
    const marks = raw.map((m) => (m >= 0 && m <= 2 ? m : EMPTY));
    const p = new QueensPuzzle(size, regions, solution, marks);
    for (const i of json.hinted || []) {
      if (i >= 0 && i < n && p._hinted.size < MAX_HINTS) {
        p._hinted.add(i);
        p._marks[i] = p._expected(i);
      }
    }
    p._recompute();
    return p;
  }

  toJson() {
    const out = {
      size: this.size,
      regions: this.regions.slice(),
      solution: this._solution.slice(),
      marks: this._marks.slice(),
    };
    if (this._hinted.size) out.hinted = [...this._hinted];
    return out;
  }

  get cellCount() {
    return this.size * this.size;
  }
  get crownCount() {
    return this._crownCount;
  }
  get conflicts() {
    return this._conflicts;
  }
  get solved() {
    return this._crownCount === this.size && this._conflicts.size === 0;
  }
  get hintsUsed() {
    return this._hinted.size;
  }
  get hintsLeft() {
    return MAX_HINTS - this._hinted.size;
  }
  markAt(i) {
    return this._marks[i];
  }
  isHinted(i) {
    return this._hinted.has(i);
  }
  hasConflict(i) {
    return this._conflicts.has(i);
  }
  get solution() {
    return this._solution;
  }

  _expected(i) {
    const r = Math.floor(i / this.size);
    const c = i % this.size;
    return this._solution[r] === c ? CROWN : CROSS;
  }

  _editable(i) {
    return !this.solved && i >= 0 && i < this.cellCount && !this._hinted.has(i);
  }

  /** 单击：空白 ↔ ×（皇冠则取下变回空白）。 */
  toggleCross(i) {
    if (!this._editable(i)) return false;
    this._marks[i] = this._marks[i] === EMPTY ? CROSS : EMPTY;
    this._recompute();
    return true;
  }

  placeCrown(i) {
    if (!this._editable(i) || this._marks[i] === CROWN) return false;
    this._marks[i] = CROWN;
    this._recompute();
    return true;
  }

  /** 滑动批量标记或清除 ×（不覆盖皇冠和提示格）。 */
  setCross(i, cross) {
    if (!this._editable(i) || this._marks[i] === CROWN) return false;
    const target = cross ? CROSS : EMPTY;
    if (this._marks[i] === target) return false;
    this._marks[i] = target;
    return true;
  }

  applyHint(i) {
    if (this.solved || this.hintsLeft <= 0 || i < 0 || i >= this.cellCount || this._hinted.has(i)) {
      return false;
    }
    this._marks[i] = this._expected(i);
    this._hinted.add(i);
    this._recompute();
    return true;
  }

  _recompute() {
    const size = this.size;
    const crowns = [];
    for (let i = 0; i < this.cellCount; i++) if (this._marks[i] === CROWN) crowns.push(i);
    this._crownCount = crowns.length;
    const bad = new Set();
    for (let a = 0; a < crowns.length; a++) {
      const i = crowns[a];
      const r1 = Math.floor(i / size);
      const c1 = i % size;
      for (let b = a + 1; b < crowns.length; b++) {
        const j = crowns[b];
        const r2 = Math.floor(j / size);
        const c2 = j % size;
        if (
          r1 === r2 ||
          c1 === c2 ||
          this.regions[i] === this.regions[j] ||
          (Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1)
        ) {
          bad.add(i);
          bad.add(j);
        }
      }
    }
    this._conflicts = bad;
  }
}

function isValidSolution(size, regions, solution) {
  const cols = new Set();
  const regs = new Set();
  for (let r = 0; r < size; r++) {
    const c = solution[r];
    if (c < 0 || c >= size || cols.has(c)) return false;
    cols.add(c);
    const reg = regions[r * size + c];
    if (regs.has(reg)) return false;
    regs.add(reg);
    if (r > 0 && Math.abs(c - solution[r - 1]) < 2) return false;
  }
  return true;
}

function randomQueens(size, rng) {
  const cols = new Array(size).fill(-1);
  let used = 0;
  const dfs = (r) => {
    if (r === size) return true;
    const order = [];
    for (let i = 0; i < size; i++) order.push(i);
    shuffleWith(order, rng);
    for (const c of order) {
      if (used & (1 << c)) continue;
      if (r > 0 && Math.abs(c - cols[r - 1]) < 2) continue;
      cols[r] = c;
      used |= 1 << c;
      if (dfs(r + 1)) return true;
      used &= ~(1 << c);
    }
    return false;
  };
  return dfs(0) ? cols : null;
}

function neighbors(size, cell) {
  const r = Math.floor(cell / size);
  const c = cell % size;
  const out = [];
  if (r > 0) out.push(cell - size);
  if (c < size - 1) out.push(cell + 1);
  if (r < size - 1) out.push(cell + size);
  if (c > 0) out.push(cell - 1);
  return out;
}

function growRegions(size, queens, rng) {
  const n = size * size;
  const regions = new Array(n).fill(-1);
  const sizes = new Array(size).fill(1);
  const caps = new Array(size).fill(n);
  const order = [];
  for (let i = 0; i < size; i++) order.push(i);
  shuffleWith(order, rng);
  caps[order[0]] = 1 + rng.nextInt(2);
  if (size >= 6) caps[order[1]] = 2 + rng.nextInt(2);

  const frontier = [];
  const push = (cell, reg) => {
    for (const nb of neighbors(size, cell)) if (regions[nb] === -1) frontier.push([nb, reg]);
  };
  for (let r = 0; r < size; r++) {
    const seed = r * size + queens[r];
    regions[seed] = r;
    push(seed, r);
  }
  let unassigned = n - size;
  while (unassigned > 0) {
    if (frontier.length === 0) {
      for (let i = 0; i < size; i++) caps[i] = n;
      for (let cell = 0; cell < n; cell++) if (regions[cell] !== -1) push(cell, regions[cell]);
    }
    const idx = rng.nextInt(frontier.length);
    const [cell, reg] = frontier[idx];
    frontier[idx] = frontier[frontier.length - 1];
    frontier.pop();
    if (regions[cell] !== -1) continue;
    if (sizes[reg] >= caps[reg] && frontier.length > 0) continue;
    regions[cell] = reg;
    sizes[reg]++;
    unassigned--;
    push(cell, reg);
  }
  return regions;
}

function refineToUnique(size, regions, queens, rng) {
  for (let step = 0; step < 24; step++) {
    const alt = findOtherSolution(size, regions, queens);
    if (!alt) return true;
    const diffRows = [];
    for (let r = 0; r < size; r++) if (alt[r] !== queens[r]) diffRows.push(r);
    shuffleWith(diffRows, rng);
    let changed = false;
    for (const r of diffRows) {
      const cell = r * size + alt[r];
      const oldReg = regions[cell];
      if (!staysConnectedWithout(size, regions, oldReg, cell)) continue;
      const nbs = neighbors(size, cell).filter((nb) => regions[nb] !== oldReg);
      if (nbs.length === 0) continue;
      shuffleWith(nbs, rng);
      regions[cell] = regions[nbs[0]];
      changed = true;
      break;
    }
    if (!changed) return false;
  }
  return countQueensSolutions(size, regions) === 1;
}

function staysConnectedWithout(size, regions, reg, removed) {
  const members = [];
  for (let i = 0; i < regions.length; i++) if (i !== removed && regions[i] === reg) members.push(i);
  if (members.length === 0) return false;
  const seen = new Set([members[0]]);
  const queue = [members[0]];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const nb of neighbors(size, cur)) {
      if (nb !== removed && regions[nb] === reg && !seen.has(nb)) {
        seen.add(nb);
        queue.push(nb);
      }
    }
  }
  return seen.size === members.length;
}

export function countQueensSolutions(size, regions, limit = 2) {
  let count = 0;
  searchQueens(size, regions, () => {
    count++;
    return count < limit;
  });
  return count;
}

function findOtherSolution(size, regions, known) {
  let other = null;
  searchQueens(size, regions, (sol) => {
    let same = true;
    for (let i = 0; i < size; i++) {
      if (sol[i] !== known[i]) {
        same = false;
        break;
      }
    }
    if (same) return true;
    other = sol.slice();
    return false;
  });
  return other;
}

function searchQueens(size, regions, onSolution) {
  const allMask = (1 << size) - 1;
  const suffixReg = new Array(size + 1).fill(0);
  for (let r = size - 1; r >= 0; r--) {
    let mask = suffixReg[r + 1];
    for (let c = 0; c < size; c++) mask |= 1 << regions[r * size + c];
    suffixReg[r] = mask;
  }
  const cols = new Array(size).fill(0);
  let stop = false;
  const dfs = (r, usedCols, usedRegs, prevCol) => {
    if (stop) return;
    if ((usedRegs | suffixReg[r]) !== allMask) return;
    if (r === size) {
      if (!onSolution(cols)) stop = true;
      return;
    }
    const base = r * size;
    for (let c = 0; c < size; c++) {
      if (usedCols & (1 << c)) continue;
      if (prevCol >= 0 && Math.abs(c - prevCol) < 2) continue;
      const regBit = 1 << regions[base + c];
      if (usedRegs & regBit) continue;
      cols[r] = c;
      dfs(r + 1, usedCols | (1 << c), usedRegs | regBit, c);
      if (stop) return;
    }
  };
  dfs(0, 0, 0, -2);
}
