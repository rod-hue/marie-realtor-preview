/* Interactive listing tour engine.
   A listing page defines window.LISTING (see listings/glasshouse/index.html) and loads this file.
   Rooms live in listings/<slug>/rooms/<id>/00.webp..NN.webp (built by tools/build_rooms.py). */
(() => {
const L = window.LISTING, base = L.base || '.';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const roomsBy = Object.fromEntries(L.rooms.map(r => [r.id, r]));
const floorOf = id => L.floors.find(f => f.id === id);
const pad = n => String(n).padStart(2, '0');
const poster = r => `${base}/rooms/${r.id}/poster.webp`;
const frameSrc = (r, i) => `${base}/rooms/${r.id}/${pad(i)}.webp`;

/* ---------- views / tabs ---------- */
const views = { residence: $('#v-res'), floors: $('#v-floors'), arrival: $('#v-arr') };
let view = 'residence', floor = L.floors[L.floors.length - 1].id, sel = null;
function show(v) {
  if (v === view) return;
  const from = view; view = v;
  Object.entries(views).forEach(([k, el]) => el.classList.toggle('on', k === v));
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  const vid = $('#v-res video');
  if (vid) v === 'residence' ? vid.play().catch(() => {}) : vid.pause();
  if (v === 'floors') roofLift(from === 'residence');
  hideCard(); $('.rlist').classList.remove('on');
  history.replaceState(null, '', '#' + v);
}
$$('.tabs button').forEach(b => b.onclick = () => show(b.dataset.v));
$$('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));

/* ---------- floor plans (SVG built from data) ---------- */
const NS = 'http://www.w3.org/2000/svg';
const mk = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };
const scene = $('.scene');
const plates = {};
L.floors.forEach((f, fi) => {
  const plate = document.createElement('div'); plate.className = 'plate intro'; plate.dataset.floor = f.id;
  const root = mk('svg', { viewBox: '0 0 1000 720' });
  const z = f.zoom || 1, svg = mk('g', { transform: `translate(500 360) scale(${z}) translate(-500 -360)` }, root);
  const fp = f.footprint; // [x,y,w,h]
  mk('rect', { x: fp[0] + 20, y: fp[1] + 40, width: fp[2], height: fp[3], rx: 6, class: 'plan-shadow' }, svg);
  (f.outside || []).forEach(o => mk('rect', { x: o[0], y: o[1], width: o[2], height: o[3], rx: 10, class: 'outside' }, svg));
  mk('rect', { x: fp[0], y: fp[1], width: fp[2], height: fp[3], rx: 4, class: 'plan-slab' }, svg);
  L.rooms.filter(r => r.floor === f.id).forEach(r => {
    const g = mk('g', { class: 'room', 'data-room': r.id, tabindex: 0, role: 'button', 'aria-label': `${r.n} ${r.name}` }, svg);
    const [x, y, w, h] = r.rect;
    mk('rect', { x, y, width: w, height: h, class: 'room-shape' + (r.outdoor ? ' out' : '') }, g);
    (r.furn || []).forEach(fu => fu[0] === 'c' ? mk('circle', { cx: fu[1], cy: fu[2], r: fu[3], class: 'furn' }, g) : mk('rect', { x: fu[1], y: fu[2], width: fu[3], height: fu[4], rx: fu[5] || 3, class: 'furn' }, g));
    const t = mk('text', { x: x + 14, y: y + 26, class: 'room-label' }, g); t.textContent = r.short || r.name;
    const cx = r.dot ? r.dot[0] : x + w / 2, cy = r.dot ? r.dot[1] : y + h / 2 + 8;
    const d = mk('g', { class: 'dot', transform: `translate(${cx},${cy})` }, g);
    mk('circle', { r: 22, class: 'p' }, d); mk('circle', { r: 19, class: 'b' }, d);
    mk('text', {}, d).textContent = pad(r.n);
    g.addEventListener('mouseenter', () => { if (matchMedia('(hover:hover)').matches) showCard(r, d); });
    g.addEventListener('mouseleave', hideCard);
    g.addEventListener('click', () => { if (sel === r.id && !matchMedia('(hover:hover)').matches) openRoom(r.id); else selectRoom(r.id); if (matchMedia('(hover:hover)').matches) openRoom(r.id); });
    g.addEventListener('keydown', e => { if (e.key === 'Enter') openRoom(r.id); });
  });
  plate.appendChild(root); scene.appendChild(plate); plates[f.id] = plate;
});
// floor switch
const fs = $('.floors');
fs.innerHTML = '<small>Level</small>' + L.floors.map(f => `<button data-f="${f.id}">${f.label}</button>`).join('');
$$('button', fs).forEach(b => b.onclick = () => setFloor(b.dataset.f));
function setFloor(id, quiet) {
  floor = id; const idx = L.floors.findIndex(f => f.id === id);
  L.floors.forEach((f, i) => { const p = plates[f.id]; p.classList.remove('intro', 'active', 'above', 'below'); p.classList.add(i === idx ? 'active' : i < idx ? 'above' : 'below'); });
  $$('button', fs).forEach(b => b.classList.toggle('on', b.dataset.f === id));
  if (!quiet) { const first = L.rooms.find(r => r.floor === id); selectRoom(first.id); }
  buildList();
}
function roofLift(fromRes) {
  // plates start lifted/tilted, then settle: reads as the roof coming off
  L.floors.forEach(f => { const p = plates[f.id]; p.style.transition = 'none'; p.className = 'plate intro'; });
  void scene.offsetWidth;
  L.floors.forEach(f => plates[f.id].style.transition = '');
  setTimeout(() => setFloor(floor, !!sel), fromRes ? 120 : 30);
}

/* ---------- hover card ---------- */
const hc = $('.hcard');
function showCard(r, dotEl) {
  hc.innerHTML = `<img src="${poster(r)}" alt=""><div><b>${pad(r.n)} · ${r.name}</b><span>${r.desc}</span><em>Click to walk inside</em></div>`;
  const b = dotEl.getBoundingClientRect(), t = $('.tour').getBoundingClientRect();
  let x = b.right - t.left + 14, y = b.top - t.top - 40;
  if (x + 260 > t.width) x = b.left - t.left - 264;
  y = Math.max(70, Math.min(y, t.height - 280));
  hc.style.left = x + 'px'; hc.style.top = y + 'px'; hc.classList.add('on');
}
function hideCard() { hc.classList.remove('on'); }

/* ---------- room bar + list ---------- */
function selectRoom(id) {
  sel = id; const r = roomsBy[id];
  $$('.room').forEach(g => g.classList.toggle('sel', g.dataset.room === id));
  $('.rbar .num').textContent = pad(r.n);
  $('.rbar .lvl').textContent = `${floorOf(r.floor).label} level · Room`;
  $('.rbar .ttl').textContent = r.name;
  $('.rbar .dsc').textContent = r.desc;
  $$('.rlist button').forEach(b => b.classList.toggle('sel', b.dataset.r === id));
}
function buildList() {
  $('.rlist').innerHTML = L.rooms.filter(r => r.floor === floor).map(r => `<button data-r="${r.id}"><img src="${poster(r)}" alt="" loading="lazy"><div><b>${pad(r.n)} · ${r.name}</b><span>${r.desc}</span></div></button>`).join('');
  $$('.rlist button').forEach(b => b.onclick = () => { selectRoom(b.dataset.r); $('.rlist').classList.remove('on'); });
}
$('.rbar .back').onclick = () => $('.rlist').classList.toggle('on');
$('#walk').onclick = () => openRoom(sel);

/* ---------- arrival ---------- */
const arr = $('#v-arr');
L.arrival.spots.forEach((s, i) => {
  const b = document.createElement('button'); b.className = 'spot'; b.style.left = s.x + '%'; b.style.top = s.y + '%'; b.textContent = i + 1; b.setAttribute('aria-label', s.name);
  b.onclick = () => openRoom(s.room); arr.appendChild(b);
});
$('#arr-cards').innerHTML = L.arrival.spots.map((s, i) => `<button class="glass" data-i="${i}"><img src="${poster(roomsBy[s.room])}" alt=""><div><b>${s.name}</b><span>${s.desc}</span></div></button>`).join('');
$$('#arr-cards button').forEach(b => {
  const i = +b.dataset.i;
  b.onmouseenter = () => $$('.spot')[i].classList.add('sel'); b.onmouseleave = () => $$('.spot')[i].classList.remove('sel');
  b.onclick = () => openRoom(L.arrival.spots[i].room);
});
// keep spots pinned to the photo even when object-fit:cover crops it
const arrImg = $('.arr-media img');
const fx = (L.arrival.focus ?? 50) / 100;
arrImg.style.objectPosition = `${fx * 100}% 50%`;
function placeSpots() {
  const box = arrImg.parentElement, W = box.clientWidth, H = box.clientHeight, top = box.offsetTop, iw = arrImg.naturalWidth || 16, ih = arrImg.naturalHeight || 9;
  const k = Math.max(W / iw, H / ih), dw = iw * k, dh = ih * k, ox = (W - dw) * fx, oy = (H - dh) / 2;
  $$('.spot', arr).forEach((b, i) => { const s = L.arrival.spots[i]; b.style.left = (ox + dw * s.x / 100) + 'px'; b.style.top = (top + oy + dh * s.y / 100) + 'px'; });
}
arrImg.complete ? placeSpots() : arrImg.addEventListener('load', placeSpots);
addEventListener('resize', placeSpots);

/* ---------- room viewer: drag to turn ---------- */
const V = $('.viewer'), cv = $('.vstage canvas'), ctx = cv.getContext('2d'), stage = $('.vstage');
let vr = null, frames = [], cur = 0, tgt = 0, dragging = false, lastX = 0, idle = 0, raf = 0, touched = false;
const order = L.rooms.map(r => r.id);
function openRoom(id) {
  const r = roomsBy[id]; vr = r; selectRoom(id); hideCard();
  $('.vfoot .lvl').textContent = `${floorOf(r.floor).label} level · Room ${pad(r.n)}`;
  $('.vfoot h3').textContent = r.name; $('.vfoot p').textContent = r.desc;
  frames = new Array(r.frames); cur = tgt = 0; touched = false; $('.hint').style.opacity = 1;
  let loaded = 0; const bar = $('.vload'); bar.style.opacity = 1; bar.style.width = '0%';
  // load first frame, then the rest in a sweep so dragging works right away
  const seq = [0, ...Array.from({ length: r.frames - 1 }, (_, i) => i + 1)];
  seq.forEach(i => { const im = new Image(); im.decoding = 'async'; im.onload = () => { loaded++; bar.style.width = (loaded / r.frames * 100) + '%'; if (loaded === r.frames) bar.style.opacity = 0; if (i === 0) draw(true); }; im.src = frameSrc(r, i); frames[i] = im; });
  size(); V.classList.add('on'); document.body.style.overflow = 'hidden';
  cancelAnimationFrame(raf); idle = performance.now(); loop();
  history.replaceState(null, '', '#room-' + id);
}
function closeRoom() { V.classList.remove('on'); document.body.style.overflow = ''; cancelAnimationFrame(raf); history.replaceState(null, '', '#' + view); }
function step(d) { const i = (order.indexOf(vr.id) + d + order.length) % order.length; openRoom(order[i]); }
$('.vx').onclick = closeRoom; $('.viewer .bd').onclick = closeRoom;
$('.vnav.l').onclick = () => step(-1); $('.vnav.r').onclick = () => step(1);
addEventListener('keydown', e => {
  if (!V.classList.contains('on')) return;
  if (e.key === 'Escape') closeRoom();
  if (e.key === 'ArrowRight') { tgt = Math.min(vr.frames - 1, tgt + 3); touched = true; }
  if (e.key === 'ArrowLeft') { tgt = Math.max(0, tgt - 3); touched = true; }
});
function size() { const d = Math.min(devicePixelRatio || 1, 2), b = stage.getBoundingClientRect(); cv.width = b.width * d; cv.height = b.height * d; draw(true); }
addEventListener('resize', () => V.classList.contains('on') && size());
let last = -1;
function nearest(i) { for (let k = 0; k < frames.length; k++) { for (const j of [i - k, i + k]) { const f = frames[j]; if (f && f.complete && f.naturalWidth) return f; } } return null; }
function draw(force) {
  const i = Math.round(cur); if (!force && i === last) return;
  const im = nearest(i); if (!im) return;
  const s = Math.max(cv.width / im.naturalWidth, cv.height / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
  ctx.drawImage(im, (cv.width - w) / 2, (cv.height - h) / 2, w, h); last = i;
  const p = vr.frames > 1 ? cur / (vr.frames - 1) : 0, deg = Math.round(p * vr.sweep);
  $('.dial b').textContent = deg + '°'; $('.dial small').textContent = `of ${vr.sweep}° · live view`;
  const a = p * Math.PI * 2 * (vr.sweep / 360) - Math.PI / 2, R = 22;
  $('.dial .wedge').setAttribute('d', `M27 27 L${27 + R * Math.cos(a - .5)} ${27 + R * Math.sin(a - .5)} A${R} ${R} 0 0 1 ${27 + R * Math.cos(a + .5)} ${27 + R * Math.sin(a + .5)} Z`);
}
function loop() {
  const now = performance.now();
  // gentle auto-walk until the visitor grabs it
  if (!dragging && !touched && now - idle > 900) tgt = Math.min(vr.frames - 1, tgt + .12);
  cur += (tgt - cur) * .16; if (Math.abs(tgt - cur) < .01) cur = tgt;
  draw(); raf = requestAnimationFrame(loop);
}
stage.addEventListener('pointerdown', e => { dragging = true; touched = true; lastX = e.clientX; stage.classList.add('drag'); stage.setPointerCapture(e.pointerId); $('.hint').style.opacity = 0; });
stage.addEventListener('pointermove', e => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; tgt = Math.max(0, Math.min(vr.frames - 1, tgt - dx / stage.clientWidth * vr.frames * 1.1)); });
const up = () => { dragging = false; stage.classList.remove('drag'); };
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) { e.preventDefault(); touched = true; $('.hint').style.opacity = 0; tgt = Math.max(0, Math.min(vr.frames - 1, tgt + (e.deltaX || e.deltaY) / 40)); } }, { passive: false });

/* ---------- boot ---------- */
selectRoom(L.rooms.find(r => r.floor === floor).id); buildList();
const h = location.hash.slice(1);
if (h.startsWith('room-') && roomsBy[h.slice(5)]) { show('floors'); setTimeout(() => openRoom(h.slice(5)), 400); }
else if (views[h]) { view = 'residence'; show(h); }
// preload posters for the hover cards
L.rooms.forEach(r => { const i = new Image(); i.src = poster(r); });
})();
