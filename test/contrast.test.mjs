import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
const lum = hex => {
  const h = hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex;
  const [r, g, b] = [1, 3, 5].map(n => parseInt(h.slice(n, n + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const PAIRS = [['ink', 'chip'], ['on', 'accent'], ['given', 'cell'], ['entry', 'cell'], ['given', 'peer'], ['entry', 'peer'], ['given', 'same'], ['sel-ink', 'sel'], ['bad', 'bad-bg']];

test('every theme keeps its text readable', () => {
  const low = [], blocks = [...css.matchAll(/^\[data-theme=(\w+)\] \{([^}]*)\}/gm)];
  assert.equal(blocks.length, 6);
  for (const [, name, body] of blocks) {
    const v = Object.fromEntries([...body.matchAll(/--([\w-]+): (#[0-9a-f]+);/g)].map(m => [m[1], m[2]]));
    for (const [a, b] of PAIRS) if (ratio(v[a], v[b]) < 4.5) low.push(`${name} ${a} on ${b} ${ratio(v[a], v[b]).toFixed(2)}`);
  }
  assert.deepEqual(low, []);
});
