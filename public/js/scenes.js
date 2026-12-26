// The six worlds. Each scene is drawn to fit the exact window, so nothing is stretched
// and the interesting parts always land around the board.

export const THEMES = [
  { id: 'blossom', name: 'Blossom', bar: '#f7a9b8', bits: ['#ffd9e2', '#ff9db8', '#fff4f4'], shape: 'petal' },
  { id: 'moonlight', name: 'Moonlight', bar: '#0b1033', bits: ['#ffe9ad', '#fff7dc', '#b9c4ff'], shape: 'star' },
  { id: 'azulejo', name: 'Azulejo', bar: '#1c4a9e', bits: ['#1c4a9e', '#f4b92f', '#9cc4ee'], shape: 'tile' },
  { id: 'citrus', name: 'Citrus', bar: '#ffb81f', bits: ['#ff7a1a', '#ffe14d', '#8ccf3f', '#ff6b6b'], shape: 'drop' },
  { id: 'riso', name: 'Riso', bar: '#f2f0e8', bits: ['#ff48a5', '#2450c8', '#ffdf1f'], shape: 'dot' },
  { id: 'pop', name: 'Pop', bar: '#8f6bff', bits: ['#ff5fa8', '#ffe03a', '#3ee08f', '#111111'], shape: 'block' },
];

let count = 0;
const TAU = Math.PI * 2;
const f = n => Math.round(n * 10) / 10;
const rng = s => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// `mark` is the centre of the wordmark, so the moon can rise behind it.
export function scene(id, w, h, live = true, mark = { x: w * 0.72, y: h * 0.24 }) {
  const uid = `s${++count}`;
  return `<svg viewBox="0 0 ${f(w)} ${f(h)}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${DRAW[id](w, h, uid, live, mark)}</svg>`;
}

function ridge(w, h, base, height, steps, r, fill) {
  let d = `M0 ${f(h)}V${f(base)}`, x = 0, y = base;
  for (let n = 1; n <= steps; n++) {
    const nx = (w * n) / steps, ny = base - height * (0.15 + r() * 0.85) * (n % 2 ? 1 : 0.35);
    d += `C${f(x + (nx - x) * 0.5)} ${f(y)} ${f(x + (nx - x) * 0.5)} ${f(ny)} ${f(nx)} ${f(ny)}`;
    x = nx; y = ny;
  }
  return `<path d="${d}V${f(h)}Z" fill="${fill}"/>`;
}

