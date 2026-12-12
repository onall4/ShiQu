// 一笔画：画面与交互。
import { C, alpha, mix } from '../../ui/theme.js';
import { panel, fillRRect, rrectPath, circle } from '../../ui/draw.js';
import { OneStrokePuzzle, configFor } from './logic.js';
import { drawStats, clockItem, hintRow, STAT_H } from '../common.js';

const SLOP = 8;

export class View {
  constructor(session) {
    this.s = session;
    this.app = session.app;
    const config = configFor(session.mode.id);
    const saved = session.savedState;
    let restored = null;
    if (saved && saved.puzzle) {
      try {
        const p = OneStrokePuzzle.fromJson(saved.puzzle);
        if (p.cols === config.cols && p.rows === config.rows) restored = p;
      } catch (e) {
        restored = null;
      }
    }
    this.puzzle = restored || OneStrokePuzzle.generate(config, session.createRandom());
    this.clock = session.createClock({ initialElapsedMs: restored ? saved.elapsedMs || 0 : 0, onBackground: () => this.save() });
    this.picking = false;
    this.drag = null;
    if (!this.puzzle.completed) this.clock.start();
  }

  save() {
    this.s.saveProgress({ elapsedMs: this.clock.elapsedMs, puzzle: this.puzzle.toJson() });
  }

  onHide() {
    this.save();
  }

  dispose() {
    this.save();
    this.clock.dispose();
  }

  _cellAt(lx, ly, cell) {
    const c = Math.floor(lx / cell);
    const r = Math.floor(ly / cell);
    if (c < 0 || r < 0 || c >= this.puzzle.cols || r >= this.puzzle.rows) return -1;
    return r * this.puzzle.cols + c;
  }

  _step(i) {
    const r = this.puzzle.moveTo(i);
    if (r === 'ignored') return false;
    this.app.haptics.tap();
    r === 'extended' ? this.app.sound.note(this.puzzle.path.length - 2) : this.app.sound.play('soft');
    return true;
  }

