# 拾趣 · 微信小游戏

「拾趣」小游戏合集的微信小游戏版本，由 Flutter 版移植而来（原生 JS + Canvas 2D，无第三方依赖）。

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

## 种子互通

`js/core/seed.js` 与各游戏 `logic.js` 与 Flutter 版逐位一致：同一游戏、同一难度、同一种子，两个版本开局完全相同。

```bash
npm test   # 对照 tests/parity-fixture.json（由 tests/gen_parity_fixture.dart 在 Flutter 项目里生成）
```

## 浏览器预览

```bash
python tools/web-preview/serve.py   # 只监听 127.0.0.1，且禁止浏览器缓存，改完刷新即生效
# 打开 http://127.0.0.1:8600/tools/web-preview/index.html
```
