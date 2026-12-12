// 一笔画逻辑，移植自 lib/games/onestroke/onestroke_logic.dart。
import { MathRandom, SeededRandom, shuffleWith } from '../../core/seed.js';

export function configFor(modeId) {
  switch (modeId) {
    case 'o4':
      return { cols: 4, rows: 4, minWalls: 1, maxWalls: 2 };
    case 'o6':
      return { cols: 6, rows: 6, minWalls: 3, maxWalls: 5 };
    case 'o7':
      return { cols: 7, rows: 7, minWalls: 4, maxWalls: 6 };
    case 'o8':
      return { cols: 8, rows: 8, minWalls: 5, maxWalls: 8 };
    case 'o9':
      return { cols: 9, rows: 9, minWalls: 7, maxWalls: 10 };
    default:
      return { cols: 5, rows: 5, minWalls: 2, maxWalls: 3 };
  }
}

export const MAX_HINTS = 3;

export class OneStrokePuzzle {
  constructor(cols, rows, walls, start, path) {
    this.cols = cols;
    this.rows = rows;
    this.walls = walls;
    this.start = start;
    this._path = path;
    this.openCount = walls.filter((w) => !w).length;
    this._solution = null;
    this._hinted = [];
  }

  static generate({ cols, rows, minWalls, maxWalls }, random) {
    const rng = random || new MathRandom();
    const n = cols * rows;
    for (let attempt = 0; ; attempt++) {
      const relax = Math.floor(attempt / 40);
      const lo = Math.max(0, minWalls - relax);
      const hi = Math.max(lo, maxWalls - relax);
      const k = lo + rng.nextInt(hi - lo + 1);
      const order = [];
      for (let i = 0; i < n; i++) order.push(i);
      shuffleWith(order, rng);
      const walls = new Array(n).fill(false);
      for (let i = 0; i < k; i++) walls[order[i]] = true;
      const start = pickSolvableStart(cols, rows, walls, rng);
      if (start != null) return new OneStrokePuzzle(cols, rows, walls, start, [start]);
    }
  }

  static fromJson(json) {
    const cols = json.cols;
    const rows = json.rows;
    const n = cols * rows;
    const wallSet = new Set(json.walls);
    const walls = [];
    for (let i = 0; i < n; i++) walls.push(wallSet.has(i));
    const start = json.start;
    const path = json.path.slice();
    if (start < 0 || start >= n || !validPath(cols, walls, start, path)) {
      throw new Error('一笔画存档不合法');
    }
    const p = new OneStrokePuzzle(cols, rows, walls, start, path);
    const solution = (json.solution || []).slice();
    if (solution.length === p.openCount && validPath(cols, walls, start, solution)) {
      p._solution = solution;
      const seen = new Set();
      for (const i of json.hinted || []) {
        if (i >= 0 && i < n && !walls[i] && !seen.has(i) && seen.size < MAX_HINTS) {
          seen.add(i);
          p._hinted.push(i);
        }
      }
    }
    return p;
  }

  toJson() {
    const walls = [];
    this.walls.forEach((w, i) => {
      if (w) walls.push(i);
    });
    const out = { cols: this.cols, rows: this.rows, walls, start: this.start, path: this._path.slice() };
    if (this._solution) out.solution = this._solution.slice();
    if (this._hinted.length) out.hinted = this._hinted.slice();
    return out;
  }

  get path() {
    return this._path;
  }
  get head() {
    return this._path[this._path.length - 1];
  }
  get completed() {
    return this._path.length === this.openCount;
  }
  inPath(i) {
    return this._path.includes(i);
  }

  /** 返回 'extended' | 'retracted' | 'ignored'。 */
  moveTo(i) {
    if (this.completed) return 'ignored';
    const p = this._path;
    if (p.length >= 2 && i === p[p.length - 2]) {
      p.pop();
      return 'retracted';
    }
    if (this.walls[i] || p.includes(i) || !adjacent(this.cols, this.head, i)) return 'ignored';
    p.push(i);
    return 'extended';
  }

  truncateTo(i) {
    if (this.completed) return false;
    const k = this._path.indexOf(i);
    if (k < 0 || k === this._path.length - 1) return false;
    this._path.splice(k + 1);
    return true;
  }

  get hintsUsed() {
    return this._hinted.length;
  }
  get hintsLeft() {
    return MAX_HINTS - this._hinted.length;
  }
  isHinted(i) {
    return this._hinted.includes(i);
  }

  /** 已提示的格子 → {from, to}（起点 from 为 null，终点 to 为 null）。 */
  get hints() {
    const out = new Map();
    const s = this._solution;
    if (!s) return out;
    for (const i of this._hinted) {
      const k = s.indexOf(i);
      out.set(i, { from: k > 0 ? s[k - 1] : null, to: k < s.length - 1 ? s[k + 1] : null });
    }
    return out;
  }

  applyHint(i) {
    if (this.completed || this.hintsLeft <= 0 || this.walls[i] || this._hinted.includes(i)) {
      return false;
    }
    if (!this._solution) this._solution = this._referenceSolution();
    if (!this._solution) return false;
    this._hinted.push(i);
    return true;
  }

  _referenceSolution() {
    if (this._path.length > 1) {
      for (let attempt = 0; attempt < 30; attempt++) {
        const p = findPath(this.cols, this.rows, this.walls, this.start, {
          random: new SeededRandom(attempt),
          from: this._path,
        });
        if (p) return p;
      }
    }
    return this.solve();
  }

