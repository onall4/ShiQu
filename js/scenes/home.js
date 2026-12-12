// 首页：问候、总对局与时长、分类筛选、游戏卡片列表。
import { C, D, T } from '../ui/theme.js';
import { chunky, text, tagChip, fillRRect, strokeRRect, circle, dashedRRect, measure } from '../ui/draw.js';
import { icon } from '../ui/icons.js';
import { pressable, iconButton } from '../ui/widgets.js';
import { GAMES, CATEGORIES, categoryOf, modeById } from '../games/registry.js';
import { Records } from '../core/data.js';
import { formatScore } from '../core/score.js';
import { GameScene } from './game.js';
import { SettingsScene } from './settings.js';

const PAD = 20;
const CARD_H = 116;

export class HomeScene {
  constructor(app) {
    this.app = app;
    this.filter = null;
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
    const viewH = H - top;
    const games = this.filter ? GAMES.filter((g) => g.category === this.filter) : GAMES;
    const contentH = 16 + 52 + 20 + 74 + 22 + 26 + 12 + 42 + 16 + games.length * (CARD_H + 4 + 14) - 14 + 18 + 80 + 32 + app.insets.bottom;

    ctx.save();
    ui.save();
    ctx.beginPath();
    ctx.rect(0, top - 8, W, viewH + 8);
    ctx.clip();
    ui.clip(0, top - 8, W, viewH + 8);
    const scroll = ui.scroller('home', 0, top - 8, W, viewH + 8, contentH + 8);
    ctx.translate(0, -scroll);
    ui.translate(0, -scroll);

    let y = top;
    y = this._header(ctx, ui, W, y);
    y += 20;
    y = this._stats(ctx, W, y);
    y += 22;
    text(ctx, '全部游戏', PAD, y + 13, T.title);
    text(ctx, `${GAMES.length}`, PAD + measure(ctx, '全部游戏', 20, 900) + 8, y + 15, T.caption);
    y += 26 + 12;
    y = this._filters(ctx, ui, W, y);
    y += 16;
    for (const g of games) {
      this._card(ctx, ui, W, y, g);
      y += CARD_H + 4 + 14;
    }
    y += 4;
    dashedRRect(ctx, PAD, y, W - PAD * 2, 80, D.radius, C.inkFaint);
    icon(ctx, 'sparkle', W / 2, y + 28, 22, C.inkSoft);
    text(ctx, '更多小游戏正在路上…', W / 2, y + 54, { ...T.subtitle, color: C.inkSoft, align: 'center' });

    ui.restore();
    ctx.restore();
  }

  _header(ctx, ui, W, y) {
    chunky(ctx, PAD, y, 52, 52, { color: C.lemon, radius: 16 });
    text(ctx, '拾', PAD + 26, y + 27, { size: 26, weight: 900, align: 'center' });
    const tx = PAD + 52 + 14;
    const maxW = W - tx - PAD - 44 - 12;
    text(ctx, `嗨，${this.app.player.profile.nickname}`, tx, y + 12, { ...T.caption, maxWidth: maxW });
    text(ctx, '今天玩点什么？', tx, y + 36, { ...T.display, size: 26, maxWidth: maxW });
    iconButton(ctx, ui, 'home-settings', W - PAD - 44, y + 4, 'tune', () => {
      this.app.haptics.tap();
      this.app.sound.play('tap');
      this.app.push(new SettingsScene(this.app));
    });
    return y + 56;
  }

  _stats(ctx, W, y) {
    const records = this.app.records.all();
    const plays = records.reduce((s, r) => s + Records.plays(r), 0);
    const minutes = Math.floor(records.reduce((s, r) => s + Records.totalDurationMs(r), 0) / 60000);
    const w = W - PAD * 2;
    const h = 70;
    chunky(ctx, PAD, y, w, h, { color: C.ink, border: C.ink });
    const half = w / 2;
    const stat = (cx, label, value) => {
      text(ctx, value, cx, y + 28, { ...T.number, color: C.lemon, align: 'center' });
      text(ctx, label, cx, y + 52, { ...T.caption, color: '#CFC8DE', align: 'center' });
    };
    stat(PAD + half / 2, '总对局', `${plays}`);
    stat(PAD + half + half / 2, '游戏时长', minutes < 1 ? '<1 分' : `${minutes} 分`);
    ctx.fillStyle = '#4A4363';
    ctx.fillRect(PAD + half - 0.75, y + 20, 1.5, 30);
    return y + h + 4;
  }

