// 所有小游戏共用的外壳：顶栏（种子、成绩、玩法、重开）、难度切换、结算。
import { C, D, T, alpha } from '../ui/theme.js';
import { chunky, text, tagChip, fillRRect, strokeRRect, paragraph, paragraphHeight, measure, wrapLines } from '../ui/draw.js';
import { icon } from '../ui/icons.js';
import { iconButton, button, BUTTON_H } from '../ui/widgets.js';
import { showSheet, showConfirm } from '../ui/overlays.js';
import { elasticOut, clamp01 } from '../ui/anim.js';
import { modeById } from '../games/registry.js';
import { GameSeed, SeededRandom, MathRandom } from '../core/seed.js';
import { GameClock } from '../core/clock.js';
import { RESULT_KEY, SEED_KEY, CUSTOM_SEED_KEY, Records } from '../core/data.js';
import { formatScore, scoreLabel } from '../core/score.js';
import { copyText, showKeyboard } from '../core/platform.js';

const SIDE = 16;
const SEED_RULE = '点左上角的 # 种子可以复制；输入朋友的种子并选同一难度，就能玩到同一局（指定种子的对局不计入纪录）。';

export class GameScene {
  constructor(app, game) {
    this.app = app;
    this.game = game;
    this.mode = modeById(game, app.settings.lastMode(game.id));
    this.handle = null;
    this.result = null;
    this.view = null;
    this._trophyAt = 0;
    this._loadRound();
  }

  // ---- 对局生命周期 ----

  /** 为当前难度准备一局：有存档时沿用存档里的种子与结算数据，没有则随机抽一个种子。 */
  _loadRound() {
    const { app, game } = this;
    this.result = null;
    const saved = app.progress.load(game.id, this.mode.id);
    if (saved == null) {
      this.handle = { active: true, seed: GameSeed.random(game.seedVersion), customSeed: false, resultJson: null };
    } else {
      this.handle = {
        active: true,
        seed: typeof saved[SEED_KEY] === 'string' ? GameSeed.tryParse(saved[SEED_KEY]) : null,
        customSeed: saved[CUSTOM_SEED_KEY] === true,
        resultJson: null,
      };
      const raw = saved[RESULT_KEY];
      if (raw && raw.finish) {
        this.handle.resultJson = raw;
        this.result = {
          finish: raw.finish,
          outcome: { record: app.records.recordOf(game.id, game.scoreKind), isNewBest: raw.newBest === true },
        };
      }
    }
    this._createView(saved);
  }

  _createView(saved) {
    if (this.view) this.view.dispose();
    const session = this._session(saved);
    try {
      this.view = new this.game.module.View(session);
    } catch (e) {
      // 存档损坏导致恢复失败：清掉存档开新局
      console.error(e);
      this.app.progress.clear(this.game.id, this.mode.id);
      this.handle = { active: true, seed: GameSeed.random(this.game.seedVersion), customSeed: false, resultJson: null };
      this.result = null;
      this.view = new this.game.module.View(this._session(null));
    }
    this.app.invalidate();
  }

  _session(saved) {
    const { app, game } = this;
    const modeId = this.mode.id;
    const handle = this.handle;
    const seed = handle.seed;
    return {
      app,
      game,
      mode: this.mode,
      seed,
      savedState: saved,
      createRandom: () => (seed ? SeededRandom.forGame(seed, modeId) : new MathRandom()),
      createClock: (opts) => new GameClock(app, opts),
      saveProgress: (state) => {
        if (!handle.active) return;
        const out = { ...state };
        if (seed) out[SEED_KEY] = seed.code;
        if (handle.customSeed) out[CUSTOM_SEED_KEY] = true;
        if (handle.resultJson) out[RESULT_KEY] = handle.resultJson;
        app.progress.save(game.id, modeId, out);
        if (app.hidden) app.progress.flush();
      },
      onFinish: (finish) => this._handleFinish(finish, modeId, handle),
    };
  }

