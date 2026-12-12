// 音效：优先用 WebAudio（延迟低、可任意叠放），不支持时退回 InnerAudioContext。
// 受设置里的「音效」开关控制；声音没加载好或出错时静默忽略。

/** 全部游戏共用的一套音效（文件在 audio/）。 */
export const Sfx = {
  tap: 'tap', // 界面轻点
  tick: 'tick', // 机械“嗒”：旋转导线、按数字键、打 ×
  pop: 'pop', // 冒泡：放下皇冠、合成一张牌、框出矩形
  soft: 'soft', // 下滑音：取下、撤销、清除
  ding: 'ding', // 清脆的“叮”
  flip: 'flip', // 翻牌
  error: 'error', // 点错、冲突
  hint: 'hint', // 使用提示
  clear: 'clear', // 一小关完成
  win: 'win', // 通关
  record: 'record', // 通关并刷新纪录
};

const NOTE_COUNT = 8;
const ALL = [...Object.values(Sfx), ...Array.from({ length: NOTE_COUNT }, (_, i) => `note${i}`)];

export class Sound {
  constructor(settings) {
    this._settings = settings;
    this._buffers = new Map();
    this._pools = new Map();
    this._ctx = null;
    try {
      if (wx.setInnerAudioOption) wx.setInnerAudioOption({ obeyMuteSwitch: true, mixWithOther: true });
    } catch (e) {
      // 忽略
    }
    try {
      if (wx.createWebAudioContext) this._ctx = wx.createWebAudioContext();
    } catch (e) {
      this._ctx = null;
    }
    this._preload();
  }

  _preload() {
    if (this._ctx) {
      const fs = wx.getFileSystemManager();
      for (const name of ALL) {
        try {
          fs.readFile({
            filePath: `audio/${name}.mp3`,
            success: (res) => {
              this._ctx.decodeAudioData(
                res.data,
                (buf) => this._buffers.set(name, buf),
                () => {},
              );
            },
            fail: () => {},
          });
        } catch (e) {
          // 忽略
        }
      }
      return;
    }
    for (const name of ALL) {
      const pool = [];
      for (let i = 0; i < 2; i++) {
        const a = wx.createInnerAudioContext();
        a.src = `audio/${name}.mp3`;
        pool.push(a);
      }
      this._pools.set(name, { list: pool, next: 0 });
    }
  }

  /** iOS 需要在用户触摸后恢复音频上下文。 */
  unlock() {
    if (this._ctx && this._ctx.state === 'suspended' && this._ctx.resume) {
      try {
        this._ctx.resume();
      } catch (e) {
        // 忽略
      }
    }
  }

  play(name) {
    if (!this._settings.sound) return;
    this._playRaw(name);
  }

  /** 五声音阶上的第 step 个音，超出一个八度后从头循环。 */
  note(step) {
    if (!this._settings.sound) return;
    this._playRaw(`note${((step % NOTE_COUNT) + NOTE_COUNT) % NOTE_COUNT}`);
  }

  _playRaw(name) {
    try {
      if (this._ctx) {
        const buf = this._buffers.get(name);
        if (!buf) return;
        const src = this._ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this._ctx.destination);
        src.start(0);
        return;
      }
      const pool = this._pools.get(name);
      if (!pool) return;
      const a = pool.list[pool.next];
      pool.next = (pool.next + 1) % pool.list.length;
      a.stop();
      a.seek(0);
      a.play();
    } catch (e) {
      // 忽略
    }
  }
}
