// 种子与可复现的随机数。
//
// **改动这里的算法会改变所有种子对应的开局，必须同时提升各游戏的种子版本。**

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const VALUE_CHARS = 6;
export const VALUE_RANGE = 1 << 30;
const TWO32 = 4294967296;

/** 一局游戏的种子：1 位版本号 + 6 位随机码（Crockford Base32），如 `1K7Q2XM`。 */
export class GameSeed {
  constructor(version, value) {
    this.version = version;
    this.value = value;
  }

  static random(version) {
    return new GameSeed(version, Math.floor(Math.random() * VALUE_RANGE));
  }

  get code() {
    let s = '';
    if (this.version < 32) {
      s += ALPHABET[this.version];
    } else {
      s += '0' + ALPHABET[this.version >> 5] + ALPHABET[this.version & 31];
    }
    for (let i = VALUE_CHARS - 1; i >= 0; i--) {
      s += ALPHABET[Math.floor(this.value / Math.pow(32, i)) & 31];
    }
    return s;
  }

  /** 解析种子码；格式不对时返回 null。忽略大小写、空格、横线和 #；O→0，I/L→1。 */
  static tryParse(input) {
    if (typeof input !== 'string') return null;
    const s = input
      .toUpperCase()
      .replace(/[\s\-_#]/g, '')
      .replace(/O/g, '0')
      .replace(/[IL]/g, '1');
    const digits = s.split('').map((ch) => ALPHABET.indexOf(ch));
    if (digits.length === 0 || digits.includes(-1)) return null;
    let version;
    let start;
    if (digits[0] === 0) {
      if (digits.length !== 3 + VALUE_CHARS) return null;
      version = digits[1] * 32 + digits[2];
      if (version < 32) return null;
      start = 3;
    } else {
      if (digits.length !== 1 + VALUE_CHARS) return null;
      version = digits[0];
      start = 1;
    }
    let value = 0;
    for (let i = start; i < digits.length; i++) value = value * 32 + digits[i];
    return new GameSeed(version, value);
  }

  toString() {
    return this.code;
  }
}

/** 跨平台结果一致的伪随机数生成器（mulberry32）。 */
export class SeededRandom {
  constructor(state) {
    this._state = state >>> 0;
  }

  /** 由种子和难度 ID 混合出初始状态。 */
  static forGame(seed, modeId) {
    return SeededRandom.fromString(`${modeId}/${seed.code}`);
  }

  /** FNV-1a 散列字符串。 */
  static fromString(key) {
    let h = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) {
      h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
    }
    return new SeededRandom(h);
  }

  get state() {
    return this._state;
  }

  nextUint32() {
    this._state = (this._state + 0x6d2b79f5) >>> 0;
    let t = this._state;
    t = Math.imul(t ^ (t >>> 15), t | 1) >>> 0;
    t = (t ^ ((t + (Math.imul(t ^ (t >>> 7), t | 61) >>> 0)) >>> 0)) >>> 0;
    return (t ^ (t >>> 14)) >>> 0;
  }

  nextInt(max) {
    if (max <= 0 || max > TWO32) throw new RangeError(`max ${max}`);
    const limit = Math.floor(TWO32 / max) * max;
    for (;;) {
      const v = this.nextUint32();
      if (v < limit) return v % max;
    }
  }

  nextDouble() {
    const hi = this.nextUint32() >>> 11;
    const lo = this.nextUint32();
    return (hi * TWO32 + lo) / 9007199254740992;
  }

  nextBool() {
    return this.nextUint32() >>> 31 === 1;
  }
}

/** 不可复现的随机数（恢复没有种子的旧存档时用），接口与 SeededRandom 相同。 */
export class MathRandom {
  nextInt(max) {
    return Math.floor(Math.random() * max);
  }

  nextDouble() {
    return Math.random();
  }

  nextBool() {
    return Math.random() < 0.5;
  }
}

/** Fisher–Yates 洗牌（与 Dart 版步骤一致）。 */
export function shuffleWith(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = random.nextInt(i + 1);
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
}