  _handleFinish(finish, modeId, handle) {
    const { app, game } = this;
    let outcome;
    if (handle.customSeed) {
      outcome = { record: app.records.recordOf(game.id, game.scoreKind), isNewBest: false };
    } else {
      outcome = app.records.recordResult({
        gameId: game.id,
        modeId,
        score: finish.score,
        scoreKind: game.scoreKind,
        durationMs: finish.durationMs,
        assisted: !!finish.assisted,
      });
    }
    app.haptics.success();
    app.sound.play(outcome.isNewBest ? 'record' : 'win');
    if (handle.active) {
      const resultJson = { finish, newBest: outcome.isNewBest };
      handle.resultJson = resultJson;
      app.progress.save(game.id, modeId, { ...(app.progress.load(game.id, modeId) || {}), [RESULT_KEY]: resultJson });
    }
    if (handle !== this.handle) return;
    this.result = { finish, outcome };
    this._trophyAt = Date.now();
    app.animate(600);
    // 留一点时间让玩家看清最后一步
    setTimeout(() => {
      if (handle === this.handle && this.app.top === this) this._showResult();
    }, 450);
  }

  _restart(seed) {
    const { app, game } = this;
    this.handle.active = false;
    app.progress.clear(game.id, this.mode.id);
    this.handle = {
      active: true,
      seed: seed || GameSeed.random(game.seedVersion),
      customSeed: !!seed,
      resultJson: null,
    };
    this.result = null;
    this._createView(null);
  }

  _selectMode(mode) {
    if (mode.id === this.mode.id) return;
    const { app } = this;
    app.haptics.tap();
    app.sound.play('tap');
    app.settings.setLastMode(this.game.id, mode.id);
    if (this.view) this.view.dispose();
    this.view = null;
    this.mode = mode;
    this._loadRound();
  }

  onLeave() {
    if (this.view) this.view.dispose();
    this.view = null;
    this.app.progress.flush();
  }

  onHide() {
    if (this.view && this.view.onHide) this.view.onHide();
  }

  // ---- 绘制 ----

  render(ctx, ui, W, H) {
    const { app, game } = this;
    const top = app.insets.top;
    let y = top;
    iconButton(ctx, ui, 'game-back', SIDE, y, 'back', () => app.pop());

    // 右侧按钮
    let rx = W - SIDE - 44;
    iconButton(ctx, ui, 'game-restart', rx, y, 'refresh', () => this._onTapRestart(), { color: game.color });
    rx -= 54;
    iconButton(ctx, ui, 'game-rules', rx, y, 'question', () => this._showRules());
    if (this.result) {
      rx -= 54;
      const p = clamp01((app.now - this._trophyAt) / 500);
      const s = this._trophyAt ? elasticOut(p) : 1;
      if (p < 1) app.animate(30);
      ctx.save();
      ctx.translate(rx + 22, y + 22);
      ctx.scale(s, s);
      ctx.translate(-(rx + 22), -(y + 22));
      iconButton(ctx, ui, 'game-trophy', rx, y, 'trophy', () => this._showResult(), { color: C.lemon });
      ctx.restore();
    }

    // 左上角：种子 + 难度说明；点这里打开种子面板
    const lx = SIDE + 44 + 12;
    const lw = rx - 10 - lx;
    ui.region('game-seed', lx, y, lw, 44, { onTap: () => this._showSeedSheet() });
    const desc = this.mode.description;
    const seed = this.handle.seed;
    if (seed) {
      text(ctx, `#${seed.code}`, lx, y + 13, { size: 15, weight: 900, maxWidth: lw });
      const lines = wrapLines(ctx, desc, lw, 12, 700).slice(0, 2);
      lines.forEach((l, i) => text(ctx, l, lx, y + 31 + i * 14, { ...T.caption }));
    } else {
      text(ctx, desc, lx, y + 22, { ...T.caption, maxWidth: lw });
    }
    y += 47 + 14;

    y = this._modeSelector(ctx, ui, W, y);

    const areaY = y + 12;
    const areaH = H - app.insets.bottom - areaY - 8;
    if (this.view) {
      ctx.save();
      ui.save();
      this.view.render(ctx, ui, SIDE, areaY, W - SIDE * 2, areaH);
      ui.restore();
      ctx.restore();
    }
  }

