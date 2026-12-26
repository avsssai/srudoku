import { PEERS, UNITS, bit, box, col, disguise, parse, row, singles, solve } from './engine.js';
import { DAILY, PUZZLES } from './bank.js';
import { THEMES, scene } from './scenes.js';
import { burst } from './fx.js';
import { sheet } from './sheet.js';

const $ = id => document.getElementById(id);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const LEVELS = [
  { id: 'easy', name: 'Easy', base: 100, quick: 10 },
  { id: 'medium', name: 'Medium', base: 200, quick: 15 },
  { id: 'hard', name: 'Hard', base: 400, quick: 25 },
  { id: 'expert', name: 'Expert', base: 700, quick: 35 },
  { id: 'master', name: 'Master', base: 1000, quick: 45 },
];
const levelOf = id => LEVELS.find(l => l.id === id);

const icon = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${extra}>${d}</svg>`;
const ICONS = {
  undo: icon('<path d="M8.500 5L4 9.5L8.500 14"/><path d="M4.500 9.5H14a5.500 5.5 0 0 1 0 11H9"/>'),
  erase: icon('<path d="M9 19.5L3.800 14.3a1.800 1.8 0 0 1 0-2.5l8-8a1.800 1.8 0 0 1 2.5 0l5.900 5.9a1.800 1.8 0 0 1 0 2.5L13 19.5Z"/><path d="M8 7.8l8.200 8.2M9 19.5h11"/>'),
  notes: icon('<path d="M4 20l1-4.5L16 4.5a2 2 0 0 1 2.8 0l.7.700a2 2 0 0 1 0 2.8L8.500 19Z"/><path d="M14 6.5l3.500 3.5"/>'),
  hint: icon('<path d="M9.500 17.5c0-2.5-3-3.8-3-7.5a5.500 5.5 0 0 1 11 0c0 3.7-3 5-3 7.5Z"/><path d="M10 21h4"/>'),
  plus: icon('<path d="M12 5v14M5 12h14"/>'),
  share: icon('<path d="M12 14.5V4M8 7.5L12 3.5L16 7.5"/><path d="M6 11.5v7.500h12v-7.5"/>'),
  shut: icon('<path class="shackle" d="M8 11V8a4 4 0 0 1 8 0v3"/><rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M12 14.8v2"/>'),
  star: icon('<path d="M12 3l2.700 5.8 6.300.800-4.6 4.3 1.2 6.3L12 17.1l-5.6 3.1 1.2-6.3L3 9.6l6.300-.8Z"/>'),
  cross: icon('<path d="M7 7l10 10M17 7L7 17"/>'),
};

// ---------------------------------------------------------------- saved state

const KEY = 'nonet.v1';
const fresh = () => ({ theme: null, view: 'easy', games: {}, daily: null, points: 0, levels: {}, days: {} });
let state = fresh();
try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* unreadable or blocked: start clean */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: play on without saving */ } };

const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const FIRST_MONDAY = Math.floor(Date.UTC(2026, 0, 5) / 864e5);

function newGame(level) {
  const list = PUZZLES[level];
  const clues = disguise(parse(list[(Math.random() * list.length) | 0]));
  return { clues, answer: solve(clues), values: clues.slice(), notes: Array(81).fill(0), mistakes: 0, hints: 0, ms: 0, going: false, undo: [], result: null };
}

function newDaily(day) {
  const n = DAILY.length, s = DAILY[(((day - FIRST_MONDAY) % n) + n) % n];
  const clues = parse(s.slice(0, 81)), path = s.slice(81).match(/../g).map(Number);
  return { day, clues, answer: solve(clues), values: clues.slice(), notes: Array(81).fill(0), path, target: path.at(-1), moves: 0, played: [], result: null };
}

const isDaily = () => state.view === 'daily';
function current() {
  if (isDaily()) {
    if (state.daily?.day !== dayNumber()) state.daily = newDaily(dayNumber());
    return state.daily;
  }
  if (!levelOf(state.view)) state.view = 'easy';
  return (state.games[state.view] ??= newGame(state.view));
}
let game = current();
let selected = -1, lit = 0, noting = false;

const isOpen = () => singles(rightValues()).has(game.target);
// Wrong numbers never count as evidence.
const rightValues = () => game.values.map((v, i) => (v === game.answer[i] ? v : 0));

// ---------------------------------------------------------------- board

const cells = [];
for (let b = 0; b < 9; b++) {
  const el = document.createElement('div');
  el.className = 'box';
  for (const i of UNITS[18 + b]) {
    const c = document.createElement('button');
    c.dataset.i = i;
    c.className = 'cell';
    cells[i] = c;
    el.append(c);
  }
  $('board').append(el);
}

const clock = ms => {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600);
  return (h ? `${h}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0');
};
const setHTML = (el, html) => { if (el._html !== html) { el.innerHTML = html; el._html = html; } };