const DRAW = {
  blossom(w, h, u, live, mark) {
    const r = rng(11), s = Math.min(w, h), k = Math.max(0.42, Math.min(1.25, s / 760));
    let wood = '', flowers = '';
    const wide = w > h, near = (x, y) => Math.abs(x - mark.x) < (wide ? 215 : 74) && Math.abs(y - mark.y) < (wide ? 74 : 34);
    const flower = (x, y, size) => {
      if (live && near(x, y)) return;
      flowers += `<use href="#${u}${r() < 0.3 ? 'b' : r() < 0.55 ? 'c' : 'a'}" transform="translate(${f(x)} ${f(y)}) rotate(${f(r() * 360)}) scale(${f(size * 10) / 10})"/>`;
    };
    const grow = (x, y, angle, length, thick, depth) => {
      const bend = (r() - 0.5) * 0.7, x2 = x + Math.cos(angle) * length, y2 = y + Math.sin(angle) * length;
      if (live && near(x2, y2)) return;
      const mx = (x + x2) / 2 + Math.cos(angle + 1.57) * length * bend * 0.4, my = (y + y2) / 2 + Math.sin(angle + 1.57) * length * bend * 0.4;
      wood += `<path d="M${f(x)} ${f(y)}Q${f(mx)} ${f(my)} ${f(x2)} ${f(y2)}" stroke-width="${f(thick)}"/>`;
      if (depth < 3) for (let n = 0; n < 7 - depth; n++)
        flower(x2 + (r() - 0.5) * 62 * k, y2 + (r() - 0.5) * 62 * k, k * (0.75 + r() * 0.75));
      if (!depth) return;
      const forks = depth > 2 ? 3 : 2;
      for (let n = 0; n < forks; n++)
        grow(x2, y2, angle + (n - (forks - 1) / 2) * 0.62 + (r() - 0.5) * 0.35, length * (0.66 + r() * 0.2), thick * 0.62, depth - 1);
    };
    grow(w + 12, wide ? -h * 0.03 : h * 0.15, Math.PI * (wide ? 1.01 : 0.98), s * 0.25, 17 * k, 4);
    grow(-12, h * 0.93, -Math.PI * 0.2, s * 0.2, 14 * k, 4);
    let petals = '';
    if (live) for (let n = 0; n < 14; n++)
      petals += `<g class="fall" style="--x:${f(r() * w)}px;--d:${f(-r() * 22)}s;--t:${f(15 + r() * 12)}s;--w:${f(40 + r() * 90)}px;--h:${f(h + 60)}px"><path d="M0 0C9 -11 21 -7 21 2C16 9 5 9 0 0Z" fill="${r() < 0.5 ? '#fff' : '#ffc4d3'}" transform="scale(${f(0.6 + r() * 0.6)})"/></g>`;
    const petal = 'M0 -2C-13 -9 -13 -25 -4 -27L0 -23L4 -27C13 -25 13 -9 0 -2Z';
    const bloom = (id, fill, core) => `<g id="${u}${id}">${[0, 72, 144, 216, 288].map(a => `<path d="${petal}" fill="${fill}" transform="rotate(${a})"/>`).join('')}${[0, 72, 144, 216, 288].map(a => `<path d="M0 -3V-11" stroke="${core}" stroke-width="1.4" transform="rotate(${a + 36})"/><circle cy="-12" r="1.7" fill="${core}" transform="rotate(${a + 36})"/>`).join('')}<circle r="3.4" fill="${core}"/></g>`;
    return `<defs>${bloom('a', '#fff1f3', '#e0527f')}${bloom('b', '#ffb3c8', '#b52a5e')}${bloom('c', '#ffd5df', '#d13f70')}
      <linearGradient id="${u}g" x2="0" y2="1"><stop stop-color="#f58fae"/><stop offset=".42" stop-color="#ffbfb4"/><stop offset=".75" stop-color="#ffe0c2"/></linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#${u}g)"/>
      <circle cx="${f(mark.x)}" cy="${f(mark.y + s * 0.06)}" r="${f(s * (w > h ? 0.3 : 0.27))}" fill="#fff3dc"/>
      ${ridge(w, h, h * 0.8, h * 0.2, 6, r, '#f0a0ae')}${ridge(w, h, h * 0.88, h * 0.17, 5, r, '#cf7596')}${ridge(w, h, h * 0.98, h * 0.16, 7, r, '#9a4a77')}
      <g fill="none" stroke="#54243f" stroke-linecap="round">${wood}</g>${flowers}${petals}`;
  },

  moonlight(w, h, u, live, mark) {
    const r = rng(5), s = Math.min(w, h), wide = w > h;
    const mr = s * (wide ? 0.32 : 0.29), mx = mark.x + (wide ? mr * 0.12 : 0), my = mark.y + mr * (wide ? 0.3 : 0.12);
    let stars = '', trees = '', flies = '', glints = '';
    for (let n = 0; n < Math.min(240, (w * h) / 3600); n++)
      stars += `<circle cx="${f(r() * w)}" cy="${f(r() * h * 0.75)}" r="${f(0.5 + r() * r() * 1.8)}" opacity="${f(0.35 + r() * 0.65)}"/>`;
    const horizon = h * 0.86;
    for (let x = -10; x < w + 20; x += s * (0.022 + r() * 0.03)) {
      const t = s * (0.05 + r() * 0.1) * (0.55 + Math.abs(x / w - 0.5) * 1.5), b = horizon + 4;
      let d = `M${f(x)} ${f(b - t)}`;
      for (let n = 1; n <= 4; n++) d += `L${f(x + t * 0.075 * n)} ${f(b - t + (t * n) / 4)}L${f(x + t * 0.04 * n)} ${f(b - t + (t * n) / 4 - t * 0.02)}`;
      for (let n = 4; n >= 1; n--) d += `L${f(x - t * 0.04 * n)} ${f(b - t + (t * n) / 4 - t * 0.02)}L${f(x - t * 0.075 * n)} ${f(b - t + (t * n) / 4)}`;
      trees += d + 'Z';
    }
    for (let n = 0; n < 16; n++) {
      const y = horizon + (h - horizon) * (0.1 + n * 0.058), l = mr * (0.25 + r() * 0.75) * (1 - n * 0.03);
      glints += `<path d="M${f(mx - l + (r() - 0.5) * 30)} ${f(y)}h${f(l * 2)}"/>`;
    }
    if (live) for (let n = 0; n < 16; n++)
      flies += `<circle class="fly" cx="${f(r() * w)}" cy="${f(h * (0.66 + r() * 0.3))}" r="${f(1.6 + r() * 1.8)}" style="--d:${f(-r() * 9)}s;--t:${f(6 + r() * 6)}s"/>`;
    const crater = (a, d, q) => `<circle cx="${f(mx + Math.cos(a) * mr * d)}" cy="${f(my + Math.sin(a) * mr * d)}" r="${f(mr * q)}"/>`;
    return `<defs><linearGradient id="${u}g" x2="0" y2="1"><stop stop-color="#080c2b"/><stop offset=".5" stop-color="#232a6b"/><stop offset=".86" stop-color="#7a5aa6"/></linearGradient>
      <radialGradient id="${u}h"><stop offset=".3" stop-color="#ffeec2" stop-opacity=".55"/><stop offset="1" stop-color="#ffeec2" stop-opacity="0"/></radialGradient>
      <radialGradient id="${u}m" cx=".36" cy=".34" r=".8"><stop stop-color="#fffaf0"/><stop offset=".6" stop-color="#ffe9b8"/><stop offset="1" stop-color="#eebf83"/></radialGradient></defs>
      <rect width="100%" height="100%" fill="url(#${u}g)"/><g fill="#fff">${stars}</g>
      <circle cx="${f(mx)}" cy="${f(my)}" r="${f(mr * 2.1)}" fill="url(#${u}h)"/><circle cx="${f(mx)}" cy="${f(my)}" r="${f(mr)}" fill="url(#${u}m)"/>
      <g fill="#dcae78" opacity=".34">${crater(2.4, 0.5, 0.2)}${crater(0.6, 0.55, 0.13)}${crater(4.6, 0.62, 0.15)}${crater(1.5, 0.72, 0.09)}${crater(3.5, 0.78, 0.08)}${crater(5.6, 0.36, 0.1)}</g>
      ${ridge(w, h, horizon - h * 0.02, h * 0.16, 6, r, '#4b3f88')}${ridge(w, h, horizon, h * 0.09, 8, r, '#2c2a68')}
      <rect y="${f(horizon)}" width="100%" height="${f(h - horizon + 1)}" fill="#141946"/><path d="${trees}" fill="#0c1038"/>
      <g stroke="#ffe3a6" stroke-width="2" stroke-linecap="round" opacity=".5">${glints}</g><g fill="#ffe98f">${flies}</g>`;
  },

  azulejo(w, h, u) {
    const t = Math.max(26, Math.min(148, Math.min(w, h) / 4.4)), c = '#1c4a9e', l = '#9cc4ee', y = '#f4b92f';
    const leaf = 'M50 50C42 40 40 26 50 12C60 26 58 40 50 50Z', slim = 'M50 50C46 38 47 28 50 20C53 28 54 38 50 50Z';
    const around = (d, fill, start = 0) => [0, 90, 180, 270].map(a => `<path d="${d}" fill="${fill}" transform="rotate(${a + start} 50 50)"/>`).join('');
    const corner = [[0, 0], [100, 0], [0, 100], [100, 100]].map(([a, b]) =>
      `<circle cx="${a}" cy="${b}" r="33" fill="${c}"/><circle cx="${a}" cy="${b}" r="27.5" fill="#f7fbff"/><circle cx="${a}" cy="${b}" r="23" fill="${l}"/><circle cx="${a}" cy="${b}" r="14" fill="${c}"/><circle cx="${a}" cy="${b}" r="7" fill="${y}"/>`).join('');
    return `<defs><linearGradient id="${u}s" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b2a66" stop-opacity=".12"/></linearGradient>
      <pattern id="${u}p" width="${f(t)}" height="${f(t)}" patternUnits="userSpaceOnUse" x="${f((w % t) / 2)}" y="${f((h % t) / 2)}"><g transform="scale(${t / 100})">
      <rect width="100" height="100" fill="#f7fbff"/>${corner}${around(leaf, c, 0)}${around(leaf, c, 45)}${around(slim, l, 0)}${around(slim, y, 45)}
      <circle cx="50" cy="50" r="8" fill="${y}" stroke="${c}" stroke-width="3"/>${around('M50 1L56 7L50 13L44 7Z', c)}
      <rect width="100" height="100" fill="url(#${u}s)"/><path d="M0 0H100M0 0V100" stroke="#c4d3e6" stroke-width="2.4"/></g></pattern></defs>
      <rect width="100%" height="100%" fill="url(#${u}p)"/>`;
  },

  citrus(w, h, u) {
    const s = Math.min(w, h), wide = w > h;
    const slice = (x, y, q, rind, flesh, dark, turn, n = 10) => {
      let seg = '';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m = (a + b) / 2, p = (g, d) => `${f(Math.cos(g) * d)} ${f(Math.sin(g) * d)}`;
        seg += `<path d="M${p(m, 13)}L${p(a + 0.09, 76)}Q${p(m, 90)} ${p(b - 0.09, 76)}Z" stroke="${flesh}" stroke-width="7" stroke-linejoin="round"/>`;
        seg += `<path d="M${p(m - 0.1, 40)}L${p(m - 0.12, 66)}M${p(m + 0.08, 30)}L${p(m + 0.11, 55)}" stroke="${dark}" stroke-width="3" stroke-linecap="round" opacity=".55"/>`;
      }
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${turn}) scale(${q / 100})"><circle r="100" fill="${rind}"/><circle r="91" fill="#fff6df"/><g fill="${flesh}">${seg}</g></g>`;
    };
    const leaf = (x, y, q, turn, fill = '#2f8f4e') => `<g transform="translate(${f(x)} ${f(y)}) rotate(${turn}) scale(${q / 100})"><path d="M0 0C25 -48 90 -52 140 0C90 42 28 40 0 0Z" fill="${fill}"/><path d="M4 0C45 -8 90 -8 128 -1M42 -5L62 -26M74 -7L94 -25M48 -4L68 17M80 -5L99 12" fill="none" stroke="#bfe3a0" stroke-width="3.5" stroke-linecap="round"/></g>`;
    const seeds = Array.from({ length: 26 }, (_, n) => {
      const r = rng(n + 90), x = r() * w, y = r() * h;
      return `<path d="M0 -7C5 -3 5 5 0 7C-5 5 -5 -3 0 -7Z" fill="#fff0b8" transform="translate(${f(x)} ${f(y)}) rotate(${f(r() * 360)}) scale(${f(s / 700 + 0.3)})"/>`;
    }).join('');
    const O = ['#ff7a12', '#ff9a2b', '#ffc061'], G = ['#ff8f5c', '#ff5f6d', '#ff9aa0'], L = ['#4f9e2f', '#a5d84f', '#d9f29a'], Y = ['#f7cf00', '#ffe34d', '#fff3a0'];
    const parts = wide ? [
      leaf(w * 0.93, h * 0.36, s * 0.24, 160), leaf(w * 0.05, h * 0.68, s * 0.22, -40), leaf(w * 0.6, h * 0.98, s * 0.2, -25, '#4aa85a'),
      slice(w * 0.98, h * 0.08, s * 0.4, ...O, 12), slice(w * 0.02, h * 0.98, s * 0.42, ...G, 40, 12), slice(w * 0.01, h * 0.14, s * 0.24, ...L, 5, 9),
      slice(w * 0.96, h * 0.9, s * 0.3, ...Y, 22, 9), slice(w * 0.57, h * 1.02, s * 0.15, ...L, 60, 8), slice(w * 0.57, h * -0.01, s * 0.14, ...G, 0, 9),
    ] : [
      leaf(w * 0.8, h * 0.17, s * 0.24, 150), leaf(w * 0.1, h * 0.83, s * 0.3, -30),
      slice(w * 0.96, h * 0.03, s * 0.42, ...O, 12), slice(w * 0.02, h * 0.99, s * 0.5, ...G, 40, 12), slice(w * 0.02, h * 0.13, s * 0.26, ...L, 5, 9),
      slice(w * 0.97, h * 0.92, s * 0.36, ...Y, 22, 9),
    ];
    return `<rect width="100%" height="100%" fill="#ffbe2b"/>${seeds}${parts.join('')}`;
  },

  riso(w, h, u) {
    const s = Math.min(w, h), wide = w > h, pink = '#ff48a5', blue = '#2450c8', yellow = '#ffdf1f';
    const cx = w * (wide ? 0.76 : 0.66), cy = h * (wide ? 0.34 : 0.15), q = s * (wide ? 0.38 : 0.4), g = Math.max(3, s / 95);
    let tone = '', waves = '';
    for (let y = -q; y < q; y += g) for (let x = -q; x < q; x += g) {
      const px = x + ((Math.round(y / g) & 1) * g) / 2;
      if (px * px + y * y > q * q) continue;
      const size = g * 0.62 * Math.max(0, (y + q * 0.7) / (q * 1.7));
      if (size > 0.35) tone += `M${f(cx + px - size)} ${f(cy + y)}a${f(size)} ${f(size)} 0 1 0 ${f(size * 2)} 0a${f(size)} ${f(size)} 0 1 0 ${f(-size * 2)} 0`;
    }
    const a = s * (wide ? 0.13 : 0.17);
    for (let n = 0, y = h * (wide ? 0.72 : 0.78); y < h + a; y += a * 0.5, n++) for (let x = (n & 1 ? 0 : a) - a; x < w + a * 2; x += a * 2)
      waves += `<g transform="translate(${f(x)} ${f(y)})"><circle r="${f(a)}" fill="#f4f1e8"/>${[1, 0.74, 0.48, 0.22].map(m => `<circle r="${f(a * m - 3)}" fill="none" stroke="${blue}" stroke-width="${f(a * 0.12)}"/>`).join('')}</g>`;
    const palm = (x, y, q2, turn, fill) => {
      let d = '';
      for (let n = -5; n <= 5; n++) { const t = n * 0.27 - 1.57, l = 100 - Math.abs(n) * 5; d += `M0 0Q${f(Math.cos(t - 0.09) * l * 0.6)} ${f(Math.sin(t - 0.09) * l * 0.6)} ${f(Math.cos(t) * l)} ${f(Math.sin(t) * l)}Q${f(Math.cos(t + 0.12) * l * 0.55)} ${f(Math.sin(t + 0.12) * l * 0.55)} 0 0Z`; }
      return `<path d="${d}M-2 0L2 0L4 120L-4 120Z" fill="${fill}" transform="translate(${f(x)} ${f(y)}) rotate(${turn}) scale(${f(q2 / 10) / 10})"/>`;
    };
    return `<rect width="100%" height="100%" fill="#f4f1e8"/>${waves}<g style="mix-blend-mode:multiply">
      <circle cx="${f(cx - q * 0.75)}" cy="${f(cy + q * 0.6)}" r="${f(q * 0.72)}" fill="${yellow}"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(q)}" fill="${pink}"/></g>
      <path d="${tone}" fill="${blue}" style="mix-blend-mode:multiply"/>
      <g style="mix-blend-mode:multiply">${palm(w * 0.02, h * (wide ? 0.62 : 0.72), s * 0.46, 28, pink)}${palm(w * 0.045, h * (wide ? 0.6 : 0.7), s * 0.46, 34, yellow)}${palm(w * 0.99, h * 0.86, s * 0.44, -30, blue)}${palm(w * 0.96, h * 0.88, s * 0.44, -22, pink)}${palm(w * 0.03, h * 0.06, s * 0.3, 140, blue)}</g>`;
  },

  pop(w, h, u) {
    const s = Math.min(w, h), wide = w > h, st = Math.max(1.5, s / 150), drop = st * 2.4;
    const put = (d, x, y, q, turn, fill) => {
      const p = `<path d="${d}" stroke="#111" stroke-width="${f((st * 100) / q)}" stroke-linejoin="round"`, k = q / 100;
      return `<g transform="translate(${f(x + drop)} ${f(y + drop)}) rotate(${turn}) scale(${k})">${p} fill="#111"/></g><g transform="translate(${f(x)} ${f(y)}) rotate(${turn}) scale(${k})">${p} fill="${fill}"/></g>`;
    };
    const star = Array.from({ length: 24 }, (_, n) => { const a = (n / 24) * TAU, q = n & 1 ? 74 : 100; return `${n ? 'L' : 'M'}${f(Math.cos(a) * q)} ${f(Math.sin(a) * q)}`; }).join('') + 'Z';
    const flower = Array.from({ length: 6 }, (_, n) => { const a = (n / 6) * TAU, b = ((n + 1) / 6) * TAU; return `${n ? '' : `M${f(Math.cos(a) * 58)} ${f(Math.sin(a) * 58)}`}A34 34 0 1 1 ${f(Math.cos(b) * 58)} ${f(Math.sin(b) * 58)}`; }).join('') + 'Z';
    const bolt = 'M12 -100L-58 14L-10 14L-24 100L58 -22L8 -22L40 -100Z', heart = 'M0 88C-110 10 -92 -78 -40 -78C-14 -78 0 -56 0 -44C0 -56 14 -78 40 -78C92 -78 110 10 0 88Z';
    const wave = 'M-100 6L-60 -44L-20 6L20 -44L60 6L100 -44V-4L60 46L20 -4L-20 46L-60 -4L-100 46Z', arch = 'M-80 80V0A80 80 0 0 1 80 0V80H30V0A30 30 0 0 0 -30 0V80Z';
    const face = (x, y, q) => `<g transform="translate(${f(x)} ${f(y)}) scale(${q / 100})" fill="none" stroke="#111" stroke-width="9" stroke-linecap="round"><path d="M-18 -16v12M18 -16v12M-24 14Q0 38 24 14"/></g>`;
    const cells = Math.max(10, s / 26);
    const P = '#ff5fa8', Y = '#ffe03a', G = '#3ee08f', O = '#ff7a2f', B = '#5cc8ff';
    const parts = wide ? [
      put(star, w * 0.95, h * 0.12, s * 0.27, 8, Y), put(flower, w * 0.03, h * 0.88, s * 0.3, 10, P), face(w * 0.035, h * 0.88, s * 0.3), put(arch, w * 0.02, h * 0.22, s * 0.2, 24, O),
      put(heart, w * 0.96, h * 0.84, s * 0.2, 14, P), put(bolt, w * 0.585, h * 0.93, s * 0.13, 16, Y), put(wave, w * 0.6, h * 0.05, s * 0.16, -14, G), put(wave, w * 0.97, h * 0.5, s * 0.15, 78, B),
    ] : [
      put(star, w * 0.94, h * 0.07, s * 0.36, 8, Y), put(arch, w * 0.02, h * 0.12, s * 0.24, 24, O), put(flower, w * 0.06, h * 0.93, s * 0.34, 10, P), face(w * 0.06, h * 0.93, s * 0.34),
      put(heart, w * 0.93, h * 0.94, s * 0.24, 14, G), put(wave, w * 0.52, h * 0.965, s * 0.18, -10, B),
    ];
    return `<defs><pattern id="${u}d" width="${f(cells)}" height="${f(cells)}" patternUnits="userSpaceOnUse"><circle cx="${f(cells / 2)}" cy="${f(cells / 2)}" r="${f(cells * 0.09)}" fill="#111" opacity=".45"/></pattern></defs>
      <rect width="100%" height="100%" fill="#8f6bff"/><rect width="100%" height="100%" fill="url(#${u}d)"/>${parts.join('')}`;
  },
};
