// 应用外壳：画布、渲染循环、页面栈（带滑动转场）、弹层、触摸与前后台。
import { screen, vibrate, onShow, onHide, setupShare } from './core/platform.js';
import { Settings, Player, Records, Progress } from './core/data.js';
import { Sound } from './core/sound.js';
import { UI } from './ui/ui.js';
import { C, alpha } from './ui/theme.js';
import { easeOutCubic, progress } from './ui/anim.js';

const TRANSITION_MS = 260;
const OVERLAY_MS = 220;

export class App {
  constructor() {
    this.W = screen.width;
    this.H = screen.height;
    this.insets = { top: screen.top, bottom: screen.bottom };
    const canvas = wx.createCanvas();
    canvas.width = Math.round(this.W * screen.dpr);
    canvas.height = Math.round(this.H * screen.dpr);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = screen.dpr;

    this.settings = new Settings();
    this.player = new Player();
    this.records = new Records();
    this.progress = new Progress();
    this.sound = new Sound(this.settings);
    this.haptics = {
      tap: () => this.settings.haptics && vibrate('light'),
      light: () => this.settings.haptics && vibrate('light'),
      success: () => this.settings.haptics && vibrate('medium'),
      error: () => this.settings.haptics && vibrate('heavy'),
    };

    this.ui = new UI(this);
    this.stack = [];
    this.overlays = [];
    this.transition = null;
    this.clocks = new Set();
    this.hidden = false;
    this.now = Date.now();
    this._dirty = true;
    this._animUntil = 0;
    this._animTail = false;
    this._last = Date.now();

    this._bindTouches();
    onHide(() => {
      this.hidden = true;
      this.syncClocks();
      for (const s of this.stack) if (s.onHide) s.onHide();
      this.progress.flush();
    });
    onShow(() => {
      this.hidden = false;
      this.syncClocks();
      this.invalidate();
    });
    setupShare(() => ({ title: '拾趣谜盒 · 一起来玩小游戏' }));
  }

