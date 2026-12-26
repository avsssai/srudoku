// Pure Sudoku logic. No DOM, so the browser, the tests and the puzzle maker share it.
// A grid is an array of 81 numbers, 0 for empty. Digit sets are bitmasks: digit d is bit d-1.

export const ALL = 511;
export const row = i => (i / 9) | 0;
export const col = i => i % 9;
export const box = i => ((i / 27) | 0) * 3 + (((i % 9) / 3) | 0);
export const bit = d => 1 << (d - 1);
export const digitOf = mask => 32 - Math.clz32(mask);
export const popcount = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };

const range = n => Array.from({ length: n }, (_, i) => i);
const CELLS = range(81);
export const UNITS = [
  ...range(9).map(n => CELLS.filter(i => row(i) === n)),
  ...range(9).map(n => CELLS.filter(i => col(i) === n)),
  ...range(9).map(n => CELLS.filter(i => box(i) === n)),
];
export const PEERS = CELLS.map(i =>
  CELLS.filter(j => j !== i && (row(j) === row(i) || col(j) === col(i) || box(j) === box(i))));

export const parse = s => Array.from(s, c => (c >= '1' && c <= '9' ? +c : 0));

export function candidates(grid) {
  const r = new Array(9).fill(0), c = new Array(9).fill(0), b = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) if (grid[i]) {
    const m = bit(grid[i]);
    r[row(i)] |= m; c[col(i)] |= m; b[box(i)] |= m;
  }
  return CELLS.map(i => (grid[i] ? 0 : ALL & ~(r[row(i)] | c[col(i)] | b[box(i)])));
}

/** Up to `limit` solutions, fewest-options-first backtracking. */
export function solutions(start, limit = 2) {
  const grid = start.slice(), found = [];
  const r = new Array(9).fill(0), c = new Array(9).fill(0), b = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) if (grid[i]) {
    const m = bit(grid[i]);
    if ((r[row(i)] | c[col(i)] | b[box(i)]) & m) return found;
    r[row(i)] |= m; c[col(i)] |= m; b[box(i)] |= m;
  }
  (function step() {
    let best = -1, options = 0, least = 10;
    for (let i = 0; i < 81; i++) if (!grid[i]) {
      const m = ALL & ~(r[row(i)] | c[col(i)] | b[box(i)]), n = popcount(m);
      if (n < least) { best = i; options = m; least = n; if (n < 2) break; }
    }
    if (best < 0) { found.push(grid.slice()); return; }
    for (let m = options; m && found.length < limit; m &= m - 1) {
      const low = m & -m;
      grid[best] = digitOf(low);
      r[row(best)] |= low; c[col(best)] |= low; b[box(best)] |= low;
      step();
      grid[best] = 0;
      r[row(best)] &= ~low; c[col(best)] &= ~low; b[box(best)] &= ~low;
    }
  })();
  return found;
}

export const solve = grid => solutions(grid, 1)[0] ?? null;

/** Every square that can be filled right now by plain logic: Map of cell -> digit. */
export function singles(grid, cands = candidates(grid)) {
  const out = new Map();
  for (let i = 0; i < 81; i++) {
    const m = cands[i];
    if (m && !(m & (m - 1))) out.set(i, digitOf(m));
  }
  for (const unit of UNITS) {
    let once = 0, more = 0;
    for (const i of unit) { more |= once & cands[i]; once |= cands[i]; }
    for (let m = once & ~more; m; m &= m - 1) {
      const low = m & -m;
      for (const i of unit) if (cands[i] & low) { out.set(i, digitOf(low)); break; }
    }
  }
  return out;
}

/** Turn a puzzle into one of its many equivalent twins. Difficulty and mirrored clues are kept. */
export function disguise(grid, random = Math.random) {
  const digits = [0, ...shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random)];
  const lines = () => {
    const top = shuffle([0, 1, 2], random);
    const outer = random() < 0.5 ? top : top.map(n => n + 6);
    const mid = random() < 0.5 ? [3, 4, 5] : [5, 4, 3];
    return [...outer, ...mid, ...outer.map(n => 8 - n).reverse()];
  };
  const rows = lines(), cols = lines(), flip = random() < 0.5;
  return CELLS.map(i => {
    const r = rows[row(i)], c = cols[col(i)];
    return digits[grid[flip ? c * 9 + r : r * 9 + c]];
  });
}

export function shuffle(list, random = Math.random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = (random() * (i + 1)) | 0;
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
