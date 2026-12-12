// 数方逻辑，移植自 lib/games/shikaku/shikaku_logic.dart。
import { MathRandom, shuffleWith } from '../../core/seed.js';

export function configFor(modeId) {
  switch (modeId) {
    case 'sk5':
      return { size: 5, maxArea: 6 };
    case 'sk7':
      return { size: 7, maxArea: 9 };
    case 'sk8':
      return { size: 8, maxArea: 12 };
    case 'sk9':
      return { size: 9, maxArea: 12 };
    case 'sk10':
      return { size: 10, maxArea: 15 };
    default:
      return { size: 6, maxArea: 8 };
  }
}

export const MAX_HINTS = 3;

/** 矩形 [r1, c1, r2, c2]（含端点）的工具函数。 */
export const Rect = {
  fromCorners(ra, ca, rb, cb) {
    return [Math.min(ra, rb), Math.min(ca, cb), Math.max(ra, rb), Math.max(ca, cb)];
  },
  width: (r) => r[3] - r[1] + 1,
  height: (r) => r[2] - r[0] + 1,
  area: (r) => (r[3] - r[1] + 1) * (r[2] - r[0] + 1),
  contains: (rect, r, c) => r >= rect[0] && r <= rect[2] && c >= rect[1] && c <= rect[3],
  overlaps: (a, b) => !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]),
  equals: (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3],
  key: (r) => r.join(','),
};

export class ShikakuPuzzle {
  constructor(size, clues, solution) {
    this.size = size;
    this.clues = clues;
    this._solution = solution;
    this._rects = [];
    this._hinted = new Map(); // key -> rect
  }

  static generate(size, maxArea, random) {
    const rng = random || new MathRandom();
    const cap = maxArea || Math.max(6, size + 3);
    for (;;) {
      const tiling = randomTiling(size, cap, rng);
      if (!tiling) continue;
      for (let k = 0; k < 12; k++) {
        const clues = new Array(size * size).fill(0);
        for (const rect of tiling) {
          const r = rect[0] + rng.nextInt(Rect.height(rect));
          const c = rect[1] + rng.nextInt(Rect.width(rect));
          clues[r * size + c] = Rect.area(rect);
        }
        if (countShikakuSolutions(size, clues) === 1) return new ShikakuPuzzle(size, clues, tiling);
      }
    }
  }

  static fromJson(json) {
    const size = json.size;
    const n = size * size;
    const clues = json.clues.slice();
    const solution = json.solution.map((r) => r.slice(0, 4));
    if (size < 3 || clues.length !== n || !validPartition(size, clues, solution)) {
      throw new Error('数方存档不合法');
    }
    const p = new ShikakuPuzzle(size, clues, solution);
    const hinted = [];
    const seenKeys = new Set();
    for (const r of json.hinted || []) {
      const k = Rect.key(r);
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        hinted.push(r.slice(0, 4));
      }
    }
    for (const r of hinted) {
      if (solution.some((s) => Rect.equals(s, r)) && p._hinted.size < MAX_HINTS) {
        p._hinted.set(Rect.key(r), r);
        p._rects.push(r);
      }
    }
    for (const raw of json.rects || []) {
      const r = raw.slice(0, 4);
      if (inBounds(size, r) && !p._rects.some((e) => Rect.overlaps(e, r))) p._rects.push(r);
    }
    return p;
  }

  toJson() {
    const out = {
      size: this.size,
      clues: this.clues.slice(),
      solution: this._solution.map((r) => r.slice()),
      rects: this._rects.filter((r) => !this.isHinted(r)).map((r) => r.slice()),
    };
    if (this._hinted.size) out.hinted = [...this._hinted.values()].map((r) => r.slice());
    return out;
  }

  get cellCount() {
    return this.size * this.size;
  }
  get clueCount() {
    return this._solution.length;
  }
  get rects() {
    return this._rects;
  }
  get solution() {
    return this._solution;
  }
  get hintsUsed() {
    return this._hinted.size;
  }
  get hintsLeft() {
    return MAX_HINTS - this._hinted.size;
  }
  isHinted(rect) {
    return this._hinted.has(Rect.key(rect));
  }
  get validRectCount() {
    return this._rects.filter((r) => this.isRectValid(r)).length;
  }
  get coveredCells() {
    return this._rects.reduce((s, r) => s + Rect.area(r), 0);
  }
  get solved() {
    return (
      this.coveredCells === this.cellCount &&
      this._rects.length === this._solution.length &&
      this._rects.every((r) => this.isRectValid(r))
    );
  }

  isRectValid(rect) {
    let found = 0;
    let value = 0;
    for (let r = rect[0]; r <= rect[2]; r++) {
      for (let c = rect[1]; c <= rect[3]; c++) {
        const v = this.clues[r * this.size + c];
        if (v > 0) {
          if (++found > 1) return false;
          value = v;
        }
      }
    }
    return found === 1 && value === Rect.area(rect);
  }

  rectAt(r, c) {
    for (const rect of this._rects) if (Rect.contains(rect, r, c)) return rect;
    return null;
  }

  hasOverlap(rect) {
    return this._rects.some((e) => Rect.overlaps(e, rect));
  }

  place(rect) {
    if (this.solved || !inBounds(this.size, rect) || this.hasOverlap(rect)) return false;
    this._rects.push(rect);
    return true;
  }

  removeAt(r, c) {
    if (this.solved) return false;
    const target = this.rectAt(r, c);
    if (!target || this.isHinted(target)) return false;
    this._rects.splice(this._rects.indexOf(target), 1);
    return true;
  }

  /** 画出并锁定覆盖第 cell 格的正确矩形，返回该矩形；不能提示时返回 null。 */
  applyHint(cell) {
    if (this.solved || this.hintsLeft <= 0 || cell < 0 || cell >= this.cellCount) return null;
    const r = Math.floor(cell / this.size);
    const c = cell % this.size;
    const answer = this._solution.find((rect) => Rect.contains(rect, r, c));
    if (this.isHinted(answer)) return null;
    this._rects = this._rects.filter((e) => !Rect.overlaps(e, answer));
    this._rects.push(answer);
    this._hinted.set(Rect.key(answer), answer);
    return answer;
  }
}

