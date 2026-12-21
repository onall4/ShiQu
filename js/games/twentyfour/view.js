// 24点：画面与交互。
import { C, T } from '../../ui/theme.js';
import { panel, text, fillRRect, circle, seal } from '../../ui/draw.js';
import { pressable, smallButton } from '../../ui/widgets.js';
import { showConfirm } from '../../ui/overlays.js';
import { easeOutCubic, progress } from '../../ui/anim.js';
import { TwentyFourGame, levelFor, bestSolution, OPS, Fraction, GOAL } from './logic.js';
import { drawStats, clockItem, STAT_H } from '../common.js';

export class View {
  constructor(session) {
    this.s = session;
    this.app = session.app;
    const level = levelFor(session.mode.id);
    const saved = session.savedState;
    let restored = null;
    if (saved && saved.game) {
      try {
        restored = TwentyFourGame.fromJson(level, saved.game);
      } catch (e) {
        restored = null;
      }
    }
    this.game = restored || new TwentyFourGame(level, session.createRandom());
    this.selected = null;
    this.op = null;
    this.answer = null;
    this.shakeAt = 0;
    this.shakeId = 0;
    this.solved = null; // { slot, at }
    this.entryAt = Date.now();
    this._timers = [];
    if (!this.game.completed && this.game.answerShown) {
      const b = bestSolution(this.game.puzzles[this.game.index]);
      this.answer = b ? b.expression : null;
    }
    this.clock = session.createClock({ initialElapsedMs: restored ? saved.elapsedMs || 0 : 0, onBackground: () => this.save() });
    if (!this.game.completed) this.clock.start();
  }

  save() {
    this.s.saveProgress({ elapsedMs: this.clock.elapsedMs, game: this.game.toJson() });
  }

  onHide() {
    this.save();
  }

  dispose() {
    this._timers.forEach(clearTimeout);
    this.save();
    this.clock.dispose();
  }

  _clear() {
    this.selected = null;
    this.op = null;
  }

  _tapCard(i) {
    const { game, app } = this;
    if (this.solved || game.completed || game.slots[i] == null) return;
    const first = this.selected;
    const op = this.op;
    if (first == null || op == null || first === i) {
      app.haptics.tap();
      app.sound.play('tap');
      this.selected = first === i ? null : i;
      this.op = null;
      return;
    }
    switch (game.combine(first, op, i)) {
      case 'invalid':
        return;
      case 'divideByZero':
        app.haptics.error();
        app.sound.play('error');
        this.op = null;
        return;
      case 'combined':
        app.haptics.tap();
        app.sound.play('pop');
        this.selected = i;
        this.op = null;
        break;
      case 'wrong': {
        app.haptics.error();
        app.sound.play('error');
        this._clear();
        this.shakeAt = Date.now();
        const id = ++this.shakeId;
        app.animate(450);
        // 让玩家看一眼算出来的数，再自动退回上一步
        this._timers.push(
          setTimeout(() => {
            if (id !== this.shakeId) return;
            if (game.slots.filter((s) => s != null).length === 1) {
              game.undo();
              this.save();
              app.invalidate();
            }
          }, 700),
        );
        break;
      }
      case 'solved':
        app.haptics.success();
        if (!game.completed) app.sound.play('clear');
        this._clear();
        this.answer = null;
        this.solved = { slot: i, at: Date.now() };
        app.animate(340);
        this._timers.push(
          setTimeout(() => {
            this.solved = null;
            this.entryAt = Date.now();
            app.animate(340);
          }, 300),
        );
        break;
      default:
        break;
    }
    if (game.completed) this.clock.stop();
    this.save();
    if (game.completed) {
      const shown = game.answersShown;
      const details = [['题数', `${game.total} 题`]];
      if (shown > 0) details.push(['看答案', `${shown} 题`]);
      this.s.onFinish({ score: this.clock.elapsedMs, durationMs: this.clock.elapsedMs, assisted: shown > 0, details });
    }
  }

  _tapOp(op) {
    const { app } = this;
    if (this.solved) return;
    if (this.selected == null) {
      app.haptics.error();
      app.sound.play('error');
      return;
    }
    app.haptics.tap();
    app.sound.play('tick');
    this.op = this.op === op ? null : op;
  }

  _undo() {
    if (this.solved || !this.game.undo()) return;
    this.app.haptics.tap();
    this.app.sound.play('soft');
    this._clear();
    this.save();
  }

  _reset() {
    if (this.solved || !this.game.reset()) return;
    this.app.haptics.tap();
    this.app.sound.play('soft');
    this._clear();
    this.save();
  }

  _reveal() {
    const { game, app } = this;
    if (this.solved || game.completed || this.answer != null) return;
    const doReveal = () => {
      app.sound.play('hint');
      this.answer = game.revealAnswer();
      this.save();
      app.invalidate();
    };
    // 第一次看答案前提醒：看过答案的对局不计入最佳纪录
    if (game.answersShown === 0) {
      showConfirm(app, { title: '看答案？', message: '看过答案的对局不计入最佳纪录。', confirmLabel: '看答案', cancelLabel: '再想想' }, (ok) => ok && doReveal());
    } else {
      doReveal();
    }
  }

