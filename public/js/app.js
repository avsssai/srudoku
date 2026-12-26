import { PEERS, UNITS, bit, box, col, disguise, parse, row, singles, solve } from './engine.js';
import { DAILY, PUZZLES } from './bank.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert', master: 'Master' };
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11V8a4 4 0 0 1 8 0v3"/><rect x="5" y="11" width="14" height="9.5" rx="3"/></svg>';
const PENCIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16 4.5a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19Z"/></svg>';

// ---------------------------------------------------------------- saved state

const KEY = 'nonet.v2';
let state = { view: 'easy', games: {}, daily: null, levels: {}, days: {} };
try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* unreadable or blocked: start clean */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: play on without saving */ } };

const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const FIRST_MONDAY = Math.floor(Date.UTC(2026, 0, 5) / 864e5);

const start = clues => ({ clues, answer: solve(clues), values: clues.slice(), notes: Array(81).fill(0) });
function newGame(level) {
  const list = PUZZLES[level];
  return { ...start(disguise(parse(list[(Math.random() * list.length) | 0]))), ms: 0, going: false, result: null };
}
function newDaily(day) {
  const n = DAILY.length, s = DAILY[(((day - FIRST_MONDAY) % n) + n) % n], path = s.slice(81).match(/../g).map(Number);
  return { ...start(parse(s.slice(0, 81))), day, path, target: path.at(-1), moves: 0, result: null };
}

const isDaily = () => state.view === 'daily';
function current() {
  if (isDaily()) return state.daily?.day === today() ? state.daily : (state.daily = newDaily(today()));
  if (!LEVELS[state.view]) state.view = 'easy';
  return (state.games[state.view] ??= newGame(state.view));
}
let game, picked = -1, lit = 0, noting = false, sure = false;

const right = i => game.values[i] === game.answer[i];
// Wrong numbers never count as evidence.
const known = () => game.values.map((v, i) => (right(i) ? v : 0));
const unlocked = () => singles(known()).has(game.target);

// ---------------------------------------------------------------- drawing

const cells = Array.from({ length: 81 }, (_, i) => {
  const c = document.createElement('button');
  c.dataset.i = i;
  $('board').append(c);
  return c;
});
const setHTML = (el, html) => { if (el._html !== html) { el.innerHTML = html; el._html = html; } };
const clock = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function drawBoard() {
  const { values, answer, clues, notes, result } = game, daily = isDaily();
  const open = daily && (result || unlocked()), look = values[picked] || lit;
  const steps = daily && result ? new Map(game.path.map((i, n) => [i, n + 1])) : null;
  cells.forEach((el, i) => {
    const v = values[i], wrong = v && v !== answer[i], target = daily && i === game.target, step = steps?.get(i), c = ['cell'];
    if (clues[i]) c.push('given');
    if (wrong) c.push('wrong');
    if (i === picked) c.push('pick');
    else if (look && v === look && !result) c.push('same');
    else if (picked >= 0 && PEERS[picked].includes(i)) c.push('near');
    if (target && open) c.push('open');
    if (step) c.push('step', v ? 'mine' : 'ghost');
    el.className = c.join(' ');
    let html = '';
    if (v || step) html = `<b>${v || answer[i]}</b>`;
    else if (target) html = LOCK;
    else if (notes[i]) html = `<span class="notes">${DIGITS.map(d => `<i>${notes[i] & bit(d) ? d : ''}</i>`).join('')}</span>`;
    if (step) html += `<em>${step}</em>`;
    setHTML(el, html);
    el.tabIndex = i === Math.max(picked, 0) ? 0 : -1;
    el.setAttribute('aria-label', `Row ${row(i) + 1}, column ${col(i) + 1}, ${v ? v + (wrong ? ', wrong' : '') : target ? (open ? 'unlocked' : 'locked') : 'empty'}`);
  });
  // The cat watches the square you are on.
  const x = picked < 0 ? 0 : (col(picked) - 6.5) / 4, y = picked < 0 ? 0 : 0.6 + row(picked) / 8;
  document.querySelector('#cat .eyes').style.transform = `translate(${Math.max(-1.7, x)}px, ${y}px)`;
  $('cat').classList.toggle('happy', !!result);
}

