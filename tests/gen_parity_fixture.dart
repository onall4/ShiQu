import 'dart:convert';
import 'dart:io';
import 'package:game/games/seed.dart';
import 'package:game/games/circuit/circuit_logic.dart';
import 'package:game/games/codebreaker/codebreaker_logic.dart';
import 'package:game/games/memory/memory_logic.dart';
import 'package:game/games/schulte/schulte_logic.dart';
import 'package:game/games/onestroke/onestroke_logic.dart';
import 'package:game/games/twentyfour/twentyfour_logic.dart';
import 'package:game/games/queens/queens_logic.dart';
import 'package:game/games/shikaku/shikaku_logic.dart';
import 'package:game/games/lightsout/lightsout_logic.dart';

const seeds = [0, 1, 777, 12345678, 987654321];

SeededRandom rnd(String mode, int v) => SeededRandom.forGame(GameSeed(1, v), mode);

void main() {
  final out = <String, dynamic>{};
  // seed basics
  out['seedCodes'] = [for (final v in seeds) GameSeed(1, v).code];
  final r = SeededRandom.fromString('hello');
  out['rng'] = [for (var i = 0; i < 5; i++) r.nextUint32(), r.nextInt(7), r.nextDouble()];

  final circuitSizes = {'size4': 4, 'easy': 5, 'normal': 6, 'hard': 7, 'size8': 8, 'size9': 9, 'size10': 10};
  out['circuit'] = {
    for (final e in circuitSizes.entries)
      e.key: [for (final v in seeds) CircuitPuzzle.generate(e.value, random: rnd(e.key, v)).toJson()],
  };

  final cb = <String, CodeConfig>{
    'easy': const CodeConfig(length: 3, symbols: 6, firstSymbol: 1, allowRepeat: false),
    'lv2': const CodeConfig(length: 4, symbols: 6, firstSymbol: 1, allowRepeat: false),
    'lv3': const CodeConfig(length: 4, symbols: 8, firstSymbol: 1, allowRepeat: false),
    'normal': const CodeConfig(length: 4, symbols: 10, allowRepeat: false),
    'lv5': const CodeConfig(length: 5, symbols: 10, allowRepeat: false),
    'lv6': const CodeConfig(length: 6, symbols: 10, allowRepeat: false),
    'hard6': const CodeConfig(length: 6, symbols: 10, allowRepeat: true),
  };
  out['codebreaker'] = {
    for (final e in cb.entries)
      e.key: [for (final v in seeds) CodeBreakerGame(e.value, random: rnd(e.key, v)).secret],
  };

  final mem = {'easy': 6, 'normal': 8, 'm20': 10, 'm24': 12, 'hard': 15, 'm36': 18};
  out['memory'] = {
    for (final e in mem.entries)
      e.key: [for (final v in seeds) MemoryGame(pairs: e.value, random: rnd(e.key, v)).toJson()['symbols']],
  };

  final sch = <String, SchulteConfig>{
    's3': const SchulteConfig(size: 3), 's4': const SchulteConfig(size: 4), 's5': const SchulteConfig(size: 5),
    's6': const SchulteConfig(size: 6), 's7': const SchulteConfig(size: 7),
    'rev': const SchulteConfig(size: 5, descending: true), 'shuf': const SchulteConfig(size: 5, reshuffle: true),
  };
  out['schulte'] = {
    for (final e in sch.entries)
      e.key: [
        for (final v in seeds)
          () {
            final g = SchulteGame(e.value, random: rnd(e.key, v));
            final start = List.of(g.cells);
            for (var k = 0; k < 3; k++) {
              g.tap(g.cells.indexOf(g.next));
            }
            return {'start': start, 'after': g.toJson()};
          }(),
      ],
  };

  final os = {
    'o4': (4, 4, 1, 2), 'o5': (5, 5, 2, 3), 'o6': (6, 6, 3, 5), 'o7': (7, 7, 4, 6), 'o8': (8, 8, 5, 8), 'o9': (9, 9, 7, 10),
  };
  out['onestroke'] = {
    for (final e in os.entries)
      e.key: [
        for (final v in seeds)
          () {
            final p = OneStrokePuzzle.generate(
                cols: e.value.$1, rows: e.value.$2, minWalls: e.value.$3, maxWalls: e.value.$4, random: rnd(e.key, v));
            return {'puzzle': p.toJson(), 'solve': p.solve()};
          }(),
      ],
  };

  final tf = {'t1': TwentyFourLevel.beginner, 't2': TwentyFourLevel.easy, 't3': TwentyFourLevel.medium, 't4': TwentyFourLevel.hard, 't5': TwentyFourLevel.master};
  out['twentyfour'] = {
    for (final e in tf.entries)
      e.key: [
        for (final v in seeds)
          () {
            final ps = generatePuzzles(e.value, rnd(e.key, v));
            return {
              'puzzles': ps,
              'best': [for (final p in ps) bestSolution(p)!.expression],
              'count': [for (final p in ps) solutions(p).length],
            };
          }(),
      ],
  };

  final qs = {'q5': 5, 'q6': 6, 'q7': 7, 'q8': 8, 'q9': 9};
  out['queens'] = {
    for (final e in qs.entries)
      e.key: [for (final v in seeds) QueensPuzzle.generate(e.value, random: rnd(e.key, v)).toJson()],
  };

  final sk = {'sk5': (5, 6), 'sk6': (6, 8), 'sk7': (7, 9), 'sk8': (8, 12), 'sk9': (9, 12), 'sk10': (10, 15)};
  out['shikaku'] = {
    for (final e in sk.entries)
      e.key: [for (final v in seeds) ShikakuPuzzle.generate(e.value.$1, maxArea: e.value.$2, random: rnd(e.key, v)).toJson()],
  };

  final lo = {
    'lo3': const LightsOutConfig(size: 3, minSteps: 2, maxSteps: 3),
    'lo4e': const LightsOutConfig(size: 4, minSteps: 3, maxSteps: 4),
    'lo4': const LightsOutConfig(size: 4, minSteps: 5, maxSteps: 7),
    'lo5e': const LightsOutConfig(size: 5, minSteps: 5, maxSteps: 7),
    'lo5': const LightsOutConfig(size: 5, minSteps: 8, maxSteps: 12),
    'lo6': const LightsOutConfig(size: 6, minSteps: 10, maxSteps: 16),
  };
  out['lightsout'] = {
    for (final e in lo.entries)
      e.key: [
        for (final v in seeds)
          () {
            final g = LightsOutGame.generate(e.value, random: rnd(e.key, v));
            return {'game': g.toJson(), 'solve': g.solveCurrent()};
          }(),
      ],
  };

  File(Platform.environment['OUT']!).writeAsStringSync(jsonEncode(out));
  print('ok');
}