  /** 难度选择条：不多于 4 个时平分一行；更多时可左右滑动，每屏露出 4 个半。 */
  _modeSelector(ctx, ui, W, y) {
    const { game } = this;
    const x = SIDE;
    const w = W - SIDE * 2;
    const h = 46;
    fillRRect(ctx, x, y, w, h, 14, C.ink);
    fillRRect(ctx, x + D.border, y + D.border, w - D.border * 2, h - D.border * 2, 14 - D.border, C.creamDeep);
    const n = game.modes.length;
    const inner = w - D.border * 2 - 8;
    const visible = n > 4 ? 4.5 : n;
    const gap = 4;
    const cw = (inner - gap * (Math.ceil(visible) - 1)) / visible;
    const total = n * cw + (n - 1) * gap + 8;
    const sid = `modes-${game.id}`;
    ctx.save();
    ui.save();
    ctx.beginPath();
    ctx.rect(x + D.border, y + D.border, w - D.border * 2, h - D.border * 2);
    ctx.clip();
    ui.clip(x + D.border, y + D.border, w - D.border * 2, h - D.border * 2);
    let sx = 0;
    if (n > 4) {
      sx = ui.scroller(sid, x + D.border, y, w - D.border * 2, h, total, 'x');
      if (this._revealFor !== this.mode.id) {
        // 让当前难度滚动到可见位置
        this._revealFor = this.mode.id;
        const idx = game.modes.indexOf(this.mode);
        const target = idx * (cw + gap) + cw / 2 - (w - D.border * 2) / 2 + 4;
        ui.setScroll(sid, target);
        sx = ui.scrollState(sid).offset;
      }
    }
    ctx.translate(-sx, 0);
    ui.translate(-sx, 0);
    game.modes.forEach((m, i) => {
      const cx = x + D.border + 4 + i * (cw + gap);
      const cy = y + D.border + 4;
      const ch = h - D.border * 2 - 8;
      const selected = m.id === this.mode.id;
      ui.region(`mode-${m.id}`, cx, cy, cw, ch, { onTap: () => this._selectMode(m) });
      if (selected) {
        fillRRect(ctx, cx, cy, cw, ch, 10, C.ink);
        fillRRect(ctx, cx + 2, cy + 2, cw - 4, ch - 4, 8, game.color);
      }
      text(ctx, m.label, cx + cw / 2, cy + ch / 2 + 0.5, {
        size: 14,
        weight: 800,
        color: selected ? C.ink : C.inkSoft,
        align: 'center',
        maxWidth: cw - 10,
      });
    });
    ui.restore();
    ctx.restore();
    return y + h;
  }

  // ---- 弹层 ----

  _onTapRestart() {
    const { app } = this;
    app.haptics.tap();
    app.sound.play('tap');
    if (this.result) {
      this._restart();
      return;
    }
    showConfirm(
      app,
      { title: '重新开始？', message: '放弃当前这一局，换一局新的？', confirmLabel: '重新开始', confirmColor: this.game.color },
      (ok) => ok && this._restart(),
    );
  }

  _showRules() {
    const { app, game } = this;
    app.haptics.tap();
    app.sound.play('tap');
    const rules = [...game.rules, SEED_RULE];
    const ruleHeights = (ctx, w) => rules.map((r) => Math.max(22, paragraphHeight(ctx, r, w - 32, { size: 14 })));
    showSheet(app, {
      measure(ctx, w) {
        return 22 + 14 + ruleHeights(ctx, w).reduce((s, h) => s + h + 10, 0) + 6 + BUTTON_H + 4;
      },
      draw(ctx, ui, x, y, w, ov) {
        const cw = tagChip(ctx, '玩法', x, y + 1, game.color);
        text(ctx, game.title, x + cw + 10, y + 11, T.title);
        let yy = y + 22 + 14;
        const hs = ruleHeights(ctx, w);
        rules.forEach((r, i) => {
          fillRRect(ctx, x, yy, 22, 22, 7, C.ink);
          text(ctx, `${i + 1}`, x + 11, yy + 11.5, { size: 12, weight: 900, color: C.cream, align: 'center' });
          paragraph(ctx, r, x + 32, yy, w - 32, { size: 14, color: C.ink });
          yy += hs[i] + 10;
        });
        yy += 6;
        button(ctx, ui, 'rules-ok', x, yy, w, '明白了', () => ov.close(), { color: game.color });
      },
    });
  }