function drawRow() {
  const r = game.result;
  if (r) {
    setHTML($('row'), isDaily()
      ? `<div class="end"><span>${game.moves} moves<small>best ${game.path.length}</small></span></div>`
      : `<div class="end"><span>${clock(game.ms)}<small>${r.record ? 'new best' : `best ${clock(state.levels[state.view].best)}`}</small></span><button class="go">New game</button></div>`);
    return;
  }
  const left = d => game.values.some((v, i) => game.answer[i] === d && v !== d);
  setHTML($('row'), `<div class="keys${noting ? ' noting' : ''}">${DIGITS.map(d => `<button class="digit" data-d="${d}" ${left(d) ? '' : 'disabled'}>${d}</button>`).join('')}<button class="pencil" aria-label="Notes" aria-pressed="${noting}">${PENCIL}</button></div>`);
}

function streak() {
  let day = today(), n = 0;
  if (!state.days[day]) day--;
  while (state.days[day]) { n++; day--; }
  return n;
}

function drawTop() {
  $('name').textContent = isDaily() ? 'Daily' : LEVELS[state.view];
  const best = isDaily() ? game.path.length : 0;
  setHTML($('dots'), isDaily() ? Array.from({ length: Math.min(12, Math.max(best, game.moves)) }, (_, n) => `<i class="${n < game.moves ? (n < best ? 'on' : 'over') : ''}"></i>`).join('') : '');
  $('dots').setAttribute('aria-label', isDaily() ? `${game.moves} moves, best possible ${best}` : '');
}

function drawMenu() {
  const days = streak(), item = (id, name, note) => `<button data-view="${id}" aria-pressed="${state.view === id}">${name}<small>${note}</small></button>`;
  setHTML($('list'), item('daily', 'Daily', days ? `${days} day${days > 1 ? 's' : ''} in a row` : '') +
    Object.entries(LEVELS).map(([id, name]) => { const l = state.levels[id]; return item(id, name, l ? `${l.won} solved, best ${clock(l.best)}` : ''); }).join(''));
  $('new').hidden = isDaily();
  $('new').textContent = sure ? 'Leave this one?' : 'New game';
}

function done() { save(); drawBoard(); drawRow(); drawTop(); }

// ---------------------------------------------------------------- motion

const move = (el, frames, options) => (calm.matches || !el ? null : el.animate(frames, { easing: 'ease-out', ...options }));
const pop = i => move(cells[i].firstElementChild, [{ transform: 'scale(.5)' }, { transform: 'scale(1.15)', offset: 0.6 }, { transform: 'none' }], { duration: 220 });
const shake = i => move(cells[i].firstElementChild, [0, -4, 4, -2, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 260 });
const hop = () => move($('cat'), [{ transform: 'none' }, { transform: 'translateY(-9px)' }, { transform: 'none' }], { duration: 380 });
function wave(from, list, gap) {
  for (const i of list) move(cells[i], [{}, { backgroundColor: '#ffe08f', offset: 0.35 }, {}],
    { duration: 480, delay: Math.hypot(row(i) - row(from), col(i) - col(from)) * gap });
}
setInterval(() => {
  if (document.hidden || game.result) return;
  move(document.querySelector('#cat .eyes'), [{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: 170 });
}, 4600);

// ---------------------------------------------------------------- playing

function pick(i) {
  if (game.result) return;
  picked = i; lit = 0;
  drawBoard();
}

function enter(d) {
  if (game.result) return;
  const i = picked;
  if (i < 0 || right(i)) { picked = -1; lit = lit === d ? 0 : d; return drawBoard(); }
  if (noting) {
    if (isDaily() && i === game.target) return;
    game.values[i] = 0;
    game.notes[i] ^= bit(d);
    return done();
  }
  if (game.values[i] === d) return erase();
  if (isDaily()) {
    if (i === game.target && !unlocked()) { shake(i); $('say').textContent = 'Still locked'; return; }
    game.moves++;
  } else game.going = true;
  game.values[i] = d;
  if (!right(i)) { done(); shake(i); $('say').textContent = `${d} is wrong`; return; }
  game.notes[i] = 0;
  for (const j of PEERS[i]) game.notes[j] &= ~bit(d);
  if (isDaily() ? i === game.target : cells.every((_, n) => right(n))) return finish(i);
  done(); pop(i);
  const full = [row(i), 9 + col(i), 18 + box(i)].map(n => UNITS[n]).filter(u => u.every(right));
  if (full.length) { wave(i, new Set(full.flat()), 40); hop(); }
}

function erase() {
  if (picked < 0 || game.result || right(picked)) return;
  game.values[picked] = 0; game.notes[picked] = 0;
  done();
}

function finish(i) {
  if (isDaily()) {
    game.result = {};
    state.days[game.day] = game.moves;
  } else {
    const l = (state.levels[state.view] ??= { won: 0, best: Infinity }), record = game.ms < l.best;
    l.won++;
    if (record) l.best = game.ms;
    game.result = { record };
  }
  picked = -1; lit = 0; noting = false;
  done(); wave(i, cells.keys(), 60); hop();
  move($('row').firstElementChild, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 200, fill: 'backwards' });
  $('say').textContent = 'Solved';
}

