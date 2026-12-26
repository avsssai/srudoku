// Small bursts in each theme's own material. The canvas only runs while something is flying.
const canvas = document.getElementById('fx'), ctx = canvas.getContext('2d');
const SHAPES = {
  petal: c => { c.moveTo(0, -1); c.bezierCurveTo(1.2, -0.6, 0.8, 0.8, 0, 1); c.bezierCurveTo(-0.8, 0.8, -1.2, -0.6, 0, -1); },
  star: c => { for (let n = 0; n < 8; n++) { const a = (n * Math.PI) / 4, r = n & 1 ? 0.35 : 1.2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } },
  tile: c => { c.moveTo(0, -1); c.lineTo(1, 0); c.lineTo(0, 1); c.lineTo(-1, 0); },
  drop: c => { c.moveTo(0, -1.3); c.bezierCurveTo(1.4, 0.3, 0.8, 1, 0, 1); c.bezierCurveTo(-0.8, 1, -1.4, 0.3, 0, -1.3); },
  dot: c => c.arc(0, 0, 0.9, 0, 7),
  block: c => c.rect(-0.9, -0.9, 1.8, 1.8),
};
let bits = [], frame = 0, last = 0;

export function burst(x, y, n, colors, shape) {
  for (let k = 0; k < n && bits.length < 260; k++) {
    const a = Math.random() * Math.PI * 2, v = (90 + Math.random() * 260) * (n > 40 ? 2 : 1);
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, a, spin: (Math.random() - 0.5) * 9, r: 4 + Math.random() * (n > 40 ? 8 : 5), life: 0, end: 0.7 + Math.random() * (n > 40 ? 1.4 : 0.5), color: colors[(Math.random() * colors.length) | 0], shape: SHAPES[shape] });
  }
  if (frame) return;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  last = performance.now();
  frame = requestAnimationFrame(step);
}

function step(now) {
  const dt = Math.min((now - last) / 1000, 0.05), dpr = canvas.width / innerWidth, drag = Math.exp(-2.6 * dt);
  last = now;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  bits = bits.filter(b => (b.life += dt) < b.end);
  for (const b of bits) {
    b.vx *= drag; b.vy = b.vy * drag + 420 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt;
    const s = b.r * dpr, c = Math.cos(b.a) * s, n = Math.sin(b.a) * s;
    ctx.setTransform(c, n, -n, c, b.x * dpr, b.y * dpr);
    ctx.globalAlpha = Math.min(1, (b.end - b.life) * 4);
    ctx.fillStyle = b.color;
    ctx.beginPath(); b.shape(ctx); ctx.fill();
  }
  frame = bits.length ? requestAnimationFrame(step) : 0;
}
