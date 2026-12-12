// 密码锁：画面与交互。
import { C, T, alpha } from '../../ui/theme.js';
import { chunky, text, fillRRect, circle, paragraph } from '../../ui/draw.js';
import { icon } from '../../ui/icons.js';
import { pressable, statPill, PILL_H } from '../../ui/widgets.js';
import { easeOutCubic, progress } from '../../ui/anim.js';
import { formatDuration } from '../../core/score.js';
import { CodeBreakerGame, configFor, alphabetOf } from './logic.js';

const DIGIT_COLORS = ['#FFD84D', '#FF8E72', '#7FDDB8', '#7CCBFF', '#B9A3FF', '#FFA6C9', '#A8E06A', '#FFB766', '#8FE3E8', '#E0B8FF'];
export const digitColor = (d) => DIGIT_COLORS[d % DIGIT_COLORS.length];

const ROW_H = 50;
const ROW_GAP = 8;

export class View {
  constructor(session) {
    this.s = session;
    this.app = session.app;
    const config = configFor(session.mode.id);
    this.config = config;
    this.alphabet = alphabetOf(config);
    this.slots = new Array(config.length).fill(null);
    this.cursor = 0;
    this.excluded = new Set();
    this.justAdded = null;
    this.shakeAt = 0;
    const saved = session.savedState;
    let restored = null;
    if (saved && saved.game) {
      try {
        restored = CodeBreakerGame.fromJson(config, saved.game);
        const set = new Set(this.alphabet);
        for (const d of saved.excluded || []) if (set.has(d)) this.excluded.add(d);
        const input = saved.input || [];
        if (!restored.won && input.length <= config.length && input.every((d) => d == null || set.has(d))) {
          input.forEach((d, i) => (this.slots[i] = d));
          const c = saved.cursor;
          this.cursor = c != null && c >= 0 && c < config.length ? c : Math.max(0, this.slots.indexOf(null));
        }
      } catch (e) {
        restored = null;
        this.excluded.clear();
        this.slots = new Array(config.length).fill(null);
        this.cursor = 0;
      }
    }
    this.game = restored || new CodeBreakerGame(config, session.createRandom());
    this.clock = session.createClock({ initialElapsedMs: restored ? saved.elapsedMs || 0 : 0, onBackground: () => this.save() });
    if (!this.game.won) this.clock.start();
    this._scrollToEnd = true;
  }

  save() {
    this.s.saveProgress({
      elapsedMs: this.clock.elapsedMs,
      game: this.game.toJson(),
      input: this.slots.slice(),
      cursor: this.cursor,
      excluded: [...this.excluded],
    });
  }

  onHide() {
    this.save();
  }

  dispose() {
    this.save();
    this.clock.dispose();
    this.app.ui.resetScroll('cb-history');
  }

  get filled() {
    return this.slots.every((d) => d != null);
  }

  get usedElsewhere() {
    const set = new Set();
    this.slots.forEach((d, i) => {
      if (i !== this.cursor && d != null) set.add(d);
    });
    return set;
  }

  _press(d) {
    if (this.game.won) return;
    if (!this.config.allowRepeat && this.usedElsewhere.has(d)) return;
    this.app.haptics.tap();
    this.app.sound.play('tick');
    this.slots[this.cursor] = d;
    const n = this.slots.length;
    for (let step = 1; step < n; step++) {
      const i = (this.cursor + step) % n;
      if (this.slots[i] == null) {
        this.cursor = i;
        break;
      }
    }
    this.save();
  }

  _selectSlot(i) {
    if (this.game.won || i === this.cursor) return;
    this.app.haptics.tap();
    this.app.sound.play('tap');
    this.cursor = i;
    this.save();
  }

  _toggleExclude(d) {
    if (this.game.won) return;
    this.app.haptics.light();
    this.app.sound.play('soft');
    if (this.excluded.has(d)) this.excluded.delete(d);
    else this.excluded.add(d);
    this.save();
  }