function inBounds(size, r) {
  return r[0] >= 0 && r[1] >= 0 && r[2] < size && r[3] < size && r[0] <= r[2] && r[1] <= r[3];
}

function validPartition(size, clues, rects) {
  const covered = new Array(size * size).fill(false);
  for (const rect of rects) {
    if (!inBounds(size, rect)) return false;
    let sum = 0;
    let cnt = 0;
    for (let r = rect[0]; r <= rect[2]; r++) {
      for (let c = rect[1]; c <= rect[3]; c++) {
        const idx = r * size + c;
        if (covered[idx]) return false;
        covered[idx] = true;
        if (clues[idx] > 0) {
          cnt++;
          sum = clues[idx];
        }
      }
    }
    if (cnt !== 1 || sum !== Rect.area(rect)) return false;
  }
  return covered.every((v) => v);
}

function randomTiling(size, maxArea, rng) {
  const n = size * size;
  const covered = new Array(n).fill(false);
  const rects = [];
  const hasIsolatedSingleHole = () => {
    for (let i = 0; i < n; i++) {
      if (covered[i]) continue;
      const r = Math.floor(i / size);
      const c = i % size;
      const open =
        (r > 0 && !covered[i - size]) ||
        (r < size - 1 && !covered[i + size]) ||
        (c > 0 && !covered[i - 1]) ||
        (c < size - 1 && !covered[i + 1]);
      if (!open) return true;
    }
    return false;
  };
  const fill = (rect, v) => {
    for (let rr = rect[0]; rr <= rect[2]; rr++) {
      for (let cc = rect[1]; cc <= rect[3]; cc++) covered[rr * size + cc] = v;
    }
  };
  for (let i = 0; i < n; i++) {
    if (covered[i]) continue;
    const r = Math.floor(i / size);
    const c = i % size;
    const candidates = [];
    for (let h = 1; r + h <= size && h <= maxArea; h++) {
      for (let w = 1; c + w <= size && w * h <= maxArea; w++) {
        if (w * h < 2) continue;
        const rect = [r, c, r + h - 1, c + w - 1];
        let clear = true;
        for (let rr = rect[0]; rr <= rect[2] && clear; rr++) {
          for (let cc = rect[1]; cc <= rect[3]; cc++) {
            if (covered[rr * size + cc]) {
              clear = false;
              break;
            }
          }
        }
        if (clear) {
          candidates.push(rect);
          if (Rect.area(rect) >= 3) candidates.push(rect);
        }
      }
    }
    if (candidates.length === 0) return null;
    shuffleWith(candidates, rng);
    let chosen = null;
    for (const cand of candidates) {
      fill(cand, true);
      if (!hasIsolatedSingleHole()) {
        chosen = cand;
        break;
      }
      fill(cand, false);
    }
    if (!chosen) return null;
    rects.push(chosen);
  }
  return rects;
}

