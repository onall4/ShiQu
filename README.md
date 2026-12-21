# 拾趣谜盒 · 微信小游戏

「拾趣谜盒」益智小游戏合集的微信小游戏版本，由 Flutter 版移植而来（原生 JS + Canvas 2D，无第三方依赖）。

## 目录

```
game.js                 入口
js/app.js               画布、渲染循环、页面栈与转场、弹层、触摸
js/core/                种子与随机数、本地存储、音效、计时器、成绩格式
js/ui/                  主题、绘制工具、图标、组件、交互层、弹层
js/scenes/              首页、游戏外壳（种子 / 玩法 / 结算 / 重开）、设置
js/games/<name>/        每款游戏：logic.js（逻辑）+ view.js（画面与交互）
audio/                  音效（mp3）
tests/                  与 Flutter 版的对照测试（不打包）
tools/web-preview/      浏览器预览页，模拟 wx 接口（不打包）
```

## 视觉约定

整体是一本随身谜题小册：纸、墨，和一枚朱红印章。改界面时请守住这几条：

- **颜色**：底色、文字只用 `C.cream / paper / ink` 系；`C.seal`（朱红）是唯一强调色，只给「当前」「完成」「新纪录」。
  棋盘内部的功能色用降了饱和度的油墨色（`C.mint` 等、`TINTS`），不要拿来给按钮或页面上色。
- **字体**：标题用宋体（`serif: true`），正文与标签用常规体；粗体只给标题和数字。
- **表面**：细线描边、小圆角，不加偏移阴影；不可点的东西不画成按钮的样子。
- **动效**：回弹只留给结算盖章；其余用普通缓出。
- **文案**：不写问候语和感叹号模板。
- **交互**：改外观时不改交互逻辑。按钮与入口、手势、可点范围、音效与震动都保持原样；要改交互需单独讨论。

## 种子互通

`js/core/seed.js` 与各游戏 `logic.js` 与 Flutter 版逐位一致：同一游戏、同一难度、同一种子，两个版本开局完全相同。

```bash
npm test   # 对照 tests/parity-fixture.json（由 tests/gen_parity_fixture.dart 在 Flutter 项目里生成）
```

## 浏览器预览

```bash
python tools/web-preview/serve.py   # 只监听 127.0.0.1，且禁止浏览器缓存，改完刷新即生效
# 打开 http://127.0.0.1:8610/tools/web-preview/index.html
```