function drawBoard() {
  const { values, answer, clues, notes, result } = game;
  const daily = isDaily(), open = daily && !result && isOpen();
  const look = selected >= 0 ? values[selected] || (values[selected] ? 0 : lit) : lit;
  const step = daily && result ? new Map(game.path.map((i, n) => [i, n + 1])) : null;
  $('board').classList.toggle('done', !!result);
  cells.forEach((el, i) => {
    const v = values[i], wrong = v && v !== answer[i], target = daily && i === game.target;
    const ghost = step?.has(i) && !v;
    const cls = ['cell'];
    if (clues[i]) cls.push('given');
    if (wrong) cls.push('wrong');
    if (!result) {
      if (i === selected) cls.push('sel');
      else if (look && v === look) cls.push('same');
      else if (selected >= 0 && PEERS[selected].includes(i)) cls.push('peer');
    }
    if (target) cls.push('target', open || result ? 'open' : 'shut');
    if (step?.has(i)) cls.push('step');
    if (ghost) cls.push('ghost');
    el.className = cls.join(' ');
    let html = '';
    if (v || ghost) html = `<b>${v || answer[i]}</b>`;
    else if (notes[i]) html = `<span class="notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<i${d === look ? ' class="on"' : ''}>${notes[i] & bit(d) ? d : ''}</i>`).join('')}</span>`;
    if (target && !v && !ghost) html += `<span class="lock">${ICONS.shut}</span>`;
    if (step?.has(i)) html += `<em>${step.get(i)}</em>`;
    setHTML(el, html);
    el.tabIndex = i === (selected >= 0 ? selected : 0) ? 0 : -1;
    const what = v ? `${v}${wrong ? ', wrong' : clues[i] ? ', given' : ''}` : target ? (open ? 'target, unlocked' : 'target, locked') : 'empty';
    el.setAttribute('aria-label', `Row ${row(i) + 1}, column ${col(i) + 1}, ${what}`);
  });
}

function drawStatus() {
  if (isDaily()) {
    const par = game.path.length, total = Math.max(par, game.moves);
    setHTML($('status'), `<div class="pill moves" role="img" aria-label="${game.moves} moves, best possible ${par}">
      <span class="dots">${Array.from({ length: Math.min(total, 14) }, (_, n) => `<i class="${n < game.moves ? 'on' : ''}${n >= par ? ' over' : ''}"></i>`).join('')}</span>
      <span class="num">${game.moves}<small>/${par}</small></span></div>`);
    return;
  }
  setHTML($('status'), `<div class="pill"><span class="num" id="time">${clock(game.ms)}</span>${game.mistakes ? `<span class="bad" aria-label="${game.mistakes} mistakes">${ICONS.cross}<span class="num">${game.mistakes}</span></span>` : ''}</div>
    <button class="chip" id="new">${ICONS.plus}New</button>`);
}

function drawPanel() {
  if (game.result) return drawResult();
  const left = d => 9 - game.values.filter((v, i) => v === d && v === game.answer[i]).length;
  const tool = (id, name, attr = '') => `<button class="tool" data-tool="${id}" ${attr}>${ICONS[id]}<span>${name}</span></button>`;
  const undo = isDaily() ? '' : tool('undo', 'Undo', game.undo.length ? '' : 'disabled');
  const hint = isDaily() ? '' : tool('hint', 'Hint');
  setHTML($('panel'), `<div class="tools">${undo}${tool('erase', 'Erase')}${tool('notes', 'Notes', `aria-pressed="${noting}"`)}${hint}</div>
    <div class="pad${noting ? ' noting' : ''}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => { const n = left(d); return `<button class="key" data-d="${d}" ${n ? '' : 'disabled'} aria-label="${d}, ${n} left"><b>${d}</b><small>${n || ''}</small></button>`; }).join('')}</div>`);
}

