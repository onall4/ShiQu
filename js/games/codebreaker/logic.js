// 密码锁逻辑，移植自 lib/games/codebreaker/codebreaker_logic.dart。
import { MathRandom, shuffleWith } from '../../core/seed.js';

export function configFor(modeId) {
  switch (modeId) {
    case 'easy':
      return { length: 3, symbols: 6, firstSymbol: 1, allowRepeat: false };
    case 'lv2':
      return { length: 4, symbols: 6, firstSymbol: 1, allowRepeat: false };
    case 'lv3':
      return { length: 4, symbols: 8, firstSymbol: 1, allowRepeat: false };
    case 'lv5':
      return { length: 5, symbols: 10, firstSymbol: 0, allowRepeat: false };
    case 'lv6':
      return { length: 6, symbols: 10, firstSymbol: 0, allowRepeat: false };
    case 'hard6':
      return { length: 6, symbols: 10, firstSymbol: 0, allowRepeat: true };
    default:
      return { length: 4, symbols: 10, firstSymbol: 0, allowRepeat: false };
  }
}

export function alphabetOf(config) {
  const list = [];
  for (let i = 0; i < config.symbols; i++) list.push(config.firstSymbol + i);
  return list;
}

/** 一次猜测的反馈 {exact, partial}，正确处理重复数字。 */
export function evaluate(secret, guess) {
  let exact = 0;
  const sc = new Map();
  const gc = new Map();
  for (let i = 0; i < secret.length; i++) {
    if (secret[i] === guess[i]) {
      exact++;
    } else {
      sc.set(secret[i], (sc.get(secret[i]) || 0) + 1);
      gc.set(guess[i], (gc.get(guess[i]) || 0) + 1);
    }
  }
  let partial = 0;
  gc.forEach((count, digit) => {
    partial += Math.min(count, sc.get(digit) || 0);
  });
  return { exact, partial };
}

export class CodeBreakerGame {
  constructor(config, random, secret) {
    this.config = config;
    this.secret = secret || generate(config, random || new MathRandom());
    this._history = [];
  }

  static fromJson(config, json) {
    const secret = json.secret.slice();
    const alphabet = new Set(alphabetOf(config));
    if (secret.length !== config.length || !secret.every((d) => alphabet.has(d))) {
      throw new Error('密码锁存档与当前模式不匹配');
    }
    const game = new CodeBreakerGame(config, null, secret);
    for (const guess of json.history) game.submit(guess.slice());
    return game;
  }

  toJson() {
    return { secret: this.secret.slice(), history: this._history.map((r) => r.digits.slice()) };
  }

  get history() {
    return this._history;
  }
  get attemptsUsed() {
    return this._history.length;
  }
  get won() {
    const last = this._history[this._history.length - 1];
    return !!last && last.feedback.exact === this.config.length;
  }

  /** 返回 null 表示合法，否则为 'incomplete' / 'repeated'。 */
  validate(guess) {
    if (guess.length !== this.config.length || guess.some((d) => d == null)) return 'incomplete';
    if (!this.config.allowRepeat && new Set(guess).size !== guess.length) return 'repeated';
    return null;
  }

  submit(guess) {
    if (this.won) throw new Error('游戏已结束');
    const err = this.validate(guess);
    if (err) throw new Error(err);
    const row = { digits: guess.slice(), feedback: evaluate(this.secret, guess) };
    this._history.push(row);
    return row;
  }
}

function generate(config, rng) {
  const alphabet = alphabetOf(config);
  if (config.allowRepeat) {
    const out = [];
    for (let i = 0; i < config.length; i++) out.push(alphabet[rng.nextInt(alphabet.length)]);
    return out;
  }
  const pool = alphabet.slice();
  shuffleWith(pool, rng);
  return pool.slice(0, config.length);
}
