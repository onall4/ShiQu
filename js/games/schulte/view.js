// 舒尔特方格：画面与交互。
import { C } from '../../ui/theme.js';
import { panel, text } from '../../ui/draw.js';
import { formatPreciseDuration } from '../../core/score.js';
import { SchulteGame, configFor, PENALTY_MS } from './logic.js';
import { standardLayout, drawStats, grid } from '../common.js';

export class View {
  constructor(session) {
    this.s = session;
    this.app = session.app;
    const config = configFor(session.mode.id);
    const saved = session.savedState;
    let restored = null;
    if (saved && saved.game) {
      try {
        restored = SchulteGame.fromJson(config, saved.game);
      } catch (e) {
        restored = null;
      }
    }
    this.game = restored || new SchulteGame(config, session.createRandom());
    this.clock = session.createClock({
      initialElapsedMs: restored ? saved.elapsedMs || 0 : 0,
      resolutionMs: 10,
      onBackground: () => this.save(),
    });
    this.flash = null; // { index, correct, until }
    if (!this.game.completed) this.clock.start();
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
    const r = game.tap(i);
    if (r === 'ignored') return;
    if (r === 'wrong') {
      app.haptics.error();
      app.sound.play('error');
      this.flash = { index: i, correct: false, until: Date.now() + 260 };
    } else {
      app.haptics.light();
      app.sound.note(game.foundCount - 1);
      this.flash = { index: i, correct: true, until: Date.now() + 220 };
    }
    app.animate(280);
    if (game.completed) this.clock.stop();
    this.save();
    if (game.completed) {
      const m = game.mistakes;
      const details = [['失误', m === 0 ? '0 次' : `${m} 次 · +${m} 秒`]];
      if (m > 0) details.push(['净用时', formatPreciseDuration(this.clock.elapsedMs)]);
      this.s.onFinish({ score: this.clock.elapsedMs + m * PENALTY_MS, durationMs: this.clock.elapsedMs, details });
    }
  }

  render(ctx, ui, x, y, w, h) {
    const { game } = this;
    const L = standardLayout(x, y, w, h, 0);
    drawStats(ctx, x, L.statY, w, [
      { label: '用时', value: formatPreciseDuration(this.clock.elapsedMs + game.mistakes * PENALTY_MS) },
      { label: '下一个', value: game.completed ? '完成' : `${game.next}`, accent: game.completed },
      { label: '失误', value: `${game.mistakes}` },
    ]);
    const { x: bx, y: by, side } = L.board;
    const n = game.config.size;
    const gap = n >= 6 ? 5 : 7;
    panel(ctx, bx, by, side, side, { color: C.creamDeep, radius: 10, border: null });
    const g = grid(bx, by, side, n, gap + 2, gap);
    const now = this.app.now;
    if (this.flash && now > this.flash.until) this.flash = null;
    game.cells.forEach((num, i) => {
      const p = g.pos(i);
      let color = C.paper;
      if (this.flash && this.flash.index === i) color = this.flash.correct ? C.mint : C.coral;
      panel(ctx, p.x, p.y, g.cell, g.cell, { color, radius: 6 });
      text(ctx, `${num}`, p.x + g.cell / 2, p.y + g.cell / 2 + 1, { size: Math.min(26, g.cell * 0.42), weight: 700, align: 'center' });
      // 按下即响应：比抬起手指才算更跟手
      ui.region(`sch-${i}`, p.x - gap / 2, p.y - gap / 2, g.cell + gap, g.cell + gap, {
        onTap: () => {},
        onPressStart: () => this._tap(i),
      });
    });
  }
}

export function drawCover(ctx, x, y, s) {
  ctx.fillStyle = C.creamDeep;
  ctx.fillRect(x, y, s, s);
  const nums = [7, 2, 9, 4, 1, 6, 8, 5, 3];
  const g = grid(x, y, s, 3, 9, 4);
  nums.forEach((n, i) => {
    const p = g.pos(i);
    panel(ctx, p.x, p.y, g.cell, g.cell, { color: C.paper, radius: 3, borderWidth: 1 });
    text(ctx, `${n}`, p.x + g.cell / 2, p.y + g.cell / 2 + 1, { size: 15, weight: 700, align: 'center', color: n === 1 ? C.seal : C.ink });
  });
}
