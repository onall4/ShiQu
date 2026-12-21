// 首页：一本谜题小册的目录。刊头（印章、书名、一行战绩）、分类页签，下面是按编号排列的谜题。
import { C, T } from '../ui/theme.js';
import { text, seal, rule, rrectPath, strokeRRect, tag, measure, fillRRect } from '../ui/draw.js';
import { iconButton } from '../ui/widgets.js';
import { GAMES, CATEGORIES, categoryOf, modeById } from '../games/registry.js';
import { Records } from '../core/data.js';
import { formatScore } from '../core/score.js';
import { GameScene } from './game.js';
import { SettingsScene } from './settings.js';

const GAME_NAME = '拾趣谜盒';
const PAD = 20;
const ROW_H = 96;
const COVER = 64;
// 各游戏的封面按 88px 设计，这里整体缩放后绘制
const COVER_ART = 88;

export class HomeScene {
  constructor(app) {
    this.app = app;
    this.filter = null;
    // 内容高度在每次绘制后量出来，供下一帧的滚动容器使用
    this._contentH = 0;
  }

  _open(game) {
    const { app } = this;
    app.haptics.tap();
    app.sound.play('tap');
    app.push(new GameScene(app, game));
  }

  render(ctx, ui, W, H) {
    const { app } = this;
    const top = app.insets.top;
    const viewH = H - top + 8;

    ctx.save();
    ui.save();
    ctx.beginPath();
    ctx.rect(0, top - 8, W, viewH);
    ctx.clip();
    ui.clip(0, top - 8, W, viewH);
    const scroll = ui.scroller('home', 0, top - 8, W, viewH, this._contentH || viewH);
    ctx.translate(0, -scroll);
    ui.translate(0, -scroll);

    let y = this._masthead(ctx, ui, W, top);
    y = this._filters(ctx, ui, W, y);
    const games = this.filter ? GAMES.filter((g) => g.category === this.filter) : GAMES;
    games.forEach((g, i) => {
      this._row(ctx, ui, W, y, g, GAMES.indexOf(g));
      y += ROW_H;
      if (i < games.length - 1) rule(ctx, PAD, y - 1, W - PAD * 2);
    });
    y += 24 + app.insets.bottom;

    ui.restore();
    ctx.restore();

    const contentH = y - top + 8;
    if (contentH !== this._contentH) {
      this._contentH = contentH;
      app.invalidate();
    }
  }

  _masthead(ctx, ui, W, y) {
    const { app } = this;
    seal(ctx, PAD + 25, y + 27, 50, GAME_NAME, { rotate: -0.05 });
    const tx = PAD + 50 + 16;
    text(ctx, GAME_NAME, tx, y + 18, { size: 28, weight: 700, serif: true });
    text(ctx, this._tally(), tx, y + 45, { ...T.caption, maxWidth: W - tx - PAD - 44 });
    iconButton(ctx, ui, 'home-settings', W - PAD - 40, y + 4, 'tune', () => {
      app.haptics.tap();
      app.sound.play('tap');
      app.push(new SettingsScene(app));
    });
    y += 66;
    ctx.fillStyle = C.ink;
    ctx.fillRect(PAD, y, W - PAD * 2, 2);
    return y + 2;
  }

  /** 分类页签：当前项加粗并画朱红下划线；放不下时可左右滑动。点选后列表回到顶部。 */
  _filters(ctx, ui, W, y) {
    const { app } = this;
    const h = 44;
    const items = [{ id: null, label: '全部' }, ...CATEGORIES];
    const gap = 22;
    const widths = items.map((it) => measure(ctx, it.label, 14, 700));
    const total = widths.reduce((s, w) => s + w, 0) + gap * (items.length - 1) + PAD * 2;
    ctx.save();
    ui.save();
    const sx = ui.scroller('home-filter', 0, y, W, h, total, 'x');
    ctx.translate(-sx, 0);
    ui.translate(-sx, 0);
    let x = PAD;
    items.forEach((it, i) => {
      const active = it.id === this.filter;
      const w = widths[i];
      ui.region(`filter-${it.id}`, x - gap / 2, y, w + gap, h, {
        onTap: () => {
          app.haptics.tap();
          app.sound.play('tap');
          this.filter = it.id;
          ui.setScroll('home', 0);
        },
      });
      text(ctx, it.label, x, y + h / 2 - 1, { size: 14, weight: active ? 700 : 400, color: active ? C.ink : C.inkSoft });
      if (active) fillRRect(ctx, x, y + h - 9, w, 2, 1, C.seal);
      x += w + gap;
    });
    ui.restore();
    ctx.restore();
    rule(ctx, PAD, y + h - 1, W - PAD * 2);
    return y + h;
  }

  /** 刊头下的一行字：玩过就是战绩，没玩过就是一句介绍。 */
  _tally() {
    const records = this.app.records.all();
    const plays = records.reduce((s, r) => s + Records.plays(r), 0);
    if (plays === 0) return `${GAMES.length} 道谜题，挑一道开始`;
    const minutes = Math.floor(records.reduce((s, r) => s + Records.totalDurationMs(r), 0) / 60000);
    return `已解 ${plays} 局 · ${minutes < 1 ? '共不到 1 分钟' : `共 ${minutes} 分钟`}`;
  }

  _row(ctx, ui, W, y, game, index) {
    const { app } = this;
    const record = app.records.recordOf(game.id, game.scoreKind);
    const mode = modeById(game, app.settings.lastMode(game.id));
    const best = Records.mode(record, mode.id).best;
    const unfinished = app.progress.hasUnfinished(game.id, mode.id);

    // 可点范围与原版卡片一致：左右各留 PAD
    const pressed = ui.region(`row-${game.id}`, PAD, y, W - PAD * 2, ROW_H, { onTap: () => this._open(game) });
    if (pressed) fillRRect(ctx, PAD - 8, y + 3, W - PAD * 2 + 16, ROW_H - 7, 6, C.creamDeep);

    // 编号
    text(ctx, String(index + 1).padStart(2, '0'), PAD, y + 26, { size: 13, weight: 700, color: C.inkFaint, serif: true });

    // 封面
    const cx = PAD + 28;
    const cy = y + (ROW_H - COVER) / 2;
    ctx.save();
    rrectPath(ctx, cx, cy, COVER, COVER, 6);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.scale(COVER / COVER_ART, COVER / COVER_ART);
    game.module.drawCover(ctx, 0, 0, COVER_ART, app.now);
    ctx.restore();
    strokeRRect(ctx, cx, cy, COVER, COVER, 6, C.ink, 1);

    // 文字
    const tx = cx + COVER + 14;
    const tw = W - PAD - tx;
    const titleW = text(ctx, game.title, tx, y + 28, { ...T.title, size: 19, maxWidth: tw - 44 });
    if (unfinished) tag(ctx, '未完', tx + titleW + 8, y + 19, 'seal');
    text(ctx, game.tagline, tx, y + 52, { size: 13, color: C.inkSoft, maxWidth: tw });
    const metaY = y + 74;
    const mw = text(ctx, `${categoryOf(game.category).label} · ${mode.label}`, tx, metaY, { ...T.caption, maxWidth: tw });
    if (best != null) {
      const lx = tx + mw + 10;
      const lw = text(ctx, '最佳', lx, metaY, T.caption);
      text(ctx, formatScore(game.scoreKind, best), lx + lw + 4, metaY, { size: 12, weight: 700, color: C.ink });
    }
  }
}
