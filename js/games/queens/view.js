// 皇冠：画面与交互。
import { C, alpha } from '../../ui/theme.js';
import { chunky, rrectPath, fillRRect, circle } from '../../ui/draw.js';
import { easeOutBack, easeOutCubic, clamp01 } from '../../ui/anim.js';
import { QueensPuzzle, sizeFor, EMPTY, CROSS, CROWN } from './logic.js';
import { drawStats, clockItem, hintRow, STAT_H } from '../common.js';

const PALETTE = ['#FFE57F', '#9BE7C8', '#9AD9FF', '#CBB9FF', '#FFB8D2', '#FFAB94', '#C4EA8C', '#A6EBE8', '#FFCF96', '#E7C6FF'];
const GOLD = '#FFD23F';
const GOLD_DEEP = '#FFA928';
const CORAL_DEEP = '#E8664D';
const DOUBLE_TAP_MS = 320;
const DUR = { crownIn: 420, crossIn: 220, markOut: 180, shake: 520, flash: 600, crossFade: 420, winStagger: 60, winBounce: 480 };
const lengthFor = (to) => (to === CROWN ? DUR.crownIn : to === CROSS ? DUR.crossIn : DUR.markOut);
const easeIn = (t) => t * t * t;

export class View {
  constructor(session) {
    this.s = session;
    this.app = session.app;
    const size = sizeFor(session.mode.id);
    const saved = session.savedState;
    let restored = null;
    if (saved && saved.puzzle) {
      try {
        const p = QueensPuzzle.fromJson(saved.puzzle);
        if (p.size === size) restored = p;
      } catch (e) {
        restored = null;
      }
    }
    this.puzzle = restored || QueensPuzzle.generate(size, session.createRandom());
    this.clock = session.createClock({ initialElapsedMs: restored ? saved.elapsedMs || 0 : 0, onBackground: () => this.save() });
    this.picking = false;
    this.anim = { marks: new Map(), shakes: new Map(), flashes: new Map(), winStart: null };
    this.gesture = null;
    this.lastTap = null; // { cell, until }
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

  /** 修改棋盘：为变化的格子、新冲突和通关安排动画。 */
  _mutate(change) {
    const p = this.puzzle;
    const before = [];
    for (let i = 0; i < p.cellCount; i++) before.push(p.markAt(i));
    const conflictsBefore = new Set(p.conflicts);
    const wasSolved = p.solved;
    const result = change();
    const now = Date.now();
    let longest = 0;
    for (let i = 0; i < p.cellCount; i++) {
      const to = p.markAt(i);
      if (to !== before[i]) {
        this.anim.marks.set(i, { from: before[i], to, start: now });
        longest = Math.max(longest, lengthFor(to));
      }
    }
    for (const i of p.conflicts) {
      if (!conflictsBefore.has(i)) {
        this.anim.shakes.set(i, now);
        longest = Math.max(longest, DUR.shake);
      }
    }
    if (!wasSolved && p.solved) {
      this.anim.winStart = now;
      longest = Math.max(longest, DUR.winStagger * (p.size - 1) + DUR.winBounce);
    }
    if (longest) this.app.animate(longest + 40);
    return result;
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

  _useHint(i) {
    const { app } = this;
    const applied = this._mutate(() => this.puzzle.applyHint(i));
    if (!applied) {
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    this.anim.flashes.set(i, Date.now());
    app.animate(DUR.flash + 40);
    app.haptics.success();
    app.sound.play('hint');
    this.picking = false;
    this._afterChange();
  }

  _tapCell(i) {
    const { puzzle, app } = this;
    if (puzzle.solved) return;
    if (this.picking) {
      this.lastTap = null;
      this._useHint(i);
      return;
    }
    if (puzzle.isHinted(i)) {
      this.lastTap = null;
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    const now = Date.now();
    if (this.lastTap && this.lastTap.cell === i && now < this.lastTap.until) {
      this.lastTap = null;
      const before = puzzle.conflicts.size;
      this._mutate(() => puzzle.placeCrown(i));
      const conflict = puzzle.conflicts.size > before;
      conflict ? app.haptics.error() : app.haptics.light();
      app.sound.play(conflict ? 'error' : 'pop');
      this._afterChange();
      return;
    }
    if (puzzle.markAt(i) === CROWN) {
      this.lastTap = null;
      this._mutate(() => puzzle.toggleCross(i));
      app.haptics.tap();
      app.sound.play('soft');
      this._afterChange();
      return;
    }
    this.lastTap = { cell: i, until: now + DOUBLE_TAP_MS };
    this._mutate(() => puzzle.toggleCross(i));
    app.haptics.tap();
    app.sound.play(puzzle.markAt(i) === CROSS ? 'tick' : 'soft');
    this.save();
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
    const details = [['棋盘', `${puzzle.size}×${puzzle.size}`]];
    if (hints > 0) details.push(['使用提示', `${hints} 次`]);
    this.s.onFinish({ score: this.clock.elapsedMs, durationMs: this.clock.elapsedMs, assisted: hints > 0, details });
  }

  get _status() {
    const p = this.puzzle;
    if (p.solved) return '全部就位！';
    if (this.picking) return '点一格，揭晓并锁定它是皇冠还是 ×';
    if (p.conflicts.size > 0) return '红框皇冠存在同行、同列、同区或相邻冲突';
    return '单击或滑动切换 ×，双击放置皇冠';
  }

  _cellAt(lx, ly, cell) {
    const n = this.puzzle.size;
    const c = Math.floor(lx / cell);
    const r = Math.floor(ly / cell);
    if (c < 0 || r < 0 || c >= n || r >= n) return -1;
    return r * n + c;
  }

  render(ctx, ui, x, y, w, h) {
    const p = this.puzzle;
    drawStats(ctx, x, y, w, [
      clockItem(this.clock),
      {
        icon: 'premium',
        label: '皇冠',
        value: `${p.crownCount}/${p.size}`,
        color: p.solved ? C.lemon : p.conflicts.size > 0 ? C.coral : C.paper,
      },
    ]);
    const bottomH = 43;
    const top = y + STAT_H + 16;
    const avail = y + h - bottomH - 12 - top;
    const side = Math.min(w, avail);
    const bx = x + (w - side) / 2;
    const by = top + (avail - side) / 2;
    chunky(ctx, bx, by, side, side - 4, { color: C.ink, radius: 20 });
    const pad = 6;
    const inner = side - 4 - pad * 2;
    const ox = bx + pad;
    const oy = by + pad;
    ctx.save();
    rrectPath(ctx, ox, oy, inner, inner, 14);
    ctx.clip();
    drawBoard(ctx, ox, oy, inner, p, this.picking, this.anim, this.app.now);
    ctx.restore();
    const cell = inner / p.size;
    ui.region('qn-board', ox, oy, inner, inner, {
      drag: {
        start: (lx, ly) => {
          if (this.picking || p.solved) {
            this.gesture = { tapOnly: true, cell: this._cellAt(lx, ly, cell) };
            return;
          }
          const i = this._cellAt(lx, ly, cell);
          this.gesture = { down: i, sweeping: false, last: i, cross: i >= 0 && p.markAt(i) !== CROSS };
        },
        move: (lx, ly) => {
          const g = this.gesture;
          if (!g || g.tapOnly || p.solved) return;
          const i = this._cellAt(lx, ly, cell);
          if (i < 0) return;
          if (!g.sweeping && i === g.down) return;
          let changed = false;
          this._mutate(() => {
            if (!g.sweeping) {
              g.sweeping = true;
              this.lastTap = null;
              if (g.down >= 0 && p.setCross(g.down, g.cross)) changed = true;
            }
            if (i !== g.last) {
              g.last = i;
              if (p.setCross(i, g.cross)) changed = true;
            }
          });
          if (changed) {
            this.app.haptics.tap();
            this.app.sound.play(g.cross ? 'tick' : 'soft');
          }
        },
        end: () => {
          const g = this.gesture;
          this.gesture = null;
          if (!g) return;
          if (g.tapOnly) {
            if (g.cell >= 0) this._tapCell(g.cell);
            return;
          }
          if (g.sweeping) {
            this.save();
            return;
          }
          if (g.down >= 0) this._tapCell(g.down);
        },
      },
    });
    hintRow(ctx, ui, x, y + h - bottomH, w, {
      left: p.hintsLeft,
      picking: this.picking,
      enabled: !p.solved && (this.picking || p.hintsLeft > 0),
      onTap: () => this._toggleHint(),
      status: this._status,
    });
  }
}

function drawBoard(ctx, ox, oy, size, p, picking, anim, now) {
  const n = p.size;
  const cell = size / n;
  const prog = (start, len) => (start == null ? 1 : clamp01((now - start) / len));
  const win = !p.solved ? 0 : anim ? prog(anim.winStart, DUR.winStagger * (n - 1) + DUR.winBounce) : 1;
  const crossAlpha = !p.solved ? 1 : 1 - (anim ? prog(anim.winStart, DUR.crossFade) : 1);

  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n);
    const c = i % n;
    const rx = ox + c * cell;
    const ry = oy + r * cell;
    ctx.fillStyle = PALETTE[p.regions[i] % PALETTE.length];
    ctx.fillRect(rx, ry, cell + 0.5, cell + 0.5);
    if (p.hasConflict(i)) {
      const t = easeOutCubic(prog(anim && anim.shakes.get(i), 200));
      const d = cell * 0.08;
      fillRRect(ctx, rx + d, ry + d, cell - d * 2, cell - d * 2, cell * 0.16, alpha(C.coral, 0.3 * t));
      rrectPath(ctx, rx + d, ry + d, cell - d * 2, cell - d * 2, cell * 0.16);
      ctx.strokeStyle = alpha(CORAL_DEEP, t);
      ctx.lineWidth = Math.max(1.6, cell * 0.06);
      ctx.stroke();
    }
    if (p.solved && p.markAt(i) === CROWN) {
      ctx.fillStyle = `rgba(255,255,255,${0.32 * win})`;
      ctx.fillRect(rx, ry, cell, cell);
    }
    const ft = prog(anim && anim.flashes.get(i), DUR.flash);
    if (ft < 1) {
      ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - easeOutCubic(ft))})`;
      ctx.fillRect(rx, ry, cell, cell);
    }
    if (picking && !p.isHinted(i)) {
      const d = cell * 0.09;
      rrectPath(ctx, rx + d, ry + d, cell - d * 2, cell - d * 2, cell * 0.14);
      ctx.strokeStyle = alpha(C.ink, 0.45);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // 网格线：同区细线，跨区粗线
  const thick = Math.max(2.4, cell * 0.065);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (c < n - 1) {
        const same = p.regions[i] === p.regions[i + 1];
        line(ctx, ox + (c + 1) * cell, oy + r * cell, ox + (c + 1) * cell, oy + (r + 1) * cell, same ? alpha(C.ink, 0.18) : C.ink, same ? 1 : thick);
      }
      if (r < n - 1) {
        const same = p.regions[i] === p.regions[i + n];
        line(ctx, ox + c * cell, oy + (r + 1) * cell, ox + (c + 1) * cell, oy + (r + 1) * cell, same ? alpha(C.ink, 0.18) : C.ink, same ? 1 : thick);
      }
    }
  }
  // 标记
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n);
    const cx = ox + ((i % n) + 0.5) * cell;
    const cy = oy + (r + 0.5) * cell;
    const to = p.markAt(i);
    const change = anim && anim.marks.get(i);
    const t = change ? prog(change.start, lengthFor(change.to)) : 1;
    if (change && t >= 1) anim.marks.delete(i);
    if (change && t < 1 && change.from !== to) {
      const k = 1 - easeIn(clamp01(t * 1.8));
      if (change.from === CROSS) drawCross(ctx, cx, cy, cell, k, k, false);
      else if (change.from === CROWN) drawCrown(ctx, cx, cy, cell, k, 0, false);
    }
    if (to === CROSS) {
      drawCross(ctx, cx, cy, cell, 0.45 + 0.55 * easeOutBack(t), t * crossAlpha, p.isHinted(i));
    } else if (to === CROWN) {
      const s = prog(anim && anim.shakes.get(i), DUR.shake);
      const rotation = s < 1 ? Math.sin(s * Math.PI * 6) * 0.28 * (1 - s) : 0;
      let lift = 0;
      if (p.solved && anim && anim.winStart != null) {
        const u = clamp01((now - anim.winStart - DUR.winStagger * r) / DUR.winBounce);
        if (u > 0 && u < 1) {
          lift = -Math.sin(u * Math.PI) * cell * 0.16;
          circle(ctx, cx, cy, cell * (0.26 + 0.3 * easeOutCubic(u)), null, `rgba(255,255,255,${0.9 * (1 - u)})`, Math.max(1.5, cell * 0.06 * (1 - u)));
        }
      }
      const drop = (1 - easeOutCubic(t)) * -cell * 0.14;
      drawCrown(ctx, cx, cy + drop + lift, cell, easeOutBack(t), rotation, p.hasConflict(i));
    }
    if (p.isHinted(i)) {
      const dx = ox + ((i % n) + 0.84) * cell;
      const dy = oy + (r + 0.16) * cell;
      const rad = Math.max(2.5, cell * 0.06);
      circle(ctx, dx, dy, rad, C.ink);
      circle(ctx, dx, dy, rad * 0.42, C.paper);
    }
  }
}

function line(ctx, x1, y1, x2, y2, color, width) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = width > 1 ? 'square' : 'butt';
  ctx.stroke();
}

function drawCross(ctx, cx, cy, cell, scale, a, locked) {
  if (scale <= 0.01 || a <= 0.01) return;
  const d = cell * 0.12 * scale;
  ctx.strokeStyle = alpha(C.ink, (locked ? 0.82 : 0.4) * a);
  ctx.lineWidth = Math.max(2, cell * 0.075) * Math.min(1, Math.max(0.6, scale));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - d, cy - d);
  ctx.lineTo(cx + d, cy + d);
  ctx.moveTo(cx + d, cy - d);
  ctx.lineTo(cx - d, cy + d);
  ctx.stroke();
}

function drawCrown(ctx, cx, cy, cell, scale, rotation, conflict) {
  if (scale <= 0.01) return;
  const s = cell * 0.66;
  ctx.save();
  ctx.translate(cx, cy);
  if (rotation) ctx.rotate(rotation);
  ctx.scale(scale, scale);
  const body = (dy) => {
    ctx.beginPath();
    ctx.moveTo(-0.4 * s, 0.14 * s + dy);
    ctx.lineTo(-0.47 * s, -0.19 * s + dy);
    ctx.lineTo(-0.19 * s, 0.01 * s + dy);
    ctx.lineTo(0, -0.29 * s + dy);
    ctx.lineTo(0.19 * s, 0.01 * s + dy);
    ctx.lineTo(0.47 * s, -0.19 * s + dy);
    ctx.lineTo(0.4 * s, 0.14 * s + dy);
    ctx.closePath();
  };
  const band = (dy) => rrectPath(ctx, -0.43 * s, 0.09 * s + dy, 0.86 * s, 0.22 * s, 0.08 * s);
  const pearls = [
    [-0.47 * s, -0.23 * s],
    [0, -0.34 * s],
    [0.47 * s, -0.23 * s],
  ];
  const pearlR = 0.08 * s;
  const ow = Math.max(1.3, 0.075 * s);
  const drop = 0.08 * s;
  // 实色投影
  ctx.fillStyle = C.ink;
  body(drop);
  ctx.fill();
  band(drop);
  ctx.fill();
  for (const [px, py] of pearls) circle(ctx, px, py + drop, pearlR, C.ink);
  ctx.lineJoin = 'round';
  body(0);
  ctx.fillStyle = conflict ? C.coral : GOLD;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = ow;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.33 * s, -0.04 * s);
  ctx.lineTo(-0.37 * s, -0.12 * s);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1, 0.06 * s);
  ctx.lineCap = 'round';
  ctx.stroke();
  band(0);
  ctx.fillStyle = conflict ? CORAL_DEEP : GOLD_DEEP;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = ow;
  ctx.stroke();
  for (const [px, py] of pearls) circle(ctx, px, py, pearlR, C.paper, C.ink, ow);
  const g = 0.065 * s;
  ctx.beginPath();
  ctx.moveTo(0, 0.2 * s - g);
  ctx.lineTo(g, 0.2 * s);
  ctx.lineTo(0, 0.2 * s + g);
  ctx.lineTo(-g, 0.2 * s);
  ctx.closePath();
  ctx.fillStyle = conflict ? C.paper : C.coral;
  ctx.fill();
  ctx.lineWidth = Math.max(1, 0.05 * s);
  ctx.stroke();
  ctx.restore();
}

let coverPuzzle = null;

export function drawCover(ctx, x, y, s) {
  if (!coverPuzzle) {
    coverPuzzle = new QueensPuzzle(4, [0, 0, 1, 1, 0, 2, 1, 1, 2, 2, 3, 1, 2, 3, 3, 3], [1, 3, 0, 2], new Array(16).fill(EMPTY));
    coverPuzzle.placeCrown(1);
    coverPuzzle.placeCrown(7);
    coverPuzzle.placeCrown(8);
    coverPuzzle.toggleCross(5);
  }
  ctx.fillStyle = C.ink;
  ctx.fillRect(x, y, s, s);
  ctx.save();
  rrectPath(ctx, x + 6, y + 6, s - 12, s - 12, 9);
  ctx.clip();
  drawBoard(ctx, x + 6, y + 6, s - 12, coverPuzzle, false, null, 0);
  ctx.restore();
}
