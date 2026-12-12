// 数方：画面与交互。
import { C, alpha } from '../../ui/theme.js';
import { chunky, text, fillRRect, rrectPath, circle } from '../../ui/draw.js';
import { ShikakuPuzzle, configFor, Rect } from './logic.js';
import { drawStats, clockItem, hintRow, STAT_H } from '../common.js';

const RECT_COLORS = ['#A6F0D0', '#FFE680', '#A8DCFF', '#D5C4FF', '#FFC2D9', '#FFC7A6', '#CCF09D'];
const SLOP = 8;

export class View {
  constructor(session) {
    this.s = session;
    this.app = session.app;
    const cfg = configFor(session.mode.id);
    const saved = session.savedState;
    let restored = null;
    if (saved && saved.puzzle) {
      try {
        const p = ShikakuPuzzle.fromJson(saved.puzzle);
        if (p.size === cfg.size) restored = p;
      } catch (e) {
        restored = null;
      }
    }
    this.puzzle = restored || ShikakuPuzzle.generate(cfg.size, cfg.maxArea, session.createRandom());
    this.clock = session.createClock({ initialElapsedMs: restored ? saved.elapsedMs || 0 : 0, onBackground: () => this.save() });
    this.picking = false;
    this.g = null; // 当前手势
    if (!this.puzzle.solved) this.clock.start();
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

  get preview() {
    const g = this.g;
    if (!g || !g.start || !g.current) return null;
    return Rect.fromCorners(g.start[0], g.start[1], g.current[0], g.current[1]);
  }

  _toggleHint() {
    const { puzzle, app } = this;
    if (puzzle.solved) return;
    if (!this.picking && puzzle.hintsLeft <= 0) {
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    app.haptics.tap();
    app.sound.play('tap');
    this.picking = !this.picking;
  }

  _useHint(r, c) {
    const { app } = this;
    if (!this.puzzle.applyHint(r * this.puzzle.size + c)) {
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    app.haptics.success();
    app.sound.play('hint');
    this.picking = false;
    this._afterChange();
  }

  _exact(lx, ly, cell) {
    const n = this.puzzle.size;
    const c = Math.floor(lx / cell);
    const r = Math.floor(ly / cell);
    if (r < 0 || c < 0 || r >= n || c >= n) return null;
    return [r, c];
  }

  _clamped(lx, ly, cell) {
    const n = this.puzzle.size;
    return [Math.max(0, Math.min(n - 1, Math.floor(ly / cell))), Math.max(0, Math.min(n - 1, Math.floor(lx / cell)))];
  }

  _panStart(lx, ly, cell) {
    const rc = this._exact(lx, ly, cell);
    const g = this.g;
    if (!rc) return;
    if (this.puzzle.rectAt(rc[0], rc[1])) {
      g.pressExisting = rc;
      g.dragged = false;
      return;
    }
    g.start = rc;
    g.current = rc;
  }

  _panUpdate(lx, ly, cell) {
    const g = this.g;
    const rc = this._clamped(lx, ly, cell);
    if (g.pressExisting) {
      if (rc[0] !== g.pressExisting[0] || rc[1] !== g.pressExisting[1]) g.dragged = true;
      return;
    }
    if (!g.start || (rc[0] === g.current[0] && rc[1] === g.current[1])) return;
    this.app.haptics.tap();
    this.app.sound.play('tap');
    g.current = rc;
  }

  _panEnd() {
    const { puzzle, app } = this;
    const g = this.g;
    if (g.pressExisting) {
      if (!g.dragged && puzzle.removeAt(g.pressExisting[0], g.pressExisting[1])) {
        app.haptics.tap();
        app.sound.play('soft');
        this.save();
      } else if (g.dragged) {
        app.haptics.error();
        app.sound.play('error');
      }
      return;
    }
    const rect = this.preview;
    if (!rect || puzzle.solved || Rect.area(rect) === 1) return;
    if (!puzzle.place(rect)) {
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    const valid = puzzle.isRectValid(rect);
    valid ? app.haptics.light() : app.haptics.tap();
    app.sound.play(valid && !puzzle.solved ? 'ding' : 'pop');
    this._afterChange();
  }

  _tapAt(lx, ly, cell) {
    const rc = this._exact(lx, ly, cell);
    if (!rc || this.puzzle.solved) return;
    if (this.picking) {
      this._useHint(rc[0], rc[1]);
      return;
    }
    if (this.puzzle.removeAt(rc[0], rc[1])) {
      this.app.haptics.tap();
      this.app.sound.play('soft');
      this.save();
    }
  }

  _afterChange() {
    const { puzzle } = this;
    const solved = puzzle.solved;
    if (solved) {
      this.clock.stop();
      this.picking = false;
    }
    this.save();
    if (!solved) return;
    const hints = puzzle.hintsUsed;
    const details = [['矩形数', `${puzzle.clueCount} 块`]];
    if (hints > 0) details.push(['使用提示', `${hints} 次`]);
    this.s.onFinish({ score: this.clock.elapsedMs, durationMs: this.clock.elapsedMs, assisted: hints > 0, details });
  }

  get _status() {
    const p = this.puzzle;
    if (p.solved) return '分割完成！';
    if (this.picking) return '点任意一格，画出并锁定覆盖它的正确矩形';
    const pv = this.preview;
    if (pv && Rect.area(pv) > 1) {
      if (p.hasOverlap(pv)) return '与已有矩形重叠，请先点击已有矩形清除';
      return `正在框选：${Rect.width(pv)}×${Rect.height(pv)} = ${Rect.area(pv)} 格`;
    }
    return '空白处拖动框出矩形，点击已有矩形可清除';
  }

  render(ctx, ui, x, y, w, h) {
    const p = this.puzzle;
    drawStats(ctx, x, y, w, [
      clockItem(this.clock),
      { icon: 'grid', label: '矩形', value: `${p.validRectCount}/${p.clueCount}`, color: p.solved ? C.mint : C.paper },
    ]);
    const bottomH = 43;
    const top = y + STAT_H + 16;
    const avail = y + h - bottomH - 12 - top;
    const side = Math.min(w, avail);
    const bx = x + (w - side) / 2;
    const by = top + (avail - side) / 2;
    chunky(ctx, bx, by, side, side - 4, { color: C.paper, radius: 20 });
    const pad = 8;
    const inner = side - 4 - pad * 2;
    const ox = bx + pad;
    const oy = by + pad;
    const pv = this.preview;
    drawBoard(ctx, ox, oy, inner, p.size, p.clues, p.rects, (r) => p.isRectValid(r), (r) => p.isHinted(r), pv, pv && p.hasOverlap(pv), this.picking);
    const cell = inner / p.size;
    ui.region('sk-board', ox, oy, inner, inner, {
      drag: {
        start: (lx, ly) => {
          this.g = { x0: lx, y0: ly, panning: false };
        },
        move: (lx, ly) => {
          const g = this.g;
          if (!g || this.picking || p.solved) return;
          if (!g.panning) {
            if (Math.hypot(lx - g.x0, ly - g.y0) < SLOP) return;
            g.panning = true;
            this._panStart(g.x0, g.y0, cell);
          }
          this._panUpdate(lx, ly, cell);
        },
        end: () => {
          const g = this.g;
          if (!g) return;
          if (g.panning) this._panEnd();
          else this._tapAt(g.x0, g.y0, cell);
          this.g = null;
        },
      },
    });
    hintRow(ctx, ui, x, y + h - bottomH, w, {
      left: p.hintsLeft,
      picking: this.picking || !!(pv && Rect.area(pv) > 1),
      enabled: !p.solved && (this.picking || p.hintsLeft > 0),
      onTap: () => this._toggleHint(),
      status: this._status,
    });
  }
}

function drawBoard(ctx, ox, oy, inner, size, clues, rects, isValid, isHinted, preview, blocked, picking) {
  const cell = inner / size;
  ctx.strokeStyle = alpha(C.ink, 0.14);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= size; i++) {
    const p = i * cell;
    ctx.moveTo(ox + p, oy);
    ctx.lineTo(ox + p, oy + inner);
    ctx.moveTo(ox, oy + p);
    ctx.lineTo(ox + inner, oy + p);
  }
  ctx.stroke();
  const rad = Math.max(5, cell * 0.16);
  for (const r of rects) {
    const valid = isValid(r);
    const ci = (r[0] * 7 + r[1] * 3 + r[2] * 5 + r[3]) % RECT_COLORS.length;
    const rx = ox + r[1] * cell + 2;
    const ry = oy + r[0] * cell + 2;
    const rw = Rect.width(r) * cell - 4;
    const rh = Rect.height(r) * cell - 4;
    fillRRect(ctx, rx, ry, rw, rh, rad, valid ? RECT_COLORS[ci] : alpha(C.coral, 0.32));
    rrectPath(ctx, rx, ry, rw, rh, rad);
    ctx.strokeStyle = valid ? C.ink : C.coral;
    ctx.lineWidth = valid ? 2.2 : 1.8;
    ctx.stroke();
    if (isHinted(r)) circle(ctx, ox + (r[3] + 0.82) * cell, oy + (r[0] + 0.18) * cell, Math.max(2.6, cell * 0.055), C.ink);
  }
  if (preview && Rect.area(preview) > 1) {
    const rx = ox + preview[1] * cell + 1.5;
    const ry = oy + preview[0] * cell + 1.5;
    const rw = Rect.width(preview) * cell - 3;
    const rh = Rect.height(preview) * cell - 3;
    fillRRect(ctx, rx, ry, rw, rh, rad, alpha(blocked ? C.coral : C.sky, 0.36));
    rrectPath(ctx, rx, ry, rw, rh, rad);
    ctx.strokeStyle = blocked ? C.coral : C.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  if (picking) {
    ctx.strokeStyle = C.sky;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < size * size; i++) {
      const r = Math.floor(i / size);
      const c = i % size;
      ctx.strokeRect(ox + c * cell + 2, oy + r * cell + 2, cell - 4, cell - 4);
    }
  }
  const fs = Math.max(11, Math.min(22, cell * 0.44));
  for (let i = 0; i < clues.length; i++) {
    const v = clues[i];
    if (v <= 0) continue;
    const r = Math.floor(i / size);
    const c = i % size;
    text(ctx, `${v}`, ox + (c + 0.5) * cell, oy + (r + 0.5) * cell + 1, { size: fs, weight: 900, align: 'center' });
  }
}

export function drawCover(ctx, x, y, s) {
  ctx.fillStyle = C.paper;
  ctx.fillRect(x, y, s, s);
  const rects = [
    [0, 0, 0, 2],
    [1, 0, 2, 1],
    [1, 2, 2, 2],
  ];
  drawBoard(ctx, x + 7, y + 7, s - 14, 3, [0, 3, 0, 4, 0, 2, 0, 0, 0], rects, () => true, () => false, null, false, false);
}