function streak() {
  let day = dayNumber(), n = 0;
  if (!state.days[day]) day--;
  while (state.days[day]) { n++; day--; }
  return n;
}
const starRow = n => `<span class="stars" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map(k => `<span class="${k <= n ? 'on' : ''}">${ICONS.star}</span>`).join('')}</span>`;

function drawResult() {
  const r = game.result;
  if (isDaily()) {
    const n = streak();
    setHTML($('panel'), `<div class="result">${starRow(r.stars)}
      <p class="big">${r.moves} moves</p>
      <dl><div><dt>Best</dt><dd>${game.path.length}</dd></div><div><dt>Points</dt><dd>${r.score}</dd></div><div><dt>Streak</dt><dd>${n} ${n === 1 ? 'day' : 'days'}</dd></div></dl>
      <button class="go" data-tool="share">${ICONS.share}Share</button></div>`);
    return;
  }
  setHTML($('panel'), `<div class="result"><p class="big">${r.score}<small>points</small></p>
    <dl><div><dt>Time</dt><dd>${clock(game.ms)}</dd></div><div><dt>${r.record ? 'New best' : 'Best'}</dt><dd>${clock(state.levels[state.view]?.best ?? game.ms)}</dd></div><div><dt>Mistakes</dt><dd>${game.mistakes}</dd></div></dl>
    <button class="go" data-tool="next">${ICONS.plus}New ${levelOf(state.view).name}</button></div>`);
}

function drawLevels() {
  setHTML($('levels'), LEVELS.map(l => `<button data-level="${l.id}" aria-pressed="${state.view === l.id}">${l.name}</button>`).join(''));
  $('daily').setAttribute('aria-pressed', isDaily());
  $('daily').classList.toggle('fresh', !state.days[dayNumber()]);
  $('date').textContent = new Date().getDate();
}

function draw() { drawBoard(); drawStatus(); drawPanel(); drawLevels(); }

// ---------------------------------------------------------------- playing