function show(view) {
  state.view = view;
  game = current();
  picked = -1; lit = 0; noting = false;
  done();
  move($('board'), [{ opacity: 0.3 }, { opacity: 1 }], { duration: 200 });
}
function deal() { state.games[state.view] = newGame(state.view); show(state.view); }

// ---------------------------------------------------------------- clock

let last = performance.now();
setInterval(() => {
  const now = performance.now(), gone = now - last;
  last = now;
  if (!isDaily() && game.going && !game.result && !document.hidden) game.ms += Math.min(gone, 1500);
}, 500);
setInterval(() => { if (!document.hidden) save(); }, 5000);
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (document.hidden) save(); else if (isDaily() && game.day !== today()) show('daily');
});

// ---------------------------------------------------------------- input

// Squares answer the moment they are touched. Click covers keyboards and screen readers.
for (const type of ['pointerdown', 'click']) $('board').addEventListener(type, e => {
  const c = e.target.closest('.cell');
  if (c && !(type === 'pointerdown' && e.button)) pick(+c.dataset.i);
});
const toggleNotes = () => { noting = !noting; drawRow(); };
$('row').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.d) return enter(+b.dataset.d);
  if (b.className === 'go') return deal();
  toggleNotes();
  document.querySelector('.pencil').focus({ preventScroll: true });
});

$('menu').addEventListener('beforetoggle', e => {
  if (e.newState !== 'open') return;
  const r = $('title').getBoundingClientRect();
  $('menu').style.left = `${r.left}px`;
  $('menu').style.top = `${Math.min(r.bottom + 2, Math.max(8, innerHeight - 340))}px`;
  sure = false; $('guide').hidden = true; $('help').setAttribute('aria-expanded', false);
  drawMenu();
});
$('list').addEventListener('click', e => {
  const v = e.target.closest('button')?.dataset.view;
  if (!v) return;
  $('menu').hidePopover();
  if (v !== state.view) show(v);
});
// A game in progress asks once, in place, before it is thrown away.
$('new').addEventListener('click', () => {
  if (game.going && !game.result && !sure) { sure = true; return drawMenu(); }
  $('menu').hidePopover();
  deal();
});
$('help').addEventListener('click', () => { $('guide').hidden = !$('guide').hidden; $('help').setAttribute('aria-expanded', !$('guide').hidden); });

addEventListener('keydown', e => {
  if ($('menu').matches(':popover-open') || e.altKey || e.ctrlKey || e.metaKey) return;
  const step = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (/^[1-9]$/.test(e.key)) enter(+e.key);
  else if (step && !game.result) {
    e.preventDefault();
    pick(picked < 0 ? 40 : Math.abs(step) === 9 ? (picked + step + 81) % 81 : row(picked) * 9 + ((col(picked) + step + 9) % 9));
    cells[picked].focus({ preventScroll: true });
  } else if (['Backspace', 'Delete', '0'].includes(e.key)) erase();
  else if (e.key.toLowerCase() === 'n' && !game.result) toggleNotes();
  else if (e.key === 'Escape') { picked = -1; lit = 0; drawBoard(); }
});

game = current();
done();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
addEventListener('resize', () => $('menu').hidePopover());
