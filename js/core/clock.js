// 游戏计时器：切到后台、页面转场或弹出面板时自动暂停。

export class GameClock {
  /**
   * @param app 应用实例（提供全局暂停状态，并负责每秒刷新显示）
   * @param opts { initialElapsedMs, resolutionMs, onBackground }
   */
  constructor(app, { initialElapsedMs = 0, resolutionMs = 1000, onBackground = null } = {}) {
    this.app = app;
    this.resolutionMs = resolutionMs;
    this.onBackground = onBackground;
    this._accum = initialElapsedMs;
    this._since = null;
    this._started = false;
    this._stopped = false;
    this._dialogPaused = false;
    this._lastTick = -1;
    app.registerClock(this);
  }

  get elapsedMs() {
    return this._accum + (this._since == null ? 0 : Date.now() - this._since);
  }
  get started() {
    return this._started;
  }
  get isRunning() {
    return this._since != null;
  }

  start() {
    if (this._started || this._stopped) return;
    this._started = true;
    this.sync();
  }

  stop() {
    this._stopped = true;
    this.sync();
    this.app.invalidate();
  }

  /** 游戏内部弹出确认框时临时暂停或恢复。 */
  setPaused(v) {
    this._dialogPaused = v;
    this.sync();
  }

  sync() {
    const run =
      this._started && !this._stopped && !this._dialogPaused && !this.app.hidden && !this.app.gamePaused;
    if (run && this._since == null) {
      this._since = Date.now();
    } else if (!run && this._since != null) {
      this._accum += Date.now() - this._since;
      this._since = null;
    }
  }

  /** 每帧调用：显示的数字变化时返回 true。 */
  tickChanged() {
    if (this._since == null) return false;
    const t = Math.floor(this.elapsedMs / this.resolutionMs);
    if (t !== this._lastTick) {
      this._lastTick = t;
      return true;
    }
    return false;
  }

  dispose() {
    this._stopped = true;
    this.sync();
    this.app.unregisterClock(this);
  }
}