  render(ctx, ui, x, y, w, h) {
    const { game } = this;
    const now = this.app.now;
    const solved = this.solved;
    const displayIndex = solved ? game.index - 1 : game.index;
    const current = Math.min(displayIndex + 1, game.total);
    drawStats(ctx, x, y, w, [
      { label: '题目', value: `${current}/${game.total}`, accent: game.completed && !solved },
      clockItem(this.clock),
    ]);

    // 底部：运算符 + 操作按钮 (+ 答案)
    const opH = 46;
    const actH = 43;
    const answerH = this.answer ? 10 + 40 : 0;
    const bottomTotal = answerH + 12 + opH + 10 + actH;
    const top = y + STAT_H + 16;
    const avail = y + h - bottomTotal - top;
    const side = Math.min(w, avail);
    const gx = x + (w - side) / 2;
    const gy = top + (avail - side) / 2;

    // 牌阵
    let scale = 1;
    let dx = 0;
    if (solved) {
      scale = 1 + 0.06 * Math.sin(progress(now, solved.at, 300) * Math.PI);
    } else {
      scale = 0.94 + 0.06 * easeOutCubic(progress(now, this.entryAt, 240));
      const st = progress(now, this.shakeAt, 420);
      if (this.shakeAt && st < 1) dx = Math.sin(st * Math.PI * 6) * 10 * (1 - st);
    }
    ctx.save();
    ctx.translate(gx + side / 2 + dx, gy + side / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(gx + side / 2), -(gy + side / 2));
    if (!solved && game.completed) {
      seal(ctx, gx + side / 2, gy + side / 2, 96, '好', { rotate: -0.1 });
    } else {
      const slots = solved ? [0, 1, 2, 3].map((k) => (k === solved.slot ? new Fraction(GOAL) : null)) : game.slots;
      const gap = 14;
      const pad = 4;
      const cs = (side - pad * 2 - gap) / 2;
      slots.forEach((v, i) => {
        const cx = gx + pad + (i % 2) * (cs + gap);
        const cy = gy + pad + Math.floor(i / 2) * (cs + gap);
        const ch = cs;
        if (!v) {
          fillRRect(ctx, cx, cy, cs, ch, 8, C.creamDeep);
          return;
        }
        const goal = solved && solved.slot === i;
        const picked = this.selected === i;
        const color = picked ? C.ink : C.paper;
        const fg = goal ? C.seal : picked ? C.paper : C.ink;
        pressable(ctx, ui, `tf-card-${i}`, cx, cy, cs, ch, { color, radius: 8, border: goal ? C.seal : C.ink, onTap: solved ? null : () => this._tapCard(i) }, (c, bx, by) => {
          const label = v.toString();
          text(c, label, bx + cs / 2, by + ch / 2 + 1, { size: Math.min(cs * 0.36, 64), weight: 700, align: 'center', maxWidth: cs * 0.7, serif: true, color: fg });
        });
      });
    }
    ctx.restore();

    let by = y + h - bottomTotal;
    if (this.answer) {
      by += 10;
      panel(ctx, x, by, w, 40, { color: C.paper, radius: 8, border: C.rule, borderWidth: 1 });
      text(ctx, `答案：${this.answer} = 24`, x + w / 2, by + 20, { ...T.subtitle, align: 'center', maxWidth: w - 28 });
      by += 40;
    }
    by += 12;
    const ow = (w - 30) / 4;
    OPS.forEach((op, i) => {
      pressable(
        ctx,
        ui,
        `tf-op-${op.id}`,
        x + i * (ow + 10),
        by,
        ow,
        opH,
        { color: this.op === op.id ? C.ink : C.paper, radius: 8, onTap: game.completed ? null : () => this._tapOp(op.id), enabled: !game.completed },
        (c, bx2, by2) => text(c, op.symbol, bx2 + ow / 2, by2 + opH / 2 + 1, { size: 24, align: 'center', color: this.op === op.id ? C.paper : C.ink }),
      );
    });
    by += opH + 10;
    const aw = (w - 20) / 3;
    smallButton(ctx, ui, 'tf-undo', x, by, '撤销', 'undo', () => this._undo(), { enabled: game.canUndo, w: aw });
    smallButton(ctx, ui, 'tf-reset', x + aw + 10, by, '重置', 'restart', () => this._reset(), { enabled: game.canUndo, w: aw });
    smallButton(ctx, ui, 'tf-answer', x + (aw + 10) * 2, by, '答案', 'bulb', () => this._reveal(), {
      enabled: !game.completed && this.answer == null,
      w: aw,
    });
  }
}

export function drawCover(ctx, x, y, s) {
  ctx.fillStyle = C.creamDeep;
  ctx.fillRect(x, y, s, s);
  const card = (cx, cy, n) => {
    panel(ctx, cx - 13, cy - 13, 26, 26, { color: C.paper, radius: 3, borderWidth: 1 });
    text(ctx, n, cx, cy + 1, { size: 14, weight: 700, align: 'center', serif: true });
  };
  const m = s / 2;
  card(x + m - 24, y + m - 24, '3');
  card(x + m + 24, y + m - 24, '8');
  card(x + m - 24, y + m + 24, '8');
  card(x + m + 24, y + m + 24, '3');
  circle(ctx, x + m, y + m, 17, C.seal);
  text(ctx, '24', x + m, y + m + 1, { size: 14, weight: 700, align: 'center', color: C.paper, serif: true });
}