const say = text => { $('say').textContent = text; };
const pop = i => calm.matches || cells[i].firstElementChild?.animate(
  [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.14)', opacity: 1, offset: 0.55 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
const shake = i => {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(40);
  cells[i].animate(calm.matches ? [{ opacity: 0.4 }, { opacity: 1 }]
    : [0, -7, 6, -4, 2, 0].map(x => ({ transform: `translateX(${x}%)` })), { duration: 320, easing: 'ease-out' });
};
function ripple(from, list, gap = 45) {
  if (calm.matches) return;
  for (const i of list) {
    const far = Math.hypot(row(i) - row(from), col(i) - col(from));
    cells[i].animate([{ transform: 'none' }, { transform: 'scale(1.14)', filter: 'brightness(1.12) saturate(1.3)', offset: 0.4 }, { transform: 'none' }],
      { duration: 460, delay: far * gap, easing: 'ease-in-out' });
  }
}
const sparkle = (i, n) => {
  if (calm.matches) return;
  const r = cells[i].getBoundingClientRect(), t = THEMES.find(x => x.id === root.dataset.theme);
  burst(r.x + r.width / 2, r.y + r.height / 2, n, t.bits, t.shape);
};

function select(i) {
  if (game.result) return;
  selected = i;
  lit = game.values[i] || 0;
  drawBoard();
}

function clearNotes(i, d) {
  const was = [];
  for (const j of PEERS[i]) if (game.notes[j] & bit(d)) { was.push([j, game.notes[j]]); game.notes[j] &= ~bit(d); }
  return was;
}

function enter(d) {
  if (game.result) return;
  if (selected < 0 || (game.values[selected] && game.values[selected] === game.answer[selected])) {
    lit = lit === d ? 0 : d; selected = -1; drawBoard();
    return;
  }
  const i = selected;
  if (noting) {
    if (game.values[i]) return;
    remember(i);
    game.notes[i] ^= bit(d);
    return done();
  }
  if (isDaily()) return enterDaily(i, d);
  if (game.values[i] === d) return;
  remember(i);
  start();
  put(i, d);
}

const remember = (i, extra) => {
  if (isDaily()) return;
  game.undo.push({ i, v: game.values[i], n: game.notes[i], also: extra ?? [] });
  if (game.undo.length > 300) game.undo.shift();
};

function put(i, d) {
  game.values[i] = d;
  if (d !== game.answer[i]) {
    game.mistakes++;
    done(); shake(i); say(`${d} is wrong`);
    return;
  }
  game.notes[i] = 0;
  game.undo.at(-1).also = clearNotes(i, d);
  if (game.values.every((v, n) => v === game.answer[n])) return finish(i);
  done(); pop(i); celebrate(i);
}

function celebrate(i) {
  sparkle(i, 5);
  const full = [row(i), 9 + col(i), 18 + box(i)].map(n => UNITS[n]).filter(u => u.every(n => game.values[n] === game.answer[n]));
  if (full.length) { ripple(i, new Set(full.flat())); sparkle(i, 16); }
}

let wrongTimer;
function enterDaily(i, d) {
  if (i === game.target && !isOpen()) { shake(i); say('Still locked'); return; }
  clearTimeout(wrongTimer);
  dropWrong();
  game.moves++;
  game.values[i] = d;
  if (d !== game.answer[i]) {
    done(); shake(i); say(`${d} is wrong`);
    wrongTimer = setTimeout(() => { dropWrong(); done(); }, 700);
    return;
  }
  const was = isOpen();
  game.notes[i] = 0;
  game.played.push(i);
  clearNotes(i, d);
  if (i === game.target) return finishDaily(i);
  done(); pop(i); sparkle(i, 6);
  if (was && !cells[game.target].dataset.seen) {
    cells[game.target].dataset.seen = 1;
    ripple(game.target, [game.target, ...PEERS[game.target]], 30); sparkle(game.target, 18); say('Unlocked');
  }
}
// A wrong daily number costs its move and then leaves the board.
function dropWrong() {
  const daily = state.daily;
  daily?.values.forEach((v, i) => { if (v && v !== daily.answer[i]) daily.values[i] = 0; });
}

function finish(i) {
  const { base, quick, id } = levelOf(state.view);
  const speed = Math.max(0, 1 - game.ms / (quick * 6e4));
  const score = Math.round(Math.max(base * 0.1, base * (1 + speed) - base * 0.1 * (game.mistakes + game.hints)));
  const l = (state.levels[id] ??= { won: 0, best: null, top: 0 });
  const record = l.best === null || game.ms < l.best;
  l.won++;
  if (record) l.best = game.ms;
  l.top = Math.max(l.top, score);
  state.points += score;
  game.result = { score, record };
  win(i, `Solved, ${score} points`);
}

function finishDaily(i) {
  const over = game.moves - game.path.length, stars = over <= 0 ? 3 : over <= 3 ? 2 : 1;
  game.result = { moves: game.moves, stars, score: stars * 100 };
  state.points += stars * 100;
  state.days[game.day] = { moves: game.moves, par: game.path.length, stars };
  win(i, `Unlocked in ${game.moves} moves, ${stars} stars`);
}

function win(i, words) {
  selected = -1; lit = 0;
  done(); say(words);
  ripple(i, cells.keys(), 70);
  sparkle(i, 90);
  if (!calm.matches) $('panel').firstElementChild.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 260, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' });
}

function erase() {
  if (selected < 0 || game.result) return;
  const i = selected, v = game.values[i];
  if (v === game.answer[i] || (!v && !game.notes[i])) return;
  remember(i);
  game.values[i] = 0; game.notes[i] = 0;
  done();
}

function undo() {
  const u = !isDaily() && !game.result && game.undo.pop();
  if (!u) return;
  game.values[u.i] = u.v; game.notes[u.i] = u.n;
  for (const [j, n] of u.also) game.notes[j] = n;
  selected = u.i; lit = 0;
  done();
}

// Fill the chosen empty square, or else the easiest one on the board.
function hint() {
  if (isDaily() || game.result) return;
  start();
  let i = selected;
  if (i < 0 || game.values[i] === game.answer[i]) {
    const now = rightValues();
    i = singles(now).keys().next().value ?? now.indexOf(0);
  }
  game.hints++;
  remember(i);
  selected = i; lit = game.answer[i];
  put(i, game.answer[i]);
}

let toastTimer;
function toast(text, action, run) {
  $('toast').innerHTML = `<span>${text}</span>${action ? `<button>${action}</button>` : ''}`;
  $('toast').classList.add('show');
  const hide = () => $('toast').classList.remove('show');
  $('toast').querySelector('button')?.addEventListener('click', () => { run(); hide(); });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hide, 5000);
}