  solve() {
    for (let attempt = 0; attempt < 200; attempt++) {
      const p = findPath(this.cols, this.rows, this.walls, this.start, { random: new SeededRandom(attempt) });
      if (p) return p;
    }
    for (let attempt = 200; attempt < 260; attempt++) {
      const p = findPath(this.cols, this.rows, this.walls, this.start, {
        random: new SeededRandom(attempt),
        budget: 25000,
      });
      if (p) return p;
    }
    return findPath(this.cols, this.rows, this.walls, this.start, { budget: 200000 });
  }
}

function adjacent(cols, a, b) {
  const ra = Math.floor(a / cols);
  const ca = a % cols;
  const rb = Math.floor(b / cols);
  const cb = b % cols;
  return Math.abs(ra - rb) + Math.abs(ca - cb) === 1;
}

function validPath(cols, walls, start, path) {
  if (path.length === 0 || path[0] !== start) return false;
  const seen = new Set();
  for (const i of path) {
    if (i < 0 || i >= walls.length || walls[i] || seen.has(i)) return false;
    seen.add(i);
  }
  for (let k = 1; k < path.length; k++) if (!adjacent(cols, path[k - 1], path[k])) return false;
  return true;
}

const adjacencyCache = new Map();

/** 每格上、右、下、左的相邻格（固定顺序）。 */
function adjacency(cols, rows) {
  const key = cols * 1000 + rows;
  let adj = adjacencyCache.get(key);
  if (!adj) {
    adj = [];
    for (let i = 0; i < cols * rows; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const list = [];
      if (r > 0) list.push(i - cols);
      if (c < cols - 1) list.push(i + 1);
      if (r < rows - 1) list.push(i + cols);
      if (c > 0) list.push(i - 1);
      adj.push(list);
    }
    adjacencyCache.set(key, adj);
  }
  return adj;
}

function pickSolvableStart(cols, rows, walls, rng) {
  const adj = adjacency(cols, rows);
  const open = [];
  for (let i = 0; i < walls.length; i++) if (!walls[i]) open.push(i);
  if (open.length < 2) return null;

  const seen = new Set([open[0]]);
  const queue = [open[0]];
  while (queue.length > 0) {
    for (const j of adj[queue.pop()]) {
      if (!walls[j] && !seen.has(j)) {
        seen.add(j);
        queue.push(j);
      }
    }
  }
  if (seen.size !== open.length) return null;

  const deadEnds = open.filter((i) => adj[i].filter((j) => !walls[j]).length === 1);
  if (deadEnds.length > 2) return null;

  const color = (i) => (Math.floor(i / cols) + (i % cols)) % 2;
  const black = open.filter((i) => color(i) === 0).length;
  const diff = black - (open.length - black);
  if (Math.abs(diff) > 1) return null;

  const base = deadEnds.length > 0 ? deadEnds : open;
  const candidates = base.filter((i) => diff === 0 || color(i) === (diff > 0 ? 0 : 1));
  shuffleWith(candidates, rng);
  for (const s of candidates.slice(0, 2)) {
    if (findPath(cols, rows, walls, s, { random: rng }) != null) return s;
  }
  return null;
}

/** 深度优先搜索一条走遍所有空格的路径；传入 from 时只找以它开头的解。 */
export function findPath(cols, rows, walls, start, { random = null, budget = 3000, from = null } = {}) {
  const n = cols * rows;
  const adj = adjacency(cols, rows);
  const total = walls.filter((w) => !w).length;
  const visited = walls.slice();
  const path = from ? from.slice() : [];
  if (path.length === 0) path.push(start);
  for (const i of path) visited[i] = true;
  let nodes = 0;
  const mark = new Array(n).fill(0);
  const queue = new Array(n).fill(0);
  let stamp = 0;

  const onward = (c) => {
    let k = 0;
    for (const j of adj[c]) if (!visited[j]) k++;
    return k;
  };

  const feasible = (cur) => {
    const remaining = total - path.length;
    if (remaining === 0) return true;
    let deadEnds = 0;
    for (let v = 0; v < n; v++) {
      if (visited[v]) continue;
      let exits = 0;
      for (const j of adj[v]) if (!visited[j] || j === cur) exits++;
      if (exits === 0) return false;
      if (exits === 1 && ++deadEnds > 1) return false;
    }
    stamp++;
    let head = 0;
    let tail = 0;
    for (const j of adj[cur]) {
      if (!visited[j]) {
        mark[j] = stamp;
        queue[tail++] = j;
      }
    }
    while (head < tail) {
      for (const j of adj[queue[head++]]) {
        if (!visited[j] && mark[j] !== stamp) {
          mark[j] = stamp;
          queue[tail++] = j;
        }
      }
    }
    return tail === remaining;
  };

  const dfs = (cur) => {
    if (path.length === total) return true;
    if (++nodes > budget) return false;
    const options = [];
    for (const j of adj[cur]) if (!visited[j]) options.push(j);
    if (random) shuffleWith(options, random);
    const degrees = options.map(onward);
    for (let a = 1; a < options.length; a++) {
      const o = options[a];
      const d = degrees[a];
      let b = a - 1;
      while (b >= 0 && degrees[b] > d) {
        options[b + 1] = options[b];
        degrees[b + 1] = degrees[b];
        b--;
      }
      options[b + 1] = o;
      degrees[b + 1] = d;
    }
    for (const j of options) {
      visited[j] = true;
      path.push(j);
      if (feasible(j) && dfs(j)) return true;
      visited[j] = false;
      path.pop();
      if (nodes > budget) return false;
    }
    return false;
  };

  if (!feasible(path[path.length - 1])) return null;
  return dfs(path[path.length - 1]) ? path : null;
}