  _backspace() {
    if (this.game.won) return;
    let target = this.cursor;
    if (this.slots[target] == null) {
      target = -1;
      for (let i = this.cursor - 1; i >= 0; i--) {
        if (this.slots[i] != null) {
          target = i;
          break;
        }
      }
      if (target < 0) return;
    }
    this.app.haptics.tap();
    this.app.sound.play('soft');
    this.slots[target] = null;
    this.cursor = target;
    this.save();
  }

  _shake() {
    this.shakeAt = Date.now();
    this.app.animate(450);
  }

  _submit() {
    const { game, app } = this;
    if (game.won) return;
    if (!this.filled) {
      app.haptics.error();
      app.sound.play('error');
      this._shake();
      const e = this.slots.indexOf(null);
      if (e >= 0) this.cursor = e;
      return;
    }
    const guess = this.slots.slice();
    if (game.validate(guess) != null) {
      app.haptics.error();
      app.sound.play('error');
      this._shake();
      return;
    }
    const row = game.submit(guess);
    this.slots = new Array(this.config.length).fill(null);
    this.cursor = 0;
    this.justAdded = { index: game.history.length - 1, at: Date.now() };
    this._scrollToEnd = true;
    app.animate(300);
    row.feedback.exact > 0 ? app.haptics.light() : app.haptics.tap();
    if (!game.won) app.sound.play(row.feedback.exact > 0 ? 'ding' : 'pop');
    if (game.won) this.clock.stop();
    this.save();
    if (game.won) {
      this.s.onFinish({
        score: game.attemptsUsed,
        durationMs: this.clock.elapsedMs,
        details: [['用时', formatDuration(this.clock.elapsedMs)]],
      });
    }
  }

