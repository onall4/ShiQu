// 即时模式的交互层：每帧绘制时登记可点区域，触摸时找到最上层的区域分发事件。
// 支持：点击（含按下态）、长按、拖动（棋盘用）、滚动容器（含惯性）。

const SLOP = 8;
const LONG_PRESS_MS = 480;

function contains(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function intersect(a, b) {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const r = Math.min(a.x + a.w, b.x + b.w);
  const bt = Math.min(a.y + a.h, b.y + b.h);
  return { x, y, w: Math.max(0, r - x), h: Math.max(0, bt - y) };
}

export class UI {
  constructor(app) {
    this.app = app;
    this.regions = [];
    this.enabled = true;
    this._ox = 0;
    this._oy = 0;
    this._clip = null;
    this._scroll = null;
    this._stack = [];
    this._scrollers = new Map();
    this.pressedId = null;
    this._touch = null;
  }

  // ---- 每帧登记 ----

  begin() {
    this.regions = [];
    this._ox = 0;
    this._oy = 0;
    this._clip = null;
    this._scroll = null;
    this._stack = [];
    this.enabled = true;
  }

  save() {
    this._stack.push([this._ox, this._oy, this._clip, this._scroll]);
  }

  restore() {
    [this._ox, this._oy, this._clip, this._scroll] = this._stack.pop();
  }

  translate(dx, dy) {
    this._ox += dx;
    this._oy += dy;
  }

  clip(x, y, w, h) {
    const r = { x: x + this._ox, y: y + this._oy, w, h };
    this._clip = this._clip ? intersect(this._clip, r) : r;
  }

  /**
   * 登记一个可交互区域。handlers 可含：
   *   onTap(), onLongPress(), onPressStart()
   *   drag: { start(x, y), move(x, y), end(x, y, moved) }（局部坐标，相对区域左上角）
   * 返回该区域当前是否处于按下态。
   */
  region(id, x, y, w, h, handlers = {}) {
    if (!this.enabled) return false;
    this.regions.push({
      id,
      x: x + this._ox,
      y: y + this._oy,
      w,
      h,
      clip: this._clip,
      scroll: this._scroll,
      ...handlers,
    });
    return this.pressedId === id;
  }

  /** 拦截下方所有区域的触摸（弹窗遮罩用）。 */
  barrier(id, onTap) {
    this.region(id, -10000, -10000, 20000, 20000, { onTap: onTap || (() => {}) });
  }

  isPressed(id) {
    return this.pressedId === id;
  }

  /**
   * 滚动容器。返回当前滚动偏移；之后登记的区域都属于这个容器，
   * 调用方需自行 translate(-offset) 绘制内容并在结束时 restore。
   */
  scroller(id, x, y, w, h, contentSize, axis = 'y') {
    let s = this._scrollers.get(id);
    if (!s) {
      s = { offset: 0, velocity: 0, dragging: false, max: 0, axis };
      this._scrollers.set(id, s);
    }
    s.max = Math.max(0, contentSize - (axis === 'y' ? h : w));
    if (s.offset > s.max) s.offset = s.max;
    if (this.enabled) {
      this.regions.push({
        id: `${id}#scroll`,
        x: x + this._ox,
        y: y + this._oy,
        w,
        h,
        clip: this._clip,
        scroll: s,
        isScroll: true,
      });
      this._scroll = s;
    }
    return s.offset;
  }

  scrollState(id) {
    return this._scrollers.get(id);
  }

  setScroll(id, offset) {
    const s = this._scrollers.get(id);
    if (s) s.offset = Math.max(0, Math.min(s.max, offset));
  }

  resetScroll(id) {
    this._scrollers.delete(id);
  }

  /** 每帧推进惯性滚动；还在动时返回 true。 */
  step(dt) {
    let moving = false;
    for (const s of this._scrollers.values()) {
      if (s.dragging || Math.abs(s.velocity) < 0.01) {
        if (!s.dragging) s.velocity = 0;
        continue;
      }
      s.offset += s.velocity * dt;
      s.velocity *= Math.pow(0.994, dt);
      if (s.offset < 0) {
        s.offset = 0;
        s.velocity = 0;
      } else if (s.offset > s.max) {
        s.offset = s.max;
        s.velocity = 0;
      }
      moving = true;
    }
    return moving;
  }

  // ---- 触摸分发 ----

  _hit(x, y) {
    for (let i = this.regions.length - 1; i >= 0; i--) {
      const r = this.regions[i];
      if (r.clip && !contains(r.clip, x, y)) continue;
      if (contains(r, x, y)) return r;
    }
    return null;
  }

  touchStart(x, y) {
    const r = this._hit(x, y);
    const t = { x0: x, y0: y, x, y, region: r, mode: 'idle', scroll: null, lastT: Date.now(), vx: 0, vy: 0 };
    this._touch = t;
    if (!r) return;
    t.scroll = r.isScroll ? r.scroll : r.scroll;
    if (t.scroll) t.scroll.velocity = 0;
    if (r.drag) {
      t.mode = 'drag';
      r.drag.start(x - r.x, y - r.y);
    } else if (r.onTap || r.onLongPress) {
      t.mode = 'press';
      this.pressedId = r.id;
      if (r.onPressStart) r.onPressStart();
      if (r.onLongPress) {
        t.timer = setTimeout(() => {
          if (this._touch === t && t.mode === 'press') {
            t.mode = 'done';
            this.pressedId = null;
            r.onLongPress();
            this.app.invalidate();
          }
        }, LONG_PRESS_MS);
      }
    } else if (t.scroll) {
      t.mode = 'pending';
    }
    this.app.invalidate();
  }

  touchMove(x, y) {
    const t = this._touch;
    if (!t) return;
    const now = Date.now();
    const dt = Math.max(1, now - t.lastT);
    t.vx = (t.x - x) / dt;
    t.vy = (t.y - y) / dt;
    t.lastT = now;
    const dx = x - t.x;
    const dy = y - t.y;
    t.x = x;
    t.y = y;
    const r = t.region;
    if (t.mode === 'drag') {
      r.drag.move(x - r.x, y - r.y);
      this.app.invalidate();
      return;
    }
    const far = Math.abs(x - t.x0) > SLOP || Math.abs(y - t.y0) > SLOP;
    if ((t.mode === 'press' || t.mode === 'pending') && far) {
      if (t.scroll) {
        const along = t.scroll.axis === 'y' ? Math.abs(y - t.y0) : Math.abs(x - t.x0);
        const across = t.scroll.axis === 'y' ? Math.abs(x - t.x0) : Math.abs(y - t.y0);
        if (along >= across) {
          t.mode = 'scroll';
          t.scroll.dragging = true;
          this._cancelPress(t);
        } else if (t.mode === 'press' && !contains(r, x, y)) {
          this._cancelPress(t);
          t.mode = 'done';
        }
      } else if (t.mode === 'press' && !contains(r, x, y)) {
        this._cancelPress(t);
        t.mode = 'done';
      }
    }
    if (t.mode === 'scroll') {
      const s = t.scroll;
      s.offset = Math.max(0, Math.min(s.max, s.offset - (s.axis === 'y' ? dy : dx)));
      this.app.invalidate();
    }
  }

  touchEnd(x, y) {
    const t = this._touch;
    this._touch = null;
    if (!t) return;
    const r = t.region;
    if (t.timer) clearTimeout(t.timer);
    if (t.mode === 'drag') {
      const moved = Math.abs(x - t.x0) > SLOP || Math.abs(y - t.y0) > SLOP;
      r.drag.end(x - r.x, y - r.y, moved);
    } else if (t.mode === 'press') {
      this.pressedId = null;
      if (contains(r, x, y) && r.onTap) r.onTap();
    } else if (t.mode === 'scroll') {
      const s = t.scroll;
      s.dragging = false;
      const v = s.axis === 'y' ? t.vy : t.vx;
      s.velocity = Date.now() - t.lastT < 80 ? Math.max(-4, Math.min(4, v)) : 0;
    }
    this.pressedId = null;
    this.app.invalidate();
  }

  touchCancel() {
    const t = this._touch;
    this._touch = null;
    if (!t) return;
    if (t.timer) clearTimeout(t.timer);
    if (t.mode === 'drag') t.region.drag.end(t.x - t.region.x, t.y - t.region.y, true);
    if (t.scroll) t.scroll.dragging = false;
    this.pressedId = null;
    this.app.invalidate();
  }

  _cancelPress(t) {
    if (t.timer) clearTimeout(t.timer);
    if (this.pressedId === (t.region && t.region.id)) this.pressedId = null;
  }
}