  _filters(ctx, ui, W, y) {
    const items = [{ id: null, label: '全部', color: C.lemon }, ...CATEGORIES];
    const widths = items.map((it) => measure(ctx, it.label, 14, 800) + 36);
    const total = widths.reduce((s, w) => s + w, 0) + 10 * (items.length - 1) + PAD * 2;
    ctx.save();
    ui.save();
    const sx = ui.scroller('home-filter', 0, y - 2, W, 46, total, 'x');
    ctx.translate(-sx, 0);
    ui.translate(-sx, 0);
    let x = PAD;
    items.forEach((it, i) => {
      const active = it.id === this.filter;
      const w = widths[i];
      pressable(
        ctx,
        ui,
        `filter-${it.id}`,
        x,
        y,
        w,
        36,
        {
          color: active ? it.color : C.paper,
          radius: 18,
          shadow: active ? 3 : 0,
          onTap: () => {
            this.app.haptics.tap();
            this.app.sound.play('tap');
            this.filter = it.id;
            ui.setScroll('home', 0);
          },
        },
        (c, bx, by) => {
          text(c, it.label, bx + w / 2, by + 18.5, { size: 14, weight: 800, color: active ? C.ink : C.inkSoft, align: 'center' });
        },
      );
      x += w + 10;
    });
    ui.restore();
    ctx.restore();
    return y + 42;
  }

  _card(ctx, ui, W, y, game) {
    const { app } = this;
    const record = app.records.recordOf(game.id, game.scoreKind);
    const mode = modeById(game, app.settings.lastMode(game.id));
    const best = Records.mode(record, mode.id).best;
    const unfinished = app.progress.hasUnfinished(game.id, mode.id);
    const plays = Records.plays(record);
    const w = W - PAD * 2;
    pressable(ctx, ui, `card-${game.id}`, PAD, y, w, CARD_H, { onTap: () => this._open(game) }, (c, bx, by) => {
      const cx = bx + 12;
      const cy = by + 12;
      c.save();
      fillRRect(c, cx, cy, 92, 92, 16, C.ink);
      c.beginPath();
      roundClip(c, cx + 2.5, cy + 2.5, 87, 87, 13.5);
      c.clip();
      game.module.drawCover(c, cx + 2.5, cy + 2.5, 87, app.now);
      c.restore();
      strokeRRect(c, cx, cy, 92, 92, 16, C.ink, D.border);

      const tx = cx + 92 + 14;
      const tw = bx + w - 12 - tx;
      let chipX = tx;
      const cat = categoryOf(game.category);
      chipX += tagChip(c, cat.label, chipX, cy, cat.color);
      if (unfinished) chipX += 6 + tagChip(c, '进行中', chipX + 6, cy, C.lemon);
      if (plays > 0) {
        text(c, `已玩 ${plays} 局`, tx + tw, cy + 10, { ...T.caption, align: 'right', maxWidth: tx + tw - chipX - 8 });
      }
      text(c, game.title, tx, cy + 40, { ...T.title, maxWidth: tw });
      text(c, game.tagline, tx, cy + 62, { size: 13, weight: 500, color: C.inkSoft, maxWidth: tw });
      const rowY = cy + 80;
      icon(c, 'trophyOutline', tx + 7, rowY, 15, C.inkSoft);
      const label = best == null ? `${mode.label} · 还没有纪录` : `${mode.label} · 最佳 ${formatScore(game.scoreKind, best)}`;
      text(c, label, tx + 18, rowY + 0.5, { ...T.caption, maxWidth: tw - 18 - 36 });
      circle(c, tx + tw - 15, rowY, 15, game.color, C.ink, 2);
      icon(c, 'play', tx + tw - 14, rowY, 18, C.ink);
    });
  }
}

function roundClip(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