/** 统计解数（最多数到 limit 种；超出 budget 返回 null）。 */
export function countShikakuSolutions(size, clues, limit = 2, budget = 20000) {
  const n = size * size;
  const clueCells = [];
  for (let i = 0; i < n; i++) if (clues[i] > 0) clueCells.push(i);
  const m = clueCells.length;
  let areaSum = 0;
  for (const i of clueCells) areaSum += clues[i];
  if (areaSum !== n) return 0;

  const candidates = clueCells.map((cell) => {
    const cr = Math.floor(cell / size);
    const cc = cell % size;
    const target = clues[cell];
    const list = [];
    for (let h = 1; h <= target && h <= size; h++) {
      if (target % h !== 0) continue;
      const w = target / h;
      if (w > size) continue;
      const rMin = Math.max(0, cr - h + 1);
      const rMax = Math.min(cr, size - h);
      const cMin = Math.max(0, cc - w + 1);
      const cMax = Math.min(cc, size - w);
      for (let r1 = rMin; r1 <= rMax; r1++) {
        for (let c1 = cMin; c1 <= cMax; c1++) {
          const rect = [r1, c1, r1 + h - 1, c1 + w - 1];
          let other = false;
          for (let r = rect[0]; r <= rect[2] && !other; r++) {
            for (let c = rect[1]; c <= rect[3]; c++) {
              const k = r * size + c;
              if (k !== cell && clues[k] > 0) {
                other = true;
                break;
              }
            }
          }
          if (!other) list.push(rect);
        }
      }
    }
    return list;
  });

  let solutions = 0;
  let nodes = 0;
  let exhausted = false;

  const search = (covered, avail) => {
    if (solutions >= limit || exhausted) return;
    if (++nodes > budget) {
      exhausted = true;
      return;
    }
    const nextCovered = covered.slice();
    const nextAvail = avail.map((a) => a.slice());

    const commit = (clueIdx, rect) => {
      for (let r = rect[0]; r <= rect[2]; r++) {
        for (let c = rect[1]; c <= rect[3]; c++) {
          const idx = r * size + c;
          if (nextCovered[idx]) return false;
          nextCovered[idx] = true;
        }
      }
      nextAvail[clueIdx] = [];
      for (let j = 0; j < m; j++) {
        if (nextAvail[j].length === 0) continue;
        nextAvail[j] = nextAvail[j].filter((cand) => !Rect.overlaps(cand, rect));
        if (nextAvail[j].length === 0) return false;
      }
      return true;
    };

    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < m; i++) {
        const list = nextAvail[i];
        if (list.length === 1) {
          if (!commit(i, list[0])) return;
          changed = true;
        }
      }
      for (let cell = 0; cell < n; cell++) {
        if (nextCovered[cell]) continue;
        const r = Math.floor(cell / size);
        const c = cell % size;
        let hitClue = -1;
        let hitRect = null;
        let ways = 0;
        for (let i = 0; i < m && ways <= 1; i++) {
          for (const cand of nextAvail[i]) {
            if (Rect.contains(cand, r, c)) {
              hitClue = i;
              hitRect = cand;
              if (++ways > 1) break;
            }
          }
        }
        if (ways === 0) return;
        if (ways === 1) {
          if (!commit(hitClue, hitRect)) return;
          changed = true;
        }
      }
    }

    let bestClue = -1;
    let bestLen = 999999;
    for (let i = 0; i < m; i++) {
      const len = nextAvail[i].length;
      if (len > 0 && len < bestLen) {
        bestClue = i;
        bestLen = len;
      }
    }
    if (bestClue === -1) {
      if (nextCovered.every((v) => v)) solutions++;
      return;
    }
    for (const cand of nextAvail[bestClue].slice()) {
      const branchAvail = nextAvail.map((a, i) => (i === bestClue ? [cand] : a.slice()));
      search(nextCovered.slice(), branchAvail);
      if (solutions >= limit || exhausted) return;
    }
  };

  if (candidates.some((c) => c.length === 0)) return 0;
  search(new Array(n).fill(false), candidates);
  return exhausted ? null : solutions;
}