  render(ctx, ui, x, y, w, h) {
    const { game, config } = this;
    const now = this.app.now;
    // 顶部：已试、用时、图例
    const legendW = 62;
    const pw = (w - legendW - 22) / 2;
    statPill(ctx, x, y, pw, 'key', '已试', `${game.attemptsUsed} 次`);
    statPill(ctx, x + pw + 10, y, pw, 'timer', '用时', formatDuration(this.clock.elapsedMs));
    const lx = x + w - legendW;
    circle(ctx, lx + 5, y + 15, 5, C.mint, C.ink, 1.8);
    text(ctx, '位置对', lx + 14, y + 15, { size: 11, weight: 700, color: C.inkSoft });
    circle(ctx, lx + 5, y + 33, 5, C.lemon, C.ink, 1.8);
    text(ctx, '数字对', lx + 14, y + 33, { size: 11, weight: 700, color: C.inkSoft });

    // 底部区域：输入行 + 键盘
    const perRow = this.alphabet.length <= 6 ? this.alphabet.length : this.alphabet.length <= 8 ? 4 : 5;
    const keyRows = Math.ceil(this.alphabet.length / perRow);
    const keypadH = keyRows * (46 + 3 + 6) + 2 + 48 + 3;
    const n = config.length;
    const gap = n > 4 ? 8 : 10;
    const sw = Math.min(56, (w - gap * (n - 1)) / n);
    const k = sw / 56;
    const inputH = 60 * k + 5 + 4 + 4;
    const keypadY = y + h - keypadH;
    const inputY = keypadY - 14 - inputH;
    const histY = y + PILL_H + 3 + 14;
    const histH = inputY - 14 - histY;

    this._history(ctx, ui, x, histY, w, histH, now);

    // 输入行（提交不完整时抖动）
    let dx = 0;
    const st = progress(now, this.shakeAt, 400);
    if (this.shakeAt && st < 1) dx = Math.sin(st * Math.PI * 6) * 10 * (1 - st);
    const values = game.won ? game.secret : this.slots;
    const cursor = game.won ? null : this.cursor;
    const totalW = n * sw + (n - 1) * gap;
    const sx0 = x + (w - totalW) / 2 + dx;
    for (let i = 0; i < n; i++) {
      const sx = sx0 + i * (sw + gap);
      const v = values[i];
      const active = i === cursor;
      if (cursor != null) ui.region(`cb-slot-${i}`, sx, inputY, sw, inputH, { onTap: () => this._selectSlot(i) });
      const sh = 60 * k;
      if (v != null) {
        chunky(ctx, sx, inputY, sw, sh, { color: digitColor(v), radius: 14 * k, shadow: 3.5 });
        text(ctx, `${v}`, sx + sw / 2, inputY + sh / 2 + 1, { size: 28 * k, weight: 900, align: 'center' });
      } else {
        chunky(ctx, sx, inputY, sw, sh, { color: C.paper, radius: 14 * k, shadow: 0, border: active ? C.ink : alpha(C.ink, 0.35) });
      }
      if (active) fillRRect(ctx, sx + sw / 2 - 11 * k, inputY + sh + 5, 22 * k, 4, 2, C.ink);
    }

    // 键盘
    const disabled = config.allowRepeat ? new Set() : this.usedElsewhere;
    let ky = keypadY;
    for (let r = 0; r < keyRows; r++) {
      const row = this.alphabet.slice(r * perRow, (r + 1) * perRow);
      const kw = (w - 8 * (row.length - 1)) / row.length;
      row.forEach((d, i) => {
        const isDisabled = disabled.has(d);
        const isExcluded = this.excluded.has(d);
        const kx = x + i * (kw + 8);
        pressable(
          ctx,
          ui,
          `cb-key-${d}`,
          kx,
          ky,
          kw,
          46,
          {
            color: isExcluded ? C.creamDeep : digitColor(d),
            radius: 12,
            shadow: 3,
            enabled: !isDisabled,
            onTap: () => this._press(d),
            onLongPress: () => this._toggleExclude(d),
          },
          (c, bx, by) => {
            text(c, `${d}`, bx + kw / 2, by + 24, {
              size: 22,
              weight: 900,
              align: 'center',
              color: isExcluded || isDisabled ? C.inkFaint : C.ink,
            });
            if (isExcluded) {
              c.save();
              c.translate(bx + kw / 2, by + 23);
              c.rotate(-0.6);
              c.fillStyle = C.inkSoft;
              c.fillRect(-15, -1.25, 30, 2.5);
              c.restore();
            }
          },
        );
      });
      ky += 46 + 3 + 6;
    }
    ky += 2;
    const bw = (w - 8) / 3;
    pressable(ctx, ui, 'cb-back', x, ky, bw, 48, { radius: 14, shadow: 3, onTap: () => this._backspace() }, (c, bx, by) => {
      icon(c, 'backspace', bx + bw / 2, by + 24, 24, C.ink);
    });
    const canSubmit = this.filled && !game.won;
    pressable(
      ctx,
      ui,
      'cb-submit',
      x + bw + 8,
      ky,
      bw * 2,
      48,
      { radius: 14, shadow: 3, color: canSubmit ? C.lavender : C.paper, onTap: () => this._submit() },
      (c, bx, by) => {
        icon(c, 'unlock', bx + bw - 22, by + 25, 20, C.ink);
        text(c, '试开', bx + bw - 6, by + 24.5, T.subtitle);
      },
    );
  }

