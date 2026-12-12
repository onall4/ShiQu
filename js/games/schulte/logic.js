// 舒尔特方格逻辑，移植自 lib/games/schulte/schulte_logic.dart。
import { MathRandom, SeededRandom, shuffleWith } from '../../core/seed.js';

export function configFor(modeId) {
  switch (modeId) {
    case 's3':
      return { size: 3, descending: false, reshuffle: false };
    case 's4':
      return { size: 4, descending: false, reshuffle: false };
    case 's6':
      return { size: 6, descending: false, reshuffle: false };
    case 's7':
      return { size: 7, descending: false, reshuffle: false };
    case 'rev':
      return { size: 5, descending: true, reshuffle: false };
    case 'shuf':
      return { size: 5, descending: false, reshuffle: true };
    default:
      return { size: 5, descending: false, reshuffle: false };
  }
}

/** 点错一次的罚时。 */
export const PENALTY_MS = 1000;

export class SchulteGame {
  constructor(config, random, restored) {
    this.config = config;
    this.count = config.size * config.size;
    if (restored) {
      this._random = restored.random;
      this.cells = restored.cells;
      this._next = restored.next;
      this._mistakes = restored.mistakes;
      return;
    }
    this._random = random || new MathRandom();
    this.cells = [];
    for (let i = 0; i < this.count; i++) this.cells.push(i + 1);
    shuffleWith(this.cells, this._random);
    this._next = config.descending ? this.count : 1;
    this._mistakes = 0;
  }

  static fromJson(config, json) {
    const count = config.size * config.size;
    const cells = json.cells.slice();
    const sorted = cells.slice().sort((a, b) => a - b);
    const valid = cells.length === count && sorted.every((v, i) => v === i + 1);
    if (!valid) throw new Error('舒尔特存档与当前模式不匹配');
    const next = json.next;
    if (next < 0 || next > count + 1) throw new Error('舒尔特存档进度不合法');
    const state = json.rng;
    return new SchulteGame(config, null, {
      cells,
      next,
      mistakes: json.mistakes || 0,
      random: state == null ? new MathRandom() : new SeededRandom(state),
    });
  }

  toJson() {
    const out = { cells: this.cells.slice(), next: this._next, mistakes: this._mistakes };
    if (this._random instanceof SeededRandom) out.rng = this._random.state;
    return out;
  }

  get next() {
    return this._next;
  }
  get mistakes() {
    return this._mistakes;
  }
  get foundCount() {
    return this.config.descending ? this.count - this._next : this._next - 1;
  }
  get completed() {
    return this.foundCount === this.count;
  }

  /** 返回 'correct' | 'wrong' | 'ignored'。 */
  tap(index) {
    if (this.completed) return 'ignored';
    if (this.cells[index] !== this._next) {
      this._mistakes++;
      return 'wrong';
    }
    this._next += this.config.descending ? -1 : 1;
    if (this.config.reshuffle && !this.completed) shuffleWith(this.cells, this._random);
    return 'correct';
  }
}
