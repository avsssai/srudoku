import { PEERS, UNITS, bit, box, col, disguise, parse, row, singles, solve } from './engine.js';
import { DAILY, PUZZLES } from './bank.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert', master: 'Master' };
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11V8a4 4 0 0 1 8 0v3"/><rect x="5" y="11" width="14" height="9.5" rx="3"/></svg>';
const PENCIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16 4.5a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19Z"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// ---------------------------------------------------------------- saved state

const KEY = 'srudoku';
// late: right and wrong stay hidden until the grid is full.
let state = { view: 'easy', late: true, games: {}, daily: null, levels: {}, days: {}, tips: {} };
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
let game, picked = -1, noting = false, sure = false;

const right = i => game.values[i] === game.answer[i];
// Wrong numbers never count as evidence.
const known = () => game.values.map((v, i) => (right(i) ? v : 0));
// The daily has no "end" to wait for: its lock depends on what is right so far.
const hidden = () => state.late && !isDaily() && !game.result;
const full = () => game.values.every(Boolean);
// Squares that can no longer be changed. While answers are hidden, only the printed ones.
const fixed = i => (hidden() ? game.clues[i] > 0 : right(i));
const wrong = i => (hidden() ? !!game.marked?.includes(i) : game.values[i] > 0 && !right(i));
// Is this number still missing somewhere?
const left = d => (hidden() ? game.values.filter(v => v === d).length < 9 : game.values.some((v, i) => game.answer[i] === d && v !== d));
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
  const { values, answer, clues, result } = game, daily = isDaily();
  const open = daily && (result || unlocked()), look = values[picked];
  const steps = daily && result ? new Map(game.path.map((i, n) => [i, n + 1])) : null;
  cells.forEach((el, i) => {
    const v = values[i], bad = wrong(i), small = game.notes[i], target = daily && i === game.target, step = steps?.get(i), c = ['cell'];
    if (clues[i]) c.push('given');
    if (bad) c.push('wrong');
    if (i === picked) c.push('pick');
    else if (look && v === look && !result) c.push('same');
    else if (picked >= 0 && PEERS[picked].includes(i)) c.push('near');
    if (target && open) c.push('open');
    if (step) c.push('step', v ? 'mine' : 'ghost');
    el.className = c.join(' ');
    let html = '';
    if (v || step) html = `<b>${v || answer[i]}</b>`;
    else if (target) html = LOCK;
    else if (small) html = `<span class="notes">${DIGITS.map(d => `<i>${small & bit(d) ? d : ''}</i>`).join('')}</span>`;
    if (step) html += `<em>${step}</em>`;
    setHTML(el, html);
    el.tabIndex = i === Math.max(picked, 0) ? 0 : -1;
    el.setAttribute('aria-label', `Row ${row(i) + 1}, column ${col(i) + 1}, ${v ? v + (bad ? ', wrong' : '') : target ? (open ? 'unlocked' : 'locked') : 'empty'}`);
  });
  // The cat watches the square you are on.
  const x = picked < 0 ? 0 : (col(picked) - 6.5) / 4, y = picked < 0 ? 0 : 0.6 + row(picked) / 8;
  document.querySelector('#cat .eyes').style.transform = `translate(${Math.max(-1.7, x)}px, ${y}px)`;
  $('cat').classList.toggle('happy', !!result);
  // It sleeps while answers are hidden, and wakes when the grid is ready to check.
  $('cat').classList.toggle('asleep', hidden() && !full());
}