  start(scene) {
    this.push(scene, false);
    const loop = () => {
      this._frame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // ---- 重绘调度 ----

  invalidate() {
    this._dirty = true;
  }

  /** 在接下来 ms 毫秒内持续重绘（播放动画）。 */
  animate(ms) {
    this._animUntil = Math.max(this._animUntil, Date.now() + ms);
  }

  // ---- 计时器 ----

  registerClock(c) {
    this.clocks.add(c);
  }
  unregisterClock(c) {
    this.clocks.delete(c);
  }
  get gamePaused() {
    return this.overlays.length > 0 || this.transition != null;
  }
  syncClocks() {
    for (const c of this.clocks) c.sync();
  }

  // ---- 页面栈 ----

  get top() {
    return this.stack[this.stack.length - 1];
  }

  push(scene, animated = true) {
    const from = this.top;
    this.stack.push(scene);
    if (scene.onEnter) scene.onEnter();
    if (animated && from) {
      this.transition = { from, to: scene, start: Date.now(), dir: 1 };
      this.animate(TRANSITION_MS + 30);
    }
    this.syncClocks();
    this.invalidate();
  }

  pop() {
    if (this.stack.length < 2 || this.transition) return;
    const from = this.stack.pop();
    const to = this.top;
    if (from.onLeave) from.onLeave();
    if (to.onResume) to.onResume();
    this.transition = { from, to, start: Date.now(), dir: -1 };
    this.animate(TRANSITION_MS + 30);
    this.syncClocks();
    this.invalidate();
  }

  // ---- 弹层 ----

  /** overlay: { render(ctx, ui, t, app), onClose?(result) } */
  showOverlay(overlay) {
    overlay._start = Date.now();
    overlay._closing = null;
    this.overlays.push(overlay);
    this.animate(OVERLAY_MS + 30);
    this.syncClocks();
    this.invalidate();
    return overlay;
  }

  closeOverlay(overlay, result) {
    if (!overlay || overlay._closing) return;
    overlay._closing = Date.now();
    this.animate(OVERLAY_MS + 30);
    setTimeout(() => {
      const i = this.overlays.indexOf(overlay);
      if (i >= 0) this.overlays.splice(i, 1);
      this.syncClocks();
      this.invalidate();
      if (overlay.onClose) overlay.onClose(result);
    }, OVERLAY_MS);
  }

  closeAllOverlays() {
    for (const o of this.overlays.slice()) this.closeOverlay(o);
  }

  // ---- 渲染 ----

  _frame() {
    const now = Date.now();
    const dt = Math.min(48, now - this._last);
    this._last = now;
    this.now = now;
    if (this.ui.step(dt)) this._dirty = true;
    for (const c of this.clocks) if (c.tickChanged()) this._dirty = true;
    if (this.transition && now - this.transition.start >= TRANSITION_MS) {
      this.transition = null;
      this.syncClocks();
      this._dirty = true;
    }
    const animating = now <= this._animUntil;
    // 动画窗口结束后再补画一帧：窗口内若掉了帧（切后台、主线程忙），画面也能停在终态
    if (!this._dirty && !animating && !this._animTail) return;
    this._animTail = animating;
    this._dirty = false;
    this._render();
  }

  _render() {
    const { ctx, ui, W, H } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = C.cream;
    ctx.fillRect(0, 0, W, H);
    ui.begin();

    const tr = this.transition;
    if (tr) {
      const t = easeOutCubic(progress(this.now, tr.start, TRANSITION_MS));
      ui.enabled = false;
      if (tr.dir > 0) {
        this._drawScene(tr.from, -W * 0.25 * t, false);
        this._drawScene(tr.to, W * (1 - t), true);
      } else {
        this._drawScene(tr.to, -W * 0.25 * (1 - t), false);
        this._drawScene(tr.from, W * t, true);
      }
      ui.enabled = true;
    } else if (this.top) {
      this._drawScene(this.top, 0, false);
    }

    for (const o of this.overlays) {
      const t = o._closing
        ? 1 - easeOutCubic(progress(this.now, o._closing, OVERLAY_MS))
        : easeOutCubic(progress(this.now, o._start, OVERLAY_MS));
      ui.enabled = !o._closing;
      ui.save();
      o.render(ctx, ui, t, this);
      ui.restore();
      ui.enabled = true;
    }
  }

  _drawScene(scene, dx, shadowed) {
    const { ctx, ui, W, H } = this;
    ctx.save();
    ui.save();
    ctx.translate(dx, 0);
    ui.translate(dx, 0);
    if (shadowed && dx > 0) {
      ctx.fillStyle = alpha(C.ink, 0.12);
      ctx.fillRect(-6, 0, 6, H);
    }
    ctx.fillStyle = C.cream;
    ctx.fillRect(0, 0, W, H);
    scene.render(ctx, ui, W, H);
    ui.restore();
    ctx.restore();
  }

  // ---- 触摸 ----

  _bindTouches() {
    let activeId = null;
    const pick = (e) => {
      const list = e.changedTouches || e.touches || [];
      for (let i = 0; i < list.length; i++) if (list[i].identifier === activeId) return list[i];
      return null;
    };
    wx.onTouchStart((e) => {
      this.sound.unlock();
      if (activeId != null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      activeId = t.identifier;
      if (this.transition) return;
      this.ui.touchStart(t.clientX, t.clientY);
    });
    wx.onTouchMove((e) => {
      const t = pick(e);
      if (t) this.ui.touchMove(t.clientX, t.clientY);
    });
    wx.onTouchEnd((e) => {
      const t = pick(e);
      if (!t) return;
      activeId = null;
      this.ui.touchEnd(t.clientX, t.clientY);
    });
    wx.onTouchCancel(() => {
      activeId = null;
      this.ui.touchCancel();
    });
  }
}
