// 对微信 API 的薄封装：屏幕信息、存储、触感、剪贴板、键盘、前后台切换。
// 其余模块只通过这里访问 wx，方便在浏览器预览环境里替换。

function safeCall(fn, fallback) {
  try {
    return fn();
  } catch (e) {
    return fallback;
  }
}

function windowInfo() {
  if (wx.getWindowInfo) return wx.getWindowInfo();
  return wx.getSystemInfoSync();
}

const info = windowInfo();
const menu = safeCall(() => wx.getMenuButtonBoundingClientRect(), null);

export const screen = {
  width: info.windowWidth,
  height: info.windowHeight,
  dpr: info.pixelRatio || 2,
  /** 内容区顶部：避开状态栏与右上角胶囊按钮。 */
  top: menu && menu.bottom > 0 ? menu.bottom + 8 : (info.statusBarHeight || 20) + 8,
  /** 底部安全区高度（全面屏的横条）。 */
  bottom: info.safeArea ? Math.max(0, info.windowHeight - info.safeArea.bottom) : 0,
};

// ---- 存储（同步接口，值直接存对象）----
export const storage = {
  get(key) {
    const v = safeCall(() => wx.getStorageSync(key), '');
    return v === '' || v === undefined ? null : v;
  },
  set(key, value) {
    safeCall(() => wx.setStorageSync(key, value));
  },
  remove(key) {
    safeCall(() => wx.removeStorageSync(key));
  },
  keys() {
    return safeCall(() => wx.getStorageInfoSync().keys, []);
  },
};

// ---- 触感反馈 ----
export function vibrate(type) {
  safeCall(() => wx.vibrateShort({ type, fail() {} }));
}

// ---- 剪贴板 ----
export function copyText(text) {
  safeCall(() => wx.setClipboardData({ data: text, fail() {} }));
}

export function toast(title) {
  safeCall(() => wx.showToast({ title, icon: 'none', duration: 1600 }));
}

// ---- 键盘输入 ----
let keyboardHandlers = null;
let keyboardBound = false;

function bindKeyboard() {
  if (keyboardBound) return;
  keyboardBound = true;
  wx.onKeyboardInput((res) => keyboardHandlers && keyboardHandlers.onInput && keyboardHandlers.onInput(res.value));
  wx.onKeyboardConfirm((res) => {
    const h = keyboardHandlers;
    if (h && h.onConfirm) h.onConfirm(res.value);
  });
  wx.onKeyboardComplete(() => {
    const h = keyboardHandlers;
    keyboardHandlers = null;
    if (h && h.onComplete) h.onComplete();
  });
}

/** 弹出系统键盘。handlers: { onInput(value), onConfirm(value), onComplete() } */
export function showKeyboard({ defaultValue = '', maxLength = 20 }, handlers) {
  bindKeyboard();
  keyboardHandlers = handlers;
  safeCall(() =>
    wx.showKeyboard({
      defaultValue,
      maxLength,
      multiple: false,
      confirmHold: false,
      confirmType: 'done',
    }),
  );
}

export function hideKeyboard() {
  safeCall(() => wx.hideKeyboard({ fail() {} }));
}

// ---- 前后台 ----
export function onShow(cb) {
  safeCall(() => wx.onShow(cb));
}
export function onHide(cb) {
  safeCall(() => wx.onHide(cb));
}

// ---- 分享 ----
export function setupShare(getPayload) {
  safeCall(() => wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] }));
  safeCall(() => wx.onShareAppMessage(() => getPayload()));
  safeCall(() => wx.onShareTimeline && wx.onShareTimeline(() => getPayload()));
}
