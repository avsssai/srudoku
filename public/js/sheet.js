// One sheet, driven by one spring. `y` is the pixels still to travel, so it can be caught,
// dragged, flicked away or reversed at any moment without a jump.
const dialog = document.getElementById('sheet'), card = dialog.querySelector('.card'), grab = dialog.querySelector('.grab'), body = document.getElementById('sheet-body');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 719px)');
let y = 0, v = 0, goal = 0, full = 1, frame = 0, last = 0, closing = false;

function paint() {
  const p = Math.max(0, Math.min(1, 1 - y / full));
  dialog.style.setProperty('--p', p);
  if (calm.matches) { card.style.transform = ''; card.style.opacity = p; }
  else if (phone.matches) { card.style.transform = `translateY(${y}px)`; card.style.opacity = ''; }
  else { card.style.transform = `translateY(${y < 0 ? y : 0}px) scale(${0.9 + 0.1 * p})`; card.style.opacity = p; }
}

function run(now) {
  const dt = Math.min((now - last) / 1000, 0.032), w = (Math.PI * 2) / 0.36;
  last = now;
  for (let n = 0; n < 4; n++) { v += (-w * w * (y - goal) - 2 * w * v) * (dt / 4); y += v * (dt / 4); }
  if (Math.abs(y - goal) < 0.5 && Math.abs(v) < 8) { y = goal; v = 0; frame = 0; paint(); if (closing) { closing = false; dialog.close(); } return; }
  paint();
  frame = requestAnimationFrame(run);
}
const go = (to, speed = v) => { goal = to; v = speed; if (!frame) { last = performance.now(); frame = requestAnimationFrame(run); } };

export const sheet = {
  get isOpen() { return dialog.open && !closing; },
  open(title, from, html) {
    document.getElementById('sheet-title').textContent = title;
    body.onclick = null;
    body.innerHTML = html;
    const again = dialog.open;
    closing = false;
    if (!again) dialog.showModal();
    body.scrollTop = 0;
    full = phone.matches ? card.offsetHeight + 24 : 260;
    if (!again) {
      const a = from.getBoundingClientRect(), left = (innerWidth - card.offsetWidth) / 2, top = (innerHeight - card.offsetHeight) / 2;
      card.style.transformOrigin = phone.matches ? '' : `${a.x + a.width / 2 - left}px ${a.y + a.height / 2 - top}px`;
      y = full; v = 0; paint();
    }
    go(0);
    return body;
  },
  close(speed) { if (dialog.open && !closing) { closing = true; go(full, speed); } },
};

document.getElementById('sheet-close').addEventListener('click', () => sheet.close());
dialog.addEventListener('cancel', e => { e.preventDefault(); sheet.close(); });
dialog.addEventListener('click', e => { if (e.target === dialog) sheet.close(); });

let drag = null;
grab.addEventListener('pointerdown', e => {
  if (!phone.matches || e.target.closest('button')) return;
  grab.setPointerCapture(e.pointerId);
  cancelAnimationFrame(frame); frame = 0; closing = false;
  drag = { from: e.clientY - y, seen: [[e.timeStamp, e.clientY]] };
});
grab.addEventListener('pointermove', e => {
  if (!drag) return;
  drag.seen.push([e.timeStamp, e.clientY]);
  if (drag.seen.length > 6) drag.seen.shift();
  const to = e.clientY - drag.from;
  y = to < 0 ? (to * full * 0.55) / (full - 0.55 * to) : to; // rubber-band past the top
  paint();
});
for (const type of ['pointerup', 'pointercancel']) grab.addEventListener(type, e => {
  if (!drag) return;
  const [t, at] = drag.seen[0], speed = e.timeStamp > t ? ((e.clientY - at) / (e.timeStamp - t)) * 1000 : 0;
  drag = null;
  const landing = y + ((speed / 1000) * 0.998) / 0.002;
  if (landing > full / 2) sheet.close(speed); else go(0, speed);
});
