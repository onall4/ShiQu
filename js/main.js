// 拾趣谜盒 · 微信小游戏入口。
import { App } from './app.js';
import { HomeScene } from './scenes/home.js';

const app = new App();
app.start(new HomeScene(app));

// 调试用：在开发者工具控制台里可以通过 __shiqu 查看应用状态。
if (typeof globalThis !== "undefined") globalThis.__shiqu = app;
