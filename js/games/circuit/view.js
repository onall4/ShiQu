// 回路：画面与交互。
import { C } from '../../ui/theme.js';
import { chunky, fillRRect, strokeRRect, circle } from '../../ui/draw.js';
import { icon } from '../../ui/icons.js';
import { easeOutBack, progress } from '../../ui/anim.js';
import { CircuitPuzzle, Dir } from './logic.js';
import { standardLayout, drawStats, clockItem, hintRow, grid } from '../common.js';

const POWER = C.lemon;
const IDLE = '#6E6690';

export function sizeFor(modeId) {
  switch (modeId) {
    case 'size4':
      return 4;
    case 'easy':
      return 5;
    case 'hard':
      return 7;
    case 'size8':
      return 8;
    case 'size9':
      return 9;
    case 'size10':
      return 10;
    default:
      return 6;
  }
}

export class View {
  constructor(session) {
    this.s = session;
    this.app = session.app;
    const size = sizeFor(session.mode.id);
    const saved = session.savedState;
    let restored = null;
    if (saved && saved.puzzle) {
      try {
        const p = CircuitPuzzle.fromJson(saved.puzzle);
        if (p.size === size) restored = p;
      } catch (e) {
        restored = null;
      }
    }
    this.puzzle = restored || CircuitPuzzle.generate(size, session.createRandom());
    this.clock = session.createClock({ initialElapsedMs: restored ? saved.elapsedMs || 0 : 0, onBackground: () => this.save() });
    this.picking = false;
    // 每格旋转动画：显示角度从 from 转到 to
    this.anim = new Map();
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

  _animate(i, fromTurns) {
    this.anim.set(i, { from: fromTurns, start: Date.now() });
    this.app.animate(200);
  }

  _onTap(i) {
    const { puzzle, app } = this;
    if (puzzle.solved) return;
    if (this.picking) {
      this._useHint(i);
      return;
    }
    if (puzzle.isHinted(i)) {
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    const before = puzzle.poweredCount;
    const fromTurns = puzzle.turnsAt(i);
    puzzle.rotate(i);
    this._animate(i, fromTurns);
    const lit = puzzle.poweredCount > before;
    lit ? app.haptics.light() : app.haptics.tap();
    app.sound.play(lit && !puzzle.solved ? 'ding' : 'tick');
    this._afterChange();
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
    const { puzzle, app } = this;
    if (puzzle.isHinted(i)) {
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    const fromTurns = puzzle.turnsAt(i);
    puzzle.applyHint(i);
    this._animate(i, fromTurns);
    this.picking = false;
    app.haptics.success();
    app.sound.play('hint');
    this._afterChange();
  }

  _afterChange() {
    const { puzzle } = this;
    const solved = puzzle.solved;
    if (solved) this.clock.stop();
    this.save();
    if (!solved) return;
    const hints = puzzle.hintsUsed;
    const details = [['旋转次数', `${puzzle.moves}`]];
    if (hints > 0) details.push(['使用提示', `${hints} 次`]);
    this.s.onFinish({ score: this.clock.elapsedMs, durationMs: this.clock.elapsedMs, assisted: hints > 0, details });
  }

  get _status() {
    if (this.puzzle.solved) return '全部点亮！';
    if (this.picking) return '点一块格子，它会被转到正确方向并锁定';
    return '点击格子旋转导线';
  }

  render(ctx, ui, x, y, w, h) {
    const { puzzle } = this;
    const L = standardLayout(x, y, w, h);
    drawStats(ctx, x, L.statY, w, [
      clockItem(this.clock),
      { icon: 'rotate', label: '旋转', value: `${puzzle.moves}` },
      {
        icon: 'bolt',
        label: '通电',
        value: `${puzzle.poweredCount}/${puzzle.cellCount}`,
        color: puzzle.solved ? C.lemon : C.paper,
      },
    ]);

    const { x: bx, y: by, side } = L.board;
    const n = puzzle.size;
    const pad = n >= 8 ? 6 : 8;
    const gap = n >= 8 ? 2 : 3;
    chunky(ctx, bx, by, side, side - 4, { color: C.board, radius: 22 });
    const g = grid(bx, by - 1, side, n, pad + 2, gap);
    const now = this.app.now;
    for (let i = 0; i < n * n; i++) {
      const p = g.pos(i);
      const hinted = puzzle.isHinted(i);
      const selectable = this.picking && !hinted;
      const bg = hinted ? '#4A4268' : puzzle.solved ? '#3D3560' : C.boardCell;
      fillRRect(ctx, p.x, p.y, g.cell, g.cell, Math.min(8, g.cell * 0.2), bg);
      if (selectable) strokeRRect(ctx, p.x, p.y, g.cell, g.cell, Math.min(8, g.cell * 0.2), C.lemon, 1.5);
      // 旋转动画
      const turns = puzzle.turnsAt(i);
      let shown = turns;
      const a = this.anim.get(i);
      if (a) {
        const t = progress(now, a.start, 160);
        shown = a.from + (turns - a.from) * easeOutBack(t);
        if (t >= 1) this.anim.delete(i);
      }
      ctx.save();
      ctx.translate(p.x + g.cell / 2, p.y + g.cell / 2);
      ctx.rotate((shown * Math.PI) / 2);
      drawWire(ctx, g.cell, puzzle.baseMask(i), puzzle.isPowered(i), i === puzzle.source, puzzle.isEndpoint(i));
      ctx.restore();
      if (i === puzzle.source) icon(ctx, 'bolt', p.x + g.cell / 2, p.y + g.cell / 2, g.cell * 0.34, C.ink);
      if (hinted) icon(ctx, 'lock', p.x + g.cell - 8, p.y + 8, 10, '#B9B0DA');
      ui.region(`cell-${i}`, p.x - gap / 2, p.y - gap / 2, g.cell + gap, g.cell + gap, { onTap: () => this._onTap(i) });
    }

    hintRow(ctx, ui, x, L.bottomY, w, {
      left: puzzle.hintsLeft,
      picking: this.picking,
      enabled: !puzzle.solved && (this.picking || puzzle.hintsLeft > 0),
      onTap: () => this._toggleHint(),
      status: this._status,
    });
  }
}

/** 以 (0,0) 为中心画一格导线（已旋转到 mask 的原始朝向）。 */
function drawWire(ctx, s, mask, powered, isSource, isEndpoint) {
  const half = s / 2;
  const width = s * 0.2;
  const color = powered ? POWER : IDLE;
  const ends = [];
  if (mask & Dir.up) ends.push([0, -half - 1]);
  if (mask & Dir.right) ends.push([half + 1, 0]);
  if (mask & Dir.down) ends.push([0, half + 1]);
  if (mask & Dir.left) ends.push([-half - 1, 0]);
  ctx.lineCap = 'butt';
  if (powered) {
    ctx.strokeStyle = 'rgba(255,216,77,0.22)';
    ctx.lineWidth = width * 2;
    ctx.lineCap = 'round';
    for (const [ex, ey] of ends) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ex * 0.9, ey * 0.9);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  for (const [ex, ey] of ends) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  circle(ctx, 0, 0, width / 2, color);
  if (isSource) {
    circle(ctx, 0, 0, s * 0.3, POWER, C.ink, 2.5);
  } else if (isEndpoint) {
    if (powered) circle(ctx, 0, 0, s * 0.22 * 1.5, 'rgba(255,216,77,0.25)');
    circle(ctx, 0, 0, s * 0.22, powered ? POWER : C.boardCell, powered ? C.ink : IDLE, 2.5);
  }
}

/** 首页卡片插图。 */
export function drawCover(ctx, x, y, s) {
  fillRRect(ctx, x, y, s, s, 14, C.board);
  const tiles = [
    [Dir.right | Dir.down, true, false, false],
    [Dir.left | Dir.right, true, false, false],
    [Dir.left, true, false, true],
    [Dir.up | Dir.down, true, false, false],
    [Dir.up | Dir.right | Dir.down, true, true, false],
    [Dir.down, false, false, true],
    [Dir.up, true, false, true],
    [Dir.up | Dir.right, true, false, false],
    [Dir.left | Dir.up, false, false, false],
  ];
  const g = grid(x, y, s, 3, 6, 2);
  tiles.forEach(([mask, powered, src, end], i) => {
    const p = g.pos(i);
    fillRRect(ctx, p.x, p.y, g.cell, g.cell, 4, C.boardCell);
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x, p.y, g.cell, g.cell);
    ctx.clip();
    ctx.translate(p.x + g.cell / 2, p.y + g.cell / 2);
    drawWire(ctx, g.cell, mask, powered, src, end);
    ctx.restore();
  });
}
