// 翻翻乐：画面与交互。
import { C } from '../../ui/theme.js';
import { chunky, text, fillRRect, circle, tagChip, measure } from '../../ui/draw.js';
import { icon } from '../../ui/icons.js';
import { easeInOut, easeOutBack, progress } from '../../ui/anim.js';
import { formatDuration } from '../../core/score.js';
import { MemoryGame, gridFor } from './logic.js';
import { drawStats, STAT_H } from '../common.js';

/** 图案表（顺序与 Flutter 版一致，数量需等于 SYMBOL_POOL）。 */
const FACES = [
  ['❤️', '#FF8E9E'],
  ['⭐', '#FFD84D'],
  ['⚡', '#FFB766'],
  ['🐾', '#D9B38C'],
  ['🌸', '#FFA6C9'],
  ['🌿', '#A8E06A'],
  ['🎂', '#FFC2D4'],
  ['🎵', '#B9A3FF'],
  ['⚓', '#7CCBFF'],
  ['⛱️', '#FF8E72'],
  ['☁️', '#BFE3FF'],
  ['🍦', '#FFE0A3'],
  ['🚀', '#E0B8FF'],
  ['⛵', '#8FE3E8'],
  ['☀️', '#FFE066'],
  ['🌙', '#C7C2FF'],
  ['💎', '#7FDDB8'],
  ['🍃', '#CDEB9C'],
];

const FLIP_MS = 320;

