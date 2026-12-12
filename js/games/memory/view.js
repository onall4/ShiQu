// 翻翻乐：画面与交互。
import { C } from '../../ui/theme.js';
import { panel, text, fillRRect, tag, measure } from '../../ui/draw.js';
import { easeInOut, easeOutCubic, progress } from '../../ui/anim.js';
import { formatDuration } from '../../core/score.js';
import { MemoryGame, gridFor } from './logic.js';
import { drawStats, STAT_H } from '../common.js';

/**
 * 牌面：18 个宋体字，各配一种印刷油墨色。数量需等于 SYMBOL_POOL；
 * 顺序决定同一种子下每张牌是哪个字，改动顺序不影响种子互通（逻辑只认下标）。
 */
const FACES = [
  ['日', '#C8553D'],
  ['月', '#5E7FA6'],
  ['山', '#5F7F68'],
  ['水', '#3F7391'],
  ['火', '#D06A3A'],
  ['木', '#6F8F4E'],
  ['金', '#B08A2E'],
  ['土', '#8A6A4A'],
  ['风', '#6E7F8C'],
  ['云', '#7D8FB3'],
  ['雨', '#4E8A8A'],
  ['雪', '#8C9AAE'],
  ['花', '#B85C78'],
  ['鸟', '#9A6B3F'],
  ['鱼', '#3F6F9E'],
  ['竹', '#4F7F5A'],
  ['石', '#6B645B'],
  ['星', '#A07CB0'],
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
      { label: '步数', value: `${game.moves}` },
      { label: '用时', value: formatDuration(this.clock.elapsedMs) },
      { label: '配对', value: `${game.matchedPairs}/${game.pairs}`, accent: game.completed },
    ]);
    // 连击标签
    const comboY = y + STAT_H;
    if (game.combo >= 2) {
      const label = `连击 ×${game.combo}`;
      const t = easeOutCubic(progress(now, this.comboAt, 220));
      const tw = measure(ctx, label, 11) + 12;
      ctx.save();
      ctx.globalAlpha = t;
      ctx.translate(x + w / 2, comboY + 18 + (1 - t) * 6);
      tag(ctx, label, -tw / 2, -9, 'seal');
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

/** 牌背：深色纸，细内框，正中一个淡淡的「拾」。 */
function drawBack(ctx, x, y, w, h) {
  panel(ctx, x, y, w, h, { color: C.board, radius: 6, border: null });
  const inset = Math.max(3, w * 0.07);
  ctx.strokeStyle = C.boardEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + inset + 0.5, y + inset + 0.5, w - inset * 2 - 1, h - inset * 2 - 1);
  text(ctx, '拾', x + w / 2, y + h / 2 + 1, { size: w * 0.26, weight: 700, color: C.boardEdge, align: 'center', serif: true });
}

/** 牌面：亮纸上一个彩色宋体字；配对成功后退到底色里。 */
function drawFront(ctx, x, y, w, h, card) {
  const [glyph, color] = FACES[card.symbol % FACES.length];
  if (card.matched) {
    panel(ctx, x, y, w, h, { color: C.creamDeep, radius: 6, border: C.rule, borderWidth: 1 });
  } else {
    panel(ctx, x, y, w, h, { color: C.paper, radius: 6 });
  }
  text(ctx, glyph, x + w / 2, y + h / 2 + 1, { size: w * 0.52, weight: 700, color, align: 'center', serif: true });
}

export function drawCover(ctx, x, y, s) {
  fillRRect(ctx, x, y, s, s, 0, C.creamDeep);
  ctx.save();
  ctx.translate(x + s / 2 - 12, y + s / 2 + 2);
  ctx.rotate(-0.2);
  drawBack(ctx, -20, -26, 40, 52);
  ctx.restore();
  ctx.save();
  ctx.translate(x + s / 2 + 13, y + s / 2 - 2);
  ctx.rotate(0.16);
  drawFront(ctx, -20, -26, 40, 52, { symbol: 1, matched: false });
  ctx.restore();
}
