// Makes public/js/bank.js: graded puzzles per level, and 104 weeks of daily challenges
// whose par is the proven least number of moves. Run with `npm run bank`.
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { UNITS, shuffle, singles, solutions } from '../public/js/engine.js';
import { grade } from './grade.mjs';

// Every job has its own seed, so the bank comes out the same on any machine.
let seed = 20261226 + (isMainThread ? 0 : workerData.seed * 7919);
const random = () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Three corner-to-corner boxes never clash, so any filling of them can be completed.
function solved() {
  const grid = new Array(81).fill(0);
  for (const corner of [0, 30, 60])
    shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random).forEach((d, n) => { grid[corner + ((n / 3) | 0) * 9 + n % 3] = d; });
  return solutions(grid, 1)[0];
}

// What makes a puzzle worth serving, from how good published ones are made:
// mirrored clues, nothing that needs guessing, no bare regions, an easy run to start with,
// a few hard moments and not a slog of them, and on the gentle levels always several
// places to look (`tight`).
const LEVELS = {
  easy:   { clues: [38, 42], tier: 1, tight: 5 },
  medium: { clues: [30, 34], tier: 1, tight: 3 },
  hard:   { clues: [27, 31], tier: 2, tight: 1, opening: 12, tricks: [1, 4] },
  expert: { clues: [25, 30], tier: 3, tight: 1, opening: 8, tricks: [2, 6] },
  master: { clues: [24, 30], tier: 4, tight: 1, opening: 6, tricks: [2, 9] },
};
const evenlySpread = grid => UNITS.every((unit, n) => {
  const clues = unit.filter(i => grid[i]).length;
  return clues >= (n < 18 ? 1 : 2) && clues <= 7;
});

// Take squares away in mirrored pairs, putting a pair back whenever the puzzle stops
// being solvable by the logic this level allows.
function carve(full, { clues: [least], tier }) {
  const grid = full.slice();
  let clues = 81;
  for (const i of shuffle([...Array(41).keys()], random)) {
    const pair = i === 40 ? [40] : [i, 80 - i];
    if (clues - pair.length < least) continue;
    const kept = pair.map(p => grid[p]);
    pair.forEach(p => { grid[p] = 0; });
    if (clues < 60 && grade(grid).tier > tier) pair.forEach((p, n) => { grid[p] = kept[n]; });
    else clues -= pair.length;
  }
  return { grid, clues };
}

const PER_LEVEL = 120, PARTS = 12;
const text = grid => grid.join('').replaceAll('0', '.');
function makeLevel(rule) {
  const good = [];
  while (good.length < (PER_LEVEL * 2) / PARTS) {
    const { grid, clues } = carve(solved(), rule);
    if (clues > rule.clues[1] || !evenlySpread(grid)) continue;
    const g = grade(grid);
    if (g.tier !== rule.tier || g.tight < rule.tight || g.opening < (rule.opening ?? 0)) continue;
    if (rule.tricks && (g.tricks < rule.tricks[0] || g.tricks > rule.tricks[1])) continue;
    good.push({ grid, cost: g.cost });
  }
  return good;
}

// Keep the middle half by effort, so a level feels the same every time.
function middle(good) {
  good.sort((a, b) => a.cost - b.cost);
  return good.slice(PER_LEVEL / 2, PER_LEVEL * 1.5).map(p => text(p.grid));
}

// Breadth-first over sets of filled squares. The first depth at which a square can be
// filled by plain logic is, by construction, the least number of moves that opens it.
function depths(puzzle, deepest, cap) {
  const first = new Map(); // cell -> { par, path }
  let layer = [{ path: [], grid: puzzle }], seen = 0;
  for (let depth = 0; depth < deepest; depth++) {
    const next = new Map();
    for (const { path, grid } of layer) {
      for (const [i, d] of singles(grid)) {
        if (!first.has(i)) first.set(i, { par: depth + 1, path: [...path, i] });
        if (depth + 1 === deepest) continue;
        const key = [...path, i].sort((a, b) => a - b).join();
        if (next.has(key)) continue;
        const g = grid.slice(); g[i] = d;
        next.set(key, { path: [...path, i], grid: g });
        if (++seen > cap) return null;
      }
    }
    layer = [...next.values()];
  }
  return first;
}

const PARS = [4, 4, 5, 5, 6, 7, 8]; // Monday to Sunday
const WEEKS = 104, SHARE = 13;

function makeDailies(par) {
  const out = [];
  while (out.length < SHARE) {
    const { grid } = carve(solved(), { clues: [26], tier: 1 });
    const open = singles(grid).size;
    if (!evenlySpread(grid) || open < 2 || open > 8) continue;
    const paths = [...(depths(grid, par, 25000)?.values() ?? [])].filter(v => v.par === par);
    if (!paths.length) continue;
    const { path } = paths[(random() * paths.length) | 0];
    out.push(text(grid) + path.map(i => String(i).padStart(2, '0')).join(''));
  }
  return out;
}

if (!isMainThread) {
  const { level, par } = workerData;
  parentPort.postMessage(level ? makeLevel(LEVELS[level]) : makeDailies(par));
} else {
  const jobs = [
    ...Object.keys(LEVELS).reverse().flatMap(level => Array.from({ length: PARTS }, () => ({ level }))),
    ...PARS.flatMap((par, day) => Array.from({ length: WEEKS / SHARE }, () => ({ par, day }))).reverse(),
  ].map((job, n) => ({ ...job, seed: n + 1 }));
  const results = new Array(jobs.length);
  let next = 0;
  const lane = async () => {
    while (next < jobs.length) {
      const n = next++, began = Date.now();
      results[n] = await new Promise((done, fail) =>
        new Worker(new URL(import.meta.url), { workerData: jobs[n] }).once('message', done).once('error', fail));
      console.log(jobs[n].level ?? `daily par ${jobs[n].par}`, results[n].length, `${((Date.now() - began) / 1000).toFixed(1)}s`);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, lane));

  const bank = Object.fromEntries(Object.keys(LEVELS).map(l => [l, middle(results.filter((_, n) => jobs[n].level === l).flat())]));
  const days = PARS.map((_, day) => results.filter((_, n) => jobs[n].day === day).flat());
  const daily = Array.from({ length: WEEKS * 7 }, (_, n) => days[n % 7][(n / 7) | 0]);
  writeFileSync(new URL('../public/js/bank.js', import.meta.url),
    `// Made by tools/make-bank.mjs. Do not edit by hand.
export const PUZZLES = ${JSON.stringify(bank)};
// 81 squares, then the shortest path as two-digit cell numbers. The last one is the target.
export const DAILY = ${JSON.stringify(daily)};
`);
}
