// 设置页：昵称、音效与触感开关、各游戏纪录、清空数据。
import { C, T, VERSION } from '../ui/theme.js';
import { chunky, text, circle, fillRRect } from '../ui/draw.js';
import { icon } from '../ui/icons.js';
import { pressable, iconButton, button, toggleSwitch } from '../ui/widgets.js';
import { showConfirm } from '../ui/overlays.js';
import { GAMES } from '../games/registry.js';
import { Records } from '../core/data.js';
import { formatScore } from '../core/score.js';
import { showKeyboard } from '../core/platform.js';

const PAD = 20;
const STAT_ROW_H = 92;

export class SettingsScene {
  constructor(app) {
    this.app = app;
  }

  render(ctx, ui, W, H) {
    const { app } = this;
    const top = app.insets.top;
    const contentH =
      12 + 47 + 22 + 88 + 22 + 30 + 2 * 54 + 16 + 22 + 30 + GAMES.length * STAT_ROW_H + 12 + 22 + 30 + 150 + 24 + 30 + app.insets.bottom;

    ctx.save();
    ui.save();
    ctx.beginPath();
    ctx.rect(0, top - 8, W, H - top + 8);
    ctx.clip();
    ui.clip(0, top - 8, W, H - top + 8);
    const scroll = ui.scroller('settings', 0, top - 8, W, H - top + 8, contentH);
    ctx.translate(0, -scroll);
    ui.translate(0, -scroll);

    let y = top;
    iconButton(ctx, ui, 'settings-back', PAD, y, 'back', () => app.pop());
    text(ctx, '设置', PAD + 44 + 14, y + 22, T.title);
    y += 47 + 22;

    y = this._profile(ctx, ui, W, y);
    y += 22;

    y = this._section(ctx, '偏好', y);
    const prefH = 2 * 54 + 12;
    chunky(ctx, PAD, y, W - PAD * 2, prefH);
    this._switchRow(ctx, ui, W, y + 6, 'volume', '音效', app.settings.sound, () => {
      app.settings.setSound(!app.settings.sound);
      if (app.settings.sound) app.sound.play('pop');
    });
    ctx.fillStyle = C.creamDeep;
    ctx.fillRect(PAD + 16, y + 6 + 54, W - PAD * 2 - 32, 1.5);
    this._switchRow(ctx, ui, W, y + 6 + 54, 'vibration', '触感反馈', app.settings.haptics, () => {
      app.settings.setHaptics(!app.settings.haptics);
      app.haptics.tap();
    });
    y += prefH + 4 + 22;

    y = this._section(ctx, '我的纪录', y);
    const statsH = GAMES.length * STAT_ROW_H + 8;
    chunky(ctx, PAD, y, W - PAD * 2, statsH);
    GAMES.forEach((g, i) => {
      if (i > 0) {
        ctx.fillStyle = C.creamDeep;
        ctx.fillRect(PAD + 16, y + 4 + i * STAT_ROW_H, W - PAD * 2 - 32, 1.5);
      }
      this._gameStats(ctx, ui, W, y + 4 + i * STAT_ROW_H, g);
    });
    y += statsH + 4 + 22;

    y = this._section(ctx, '数据', y);
    const dataH = 150;
    chunky(ctx, PAD, y, W - PAD * 2, dataH);
    icon(ctx, 'cloudOff', PAD + 16 + 12, y + 28, 24, C.ink);
    text(ctx, '本地存储模式', PAD + 16 + 36, y + 28, T.subtitle);
    text(ctx, '所有纪录与存档都保存在本机。', PAD + 16, y + 56, T.body);
    button(ctx, ui, 'settings-reset', PAD + 16, y + 80, W - PAD * 2 - 32, '清空游戏纪录', () => this._confirmReset(), {
      color: C.coral,
      iconName: 'trash',
    });
    y += dataH + 4 + 24;
    text(ctx, `拾趣 · v${VERSION}`, W / 2, y + 8, { ...T.caption, align: 'center' });

    ui.restore();
    ctx.restore();
  }

  _section(ctx, label, y) {
    text(ctx, label, PAD + 4, y + 9, { ...T.subtitle, color: C.inkSoft });
    return y + 28;
  }