  _showSeedSheet() {
    const { app, game } = this;
    app.haptics.tap();
    app.sound.play('tap');
    const current = this.handle.seed;
    const state = { input: '', error: null, copied: false };
    const start = (ov) => {
      const seed = GameSeed.tryParse(state.input);
      let error = null;
      if (!seed) error = '种子格式不对';
      else if (seed.version > game.seedVersion) error = '这个种子来自更新的版本，请先更新';
      else if (seed.version < game.seedVersion) error = '这个种子来自旧版本，已不再支持';
      if (error) {
        app.haptics.error();
        app.sound.play('error');
        state.error = error;
        app.invalidate();
        return;
      }
      ov.close();
      this._restart(seed);
    };
    const openKeyboard = (ov) => {
      showKeyboard(
        { defaultValue: state.input, maxLength: 12 },
        {
          onInput: (v) => {
            state.input = v.toUpperCase();
            state.error = null;
            app.invalidate();
          },
          onConfirm: (v) => {
            state.input = (v || state.input).toUpperCase();
            start(ov);
          },
          onComplete: () => app.invalidate(),
        },
      );
    };
    showSheet(app, {
      measure() {
        return 22 + (current ? 14 + 52 : 0) + 16 + 48 + (state.error ? 22 : 0) + 14 + BUTTON_H + 4 + 10 + 16;
      },
      draw(ctx, ui, x, y, w, ov) {
        const cw = tagChip(ctx, '种子', x, y + 1, game.color);
        text(ctx, game.title, x + cw + 10, y + 11, T.title);
        let yy = y + 22;
        if (current) {
          yy += 14;
          text(ctx, `#${current.code}`, x, yy + 24, T.number);
          const bw = 104;
          button(
            ctx,
            ui,
            'seed-copy',
            x + w - bw,
            yy,
            bw,
            state.copied ? '已复制' : '复制',
            () => {
              copyText(current.code);
              app.haptics.tap();
              app.sound.play('pop');
              state.copied = true;
            },
            { color: C.paper, iconName: state.copied ? 'check' : 'copy' },
          );
          yy += 52;
        }
        yy += 16;
        // 输入框（点一下弹出系统键盘）
        ui.region('seed-input', x, yy, w, 48, { onTap: () => openKeyboard(ov) });
        fillRRect(ctx, x, yy, w, 48, 12, C.ink);
        fillRRect(ctx, x + 2, yy + 2, w - 4, 44, 10, C.paper);
        if (state.input) text(ctx, state.input, x + 14, yy + 24, T.subtitle);
        else text(ctx, '输入种子', x + 14, yy + 24, { ...T.subtitle, color: C.inkFaint });
        yy += 48;
        if (state.error) {
          text(ctx, state.error, x + 4, yy + 12, { size: 12, weight: 700, color: '#C0392B' });
          yy += 22;
        }
        yy += 14;
        button(ctx, ui, 'seed-start', x, yy, w, '用这个种子开始', () => start(ov), { color: game.color });
        yy += BUTTON_H + 4 + 10;
        text(ctx, '指定种子的对局不计入纪录', x + w / 2, yy + 8, { ...T.caption, align: 'center' });
      },
    });
  }