function drawRow() {
  const r = game.result;
  if (r) {
    setHTML($('row'), isDaily()
      ? `<div class="end"><span>${game.moves} moves<small>best ${game.path.length}</small></span></div>`
      : `<div class="end"><span>${clock(game.ms)}<small>${r.record ? 'new best' : `best ${clock(state.levels[state.view].best)}`}</small></span><button class="go">New game</button></div>`);
    return;
  }
  const digits = DIGITS.map(d => `<button class="digit${left(d) ? '' : ' placed'}" data-d="${d}" ${left(d) || hidden() ? '' : 'disabled'}>${d}</button>`).join('');
  setHTML($('row'), `<div class="keys${noting ? ' noting' : ''}">${digits}${hidden() && full()
    ? `<button class="check" aria-label="Check">${TICK}</button>`
    : `<button class="pencil" aria-label="Notes" aria-pressed="${noting}">${PENCIL}</button>`}</div>`);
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
  $('new').hidden = $('late').hidden = isDaily();
  $('late').setAttribute('aria-checked', state.late);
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

// ---------------------------------------------------------------- the cat's tips

// One short line now and then. A tip stops for good once its trick has been used, or after
// it has been said a few times. state.tips counts how often each was said.
const TIP_SHOWN = 7000, TIP_GAP = 45000, TIP_LIMIT = 5;
const press = matchMedia('(pointer: fine)').matches ? 'click' : 'tap';
const Press = press[0].toUpperCase() + press.slice(1);
const TIPS = {
  slide: () => 'Psst! <b>Hold</b> a<br>square and <b>slide</b>',
  clear: () => `Oops? <b>Double ${press}</b><br>clears a square`,
  wake: () => hidden() && 'Wake me when<br>the <b>grid is full</b>',
  notes: () => 'Not sure? The <b>pencil</b><br>writes tiny notes',
  menu: () => `${Press} <b>${$('name').textContent}</b> to<br>try another level`,
  lock: () => isDaily() && 'Fill other squares<br>to <b>open the lock</b>',
  dots: () => isDaily() && 'Each <b>dot</b> is a move.<br>Use just a few!',
};
let tipTimer, tipNow;
const learned = id => { state.tips[id] = Infinity; };
const said = id => state.tips[id] ?? (id in state.tips ? Infinity : 0); // JSON stores Infinity as null
function hush(next = TIP_GAP) {
  $('tip').classList.remove('show');
  clearTimeout(tipTimer);
  tipTimer = setTimeout(speak, next);
}
function say(html, id) {
  tipNow = id;
  $('tip').firstElementChild.innerHTML = html;
  $('tip').classList.add('show');
  clearTimeout(tipTimer);
  tipTimer = setTimeout(hush, TIP_SHOWN);
}
// The least said tip that fits this moment. Touching the cat goes through all of them in turn.
function speak(asked = false) {
  if (document.hidden || game.result || padOpen() || $('menu').matches(':popover-open')) return hush(5000);
  const fits = Object.keys(TIPS).filter(id => TIPS[id]() && (asked || said(id) < TIP_LIMIT));
  if (!asked) fits.sort((a, b) => said(a) - said(b));
  const id = asked ? fits[(fits.indexOf(tipNow) + 1) % fits.length] : fits[0];
  if (!id) return hush();
  state.tips[id] = said(id) + 1;
  say(TIPS[id](), id);
}
$('cat').addEventListener('click', () => speak(true));
$('tip').addEventListener('click', () => hush());

// ---------------------------------------------------------------- playing

function pick(i) {
  if (game.result) return;
  picked = i;
  drawBoard();
}
function enter(d) {
  if (game.result) return;
  const i = picked;
  if (i < 0 || fixed(i)) return;
  before.i = -1;
  if (noting) {
    if (isDaily() && i === game.target) return;
    take(i);
    game.notes[i] ^= bit(d);
    return done();
  }
  if (game.values[i] === d) return erase();
  if (isDaily()) {
    if (i === game.target && !unlocked()) { picked = -1; drawBoard(); shake(i); $('say').textContent = 'Still locked'; return; }
    game.moves++;
  } else game.going = true;
  if (hidden()) {
    take(i);
    put(i, d);
    const ready = full();
    if (ready) { noting = false; hop(); learned('wake'); }
    done();
    if (ready) say(`I'm up! ${Press} the<br><b>tick</b> to check`);
    return pop(i);
  }
  game.values[i] = d;
  if (!right(i)) { done(); shake(i); $('say').textContent = `${d} is wrong`; return; }
  game.notes[i] = 0;
  for (const j of PEERS[i]) game.notes[j] &= ~bit(d);
  if (isDaily() ? i === game.target : cells.every((_, n) => right(n))) return finish(i);
  done(); pop(i);
  const units = [row(i), 9 + col(i), 18 + box(i)].map(n => UNITS[n]).filter(u => u.every(right));
  if (units.length) { wave(i, new Set(units.flat()), 40); hop(); }
}

function erase() {
  const i = picked;
  if (i < 0 || game.result || fixed(i)) return;
  if (!hidden() || !game.values[i]) game.notes[i] = 0;
  take(i);
  done();
}

// While answers are hidden, any number may be taken back. The notes it cleared around it
// are remembered with it, and return when it goes.
function put(i, d) {
  const cleared = PEERS[i].filter(j => game.notes[j] & bit(d));
  for (const j of cleared) game.notes[j] &= ~bit(d);
  (game.cleared ??= {})[i] = cleared;
  game.values[i] = d;
}
function take(i) {
  for (const j of game.cleared?.[i] ?? []) game.notes[j] |= bit(game.values[i]);
  if (game.cleared) delete game.cleared[i];
  game.marked = game.marked?.filter(j => j !== i);
  game.values[i] = 0;
}

function check() {
  hush();
  const bad = [...cells.keys()].filter(i => !right(i));
  if (!bad.length) return finish(picked < 0 ? 40 : picked);
  game.marked = bad; picked = -1;
  done(); bad.forEach(shake);
  $('say').textContent = `${bad.length} wrong`;
}

function finish(i) {
  hush();
  if (isDaily()) {
    learned('lock'); learned('dots');
    game.result = {};
    state.days[game.day] = game.moves;
  } else {
    const l = (state.levels[state.view] ??= { won: 0, best: Infinity }), record = game.ms < l.best;
    l.won++;
    if (record) l.best = game.ms;
    game.result = { record };
  }
  picked = -1; noting = false;
  done(); wave(i, cells.keys(), 60); hop();
  move($('row').firstElementChild, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 200, fill: 'backwards' });
  $('say').textContent = 'Solved';
}

