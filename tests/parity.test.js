// 对照测试：同一种子下，JS 版生成的开局必须与 Flutter 版完全一致。
// 数据由 tests/gen_parity_fixture.dart 在 Flutter 项目里运行生成。
import { readFileSync } from 'node:fs';
import { GameSeed, SeededRandom } from '../js/core/seed.js';
import { CircuitPuzzle } from '../js/games/circuit/logic.js';
import { CodeBreakerGame, configFor as cbConfig } from '../js/games/codebreaker/logic.js';
import { MemoryGame } from '../js/games/memory/logic.js';
import { SchulteGame, configFor as schConfig } from '../js/games/schulte/logic.js';
import { OneStrokePuzzle, configFor as osConfig } from '../js/games/onestroke/logic.js';
import { generatePuzzles, bestSolution, solutions, levelFor } from '../js/games/twentyfour/logic.js';
import { QueensPuzzle } from '../js/games/queens/logic.js';
import { ShikakuPuzzle, configFor as skConfig } from '../js/games/shikaku/logic.js';
import { LightsOutGame, configFor as loConfig } from '../js/games/lightsout/logic.js';

const fx = JSON.parse(readFileSync(new URL('./parity-fixture.json', import.meta.url)));
const seeds = [0, 1, 777, 12345678, 987654321];
const rnd = (mode, v) => SeededRandom.forGame(new GameSeed(1, v), mode);

let pass = 0;
let fail = 0;
function check(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    pass++;
  } else {
    fail++;
    console.log(`✗ ${name}\n  期望 ${e.slice(0, 300)}\n  实际 ${a.slice(0, 300)}`);
  }
}
function each(game, fn) {
  for (const [mode, list] of Object.entries(fx[game])) {
    seeds.forEach((v, k) => {
      const t0 = Date.now();
      fn(mode, v, list[k], `${game}/${mode}/${v}`);
      const dt = Date.now() - t0;
      if (dt > 500) console.log(`  慢：${game}/${mode}/${v} ${dt}ms`);
    });
  }
}

check('seedCodes', seeds.map((v) => new GameSeed(1, v).code), fx.seedCodes);
check('seed parse', seeds.map((v) => GameSeed.tryParse('#' + new GameSeed(1, v).code.toLowerCase()).value), seeds);
const r = SeededRandom.fromString('hello');
check('rng', [r.nextUint32(), r.nextUint32(), r.nextUint32(), r.nextUint32(), r.nextUint32(), r.nextInt(7), r.nextDouble()], fx.rng);

const circuitSizes = { size4: 4, easy: 5, normal: 6, hard: 7, size8: 8, size9: 9, size10: 10 };
each('circuit', (m, v, exp, name) => check(name, CircuitPuzzle.generate(circuitSizes[m], rnd(m, v)).toJson(), exp));
each('codebreaker', (m, v, exp, name) => check(name, new CodeBreakerGame(cbConfig(m), rnd(m, v)).secret, exp));
const mem = { easy: 6, normal: 8, m20: 10, m24: 12, hard: 15, m36: 18 };
each('memory', (m, v, exp, name) => check(name, new MemoryGame(mem[m], rnd(m, v)).toJson().symbols, exp));
each('schulte', (m, v, exp, name) => {
  const g = new SchulteGame(schConfig(m), rnd(m, v));
  const start = g.cells.slice();
  for (let k = 0; k < 3; k++) g.tap(g.cells.indexOf(g.next));
  check(name, { start, after: g.toJson() }, exp);
});
each('onestroke', (m, v, exp, name) => {
  const p = OneStrokePuzzle.generate(osConfig(m), rnd(m, v));
  check(name, { puzzle: p.toJson(), solve: p.solve() }, exp);
});
each('twentyfour', (m, v, exp, name) => {
  const ps = generatePuzzles(levelFor(m), rnd(m, v));
  check(name, {
    puzzles: ps,
    best: ps.map((p) => bestSolution(p).expression),
    count: ps.map((p) => solutions(p).length),
  }, exp);
});
const qs = { q5: 5, q6: 6, q7: 7, q8: 8, q9: 9 };
each('queens', (m, v, exp, name) => check(name, QueensPuzzle.generate(qs[m], rnd(m, v)).toJson(), exp));
each('shikaku', (m, v, exp, name) => {
  const c = skConfig(m);
  check(name, ShikakuPuzzle.generate(c.size, c.maxArea, rnd(m, v)).toJson(), exp);
});
each('lightsout', (m, v, exp, name) => {
  const g = LightsOutGame.generate(loConfig(m), rnd(m, v));
  check(name, { game: g.toJson(), solve: g.solveCurrent() }, exp);
});

console.log(`\n对照通过 ${pass}，失败 ${fail}`);
process.exit(fail ? 1 : 0);
