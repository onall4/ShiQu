// 本地数据：设置、玩家档案、游戏纪录、对局存档。
import { storage } from './platform.js';
import { isBetter } from './score.js';

const KEYS = {
  player: 'player_profile',
  records: 'game_records',
  settings: 'settings',
  lastMode: (id) => `last_mode.${id}`,
  progressPrefix: 'progress.',
  progress: (g, m) => `progress.${g}.${m}`,
};

/** 存档里由游戏外壳写入的键。 */
export const RESULT_KEY = '_result';
export const SEED_KEY = '_seed';
export const CUSTOM_SEED_KEY = '_customSeed';

export class Settings {
  constructor() {
    const json = storage.get(KEYS.settings) || {};
    this.haptics = json.haptics !== false;
    this.sound = json.sound !== false;
  }

  setHaptics(v) {
    this.haptics = v;
    this._save();
  }

  setSound(v) {
    this.sound = v;
    this._save();
  }

  lastMode(gameId) {
    return storage.get(KEYS.lastMode(gameId));
  }

  setLastMode(gameId, modeId) {
    storage.set(KEYS.lastMode(gameId), modeId);
  }

  _save() {
    storage.set(KEYS.settings, { haptics: this.haptics, sound: this.sound });
  }
}

export class Player {
  constructor() {
    const json = storage.get(KEYS.player);
    if (json && typeof json.playerId === 'string') {
      this.profile = json;
      if (!this.profile.nickname) this.profile.nickname = '玩家';
      return;
    }
    let id = '';
    for (let i = 0; i < 16; i++) {
      id += Math.floor(Math.random() * 256)
        .toString(16)
        .padStart(2, '0');
    }
    this.profile = {
      playerId: id,
      nickname: `玩家${id.slice(0, 4).toUpperCase()}`,
      createdAt: new Date().toISOString(),
    };
    storage.set(KEYS.player, this.profile);
  }

  rename(nickname) {
    this.profile = { ...this.profile, nickname };
    storage.set(KEYS.player, this.profile);
  }
}

/** 各游戏、各难度的累计统计：{ [gameId]: { gameId, scoreKind, modes: { [modeId]: {plays, best, totalDurationMs} }, ... } } */
export class Records {
  constructor() {
    const json = storage.get(KEYS.records) || {};
    this._records = {};
    for (const k of Object.keys(json)) {
      const r = json[k];
      if (r && typeof r === 'object' && r.modes) this._records[k] = r;
    }
  }

  recordOf(gameId, scoreKind) {
    return this._records[gameId] || { gameId, scoreKind, modes: {} };
  }

  all() {
    return Object.values(this._records);
  }

  static plays(record) {
    return Object.values(record.modes).reduce((s, m) => s + (m.plays || 0), 0);
  }

  static totalDurationMs(record) {
    return Object.values(record.modes).reduce((s, m) => s + (m.totalDurationMs || 0), 0);
  }

  static mode(record, modeId) {
    return record.modes[modeId] || { plays: 0, totalDurationMs: 0 };
  }

  /** 记一局成绩，返回 { record, isNewBest, previousBest }。 */
  recordResult({ gameId, modeId, score, scoreKind, durationMs, assisted }) {
    const before = this.recordOf(gameId, scoreKind);
    const stats = Records.mode(before, modeId);
    const previousBest = stats.best == null ? null : stats.best;
    const better = !assisted && isBetter(scoreKind, score, previousBest);
    const nextStats = {
      plays: (stats.plays || 0) + 1,
      totalDurationMs: (stats.totalDurationMs || 0) + durationMs,
    };
    const best = better ? score : previousBest;
    if (best != null) nextStats.best = best;
    const now = new Date().toISOString();
    const after = {
      gameId,
      scoreKind,
      modes: { ...before.modes, [modeId]: nextStats },
      lastPlayedAt: now,
      updatedAt: now,
      dirty: true,
    };
    this._records[gameId] = after;
    storage.set(KEYS.records, this._records);
    return { record: after, isNewBest: better, previousBest };
  }

  clear() {
    this._records = {};
    storage.remove(KEYS.records);
  }
}

/** 对局存档：每个游戏的每个难度各一份。读写走内存缓存，延迟落盘。 */
export class Progress {
  constructor() {
    this._cache = new Map();
    this._pending = new Map();
    this._timer = null;
  }

  load(gameId, modeId) {
    const key = KEYS.progress(gameId, modeId);
    if (!this._cache.has(key)) this._cache.set(key, storage.get(key));
    return this._cache.get(key);
  }

  has(gameId, modeId) {
    return this.load(gameId, modeId) != null;
  }

  hasUnfinished(gameId, modeId) {
    const s = this.load(gameId, modeId);
    return s != null && s[RESULT_KEY] == null;
  }

  save(gameId, modeId, state) {
    const key = KEYS.progress(gameId, modeId);
    this._cache.set(key, state);
    this._pending.set(key, state);
    if (!this._timer) this._timer = setTimeout(() => this.flush(), 300);
  }

  clear(gameId, modeId) {
    const key = KEYS.progress(gameId, modeId);
    this._cache.set(key, null);
    this._pending.delete(key);
    storage.remove(key);
  }

  clearAll() {
    this._pending.clear();
    this._cache.clear();
    for (const k of storage.keys()) if (k.startsWith(KEYS.progressPrefix)) storage.remove(k);
  }

  flush() {
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    for (const [k, v] of this._pending) storage.set(k, v);
    this._pending.clear();
  }
}
