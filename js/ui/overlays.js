// 弹层：底部面板（可下滑收起）与居中对话框。
import { C, alpha } from './theme.js';
import { panel, text, paragraph, paragraphHeight } from './draw.js';
import { button, BUTTON_H } from './widgets.js';
import { elasticOut, clamp01 } from './anim.js';

/**
 * 底部面板。spec:
 *   measure(ctx, innerW) → 内容高度
 *   draw(ctx, ui, x, y, innerW, ov) 绘制内容
 *   dismissible（点遮罩/下滑收起，默认 true）、pop（弹出时轻微回弹）
 */
export function showSheet(app, spec) {
  const ov = {
    dragY: 0,
    _dragStart: null,
    onClose: spec.onClose,
    close(result) {
      app.closeOverlay(ov, result);
    },
    render(ctx, ui, t) {
      const W = app.W;
      const H = app.H;
      ctx.fillStyle = alpha(C.ink, 0.45 * t);
      ctx.fillRect(0, 0, W, H);
      const dismissible = spec.dismissible !== false;
      ui.barrier('sheet-barrier', () => dismissible && ov.close());

      const margin = 12;
      const pad = 20;
      const panelW = W - margin * 2;
      const innerW = panelW - pad * 2;
      const contentH = spec.measure(ctx, innerW);
      const maxH = H - app.insets.top - app.insets.bottom - 24;
      const panelH = Math.min(maxH, contentH + pad * 2 - 4);
      const baseY = H - app.insets.bottom - margin - panelH;
      const y = baseY + (1 - t) * (panelH + 60) + ov.dragY;
      let scale = 1;
      if (spec.pop && !ov._closing) {
        const p = clamp01((Date.now() - ov._start) / 380);
        scale = 0.85 + 0.15 * elasticOut(p);
        if (p < 1) app.animate(40);
      }
      ctx.save();
      if (scale !== 1) {
        const cx = margin + panelW / 2;
        const cy = y + panelH / 2;
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
      }
      panel(ctx, margin, y, panelW, panelH, { color: C.cream, radius: 14 });
      // 面板本身：拦截点击；可下滑收起
      ui.region('sheet-panel', margin, y, panelW, panelH, {
        drag: {
          start: (lx, ly) => {
            ov._dragStart = ly + y - ov.dragY;
          },
          move: (lx, ly) => {
            if (!dismissible) return;
            ov.dragY = Math.max(0, ly + y - ov._dragStart);
          },
          end: () => {
            if (dismissible && ov.dragY > 70) {
              ov.close();
            } else {
              ov.dragY = 0;
            }
            app.invalidate();
          },
        },
      });
      ctx.save();
      ui.save();
      ctx.beginPath();
      ctx.rect(margin, y + 2, panelW, panelH - 4);
      ctx.clip();
      ui.clip(margin, y + 2, panelW, panelH - 4);
      let scroll = 0;
      if (contentH + pad * 2 - 4 > panelH) {
        scroll = ui.scroller('sheet-scroll', margin, y + 2, panelW, panelH - 4, contentH + pad * 2);
      }
      ctx.translate(0, -scroll);
      ui.translate(0, -scroll);
      spec.draw(ctx, ui, margin + pad, y + pad, innerW, ov);
      ui.restore();
      ctx.restore();
      ctx.restore();
    },
  };
  app.ui.resetScroll('sheet-scroll');
  app.showOverlay(ov);
  return ov;
}

/** 居中对话框：标题、说明、两个按钮。danger 为真时确认按钮用朱红描边。onResult(true/false)。 */
export function showConfirm(app, { title, message, confirmLabel, danger = false, cancelLabel = '取消' }, onResult) {
  let answered = false;
  const ov = {
    onClose(result) {
      if (!answered) onResult(result === true);
      answered = true;
    },
    render(ctx, ui, t) {
      const W = app.W;
      const H = app.H;
      ctx.fillStyle = alpha(C.ink, 0.45 * t);
      ctx.fillRect(0, 0, W, H);
      ui.barrier('dialog-barrier', () => app.closeOverlay(ov, false));
      const w = Math.min(W - 48, 340);
      const pad = 20;
      const msgH = paragraphHeight(ctx, message, w - pad * 2, { size: 14 });
      const h = pad + 26 + 8 + msgH + 18 + BUTTON_H + pad;
      const x = (W - w) / 2;
      const y = (H - h) / 2;
      ctx.save();
      ctx.globalAlpha = t;
      const s = 0.92 + 0.08 * t;
      ctx.translate(W / 2, H / 2);
      ctx.scale(s, s);
      ctx.translate(-W / 2, -H / 2);
      panel(ctx, x, y, w, h, { color: C.cream, radius: 14 });
      ui.region('dialog-box', x, y, w, h, { onTap() {} });
      text(ctx, title, W / 2, y + pad + 13, { size: 20, weight: 700, align: 'center', serif: true });
      paragraph(ctx, message, x + pad, y + pad + 34, w - pad * 2, { size: 14, align: 'center' });
      const by = y + pad + 34 + msgH + 18;
      const bw = (w - pad * 2 - 12) / 2;
      button(ctx, ui, 'dialog-cancel', x + pad, by, bw, cancelLabel, () => app.closeOverlay(ov, false), { variant: 'secondary' });
      button(ctx, ui, 'dialog-ok', x + pad + bw + 12, by, bw, confirmLabel, () => app.closeOverlay(ov, true), {
        variant: danger ? 'danger' : 'primary',
      });
      ctx.restore();
    },
  };
  app.showOverlay(ov);
  return ov;
}