export class View {
  constructor(session) {
    this.s = session;
    this.app = session.app;
    const [cols, rows] = gridFor(session.mode.id);
    this.cols = cols;
    this.rows = rows;
    const pairs = (cols * rows) / 2;
    const saved = session.savedState;
    let restored = null;
    if (saved && saved.game) {
      try {
        const g = MemoryGame.fromJson(saved.game);
        if (g.pairs === pairs) restored = g;
      } catch (e) {
        restored = null;
      }
    }
    this.game = restored || new MemoryGame(pairs, session.createRandom());
    const initial = restored ? saved.elapsedMs || 0 : 0;
    this.clock = session.createClock({ initialElapsedMs: initial, onBackground: () => this.save() });
    // 每张牌的翻转动画：{ at, toFront }
    this.flips = new Map();
    this.comboAt = 0;
    this._timers = [];
    const started = restored && (initial > 0 || this.game.moves > 0 || this.game.cards.some((c) => c.faceUp));
    if (started && !this.game.completed) this.clock.start();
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

  _markFlip(i, toFront) {
    this.flips.set(i, { at: Date.now(), toFront });
    this.app.animate(FLIP_MS + 40);
  }

  _flip(i) {
    const { game, app } = this;
    const outcome = game.flip(i);
    if (outcome === 'ignored') return;
    if (!game.completed) this.clock.start();
    this._markFlip(i, true);
    switch (outcome) {
      case 'first':
        app.haptics.tap();
        app.sound.play('flip');
        break;
      case 'match':
        app.haptics.light();
        app.sound.note(Math.min(game.combo + 1, 7));
        if (game.combo >= 2) {
          this.comboAt = Date.now();
          app.animate(260);
        }
        break;
      case 'mismatch': {
        app.haptics.tap();
        app.sound.play('flip');
        const pair = game.pendingPair.slice();
        this._timers.push(
          setTimeout(() => {
            game.hideMismatch();
            pair.forEach((k) => this._markFlip(k, false));
            app.sound.play('soft');
            app.invalidate();
          }, 750),
        );
        break;
      }
      default:
        break;
    }
    if (game.completed) this.clock.stop();
    this.save();
    if (game.completed) {
      this.s.onFinish({
        score: game.moves,
        durationMs: this.clock.elapsedMs,
        details: [
          ['用时', formatDuration(this.clock.elapsedMs)],
          ['最高连击', `×${game.bestCombo}`],
          ['评价', '★'.repeat(game.stars) + '☆'.repeat(3 - game.stars)],
        ],
      });
    }
  }

  render(ctx, ui, x, y, w, h) {
    const { game, cols, rows } = this;
    const now = this.app.now;
    drawStats(ctx, x, y, w, [
      { icon: 'touch', label: '步数', value: `${game.moves}` },
      { icon: 'timer', label: '用时', value: formatDuration(this.clock.elapsedMs) },
      { icon: 'cards', label: '配对', value: `${game.matchedPairs}/${game.pairs}`, color: game.completed ? C.pink : C.paper },
    ]);
    // 连击标签
    const comboY = y + STAT_H;
    if (game.combo >= 2) {
      const label = `连击 ×${game.combo}`;
      const t = easeOutBack(progress(now, this.comboAt, 220));
      const tw = measure(ctx, label, 11, 900) + 19.6;
      ctx.save();
      ctx.translate(x + w / 2, comboY + 18);
      ctx.scale(t, t);
      tagChip(ctx, label, -tw / 2, -10, C.lemon);
      ctx.restore();
    }
    // 牌阵
    const top = comboY + 36;
    const availH = y + h - top;
    const gap = 10;
    const aspect = 0.78;
    const byW = (w - gap * (cols - 1)) / cols;
    const byH = ((availH - gap * (rows - 1)) / rows) * aspect;
    const cw = Math.min(byW, byH);
    const ch = cw / aspect;
    const gw = cw * cols + gap * (cols - 1);
    const gh = ch * rows + gap * (rows - 1);
    const gx = x + (w - gw) / 2;
    const gy = top + (availH - gh) / 2;
    game.cards.forEach((card, i) => {
      const cx = gx + (i % cols) * (cw + gap);
      const cy = gy + Math.floor(i / cols) * (ch + gap);
      ui.region(`mem-${i}`, cx, cy, cw, ch, { onTap: () => this._flip(i) });
      const showFront = card.faceUp || card.matched;
      const f = this.flips.get(i);
      let angle = showFront ? Math.PI : 0;
      if (f) {
        const t = easeInOut(progress(now, f.at, FLIP_MS));
        angle = f.toFront ? Math.PI * t : Math.PI * (1 - t);
        if (t >= 1) this.flips.delete(i);
      }
      const front = angle > Math.PI / 2;
      const sx = Math.max(0.02, Math.abs(Math.cos(angle)));
      ctx.save();
      ctx.translate(cx + cw / 2, cy + ch / 2);
      ctx.scale(sx, 1);
      if (front) drawFront(ctx, -cw / 2, -ch / 2, cw, ch, card);
      else drawBack(ctx, -cw / 2, -ch / 2, cw, ch);
      ctx.restore();
    });
  }
}

function drawBack(ctx, x, y, w, h) {
  chunky(ctx, x, y, w, h - 3, { color: C.ink, radius: 14, shadow: 3 });
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 3, y + 3, w - 6, h - 9);
  ctx.clip();
  ctx.fillStyle = '#3A3352';
  for (let yy = y + 5; yy < y + h - 3; yy += 10) {
    for (let xx = x + 5; xx < x + w; xx += 10) {
      ctx.beginPath();
      ctx.arc(xx, yy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  const r = w * 0.21;
  circle(ctx, x + w / 2, y + (h - 3) / 2, r, C.pink, C.cream, 2);
  icon(ctx, 'question', x + w / 2, y + (h - 3) / 2, w * 0.3, C.ink);
}

function drawFront(ctx, x, y, w, h, card) {
  const [emoji, color] = FACES[card.symbol % FACES.length];
  chunky(ctx, x, y, w, h - 3, { color: card.matched ? color : C.paper, radius: 14, shadow: card.matched ? 0 : 3 });
  const r = w * 0.33;
  const cy = y + (h - 3) / 2;
  circle(ctx, x + w / 2, cy, r, card.matched ? C.paper : color, C.ink, 2);
  text(ctx, emoji, x + w / 2, cy + 1, { size: w * 0.36, weight: 500, align: 'center' });
}

export function drawCover(ctx, x, y, s) {
  fillRRect(ctx, x, y, s, s, 14, C.pink);
  ctx.save();
  ctx.translate(x + s / 2 - 12, y + s / 2 + 2);
  ctx.rotate(-0.22);
  drawBack(ctx, -20, -26, 40, 52);
  ctx.restore();
  ctx.save();
  ctx.translate(x + s / 2 + 13, y + s / 2 - 2);
  ctx.rotate(0.18);
  drawFront(ctx, -20, -26, 40, 52, { symbol: 1, matched: false });
  ctx.restore();
}
