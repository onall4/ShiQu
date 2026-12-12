// 电灯：画面与交互。
import { C, alpha, mix } from '../../ui/theme.js';
import { chunky, fillRRect, circle } from '../../ui/draw.js';
import { icon } from '../../ui/icons.js';
import { progress } from '../../ui/anim.js';
import { formatDuration } from '../../core/score.js';
import { LightsOutGame, configFor } from './logic.js';
import { standardLayout, drawStats, clockItem, hintRow, grid } from '../common.js';

const OFF_BORDER = '#4A4268';

export class View {
  constructor(session) {
    this.s = session;
    this.app = session.app;
    const config = configFor(session.mode.id);
    const saved = session.savedState;
    let restored = null;
    if (saved && saved.game) {
      try {
        restored = LightsOutGame.fromJson(config.size, saved.game);
      } catch (e) {
        restored = null;
      }
    }
    this.game = restored || LightsOutGame.generate(config, session.createRandom());
    this.clock = session.createClock({ initialElapsedMs: restored ? saved.elapsedMs || 0 : 0, onBackground: () => this.save() });
    this.changedAt = new Map();
    if (!this.game.solved) this.clock.start();
  }

  save() {
    this.s.saveProgress({ elapsedMs: this.clock.elapsedMs, game: this.game.toJson() });
  }

  onHide() {
    this.save();
  }

  dispose() {
    this.save();
    this.clock.dispose();
  }

  _tap(i) {
    const { game, app } = this;
    if (game.solved) return;
    const before = [];
    for (let k = 0; k < game.cellCount; k++) before.push(game.isLit(k));
    game.toggle(i);
    const now = Date.now();
    for (let k = 0; k < game.cellCount; k++) if (game.isLit(k) !== before[k]) this.changedAt.set(k, { at: now, from: before[k] });
    app.animate(200);
    game.solved ? app.haptics.success() : app.haptics.tap();
    if (!game.solved) app.sound.play('pop');
    if (game.solved) this.clock.stop();
    this.save();
    if (game.solved) {
      const hints = game.hintsUsed;
      const details = [
        ['理论最少', `${game.optimalMoves} 步`],
        ['用时', formatDuration(this.clock.elapsedMs)],
      ];
      if (hints > 0) details.push(['使用提示', `${hints} 次`]);
      this.s.onFinish({ score: game.moves, durationMs: this.clock.elapsedMs, assisted: hints > 0, details });
    }
  }

  _useHint() {
    const { game, app } = this;
    if (game.solved) return;
    if (game.activeHint != null) {
      app.haptics.tap();
      app.sound.play('tap');
      return;
    }
    if (game.applyHint() == null) {
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    app.haptics.light();
    app.sound.play('hint');
    this.save();
  }

  get _status() {
    if (this.game.solved) return '全部点亮！';
    if (this.game.activeHint != null) return '点击蓝框标出的格子，向最少步数靠近一步';
    return '点击格子会翻转它与上下左右四格的电灯';
  }

  render(ctx, ui, x, y, w, h) {
    const { game } = this;
    const now = this.app.now;
    const L = standardLayout(x, y, w, h);
    drawStats(ctx, x, L.statY, w, [
      { icon: 'touch', label: '步数', value: `${game.moves}` },
      clockItem(this.clock),
      { icon: 'bulbFill', label: '已亮', value: `${game.litCount}/${game.cellCount}`, color: game.solved ? C.lemon : C.paper },
    ]);
    const { x: bx, y: by, side } = L.board;
    const n = game.size;
    const gap = n >= 6 ? 6 : 8;
    chunky(ctx, bx, by, side, side - 4, { color: C.board, radius: 22 });
    const g = grid(bx, by - 2, side, n, gap + 2 + 2, gap);
    for (let i = 0; i < game.cellCount; i++) {
      const p = g.pos(i);
      const lit = game.isLit(i);
      const hinted = game.activeHint === i;
      // 开关过渡：180ms 颜色渐变
      let t = 1;
      const ch = this.changedAt.get(i);
      if (ch) {
        t = progress(now, ch.at, 180);
        if (t >= 1) this.changedAt.delete(i);
      }
      const onness = lit ? t : 1 - t;
      if (onness > 0.05) fillRRect(ctx, p.x - 4, p.y - 4, g.cell + 8, g.cell + 8, 16, alpha(C.lemon, 0.25 * onness));
      const fill = mix(C.boardCell, C.lemon, onness);
      const border = hinted ? C.sky : onness > 0.5 ? C.ink : OFF_BORDER;
      const bw = hinted ? 3 : 2;
      fillRRect(ctx, p.x, p.y, g.cell, g.cell, 12, border);
      fillRRect(ctx, p.x + bw, p.y + bw, g.cell - bw * 2, g.cell - bw * 2, 12 - bw, fill);
      const iconName = hinted ? 'target' : lit ? 'bulbFill' : 'bulb';
      const ic = lit ? C.ink : hinted ? C.sky : '#6B628C';
      icon(ctx, iconName, p.x + g.cell / 2, p.y + g.cell / 2, g.cell * 0.42, ic);
      ui.region(`lo-${i}`, p.x - gap / 2, p.y - gap / 2, g.cell + gap, g.cell + gap, { onTap: () => this._tap(i) });
    }
    hintRow(ctx, ui, x, L.bottomY, w, {
      left: game.hintsLeft,
      picking: false,
      enabled: !game.solved && game.activeHint == null && game.hintsLeft > 0,
      onTap: () => this._useHint(),
      status: this._status,
    });
  }
}

export function drawCover(ctx, x, y, s) {
  ctx.fillStyle = C.board;
  ctx.fillRect(x, y, s, s);
  const lit = [false, true, false, true, true, true, false, true, false];
  const g = grid(x, y, s, 3, 9, 4);
  lit.forEach((on, i) => {
    const p = g.pos(i);
    fillRRect(ctx, p.x, p.y, g.cell, g.cell, 6, on ? C.ink : OFF_BORDER);
    fillRRect(ctx, p.x + 1.5, p.y + 1.5, g.cell - 3, g.cell - 3, 4.5, on ? C.lemon : C.boardCell);
    circle(ctx, p.x + g.cell / 2, p.y + g.cell / 2, 3, on ? C.ink : '#5D547D');
  });
}