  _showResult() {
    const { app, game } = this;
    const result = this.result;
    if (!result) return;
    const { finish, outcome } = result;
    const mode = this.mode;
    const seed = this.handle.seed;
    const customSeed = this.handle.customSeed;
    const best = Records.mode(outcome.record, mode.id).best;
    const rows = [[scoreLabel(game.scoreKind), formatScore(game.scoreKind, finish.score)]];
    for (const d of finish.details || []) rows.push([d[0], d[1]]);
    rows.push(['最佳纪录', best == null ? '暂无' : formatScore(game.scoreKind, best)]);
    const note = customSeed ? '指定种子，不计入纪录' : finish.assisted ? '本局使用了提示，不计入最佳纪录' : null;
    const state = { copied: false };
    const subtitle = finish.message || `${game.title} · ${mode.label}`;

    showSheet(app, {
      pop: true,
      measure(ctx, w) {
        return (
          5 + 14 + 76 + 14 + 34 + 6 + paragraphHeight(ctx, subtitle, w, { size: 14 }) +
          (outcome.isNewBest ? 32 : 0) + (note ? 24 : 0) + 18 + (rows.length + (seed ? 1 : 0)) * 34 + 12 + 14 + 20
        );
      },
      draw(ctx, ui, x, y, w) {
        fillRRect(ctx, x + w / 2 - 20, y - 10, 40, 5, 3, C.inkFaint);
        let yy = y + 9;
        chunky(ctx, x + w / 2 - 36, yy, 72, 72, { color: game.color, radius: 22 });
        icon(ctx, 'trophy', x + w / 2, yy + 36, 40, C.ink);
        yy += 76 + 14;
        text(ctx, '挑战成功！', x + w / 2, yy + 17, { ...T.display, align: 'center' });
        yy += 34 + 6;
        yy += paragraph(ctx, subtitle, x, yy, w, { size: 14, align: 'center' });
        if (outcome.isNewBest) {
          yy += 12;
          const tw = measure(ctx, '★ 新纪录', 11, 900) + 19.6;
          tagChip(ctx, '★ 新纪录', x + w / 2 - tw / 2, yy, C.lemon);
          yy += 20;
        }
        if (note) {
          yy += 10;
          text(ctx, note, x + w / 2, yy + 7, { ...T.caption, align: 'center' });
          yy += 14;
        }
        yy += 18;
        const boxH = (rows.length + (seed ? 1 : 0)) * 34 + 12;
        chunky(ctx, x, yy, w, boxH, { shadow: 0, radius: 14 });
        let ry = yy + 6;
        for (const [label, value] of rows) {
          text(ctx, label, x + 16, ry + 17, T.body);
          text(ctx, value, x + w - 16, ry + 17, { size: 17, weight: 900, align: 'right' });
          ry += 34;
        }
        if (seed) {
          ui.region('result-seed', x, ry, w, 34, {
            onTap: () => {
              copyText(seed.code);
              app.haptics.tap();
              app.sound.play('pop');
              state.copied = true;
            },
          });
          text(ctx, state.copied ? '种子 · 已复制' : '种子', x + 16, ry + 17, T.body);
          const vw = text(ctx, `#${seed.code}`, x + w - 16, ry + 17, { size: 17, weight: 900, align: 'right' });
          icon(ctx, state.copied ? 'check' : 'copy', x + w - 16 - vw - 12, ry + 17, 15, state.copied ? C.ink : C.inkSoft);
        }
        yy += boxH + 14;
        const hints = [
          ['swipeDown', '下滑收起'],
          ['trophyOutline', '奖杯：再看成绩'],
          ['refresh', '刷新：新的一局'],
        ];
        const widths = hints.map(([, t]) => measure(ctx, t, 12, 700) + 17);
        const total = widths.reduce((s, v) => s + v, 0) + 14 * (hints.length - 1);
        let hx = x + (w - total) / 2;
        hints.forEach(([ic, t], i) => {
          icon(ctx, ic, hx + 7, yy + 10, 14, C.inkSoft);
          text(ctx, t, hx + 17, yy + 10, T.caption);
          hx += widths[i] + 14;
        });
      },
    });
  }
}

void alpha;
void strokeRRect;
