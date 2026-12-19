/* صفحهٔ بازی دیوار (کوریدور). وضعیت از سرور می آید (game_club/divar.py)؛ این صفحه فقط نشان می دهد،
   حرکت و دیوار را می فرستد و پیش از فرستادن، جای مجاز دیوار را با همان قواعد (divar-engine.js) نشان می دهد.
   صفحه طوری چرخانده می شود که هر کس خودش را پایین ببیند؛ رنگ من همیشه آبی است. */
(() => {
const { FD, store, S, setSound, icon, sheet, toast, sfx, haptic, sleep, errText, face } = GC;
const $ = id => document.getElementById(id);
const E = DVEngine;
// رنگ ها نسبت به من: من آبی، نفر بعد (چپ) سبز، روبه رو قرمز، راست زرد
const COLORS = [{ pc: '#4C8DFF', pd: '#2B62D6' }, { pc: '#2FC584', pd: '#1E8A5E' }, { pc: '#FF5A6A', pd: '#C93447' }, { pc: '#FFC531', pd: '#C98A00' }];
const ROT = { 0: 0, 1: 3, 2: 2, 3: 1 };          // چند بار ۹۰ درجهٔ ساعتگرد تا ضلع من پایین بیاید
const watchMid = GC.watchId();
let WATCH = false;
let mid = watchMid || store.get('dmid', null), me = '0', snap = null, since = 0, busy = false, acting = false, pollT = null, overShown = false;
let N = 9, rot = 0, built = '', deadlineAt = 0, readyAt = 0, turnMs = 25000, warned = false, flash = null, lastTurn = null;
const vpos = {};               // جای نمایش هر مهره (مختصات سرور)
let vwalls = [];               // دیوارهای نمایش (مختصات سرور) [o, r, c, صاحب]
const els = { pawns: {}, walls: {} };
const G = () => snap && snap.game;
const isMe = c => c === me && !WATCH;
const nameOf = c => isMe(c) ? 'تو' : (G() && G().players[c] ? G().players[c].name : 'حریف');
const nameH = c => isMe(c) ? 'تو' : (G() && G().players[c] ? GC.uname(G().players[c].name) : 'حریف');   // برای innerHTML
const colorOf = c => COLORS[((+c) - (+me) + 4) % 4];
const wkey = (o, r, c) => o + r + ',' + c;

/* ---------- چرخش صفحه (سرور ↔ نمایش) ---------- */
function cellV([r, c]) { let a = r, b = c; for (let i = 0; i < rot; i++) [a, b] = [b, N - 1 - a]; return [a, b]; }
function wallV(o, r, c) { for (let i = 0; i < rot; i++) [o, r, c] = [o === 'h' ? 'v' : 'h', c, N - 2 - r]; return [o, r, c]; }
function wallB(o, r, c) { for (let i = 0; i < (4 - rot) % 4; i++) [o, r, c] = [o === 'h' ? 'v' : 'h', c, N - 2 - r]; return [o, r, c]; }

// Project onto the top plane of the stones in the baked orthographic board.
// All moving objects share the same origin, including their transparent margins.
const board = $('board'), pieces = $('pieces'), ghost = $('ghost'), moves = $('moves');
const dx = 40.5, dy = dx * Math.cos(28 * Math.PI / 180);
const faceX = c => 210 + (c - (N - 1) / 2) * dx;
const faceY = r => 195 + (r - (N - 1) / 2) * dy;
const tr = (x, y) => 'translate3d(' + x + 'px,' + y + 'px,0)';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const slots = Array.from(document.querySelectorAll('#tray .slot'));
const keyOf = s => 'bgry'[(+s - +me + 4) % 4];
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const wallDepth = (o, r) => 10 + 10 * r + (o === 'h' ? 6 : 7);
let dotsKey = '', positionKey = '', selected = '', candidate = null, drag = null, frame = 0;
const checks = new Map();
let layoutKey = '';
function fit() {
  const { x, y, width, height } = $('arena').getBoundingClientRect();
  const key = [x, y, width, height].join(',');
  if (layoutKey === key || !width || !height) return;
  layoutKey = key;
  cancelPlacement();
  const compact = height / width < 1.88;
  $('stage').classList.toggle('compact', compact);
  $('stage').style.setProperty('--zoom', Math.min(width / 420, height / (compact ? 756 : 864)));
  chat.place();
}
function sprite(cls) {
  const el = document.createElement('i');
  el.className = 'sprite ' + cls;
  el.setAttribute('aria-hidden', 'true');
  pieces.appendChild(el);
  return el;
}
function locate(el, x, y, z) {
  el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.zIndex = z;
}
function build() {
  const g = G(), sig = [N, rot, g.order.join(), g.star, me, WATCH].join('|');
  if (sig === built) return;
  built = sig; dotsKey = '';
  cancelPlacement();
  pieces.querySelectorAll(':scope > .sprite').forEach(el => el.remove());
  els.walls = {}; els.pawns = {}; els.shadows = {};
  board.classList.toggle('star', g.star);
  board.classList.toggle('four', g.n === 4);
  board.setAttribute('aria-label', 'صفحهٔ دیوار ' + FD(N) + ' در ' + FD(N));
  pieces.style.transform = 'scale(' + 9 / N + ')';
  for (const w of vwalls) addWall(w, false);
  for (const s of g.order) {
    els.shadows[s] = sprite('sb');
    els.pawns[s] = sprite('dv-pawn p' + keyOf(s) + (isMe(s) ? ' me' : ''));
    placePawn(s);
  }
}
function addWall(w, anim) {
  const k = wkey(...w), [o, r, c] = wallV(...w);
  const cls = o + keyOf(w[3] == null ? me : w[3]);
  if (els.walls[k]) {
    if (!els.walls[k].classList.contains(cls)) els.walls[k].className = 'sprite dv-wall ' + cls;
    return;
  }
  const el = els.walls[k] = sprite('dv-wall ' + cls);
  locate(el, faceX(c + .5), faceY(r + .5), wallDepth(o, r));
  if (anim && el.animate && !reduceMotion.matches)
    el.animate([{ transform: 'translateY(-4px)' }, { transform: 'translateY(.45px)' }, { transform: 'none' }], { duration: 155, easing: 'ease-out' });
}
function placePawn(s, from) {
  const el = els.pawns[s], shade = els.shadows[s], p = vpos[s];
  if (!el || !p) return;
  const [r, c] = cellV(p), x = faceX(c), y = faceY(r);
  locate(el, x, y, 13 + 10 * r);
  locate(shade, x, y, 2);
  if (!from || !el.animate || reduceMotion.matches) return;
  const [i, j] = cellV(from), a = faceX(j) - x, b = faceY(i) - y;
  if (!a && !b) return;
  const jump = Math.abs(i - r) + Math.abs(j - c) > 1;
  const timing = { duration: jump ? 390 : 320, easing: 'cubic-bezier(.29,0,.31,1)' };
  const arc = [0, .75, 1, .5, 0];
  const frames = [1, .75, .45, .17, 0];
  el.animate(frames.map((f, n) => ({ transform: tr(a * f, b * f - arc[n] * (jump ? 21 : 10)) })), timing);
  shade.animate(frames.map((f, n) => ({ transform: tr(a * f + arc[n] * 4, b * f + arc[n] * 2), opacity: 1 - arc[n] * .43 })), timing);
}
function myTurnNow() {
  const g = G();
  return !!(g && !WATCH && !g.over && g.turn === me && !busy && !acting &&
    Date.now() >= readyAt - 250 && (!deadlineAt || Date.now() < deadlineAt));
}
function renderDots() {
  const g = G(), show = myTurnNow() && g.moves;
  const key = show ? JSON.stringify([show, N, rot]) : '';
  if (dotsKey === key) return;
  dotsKey = key; moves.textContent = '';
  if (!show) return;
  for (const m of show) {
    const [r, c] = cellV(m), d = document.createElement('button');
    d.className = 'target dv-dot';
    d.setAttribute('aria-label', 'حرکت به ردیف ' + FD(r + 1) + ' و ستون ' + FD(c + 1));
    locate(d, faceX(c), faceY(r), 1);
    d.onclick = () => doMove(m);
    moves.appendChild(d);
  }
}
const badge='<svg viewBox="0 0 20 16"><rect x="1" y="1" width="8.3" height="6" rx="1.15"/><rect x="10.7" y="1" width="8.3" height="6" rx="1.15"/><rect x="0" y="8.5" width="4.3" height="6" rx="1.1"/><rect x="5.75" y="8.5" width="8.5" height="6" rx="1.1"/><rect x="15.7" y="8.5" width="4.3" height="6" rx="1.1"/></svg>';
let playersKey = '';
function renderPlayers(g) {
  const key = JSON.stringify([g.turn, g.over, me, g.order.map(s => {
    const p = g.players[s]; return [p.name, p.pic, p.av, p.pid, p.bot, p.walls, p.out];
  })]);
  if (key === playersKey) return;
  playersKey = key;
  const four = g.n === 4;
  $('players').classList.toggle('four', four);
  const card = s => {
    const p = g.players[s], col = colorOf(s), you = s === me;
    const cls = 'side ' + keyOf(s) + (you ? ' you' : '') + (p.out ? ' out' : '') + (g.turn === s && !g.over ? ' on' : '');
    const name = p.name || (isMe(s) ? 'خودت' : 'حریف');
    return `<div class="${cls}" data-seat="${s}" style="--pc:${col.pc};--pd:${col.pd}">
      ${face(p, col.pc, 'dv-face')}<div class="meta">${GC.uname(name)}
      <small>${badge}${FD(p.walls)} دیوار</small></div></div>`;
  };
  const seats = g.order.slice().sort((a,b) => (+a - +me + 4) % 4 - (+b - +me + 4) % 4);
  $('mine').innerHTML = card(seats[0]) + (four ? card(seats[3]) : '');
  $('others').innerHTML = card(seats[four ? 2 : 1]) + (four ? card(seats[1]) : '');
}
function renderStatus(g) {
  const title = g.over ? 'پایان بازی' : !g.turn ? '…' : isMe(g.turn) ? 'نوبت توئه' : 'نوبت ' + nameOf(g.turn);
  put($('status'), title);
  $('status').style.color = !g.turn || isMe(g.turn) ? '' : colorOf(g.turn).pc;
  let hint = 'خونهٔ روشن رو لمس کن یا دیوار رو بکش';
  const warning = flash && Date.now() < flash.until;
  if (g.over) hint = 'بازی تموم شد';
  else if (warning) hint = flash.t;
  else if (WATCH) hint = 'در حال تماشای بازی';
  else if (!isMe(g.turn)) hint = g.star ? 'هدف، ستارهٔ وسط تخته‌ست' : 'هدف تو لبهٔ آبی بالای تخته‌ست';
  else if (candidate) hint = candidate.ok ? (drag ? 'برای گذاشتن دیوار، رها کن' : 'برای ثبت، دوباره همین‌جا بزن') : 'اینجا نمی‌شه دیوار گذاشت';
  else if (drag) hint = 'دیوار رو به شیار بین خونه‌ها بکش';
  else if (selected) hint = 'روی شیار بزن یا با زدن دوبارهٔ دکمه لغو کن';
  else if (acting) hint = 'در حال ثبت حرکت…';
  else if (!g.players[me].walls) hint = 'دیواری نمونده، روی خونهٔ روشن بزن';
  put($('hint'), hint);
  $('hint').classList.toggle('warn', !!(warning && flash.warn || candidate && !candidate.ok));
}
function flashMsg(t, warn) {
  flash = { t, warn, until: Date.now() + 2200 };
  if (G()) renderStatus(G());
  setTimeout(() => { if (G()) renderStatus(G()); }, 2250);
}
function renderTray(g) {
  $('help').disabled = g.over;
  $('quickBtn').disabled = $('chatBtn').disabled = WATCH || g.over;
  const enabled = myTurnNow() && g.players[me].walls > 0;
  for (const slot of slots) slot.disabled = !enabled;
  if (!enabled && (selected || drag)) cancelPlacement();
}
let readyTimer = 0;
function renderAll(g) {
  readyAt = g._at + (g.ready_ms || 0);
  const d = g.deadline_ms ? g._at + g.deadline_ms : 0;
  if (!d || g.turn !== lastTurn || Math.abs(d - deadlineAt) > 700) { deadlineAt = d; warned = false; }
  turnMs = g.turn_ms || 25000;
  const key = JSON.stringify([g.turn, g.seq, g.walls, g.order.map(s => g.players[s].pos)]);
  if (positionKey !== key) { positionKey = key; checks.clear(); cancelPlacement(); }
  for (const s of g.order) els.pawns[s].classList.toggle('out', !!g.players[s].out);
  renderPlayers(g); renderStatus(g); renderTray(g); renderDots();
  put($('mode'), FD(g.n) + ' نفره');
  put($('variant'), g.star ? 'ستاره' : 'کلاسیک');
  if (g.turn !== lastTurn) {
    lastTurn = g.turn;
    if (isMe(g.turn) && !g.over) { sfx.turn(); haptic('light'); }
  }
  tickTimer();
  clearTimeout(readyTimer);
  if (Date.now() < readyAt - 250)
    readyTimer = setTimeout(() => { if (G() === g) { renderDots(); renderTray(g); renderStatus(g); } }, readyAt - Date.now() - 228);
}
function tickTimer() {
  const g = G(); if (!g || document.hidden) return;
  const left = Math.max(0, deadlineAt - Date.now()), fr = Math.min(1, left / turnMs);
  put($('secs'), g.over ? '✓' : deadlineAt ? FD(Math.min(Math.ceil(turnMs / 1000), Math.ceil(left / 1000))) : '…');
  put($('unit'), g.over ? 'پایان' : deadlineAt ? 'ثانیه' : 'ربات');
  $('arc').setAttribute('stroke-dasharray', (172.16 * fr).toFixed(2) + ' 175');
  $('arc').setAttribute('stroke', fr > .25 ? '#ffcd56' : '#ff705d');
  if (deadlineAt && isMe(g.turn) && !g.over && fr < .25 && !warned) { warned = true; sfx.tick(); haptic('warning'); }
  if (deadlineAt && !left && isMe(g.turn)) { renderTray(g); renderDots(); }
}
setInterval(tickTimer, 250);

/* ---------- رویدادها ---------- */
async function play(e) {
  const g = G();
  if (e.t === 'move') {
    const from = vpos[e.c];
    const moved = !from || from[0] !== e.to[0] || from[1] !== e.to[1];
    vpos[e.c] = e.to; placePawn(e.c, from);
    if (moved) sfx.step();
    if (e.jump) haptic('light');
    await sleep(isMe(e.c) ? 120 : 330); return;
  }
  if (e.t === 'wall') {
    if (!vwalls.some(w => wkey(w[0], w[1], w[2]) === wkey(...e.w))) { vwalls.push([...e.w, e.c]); addWall([...e.w, e.c], true); sfx.enter(); }
    if (!isMe(e.c)) flashMsg(`${nameOf(e.c)} دیوار گذاشت`);
    await sleep(isMe(e.c) ? 120 : 300); return;
  }
  if (e.t === 'timeout') { if (WATCH) return; flashMsg(isMe(e.c) ? 'وقتت تموم شد و یه قدم جات برداشتیم' : `${nameOf(e.c)} دیر کرد`, true); return; }
  if (e.t === 'leave' && !isMe(e.c)) { toast(`${nameOf(e.c)} ${e.why === 'timeout' ? 'غایب بود' : 'بازیو ول کرد و رفت'}${g && g.n === 4 ? ' و ربات جاش بازی می‌کنه' : ''}`); return; }
  if (e.t === 'win') { const el = els.pawns[e.c]; if (el) el.classList.add('win'); }
}
function syncFrom(g) {
  for (const s of g.order) { const p = g.players[s].pos; if (!vpos[s] || vpos[s][0] !== p[0] || vpos[s][1] !== p[1]) { vpos[s] = p; placePawn(s); } }
  const keys = new Set(g.walls.map(w => wkey(w[0], w[1], w[2])));
  for (const k of Object.keys(els.walls)) if (!keys.has(k)) { els.walls[k].remove(); delete els.walls[k]; }
  vwalls = g.walls.map(w => w.slice());
  for (const w of vwalls) addWall(w, false);
}

/* ---------- حرکت و دیوار من ---------- */
async function doMove(m) {
  if (!myTurnNow() || selected || drag) return;
  const prev = vpos[me];
  vpos[me] = m; placePawn(me, prev); sfx.step();
  const ok = await act(() => GC.divar.move(mid, m[0], m[1], since));
  if (!ok) { vpos[me] = prev; placePawn(me); }
}
async function doWall(o, r, c) {
  const b = wallB(o, r, c), k = wkey(...b);
  vwalls.push([...b, me]); addWall([...b, me], true); sfx.enter(); haptic('light');
  const ok = await act(() => GC.divar.wall(mid, b[0], b[1], b[2], since));
  if (!ok) { vwalls = vwalls.filter(w => wkey(w[0], w[1], w[2]) !== k); if (els.walls[k]) { els.walls[k].remove(); delete els.walls[k]; } }
}
// برای نمایش جای مجاز: وضعیت فعلی با مختصات سرور
function engineState() {
  const g = G();
  return { size: N, star: g.star, order: g.order, players: Object.fromEntries(g.order.map(s => [s, { pos: vpos[s] || g.players[s].pos }])), walls: vwalls };
}
// Both tap-to-select and drag use server coordinates for validation.
// Only new intersections require path checks. The cache lasts one position.
function checkWall(o, r, c) {
  const k = wkey(o, r, c);
  if (!checks.has(k)) checks.set(k, !E.wallError(engineState(), ...wallB(o, r, c)));
  return checks.get(k);
}
function showPlacement() {
  board.classList.toggle('active', !!(drag || selected));
  for (const slot of slots) {
    slot.setAttribute('aria-pressed', String(slot.dataset.axis === selected));
    slot.classList.toggle('dragging', !!drag && drag.slot === slot);
  }
  if (!candidate && !drag) ghost.className = '';
  if (G()) renderStatus(G());
}
function cancelPlacement() {
  cancelAnimationFrame(frame); frame = 0;
  const d = drag;
  drag = null; candidate = null; selected = '';
  if (d && d.slot.hasPointerCapture(d.id)) d.slot.releasePointerCapture(d.id);
  showPlacement();
}
function choose(o) {
  const off = selected === o;
  cancelPlacement();
  if (off || !myTurnNow()) return;
  selected = o; flash = null; showPlacement(); haptic('select');
}
function snapTo(o, r, c) {
  if (candidate && candidate.r === r && candidate.c === c && candidate.o === o) return;
  const ok = checkWall(o, r, c);
  candidate = { o, r, c, ok };
  ghost.className = 'visible snap ' + o + (ok ? '' : ' reject');
  ghost.style.transform = tr(faceX(c + .5), faceY(r + .5));
  renderStatus(G());
}
function submitWall() {
  const p = candidate;
  cancelPlacement();
  if (!p || !myTurnNow()) return;
  if (!p.ok || !checkWall(p.o, p.r, p.c)) {
    sfx.error(); flashMsg('اینجا نمی‌شه دیوار گذاشت', true); return;
  }
  doWall(p.o, p.r, p.c);
}
function pointerPoint(e, rect, lift) {
  const scale = 420 / rect.width;
  return { x: (e.clientX - rect.left) * scale, y: (e.clientY - rect.top) * scale - lift * N / 9 };
}
function target(x, y) {
  const r = Math.round((y - 195) / dy + (N - 2) / 2), c = Math.round((x - 210) / dx + (N - 2) / 2);
  return r >= 0 && c >= 0 && r < N - 1 && c < N - 1 ? [r, c] : null;
}
function paintDrag() {
  frame = 0;
  if (!drag || !drag.moved) return;
  const { x, y } = drag.point;
  // Two pixels of hysteresis prevent jitter between neighboring slots.
  if (candidate && Math.abs(x - faceX(candidate.c + .5)) < dx / 2 + 2 &&
      Math.abs(y - faceY(candidate.r + .5)) < dy / 2 + 2) return;
  const cell = target(x, y);
  if (cell) return snapTo(drag.o, ...cell);
  if (candidate) { candidate = null; renderStatus(G()); }
  ghost.className = 'visible ' + drag.o;
  ghost.style.transform = tr(x, y);
}
function updateDrag(e) {
  if (!drag || drag.id !== e.pointerId) return;
  drag.point = pointerPoint(e, drag.rect, drag.lift);
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) {
    selected = ''; drag.moved = true; showPlacement();
  }
  if (drag.moved && !frame) frame = requestAnimationFrame(paintDrag);
}
for (const slot of slots) {
  const o = slot.dataset.axis;
  slot.addEventListener('pointerdown', e => {
    if (!myTurnNow() || slot.disabled || drag || !e.isPrimary || e.button !== 0) return;
    e.preventDefault(); flash = null; candidate = null; ghost.className = '';
    drag = { id: e.pointerId, slot, o, moved: false, x: e.clientX, y: e.clientY,
      rect: pieces.getBoundingClientRect(), lift: e.pointerType === 'touch' ? 34 : 0 };
    slot.setPointerCapture(e.pointerId);
  });
  slot.addEventListener('pointermove', updateDrag);
  slot.addEventListener('pointerup', e => {
    if (!drag || drag.id !== e.pointerId) return;
    updateDrag(e); cancelAnimationFrame(frame); paintDrag();
    if (drag.moved) submitWall(); else choose(o);
  });
  for (const type of ['pointercancel', 'lostpointercapture'])
    slot.addEventListener(type, e => { if (drag && e.pointerId === drag.id) cancelPlacement(); });
  slot.onclick = e => {
    if (e.detail !== 0 || drag) return;
    if (selected === o && candidate) submitWall(); else choose(o);
  };
  slot.addEventListener('keydown', e => {
    if (!e.key.startsWith('Arrow') || drag || !myTurnNow()) return;
    e.preventDefault();
    if (selected !== o) choose(o);
    const middle = Math.floor((N - 2) / 2), clamp = n => Math.max(0, Math.min(N - 2, n));
    const r = candidate ? candidate.r : middle, c = candidate ? candidate.c : middle;
    snapTo(o, clamp(r + (e.key === 'ArrowDown') - (e.key === 'ArrowUp')), clamp(c + (e.key === 'ArrowRight') - (e.key === 'ArrowLeft')));
  });
}
board.addEventListener('click', e => {
  if (drag || !selected || !myTurnNow()) return;
  const p = pointerPoint(e, pieces.getBoundingClientRect(), 0);
  const cell = target(p.x, p.y);
  if (!cell) return cancelPlacement();
  if (candidate && cell[0] === candidate.r && cell[1] === candidate.c) submitWall();
  else snapTo(selected, ...cell);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') cancelPlacement(); });
document.addEventListener('pointerdown', e => {
  if (selected && !e.target.closest('#board,#tray')) cancelPlacement();
}, true);

/* ---------- گفتگو: نوار پایین و پیام های شناور مثل بیلیارد (tchat.js) ---------- */
const QUICK = ['سلام!', 'خوش‌بازی!', 'عجب دیواری!', 'راهمو بستی 😅', 'زود باش', 'یه دست دیگه؟'];
const chat = TChat.init({
  btn: $('chatBtn'), badge: $('chatBadge'), quickBtn: $('quickBtn'), quick: QUICK,
  rest: () => innerHeight - $('chatbar').getBoundingClientRect().top, face: m => face(m, colorOf(m.color).pc),
  canSend: () => mid && !WATCH && G() && !G().over && !overShown,
  send: async text => {
    await GC.divar.chat(mid, text);
    // بعد از تأیید ارسال، اگر خواندن گفتگو قطع شد، همگام‌سازی بعدی پیام را می‌گیرد.
    try {
      const next = await GC.divar.match(mid, since, chat.last());
      return overShown ? [] : next.chat;
    } catch { return []; }
  },
  onNew: () => sfx.tap(), onError: e => { sfx.error(); toast(errText(e)); },
});
const chatIn = (list, quiet) => chat.add(list, quiet);

/* ---------- همگام سازی با سرور ---------- */
async function apply(next, anim = true) {
  if (next && next.chat && !overShown && next.status !== 'over' && next.status !== 'cancelled') chatIn(next.chat);
  if (next && next.status === 'cancelled') return cancelled();
  if (!next || !next.game) return;
  if (G() && next.game.seq < since) return;
  next.game._at = Date.now();   // زمان رسیدن پاسخ: مهلت و «آماده» از همین لحظه حساب می شوند، نه بعد از انیمیشن
  busy = true;
  try {
    const first = !snap;
    snap = Object.assign({}, snap || {}, next);
    const g = next.game;
    N = g.size; rot = WATCH ? 0 : ROT[me] || 0;
    if (first) { for (const s of g.order) vpos[s] = g.players[s].pos; vwalls = g.walls.map(w => w.slice()); }
    build();
    const evs = (g.events || []).filter(e => e.seq > since).sort((a, b) => a.seq - b.seq);
    for (const e of evs) { if (anim) await play(e); since = e.seq; }
    since = Math.max(since, g.seq);
    syncFrom(g);
    if (g.over && g.winner && els.pawns[g.winner]) els.pawns[g.winner].classList.add('win');
  } finally { busy = false; }
  renderAll(G());
  if (next.status === 'over' && !overShown) { overShown = true; chat.end(); setTimeout(() => over(next), 900); }
}
function pollMs() { const g = G(); if (!g || g.over) return 1500; return g.turn && g.turn !== me ? 700 : 1500; }
let requestId = 0;
async function poll() {
  clearTimeout(pollT);
  if (document.hidden || overShown) return;
  if (!busy && !acting) {
    const request = ++requestId;
    try {
      const next = await GC.divar.match(mid, since, chat.last());
      if (request === requestId && !acting && !overShown) await apply(next);
    } catch (e) { if (request === requestId && e.code === 'not_found') return noMatch(); }
  }
  clearTimeout(pollT);
  if (!overShown) pollT = setTimeout(poll, pollMs());
}
async function act(fn) {
  if (acting) return false;
  requestId++;
  acting = true; renderDots(); renderTray(G());
  try { const res = await fn(); acting = false; await apply(res); return true; }
  catch (e) { acting = false; sfx.error(); haptic('error'); toast(errText(e)); if (G()) renderAll(G()); return false; }
  finally { acting = false; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) cancelPlacement(); else if (snap && !overShown) poll(); });

/* ---------- پایان، خروج ---------- */
const TROPHY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';
function over(v) {
  const g = v.game;
  if (WATCH) { sfx.win(); return GC.watchOver('divar', 'بازی تموم شد', g.winner == null ? 'بازی بی برنده بسته شد' : `${nameH(g.winner)} اول رسید و برد`); }
  const r = v.result || {}, won = !!r.won;
  GC.guardClose(false); store.set('dmid', null);
  won ? (sfx.win(), haptic('success')) : (sfx.lose(), haptic('warning'));
  const secs = Math.max(0, Math.round(Date.now() / 1000 - g.started)), st = g.stats || { moves: 0, walls: 0 };
  const ended = g.winner == null, left = g.n === 2 && Object.values(g.players).some(p => !p.me && p.out);
  sheet(`<div class="dv-res">
      <span class="ic${won ? '' : ' lost'}">${TROPHY}</span>
      <h2>${ended ? 'بازی تموم شد' : won ? (left ? 'حریف رفت و تو بردی!' : 'اول رسیدی و بردی!') : `${nameH(g.winner)} زودتر رسید`}</h2>
      ${v.cfg.mode === 'free' ? `<p>${won ? 'بازی دوستانه بود و جام و سکه نداشت ولی دمت گرم' : 'بازی دوستانه بود و چیزی از دست ندادی'}</p>` : GC.rankResult(v, ended)}
      <div class="facts"><div><b>${FD(st.moves)}</b><span>قدم</span></div><div><b>${FD(st.walls)}</b><span>دیوار گذاشتی</span></div><div><b>${FD(Math.floor(secs / 60))}:${FD(String(secs % 60).padStart(2, '0'))}</b><span>مدت بازی</span></div></div>
    </div>
    <a class="btn btn-block" href="divar-lobby.html">یه دست دیگه</a>
    <a class="btn btn-light btn-block" href="index.html">خونه</a>`, { center: true, dismiss: false });
  GC.refreshMe().catch(() => {});
}
function cancelled() {
  if (overShown) return;
  overShown = true;
  if (WATCH) { GC.watchOver('divar', 'این بازی بسته شد', 'بازی قبل از اینکه تموم شه بسته شد'); return; }
  chat.end(); GC.guardClose(false); store.set('dmid', null); GC.refreshMe().catch(() => {});
  sheet(`<div class="dlg" role="alertdialog" aria-labelledby="dT" aria-describedby="dD"><span class="dlg-ic">${icon('table')}</span>
      <h2 id="dT">این بازی بسته شد</h2><p id="dD">پشتیبانی این بازیو بست و جام کسی کم نشد</p>
      <div class="dlg-acts"><a class="btn" href="divar-lobby.html">بازی تازه</a><a class="btn btn-light" href="index.html">خونه</a></div></div>`, { center: true, dismiss: false });
}
function noMatch() {
  if (watchMid) { GC.watchOver('divar', 'این بازیو نمی‌شه دید', 'بازی یا تموم شده یا هنوز شروع نشده'); return; }
  store.set('dmid', null);
  sheet(`<div class="dlg" role="alertdialog" aria-labelledby="dT" aria-describedby="dD"><span class="dlg-ic">${icon('table')}</span>
      <h2 id="dT">بازی‌ای پیدا نشد</h2><p id="dD">این بازی یا تموم شده یا هنوز تو هیچ بازی‌ای نیستی</p>
      <div class="dlg-acts"><a class="btn" href="divar-lobby.html">شروع بازی</a><a class="btn btn-light" href="index.html">خونه</a></div></div>`, { center: true, dismiss: false });
}
function askExit() {
  if (document.body.classList.contains('tc-open') || $('quickBtn').getAttribute('aria-expanded') === 'true') { chat.close(); return; }
  if (selected || drag) { cancelPlacement(); return; }
  const dismiss = document.querySelector('.scrim [data-close],.gt-card [data-a=skip],.gt-card [data-a=end]');
  if (dismiss) { dismiss.click(); return; }
  if (!snap || snap.status === 'over' || WATCH) { location.href = 'index.html'; return; }
  const stake = snap.cfg.mode !== 'free', four = G() && G().n === 4;
  const sh = sheet(`<div class="dlg" role="alertdialog" aria-labelledby="dT" aria-describedby="dD">
      <span class="dlg-ic warn">${icon('exit')}</span>
      <h2 id="dT">می‌خوای بری؟</h2>
      <p id="dD">${four ? 'بری یعنی باختی و ربات تا آخر جات بازی می‌کنه' : 'بری یعنی همین بازیو باختی و حریف می‌بره'}</p>
      <div class="dlg-note">${stake ? 'بازی رتبه‌ایه و رفتنت یعنی باخت و کم شدن جام' : 'بازی دوستانه‌ست و چیزی از دست نمی‌دی'}</div>
      <div class="dlg-acts"><button class="btn" data-close>ادامهٔ بازی</button><button class="btn btn-danger-soft" id="leave">${icon('exit')}خروج</button></div>
      <button class="btn btn-light btn-block dlg-home" id="home">${icon('home')}فعلاً برو خونه بازی سر جاش می‌مونه</button>
      <p class="dlg-fine">بازی تو صفحهٔ خونه می‌مونه و با یه لمس برمی‌گردی<br>تا نیستی وقت هر نوبتت که تموم شه یه قدم به جات برداشته می‌شه${stake ? '<br>تو بازی رتبه‌ای سه نوبت غیبت پشت‌سرهم یعنی باخت' : ''}</p>
    </div>`, { center: true });
  sh.querySelector('#home').onclick = () => { GC.guardClose(false); location.href = 'index.html'; };
  sh.querySelector('#leave').onclick = async () => {
    const leave = sh.querySelector('#leave'); leave.disabled = true;
    try { await GC.divar.leave(mid); } catch (e) { leave.disabled = false; toast(errText(e)); return; }
    GC.guardClose(false); store.set('dmid', null); location.href = 'index.html';
  };
}
$('exit').onclick = askExit;
GC.back(askExit);
DVThemes.apply();
$('look').onclick = () => {
  const sh = sheet(GC.sheetHead('طرح میز') + DVThemes.picker());
  sh.addEventListener('click', e => {
    if (!DVThemes.select(e)) return;
    GC.close(); sfx.tap(); haptic('light');
  });
};
const sndBtn = $('snd');
const syncSnd = () => { sndBtn.innerHTML = icon(S.sound ? 'soundOn' : 'soundOff'); sndBtn.setAttribute('aria-pressed', String(!!S.sound)); sndBtn.setAttribute('aria-label', S.sound ? 'خاموش کردن صدا' : 'روشن کردن صدا'); };
sndBtn.onclick = () => { setSound(!S.sound); syncSnd(); };
syncSnd();
fit();
GC.onFit(fit);   // فقط وقتی اندازهٔ صفحه واقعا عوض شد؛ باز شدن کیبورد گفتگو بازی را دوباره نمی چیند

/* ---------- شروع ---------- */
async function start() {
  GC.portrait(true);
  let first;
  try { first = await GC.divar.match(mid, 0, 0); }
  catch (e) { return e.code === 'not_found' ? noMatch() : (toast(errText(e)), setTimeout(start, 2500)); }
  WATCH = !!first.watch;
  if (first.status === 'lobby') { if (watchMid) return noMatch(); location.href = 'divar-lobby.html'; return; }
  if (first.status === 'cancelled') return cancelled();
  mid = first.id; me = WATCH ? (first.game ? first.game.order[0] : '0') : first.me;
  // تماشاگر چیزی نمی نویسد: جای نوار پیام، برچسب «در حال تماشا»
  if (WATCH) { GC.watchPill(); $('quickBtn').hidden = true; } else store.set('dmid', mid);
  if (first.cfg.mode !== 'free' && first.status === 'playing') GC.guardClose(true);
  chatIn(first.chat, true);
  since = first.game ? first.game.seq : 0;
  await apply(first, false); fit();
  poll();
}
start();

/* ---------- آموزش بار اول (نوبتت که برسد و وقت کم شود، کنار می رود) ---------- */
function tour() {
  const pawn = () => $('board').querySelector('.dv-pawn.me');
  const walls = () => { const g = G(); return g && g.players[me] ? g.players[me].walls : 10; };
  return {
    id: 'divar', name: 'دیوار', color: '#4C8DFF', ink: '#fff', help: 'help.html#hDivar',
    intro: 'یه مسابقهٔ فکری 🧠 زودتر از بقیه برس اون‌ور صفحه و با دیوار راه حریفو دراز کن',
    ready: () => !!(G() && !WATCH && !G().over && pawn() && !selected && !drag && !document.body.classList.contains('tc-open') && $('quickBtn').getAttribute('aria-expanded') !== 'true'),
    turn: () => ({ mine: !!(G() && G().turn === me && !G().over), left: deadlineAt ? deadlineAt - Date.now() : null }),
    steps: [
      { el: pawn, title: 'مهرهٔ تو آبیه', text: () => G().star ? 'از پایین صفحه شروع می‌کنی. زودتر از بقیه به ستارهٔ وسط برس.' : 'تو همیشه از <b>پایین صفحه</b> شروع می‌کنی و باید زودتر از بقیه برسی به <b>ضلع روبه‌رو</b><br>لبهٔ مقصد هر کی به رنگ خودشه', pad: 12, round: 999 },
      { el: '#board', title: 'یه قدم برو', text: 'نوبتت که شد بزن رو یکی از <b>خونه‌های روشن</b> کنار مهره‌ت تا یه خونه بری<br>اگه مهرهٔ کسی درست کنارت باشه از روش می‌پری', hand: 'tap', at: [0.5, 0.82] },
      { el: '#tray', title: 'یا دیوار بذار', text: () => `به جای قدم یه دیوار <b>افقی یا عمودی</b> رو بکش روی شیار و رها کن، یا جهت رو انتخاب کن و دو بار روی یک شیار بزن<br>${FD(walls())} تا دیوار داری پس حساب‌شده خرجشون کن!`, hand: { type: 'drag', from: [0.3, 0.5], to: [0.45, -2.2] } },
      { el: '#board', title: 'قانون دیوار', text: 'هر دیوار <b>دو تا خونه</b> رو می‌پوشونه و دیگه برداشته نمی‌شه<br>دیوارا رو هم نمی‌افتن و <b>نباید راه کسیو کامل ببندن</b> و جای غیرمجاز قرمز می‌شه' },
      { el: '#players', title: 'نوبت و وقت', text: 'زمان باقی‌مونده وسط بازیکن‌هاست<br>وقتت تموم بشه یه قدم تو کوتاه‌ترین راه خودکار برات برداشته می‌شه' },
      { el: '#chatbar', title: 'با بقیه حرف بزن', text: 'پیام سریع یا یه متن کوتاه بفرست' },
    ],
  };
}
GCTour.auto(tour());
$('help').onclick = () => {
  if (WATCH) return sheet(GC.sheetHead('راهنمای تماشا') + '<p>هر بازیکن در نوبتش یا مهره را حرکت می‌دهد یا یک دیوار می‌گذارد. هدف بازی کلاسیک لبهٔ مقابل و هدف ستاره، مرکز تخته است.</p>');
  GCTour.start(tour());
};
})();
