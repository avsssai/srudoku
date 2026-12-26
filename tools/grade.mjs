// Solves a puzzle the way a person does, easiest technique first, and reports how it felt:
//   tier    hardest technique: 1 singles, 2 locked candidates and naked pairs,
//           3 hidden pairs and triples, 4 X-wing, XY-wing and swordfish, 5 needs guessing
//   cost    total effort, using the published Sudoku of the Day weights
//   opening squares that fall to singles before anything harder is needed
//   tricks  how many times something harder than a single is needed
//   tight   fewest squares open to a single at once, until the last dozen
import { UNITS, PEERS, bit, candidates, col, popcount, row, singles } from '../public/js/engine.js';

const combos = (list, k, from = 0) => k === 0 ? [[]]
  : list.slice(from).flatMap((x, n) => combos(list, k - 1, from + n + 1).map(rest => [x, ...rest]));

export function grade(start) {
  const grid = start.slice();
  const cands = candidates(grid);
  let tier = 1, cost = 0, placed = 0, opening = -1, tricks = 0, tight = 81;
  const used = new Set();
  let left = grid.filter(d => !d).length;
  const drop = (cells, mask) => {
    let hit = false;
    for (const i of cells) if (cands[i] & mask) { cands[i] &= ~mask; hit = true; }
    return hit;
  };
  const locked = () => {
    for (const unit of UNITS) for (let d = 1; d <= 9; d++) {
      const at = unit.filter(i => cands[i] & bit(d));
      if (at.length < 2 || at.length > 3) continue;
      for (const other of UNITS) if (other !== unit && at.every(i => other.includes(i)))
        if (drop(other.filter(i => !at.includes(i)), bit(d))) return true;
    }
    return false;
  };
  const naked = k => {
    for (const unit of UNITS) {
      const open = unit.filter(i => cands[i] && popcount(cands[i]) <= k);
      for (const set of combos(open, k)) {
        const m = set.reduce((a, i) => a | cands[i], 0);
        if (popcount(m) === k && drop(unit.filter(i => !set.includes(i)), m)) return true;
      }
    }
    return false;
  };
  const hidden = k => {
    for (const unit of UNITS) {
      const open = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => unit.some(i => cands[i] & bit(d)));
      for (const set of combos(open, k)) {
        const m = set.reduce((a, d) => a | bit(d), 0);
        const at = unit.filter(i => cands[i] & m);
        if (at.length === k && drop(at, 511 & ~m)) return true;
      }
    }
    return false;
  };
  const fish = k => {
    for (let d = 1; d <= 9; d++) for (const [base, cross] of [[0, 9], [9, 0]]) {
      const pos = base === 0 ? col : row;
      const lines = [];
      for (let n = 0; n < 9; n++) {
        const at = UNITS[base + n].filter(i => cands[i] & bit(d));
        if (at.length >= 2 && at.length <= k) lines.push(at);
      }
      for (const set of combos(lines, k)) {
        const cells = set.flat(), across = [...new Set(cells.map(pos))];
        if (across.length === k &&
          drop(across.flatMap(p => UNITS[cross + p]).filter(i => !cells.includes(i)), bit(d))) return true;
      }
    }
    return false;
  };
  const xyWing = () => {
    for (let p = 0; p < 81; p++) if (popcount(cands[p]) === 2) {
      const wings = PEERS[p].filter(i => popcount(cands[i]) === 2 && popcount(cands[i] & cands[p]) === 1);
      for (const [a, b] of combos(wings, 2)) {
        const z = cands[a] & cands[b];
        if (popcount(z) !== 1 || z & cands[p] || (cands[a] | cands[b] | cands[p]) !== (z | cands[p])) continue;
        if (drop(PEERS[a].filter(i => i !== b && PEERS[b].includes(i)), z)) return true;
      }
    }
    return false;
  };
  // [tier, first use, later uses, technique]
  const ladder = [
    [2, 350, 200, locked], [2, 750, 500, () => naked(2)],
    [3, 1500, 1200, () => hidden(2)], [3, 2000, 1400, () => naked(3)], [3, 2400, 1600, () => hidden(3)],
    [4, 2800, 1600, () => fish(2)], [4, 4200, 2100, xyWing], [4, 8000, 6000, () => fish(3)],
  ];
  while (left) {
    const ready = singles(grid, cands);
    if (ready.size) {
      if (left > 12) tight = Math.min(tight, ready.size);
      const [i, d] = ready.entries().next().value;
      grid[i] = d; cands[i] = 0;
      for (const j of PEERS[i]) cands[j] &= ~bit(d);
      cost += 100; placed++; left--;
      continue;
    }
    if (opening < 0) opening = placed;
    const move = ladder.find(step => step[3]());
    if (!move) return { tier: 5 };
    tricks++;
    tier = Math.max(tier, move[0]);
    cost += used.has(move) ? move[2] : move[1];
    used.add(move);
  }
  return { tier, cost, opening: opening < 0 ? placed : opening, tricks, tight };
}