  _profile(ctx, ui, W, y) {
    const p = this.app.player.profile;
    const w = W - PAD * 2;
    pressable(ctx, ui, 'settings-profile', PAD, y, w, 84, { color: C.lemon, onTap: () => this._rename() }, (c, bx, by) => {
      circle(c, bx + 16 + 26, by + 42, 26, C.ink);
      circle(c, bx + 16 + 26, by + 42, 23.5, C.paper);
      icon(c, 'face', bx + 16 + 26, by + 42, 30, C.ink);
      const tx = bx + 16 + 52 + 14;
      text(c, p.nickname, tx, by + 32, { ...T.title, maxWidth: w - (tx - bx) - 50 });
      text(c, `ID ${p.playerId.slice(0, 8)} · 点击修改昵称`, tx, by + 56, { ...T.caption, color: C.ink, maxWidth: w - (tx - bx) - 50 });
      icon(c, 'edit', bx + w - 16 - 12, by + 42, 22, C.ink);
    });
    return y + 88;
  }

  _switchRow(ctx, ui, W, y, iconName, label, value, onToggle) {
    const x = PAD + 16;
    const w = W - PAD * 2 - 32;
    ui.region(`switch-${label}`, x, y, w, 54, { onTap: onToggle });
    icon(ctx, iconName, x + 12, y + 27, 24, C.ink);
    text(ctx, label, x + 36, y + 27, T.subtitle);
    toggleSwitch(ctx, x + w - 52, y + 12, value);
  }

  _gameStats(ctx, ui, W, y, game) {
    const record = this.app.records.recordOf(game.id, game.scoreKind);
    const x = PAD + 16;
    const w = W - PAD * 2 - 32;
    circle(ctx, x + 6, y + 22, 6, game.color, C.ink, 1.8);
    text(ctx, game.title, x + 20, y + 22, T.subtitle);
    text(ctx, `${Records.plays(record)} 局`, x + w, y + 22, { ...T.caption, align: 'right' });
    // 各难度最佳：多于 4 个时可左右滑动，每屏露出 4 个半
    const gap = 6;
    const n = game.modes.length;
    const visible = n > 4 ? 4.5 : n;
    const cw = (w - gap * (Math.ceil(visible) - 1)) / visible;
    const total = n * cw + (n - 1) * gap;
    const rowY = y + 38;
    ctx.save();
    ui.save();
    ctx.beginPath();
    ctx.rect(x, rowY - 2, w, 46);
    ctx.clip();
    ui.clip(x, rowY - 2, w, 46);
    const sx = n > 4 ? ui.scroller(`stats-${game.id}`, x, rowY - 2, w, 46, total, 'x') : 0;
    ctx.translate(-sx, 0);
    game.modes.forEach((m, i) => {
      const cx = x + i * (cw + gap);
      fillRRect(ctx, cx, rowY, cw, 42, 10, C.cream);
      const best = Records.mode(record, m.id).best;
      text(ctx, m.label, cx + cw / 2, rowY + 13, { size: 11, weight: 700, color: C.inkSoft, align: 'center', maxWidth: cw - 8 });
      text(ctx, best == null ? '—' : formatScore(game.scoreKind, best), cx + cw / 2, rowY + 30, {
        size: 15,
        weight: 900,
        align: 'center',
        maxWidth: cw - 8,
      });
    });
    ui.restore();
    ctx.restore();
  }

  _rename() {
    const { app } = this;
    app.haptics.tap();
    let value = app.player.profile.nickname;
    showKeyboard(
      { defaultValue: value, maxLength: 12 },
      {
        onInput: (v) => {
          value = v;
        },
        onConfirm: (v) => {
          const name = (v || value || '').trim();
          if (name) app.player.rename(name);
          app.invalidate();
        },
        onComplete: () => app.invalidate(),
      },
    );
  }

  _confirmReset() {
    const { app } = this;
    app.haptics.tap();
    showConfirm(
      app,
      {
        title: '确定清空？',
        message: '所有游戏的对局数、最佳纪录与当前存档将被删除，且无法恢复。',
        confirmLabel: '清空',
        confirmColor: C.coral,
      },
      (ok) => {
        if (!ok) return;
        app.records.clear();
        app.progress.clearAll();
        app.invalidate();
      },
    );
  }
}