function show(view) {
  state.view = view;
  game = current();
  picked = -1; noting = false;
  closePad(); hush(4000);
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

// A tap acts when the finger lifts. Holding still, or starting to slide, opens a pad of
// numbers around the finger instead: slide to one and let go, or let go and then tap one.
const pad = $('pad'), PAD = 174, KEY_SIZE = 58, HOLD = 260;
// How far a finger may slip: a sloppy tap is still a tap, and a held finger may tremble.
const TAP_SLIP = 24, HOLD_SLIP = 14;
pad.innerHTML = DIGITS.map(d => `<span data-d="${d}">${d}</span>`).join('') + '<b id="peek"></b>';
let touch = null, aimed = 0, corner = { x: 0, y: 0 };
// Two quick taps on a square take its number away. Notes are left alone.
let before = { i: -1, at: 0 };
function tap(i) {
  const now = performance.now(), twice = before.i === i && now - before.at < 350;
  before = { i: twice ? -1 : i, at: now };
  pick(i);
  if (twice && game.values[i] && !fixed(i)) { learned('clear'); erase(); }
}
const usable = d => hidden() || left(d);
const padOpen = () => pad.classList.contains('show');

function closePad() { clearTimeout(touch?.timer); touch = null; aimed = 0; pad.classList.remove('show'); }
function openPad() {
  const { i, x, y } = touch;
  clearTimeout(touch.timer);
  if (fixed(i)) return;
  pick(i);
  navigator.vibrate?.(8);
  corner = { x: Math.max(6, Math.min(innerWidth - PAD - 6, x - PAD / 2)), y: Math.max(6, Math.min(innerHeight - PAD - 6, y - PAD / 2)) };
  pad.style.left = `${corner.x}px`; pad.style.top = `${corner.y}px`;
  pad.style.transformOrigin = `${x - corner.x}px ${y - corner.y}px`;
  pad.classList.toggle('low', corner.y < 76);
  for (const n of pad.querySelectorAll('span')) { n.classList.toggle('off', !usable(+n.dataset.d)); n.classList.remove('at'); }
  $('peek').textContent = '';
  pad.classList.add('show');
}
function aim(e) {
  const x = Math.floor((e.clientX - corner.x) / KEY_SIZE), y = Math.floor((e.clientY - corner.y) / KEY_SIZE), d = y * 3 + x + 1;
  aimed = x >= 0 && x < 3 && y >= 0 && y < 3 && usable(d) ? d : 0;
  for (const n of pad.querySelectorAll('span')) n.classList.toggle('at', +n.dataset.d === aimed);
  $('peek').textContent = aimed || '';
}

$('board').addEventListener('pointerdown', e => {
  const c = e.target.closest('.cell');
  if (!c || e.button || !e.isPrimary || game.result) return;
  closePad();
  const i = +c.dataset.i;
  touch = { i, x: e.clientX, y: e.clientY, slid: false, timer: setTimeout(openPad, HOLD) };
  $('board').setPointerCapture(e.pointerId);
  c.classList.add('press');
});
pad.addEventListener('pointerdown', e => {
  if (!e.isPrimary) return;
  touch = { i: picked, x: e.clientX, y: e.clientY, slid: true };
  pad.setPointerCapture(e.pointerId);
  aim(e);
});
for (const el of [$('board'), pad]) {
  el.addEventListener('pointermove', e => {
    if (!touch || !e.isPrimary) return;
    if (!touch.slid) {
      if (Math.hypot(e.clientX - touch.x, e.clientY - touch.y) < (padOpen() ? HOLD_SLIP : TAP_SLIP)) return;
      touch.slid = true;
      if (!padOpen()) openPad();
    }
    if (padOpen()) aim(e);
  });
  el.addEventListener('pointerup', e => {
    if (!touch || !e.isPrimary) return;
    const { i, slid } = touch;
    clearTimeout(touch.timer);
    cells[i]?.classList.remove('press');
    if (!padOpen()) { closePad(); if (!slid) tap(i); return; }
    if (!slid) { touch = null; return; } // held, then let go: the pad waits for a tap
    const d = aimed;
    closePad();
    if (d) { learned('slide'); enter(d); }
  });
  el.addEventListener('pointercancel', () => { closePad(); drawBoard(); });
}
document.addEventListener('pointerdown', e => { if (padOpen() && !e.target.closest('#pad, #board')) closePad(); });
document.addEventListener('contextmenu', e => { if (e.target.closest('main, #pad')) e.preventDefault(); });
// Keyboards and screen readers click without a pointer.
$('board').addEventListener('click', e => { const c = e.target.closest('.cell'); if (c && !e.detail) pick(+c.dataset.i); });

const toggleNotes = () => { learned('notes'); noting = !noting; drawRow(); };
$('row').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.d) return enter(+b.dataset.d);
  if (b.className === 'go') return deal();
  if (b.className === 'check') return check();
  toggleNotes();
  document.querySelector('.pencil').focus({ preventScroll: true });
});

