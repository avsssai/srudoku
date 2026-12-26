import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, disguise, parse, singles, solutions } from '../public/js/engine.js';
import { DAILY, PUZZLES } from '../public/js/bank.js';
import { grade } from '../tools/grade.mjs';

const TIER = { easy: 1, medium: 1, hard: 2, expert: 3, master: 4 };
const mirrored = g => g.every((d, i) => !d === !g[80 - i]);

test('every level puzzle has one answer, mirrored clues and the logic its level promises', () => {
  for (const [level, list] of Object.entries(PUZZLES)) {
    assert.equal(new Set(list).size, list.length);
    for (const p of list) {
      const g = parse(p);
      assert.equal(solutions(g).length, 1);
      assert.ok(mirrored(g));
      assert.equal(grade(g).tier, TIER[level]);
    }
  }
});

test('levels get harder in order', () => {
  const mean = l => PUZZLES[l].reduce((a, p) => a + grade(parse(p)).cost, 0) / PUZZLES[l].length;
  const costs = Object.keys(TIER).map(mean);
  assert.deepEqual(costs, costs.slice().sort((a, b) => a - b));
});

test('a disguised puzzle is still fair, mirrored and equally hard', () => {
  for (let n = 0; n < 200; n++) {
    const g = disguise(parse(PUZZLES.expert[n % PUZZLES.expert.length]));
    const found = solutions(g);
    assert.equal(found.length, 1);
    assert.ok(UNITS.every(u => new Set(u.map(i => found[0][i])).size === 9));
    assert.ok(mirrored(g));
    assert.equal(grade(g).tier, 3);
  }
});

test('every daily path works, and its target opens only at the very end', () => {
  const PARS = [4, 4, 5, 5, 6, 7, 8];
  assert.equal(DAILY.length % 7, 0);
  DAILY.forEach((s, n) => {
    const g = parse(s.slice(0, 81));
    const [answer, ...others] = solutions(g);
    assert.equal(others.length, 0);
    const path = s.slice(81).match(/../g).map(Number);
    assert.equal(path.length, PARS[n % 7]);
    const target = path.at(-1);
    for (const i of path) {
      const ready = singles(g);
      assert.equal(ready.get(i), answer[i]);
      assert.equal(ready.has(target), i === target);
      g[i] = answer[i];
    }
  });
});
