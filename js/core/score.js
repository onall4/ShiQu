// 成绩指标：用时 / 精确用时 / 次数 / 步数 / 得分。

export const ScoreKind = {
  timeMs: 'timeMs',
  preciseTimeMs: 'preciseTimeMs',
  attempts: 'attempts',
  moves: 'moves',
  points: 'points',
};

const LABELS = { timeMs: '用时', preciseTimeMs: '用时', attempts: '次数', moves: '步数', points: '得分' };

export function scoreLabel(kind) {
  return LABELS[kind];
}

export function isBetter(kind, candidate, current) {
  if (current == null) return true;
  return kind === 'points' ? candidate > current : candidate < current;
}

export function formatScore(kind, value) {
  switch (kind) {
    case 'timeMs':
      return formatDuration(value);
    case 'preciseTimeMs':
      return formatPreciseDuration(value);
    case 'attempts':
      return `${value} 次`;
    case 'moves':
      return `${value} 步`;
    default:
      return `${value} 分`;
  }
}

const pad2 = (n) => String(n).padStart(2, '0');

export function formatDuration(ms) {
  const total = Math.floor(ms / 1000);
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

/** 精确到 0.01 秒：一分钟内「12.34 秒」，否则「1:05.20」。 */
export function formatPreciseDuration(ms) {
  const centis = Math.floor(ms / 10);
  const seconds = Math.floor(centis / 100);
  const cc = pad2(centis % 100);
  if (seconds < 60) return `${seconds}.${cc} 秒`;
  return `${Math.floor(seconds / 60)}:${pad2(seconds % 60)}.${cc}`;
}