  _toggleHint() {
    const { puzzle, app } = this;
    if (puzzle.completed) return;
    if (!this.picking && puzzle.hintsLeft <= 0) {
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    app.haptics.tap();
    app.sound.play('tap');
    this.picking = !this.picking;
  }

  _useHint(i) {
    const { app } = this;
    if (!this.puzzle.applyHint(i)) {
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    app.haptics.success();
    app.sound.play('hint');
    this.picking = false;
    this.save();
  }

  _truncateOrStep(i) {
    if (this.puzzle.truncateTo(i)) {
      this.app.haptics.tap();
      this.app.sound.play('soft');
      return true;
    }
    return this._step(i);
  }

  _panStart(lx, ly, cell) {
    const i = this._cellAt(lx, ly, cell);
    this.drag.lastX = lx;
    this.drag.lastY = ly;
    this.drag.lastCell = i;
    if (i < 0 || this.puzzle.completed) return;
    if (this._truncateOrStep(i) && this.puzzle.completed) this._afterChange();
  }

  _panUpdate(lx, ly, cell) {
    const d = this.drag;
    const fx = d.lastX;
    const fy = d.lastY;
    d.lastX = lx;
    d.lastY = ly;
    // 沿手指轨迹每 1/4 格取一个点，划得再快也不会漏格
    const dist = Math.hypot(lx - fx, ly - fy);
    const steps = Math.max(1, Math.ceil(dist / (cell / 4)));
    let changed = false;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const i = this._cellAt(fx + (lx - fx) * t, fy + (ly - fy) * t, cell);
      if (i < 0 || i === d.lastCell) continue;
      d.lastCell = i;
      if (this._step(i)) changed = true;
      if (this.puzzle.completed) break;
    }
    if (changed && this.puzzle.completed) this._afterChange();
  }

  _tapAt(lx, ly, cell) {
    const i = this._cellAt(lx, ly, cell);
    if (i < 0) return;
    if (this.picking) {
      this._useHint(i);
      return;
    }
    if (!this._truncateOrStep(i)) return;
    this._afterChange();
  }

  _afterChange() {
    const { puzzle } = this;
    const done = puzzle.completed;
    if (done) {
      this.clock.stop();
      this.picking = false;
    }
    this.save();
    if (!done) return;
    const hints = puzzle.hintsUsed;
    const details = [['格子', `${puzzle.openCount} 格`]];
    if (hints > 0) details.push(['使用提示', `${hints} 次`]);
    this.s.onFinish({ score: this.clock.elapsedMs, durationMs: this.clock.elapsedMs, assisted: hints > 0, details });
  }

  render(ctx, ui, x, y, w, h) {
    const p = this.puzzle;
    drawStats(ctx, x, y, w, [
      clockItem(this.clock),
      { label: '进度', value: `${p.path.length}/${p.openCount}`, accent: p.completed },
    ]);
    const bottomH = 43;
    const top = y + STAT_H + 16;
    const availH = y + h - bottomH - 12 - top;
    const pad = 8;
    const cell = Math.min((w - pad * 2) / p.cols, (availH - pad * 2 - 4) / p.rows);
    const bw = cell * p.cols + pad * 2;
    const bh = cell * p.rows + pad * 2;
    const bx = x + (w - bw) / 2;
    const by = top + (availH - bh) / 2;
    panel(ctx, bx, by, bw, bh, { color: C.creamDeep, radius: 10, border: null });
    const ox = bx + pad;
    const oy = by + pad;
    drawBoard(ctx, ox, oy, cell, p.cols, p.rows, p.walls, p.start, p.path, p.completed, p.hints, this.picking);
    ui.region('os-board', ox, oy, cell * p.cols, cell * p.rows, {
      drag: {
        start: (lx, ly) => {
          this.drag = { x0: lx, y0: ly, panning: false };
        },
        move: (lx, ly) => {
          const d = this.drag;
          if (!d || this.picking) return;
          if (!d.panning) {
            if (Math.hypot(lx - d.x0, ly - d.y0) < SLOP) return;
            d.panning = true;
            this._panStart(d.x0, d.y0, cell);
          }
          this._panUpdate(lx, ly, cell);
        },
        end: (lx, ly) => {
          const d = this.drag;
          this.drag = null;
          if (!d) return;
          if (d.panning) this.save();
          else this._tapAt(d.x0, d.y0, cell);
        },
      },
    });
    hintRow(ctx, ui, x, y + h - bottomH, w, {
      left: p.hintsLeft,
      picking: this.picking,
      enabled: !p.completed && (this.picking || p.hintsLeft > 0),
      onTap: () => this._toggleHint(),
      status: this.picking ? '答案可能不止一种，提示按同一种固定走法给出。点一个格子看它的走向' : '',
    });
  }
}

function drawBoard(ctx, ox, oy, cell, cols, rows, walls, start, path, completed, hints, picking) {
  const gap = Math.max(2, cell * 0.07);
  const radius = cell * 0.12;
  const trail = mix(C.paper, C.lemon, 0.55);
  const visited = new Set(path);
  const center = (i) => [ox + ((i % cols) + 0.5) * cell, oy + (Math.floor(i / cols) + 0.5) * cell];
  const bw = Math.max(1.5, cell * 0.04);
  for (let i = 0; i < cols * rows; i++) {
    const rx = ox + (i % cols) * cell + gap / 2;
    const ry = oy + Math.floor(i / cols) * cell + gap / 2;
    const s = cell - gap;
    if (walls[i]) {
      fillRRect(ctx, rx, ry, s, s, radius, alpha(C.ink, 0.78));
      continue;
    }
    fillRRect(ctx, rx, ry, s, s, radius, visited.has(i) ? trail : C.paper);
    if (picking && !hints.has(i)) {
      rrectPath(ctx, rx + bw / 2, ry + bw / 2, s - bw, s - bw, radius);
      ctx.strokeStyle = C.seal;
      ctx.lineWidth = bw * 2;
    } else {
      rrectPath(ctx, rx, ry, s, s, radius);
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = bw;
    }
    ctx.stroke();
  }
  // 提示：参考路线在这格的走向
  for (const [i, { from, to }] of hints) {
    const [cx, cy] = center(i);
    ctx.strokeStyle = C.seal;
    ctx.lineWidth = cell * 0.24;
    ctx.lineCap = 'round';
    for (const nb of [from, to]) {
      if (nb == null) continue;
      const [nx, ny] = center(nb);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo((cx + nx) / 2, (cy + ny) / 2);
      ctx.stroke();
    }
    if (to == null) {
      circle(ctx, cx, cy, cell * 0.16, C.seal);
      continue;
    }
    const [tx, ty] = center(to);
    const dx = (tx - cx) / cell;
    const dy = (ty - cy) / cell;
    const at = (along, side) => [cx + (dx * along - dy * side) * cell, cy + (dy * along + dx * side) * cell];
    const a = at(0.44, 0);
    const b = at(0.24, 0.13);
    const c = at(0.24, -0.13);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.closePath();
    ctx.fillStyle = alpha(C.ink, 0.75);
    ctx.fill();
  }
  if (path.length > 1) {
    ctx.beginPath();
    const [sx, sy] = center(path[0]);
    ctx.moveTo(sx, sy);
    for (let k = 1; k < path.length; k++) {
      const [px, py] = center(path[k]);
      ctx.lineTo(px, py);
    }
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = cell * 0.18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  const [sx, sy] = center(start);
  circle(ctx, sx, sy, cell * 0.17, C.ink);
  if (path.length > 1 && !completed) {
    const [ex, ey] = center(path[path.length - 1]);
    circle(ctx, ex, ey, cell * 0.22, null, C.ink, cell * 0.08);
  }
}

export function drawCover(ctx, x, y, s) {
  ctx.fillStyle = C.creamDeep;
  ctx.fillRect(x, y, s, s);
  const walls = Array.from({ length: 9 }, (_, i) => i === 5);
  const cell = (s - 20) / 3;
  drawBoard(ctx, x + 10, y + 10, cell, 3, 3, walls, 6, [6, 3, 0, 1, 4, 7, 8], false, new Map(), false);
}
