// 翻翻乐逻辑，移植自 lib/games/memory/memory_logic.dart。
import { MathRandom, shuffleWith } from '../../core/seed.js';

/** 可用图案数量，需与界面中的图案表保持一致。 */
export const SYMBOL_POOL = 18;

export function gridFor(modeId) {
  switch (modeId) {
    case 'easy':
      return [3, 4];
    case 'm20':
      return [4, 5];
    case 'm24':
      return [4, 6];
    case 'hard':
      return [5, 6];
    case 'm36':
      return [6, 6];
    default:
      return [4, 4];
  }
}

export class MemoryGame {
  constructor(pairs, random, cards) {
    this.pairs = pairs;
    this.cards = cards || deal(pairs, random || new MathRandom());
    this._moves = 0;
    this._combo = 0;
    this._bestCombo = 0;
    this._first = null;
    this._pending = null;
  }

  static fromJson(json) {
    const pairs = json.pairs;
    const symbols = json.symbols;
    if (symbols.length !== pairs * 2) throw new Error('翻翻乐存档牌数不匹配');
    const g = new MemoryGame(pairs, null, symbols.map((s) => card(s)));
    for (const i of json.matched) {
      g.cards[i].matched = true;
      g.cards[i].faceUp = true;
    }
    const first = json.first;
    if (first != null && !g.cards[first].matched) {
      g.cards[first].faceUp = true;
      g._first = first;
    }
    g._moves = json.moves || 0;
    g._combo = json.combo || 0;
    g._bestCombo = json.bestCombo || 0;
    return g;
  }

  toJson() {
    const matched = [];
    this.cards.forEach((c, i) => {
      if (c.matched) matched.push(i);
    });
    return {
      pairs: this.pairs,
      symbols: this.cards.map((c) => c.symbol),
      matched,
      first: this.waiting ? null : this._first,
      moves: this._moves,
      combo: this._combo,
      bestCombo: this._bestCombo,
    };
  }

  get moves() {
    return this._moves;
  }
  get combo() {
    return this._combo;
  }
  get bestCombo() {
    return this._bestCombo;
  }
  get matchedPairs() {
    return Math.floor(this.cards.filter((c) => c.matched).length / 2);
  }
  get completed() {
    return this.matchedPairs === this.pairs;
  }
  get waiting() {
    return this._pending != null;
  }

  /** 返回 'ignored' | 'first' | 'match' | 'mismatch'。 */
  flip(index) {
    const c = this.cards[index];
    if (this.waiting || c.faceUp || c.matched) return 'ignored';
    c.faceUp = true;
    const first = this._first;
    if (first == null) {
      this._first = index;
      return 'first';
    }
    this._first = null;
    this._moves++;
    const other = this.cards[first];
    if (other.symbol === c.symbol) {
      other.matched = c.matched = true;
      this._combo++;
      this._bestCombo = Math.max(this._bestCombo, this._combo);
      return 'match';
    }
    this._combo = 0;
    this._pending = [first, index];
    return 'mismatch';
  }

  hideMismatch() {
    const p = this._pending;
    if (!p) return;
    this.cards[p[0]].faceUp = false;
    this.cards[p[1]].faceUp = false;
    this._pending = null;
  }

  get pendingPair() {
    return this._pending;
  }

  get stars() {
    if (this._moves <= Math.ceil(this.pairs * 1.6)) return 3;
    if (this._moves <= this.pairs * 2.4) return 2;
    return 1;
  }
}

function card(symbol) {
  return { symbol, faceUp: false, matched: false };
}

function deal(pairs, rng) {
  const pool = [];
  for (let i = 0; i < SYMBOL_POOL; i++) pool.push(i);
  shuffleWith(pool, rng);
  const chosen = pool.slice(0, pairs);
  const deck = [];
  for (const s of chosen) deck.push(card(s), card(s));
  shuffleWith(deck, rng);
  return deck;
}
