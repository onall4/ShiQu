// 设置页：昵称、音效与触感开关、各游戏纪录、清空数据。
import { C, T, VERSION } from '../ui/theme.js';
import { text, circle, fillRRect, rule } from '../ui/draw.js';
import { icon } from '../ui/icons.js';
import { iconButton, button, toggleSwitch, BUTTON_H } from '../ui/widgets.js';
import { showConfirm } from '../ui/overlays.js';
import { GAMES } from '../games/registry.js';
import { Records } from '../core/data.js';
import { formatScore } from '../core/score.js';
import { showKeyboard } from '../core/platform.js';

const PAD = 20;
const SWITCH_H = 54;

export class SettingsScene {
  constructor(app) {
    this.app = app;
    // 内容高度在每次绘制后量出来，供下一帧的滚动容器使用
    this._contentH = 0;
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
    const scroll = ui.scroller('settings', 0, top - 8, W, viewH, this._contentH || viewH);
    ctx.translate(0, -scroll);
    ui.translate(0, -scroll);

    let y = top;
    iconButton(ctx, ui, 'settings-back', PAD - 10, y, 'back', () => app.pop());
    text(ctx, '设置', PAD + 40, y + 22, T.title);
    y += 44 + 12;
    ctx.fillStyle = C.ink;
    ctx.fillRect(PAD, y, W - PAD * 2, 2);
    y += 2;

    y = this._profile(ctx, ui, W, y);

    y = this._section(ctx, W, '偏好', y);
    y = this._switchRow(ctx, ui, W, y, 'volume', '音效', app.settings.sound, () => {
      app.settings.setSound(!app.settings.sound);
      if (app.settings.sound) app.sound.play('pop');
    });
    rule(ctx, PAD, y, W - PAD * 2);
    y = this._switchRow(ctx, ui, W, y, 'vibration', '触感反馈', app.settings.haptics, () => {
      app.settings.setHaptics(!app.settings.haptics);
      app.haptics.tap();
    });

    y = this._section(ctx, W, '纪录', y);
    GAMES.forEach((g, i) => {
      if (i > 0) rule(ctx, PAD, y, W - PAD * 2);
      y = this._gameStats(ctx, ui, W, y, g);
    });

    y = this._section(ctx, W, '数据', y);
    text(ctx, '纪录和存档只保存在这台手机上。', PAD, y + 12, T.body);
    y += 34;
    button(ctx, ui, 'settings-reset', PAD, y, W - PAD * 2, '清空游戏纪录', () => this._confirmReset(), {
      variant: 'danger',
      iconName: 'trash',
    });
    y += BUTTON_H + 32;
    text(ctx, `拾趣谜盒 · v${VERSION}`, W / 2, y, { ...T.caption, color: C.inkFaint, align: 'center' });
    y += 24 + app.insets.bottom;

    ui.restore();
    ctx.restore();

    const contentH = y - top + 8;
    if (contentH !== this._contentH) {
      this._contentH = contentH;
      app.invalidate();
    }
  }

  /** 分节标题：宋体小字，下面一条墨线。 */
  _section(ctx, W, label, y) {
    y += 32;
    text(ctx, label, PAD, y + 8, { size: 13, weight: 700, color: C.inkSoft, serif: true });
    y += 20;
    rule(ctx, PAD, y, W - PAD * 2, C.ink);
    return y + 1;
  }

  _profile(ctx, ui, W, y) {
    const p = this.app.player.profile;
    const h = 80;
    // 可点范围与原版资料卡一致：左右各留 PAD
    const pressed = ui.region('settings-profile', PAD, y, W - PAD * 2, h, { onTap: () => this._rename() });
    if (pressed) fillRRect(ctx, PAD - 8, y + 3, W - PAD * 2 + 16, h - 6, 6, C.creamDeep);
    const cx = PAD + 24;
    const cy = y + h / 2;
    circle(ctx, cx, cy, 23, null, C.ink, 1.5);
    text(ctx, [...p.nickname][0] || '玩', cx, cy + 1, { size: 20, weight: 700, align: 'center', serif: true });
    const tx = PAD + 48 + 14;
    const maxWidth = W - tx - PAD - 36;
    text(ctx, p.nickname, tx, cy - 10, { ...T.title, size: 18, maxWidth });
    text(ctx, `ID ${p.playerId.slice(0, 8)} · 点击改名`, tx, cy + 14, { ...T.caption, maxWidth });
    icon(ctx, 'edit', W - PAD - 10, cy, 20, C.inkSoft);
    return y + h;
  }

  _switchRow(ctx, ui, W, y, iconName, label, value, onToggle) {
    ui.region(`switch-${label}`, PAD, y, W - PAD * 2, SWITCH_H, { onTap: onToggle });
    icon(ctx, iconName, PAD + 10, y + SWITCH_H / 2, 20, C.ink);
    text(ctx, label, PAD + 32, y + SWITCH_H / 2, T.subtitle);
    toggleSwitch(ctx, W - PAD - 46, y + (SWITCH_H - 26) / 2, value);
    return y + SWITCH_H;
  }

  _gameStats(ctx, ui, W, y, game) {
    const record = this.app.records.recordOf(game.id, game.scoreKind);
    const x = PAD;
    const w = W - PAD * 2;
    text(ctx, game.title, x, y + 22, { ...T.subtitle, serif: true, weight: 700 });
    text(ctx, `${Records.plays(record)} 局`, x + w, y + 22, { ...T.caption, align: 'right' });
    // 各难度最佳：多于 4 个时可左右滑动，每屏露出 4 个半
    const gap = 6;
    const n = game.modes.length;
    const visible = n > 4 ? 4.5 : n;
    const cw = (w - gap * (Math.ceil(visible) - 1)) / visible;
    const total = n * cw + (n - 1) * gap;
    const rowY = y + 40;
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
      fillRRect(ctx, cx, rowY, cw, 42, 6, C.creamDeep);
      const best = Records.mode(record, m.id).best;
      text(ctx, m.label, cx + cw / 2, rowY + 13, { size: 11, color: C.inkSoft, align: 'center', maxWidth: cw - 8 });
      text(ctx, best == null ? '—' : formatScore(game.scoreKind, best), cx + cw / 2, rowY + 30, {
        size: 14,
        weight: best == null ? 400 : 700,
        color: best == null ? C.inkFaint : C.ink,
        align: 'center',
        maxWidth: cw - 8,
      });
    });
    ui.restore();
    ctx.restore();
    return y + 96;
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
        title: '清空纪录？',
        message: '所有游戏的对局数、最佳纪录和未完的存档都会删除，不能恢复。',
        confirmLabel: '清空',
        danger: true,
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