function deal() {
  const level = state.view, old = state.games[level];
  state.games[level] = newGame(level);
  open(level);
  if (old && !old.result && old.going) toast('New puzzle', 'Undo', () => { state.games[level] = old; open(level); });
}

function open(view) {
  clearTimeout(wrongTimer);
  dropWrong();
  state.view = view;
  game = current();
  selected = -1; lit = 0; noting = false;
  delete cells.find(c => c.dataset.seen)?.dataset.seen;
  done();
  if (!calm.matches) $('board').animate([{ opacity: 0.35, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' });
}

function done() { save(); draw(); }

// ---------------------------------------------------------------- clock

function start() { game.going = true; }
let last = performance.now();
setInterval(() => {
  const now = performance.now(), gone = now - last;
  last = now;
  if (isDaily() || !game.going || game.result || document.hidden || sheet.isOpen) return;
  game.ms += Math.min(gone, 1500);
  const t = $('time');
  if (t) t.textContent = clock(game.ms);
}, 500);
setInterval(() => { if (!document.hidden) save(); }, 5000);
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (document.hidden) return save();
  if (isDaily() && state.daily?.day !== dayNumber()) open('daily'); else drawLevels();
});

// ---------------------------------------------------------------- themes

function drawScene(from) {
  const holder = $('scenes'), old = [...holder.children], el = document.createElement('div');
  const m = document.querySelector('.mark').getBoundingClientRect();
  el.className = 'scene';
  el.innerHTML = scene(root.dataset.theme, innerWidth, innerHeight, true, { x: m.x + m.width / 2, y: m.y + m.height / 2 });
  holder.append(el);
  const clear = () => old.forEach(o => o.remove());
  if (!from) return clear();
  if (calm.matches) return void el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }).finished.then(clear);
  const far = Math.hypot(Math.max(from.x, innerWidth - from.x), Math.max(from.y, innerHeight - from.y));
  el.animate([{ clipPath: `circle(0px at ${from.x}px ${from.y}px)` }, { clipPath: `circle(${far}px at ${from.x}px ${from.y}px)` }],
    { duration: 620, easing: 'cubic-bezier(.3,.1,.2,1)' }).finished.then(clear);
}

function wear(id, from) {
  const t = THEMES.find(x => x.id === id) ?? THEMES[matchMedia('(prefers-color-scheme: dark)').matches ? 1 : 0];
  root.dataset.theme = t.id;
  document.querySelector('meta[name=theme-color]').content = t.bar;
  drawScene(from);
}

let size = '', resizeTimer;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const now = `${innerWidth}x${innerHeight}`;
    if (now !== size) { size = now; drawScene(); }
  }, 120);
});

// ---------------------------------------------------------------- sheets

function themesSheet(from) {
  const mini = [5, 3, 8, 1, 9, 2, 7, 4, 6];
  const body = sheet.open('Themes', from, `<div class="themes">${THEMES.map(t => `<button class="theme" data-theme="${t.id}" data-pick="${t.id}" aria-pressed="${t.id === root.dataset.theme}">
    <span class="view">${scene(t.id, 260, 190, false)}<span class="board mini"><span class="box">${mini.map((d, n) => `<span class="cell ${n === 4 ? 'sel' : n % 3 === 1 ? '' : 'given'}"><b>${n === 7 ? '' : d}</b></span>`).join('')}</span></span></span>
    <span class="name">${t.name}</span></button>`).join('')}</div>`);
  body.onclick = e => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    const r = b.getBoundingClientRect();
    state.theme = b.dataset.pick;
    save();
    sheet.close();
    wear(state.theme, { x: r.x + r.width / 2, y: r.y + r.height / 2 });
  };
}