$('menu').addEventListener('beforetoggle', e => {
  if (e.newState !== 'open') return;
  learned('menu'); hush();
  const r = $('title').getBoundingClientRect();
  $('menu').style.left = `${r.left}px`;
  const top = Math.min(r.bottom + 2, Math.max(8, innerHeight - 390));
  $('menu').style.top = `${top}px`;
  $('menu').style.maxHeight = `${innerHeight - top - 8}px`;
  sure = false; $('guide').hidden = true; $('help').setAttribute('aria-expanded', false);
  drawMenu();
});
$('list').addEventListener('click', e => {
  const v = e.target.closest('button')?.dataset.view;
  if (!v) return;
  $('menu').hidePopover();
  if (v !== state.view) show(v);
});
$('late').addEventListener('click', () => {
  state.late = !state.late;
  game.marked = [];
  if (!game.result && cells.every((_, i) => right(i))) { $('menu').hidePopover(); return finish(40); }
  done(); drawMenu();
});
// A game in progress asks once, in place, before it is thrown away.
$('new').addEventListener('click', () => {
  if (game.going && !game.result && !sure) { sure = true; return drawMenu(); }
  $('menu').hidePopover();
  deal();
});
$('help').addEventListener('click', () => { $('guide').hidden = !$('guide').hidden; $('help').setAttribute('aria-expanded', !$('guide').hidden); $('help').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); });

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
  else if (e.key === 'Escape') { picked = -1; closePad(); drawBoard(); drawRow(); }
});

game = current();
done();
hush(4000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
addEventListener('resize', () => { $('menu').hidePopover(); closePad(); });