  _history(ctx, ui, x, y, w, h, now) {
    const { game, config } = this;
    chunky(ctx, x, y, w, h, { color: C.creamDeep, shadow: 0 });
    const hist = game.history;
    if (hist.length === 0) {
      const first = this.alphabet[0];
      const last = this.alphabet[this.alphabet.length - 1];
      const cy = y + h / 2 - 72;
      chunky(ctx, x + w / 2 - 32, cy, 64, 64, { color: C.lavender, radius: 20 });
      icon(ctx, 'lock', x + w / 2, cy + 32, 32, C.ink);
      text(ctx, '保险箱已上锁', x + w / 2, cy + 64 + 4 + 14 + 9, { ...T.subtitle, align: 'center' });
      const msg = `密码共 ${config.length} 位，由 ${first}–${last} 组成${config.allowRepeat ? '，数字可能重复' : '，数字互不重复'}。`;
      const ph = paragraph(ctx, msg, x + 16, cy + 108, w - 32, { size: 14, align: 'center' });
      paragraph(ctx, '长按数字键可以做排除标记。', x + 16, cy + 108 + ph, w - 32, { size: 14, align: 'center' });
      return;
    }
    const pad = 10;
    const contentH = hist.length * (ROW_H + ROW_GAP) - ROW_GAP + pad * 2;
    ctx.save();
    ui.save();
    ctx.beginPath();
    ctx.rect(x + 2.5, y + 2.5, w - 5, h - 5);
    ctx.clip();
    ui.clip(x + 2.5, y + 2.5, w - 5, h - 5);
    ui.scroller('cb-history', x, y, w, h, contentH);
    if (this._scrollToEnd) {
      this._scrollToEnd = false;
      ui.setScroll('cb-history', contentH);
    }
    const off = ui.scrollState('cb-history').offset;
    ctx.translate(0, -off);
    const compact = config.length > 4;
    hist.forEach((row, i) => {
      let ry = y + pad + i * (ROW_H + ROW_GAP);
      let a = 1;
      if (this.justAdded && this.justAdded.index === i) {
        const t = easeOutCubic(progress(now, this.justAdded.at, 260));
        ry += 12 * (1 - t);
        a = t;
      }
      if (ry - off > y + h || ry + ROW_H - off < y) return;
      ctx.save();
      ctx.globalAlpha = a;
      const rx = x + pad;
      const rw = w - pad * 2;
      chunky(ctx, rx, ry, rw, ROW_H - 2.5, { radius: 14, shadow: 2.5 });
      const ip = compact ? 8 : 10;
      text(ctx, `#${i + 1}`, rx + ip, ry + 24, { ...T.caption, maxWidth: compact ? 22 : 28 });
      const fbW = 76;
      const fx = rx + rw - ip - fbW;
      dotCount(ctx, fx, ry + 24, C.mint, row.feedback.exact);
      dotCount(ctx, fx + 40, ry + 24, C.lemon, row.feedback.partial);
      const dx0 = rx + ip + (compact ? 22 : 28) + 4;
      const availW = fx - 8 - dx0;
      const tg = compact ? 4 : 6;
      const size = Math.min(34, (availW - tg * (row.digits.length - 1)) / row.digits.length);
      row.digits.forEach((d, j) => digitToken(ctx, dx0 + j * (size + tg), ry + 24 - size / 2, d, size));
      ctx.restore();
    });
    ui.restore();
    ctx.restore();
  }
}

function dotCount(ctx, x, cy, color, count) {
  const active = count > 0;
  circle(ctx, x + 7, cy, 6.1, active ? color : null, active ? C.ink : C.inkFaint, 1.8);
  text(ctx, `${count}`, x + 18, cy + 0.5, { size: 16, weight: 900, color: active ? C.ink : C.inkFaint });
}

function digitToken(ctx, x, y, d, size) {
  fillRRect(ctx, x, y, size, size, size * 0.3, C.ink);
  fillRRect(ctx, x + 2, y + 2, size - 4, size - 4, size * 0.3 - 2, digitColor(d));
  text(ctx, `${d}`, x + size / 2, y + size / 2 + 0.5, { size: size * 0.5, weight: 900, align: 'center' });
}

export function drawCover(ctx, x, y, s) {
  fillRRect(ctx, x, y, s, s, 14, C.lavender);
  icon(ctx, 'lock', x + s / 2, y + s / 2 - 20, 30, C.ink);
  [3, 7, 1].forEach((d, i) => digitToken(ctx, x + s / 2 - 31 + i * 21, y + s / 2 - 2, d, 18));
  const pegs = [C.mint, C.lemon, null];
  pegs.forEach((c, i) => circle(ctx, x + s / 2 - 11 + i * 11, y + s / 2 + 27, 4, c, c ? C.ink : C.inkFaint, 1.5));
}