function statsSheet(from) {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth(), lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, n) => {
    const won = state.days[dayNumber(new Date(y, m, n + 1))];
    return `<span class="${won ? `won s${won.stars}` : ''}${n + 1 === now.getDate() ? ' today' : ''}" ${won ? `aria-label="${n + 1}, ${won.stars} stars"` : ''}>${n + 1}</span>`;
  }).join('');
  sheet.open('Scores', from, `<p class="total"><b>${state.points.toLocaleString()}</b> points</p>
    <table><thead><tr><th scope="col">Level</th><th scope="col">Solved</th><th scope="col">Best time</th><th scope="col">Top score</th></tr></thead><tbody>
    ${LEVELS.map(l => { const s = state.levels[l.id]; return `<tr><th scope="row">${l.name}</th><td>${s?.won ?? 0}</td><td>${s ? clock(s.best) : '–'}</td><td>${s?.top ?? '–'}</td></tr>`; }).join('')}</tbody></table>
    <div class="month"><h3>${now.toLocaleDateString(undefined, { month: 'long' })}</h3><p>${streak()} day streak</p></div>
    <div class="days"><span style="grid-column:span ${lead || 1}${lead ? '' : ';display:none'}"></span>${days}</div>`);
}

function guideSheet(from) {
  sheet.open('How to play', from, `<div class="guide">
    <h3>Sudoku</h3><p>Fill the board so every row, every column and every box holds 1 to 9 once.</p>
    <h3>Daily</h3><p>One square is locked. Fill other squares until only one number can go there, then fill it in as few moves as you can. The dots show the fewest possible. Every number you place is a move, right or wrong.</p>
    <h3>Score</h3><p>Harder levels are worth more, and a quick finish can double your points. Each mistake or hint takes a little off.</p></div>`);
}

async function share() {
  const r = game.result, when = new Date(game.day * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const text = `Nonet Daily, ${when}\n${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)} ${r.moves} moves (best ${game.path.length})\n${location.origin}`;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); toast('Copied'); }
  } catch (e) { if (e.name !== 'AbortError') toast('Could not share'); }
}

// ---------------------------------------------------------------- input

// Squares answer the moment they are touched. Click covers keyboards and screen readers.
for (const type of ['pointerdown', 'click']) $('board').addEventListener(type, e => {
  const c = e.target.closest('.cell');
  if (c && !(type === 'pointerdown' && e.button)) select(+c.dataset.i);
});
const TOOLS = { undo, erase, hint, notes: () => { noting = !noting; drawPanel(); }, next: deal, share };
$('panel').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const { tool, d } = b.dataset;
  if (d) enter(+d); else TOOLS[tool]?.();
  if (tool) $('panel').querySelector(`[data-tool="${tool}"]:not(:disabled)`)?.focus({ preventScroll: true });
});
$('levels').addEventListener('click', e => { const l = e.target.closest('button')?.dataset.level; if (l && l !== state.view) open(l); });
$('daily').addEventListener('click', () => { if (!isDaily()) open('daily'); });
$('status').addEventListener('click', e => { if (e.target.closest('#new')) deal(); });
$('open-themes').addEventListener('click', e => themesSheet(e.currentTarget));
$('open-stats').addEventListener('click', e => statsSheet(e.currentTarget));
$('open-guide').addEventListener('click', e => guideSheet(e.currentTarget));

addEventListener('keydown', e => {
  if (sheet.isOpen || e.altKey) return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) { if (k === 'z') { e.preventDefault(); undo(); } return; }
  if (k >= '1' && k <= '9' && k.length === 1) return enter(+k);
  const step = { arrowup: -9, arrowdown: 9, arrowleft: -1, arrowright: 1 }[k];
  if (step) {
    if (game.result) return;
    e.preventDefault();
    const i = selected < 0 ? 40 : Math.abs(step) === 9 ? (selected + step + 81) % 81 : row(selected) * 9 + (col(selected) + step + 9) % 9;
    select(i); cells[i].focus({ preventScroll: true });
  } else if (k === 'backspace' || k === 'delete' || k === '0') erase();
  else if (k === 'n') { if (!game.result) TOOLS.notes(); }
  else if (k === 'h') hint();
  else if (k === 'z') undo();
  else if (k === 'escape') { selected = -1; lit = 0; drawBoard(); }
});

size = `${innerWidth}x${innerHeight}`;
wear(state.theme);
dropWrong();
done();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
