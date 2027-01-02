{
const $ = (id) => document.getElementById(id), room = $('room'), canvas = $('pet'), bubble = $('bubble');
const wait = (ms) => new Promise(r => setTimeout(r, ms)), rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let pet, body = 'neutral', busy = false, asleep = false, sound = true, lastTouch = 0;

/* ---------- what is remembered between visits ---------- */
const SITE = (() => { try { return parent !== window ? parent.petHouse || null : null; } catch { return null; } })();      // inside the website: real IkroCoins and a saved state; null on the test page
const KEY = 'pet4-' + FACE.id, PHOTOS = SITE && `pet-photos-${SITE.user}-${FACE.id}`, AWAY = 10 * 3600e3;
const save = Object.assign({ name: '', coins: 60, weight: 30, last: Date.now(), need: { hunger: 70, clean: 70, energy: 70, fun: 70 } }, SITE ? SITE.start() : (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
if (SITE) { try { save.album = JSON.parse(localStorage.getItem(PHOTOS)) || []; } catch { save.album = []; } }
const need = save.need, clamp = (v) => Math.max(0, Math.min(100, v));
let missed = false;                                   // true after 10 hours away: sad until the student comforts the pet
const keep = () => { if (!missed) save.last = Date.now(); if (SITE) { const { coins, own, accs, things, suit, name, album, ...rest } = save; SITE.save(rest); try { localStorage.setItem(PHOTOS, JSON.stringify(album)); } catch {} return; } try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
// every purchase goes through here. On the website the server takes the IkroCoins first; only then the thing is given
let paying = false; async function pay(id, p) {
  if (paying) return false; if (save.coins < p) return false; if (!SITE) { save.coins -= p; return true; }
  paying = true; try { save.coins = await SITE.buy(id); return true; } catch (e) { toast(String(e.message || 'Something went wrong. Try again.').replace(/[<>]/g, ''), 'neutral'); return false; } finally { paying = false; }
}
function cameBack(ms) {
  const h = ms / 3600e3; if (h < .5) return;
  need.hunger = clamp(need.hunger - h * 3); need.fun = clamp(need.fun - h * 4); need.energy = clamp(need.energy + h * 5); need.clean = clamp(need.clean - h); save.weight = Math.max(25, save.weight - h * .6);
  if (ms >= AWAY) missed = true;
}

/* ---------- sound ---------- */
let ac, out, fxOut; const clips = {}, packs = {}, lips = {};
function audio() { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); fxOut = ac.createGain(); fxOut.connect(out); out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); return ac; }
function tone(f0, f1, dur, vol = .12, delay = 0, type = 'sine') {
  if (!sound || !ac) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(fxOut); o.start(t); o.stop(t + dur + .02);
}
function noise(dur, freq, vol, delay = 0, flat = false) {
  if (!sound || !ac) return null; const b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) { const u = i / d.length; d[i] = (Math.random() * 2 - 1) * (flat ? Math.min(1, u * 12, (1 - u) * 12) : Math.sin(Math.PI * u)); }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .9; g.gain.value = vol;
  s.connect(f).connect(g).connect(fxOut); s.start(ac.currentTime + delay); return s;
}
const thud = () => tone(240, 150, .07, .035), pop = () => tone(420, 900, .09, .08), munch = () => { noise(.06, 1500, .5); noise(.07, 700, .5, .05); }, splat = () => { noise(.18, 420, .9); tone(240, 90, .16, .14); }, ding = () => { tone(880, 880, .12, .08); tone(1320, 1320, .18, .08, .09); };
const VOICES = FACE.voices; let voiceSet = VOICES[0];
async function clip(line) {
  const set = voiceSet, id = set + '/' + line;
  if (clips[id] !== undefined) return clips[id];
  try { packs[set] ||= Promise.all([fetch('voice/' + set + '.json').then(r => r.json())]).then(p => p[0]); const [mp3, ...move] = (await packs[set])[line]; lips[id] = move; clips[id] = await audio().decodeAudioData(Uint8Array.from(atob(mp3), c => c.charCodeAt(0)).buffer); } catch { clips[id] = null; }
  return clips[id];
}
let speech = 0, src = null, warm = false, speaking = false;
// the very first sound: wait until the speakers really run, or the lips of the first line follow a clock that still jumps
async function ready() { if (warm) return; const from = performance.now(); let n = 0; while (n < 6 && performance.now() - from < 900) { await wait(40); const o = ac.getOutputTimestamp?.(); n = ac.state === 'running' && (!o || o.contextTime > 0) ? n + 1 : 0; } warm = true; }
async function say(id) {
  const me = ++speech, text = LINES[id]; if (src) { try { src.stop(); } catch {} src = null; }
  bubble.textContent = text; bubble.classList.add('on'); speaking = true;
  const buf = sound && ac ? await clip(id) : null; if (buf) await ready(); if (me !== speech) return; pet.talking = true;
  if (buf) {                                   // the lips follow a track made from the recording itself
    const s = ac.createBufferSource(), [M, V] = lips[voiceSet + '/' + id] || ['', '']; s.buffer = buf; s.connect(out); const t0 = ac.currentTime + .03; s.start(t0); src = s; const q = fxOut.gain; q.cancelScheduledValues(0); q.setTargetAtTime(.25, ac.currentTime, .03); s.onended = () => { if (src === s || !src) q.setTargetAtTime(1, ac.currentTime, .15); };      // other sounds step back while the pet speaks
    // the exact moment that is coming out of the speakers now, plus the 35 ms that the lips need to move
    const heard = () => { const o = ac.getOutputTimestamp?.(); return (o && o.performanceTime > 0 ? o.contextTime + (performance.now() - o.performanceTime) / 1000 : ac.currentTime - (ac.outputLatency || ac.baseLatency || 0)) + .035; };
    window.petSpeech = { id, t0, heard, buf };
    for (let k; (k = (heard() - t0) * 50) < M.length && me === speech;) { const f = Math.max(0, k), n = Math.floor(f), a = +M[n] || 0, b = +M[n + 1] || 0; pet.to.mouth = (a + (b - a) * (f - n)) / 9; pet.to.wide = ((+V[n] || 4) - 4) / 4; pet.beat = a / 9; await new Promise(requestAnimationFrame); }
  } else {                                     // no recording: open and close once per syllable
    for (const w of text.split(/\s+/)) { for (let i = 0, n = Math.max(1, (w.match(/[aeiouy]+/gi) || []).length); i < n && me === speech; i++) { pet.to.mouth = rnd(.55, 1); await wait(85); pet.to.mouth = 0; await wait(75); } if (/[.!?,]$/.test(w)) await wait(150); }
  }
  if (me !== speech) return; pet.beat = 0; pet.to.mouth = pet.to.wide = 0; await wait(140); if (me !== speech) return; pet.talking = speaking = false; await wait(550); if (me === speech) bubble.classList.remove('on');
}

function hush() { speech++; if (src) { try { src.stop(); } catch {} src = null; } speaking = pet.talking = false; pet.to.mouth = pet.to.wide = 0; bubble.classList.remove('on'); }      // food is at her lips: she stops talking and opens her mouth

/* ---------- places ---------- */
// y: where the feet stand, s: size of the pet, both as parts of the picture's height
const PLACES = { living: ['Living room', .91, .70], kitchen: ['Kitchen', .93, .80], bath: ['Bathroom', .90, .70], bedroom: ['Bedroom', .93, .68], garden: ['Garden', .785, .56], sea: ['The sea', .93, .62], samarkand: ['Samarkand', .93, .62], london: ['London', .93, .62], snow: ['Snowy mountains', .93, .62] };
const TRIPS = { sea: 40, samarkand: 30, london: 60, snow: 50 }, away = (p = place) => p in TRIPS; for (const k in TRIPS) FACE.light[k] = { ...FACE.light.garden, mul: { sea: [1, .99, .96], samarkand: [1, .94, .86], london: [.99, .98, .97], snow: [.96, .98, 1] }[k] };
let place = 'living', spot = null;
let cam = .5;                                          // on a narrow screen only a part of the room is seen: 0 is its left end, 1 its right end
const extra = () => 1344 * Math.max(room.clientWidth / 1344, room.clientHeight / 756) - room.clientWidth, camFor = (u) => { const e = extra(); return e < 2 ? .5 : Math.max(0, Math.min(1, (u * (e + room.clientWidth) - room.clientWidth / 2) / e)); };
const flat = (u, v) => { const W = room.clientWidth, H = room.clientHeight, k = Math.max(W / 1344, H / 756); return { x: u * 1344 * k - (1344 * k - W) * cam, y: H - (1 - v) * 756 * k, k: 756 * k }; };
let lens = [1, .5, .5];                                // the camera: how close it is, and the point it looks at
const at = (u, v) => { const p = flat(u, v), z = lens[0]; if (z === 1) return p; const o = flat(lens[1], lens[2]); return { x: o.x + (p.x - o.x) * z, y: o.y + (p.y - o.y) * z, k: p.k * z }; };
async function zoomTo(z, u = lens[1], v = lens[2], ms = 620) { const a = lens[0], u0 = a === 1 ? u : lens[1], v0 = a === 1 ? v : lens[2], t0 = performance.now(); for (let k = 0; k < 1;) { k = Math.min(1, (performance.now() - t0) / ms); const e = k * k * (3 - 2 * k); lens = [a + (z - a) * e, u0 + (u - u0) * e, v0 + (v - v0) * e]; stand(); await new Promise(requestAnimationFrame); } }
function stand() { pet.light = FACE.light[place]; pet.bare = prop === 'tub' || spot === FACE.wash; const [u, y, s] = spot || PLACES[place], p = at(u >= 0 ? u : .5, y); pet.cx = p.x / room.clientWidth; room.style.setProperty('--cam', cam * 100 + '%'); { const o = flat(lens[1], lens[2]); room.style.setProperty('--z', lens[0]); room.style.setProperty('--ox', o.x + 'px'); room.style.setProperty('--oy', o.y + 'px'); } pet.floor = p.y / room.clientHeight; pet.size = s * p.k / room.clientHeight; const f = at(FACE.fridge[0], FACE.fridge[1]), g = at(FACE.fridge[2], FACE.fridge[3]); Object.assign($('fridge').style, { left: f.x + 'px', top: f.y + 'px', width: g.x - f.x + 'px', height: g.y - f.y + 'px' }); setProp(); drawHole(); room.classList.toggle('near', prop === 'tub' ); if (job && !hold) home(); drawDecor(); }
async function go(p) {
  if (p === place) return; arrange(false); const back = $('back'); $('fade').classList.add('on'); pop(); await wait(200);
  leave(); place = p; spot = null; cam = .5; lens = [1, .5, .5]; if (p === 'kitchen') { spot = FACE.seat; prop = 'table'; } back.src = `img/room_${p}.webp`; try { await back.decode(); } catch {} room.dataset.place = p; stand(); tabs(); drawLights(); if (p === 'kitchen' && meal) setJob(meal); $('fade').classList.remove('on'); await wait(160);
}

/* ---------- water, foam, mud, crumbs: one light particle layer ---------- */
const fx = $('fx'), g2 = fx.getContext('2d'); let P = [], foam = [], rain = null; const LATHER = ['#c9dbea', '#e9f3fb']; let lather = LATHER;
const add = (o) => P.push({ vx: 0, vy: 0, g: 0, r: 4, life: 1, t: 0, c: '#fff', ...o });
function fxStep(dt) {
  const W = room.clientWidth, H = room.clientHeight, d = fx.width / W || 1; g2.setTransform(d, 0, 0, d, 0, 0); g2.clearRect(0, 0, W, H);
  const b = petBox();
  if (job?.hose) { const w = job.size * b.s, a = (job.turn || 0) * Math.PI / 180, q = [.41 * w, .46 * w], tr = tool.getBoundingClientRect(), rr = room.getBoundingClientRect(), x = tr.x + tr.width / 2 - rr.x + q[0] * Math.cos(a) - q[1] * Math.sin(a), y = tr.y + tr.height / 2 - rr.y + q[0] * Math.sin(a) + q[1] * Math.cos(a), e = at(.90, 1.06); for (const [c, n] of FACE.hose) { g2.strokeStyle = c; g2.lineWidth = w * n; g2.lineCap = 'round'; g2.beginPath(); g2.moveTo(x, y); g2.bezierCurveTo(x + w * .5, y + w * .7, e.x + w * .5, e.y - w, e.x, e.y); g2.stroke(); } }
  if (rain) {
    const w0 = b.s * (rain.thin ? .035 : .05), w1 = b.s * (rain.thin ? .10 : .21), y1 = Math.min(b.y, rain.y + b.s * (rain.thin ? .42 : .95)), q = g2.createLinearGradient(0, rain.y, 0, y1); q.addColorStop(0, 'rgba(214,238,252,.42)'); q.addColorStop(1, 'rgba(214,238,252,0)'); g2.fillStyle = q; g2.beginPath(); g2.moveTo(rain.x - w0, rain.y); g2.lineTo(rain.x + w0, rain.y); g2.lineTo(rain.x + w1, y1); g2.lineTo(rain.x - w1, y1); g2.fill();
    for (let i = 0; i < 15; i++) { const a = rnd(-1, 1); add({ k: 'drop', x: rain.x + a * w0, y: rain.y, vx: a * b.s * (rain.thin ? .16 : .34), vy: b.s * rnd(1.4, 1.8), g: b.s * 1.2, r: rnd(.8, 2), life: 1.4, hit: rnd(.02, .9) }); }
    if (!rain.thin && Math.random() < .25) add({ k: 'dot', x: b.x + rnd(-.3, .3) * b.s, y: b.y - rnd(0, .25) * b.s, vx: rnd(-10, 10), vy: rnd(-45, -20), r: rnd(12, 26), life: 1.5, c: 'rgba(255,255,255,.16)' });
  }
  for (const p of P) {
    p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const a = Math.max(0, 1 - p.t / p.life);
    if (p.k === 'drop') {
      const u = (p.x - b.x) / b.s, v = (p.y - b.y) / b.s + .932, on = Math.abs(u) < .2 && v > FACE.top;
      if ((on && v > FACE.top + p.hit * .35) || p.y > b.y + 8) { p.t = 9; if (Math.random() < .35) for (let i = 0; i < 2; i++) add({ k: 'dot', x: p.x, y: p.y, vx: rnd(-90, 90), vy: rnd(-120, -40), g: 500, r: rnd(1, 2.2), life: .35, c: 'rgba(214,240,255,.95)' }); continue; }
      g2.strokeStyle = 'rgba(226,243,253,.80)'; g2.lineWidth = p.r; g2.lineCap = 'round'; g2.beginPath(); g2.moveTo(p.x, p.y); g2.lineTo(p.x - p.vx * .03, p.y - p.vy * .03); g2.stroke();
    } else if (p.k === 'bubble') { p.x += Math.sin(p.t * 3 + p.r) * .5; ball(p.x, p.y, p.r, Math.min(1, a * 3), true); }
    else if (p.k === 'spark') { g2.globalAlpha = a; g2.fillStyle = '#fff'; const r = p.r * Math.sin(Math.min(1, p.t / p.life) * Math.PI); g2.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, m = i % 2 ? r * .28 : r; g2.lineTo(p.x + Math.cos(q) * m, p.y + Math.sin(q) * m); } g2.fill(); g2.globalAlpha = 1; }
    else { g2.globalAlpha = Math.min(1, a * 2); g2.fillStyle = p.c; g2.beginPath(); g2.ellipse(p.x, p.y, p.r, p.r * (p.q || 1), 0, 0, 7); g2.fill(); g2.globalAlpha = 1; }
  }
  P = P.filter(p => p.t < p.life);
  for (const f of foam) { f.s += (f.to - f.s) * Math.min(1, dt * 7); if (f.slide) { f.v += f.slide * dt; f.to -= dt * .5; } const x = b.x + (f.u + pet.val.bend * .12 * (1 - f.v)) * b.s, y = b.y + (f.v - .932) * b.s; f.px = x; f.py = y; f.pr = f.r * b.s * f.s; }
  for (const [c, k, o] of [[lather[0], 1.10, .07], [lather[1], 1, 0], ['#ffffff', .74, -.17]]) { g2.fillStyle = c; for (const f of foam) if (f.s > .02) { g2.beginPath(); g2.arc(f.px + f.pr * o * .8, f.py + f.pr * o, f.pr * k, 0, 7); g2.fill(); } }      // lather: shadow, body and light, each over all the bubbles together
  foam = foam.filter(f => f.to > 0 || f.s > .03);
  const fd = $('food'); if (fd.dataset.on) { const q = mouthAt(); const fw = b.s * .19; fd.style.width = fd.style.height = fw + 'px'; fd.style.transform = `translate(${q.x - fw / 2 + +fd.dataset.dx}px, ${q.y - fw * .32 + +fd.dataset.dy}px) scale(${fd.dataset.s})`; }
}
function ball(x, y, r, a, thin) {
  g2.globalAlpha = a; const q = g2.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r);
  if (thin) { q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(.35, 'rgba(225,240,255,.12)'); q.addColorStop(.85, 'rgba(205,225,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,.9)'); }
  else { q.addColorStop(0, '#fff'); q.addColorStop(.75, '#f6fbff'); q.addColorStop(1, '#d9e9f6'); }
  g2.fillStyle = q; g2.beginPath(); g2.arc(x, y, Math.max(.1, r), 0, 7); g2.fill(); g2.globalAlpha = 1;
}
const spray = (n, c, x, y, v, g = 900) => { for (let i = 0; i < n; i++) { const a = rnd(Math.PI * 1.08, Math.PI * 1.92); add({ x: x + rnd(-20, 20), y, vx: Math.cos(a) * v * rnd(.3, 1), vy: Math.sin(a) * v * rnd(.5, 1), g, r: rnd(2, 7), q: rnd(.6, 1), life: rnd(.5, .9), c }); } };
const sparkle = (n) => { const b = petBox(); for (let i = 0; i < n; i++) setTimeout(() => add({ k: 'spark', x: b.x + rnd(-.24, .24) * b.s, y: b.y - rnd(.1, .85) * b.s, r: rnd(7, 15), life: .7 }), i * 90); };
const mouthAt = () => { const b = petBox(), l = pet.info[pet.name]?.lip, m = pet.info[pet.name]?.mouth || (l ? [l[0] - .05, l[1], l[0] + .05, l[1] + .04] : pet.info.neutral.mouth); return { x: b.x + ((m[0] + m[2]) / 2 - .5) * b.s, y: b.y + ((m[1] + m[3]) / 2 - .932) * b.s }; };

/* ---------- small moves ---------- */
const T = () => pet.to;
function rest() { Object.assign(T(), { headR: 0, turnX: 0, turnY: 0, headY: 0, armL: 0, armR: 0, tail: 0, bend: 0, rot: 0, sq: 0, earL: 0, earR: 0, gazeX: 0, gazeY: 0, lid: 0, smile: 0, curve: 0 }); mood(); if (job?.open) { pet.talking = true; T().mouth = .8; } }
function look(x, y, ms) { const t = T(); t.gazeX = x; t.gazeY = y; t.turnX = x * .8; t.turnY = y * .8; t.headR = x * .05; return wait(ms); }
async function jump(p = 1) { if (calm) return; if (prop) { T().sq = -.06; await wait(130); T().sq = .05; await wait(150); T().sq = 0; return; } pop(); await pet.jump(p); thud(); await wait(90); }
async function walk(x) { if (spot) return; const n = Math.max(1, Math.round(Math.abs(x - T().x) / .11)), s = (x - T().x) / n; for (let i = 0; i < n; i++) { T().turnX = Math.sign(s) * .7; T().rot = (i % 2 ? .06 : -.06) + Math.sign(s) * .02; T().armL = T().armR = i % 2 ? .2 : -.2; T().x += s; T().sq = .02; await wait(150); T().sq = -.02; thud(); await wait(90); } T().armL = T().armR = T().sq = 0; T().turnX = 0; T().rot = 0; }
async function shake(k, a, n, ms) { for (let i = 0; i < n; i++) { T()[k] = i % 2 ? a : -a; await wait(ms); } T()[k] = 0; }
async function flap(a, n, ms) { for (let i = 0; i < n; i++) { const s = i % 2 ? -.3 : 1; T().armL = a * s; T().armR = -a * s; await wait(ms); } T().armL = T().armR = 0; }
async function chew(n, c = FACE.crumb) { pet.talking = true; for (let i = 0; i < n; i++) { munch(); T().headY = .4; T().mouth = .9; await wait(120); T().headY = -.1; T().mouth = 0; const m = mouthAt(); spray(3, c, m.x, m.y + 6, 90, 500); await wait(150); } pet.talking = false; T().headY = 0; }

/* ---------- moods: a picture, a line and a movement that fits it ---------- */
const MOOD = {
  happy: ['Happy', 'yay', async () => { flap(.35, 12, 130); for (let i = 0; i < 3; i++) await jump(1); await pet.pose('neutral', .08); T().smile = 1; T().lid = 1; }],
  laugh: ['Laugh', 'haha', async () => { T().headR = -.06; for (let i = 0; i < 9; i++) { T().sq = i % 2 ? .035 : -.04; T().headY = i % 2 ? -.5 : .5; await wait(110); } }],
  love: ['Love', 'love', async () => { for (let i = 0; i < 5; i++) { T().bend = i % 2 ? .35 : -.35; T().headR = i % 2 ? .07 : -.07; await wait(420); } }],
  wave: ['Wave', 'hey', async () => { T().headR = .06; for (let i = 0; i < 9; i++) { T().armL = i % 2 ? .38 : -.22; await wait(165); } }],
  proud: ['Proud', 'proud', async () => { await jump(.8); T().sq = .05; T().headY = -.7; T().tail = .4; sparkle(6); await wait(1500); }],
  surprised: ['Surprised', 'wow', async () => { flap(.18, 8, 90); await shake('headR', .03, 8, 90); await wait(500); }],
  tickled: ['Tickled', 'tickle', async () => { for (let i = 0; i < 14; i++) { T().bend = i % 2 ? .3 : -.3; T().sq = i % 2 ? .03 : -.04; await wait(105); } }],
  poked: ['Dizzy', 'dizzy', async () => { for (let i = 0; i < 26; i++) { const a = i * .5; T().headR = Math.cos(a) * .10; T().bend = Math.sin(a) * .35; await wait(85); } }],
  hungry: ['Hungry', 'hungry', async () => { T().gazeY = .8; T().turnY = .5; noise(.7, 130, .9); await wait(300); await shake('bend', .12, 6, 110); T().gazeY = -.5; T().turnY = -.3; await wait(1100); }],
  grumpy: ['Grumpy', 'grumpy', async () => { cross = performance.now() + 20000; for (let i = 0; i < 3; i++) { T().sq = -.06; thud(); await wait(130); T().sq = .02; await wait(190); } await shake('headR', .05, 4, 150); await wait(500); }],
  bored: ['Bored', 'bored', async () => { T().gazeX = -.7; await wait(900); T().gazeX = .7; T().headR = .05; await wait(900); T().sq = .03; await wait(400); T().sq = -.05; await wait(900); }],
  sleepy: ['Yawn', 'sleepy', async () => { T().headR = -.07; await wait(900); T().headR = .05; await wait(900); }],
  full: ['Full', 'full', async () => { await shake('bend', .1, 4, 420); T().sq = -.02; await wait(700); }],
  study: ['Study', 'study', async () => { for (let r = 0; r < 6; r++) { T().gazeY = 1; T().turnY = .6; T().headY = .25; T().gazeX = -.8; T().turnX = -.3; await wait(450); T().gazeX = .8; T().turnX = .3; await wait(900); if (r % 2) { noise(.22, 3200, .14); T().headR = r % 4 > 1 ? .04 : -.03; } } T().headY = T().turnY = T().gazeY = T().headR = 0; T().gazeX = T().turnX = 0; T().smile = 1; await wait(900); }],
};
let wish = null;                                       // a room button pressed while the pet is still busy: it goes there right after
let using = null, quit = false;                        // a job in the room that waits for the student's hand; another button ends it first
const act = async (fn) => { if (using && !busy) { quit = true; hush(); setJob(null); await using; } if (busy || !pet?.name) return; busy = true; lastTouch = performance.now(); if (asleep) await wake(); pet.breathRate = 1.9; try { await fn(); } finally { body = careBody(); await pet.pose(body); rest(); busy = false; lastTouch = performance.now(); sliders(); keep(); if (wish) { const w = wish; wish = null; setTimeout(() => act(w), 30); } } };
let idling = false;                                     // true only during a small movement the pet makes by itself
const ask = (fn) => { if (busy && !using) { wish = fn; seat = 0; } else act(fn); }, touch = (fn) => { if (busy && idling) wish = fn; else act(fn); };
async function show(name, line) { const m = MOOD[name]; T().sq = -.05; await pet.pose({ tickled: 'laugh', study: 'read' }[name] || name);   // the tickled picture has its feet in the air
  T().sq = 0; pet.vel.sq += .8; if (name === 'surprised') { T().earL = -.15; T().earR = .15; tone(500, 1100, .12, .1); await jump(1.1); await pet.pose('neutral', .1); }
  if (name === 'sleepy') { T().sq = .05; T().headR = -.06; noise(1.3, 520, .22); await wait(1500); T().sq = -.02; await pet.pose('neutral', .22); T().lid = .55; T().sad = .5; T().curve = 0; }
  const s = say(line || m[1]); await Promise.all([m[2](), s]); }
let cross = 0;                                          // grumpy until this time
const touchy = () => performance.now() < cross || need.hunger < 30 || need.fun < 25;
async function refuse() {                              // hungry, bored or grumpy: no touching
  const hungry = need.hunger < 30, bored = body === 'bored', side = pick([-1, 1]); Object.assign(T(), { smile: 0, earL: .2, earR: -.2 });
  if (!bored) await pet.pose('grumpy', .12); T().turnX = side; T().gazeX = side; T().sq = -.04; const s = say(hungry ? 'no3' : need.fun < 25 ? 'no2' : 'no1');
  await shake('headR', bored ? .05 : .08, 6, 150); T().lid = .4; T().headR = side * .06; await s; await wait(500);
}
async function comfort() {                             // the only things that end the sadness: a hug on the head, food, or playing together
  if (!missed) return false; T().headY = 0; await shake('headR', .05, 3, 260); missed = false; need.fun = clamp(need.fun + 30); save.last = Date.now(); note(); await show('love'); return true;
}
let dayNote = ''; function note() { $('note').textContent = missed ? `${title()} missed you. Tap the head to comfort ${FACE.him}.` : dayNote; }

async function wake() { asleep = false; $('bedin').hidden = $('bedup').hidden = true; canvas.style.opacity = 1; drawLights(); clearInterval(zzz); pet.breathe = 1; pet.breathRate = 1.9; }
let zzz;
function z() { const e = document.createElement('div'); e.className = 'z'; e.textContent = 'z'; const r = at(FACE.pillow[0], FACE.pillow[1]); e.style.left = r.x + 'px'; e.style.top = r.y + 'px'; room.append(e);
  e.animate([{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, offset: .3 }, { opacity: 0, transform: 'translate(46px,-90px) scale(1.4)' }], 2600).onfinish = () => e.remove(); }

let valve = null; const shut = () => { if (valve) { const v = valve; valve = null; v(false); } };      // the shower waits here until it is turned on
async function shower() {                              // she stands under the water, then the student soaps, rinses and dries her
  washed = 'shower'; await go('bath'); leave(); $('fade').classList.add('on'); await wait(200); spot = FACE.wash; rimV = 1; stand(); body = 'neutral'; await pet.pose(body, .01); mood(); $('fade').classList.remove('on'); await wait(250); await look(0, -.9, 500);
  hint('Tap the shower to turn the water on.'); const shine = setInterval(() => { const p = at(.5, FACE.shower); add({ k: 'spark', x: p.x + rnd(-26, 26), y: p.y + rnd(-14, 6), r: rnd(8, 14), life: .9 }); }, 420), on = await new Promise(r => valve = r); clearInterval(shine); hint(''); if (!on) { leave(); spot = null; stand(); return; }
  rain = at(.5, FACE.shower); tone(700, 300, .1, .1); const hiss = noise(5, 2600, .16, 0, true); T().lid = 1; T().curve = .4; T().sq = -.05; const s = say('bath'); await shake('headR', .06, 10, 140); await s; await shake('bend', .2, 6, 200); T().lid = 0; rain = null; try { hiss?.stop(); } catch {}
  setJob(sponge());
}
let asked = -1e9;
async function dirty() { asked = performance.now(); T().gazeY = .8; T().turnY = .5; T().headY = .6; const s = say('dirty'); await shake('bend', .14, 5, 160); await s; const h = place === 'bath' ? 'Tap "Take a shower".' : 'Take ' + FACE.him + ' to the bathroom for a shower.'; hint(h); setTimeout(() => { if ($('hint').textContent === h) hint(''); }, 9000); }   // she says it herself and goes to wash
async function feed(i) {
  const [name, price, fill, w] = FOOD[i]; if (need.hunger > 94) return show('full');
  cross = 0; if (save.free?.[i]) save.free[i]--; else if (!await pay(`${FACE.id}_food_${i}`, price)) return; ding(); sliders(); await go('kitchen'); if (snackTime()) await wordSnack(); meal = eating(i); setJob(meal); T().gazeY = .8; T().turnY = .5; T().smile = 1; await say('table');
}
async function snack(i) {                               // a free carrot from the garden, eaten from the hand
  const [, , fill, w] = FOOD[i], f = $('food'), src0 = `img/food_${i}.webp`; if (need.hunger > 94) return show('full');
  if (i === 0 && !suitNow()) { await pet.pose('eat'); await say('carrot'); await chew(9); }
  else {
    const s = i === 0 ? say('carrot') : null; f.src = src0; Object.assign(f.dataset, { on: 1, dx: 220, dy: -40, s: 1 }); f.hidden = false;
    for (let k = 0; k <= 12; k++) { f.dataset.dx = 220 * (1 - k / 12) ** 2; f.dataset.dy = 26 - 66 * Math.sin(k / 12 * Math.PI); T().gazeX = 1 - k / 12; T().turnX = .7 * (1 - k / 12); await wait(38); }
    await s; for (let k = 0; k < 4; k++) { f.dataset.s = 1 - (k + 1) * .22; f.dataset.dy = 26 - k * 5; await chew(2); } f.hidden = true; delete f.dataset.on;
  }
  need.hunger = clamp(need.hunger + fill); save.weight = clamp(save.weight + w); body = careBody(); sliders(); if (missed) return comfort();
  await pet.pose(body); T().smile = 1; T().lid = 1; const y = say('yummy'); await jump(.6); T().lid = 0; await y;
}
/* ---------- lamps: every lamp can be switched, and stays as the student left it ---------- */
const lights = save.lights = save.lights || {}, isOn = (n) => lights[n] !== false;
function drawLights() {
  const L = FACE.lights[place] || {}; $('off').innerHTML = Object.entries(L).flatMap(([n, l]) => l.off.map(f => `<img src="img/${f}.webp" alt="" data-off="${isOn(n) ? 0 : 1}">`)).join('');
  const bed = gear('frame')?.slice(5), own = gear({ bedroom: bed ? 'frame' : 'cover', living: 'couch' }[place]), b = gear('cover')?.slice(5) || ''; if (own) $('off').insertAdjacentHTML('beforeend', `<img src="img/${own}.webp" alt="">`); for (const [e, f] of [['bedin', 'bed'], ['bedup', 'bed_up']]) { const s = `img/${bed ? { bed: 'framein', bed_up: 'frameup' }[f] + bed : f + b}.webp`; if ($(e).getAttribute('src') !== s) $(e).src = s; }
  let d = asleep ? -.10 : 0, hole = ''; for (const [n, l] of Object.entries(L)) if (!isOn(n)) d += l.dark; else if (l.glow) { const p = at(l.glow[0], l.glow[1]), r = p.k * .55; hole = `radial-gradient(circle ${r}px at ${p.x}px ${p.y}px, rgba(0,0,0,.05) 12%, rgba(0,0,0,.55) 45%, #000)`; }
  const s = $('dark').style; s.opacity = Math.min(.66, d); if (pet) pet.dim = Math.min(1, d / .5); s.webkitMaskImage = s.maskImage = hole || 'none';
}
function light(n) { if (!FACE.lights[place]?.[n]) return; audio(); lights[n] = !isOn(n); noise(.03, 2400, .7); tone(isOn(n) ? 620 : 420, isOn(n) ? 900 : 300, .07, .06); drawLights(); keep(); if (!busy && !asleep && !job) act(async () => { const p = FACE.lights[place][n].look; look(p[0], p[1], 0); await say(isOn(n) ? 'light' : 'dark'); }); }

/* ---------- things in the room: everything answers a tap ---------- */
const thingAt = (px, py) => { const o = at(0, 0), u = (px - o.x) / o.k * 756, v = (py - o.y) / o.k * 756; return (THINGS[place] || []).find(t => u > t[0] && u < t[2] && v > t[1] && v < t[3]); };
function useThing([x0, y0, x1, y1, what, arg]) {
  audio(); if (what === 'light') return light(arg);
  const a = at(x0 / 1344, y0 / 756), b = at(x1 / 1344, y1 / 756), z = at(0, 0), w = $('wob') || room.insertBefore(Object.assign(document.createElement('div'), { id: 'wob' }), $('shadow')), m = .12, W = b.x - a.x, H = b.y - a.y, L = a.x - W * m, O = a.y - H * m;
  Object.assign(w.style, { left: L + 'px', top: O + 'px', width: W * (1 + 2 * m) + 'px', height: H * (1 + 2 * m) + 'px', backgroundImage: `url(img/room_${place}.webp)`, backgroundSize: `${z.k * 1344 / 756}px ${z.k}px`, backgroundPosition: `${z.x - L}px ${z.y - O}px` });
  w.getAnimations().forEach(q => q.cancel()); w.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.07) rotate(-2deg)', offset: .2 }, { transform: 'scale(.97) rotate(1.6deg)', offset: .45 }, { transform: 'scale(1.03) rotate(-.8deg)', offset: .7 }, { transform: 'none', opacity: 1 }], 520); setTimeout(() => w.style.backgroundImage = 'none', 540);
  const s = { tick: () => { for (let i = 0; i < 6; i++) tone(i % 2 ? 1500 : 1900, 900, .03, .1, i * .25); }, birds: () => { for (let i = 0; i < 7; i++) tone(rnd(2200, 3000), rnd(2800, 3900), .09, .05, i * .16 + rnd(0, .05)); }, squeak: () => { tone(700, 1500, .09, .12); tone(1500, 800, .1, .1, .1); }, water: () => noise(1.1, 2200, .25, 0, true), glass: () => tone(1900, 1800, .35, .08), fire: () => { for (let i = 0; i < 4; i++) noise(.02, 3000, .8, i * .12); noise(.8, 500, .2, .45); } }[arg]; (s || pop)();
  if (USE[what]) { if (!busy && !asleep && !job) use([x0, y0, x1, y1, what, arg]); return; }
  if (ACTS[what]) { if (!busy) run(what); return; }
  if (arg === 'bloom' || arg === 'birds') for (let i = 0; i < 5; i++) add({ k: 'spark', x: rnd(a.x, b.x), y: rnd(a.y, b.y), r: rnd(6, 12), life: .8, t: -i * .08 });
  if (!busy && !asleep && !job && pet?.name) { const q = petBox(), k = (v) => Math.max(-1, Math.min(1, v)); look(k(((a.x + b.x) / 2 - q.x) / q.s), k(((a.y + b.y) / 2 - q.y + q.s * .5) / q.s), 0); lastTouch = performance.now(); }
}

/* ---------- a table or a bath in front of the pet, and a thing to hold and drag ---------- */
let prop = null, job = null, hold = null, meal = null; const tool = $('tool'), tc = tool.firstElementChild, tg = tc.getContext('2d'), pics = {};
const pic = async (n) => { if (!pics[n] && n.includes('@')) { const [f, h] = n.split('@'), i = await pic(f), c = Object.assign(document.createElement('canvas'), { width: i.naturalWidth, height: i.naturalHeight }), g = c.getContext('2d'); g.filter = `hue-rotate(${h}deg) saturate(1.25)`; g.drawImage(i, 0, 0); pics[n] = c; } if (!pics[n]) { const i = new Image(); i.src = `img/${n}.webp`; await i.decode(); pics[n] = i; } return pics[n]; };
function setProp() { const p = PROPS[prop]; for (const [id, n] of [['prop', p?.front], ['behind', p?.back]]) { const e = $(id); e.hidden = !n; if (!n) continue; const a = at(p.x0, p.y0), b = at(p.x1, p.y1); if (!e.src.endsWith(`/${n}.webp`)) e.src = `img/${n}.webp`; Object.assign(e.style, { left: a.x + 'px', top: a.y + 'px', width: b.x - a.x + 'px', height: b.y - a.y + 'px' }); } const w = $('float'), n = prop === 'tub' && gear('float'); w.hidden = !n; if (n) { const a = at(.335, PROPS.tub.top), z = a.k * .13; if (!w.firstChild.src.endsWith(`/${n}.webp`)) w.firstChild.src = `img/${n}.webp`; Object.assign(w.style, { left: a.x - z / 2 + 'px', top: a.y - z * .80 + 'px', width: z + 'px', height: z + 'px' }); } }
const hint = (t) => { $('hint').textContent = t; };
function placeTool(x, y, ms = 0) { const w = job.size * petBox().s; job.x = x; job.y = y; Object.assign(tool.style, { width: w + 'px', height: w + 'px', transition: ms ? `transform ${ms}ms ease-in-out` : 'none', transform: `translate(${x - w / 2}px, ${y - w / 2}px) rotate(${job.turn || 0}deg)` }); }
function home(ms) { const p = at(...job.home), w = job.size * petBox().s / 2; job.turn = job.rest || 0; placeTool(Math.max(w, Math.min(room.clientWidth - w, p.x)), p.y, ms); }
async function setJob(j, hand) { const o = job; job = j; if (!hand) { hold = null; tool.hidden = true; } hint(j ? j.hint : ''); if (!j) return; tool.setAttribute('aria-label', j.hint); const i = await pic(j.pic); if (job !== j) return; j.draw ? j.draw(i) : plain(i); if (hand && hold) placeTool(o.x, o.y); else home(); tool.hidden = false; }
function plain(i) { tg.clearRect(0, 0, 256, 256); tg.drawImage(i, 0, 0, 256, 256); }
const middle = () => { T().x = pet.val.x = pet.vel.x = 0; };          // forget the steps to the side
const plant = () => { if (!spot && Math.abs(pet.val.x) > .004) { const [, y, s] = PLACES[place]; spot = [.5 + pet.val.x * s * 756 / 1344, y, s]; } if (pet.val.x || T().x) { middle(); stand(); } };      // the steps become a real place in the room
function leave() { hole = null; middle(); if (job?.open) { pet.talking = false; T().mouth = 0; } setJob(null); prop = null; foam = []; rain = null; $('food').hidden = true; if (lens[0] !== 1) { lens = [1, .5, .5]; cam = .5; } setProp(); }
tool.addEventListener('pointerdown', (e) => { if (!job || job.auto) return; audio(); tool.setPointerCapture(e.pointerId); hold = { x: e.clientX, y: e.clientY, far: 0 }; lastTouch = performance.now(); });
tool.addEventListener('pointermove', (e) => { if (!hold || !job) return; const r = room.getBoundingClientRect(); hold.far = Math.max(hold.far, Math.hypot(e.clientX - hold.x, e.clientY - hold.y)); if (hold.far < 8) return; lastTouch = performance.now(); placeTool(e.clientX - r.left, e.clientY - r.top); job.use(job.x, job.y); });
const drop = () => { if (!hold) return; const h = hold; hold = null; rain = null; if (!job) return; if (h.far < 8) return hint('Hold it and drag. ' + job.hint); home(260); if (!busy && !speaking) { pet.talking = !!job.open; T().mouth = job.open ? .8 : 0; T().gazeX = T().gazeY = T().turnX = T().turnY = 0; } };
tool.addEventListener('pointerup', drop); tool.addEventListener('pointercancel', drop); tool.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); oneStep(); } });
// the keyboard: one press, one small move. Nothing ever moves by itself.
async function oneStep() { const j = job; if (!j || j.auto || busy) return; audio(); j.auto = true; try { const p = j.path(j.k = (j.k ?? -1) + 1); placeTool(p.x, p.y, p.ms); await wait(p.ms + 10); if (job === j) j.use(j.x, j.y); while (busy && job === j) await wait(60); } finally { j.auto = false; rain = null; if (job === j && !busy) home(200); } }
const watch = (x, y) => { const m = mouthAt(), s = petBox().s, k = (v) => Math.max(-1, Math.min(1, v)); T().gazeX = k((x - m.x) / s * 2.4); T().gazeY = k((y - m.y) / s * 2.4 + .3); T().turnX = T().gazeX * .5; T().turnY = T().gazeY * .5; return Math.hypot(x - m.x, y - m.y) / s; };

/* eating: the food waits on the plate, she watches it, opens her mouth when it comes near, and bites pieces off */
function eating(i) {
  const milk = FOOD[i][0] === 'Milk', all = milk ? 4 : 5;
  const j = { i, pic: 'food_' + i, size: .21, home: PROPS.table.plate, left: all, hint: `Drag the ${FOOD[i][0].toLowerCase()} to ${FACE.his} mouth.`,
    draw(im) { j.im = im; if (FOOD[i][5]) { tg.setTransform(-1, 0, 0, -1, 256, 256); plain(im); tg.setTransform(1, 0, 0, 1, 0, 0); } else plain(im); if (milk) return; const e = (all - j.left) / all; tg.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 6 && e; k++) { tg.beginPath(); tg.arc(k * 51, 30 + e * 196 - 40 - (k % 2) * 9, 40, 0, 7); tg.fill(); } if (e) tg.fillRect(0, 0, 256, 30 + e * 196 - 46); tg.globalCompositeOperation = 'source-over'; },
    use(x, y) { const d = watch(x, y); if (busy) return; if (speaking) { if (d > .36) return; hush(); } pet.talking = d < .36; T().mouth = d < .36 ? Math.min(1, .25 + (.36 - d) * 4.5) : 0; if (d < .13) bite(j); },
    path() { const m = mouthAt(); return { x: m.x, y: m.y + petBox().s * .02, ms: 420, back: true }; } };
  return j;
}
async function bite(j) {
  busy = true; try { if (FOOD[j.i][0] === 'Milk') { j.turn = -24; placeTool(j.x, j.y, 120); noise(.5, 900, .2); } else munch(); T().mouth = 0; j.left--; j.draw(j.im); const m = mouthAt(); spray(5, FOOD[j.i][4], m.x, m.y + 6, 110, 500); T().smile = 1; T().lid = 1; T().gazeX = T().gazeY = T().turnX = T().turnY = 0; if (j.left <= 0) { tool.hidden = true; } await chew(3, FOOD[j.i][4]); if (j.left === 2) await say('bite'); T().lid = 0; T().smile = 0; if (hold || j.auto) { j.turn = 0; placeTool(j.x, j.y, 100); } } finally { busy = false; lastTouch = performance.now(); }
  if (j.left <= 0) { meal = null; setJob(null); ask(async () => { const [, , fill, w] = FOOD[j.i]; need.hunger = clamp(need.hunger + fill); save.weight = clamp(save.weight + w); gain('food'); sliders(); if (missed) { missed = false; note(); } mood(); T().smile = 1; T().lid = 1; const y = say('yummy'); for (let k = 0; k < 6; k++) { T().bend = k % 2 ? .2 : -.2; await wait(260); } T().bend = 0; T().lid = 0; await y; }); }
}

/* the bath: soap her with the sponge, then rinse with the hand shower */
let rimV = 1, washed = 'shower'; const body2 = () => foam.filter(f => !f.rim && f.to > 0);
async function tub() {
  washed = 'tub'; await go('bath'); leave(); $('fade').classList.add('on'); await wait(200); prop = 'tub'; spot = PROPS.tub.seat; stand(); body = 'neutral'; await pet.pose(body, .01);
  const q = petBox(), a = at(PROPS.tub.x0, PROPS.tub.top), b = at(PROPS.tub.x1, PROPS.tub.top), v0 = rimV = (a.y - q.y) / q.s + .932, half = (b.x - a.x) / q.s / 2; for (let i = 0; i < 46; i++) foam.push({ rim: true, u: rnd(-.86, .86) * half, v: v0 - rnd(-.006, .03), r: rnd(.018, .042), s: 0, to: 1, slide: 0 });
  $('fade').classList.remove('on'); noise(1.6, 900, .25); await wait(300); T().smile = 1; const s = say('tub'); for (let i = 0; i < 8; i++) { const p = petBox(); add({ k: 'bubble', x: p.x + rnd(-.3, .3) * p.s, y: p.y - rnd(.25, .5) * p.s, vx: rnd(-20, 20), vy: rnd(-70, -35), r: rnd(6, 17), life: rnd(2, 3.4) }); await wait(160); } await s; setJob(sponge());
}
const onBody = (x, y) => { const b = petBox(), u = (x - b.x) / b.s, v = (y - b.y) / b.s + .932; return { u, v, on: Math.abs(u) < .24 && v > FACE.top - .2 && v < (rimV < 1 ? .80 : .93) }; };
const sweep = (n, ms) => { const b = petBox(), k = (n * .083) % 2, t = k < 1 ? k : 2 - k; return { x: b.x + (n % 2 ? .15 : -.15) * b.s, y: b.y + (FACE.top - .02 + t * ((rimV < 1 ? .74 : .88) - FACE.top) - .932) * b.s, ms }; };
function sponge() {
  let n = 0, lx = 0, ly = 0; const sh = prop !== 'tub' && gear('shampoo'), soap = sh || gear('soap'), word = sh ? 'shampoo' : soap?.startsWith('soap') ? 'soap' : 'sponge'; lather = (sh ? SHAMPOOS : SOAPS)[soap]?.[3] || LATHER; return { pic: soap || 'sponge', size: .17, home: PROPS.tub.tool, hint: `Rub ${FACE.him} with the ${word}.`, path: (k) => sweep(k, 170),
    use(x, y) { const q = onBody(x, y), b = petBox(); if (!q.on || Math.hypot(x - lx, y - ly) < b.s * .05) return; lx = x; ly = y; n++; noise(.12, 1900, .2); T().headR = q.u * .35; T().bend = q.u * 1.2; T().lid = n % 6 < 4 ? 1 : 0; T().smile = 1;
      for (let k = 0; k < 7; k++) { const u = q.u + rnd(-.06, .06), v = q.v + rnd(-.05, .05); if (v > rimV - .01 || Math.abs(u) > (v < FACE.chin ? .18 : .125) || (Math.abs(u) < .135 && v > .385 && v < .60)) continue; foam.push({ u, v, r: rnd(.014, .032), s: 0, to: 1, slide: 0 }); } if (foam.length > 260) foam.splice(foam.findIndex(f => !f.rim), 6);
      add({ k: 'bubble', x, y, vx: rnd(-25, 25), vy: rnd(-80, -35), r: rnd(6, 17), life: rnd(1.6, 3) }); need.clean = Math.max(need.clean, Math.min(90, need.clean + 2)); T().mud = Math.max(0, pet.val.mud - .05); if (n % 6 === 0) sliders(); if (n === 14 && !speaking) say('tickle'); if (n > 50) { T().bend = T().headR = T().lid = 0; next(rinse()); } } };
}
function rinse() {
  let done = false; return { pic: 'shower', size: .26, rest: -25, hose: true, home: PROPS.tub.tool, hint: 'Now wash the foam away with the shower.', path: (k) => { const p = sweep(k, 170); p.x += petBox().s * .095; p.y -= petBox().s * .14; return p; },
    use(x, y) { const b = petBox(), q = onBody(x - b.s * .095, y); rain = { x: x - b.s * .095, y: y + b.s * .035, thin: true }; if (Math.random() < .3) noise(.25, 2600, .16, 0, true); T().lid = 1; T().headR = q.u * .2; for (const f of body2()) if (Math.abs(f.u - q.u) < .11 && f.v > q.v - .02 && f.v < q.v + .42) { f.slide = rnd(.25, .6); f.to -= .12; } if (body2().length < 6 && !done) { done = true; for (const f of foam) f.to = 0; rain = null; pet.pose(body = 'wet', .3); T().lid = 0; next(towel()); } } };
}
function towel() {
  let n = 0, lx = 0, ly = 0; return { pic: gear('towel') || 'towel', size: .36, home: PROPS.tub.tool, hint: `Dry ${FACE.him} with the towel.`, path: (k) => sweep(k, 170),
    use(x, y) { const q = onBody(x, y), b = petBox(); if (!q.on || Math.hypot(x - lx, y - ly) < b.s * .05) return; lx = x; ly = y; n++; noise(.13, 700, .35); T().headR = q.u * .4; T().bend = q.u * 1.3; T().lid = n % 6 < 4 ? 1 : 0; T().smile = 1; T().earL = -q.u; T().earR = -q.u;
      for (let k = 0; k < 2; k++) add({ k: 'dot', x: x + rnd(-.06, .06) * b.s, y, vx: rnd(-160, 160), vy: rnd(-160, 0), g: 700, r: rnd(1.5, 3.5), life: .6, c: 'rgba(200,232,252,.95)' });
      if (n === 8 && !speaking) say('towel'); if (n === 20) { pet.pose('neutral', .5); sparkle(5); } if (n > 30) { T().bend = T().headR = T().lid = 0; setJob(null); setTimeout(() => act(dry), 30); } } };
}
async function dry() {
  T().lid = 0; need.clean = 100; sliders(); await wait(300); $('fade').classList.add('on'); await wait(200); leave(); spot = null; stand(); await pet.pose(body = careBody(), .01); $('fade').classList.remove('on'); T().mud = pet.val.mud = 0; T().lid = 1;
  for (let i = 0; i < 16; i++) { const d = i % 2 ? 1 : -1, q = petBox(); T().bend = .42 * d; T().headR = .10 * d; T().earL = T().earR = .3 * d; for (let k = 0; k < 5; k++) add({ k: 'dot', x: q.x + d * .16 * q.s, y: q.y - rnd(.2, .8) * q.s, vx: d * rnd(160, 420), vy: rnd(-220, 20), g: 700, r: rnd(2, 4), life: .7, c: 'rgba(200,232,252,.95)' }); if (i % 2) noise(.06, 3200, .25); await wait(62); }
  Object.assign(T(), { bend: 0, headR: 0, earL: 0, earR: 0, lid: 0, smile: 1 }); gain(washed); sparkle(14); ding(); const s = say('better'); await jump(.8); await s;
}

/* teeth: the camera comes close, she keeps her mouth open, and the toothbrush makes foam */
const BR = .17, HEAD_AT = .354 * BR;                     // size of the brush, and how far its head is from its middle
async function brush() {
  await go('bath'); leave(); body = 'neutral'; await pet.pose(body); const B = FACE.basin; await stroll(B.spot); const k0 = at(0, 0).k / 756, high = room.clientHeight / k0, z = Math.min(1.38, room.clientWidth / k0 / 560, high / 480); if (z > 1.03) await zoomTo(z, 1, Math.max(0, Math.min(1, (185 - (756 - high) / z) / (1 - 1 / z) / 756)), 700);      // close, but her ears, the sink and the mirror stay in the picture T().turnX = .7; T().gazeX = .8; await wait(500); T().turnX = T().gazeX = 0;
  lather = LATHER; const im = await pic(brushPic()), c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d'); g.drawImage(im, 0, 0, 256, 256); g.clearRect(0, 50, 92, FACE.bristle - 50);      // the brush before the toothpaste is on it
  const e = $('food'), s = petBox().s, w = s * BR, p = at(...B.brush), bx = Math.min(room.clientWidth - w / 2, p.x), by = p.y, hx = bx - .32 * w, hy = by - .03 * w; delete e.dataset.on; e.src = c.toDataURL(); Object.assign(e.style, { width: w + 'px', height: w + 'px', transform: `translate(${bx - w / 2}px, ${by - w / 2}px)` }); e.hidden = false;
  await say('brush'); let n = 0; setJob({ pic: 'paste', size: BR, home: B.paste, hint: 'Put the toothpaste on the brush.', path: (k) => ({ x: hx + .41 * w + (k % 2 ? 3 : -3), y: hy - .26 * w, ms: k ? 120 : 600 }),
    use(x, y) { const d = Math.hypot(x - .41 * w - hx, y + .2 * w - hy) / w; T().gazeX = .7; T().turnX = .3; if (d > .24) return; if (++n === 1) noise(.45, 500, .5); if (n < 7) return; e.hidden = true; ding(); T().gazeX = T().turnX = 0; next(teeth()); } });
}
const next = (j) => setJob(j);                         // the next thing waits in its place until it is taken
function teeth() {
  let n = 0, lx = 0, ly = 0; pet.talking = true; T().mouth = .8; return { pic: brushPic(), size: BR, open: true, home: FACE.basin.brush, hint: `Brush ${FACE.his} teeth: move the brush left and right.`, path: (k) => { const m = mouthAt(), s = petBox().s; return { x: m.x + (HEAD_AT + (k % 2 ? .035 : -.035)) * s, y: m.y + .012 * s, ms: 130 }; },
    use(x, y) { const s = petBox().s, tx = x - HEAD_AT * s, m = mouthAt(), d = Math.hypot(tx - m.x, y - m.y) / s; if (!speaking) { pet.talking = true; T().mouth = .8; } if (d > .10 || Math.hypot(x - lx, y - ly) < s * .02) return; lx = x; ly = y; n++; noise(.09, 3400 + n % 2 * 900, .3); T().headR = (n % 2 ? .02 : -.02); T().lid = n % 24 > 17 ? 1 : 0; const b = petBox(); const r = rnd(-.25, 3.4); foam.push({ u: (m.x - b.x) / b.s + Math.cos(r) * .058, v: (m.y - b.y) / b.s + .932 + Math.sin(r) * .030 + .002, r: rnd(.005, .011), s: 0, to: 1, slide: 0 }); if (foam.length > 30) foam.shift();      // foam on the lips, so the teeth stay in sight if (n % 8 === 0) add({ k: 'bubble', x: m.x, y: m.y, vx: rnd(-40, 40), vy: rnd(-70, -30), r: rnd(5, 11), life: 2 });
      if (n === 22) hint('Good! Now the other side.'); if (n === 44) hint('Almost done!'); if (n > 62) { pet.talking = false; T().mouth = T().headR = T().lid = 0; next(gargle()); } } };
}
function gargle() {
  return { pic: 'water', size: .17, home: FACE.basin.paste, hint: `Give ${FACE.him} water to rinse.`, path: () => { const m = mouthAt(); return { x: m.x + .03 * petBox().s, y: m.y + .05 * petBox().s, ms: 600 }; },
    use(x, y) { const d = watch(x, y - .05 * petBox().s); pet.talking = d < .3; T().mouth = d < .3 ? .6 : 0; if (d > .08 || busy) return; setJob(null); setTimeout(() => act(async () => {
      T().gazeX = T().gazeY = T().turnX = T().turnY = 0; noise(.6, 900, .25); await wait(500); T().mouth = 0; pet.talking = false; T().headY = -.8; T().lid = 1;
      for (let k = 0; k < 12; k++) { tone(rnd(180, 260), rnd(300, 420), .07, .1); T().headR = k % 2 ? .05 : -.05; T().sq = k % 2 ? .012 : -.012; const m = mouthAt(); if (k % 3 === 0) add({ k: 'bubble', x: m.x + rnd(-8, 8), y: m.y, vx: rnd(-30, 30), vy: -50, r: rnd(4, 9), life: 1.3 }); await wait(130); }
      T().headR = T().sq = T().lid = 0; T().headY = .5; T().turnX = .8; pet.talking = true; T().mouth = .5; const m = mouthAt(); noise(.35, 1800, .45); for (let k = 0; k < 26; k++) add({ k: 'dot', x: m.x + 6, y: m.y + 8, vx: rnd(160, 420), vy: rnd(-60, 160), g: 900, r: rnd(2, 6), life: rnd(.4, .8), c: pick(['rgba(214,240,255,.95)', '#fff']) }); for (const f of foam) { f.to = 0; f.slide = .15; }
      await wait(450); pet.talking = false; T().mouth = 0; T().headY = T().turnX = 0; await wait(350); const q = mouthAt(), b = petBox().s; T().smile = 1; ding(); for (let k = 0; k < 8; k++) add({ k: 'spark', x: q.x + rnd(-.06, .06) * b, y: q.y + rnd(-.03, .03) * b, r: rnd(9, 18), life: .8, t: -k * .1 }); need.clean = clamp(need.clean + 10); gain('brush'); await say('clean');
      setJob(null); foam = []; if (lens[0] !== 1) await zoomTo(1, lens[1], lens[2], 600); await stroll([.5, ...PLACES.bath.slice(1)]); leave(); spot = null; cam = .5; stand(); }), 30); } };
}

/* garden and sofa: she hops over to the thing and uses it */
async function slideTo(to, ms, arc = 0) { plant(); const f = spot || [.5, ...PLACES[place].slice(1)], g = to || [.5, ...PLACES[place].slice(1)], t0 = performance.now(), c0 = cam, c1 = camFor(g[0]); for (let k = 0; k < 1;) { k = Math.min(1, (performance.now() - t0) / ms); const e = k * k * (3 - 2 * k); spot = f.map((v, i) => v + (g[i] - v) * e); spot[1] -= Math.sin(k * Math.PI) * arc; cam = c0 + (c1 - c0) * e; stand(); await new Promise(requestAnimationFrame); } spot = to; stand(); }
async function hop(to) { T().sq = -.1; await wait(130); T().sq = .05; pop(); await slideTo(to, 560, .13); thud(); pet.vel.sq -= 1.6; T().sq = 0; await wait(220); }
let seat = 0, chat = null;                             // while the pet sits on the sofa: until when, and what it was asked to say
let pushIt = null;                                    // while a game is on, every tap comes here
// a game: nothing happens until the student taps; it ends after a while without a tap, or when another button is pressed
const play = (text, each, idle = 9000) => new Promise(done => { let last = performance.now(), on = false; hint(text); pushIt = async (e) => { if (on) return; on = true; lastTouch = performance.now(); let end; try { end = await each(e); } finally { on = false; } last = end ? -1e9 : performance.now(); }; const t = setInterval(() => { if (on || (!wish && performance.now() - last < idle)) return; clearInterval(t); pushIt = null; hint(''); done(); }, 120); });
// the swing goes toward us and back. a: its angle; everything on it is drawn with the same depth: seat, ropes, shadow and the pet
const sw = $('swing'), g3 = sw.getContext('2d'), SW = { a: 0, on: false, was: '' };
function onSwing(a) { const G = FACE.swing, near = 1 / (1 - .42 * Math.sin(a)), v = G.eye + (G.bar + (G.seat - G.bar) * Math.cos(a) - G.eye) * near; return { near, v, tip: Math.sin(a) * .34 }; }
function rope(pts, w) {                                // a twisted rope: a round body and slanted strands
  for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], L = Math.hypot(q.x - p.x, q.y - p.y), R = w * .62; g3.save(); g3.translate(p.x, p.y); g3.rotate(Math.atan2(q.y - p.y, q.x - p.x)); const c = g3.createLinearGradient(0, -R, 0, R); for (const [s, k] of [[0, '#b98d5d'], [.3, '#e2c295'], [.62, '#c79d6b'], [1, '#8d6540']]) c.addColorStop(s, k); g3.fillStyle = c; g3.beginPath(); g3.roundRect(-R * .5, -R, L + R, R * 2, R); g3.fill(); g3.clip(); g3.lineCap = 'round';
    for (const [col, lw, off] of [['rgba(104,70,40,.60)', .26, 0], ['rgba(255,236,204,.50)', .18, .34]]) { g3.strokeStyle = col; g3.lineWidth = w * lw; g3.beginPath(); for (let x = -w; x < L + w; x += w * 1.02) { g3.moveTo(x + off * w, R * 1.1); g3.quadraticCurveTo(x + (off + .28) * w, 0, x + (off + .95) * w, -R * 1.1); } g3.stroke(); } g3.restore(); }
}
function drawSwing() {
  const W = room.clientWidth, H = room.clientHeight, key = place === 'garden' ? [W, H, cam, lens, SW.a, SW.on, sw.width].join() : ''; if (key === SW.was) return; SW.was = key;
  const d = sw.width / W || 1; g3.setTransform(d, 0, 0, d, 0, 0); g3.clearRect(0, 0, W, H); if (!key) return;
  const G = FACE.swing, o = onSwing(SW.a), size = G.size * 756 / 1344, c = at(G.x, o.v), k = c.k, w = k * .0095 * o.near, half = G.wide * size * o.near, ground = at(G.x, G.eye + (G.ground - G.eye) * o.near);
  { const R = k * .13 * o.near; g3.save(); g3.translate(ground.x, ground.y); g3.scale(1, .2); const c = g3.createRadialGradient(0, 0, 0, 0, 0, R); c.addColorStop(0, 'rgba(40,62,30,.36)'); c.addColorStop(.55, 'rgba(40,62,30,.24)'); c.addColorStop(1, 'rgba(40,62,30,0)'); g3.fillStyle = c; g3.beginPath(); g3.arc(0, 0, R, 0, 7); g3.fill(); g3.restore(); }
  const seat = (s) => at(G.x + s * half * .9, o.v), ring = (s) => at(G.x + s * G.ring, G.bar + s * G.ring * G.slope), up = (G.hand[1] - .932) * -1 - (.932 - G.sit), f = 1 / (1 + o.tip * (.932 - G.hand[1])), hand = (s) => at(G.x + s * G.hand[0] * size * o.near * f, o.v - up * G.size * o.near * f);
  for (const s of [-1, 1]) { const r = ring(s), e = seat(s); rope(SW.on ? [r, hand(s), e] : [r, e], w); for (const n of [-1, 0, 1]) for (const [c, w1] of [['#94693f', .0078], ['#d9b685', .0052]]) { g3.strokeStyle = c; g3.lineWidth = k * w1; g3.beginPath(); g3.moveTo(r.x + (n * .0068 - .002) * k, r.y - k * .020); g3.quadraticCurveTo(r.x + (n * .0068 + .004) * k, r.y, r.x + (n * .0068 + .001) * k, r.y + k * .020); g3.stroke(); } }
  const a = at(G.x - half, o.v), b = at(G.x + half, o.v), th = k * .016 * o.near, top = k * .024 * o.near * Math.max(.1, 1 - Math.sin(SW.a) * 1.1), y = a.y - top * .5, wide = b.x - a.x, r = k * .007 * o.near, face = (y0, h, c0, c1) => { const c = g3.createLinearGradient(0, y0, 0, y0 + h); c.addColorStop(0, c0); c.addColorStop(1, c1); g3.fillStyle = c; g3.beginPath(); g3.roundRect(a.x, y0, wide, h, Math.min(h / 2, r)); g3.fill(); };
  face(y, top + th, G.wood[1], G.wood[2]); face(y, top + th * .2, G.wood[0], G.wood[3]);      // the edge, then the top of the board
  if (SW.on) { const c = g3.createRadialGradient(0, 0, 0, 0, 0, wide * .36); c.addColorStop(0, 'rgba(50,30,50,.42)'); c.addColorStop(1, 'rgba(50,30,50,0)'); g3.save(); g3.beginPath(); g3.roundRect(a.x, y, wide, top + th, r); g3.clip(); g3.translate((a.x + b.x) / 2, y + top * .6); g3.scale(1, .35); g3.fillStyle = c; g3.fillRect(-wide, -wide, wide * 2, wide * 2); g3.restore(); }
  g3.fillStyle = 'rgba(255,255,255,.35)'; g3.beginPath(); g3.roundRect(a.x + r, y + top * .06, wide - r * 2, Math.max(1, k * .0022), 2); g3.fill();
}
async function swing() {
  await go('garden'); if (missed) await comfort(); const G = FACE.swing, phone = extra() > 20; await hop([G.x, G.seat + (.932 - G.sit) * G.size, G.size]); SW.on = true; await pet.pose('hang'); T().smile = 1; await zoomTo(phone ? 1.15 : 1.3, phone ? G.x : G.look, .46, 600); hint(`Tap to push ${FACE.him}.`);
  let amp = 0, goal = 0, last = performance.now(), ph = 0, pushed = last, fun = 0, air = 0;
  pushIt = () => { pushed = lastTouch = performance.now(); if (amp < .03) ph = 0; goal = Math.min(.62, goal + .15); noise(.18, 420, .25); T().smile = 1; T().lid = 1; setTimeout(() => T().lid = 0, 350); if (fun < 20) { fun += 4; need.fun = clamp(need.fun + 4); } if (!speaking && (goal < .16 || goal > .5)) say('swing'); };
  await new Promise(done => { const f = () => {
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000), stop = wish || now - pushed > 9000; last = now; ph += dt * 2.75; goal = stop ? 0 : Math.max(0, goal - dt * .04); amp += (goal - amp) * Math.min(1, dt * (stop ? 2.6 : 1.5));
    const a = SW.a = amp * Math.sin(ph), v = amp * Math.cos(ph), o = onSwing(a), p = at(G.x, o.v + (.932 - G.sit) * G.size * o.near);
    pet.cx = p.x / room.clientWidth; pet.floor = p.y / room.clientHeight; pet.size = G.size * o.near * p.k / room.clientHeight; pet.tip = o.tip;
    pet.kick = Math.sin(ph + .85) * Math.min(1, amp * 2);                                // feet out on the way to us, tucked under on the way back
    T().headY = v * 1.1; T().earL = -v * .55; T().earR = v * .55; T().tail = v * .5;      // the head and ears come a moment later
    const w = Math.sin(ph) > 0; if (amp > .1 && w !== air) noise(.3, 380 + amp * 500, .05 + amp * .12); air = w;
    stop && amp < .02 ? done() : requestAnimationFrame(f); }; f(); });
  pushIt = null; hint(''); SW.a = 0; pet.kick = pet.tip = 0; Object.assign(T(), { headY: 0, earL: 0, earR: 0, tail: 0 }); stand(); await zoomTo(1, undefined, undefined, 450); await pet.pose('neutral'); SW.on = false; await hop(null);
}
let grab = null;                                      // the student holds the pet itself
async function slide() {                                // the student pulls the pet up the slide and lets go: one pull, one ride
  await go('garden'); if (missed) await comfort(); const [top, low] = FACE.slide, C = FACE.slideCam, side = Math.sign(top[0] - low[0]), word = `Drag ${FACE.him} up the slide, then let go.`;
  const phone = extra() > 20, mid = C[3]; await hop(low); await pet.pose('sit'); await zoomTo(phone ? 1.3 : C[0], phone ? mid : C[1], C[2], 600);      // a narrow screen keeps the whole slide in the middle T().smile = 1; hint(word);
  let k = 0, goal = 0, v = 0, from = 0, held = false, rides = 0, seen = performance.now(), last = seen, end = false;
  const along = (e) => { const r = room.getBoundingClientRect(), a = at(low[0], low[1]), b = at(top[0], top[1]), x = b.x - a.x, y = b.y - a.y; return ((e.clientX - r.left - a.x) * x + (e.clientY - r.top - a.y) * y) / (x * x + y * y); };
  const on = (e) => { const r = room.getBoundingClientRect(), b = petBox(); return Math.abs(e.clientX - r.left - b.x) < b.s * .34 && e.clientY - r.top < b.y + b.s * .08 && e.clientY - r.top > b.y - b.s * 1.02; };
  grab = { down(e) { seen = lastTouch = performance.now(); if (!on(e)) return false; held = true; v = 0; from = along(e) - k; goal = k; T().gazeY = -.7; T().headY = -.5; pop(); return true; }, move(e) { if (!held) return; seen = performance.now(); goal = Math.max(0, Math.min(1, along(e) - from)); }, up() { if (!held) return; held = false; seen = performance.now(); rides = k > .25 ? rides + 1 : rides; T().gazeY = T().headY = 0; if (k > .25) { noise(.5 + k * .5, 1400, .25); T().earL = -.4; T().earR = .4; T().smile = 1; need.fun = clamp(need.fun + (rides < 5 ? 6 : 1)); if (!speaking) say('slide'); } } };
  pushIt = (e) => { if (k < .02 && !held && !on(e)) end = true; };      // a tap on the grass: she gets off
  canvas.style.touchAction = 'none';
  await new Promise(done => { const f = () => { const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    if (held) { k += (goal - k) * Math.min(1, dt * 14); T().armL = .25; T().armR = -.25; } else if (k > 0) { v += dt * 2.6; k -= v * dt; if (k <= 0) { k = 0; if (v > .7) { thud(); pop(); pet.vel.sq -= 1.2 + v; sparkle(4); } v = 0; T().earL = T().earR = T().armL = T().armR = 0; } }
    T().rot = side * .13 * Math.min(1, k * 3); spot = low.map((n, i) => n + (top[i] - n) * k); cam += (camFor(mid) - cam) * Math.min(1, dt * 6); stand(); if (held) hint('Now let go!'); else if (!k) hint(word);
    !held && !k && (end || wish || now - seen > 12000) ? done() : requestAnimationFrame(f); }; f(); });
  grab = pushIt = null; canvas.style.touchAction = ''; hint(''); T().rot = 0; await zoomTo(1, lens[1], lens[2], 500); await pet.pose('neutral'); await hop(null); T().smile = 1;
}
async function ball2() {
  await go('garden'); if (missed) await comfort(); const o = await pic('ball'), e = $('food'); e.src = o.src; e.hidden = false; delete e.dataset.on; const s = say('ball'), b0 = petBox(), w = b0.s * .2, a = at(FACE.ball[0], FACE.ball[1]); e.style.width = e.style.height = w + 'px'; let rot = 0;
  const fly = (f, t, ms, h) => new Promise(r => { const t0 = performance.now(); (function g() { const k = Math.min(1, (performance.now() - t0) / ms), x = f.x + (t.x - f.x) * k, y = f.y + (t.y - f.y) * k - Math.sin(k * Math.PI) * h; rot += 7; e.style.transform = `translate(${x - w / 2}px, ${y - w / 2}px) rotate(${rot}deg)`; T().gazeX = Math.max(-1, Math.min(1, (x - b0.x) / b0.s * 2)); T().gazeY = -.5; T().turnX = T().gazeX * .6; k < 1 ? requestAnimationFrame(g) : r(); })(); });
  e.style.transform = `translate(${a.x - w / 2}px, ${a.y - w / 2}px)`;
  const head = () => { const b = petBox(); return { x: b.x, y: b.y - b.s * .66 }; }; let fun = 0;
  await play(`Tap to throw the ball to ${FACE.him}.`, async () => {                                  // one tap, one throw: the pet heads it back
    noise(.1, 700, .12); await fly(a, head(), 620, 120); thud(); pop(); pet.vel.sq -= 2; T().headY = -1; flap(.3, 2, 110); const up = pet.jump(.35); await fly(head(), a, 700, 130); thud(); await up; T().headY = 0; T().smile = 1; if (fun < 20) { fun += 4; need.fun = clamp(need.fun + 4); } });
  e.hidden = true; T().gazeX = T().turnX = T().gazeY = 0; T().smile = 1; await s;
}
async function garden() { await go('garden'); await snack(0); }
/* ---------- using the things in the rooms: the pet goes there and the student does it with the hand ---------- */
const still = (x0, y0, x1, y1) => { const a = at(x0 / 1344, y0 / 756), b = at(x1 / 1344, y1 / 756); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: b.x - a.x, h: b.y - a.y, l: a.x, t: a.y }; };
async function near([x0, , x1], off = .17) {                    // she walks up to the thing and stands beside it, on the side of the middle of the room
  if (prop) { prop = null; setProp(); } const u = (x0 + x1) / 2688, P0 = PLACES[place], to = [Math.max(.13, Math.min(.87, u + (u < .5 ? off : -off))), P0[1], P0[2] * .92]; await stroll(to); T().turnX = u < to[0] ? -.8 : .8; T().gazeX = T().turnX; return u < to[0] ? -1 : 1;
}
async function stroll(to) {                                    // small steps from foot to foot
  plant(); const f = spot || [.5, ...PLACES[place].slice(1)], far = Math.abs(to[0] - f[0]) + Math.abs(to[1] - f[1]), ms = Math.max(420, far * 2600), d = Math.sign(to[0] - f[0]); if (far < .01) return; T().turnX = d * .7; T().gazeX = d * .6;
  const step = setInterval(() => { stroll.n = -(stroll.n || 1); T().rot = .055 * stroll.n + d * .02; T().armL = .22 * stroll.n; T().armR = .22 * stroll.n; T().sq = .02; setTimeout(() => { T().sq = -.02; thud(); }, 110); }, 215); await slideTo(to, ms); clearInterval(step); Object.assign(T(), { rot: 0, armL: 0, armR: 0, sq: 0, turnX: 0, gazeX: 0 });
}
async function backHome() { T().turnX = T().gazeX = T().gazeY = T().turnY = 0; $('grow').hidden = true; if (place === 'kitchen') { $('fade').classList.add('on'); await wait(180); spot = FACE.seat; prop = 'table'; stand(); $('fade').classList.remove('on'); return; } await stroll([.5, ...PLACES[place].slice(1)]); spot = null; stand(); }
// waits until the student (or the helper hand) has finished the job; a job nobody touches for 25 seconds is put away
const work = (make) => new Promise(done => { let t = performance.now(); const j = make(() => { clearInterval(w); setJob(null); done(true); }), u = j.use; j.use = (x, y) => { t = performance.now(); u(x, y); }; const w = setInterval(() => { if (job !== j) { clearInterval(w); done(false); } else if (j.auto || hold) t = performance.now(); else if (performance.now() - t > 25000) { clearInterval(w); setJob(null); done(false); } }, 300); busy = false; setJob(j); });
const hands = async (make) => { const ok = await work(make); busy = true; return ok; };
const moved = (o, x, y, d) => { if (Math.hypot(x - (o.x ?? -1e4), y - (o.y ?? -1e4)) < petBox().s * d) return false; o.x = x; o.y = y; return true; };
const steam = (x, y) => add({ k: 'dot', x: x + rnd(-14, 14), y, vx: rnd(-8, 8), vy: rnd(-60, -35), r: rnd(6, 13), life: rnd(.9, 1.6), c: 'rgba(255,255,255,.34)' });
const USE = {
  async water(t) {                                             // the flowers drink and grow
    const b = still(...t), side = await near(t); say('water'); const e = $('grow'), z = at(0, 0), m = .05, L = b.l - b.w * m, O = b.t - b.h * m; let n = 0; const o = {};
    Object.assign(e.style, { left: L + 'px', top: O + 'px', width: b.w * (1 + 2 * m) + 'px', height: b.h * (1 + m) + 'px', backgroundImage: `url(img/room_${place}.webp)`, backgroundSize: `${z.k * 1344 / 756}px ${z.k}px`, backgroundPosition: `${z.x - L}px ${z.y - O}px`, transform: 'scale(1)' }); e.hidden = false;
    const ok = await hands(done => ({ pic: 'can', size: .30, home: [(b.x - at(0, 0).x) / at(0, 0).k * 756 / 1344 - side * .10, Math.max(.16, 1 - (room.clientHeight - b.t) / at(0, 0).k - .06)], hint: 'Water the flowers.', path: (k) => ({ x: b.x + (k % 2 ? .05 : -.02) * petBox().s + .1 * petBox().s, y: b.t - .10 * petBox().s, ms: 260 }),
      use(x, y) { const s = petBox().s, sx = x - .13 * s, sy = y + .01 * s, on = Math.abs(sx - b.x) < b.w * .5 + .10 * s && sy < b.t + b.h * .6 && sy > b.t - .5 * s; job.turn = on ? -24 : 0; placeTool(x, y); watch(x, y); if (!on) return; for (let k = 0; k < 3; k++) add({ k: 'dot', x: sx + rnd(-7, 7), y: sy, vx: rnd(-40, 5), vy: rnd(30, 90), g: 700, r: rnd(1.6, 3.2), life: .55, c: 'rgba(150,205,245,.95)' }); if (Math.random() < .3) noise(.2, 2400, .12, 0, true); n++; e.style.transform = `scale(${1 + .16 * Math.min(1, n / 34)}) rotate(${Math.sin(n / 3) * .8}deg)`; if (n > 36) done(); } }));
    if (ok) { for (let i = 0; i < 9; i++) add({ k: 'spark', x: b.x + rnd(-.6, .6) * b.w, y: b.y + rnd(-.6, .5) * b.h, r: rnd(7, 14), life: .9, t: -i * .07 }); ding(); need.fun = clamp(need.fun + 6); T().smile = 1; await show('happy'); }
  },
  async window(t) {                                            // a butterfly comes in and sits on her nose
    const b = still(...t), P0 = PLACES[place]; if (prop) { prop = null; setProp(); } await stroll([.5 + (b.x / room.clientWidth - .5) * .25, P0[1], P0[2]]); const s = say('window'), im = await pic('fly'), e = $('food'); e.src = im.src; delete e.dataset.on; e.hidden = false; const w = petBox().s * .15, t0 = performance.now(); let x = b.x, y = b.y; e.style.width = e.style.height = w + 'px';
    await new Promise(done => { const f = () => { const k = (performance.now() - t0) / 1000, q = petBox(), m = mouthAt(), nose = { x: m.x, y: m.y - q.s * .075 }, go = Math.min(1, Math.max(0, (k - 6) / 1.4)), sit = k > 7.4 && k < 9.6, out = Math.max(0, k - 9.6); let tx = q.x + Math.sin(k * 1.15) * q.s * .5, ty = q.y - q.s * (.72 + .16 * Math.sin(k * 2.3)); tx += (nose.x - tx) * go; ty += (nose.y - ty) * go; if (out) { tx = b.x; ty = b.y; } x += (tx - x) * (sit ? .5 : .05); y += (ty - y) * (sit ? .5 : .05); const flapW = sit ? .55 + .45 * Math.abs(Math.sin(k * 3)) : .35 + .65 * Math.abs(Math.sin(k * 16)); e.style.transform = `translate(${x - w / 2}px, ${y - w * .62}px) rotate(${Math.sin(k * 2) * 12}deg) scaleX(${flapW})`; if (!sit) watch(x, y); else { T().gazeX = T().turnX = 0; T().gazeY = .5; T().smile = 1; } if (k > 7.6 && !f.said) { f.said = true; say('tickle'); T().headR = .04; } k < 11.4 ? requestAnimationFrame(f) : done(); }; f(); });
    e.hidden = true; await s; T().headR = 0; need.fun = clamp(need.fun + 6); await show('wave');
  },
  async stars() { T().gazeY = -.9; T().turnY = -.6; const s = say('stars'); for (let i = 0; i < 16; i++) { const p = at(rnd(.1, .9), rnd(.05, .42)); add({ k: 'spark', x: p.x, y: p.y, r: rnd(8, 18), life: 1.1 }); if (i % 3 === 0) tone(rnd(1400, 2400), rnd(1400, 2400), .2, .04); T().gazeX = Math.sin(i / 3) * .8; T().turnX = T().gazeX * .6; await wait(210); } await s; },
  async cook(t) {                                              // shake the pan on the fire, then eat at the table
    if (need.hunger > 94) return show('full'); const b = still(...FACE.stove), side = await near(FACE.stove, .20); const s = say('cook'); let n = 0, ready = false; const o = {}, fire = setInterval(() => { for (let k = 0; k < 3; k++) add({ k: 'dot', x: b.x + rnd(-.32, .32) * b.w, y: b.t + 8, vy: rnd(-70, -40), vx: rnd(-6, 6), r: rnd(2, 5), life: .35, c: pick(['#ffb03a', '#ff7f2a', '#6fb5ff']) }); if (n) { steam(b.x, b.t - 20); if (Math.random() < .5) noise(.3, 4200, .07, 0, true); } }, 110);
    noise(.25, 1800, .3); const ok = await hands(done => ({ pic: 'pan', size: .38, home: [FACE.stove[0] / 2688 + FACE.stove[2] / 2688, FACE.stove[1] / 756 - .035], hint: 'Shake the pan to cook the pancakes.', path: (k) => ({ x: b.x + (k % 2 ? .07 : -.07) * petBox().s, y: b.t - .03 * petBox().s, ms: 190 }),
      use(x, y) { watch(x, y); const q = petBox().s; if (Math.hypot(x - b.x, y - b.t) > q * .34 || !moved(o, x, y, .05)) return; n++; steam(x, y); noise(.08, 3600, .22); for (let k = 0; k < 2; k++) add({ k: 'dot', x: x + rnd(-.08, .08) * q, y, vx: rnd(-90, 90), vy: rnd(-190, -80), g: 700, r: rnd(1.5, 3), life: .5, c: '#ffe2a0' }); if (n === 12) hint('Mmm, it smells good! A little more.'); if (n > 26 && !ready) { ready = true; done(); } } }));
    clearInterval(fire); await s; if (!ok) return; ding(); T().smile = 1; await jump(.5); await backHome(); meal = eating(FOOD.length - 1); setJob(meal); T().gazeY = .8; T().turnY = .5; await say('table'); return 'stay';
  },
  async tea(t) {
    if (prop !== 'table' && place === 'kitchen') { spot = FACE.seat; prop = 'table'; stand(); } const s = say('tea'); let n = 0; const puff = setInterval(() => job && steam(job.x, job.y - job.size * petBox().s * .4), 260);
    await hands(done => ({ pic: 'cup', size: .20, home: PROPS.table.plate, hint: `Give ${FACE.him} the tea, slowly.`, path: () => { const m = mouthAt(); return { x: m.x, y: m.y + .06 * petBox().s, ms: 620, back: true }; },
      use(x, y) { const d = watch(x, y - .05 * petBox().s); if (speaking && d > .3) return; if (speaking) hush(); pet.talking = d < .3; T().mouth = d < .3 ? .35 : 0; if (d > .09 || job.sip) return; const j = job; j.sip = true; j.turn = -14; placeTool(x, y, 120); noise(.5, 1100, .2); T().lid = 1; setTimeout(() => { T().mouth = 0; pet.talking = false; T().lid = 0; T().smile = 1; j.turn = 0; n++; need.energy = clamp(need.energy + 4); sliders(); setTimeout(() => j.sip = false, 500); if (n > 3) done(); }, 620); } }));
    clearInterval(puff); pet.talking = false; T().mouth = 0; await s; if (n > 3) { T().smile = 1; T().lid = 1; const y = say('yummy'); await shake('bend', .16, 5, 260); T().lid = 0; await y; }
  },
  async hands(t) {                                             // soap on the paws, then the water washes it off
    const b = still(...FACE.sink); await near(FACE.sink, .15); const s = say('hands'); let n = 0; const o = {}, run = setInterval(() => { for (let k = 0; k < 3; k++) add({ k: 'dot', x: b.x + rnd(-3, 3), y: b.t + b.h * .25, vy: 170, g: 500, r: rnd(2, 3.4), life: .22, c: 'rgba(170,215,245,.95)' }); if (Math.random() < .4) noise(.25, 2600, .07, 0, true); }, 60);
    const ok = await hands(done => ({ pic: 'soap', size: .17, home: [FACE.sink[0] / 1344 + .06, FACE.sink[1] / 756 - .05], hint: `Rub ${FACE.his} paws with the soap.`, path: (k) => { const q = petBox(); return { x: q.x + (k % 2 ? .17 : -.17) * q.s + rnd(-9, 9), y: q.y - .27 * q.s + rnd(-9, 9), ms: 200 }; },
      use(x, y) { const q = onBody(x, y), p = petBox(); watch(x, y); if (Math.abs(q.u) > .30 || q.v < .5 || q.v > .82 || !moved(o, x, y, .05)) return; n++; noise(.1, 1900, .18); for (let k = 0; k < 4; k++) foam.push({ u: q.u + rnd(-.05, .05), v: q.v + rnd(-.04, .04), r: rnd(.010, .022), s: 0, to: 1, slide: 0 }); add({ k: 'bubble', x, y, vx: rnd(-25, 25), vy: rnd(-80, -35), r: rnd(5, 13), life: rnd(1.4, 2.6) }); T().armL = T().armR = n % 2 ? .12 : -.12; if (n > 22) done(); } }));
    T().armL = T().armR = 0; for (const f of foam) { f.slide = rnd(.3, .6); f.to = 0; } clearInterval(run); await s; if (ok) { need.clean = clamp(need.clean + 12); ding(); sparkle(7); T().smile = 1; await say('clean'); } foam = [];
  },
  async mirror(t) {                                            // she looks at herself while the student combs her
    await near(t, .15); const s = say('mirror'); let n = 0; const o = {}; const ok = await hands(done => ({ pic: 'comb', size: .20, home: [(t[0] + t[2]) / 2688 - .17, .60], hint: `Comb ${FACE.his} head.`, path: (k) => { const q = petBox(); return { x: q.x + (k % 2 ? .12 : -.12) * q.s, y: q.y - (.72 - .05 * (k % 4)) * q.s, ms: 210 }; },
      use(x, y) { const q = onBody(x, y); if (Math.abs(q.u) > .2 || q.v > FACE.chin || q.v < FACE.top - .05 || !moved(o, x, y, .05)) return; n++; noise(.12, 2900, .13); T().headR = q.u * .5; T().lid = n % 6 < 4 ? 1 : 0; T().smile = 1; if (n % 4 === 0) add({ k: 'spark', x, y, r: rnd(7, 13), life: .7 }); if (n > 24) done(); } }));
    T().lid = T().headR = 0; await s; if (ok) { sparkle(10); need.fun = clamp(need.fun + 5); await show('proud', 'yay'); }
  },
  async hug(t) {                                               // her own soft toy
    await near(t, .14); await pet.pose('love'); const im = await pic('toy'), e = $('food'), s = say('hug'); e.src = im.src; delete e.dataset.on; e.hidden = false; const t0 = performance.now(); await new Promise(done => { const f = () => { const k = (performance.now() - t0) / 1000, q = petBox(), w = q.s * .25; e.style.width = e.style.height = w + 'px'; T().bend = Math.sin(k * 2.2) * .28; T().headR = Math.sin(k * 2.2) * .05; e.style.transform = `translate(${q.x - w / 2 + Math.sin(k * 2.2) * q.s * .012}px, ${q.y - q.s * .335 - w / 2}px) rotate(${Math.sin(k * 2.2) * 7}deg)`; k < 5.5 ? requestAnimationFrame(f) : done(); }; f(); }); e.hidden = true; await s; T().bend = T().headR = 0; need.fun = clamp(need.fun + 8);
  },
  async blocks(t) {                                            // a tower: bring the blocks one by one, the last one makes it fall
    await near(t, .24); const im = await pic('block'), base = { u: Math.min(.70, Math.max(.30, spot[0] + (spot[0] < .5 ? .17 : -.17))), y: PLACES[place][1] + .005 }, box = $('blocks'), s = say('blocks'); box.replaceChildren(); let n = 0; const w = petBox().s * .15, spotOf = (k) => { const p = at(base.u, base.y); return { x: p.x + Math.sin(k * 2.1) * w * .10, y: p.y - w * (k + .5) * .86 }; };
    const put = (k) => { const i = im.cloneNode(), p = spotOf(k); Object.assign(i.style, { width: w + 'px', height: w + 'px', left: p.x - w / 2 + 'px', top: p.y - w / 2 + 'px', filter: `hue-rotate(${k * 75}deg)` }); box.append(i); thud(); pop(); }; put(0);
    const ok = await hands(done => ({ pic: 'block', size: .15, home: [base.u + (base.u > .5 ? .13 : -.13), base.y - .05], hint: 'Put the block on the tower.', path: () => ({ ...spotOf(n + 1), ms: 520, back: true }), use(x, y) { const p = spotOf(n + 1); watch(x, y); if (job.wait || Math.hypot(x - p.x, y - p.y) > w * .55) return; put(++n); T().smile = 1; if (n === 5) return done(); const j = job; j.wait = true; hold = null; home(); setTimeout(() => j.wait = false, 250); } }));
    await s; if (ok) { const y = say('proud'); await jump(.8); await y; [...box.children].forEach((i, k) => i.animate([{ transform: 'none' }, { transform: `translate(${(k % 2 ? 1 : -1) * k * w * .55}px, ${k * w * .82}px) rotate(${(k % 2 ? 1 : -1) * k * 70}deg)` }], { duration: 480 + k * 50, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' })); noise(.5, 600, .5); await wait(560); need.fun = clamp(need.fun + 10); await show('laugh'); } box.replaceChildren();
  },
  async clock(t) {                                             // the big clock shows the real time, in English words
    const d = new Date(), h = d.getHours() % 12, m = d.getMinutes(), W = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], r = Math.round(m / 5) * 5, N = { 0: '', 5: 'five', 10: 'ten', 15: 'quarter', 20: 'twenty', 25: 'twenty-five', 30: 'half' }, H = W[r > 30 ? (h + 1) % 12 : h], txt = r === 0 || r === 60 ? `${H} o'clock` : r <= 30 ? `${N[r]} past ${H}` : `${N[60 - r]} to ${H}`;
    const c = $('clock'), g = c.getContext('2d'); c.width = c.height = 400; g.translate(200, 200); g.fillStyle = '#fffaf2'; g.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--main'); g.lineWidth = 16; g.beginPath(); g.arc(0, 0, 184, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#4b3a3a'; g.font = '700 34px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) g.fillText(i, Math.sin(i * Math.PI / 6) * 146, -Math.cos(i * Math.PI / 6) * 146); g.lineCap = 'round'; const hand = (a, l, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * l, -Math.cos(a) * l); g.stroke(); }; hand((h + m / 60) * Math.PI / 6, 84, 13, '#4b3a3a'); hand(m * Math.PI / 30, 126, 8, '#4b3a3a'); g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill();
    await near(t, .2); c.hidden = false; c.style.left = spot[0] > .5 ? '12%' : '58%'; const tick = setInterval(() => tone(1700, 900, .03, .08), 500), s = say('clock'); await s; bubble.textContent = `It's ${txt}.`; bubble.classList.add('on'); await wait(3200); bubble.classList.remove('on'); clearInterval(tick); c.hidden = true;
  },
  async bin(t) {                                               // tidy up: three paper balls into the bin
    const b = still(...t); await near(t, .22); const s = say('bin'); let n = 0; const ok = await hands(done => ({ pic: 'ball', size: .10, home: [.42, .93], hint: 'Put the paper in the bin.', draw() { tg.clearRect(0, 0, 256, 256); tg.fillStyle = '#fbf7ee'; tg.strokeStyle = '#cfc6b4'; tg.lineWidth = 5; tg.beginPath(); for (let i = 0; i < 11; i++) { const a = i * .571, r = i % 2 ? 104 : 84; tg.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } tg.closePath(); tg.fill(); tg.stroke(); tg.beginPath(); tg.moveTo(70, 100); tg.lineTo(128, 130); tg.lineTo(178, 92); tg.moveTo(128, 130); tg.lineTo(112, 190); tg.stroke(); }, path: () => ({ x: b.x, y: b.t, ms: 520, back: true }), use(x, y) { watch(x, y); if (job.wait || Math.abs(x - b.x) > b.w * .6 || y < b.t - b.h * .5 || y > b.t + b.h) return; thud(); pop(); n++; T().smile = 1; if (n > 2) return done(); const j = job; j.wait = true; hold = null; j.home = [.34 + n * .07, .94]; home(); setTimeout(() => j.wait = false, 250); } }));
    await s; if (ok) { ding(); need.fun = clamp(need.fun + 4); await show('happy'); }
  },
  async warm(t) { await near(t, .2); await pet.pose('neutral'); const s = say('warm'); for (let i = 0; i < 9; i++) { T().armL = -.35; T().armR = .35; T().lid = i % 4 > 1 ? 1 : 0; T().bend = i % 2 ? .08 : -.08; T().smile = 1; if (i % 2) noise(.03, 3000, .5); const b = still(...t); add({ k: 'dot', x: b.x + rnd(-20, 20), y: b.y + 10, vy: -90, vx: rnd(-20, 20), r: rnd(2, 4), life: .9, c: '#ffb45a' }); await wait(420); } await s; Object.assign(T(), { armL: 0, armR: 0, lid: 0, bend: 0 }); need.energy = clamp(need.energy + 5); },
  async clothes() { run.later = 'clothes'; },
};
async function use(t) { const k = t[4]; lastTouch = performance.now(); quit = false; const done = act(async () => { if (missed) await comfort(); if (touchy() && !['cook', 'tea', 'window', 'hug', 'clock'].includes(k)) return refuse(); const r = await USE[k](t); if (!quit) gain(k); pet.talking = false; T().mouth = 0; $('food').hidden = $('clock').hidden = true; $('blocks').replaceChildren(); if (quit) { $('grow').hidden = true; spot = place === 'kitchen' ? FACE.seat : null; prop = place === 'kitchen' ? 'table' : null; stand(); return; } if (r !== 'stay') { await pet.pose(body = careBody()); rest(); await backHome(); } }); using = done; await done; using = null; if (run.later) { const l = run.later; run.later = null; run(l); } }

const ACTS = {
  hello: ['Say hello', async () => { if (missed) return comfort(); if (touchy()) { const s = say('hello'); await look(-.3, .2, 900); await look(0, .2, 300); return s; } T().smile = 1; T().lid = 1; await jump(.6); T().lid = 0; const s = say('hello'); flap(.28, 6, 260); await look(-.4, 0, 700); await look(.4, 0, 700); await look(0, 0, 100); await s; }],
  dance: ['Dance', async () => { if (missed) await comfort(); if (need.hunger < 15) return refuse(); cross = 0; await pet.pose(careBody()); const s = say('dance'); const notes = [523, 659, 784, 659, 587, 698, 880, 698]; await s;
    const beat = 250, drum = (i) => { tone(notes[i % 8], notes[i % 8], .2, .07, 0, 'triangle'); if (i % 2 === 0) tone(130, 65, .14, .2); else noise(.05, 5000, .12); }, swap = async (p) => { if (pet.name === p) return; T().sq = -.09; await wait(70); await pet.pose(p, .045); pet.vel.sq += 1.1; T().sq = 0; };      // the picture changes while she is down, so no second arm is seen
    T().smile = .6; const moves = [
      (k, i) => { T().x = .085 * k; T().bend = .30 * k; T().headR = -.08 * k; T().armL = k > 0 ? .30 : -.06; T().armR = k < 0 ? -.30 : .06; T().turnX = k * .7; T().rot = .025 * k; T().sq = -.035; setTimeout(() => { T().sq = .02; thud(); }, 120); },      // side steps
      (k, i) => { T().x = 0; T().rot = 0; T().turnX = 0; T().headY = i % 2 ? .6 : -.5; T().bend = .12 * k; T().armL = i % 2 ? .34 : .05; T().armR = i % 2 ? -.34 : -.05; pet.jump(i % 2 ? .45 : .2); },      // hands up, hop, hop
      (k, i) => { const a = i % 8 * Math.PI / 4; T().x = Math.sin(a) * .06; T().bend = Math.cos(a) * .42; T().headR = -Math.cos(a) * .09; T().headY = Math.sin(a) * .5; T().armL = .2 * Math.cos(a); T().armR = .2 * Math.cos(a); T().turnX = Math.sin(a) * .8; T().tail = k * .4; },      // round and round with the hips
      (k, i) => { T().x = 0; T().bend = 0; T().headR = .07 * k; T().headY = .2; T().turnX = -.3 * k; T().armL = .34 * (i % 2 ? 1 : .2); T().armR = -.1; T().sq = i % 2 ? .03 : -.04; }];      // waves to the music
    for (let i = 0; i < 48; i++) { const part = Math.floor(i / 8) % 4, t0 = performance.now(); if (i % 8 === 0) { await swap(part === 3 ? 'wave' : 'neutral'); } drum(i); moves[part](i % 2 ? 1 : -1, i); T().lid = i % 16 > 12 ? 1 : 0; if (i % 8 === 7) { pet.jump(.8); sparkle(3); } if (i % 4 === 0) { const q = petBox(); add({ k: 'spark', x: q.x + rnd(-.35, .35) * q.s, y: q.y - rnd(.5, .95) * q.s, r: rnd(7, 13), life: 1 }); } await wait(Math.max(40, beat - (performance.now() - t0))); }
    T().headY = T().headR = T().rot = T().turnX = T().tail = T().lid = 0; await swap('neutral');
    T().x = T().bend = T().armL = T().armR = 0; await pet.pose('happy', .12); await jump(1); await wait(500); need.fun = clamp(need.fun + 25); need.energy = clamp(need.energy - 10); save.weight = Math.max(25, save.weight - 6); }],
  study: ['Study', () => show('study')],
  book: ['Read a book', async () => { await go('living'); await show('study', 'book'); need.fun = clamp(need.fun + 6); }],
  clothes: ['Clothes shop', null], toys: ['Toys', null],
  sofa: ['Sit on the sofa', async () => {
    await go('living'); const back = $('back'), C = FACE.sofaCam, sit = async (on) => { const src = `img/room_living${on ? '_sofa' : ''}.webp`; const i = new Image(); i.src = src; await i.decode().catch(() => {}); back.src = src; };
    await stroll([sofaAt()[0] + .17, PLACES.living[1] - .06, PLACES.living[2] * .86]); T().turnX = -.8; T().gazeX = -.8; await wait(260); const close = zoomTo(C[0], C[1], C[2], 700);
    T().sq = -.1; await wait(140); T().sq = .05; pop(); await pet.pose('neutral'); const fly = slideTo(sofaAt(), 560, .16); await wait(360); pet.pose('sofa', .16); T().turnX = T().gazeX = 0; await fly; await sit(true); thud(); noise(.25, 260, .3); pet.vel.sq -= 1.5; T().sq = 0; await close;
    T().smile = 1; T().lid = 1; await wait(500); T().lid = 0; const s = say('look'); await look(.7, 0, 1200); await look(0, 0, 700); await s; seat = performance.now() + 20000; hint(`Tap ${FACE.him} to talk. Tap the floor to stand up.`);
    while (performance.now() < seat) { await pick([async () => look(rnd(-.9, .9), rnd(-.3, .2), rnd(900, 1700)), async () => { T().bend = .16; await wait(900); T().bend = -.12; await wait(900); T().bend = 0; }, async () => { T().headR = pick([-.10, .10]); T().smile = 1; await wait(1300); T().headR = 0; }, async () => { T().headY = -.5; T().lid = .7; noise(.7, 420, .07); await wait(900); T().headY = 0; T().lid = 0; }, async () => { T().earL = -.3; await wait(140); T().earL = 0; await wait(400); }])(); if (chat) { const c = chat; chat = null; seat = Math.max(seat, performance.now() + 7000); T().smile = 1; T().turnX = T().gazeX = 0; await say(c); } need.energy = clamp(need.energy + .8); }
    hint(''); rest(); const far = zoomTo(1, C[1], C[2], 760); await sit(false); T().sq = .05; pop(); pet.pose('neutral', .16); await slideTo([sofaAt()[0] + .17, PLACES.living[1] - .06, PLACES.living[2] * .86], 520, .10); thud(); pet.vel.sq -= 1.4; T().sq = 0; await far; await stroll([.5, ...PLACES.living.slice(1)]); spot = null; stand(); sliders(); }],
  tub: ['Take a bath', tub], brush: ['Brush teeth', brush], lamp: ['Lamp on / off', null],
  swing: ['Swing', swing], slide: ['Slide', slide], ball: ['Play ball', ball2],
  fridge: ['Open the fridge', null],
  shower: ['Take a shower', shower],
  sleep: ['Go to sleep', async () => { await go('bedroom'); await show('sleepy'); await say('night'); if (!missed && !touchy()) await jump(.8); $('fade').classList.add('on'); await wait(220); canvas.style.opacity = 0; $('bedin').hidden = $('bedup').hidden = false; asleep = true; cam = camFor(FACE.bedAt || .48); stand(); const str = lights.string; lights.string = false; drawLights(); lights.string = str; await wait(60); $('fade').classList.remove('on'); z(); zzz = setInterval(z, 1500); for (let i = 0; i < 18 && asleep; i++) { if (i % 5 === 1) noise(1.3, 260, .18); await wait(500); }
    need.energy = 100; $('fade').classList.add('on'); await wait(220); cam = .5; stand(); await wake(); await pet.pose(body = careBody(), .01); await wait(60); $('fade').classList.remove('on'); T().lid = .6; await wait(500); T().lid = 0; T().sq = .08; await wait(350); T().sq = 0; const low = missed ? 'sad' : need.hunger < 15 ? 'starving' : need.hunger < 30 ? 'hungry' : need.clean < 20 ? 'dirty' : need.fun < 25 ? 'look' : null, s = say(low || 'morning'); if (!low) await jump(.8); await s; }],      // the words fit how the pet really feels
  carrots: [FACE.dig || 'Pull a carrot', garden],
  mud: ['Jump in the mud', async () => { await go('garden'); if (missed) await comfort(); const splash = () => { const b = petBox(); splat(); spray(26, pick(['#7a4f2c', '#8a5b34', '#6b4325']), b.x, b.y - 4, 420); };
    await hop(FACE.mud); splash(); await pet.pose('dirty', .1); const s = say('mud'); let jumps = 0; await play(`Tap ${FACE.him} to jump in the mud.`, async () => { await jump(1); splash(); return ++jumps > 5; }, 7000); await flap(.3, 6, 120); await s; need.clean = 8; T().mud = pet.val.mud = 1; need.fun = clamp(need.fun + 30); need.hunger = clamp(need.hunger - 6); save.weight = Math.max(25, save.weight - 5); sliders(); await pet.pose('neutral', .2); T().smile = 1; await wait(500); await dirty(); }],
  jump: ['Jump', async () => { if (missed) await comfort(); if (need.hunger < 15) return refuse(); cross = 0; await show('happy'); need.fun = clamp(need.fun + 8); }],
  sick: ['Feel sick', async () => { body = 'sick'; await pet.pose('sick'); T().lid = .45; T().curve = .6; await say('sick'); await shake('headR', .04, 4, 300); await wait(600); }],
  well: ['All better', async () => { Object.assign(need, { hunger: 70, clean: 70, energy: 70, fun: 70 }); save.weight = 30; missed = false; cross = 0; note(); body = 'neutral'; await pet.pose(body); rest(); const s = say('better'); T().smile = 1; T().lid = 1; await jump(.9); T().lid = 0; await s; }],
};
const PRICE = {};                                      // playing in the garden is free
const HERE = { living: ['gift', 'hello', 'repeat', 'dance', 'book', 'sofa', 'toys', 'clothes', 'home', 'trip', 'photo', 'album'], kitchen: ['fridge', 'home', 'photo'], bath: ['tub', 'shower', 'brush', 'things', 'photo'], bedroom: ['sleep', 'lamp', 'clothes', 'home', 'photo'], garden: ['toys', 'swing', 'slide', 'ball', 'carrots', 'mud', 'jump', 'trip', 'photo'] };

/* ---------- needs change the body and the resting face ---------- */
// Her shape is always the same picture; hunger and food make it thinner or rounder little by little, and sadness comes in little by little.
function careBody() {
  if (missed) return prop ? 'neutral' : 'sad';
  if (performance.now() < cross) return 'grumpy';
  if (prop || job || place === 'kitchen') return 'neutral';              // at the table, in the bath: sitting up
  if (need.fun < 12) return 'bored';                                 // no fun at all: lies down
  return 'neutral';
}
const sadness = () => body === 'sick' || missed ? 1 : Math.max(0, Math.min(1, (42 - Math.min(need.hunger, need.fun, need.energy)) / 26));
function mood() {
  const t = pet.to, s = sadness(); t.sad = s; t.droop = s; t.curve = s * .85; t.headY = missed ? .4 : s * .45;
  t.fat = -.20 * Math.max(0, 1 - need.hunger / 45) + .30 * Math.max(0, Math.min(1, (save.weight - 40) / 50));
  t.mud = Math.max(0, Math.min(1, (62 - need.clean) / 50));
  t.lid = body === 'sick' ? .48 : missed ? 0 : Math.max(0, Math.min(.5, (48 - need.energy) / 70)); pet.breathRate = missed ? 1.2 : 1.9 - .6 * s;
}
const row = (k, label, v) => `<label>${label} <input type="range" id="need-${k}" min="0" max="100" value="${Math.round(v)}"><output>${Math.round(v)}</output></label>`;
$('needs').innerHTML = Object.keys(need).map(k => row(k, k[0].toUpperCase() + k.slice(1), need[k])).join('') + row('weight', 'Weight', save.weight);
const sliders = () => { for (const k of [...Object.keys(need), 'weight']) { const i = $('need-' + k), v = Math.round(k === 'weight' ? save.weight : need[k]); i.value = v; i.style.setProperty('--v', v + '%'); i.nextElementSibling.textContent = v; } $('coins').textContent = save.coins; $('coins2').textContent = save.coins; shop(); for (const k in PRICE) { const b = $('act-' + k); if (b) b.disabled = save.coins < PRICE[k]; } };
for (const k of [...Object.keys(need), 'weight']) $('need-' + k).addEventListener('input', async (e) => { if (k === 'weight') save.weight = +e.target.value; else need[k] = +e.target.value; sliders(); lastTouch = performance.now(); if (busy || !pet?.name) return; const b = careBody(); if (b !== body) { body = b; pet.vel.sq += .7; await pet.pose(b, .45); } mood(); keep(); });

/* ---------- buttons, fridge, name ---------- */
const tabs = () => { $('places').innerHTML = (away() ? [['living', ['Fly home']]] : Object.entries(PLACES).filter(([k]) => !away(k))).map(([k, v]) => `<button data-go="${k}" aria-pressed="${k === place}">${v[0]}</button>`).join(''); $('acts').innerHTML = (HERE[place] || ['hello', 'dance', 'jump', 'photo']).filter(k => k !== 'gift' || giftReady()).map(k => `<button id="act-${k}" ${save.coins < (PRICE[k] || 0) ? 'disabled' : ''}>${ACTS[k][0]}${PRICE[k] ? ` · ${PRICE[k]} IkroCoin` : ''}</button>`).join(''); };
$('places').onclick = (e) => { const p = e.target.dataset.go; if (!p) return; audio(); if (busy) { wish = () => go(p); seat = 0; shut(); } else act(() => go(p)); };
$('acts').onclick = (e) => run(e.target.id.slice(4));
function run(k) { if (!ACTS[k]) return; audio(); arrange(false); if (k === 'fridge') openFridge(); else if (k === 'lamp') light('lamp'); else if (OPEN[k]) { OPEN[k](); } else if (k === 'clothes') { ask(async () => { wardrobe(); if (!$('closet').open) $('closet').showModal(); tone(300, 500, .12, .1); }); } else if (save.coins < (PRICE[k] || 0)) { bubble.textContent = `Not enough IkroCoin. This costs ${PRICE[k]}.`; bubble.classList.add('on'); setTimeout(() => { if (!speaking) bubble.classList.remove('on'); }, 2200); } else if (valve && k === 'shower') { const v = valve; valve = null; v(true); } else { const doIt = async () => { await stepOut(); if (missed && k !== 'sleep' && k !== 'hello') await comfort(); if (PRICE[k]) { save.coins -= PRICE[k]; ding(); sliders(); } await ACTS[k][1](); }; if (valve) { wish = doIt; shut(); } else if (busy && !using) { wish = doIt; seat = 0; } else act(doIt); } }
// out of the bath, or back from the close look at her teeth
async function stepOut() { if (place !== 'bath' || !(prop || job || spot)) return; $('fade').classList.add('on'); await wait(200); leave(); spot = null; stand(); await pet.pose(body = careBody(), .01); $('fade').classList.remove('on'); }
window.petRun = run;
setInterval(() => { if (wish && !busy && !using && pet?.name) { const w = wish; wish = null; act(w); } }, 150);      // pressed during a small idle movement: do it as soon as that ends
$('moods').innerHTML = Object.entries(MOOD).map(([k, v]) => `<button id="mood-${k}">${v[0]}</button>`).join('') + '<button id="act-sick">Feel sick</button><button id="act-well">All better</button><button id="away">Come back after 10 hours</button><button id="voice">Voice 1</button><button id="sound" aria-pressed="true">Sound on</button>';
for (const k in MOOD) $('mood-' + k).onclick = () => { audio(); act(async () => { await stepOut(); await show(k); }); };
for (const k of ['sick', 'well']) $('act-' + k).onclick = () => run(k);
async function sitSad() { body = 'sad'; await pet.pose('sad', .3); rest(); pet.breathRate = 1.2; note(); sliders(); await say('sad'); }
$('away').onclick = () => { audio(); act(async () => { cameBack(AWAY); await sitSad(); }); };
$('voice').hidden = VOICES.length < 2; $('voice').onclick = (e) => { const k = (VOICES.indexOf(voiceSet) + 1) % VOICES.length; voiceSet = VOICES[k]; e.target.textContent = 'Voice ' + (k + 1); audio(); act(() => show('happy')); };
$('sound').onclick = (e) => { sound = !sound; audio(); out.gain.value = sound ? 1 : 0; e.target.textContent = sound ? 'Sound on' : 'Sound off'; e.target.setAttribute('aria-pressed', sound); };
function shop() { $('foods').innerHTML = FOOD.map(([n, p], i) => !p ? '' : `<button data-food="${i}" ${!save.free?.[i] && save.coins < p ? 'disabled' : ''}><img src="img/food_${i}.webp" alt=""><b>${n}</b><span>${save.free?.[i] ? `Free: ${save.free[i]}` : p + ' IkroCoin'}</span></button>`).join(''); }
const openFridge = () => { if (meal && place === 'kitchen') { hint(`Finish the ${FOOD[meal.i][0].toLowerCase()} first. ${meal.hint}`); return; } ask(async () => { await stepOut(); await go('kitchen'); shop(); if (!$('shop').open) $('shop').showModal(); tone(300, 500, .12, .1); }); };
$('fridge').onclick = () => { audio(); openFridge(); };
$('foods').onclick = (e) => { const b = e.target.closest('[data-food]'); if (!b) return; $('shop').close(); ask(() => feed(+b.dataset.food)); };
for (const b of SITE ? [] : [$('more'), $('more2')]) b.onclick = () => { save.coins += 500; sliders(); wardrobe(); keep(); ding(); };
/* clothes: whole outfits. 'auto' changes the bought outfits by the lesson's place first, then the season */
const own = save.own = (save.own || []).filter(k => SUITS[k]); save.suit ??= 'auto';
const SEASON = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
const today = () => save.lesson === 'mountain' ? 'mountain' : save.season || SEASON[new Date().getMonth()], suitNow = () => { const k = save.suit === 'auto' ? today() : save.suit; return own.includes(k) ? k : null; };      // nothing is worn that was not bought
function sofaAt() { const s = FACE.sofa; return suitNow() ? [s[0] + .022, s[1] + .010, s[2]] : s; }      // dressed, the pet sits straight, so in the middle of the cushion
const DRESSED = ['neutral', 'happy', 'laugh', 'love', 'wave', 'proud', 'surprised', 'hungry', 'full', 'poked', 'tickled', 'bored', 'grumpy', 'dirty', 'sleepy', 'sick'];
const inClothes = (n) => { const s = suitNow(); return !s || prop === 'tub' || spot === FACE.wash || body === 'wet' ? null : (['sofa', 'hang', 'sit', 'read'].includes(n) ? 'on_' + s + '_' + n : DRESSED.includes(n) || n.startsWith('body_') ? 'on_' + s : null); };
async function dress() { const n = pet.name; if (n) await pet.pose(n, .3); }
/* accessories: one for the head, one for the eyes, one for the neck. An outfit has its own hat, so with an outfit the head thing waits; the winter outfit has its own scarf too */
const accs = save.accs = (save.accs || []).filter(k => WEAR[k]), put = save.acc = save.acc || {};
const fits = (i, n) => FACE.own?.[n] !== i && !(asleep || n === 'asleep') && !(n.startsWith('on_') && (i === 0 || (i === 2 && n.startsWith('on_winter')) || (i === 1 && put[1] === 'shades')));
const accPic = {}; async function putOn() {
  const k = [0, 1, 2].map(i => WEAR[put[i]] && accs.includes(put[i]) ? put[i] : null);
  for (const n of k) if (n && !accPic[n]) { const im = new Image(); im.src = `img/acc_${n}.webp`; await im.decode(); accPic[n] = im; }
  pet.wear(k.map(n => n && WEAR[n].slice(3)), k.map(n => n && accPic[n]));
}
function wardrobe() {
  $('accs').innerHTML = Object.entries(WEAR).map(([k, [n, p, s]]) => { const have = accs.includes(k), on = put[s] === k; return `<button data-acc="${k}" aria-pressed="${on}" ${!have && save.coins < p ? 'disabled' : ''}><img src="img/acc_${k}.webp" alt=""><b>${n}</b><span>${on ? 'Take off' : have ? 'Put on' : p + ' IkroCoin'}</span></button>`; }).join('');
  $('coins3').textContent = save.coins; const auto = save.suit === 'auto', none = !auto && !suitNow();
  $('clothes').innerHTML = `<button data-wear="auto" aria-pressed="${auto}"><img src="img/${own.includes(today()) ? 'on_' + today() : 'neutral'}.webp" alt=""><b>Change by season</b><span>${auto ? 'On. ' : ''}Uses the clothes you own</span></button>` + Object.entries(SUITS).map(([k, [n, p]]) => { const have = own.includes(k), on = save.suit === k; return `<button data-wear="${k}" aria-pressed="${on}" ${!have && save.coins < p ? 'disabled' : ''}><img src="img/on_${k}.webp" alt=""><b>${n}</b><span>${on ? 'On now' : have ? 'Put on' : p + ' IkroCoin'}${k === today() ? '<br>For this season' : ''}</span></button>`; }).join('') + `<button data-wear="none" aria-pressed="${none}"><img src="img/neutral.webp" alt=""><b>No clothes</b><span>${none ? 'On now' : 'Free'}</span></button>`;
}
$('clothes').onclick = async (e) => { const k = e.target.closest('[data-wear]')?.dataset.wear; if (!k) return; audio(); if (SUITS[k] && !own.includes(k)) { if (!await pay(k, SUITS[k][1])) return; own.push(k); } const was = suitNow(); save.suit = k; SITE?.wear(k); ding(); sliders(); wardrobe(); keep(); pet.vel.sq += .8; await dress(); document.querySelector(`[data-wear=${k}]`)?.focus(); if (suitNow() && suitNow() !== was) proudOf = true; };
$('accs').onclick = async (e) => {
  const k = e.target.closest('[data-acc]')?.dataset.acc; if (!k) return; audio(); const [, p, s] = WEAR[k];
  if (!accs.includes(k)) { if (!await pay('acc_' + k, p)) return; accs.push(k); }
  if (put[s] === k) delete put[s]; else { put[s] = k; proudOf = true; }
  ding(); sliders(); wardrobe(); keep(); pet.vel.sq += .8; await putOn(); document.querySelector(`[data-acc=${k}]`)?.focus();
};
for (const k of SITE ? [] : ['season', 'lesson']) { $(k).value = save[k] || ''; $(k).onchange = async () => { save[k] = $(k).value; keep(); pet.vel.sq += .8; await dress(); sparkle(8); }; }
let proudOf = false; $('closet').addEventListener('close', () => { if (proudOf) { proudOf = false; ask(async () => { sparkle(8); T().smile = 1; const s = say('yay'); await look(-.5, .3, 600); await look(.5, .3, 600); await look(0, 0, 50); await jump(.8); await s; }); } });
const title = () => save.name || FACE.name;
function named() { $('name').textContent = title(); document.querySelectorAll('.his').forEach(e => e.textContent = FACE.his); canvas.setAttribute('aria-label', `${title()} the ${FACE.kind}. Tap the head to pet, the tummy to poke, the feet to tickle.`); note(); }
$('rename').onclick = () => { $('newname').value = save.name; $('naming').showModal(); };
$('naming').addEventListener('close', () => { const n = $('newname').value.replace(/[<>]/g, '').trim().slice(0, SITE ? 16 : 12); if (SITE) { if (n && n !== save.name) SITE.rename(n).then(v => { save.name = v || ''; named(); }, e => toast(String(e.message).replace(/[<>]/g, ''), 'neutral')); } else if (n) save.name = n; named(); keep(); audio(); if (pet?.name && !missed) act(ACTS.hello[1]); });

/* ---------- touch and mouse ---------- */
function petBox() { const w = room.clientWidth, h = room.clientHeight, s = pet.size * h; return { x: w * pet.cx + pet.val.x * s, y: pet.floor * h - pet.y * s, s }; }
let pokes = 0;
let swipe = null, swiped = false;
canvas.addEventListener('webglcontextlost', () => { keep(); const n = +sessionStorage.petLost || 0; if (n < 3) { sessionStorage.petLost = n + 1; setTimeout(() => location.reload(), 600); } });      // a weak phone dropped the picture: start again
canvas.addEventListener('pointerdown', (e) => { swiped = false; if (grab) { audio(); if (grab.down(e)) canvas.setPointerCapture(e.pointerId); return; } swipe = extra() > 20 ? { x: e.clientX, cam } : null; });
canvas.addEventListener('pointermove', (e) => { if (grab) return grab.move(e); if (!swipe || !e.buttons || prop || job || (spot && busy)) return; const d = e.clientX - swipe.x; if (Math.abs(d) < 10 && !swiped) return; swiped = true; cam = Math.max(0, Math.min(1, swipe.cam - d / extra())); stand(); drawLights(); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { swipe = null; grab?.up(); });
canvas.addEventListener('click', (e) => {
  if (swiped) return; audio(); if (valve) { const v = valve; valve = null; return v(true); } if (pushIt) return pushIt(e); const r = room.getBoundingClientRect(), b = petBox(), x = (e.clientX - r.left - b.x) / b.s, y = .932 - (b.y - (e.clientY - r.top)) / b.s;
  if (seat > performance.now()) { if (Math.abs(x) < .3 && y > .05 && y < .96) { chat = pick(['love', 'yay', 'look', 'hey', 'haha', 'pet']); T().sq = -.02; setTimeout(() => T().sq = 0, 120); pop(); } else seat = 0; return; }
  const th = thingAt(e.clientX - r.left, e.clientY - r.top), on = Math.abs(x) < .2 && y > FACE.top - .2;
  if (asleep) { if (th?.[4] === 'light') useThing(th); else say('letsleep'); return; }
  if (prop && e.clientY - r.top > at(0, PROPS[prop].top).y) return;
  if (!on && th) { useThing(th); return; }
  if (missed) { touch(comfort); return; }
  if (touchy() && Math.abs(x) < .24 && y > .05) { touch(refuse); return; }
  if (Math.abs(x) > .24 || y < .05) { if (!busy && !spot && y > .5) act(() => walk(Math.max(-.45, Math.min(.45, (e.clientX - r.left - r.width / 2) / b.s)))); return; }
  if (y < FACE.chin) touch(async () => { pokes = 0; T().smile = 1; T().lid = 1; T().turnY = -.5; const s = say('pet'); for (let i = 0; i < 6; i++) { T().headR = (i % 2 ? 1 : -1) * .10; T().earL = -.2; T().earR = .2; await wait(260); } await s; });
  else if (y < FACE.belly) touch(async () => { if (++pokes >= 4) { pokes = 0; return show('grumpy'); } T().sq = -.10; T().lid = 1; T().headY = .8; await wait(110); T().lid = 0; T().sq = 0; T().earL = -.3; T().earR = .3; flap(.45, 3, 110); const s = say('poke' + pokes); await jump(.5); await s; });
  else touch(() => show('tickled'));
});
addEventListener('pointermove', (e) => { if (!pet?.name || busy || asleep || missed || hold) return; const r = canvas.getBoundingClientRect(), b = petBox(), k = (v) => Math.max(-1, Math.min(1, v)); lastMove = performance.now(); if (pet.name === 'bored') return; look(k((e.clientX - r.left - b.x) / (b.s * .6)), k((e.clientY - r.top - (b.y - b.s * .48)) / (b.s * .5)), 0); });
let lastMove = -1e9;

/* ---------- what the pet does alone ---------- */
const IDLE = [
  async () => { T().earL = -.35; await wait(130); T().earL = 0; await wait(200); T().earR = .35; await wait(130); T().earR = 0; },
  async () => { await look(-.9, rnd(-.3, .3), rnd(700, 1300)); await look(.8, rnd(-.3, .3), rnd(600, 1200)); await look(0, 0, 50); },
  async () => { T().headR = pick([-.13, .13]); T().earL = -.1; await wait(1200); T().headR = 0; T().earL = 0; },
  async () => { T().x = pick([-.025, .025]); T().bend = T().x * 9; await wait(1600); T().x = T().bend = 0; }, async () => { await walk(pick([-.22, .22])); await wait(700); await walk(0); },
  async () => { T().armL = .5; T().armR = -.5; T().sq = .06; T().lid = 1; await wait(700); T().armL = T().armR = 0; T().sq = 0; T().lid = 0; },
  async () => { await shake('bend', .3, 4, 380); }, async () => { T().headY = .7; T().gazeY = .9; await wait(900); T().headY = 0; T().gazeY = 0; },
];
const LONELY = [async () => { T().gazeY = .8; T().headY = .8; await wait(1700); }, async () => { await shake('headR', .05, 3, 620); }, async () => { T().gazeX = -.7; T().turnX = -.4; await wait(1500); T().gazeX = .6; T().turnX = .4; await wait(1300); }, async () => { T().sq = .03; await wait(700); T().sq = -.04; noise(.9, 420, .12); await wait(900); }];
async function life() { for (;;) { await wait(rnd(1400, 3600)); const now = performance.now(); if (body === 'grumpy' && now > cross && !busy) { act(async () => {}); continue; } if (busy || asleep || hold || using || job || now - lastTouch < 1800 || now - lastMove < 1800 || calm || window.PET_TEST) continue; if (need.clean < 25 && !missed && !job && !prop && body !== 'sick' && now - asked > 90000) { act(dirty); continue; } busy = idling = true; await pick(missed || touchy() || sadness() > .35 ? LONELY : IDLE)(); rest(); busy = idling = false; } }

/* ---------- like Angela and Tom: a bath shop, furniture, trips, photos, stickers, levels, a daily gift, and the pet repeats what you say ---------- */
save.things ??= []; save.use ??= {}; save.decor ??= {}; save.stickers ??= {}; save.album ??= []; save.xp ??= 0;
// name, price, picture (and the two shades of its lather)
const SOAPS = { soap_0: ['Strawberry soap', 25, 'soap_0', ['#eaa3bd', '#ffd9e6']], soap_1: ['Lemon soap', 25, 'soap_1', ['#e5cd6b', '#fff3b8']], soap_2: ['Lavender soap', 30, 'soap_2', ['#b7a3de', '#e6dbff']], soap_3: ['Ocean soap', 30, 'soap_3', ['#8fc3e6', '#d3ecff']] };
SOAPS.sponge_0 = ['Heart sponge', 30, 'sponge_0', LATHER]; SOAPS.sponge_1 = ['Star sponge', 30, 'sponge_1', LATHER];
const SHAMPOOS = { shampoo_0: ['Strawberry shampoo', 35, 'shampoo_0', ['#eaa3bd', '#ffd9e6']], shampoo_1: ['Peach shampoo', 35, 'shampoo_1', ['#efb48b', '#ffe3cf']], shampoo_2: ['Grape shampoo', 35, 'shampoo_2', ['#b7a3de', '#e6dbff']], shampoo_3: ['Star shampoo', 45, 'shampoo_3', ['#8fc3e6', '#d3ecff']] };
const FLOATS = { float_0: ['Little boat', 40, 'float_0'], float_1: ['Octopus', 40, 'float_1'] };
const TOWELS = { towel_0: ['Heart towel', 30, 'towel_0'], towel_1: ['Checked towel', 30, 'towel_1'], towel_2: ['Star towel', 30, 'towel_2'], towel_3: ['Cloud towel', 30, 'towel_3'] };
const BRUSHES = { brush_0: ['Green toothbrush', 20, `brush@${FACE.brushHue[0]}`], brush_1: [FACE.id === 'rex' ? 'Red toothbrush' : 'Blue toothbrush', 20, `brush@${FACE.brushHue[1]}`], brush_2: ['Purple toothbrush', 20, `brush@${FACE.brushHue[2]}`] };
const homeSet = (k, p) => Object.fromEntries(FACE.home[k].map((n, i) => [`${k}_${i}`, [n, p, `${k}_${i}`]]));
const BATH = ['soap', 'shampoo', 'towel', 'brush', 'float'], SHELF = { soap: SOAPS, shampoo: SHAMPOOS, float: FLOATS, towel: TOWELS, brush: BRUSHES, frame: homeSet('frame', 300), cover: homeSet('cover', 90), couch: homeSet('couch', 250) }, onShelf = (ks) => ks.flatMap(k => Object.entries(SHELF[k]).filter(([id]) => !SITE || k !== 'frame' || SITE.prices?.[id] != null).map(([id, [n, p, im]]) => [id, n, p, BATH.includes(k) ? im : im + '_s', save.use[k] === id, 'Use it', 'Using now']));
const gear = (k) => { const n = save.use[k]; return n && save.things.includes(n) && SHELF[k][n] ? SHELF[k][n][2] : null; }, brushPic = () => gear('brush') || 'brush';
// furniture: name, price, where it goes, how big (part of the picture's height), and where it first stands
const DECOR = {
  floor_0: ['Big plant', 90, 'floor', .34], floor_1: ['Olive tree', 90, 'floor', .34], floor_2: ['White lamp', 110, 'floor', .40], floor_3: ['Yellow lamp', 110, 'floor', .40], floor_4: ['Globe', 80, 'floor', .24], floor_5: ['Guitar', 130, 'floor', .32], floor_6: ['Telescope', 150, 'floor', .34], floor_7: ['Books and cactus', 60, 'floor', .18],
  wall_0: ['Cloud mirror', 80, 'wall', .20], wall_1: ['Cuckoo clock', 90, 'wall', .22], wall_2: ['Mountain painting', 80, 'wall', .20], wall_3: ['Sea painting', 80, 'wall', .20], wall_4: ['Paper flags', 50, 'wall', .22], wall_5: ['Toy shelf', 90, 'wall', .22], wall_6: ['Moon light', 80, 'wall', .18], wall_7: ['Dartboard', 70, 'wall', .18],
  seat_0: ['Pink armchair', 180, 'floor', .34], seat_1: ['Star bean bag', 120, 'floor', .26], seat_2: ['Brown bean bag', 120, 'floor', .26], seat_3: ['Yellow armchair', 180, 'floor', .34], seat_4: ['Pink rug', 100, 'rug', .44], seat_5: ['Star rug', 100, 'rug', .44], seat_6: ['Cloud rug', 100, 'rug', .44], seat_7: ['Orange rug', 100, 'rug', .44],
};
const LIMIT = { floor: [.70, .97], wall: [.10, .50], rug: [.80, .97] }, START = { floor: [.80, .86], wall: [.22, .28], rug: [.5, .92] };
let moving = false;
function drawDecor() {
  const box = $('decor'); if (!box) return; const L = (save.decor[place] || []).filter(d => DECOR[d.k]), key = place + L.map(d => d.k).join() + moving;
  if (box.dataset.key !== key) { box.dataset.key = key; box.innerHTML = L.map((d, i) => `<div data-i="${i}" ${DECOR[d.k][2] === 'rug' ? 'class="rug"' : ''}><img src="img/${d.k}.webp" alt="${DECOR[d.k][0]}" draggable="false">${moving ? `<button data-off="${i}" aria-label="Put away: ${DECOR[d.k][0]}">×</button>` : ''}</div>`).join(''); }
  [...box.children].forEach((e, i) => { const d = L[i], [, , kind, s] = DECOR[d.k], p = at(d.u, d.v), w = s * p.k * (kind === 'wall' ? 1 : .55 + .5 * d.v); Object.assign(e.style, { width: w + 'px', height: w + 'px', left: p.x - w / 2 + 'px', top: p.y - w * (kind === 'wall' ? .5 : kind === 'rug' ? .55 : .96) + 'px', zIndex: kind === 'wall' ? 1 : kind === 'rug' ? 2 : Math.round(d.v * 100) }); });
}
function arrange(on) { if (moving === on) return; moving = on; room.classList.toggle('moving', on); $('doneMoving').hidden = !on; drawDecor(); hint(on ? 'Drag the furniture where you like it.' : ''); keep(); }
{ const box = $('decor'); let d = null;
  box.addEventListener('pointerdown', (e) => { if (!moving || e.target.dataset.off) return; const i = e.target.closest('[data-i]'); if (!i) return; d = save.decor[place][+i.dataset.i]; box.setPointerCapture(e.pointerId); const r = room.getBoundingClientRect(), p = at(d.u, d.v); d.dx = p.x - (e.clientX - r.left); d.dy = p.y - (e.clientY - r.top); });
  box.addEventListener('pointermove', (e) => { if (!d) return; const r = room.getBoundingClientRect(), o = at(0, 0), q = at(1, 1), [a, b] = LIMIT[DECOR[d.k][2]]; d.u = Math.max(.03, Math.min(.97, (e.clientX - r.left + d.dx - o.x) / (q.x - o.x))); d.v = Math.max(a, Math.min(b, (e.clientY - r.top + d.dy - o.y) / (q.y - o.y))); drawDecor(); });
  const up = () => { if (d) { delete d.dx; delete d.dy; d = null; thud(); keep(); } }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('click', (e) => { const i = e.target.dataset.off; if (i === undefined) return; save.decor[place].splice(+i, 1); pop(); drawDecor(); keep(); }); $('doneMoving').onclick = () => arrange(false); }

/* ---------- toys: bought once in the toy shop, then played with by hand. A toy never moves by itself: only after a tap, a pull or a throw ---------- */
const TOYS = { toy_bubbles: ['Soap bubbles', 20], toy_balloon: ['Balloon', 20], toy_beach: ['Beach ball', 40], toy_foot: ['Football', 40], toy_teddy: ['Teddy bear', 50], toy_drum: ['Drum', 50], toy_xylo: ['Xylophone', 50], toy_car: ['Toy car', 50], toy_kite: ['Kite', 50] };
const TOY = {                                          // where, size (part of the pet's picture), first place (from the pet, in the same units; y up from the floor), what to do
  toy_bubbles: { w: .30, x: .46, y: .14, text: 'Tap the bottle to blow bubbles. Tap a bubble to pop it.' }, toy_balloon: { w: .34, x: .36, y: .62, text: 'Tap the balloon. Keep it in the air!' },
  toy_beach: { out: 1, w: .24, x: .55, y: .11, g: 1.5, b: .72, text: 'Tap the ball, or pull it and let go.' }, toy_foot: { out: 1, w: .19, x: .55, y: .085, g: 2.6, b: .55, text: 'Tap the ball, or pull it and let go.' },
  toy_teddy: { w: .30, x: .46, y: .135, text: 'Give the teddy a hug: pull it to the tummy.' }, toy_drum: { w: .36, x: .42, y: .13, text: 'Tap the drum. Make the music!' }, toy_xylo: { w: .50, x: .40, y: .09, text: 'Tap the bars, or slide over them.' },
  toy_car: { w: .30, x: .48, y: .085, text: 'Pull the car and let it go. Tap it for the horn.' }, toy_kite: { out: 1, w: .42, x: .50, y: .86, text: 'Pull the kite around the sky.' },
};
const toyE = $('toy'), line = $('string'); let toy = null, bubs = [];
const near1 = (v, a, b) => Math.max(a, Math.min(b, v)), chest = () => { const b = petBox(); return { x: b.x, y: b.y - b.s * .215 }; }, crown = () => { const b = petBox(); return { x: b.x, y: b.y - b.s * (.932 - FACE.top) * .96 }; };
function toyAt(x, y, turn = 0, sx = 1, sy = 1) { const r = toy.w / 2; toy.x = near1(x, r * .7, room.clientWidth - r * .7); toy.y = near1(y, r * .6, room.clientHeight - r * .9); toyE.style.transform = `translate(${toy.x - r}px, ${toy.y - r}px) rotate(${turn}deg) scale(${sx}, ${sy})`; }
function played(n = 2) { toy.n++; toy.last = lastTouch = performance.now(); T().smile = 1; if (toy.fun < 20) { toy.fun += n; need.fun = clamp(need.fun + n); } if (toy.n % 7 === 0 && !speaking) say(pick(['haha', 'yay'])); }
const aim = (o, to, t) => { o.vx = (to.x - o.x) / t; o.vy = (to.y - o.y) / t - o.g * t / 2; };      // a throw that arrives there after t seconds
const squash = () => toyE.firstChild.animate([{ transform: 'none' }, { transform: 'translateY(6%) scale(1.08, .88)', offset: .3 }, { transform: 'none' }], 180);
function burst(e, x, y, n = 7) { tone(900, 1900, .05, .07); spray(n, 'rgba(214,240,255,.95)', x, y, 130, 300); e.remove(); bubs = bubs.filter(b => b.e !== e); }
function blow(n) { for (let i = 0; i < n && bubs.length < 16; i++) { const e = document.createElement('div'), r = rnd(.035, .075) * toy.s; e.className = 'bub'; e.style.width = e.style.height = r * 2 + 'px'; $('bubs').append(e); const b = { e, r, x: toy.x + rnd(-.03, .05) * toy.s, y: toy.y - toy.w * .42, vx: -rnd(.03, .26) * toy.s, vy: -rnd(.10, .24) * toy.s, t: rnd(0, 6), life: rnd(7, 11) }; bubs.push(b); e.onpointerdown = () => { if (!toy) return; burst(e, b.x, b.y); played(); pet.vel.sq += .5; }; } noise(.25, 900, .12); }
const beat = () => { const k = toy.n % 2 ? 1 : -1; T().bend = .26 * k; T().headR = -.06 * k; T().armL = k > 0 ? .3 : 0; T().armR = k < 0 ? -.3 : 0; pet.vel.sq -= .9; toy.still = performance.now() + 700; if (toy.n % 8 === 0) { pet.jump(.5); sparkle(3); } };
const BARS = [523, 587, 659, 698, 784, 880, 988];
function bar(px) { const i = Math.floor(near1((px - toy.x) / toy.w + .5 - .06, 0, .76) / .77 * 7), f = BARS[Math.min(6, i)]; if (toy.bar === i) return; toy.bar = i; tone(f, f, .5, .12, 0, 'triangle'); tone(f * 4, f * 4, .12, .025); played(1); beat(); }
const PLAY = {
  ball: {
    start() { say('ball'); toy.vx = toy.vy = 0; toy.g = TOY[toy.id].g * toy.s; toy.turn = 0; toy.cool = 0; },
    tap() { noise(.1, 700, .12); aim(toy, toy.id === 'toy_foot' ? { x: petBox().x, y: petBox().y - toy.s * .14 } : crown(), .62); toy.fly = true; played(); },
    move(x, y) { toy.fly = false; toyAt(x, y, toy.turn); },
    drop(vx, vy) { const m = toy.s * 3, v = Math.hypot(vx, vy) || 1, k = Math.min(1, m / v); toy.vx = vx * k; toy.vy = vy * k; toy.fly = true; noise(.1, 700, .12); played(); },
    step(dt) {
      if (!toy.fly) return; const b = petBox(), r = toy.w * .47, fl = b.y + toy.s * .03 - r; toy.cool -= dt; toy.vy += toy.g * dt; let x = toy.x + toy.vx * dt, y = toy.y + toy.vy * dt; toy.turn += toy.vx * dt / r * 57;
      if (y > fl) { y = fl; if (toy.vy > toy.s * .35) { thud(); toy.vy *= -TOY[toy.id].b; } else toy.vy = 0; toy.vx *= 1 - Math.min(1, dt * 3); if (!toy.vy && Math.abs(toy.vx) < toy.s * .03) toy.fly = false; }
      if (x < r * .8 || x > room.clientWidth - r * .8) { toy.vx *= -.7; x = near1(x, r * .8, room.clientWidth - r * .8); }
      toyAt(x, y, toy.turn); const foot = toy.id === 'toy_foot', h = crown(), hit = foot ? Math.abs(x - b.x) < toy.s * .17 && y > b.y - toy.s * .5 : Math.hypot(x - h.x, (y + r * .6) - h.y) < toy.s * .15 || (Math.abs(x - b.x) < toy.s * .15 && y > h.y && y < b.y - toy.s * .1);
      if (hit && toy.cool < 0) { toy.cool = .7; thud(); pop(); pet.vel.sq -= 1.6; if (foot) { T().rot = .07; setTimeout(() => T().rot = 0, 170); } else { T().headY = -1; setTimeout(() => T().headY = 0, 220); } pet.jump(foot ? .15 : .32); aim(toy, { x: toy.x0, y: toy.y0 }, foot ? .75 : .95); need.fun = clamp(need.fun + 1); }
    },
  },
  toy_balloon: {
    start() { toy.vx = toy.vy = 0; toy.g = .22 * toy.s; toy.cool = 0; },
    tap(px) { tone(300, 420, .06, .1); toy.vy = -.62 * toy.s; toy.vx = near1((toy.x - px) * 4, -.5 * toy.s, .5 * toy.s); toy.fly = true; played(); }, move(x, y) { toy.fly = false; toyAt(x, y); }, drop(vx, vy) { toy.vx = near1(vx, -toy.s, toy.s); toy.vy = near1(vy, -toy.s, toy.s); toy.fly = true; played(); },
    step(dt) {
      if (!toy.fly) return; toy.cool -= dt; toy.vy = Math.min(.24 * toy.s, toy.vy + toy.g * dt - toy.vy * dt * .6); toy.vx *= 1 - dt * .7; const fl = petBox().y - toy.w * .42; let x = toy.x + toy.vx * dt, y = toy.y + toy.vy * dt; const r = toy.w * .3; if (x < r || x > room.clientWidth - r) toy.vx *= -.8; if (y < r && toy.vy < 0) toy.vy *= -.3; if (y > fl) { y = fl; toy.fly = false; } toyAt(x, y, near1(toy.vx / toy.s * 40, -18, 18));
      const h = crown(); if (toy.cool < 0 && toy.vy > 0 && Math.abs(toy.x - h.x) < toy.s * .17 && toy.y + toy.w * .2 > h.y && toy.y < h.y + toy.s * .2) { toy.cool = 1; pet.jump(.3); pet.vel.sq -= 1.4; tone(300, 420, .06, .1); toy.vy = -.6 * toy.s; toy.vx = (toy.x < h.x ? -1 : 1) * .34 * toy.s; }
    },
  },
  toy_bubbles: {
    start() { toy.puff = 0; }, tap() { squash(); blow(5); played(); }, move() { if (performance.now() - toy.puff > 260) { toy.puff = performance.now(); blow(1); toy.last = toy.puff; } },
    step(dt) {
      const m = mouthAt(); let best = null; for (const b of [...bubs]) { b.t += dt; b.life -= dt; b.x += (b.vx + Math.sin(b.t * 2) * toy.s * .03) * dt; b.y += b.vy * dt; b.vx *= 1 - dt * .15; b.e.style.transform = `translate(${b.x - b.r}px, ${b.y - b.r}px)`; const d = Math.hypot(b.x - m.x, b.y - m.y); if (d < b.r + toy.s * .05) { burst(b.e, b.x, b.y); T().lid = 1; T().headR = .1; setTimeout(() => { T().lid = T().headR = 0; }, 420); if (!speaking) say('haha'); continue; } if (b.life < 0 || b.y < -b.r) { burst(b.e, b.x, b.y, 3); continue; } if (!best || d < best.d) best = { d, b }; }
      if (best) { toy.eye = best.b; toy.last = Math.max(toy.last, performance.now() - 6000); } else toy.eye = null;
    },
  },
  toy_teddy: {
    start() {}, tap() { squash(); tone(500, 700, .1, .06); hint(TOY.toy_teddy.text); toy.last = performance.now(); }, move(x, y) { toyAt(x, y, near1((x - toy.x) * 1.5, -14, 14)); if (!toy.wait && Math.hypot(toy.x - chest().x, toy.y - chest().y) < toy.s * .15) PLAY.toy_teddy.hug(); },
    drop() { if (!toy.wait) toyAt(toy.x, toy.y0); },
    async hug() { const t = toy; t.wait = true; t.hold = null; hint(''); const c = chest(); toyAt(c.x, c.y); played(6); await pet.pose('love', .12); T().lid = 1; T().smile = 1; T().headY = .5; pet.vel.sq -= 1; const s = say('love'); for (let i = 0; i < 6; i++) { T().bend = i % 2 ? .12 : -.12; toyAt(c.x, c.y, i % 2 ? 4 : -4); sparkle(1); await wait(420); } await s; T().bend = T().headY = T().lid = 0; if (toy !== t) return; await pet.pose(body, .14); toyAt(t.x0, t.y0); t.last = performance.now(); t.wait = false; hint(TOY.toy_teddy.text); },
  },
  toy_drum: { start() {}, down(px) { squash(); const edge = Math.abs(px - toy.x) > toy.w * .27; edge ? (noise(.08, 3200, .5), tone(420, 380, .05, .06)) : (tone(150, 62, .2, .34), noise(.04, 900, .3)); played(1); beat(); } },
  toy_xylo: { start() {}, down(px) { toy.bar = null; bar(px); }, slide(px) { bar(px); } },
  toy_car: {
    start() { toy.vx = 0; toy.face = 1; toy.cool = 0; toy.hum = 0; }, tap() { for (const d of [0, .2]) { tone(440, 440, .13, .09, d, 'square'); tone(554, 554, .13, .07, d, 'square'); } T().earL = -.3; T().lid = 1; setTimeout(() => { T().earL = T().lid = 0; }, 260); played(); },
    move(x) { const d = x - toy.x; if (Math.abs(d) > 1) toy.face = d > 0 ? -1 : 1; PLAY.toy_car.roll(x); toy.vx = 0; }, drop(vx) { toy.vx = near1(vx, -2 * toy.s, 2 * toy.s); played(); },
    roll(x) { const now = performance.now(); if (Math.abs(x - toy.x) > .5 && now - toy.hum > 110) { toy.hum = now; tone(95, 120, .12, .05, 0, 'sawtooth'); } toyAt(x, toy.y0 + Math.sin(now / 40) * 1.2, 0, toy.face); const b = petBox(); if (now > toy.cool && Math.abs(toy.x - b.x) < toy.s * .2 && Math.abs(x - toy.x0) > 4) { toy.cool = now + 900; pet.jump(.75); if (!speaking) say('haha'); need.fun = clamp(need.fun + 1); } },
    step(dt) { if (toy.hold || !toy.vx) return; const r = toy.w * .36, x = toy.x + toy.vx * dt; if (x < r || x > room.clientWidth - r) { toy.vx *= -.5; thud(); } toy.face = toy.vx > 0 ? -1 : 1; PLAY.toy_car.roll(near1(x, r, room.clientWidth - r)); toy.vx *= 1 - dt * 1.5; if (Math.abs(toy.vx) < toy.s * .03) toy.vx = 0; },
  },
  toy_kite: {
    start() { toy.turn = 0; line.hidden = false; toy.gone = 0; }, tap() { hint(TOY.toy_kite.text); toy.last = performance.now(); },
    move(x, y) { const d = x - toy.x, far = Math.hypot(d, y - toy.y); toy.turn += (near1(d * 4, -32, 32) - toy.turn) * .25; toyAt(x, near1(y, toy.w * .5, petBox().y - toy.s * .45), toy.turn); toy.gone += far; if (toy.gone > toy.s * .9) { toy.gone = 0; played(); noise(.35, 700, .14); T().bend = d > 0 ? .12 : -.12; if (toy.n % 5 === 0) pet.jump(.4); } }, drop() { T().bend = 0; },
    step() { toy.turn *= .97; const b = petBox(), h = { x: b.x + b.s * .17, y: b.y - b.s * .36 }, k = { x: toy.x - toy.w * .1, y: toy.y + toy.w * .2 }; T().armR = -.5; toyAt(toy.x, toy.y, toy.turn); const L = Math.hypot(k.x - h.x, k.y - h.y); Object.assign(line.style, { left: h.x + 'px', top: h.y + 'px', width: L + 'px', transform: `rotate(${Math.atan2(k.y - h.y, k.x - h.x)}rad)` }); },
  },
};
PLAY.toy_beach = PLAY.toy_foot = PLAY.ball;
async function playToy(id) {
  const o = TOY[id], G = PLAY[id]; if (o.out ? place !== 'garden' : place !== 'living' && place !== 'garden') await go(o.out ? 'garden' : 'living'); else if (spot) { await hop(null); spot = null; }
  if (missed) await comfort(); middle(); stand(); await pet.pose(body = careBody()); rest(); await pic(id); toyE.firstChild.src = `img/${id}.webp`; toyE.setAttribute('aria-label', o.text); const b = petBox();
  toy = { id, s: b.s, w: o.w * b.s, n: 0, fun: 0, last: performance.now() }; toyE.style.width = toyE.style.height = toy.w + 'px'; const edge = room.clientWidth - toy.w * .52; toyAt(Math.min(b.x + o.x * b.s, edge), b.y - o.y * b.s); toy.x0 = toy.x; toy.y0 = toy.y; toyE.hidden = false; hint(o.text); G.start(); pushIt = () => { hint(o.text); };
  await new Promise(done => { let was = performance.now(); (function f() { const now = performance.now(), dt = Math.min(.04, (now - was) / 1000); was = now; if (!toy.hold || id === 'toy_kite' || id === 'toy_bubbles') G.step?.(dt); if (toy.still && now > toy.still) { toy.still = 0; T().bend = T().headR = T().armL = T().armR = 0; } if (!toy.wait && !toy.still && !(id === 'toy_teddy' && !toy.hold)) { const e = toy.eye || toy; watch(e.x, e.y); } if (!toy.wait && !toy.hold && (wish || now - toy.last > 14000)) return done(); requestAnimationFrame(f); })(); });
  const n = toy.n; toy = null; pushIt = null; toyE.hidden = line.hidden = true; $('bubs').replaceChildren(); bubs = []; hint(''); rest(); T().armR = 0; if (n) gain(id); sliders(); keep();
}
{ const p = (e) => { const r = room.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  toyE.addEventListener('pointerdown', (e) => { if (!toy || toy.wait) return; audio(); toyE.setPointerCapture(e.pointerId); const [x, y] = p(e), G = PLAY[toy.id]; toy.hold = { x, y, dx: toy.x - x, dy: toy.y - y, far: 0, at: [[x, y, performance.now()]] }; toy.last = lastTouch = performance.now(); G.down?.(x, y); });
  toyE.addEventListener('pointermove', (e) => { const h = toy?.hold; if (!h || toy.wait) return; const [x, y] = p(e), G = PLAY[toy.id]; h.far = Math.max(h.far, Math.hypot(x - h.x, y - h.y)); toy.last = lastTouch = performance.now(); h.at.push([x, y, performance.now()]); if (h.at.length > 6) h.at.shift(); if (G.slide) return G.slide(x, y); if (h.far > 7) G.move?.(x + h.dx, y + h.dy); });
  const up = (e) => { const h = toy?.hold; if (!h) return; toy.hold = null; const [x, y] = p(e), G = PLAY[toy.id]; if (h.far <= 7) return G.tap?.(x, y); const a = h.at[0], t = Math.max(.02, (performance.now() - a[2]) / 1000); G.drop?.((x - a[0]) / t, (y - a[1]) / t); };
  toyE.addEventListener('pointerup', up); toyE.addEventListener('pointercancel', up);
  toyE.addEventListener('keydown', (e) => { if ((e.key !== 'Enter' && e.key !== ' ') || !toy || toy.wait) return; e.preventDefault(); audio(); const G = PLAY[toy.id]; if (toy.id === 'toy_teddy') return G.hug(); if (G.down) { G.down(toy.x + rnd(-.3, .3) * toy.w); return; } G.tap(toy.x + rnd(-8, 8), toy.y); }); }

const SHOP = { toys: ['Toy shop', () => Object.entries(TOYS).map(([id, [n, p]]) => [id, n, p, id, false, 'Play', ''])], things: ['Bath shop', () => onShelf(BATH)], home: ['Furniture shop', () => [...onShelf(['frame', 'cover', 'couch']), ...Object.entries(DECOR).map(([id, [n, p]]) => [id, n, p, id, (save.decor[place] || []).some(d => d.k === id), 'Put in this room', 'In this room'])] ] };
let shopOf = 'home';
async function market(k = shopOf) {
  shopOf = k; $('marketName').textContent = SHOP[k][0]; $('coins4').textContent = save.coins; $('goods').innerHTML = SHOP[k][1]().map(([id, n, p, im, on, put, is]) => { const have = save.things.includes(id); return `<button data-buy="${id}" aria-pressed="${on}" ${!have && save.coins < p ? 'disabled' : ''}>${im.includes('@') ? `<img src="img/${im.split('@')[0]}.webp" style="filter:hue-rotate(${im.split('@')[1]}deg) saturate(1.25)" alt="">` : `<img src="img/${im}.webp" alt="">`}<b>${n}</b><span>${on ? is : have ? put : p + ' IkroCoin'}</span></button>`; }).join(''); $('move').hidden = k !== 'home' || !(save.decor[place] || []).length;
}
$('goods').onclick = async (e) => {
  const id = e.target.closest('[data-buy]')?.dataset.buy; if (!id) return; audio(); if (TOYS[id]) { if (save.things.includes(id)) { $('market').close(); ask(async () => { await stepOut(); await (BIG[id] || playToy)(id); }); return; } if (!await pay(id, TOYS[id][1])) return; save.things.push(id); gain('buy'); ding(); sliders(); market(); keep(); document.querySelector(`[data-buy="${id}"]`)?.focus(); return; }
  const shelf = Object.keys(SHELF).find(k => SHELF[k][id]), p = shelf ? SHELF[shelf][id][1] : DECOR[id][1], had = save.things.includes(id);
  if (!had) { if (!await pay(id, p)) return; save.things.push(id); gain('buy'); }
  if (shelf) { save.use[shelf] = had && save.use[shelf] === id ? null : id; if (save.use[shelf]) { if (shelf === 'frame') save.use.cover = null; if (shelf === 'cover') save.use.frame = null; } drawLights(); } else { const L = save.decor[place] ??= [], i = L.findIndex(d => d.k === id); if (i >= 0 && had) L.splice(i, 1); else if (i < 0) { for (const r in save.decor) save.decor[r] = save.decor[r].filter(d => d.k !== id); const s = START[DECOR[id][2]]; save.decor[place].push({ k: id, u: s[0], v: s[1] }); } drawDecor(); }
  ding(); sliders(); market(); keep(); document.querySelector(`[data-buy="${id}"]`)?.focus();
};
$('float').onclick = () => { audio(); const e = $('float').firstChild; e.animate([{ transform: 'none' }, { transform: 'translateY(18%) scale(1.08,.86)', offset: .25 }, { transform: 'translateY(-26%) rotate(8deg)', offset: .6 }, { transform: 'none' }], 620); tone(700, 1500, .09, .12); tone(1500, 800, .1, .1, .1); const b = $('float').getBoundingClientRect(), r = room.getBoundingClientRect(); spray(9, 'rgba(214,240,255,.95)', b.x + b.width / 2 - r.x, b.y + b.height * .8 - r.y, 200); T().gazeX = -.7; T().turnX = -.4; T().smile = 1; setTimeout(() => { T().gazeX = T().turnX = 0; }, 900); };
$('move').onclick = () => { $('market').close(); arrange(true); }; if (!SITE) $('more4').onclick = () => { save.coins += 500; sliders(); market(); keep(); ding(); };

/* trips: a ticket, a short flight, a new place to dance and take photos in, and a sticker */
function trips() { $('trips').innerHTML = Object.entries(TRIPS).map(([k, p]) => `<button data-trip="${k}" ${save.coins < p ? 'disabled' : ''}><img class="wide" src="img/room_${k}.webp" alt=""><b>${PLACES[k][0]}</b><span>Ticket ${p} IkroCoin</span></button>`).join(''); $('coins5').textContent = save.coins; $('travel').showModal(); }
$('trips').onclick = (e) => { const k = e.target.closest('[data-trip]')?.dataset.trip; if (!k || save.coins < TRIPS[k]) return; $('travel').close(); ask(async () => { if (!await pay('trip_' + k, TRIPS[k])) return; ding(); sliders(); await stepOut(); T().smile = 1; await jump(.8); await fly(); await go(k); await landed(); const s = say('yay'); await look(-.7, -.3, 900); await look(.7, -.3, 900); await look(0, 0, 200); await s; T().smile = 1; await jump(1); gain('trip'); stick('trip_' + k); }); };
async function fly() { const f = $('sky'); f.hidden = false; f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'forwards' }); noise(3.2, 420, .22); tone(180, 320, 2.6, .05); await wait(2800); }
async function landed() { const f = $('sky'); await f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished; f.hidden = true; }

/* photos: the room, the furniture and the pet on one picture */
async function photo() {
  T().smile = 1; T().lid = 0; await pet.pose('wave', .15); hint('Smile!'); for (let i = 0; i < 3; i++) { tone(880, 880, .08, .08); await wait(420); } hint('');
  const W = room.clientWidth, H = room.clientHeight, c = Object.assign(document.createElement('canvas'), { width: 480, height: 480 }), g = c.getContext('2d'), b = petBox(), S = Math.min(H, W), x0 = Math.max(0, Math.min(W - S, b.x - S / 2)), k = 480 / S, o = at(0, 0), q = at(1, 1);
  const put = (i, x, y, w, h) => g.drawImage(i, (x - x0) * k, (y - (H - S)) * k, w * k, h * k); put($('back'), o.x, o.y, q.x - o.x, q.y - o.y); for (const i of $('off').children) if (i.dataset.off !== '0') put(i, o.x, o.y, q.x - o.x, q.y - o.y);
  for (const e of [...$('decor').children].sort((a, b) => a.style.zIndex - b.style.zIndex)) put(e.querySelector('img'), e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight);
  pet.render(0, performance.now() / 1000); put(canvas, 0, 0, W, H); noise(.07, 4200, .6); const f = $('flash'); f.animate([{ opacity: 1 }, { opacity: 0 }], 600);
  save.album.unshift({ p: c.toDataURL('image/jpeg', .8), d: Date.now(), at: PLACES[place][0] }); save.album.length = Math.min(save.album.length, 9); gain('photo'); const s = say('yay'); await jump(.8); await s;
}
/* stickers: one for everything the student tries for the first time */
const STICKERS = { tub: ['First bath', 'duck'], shower: ['First shower', 'shower'], brush: ['Clean teeth', 'paste'], book: ['First story', 'book'], dance: ['Dancer', 'happy'], swing: ['On the swing', 'swing_s'], ball: ['Ball player', 'ball'], carrots: ['Gardener', 'can'], cook: ['Cook', 'pan'], blocks: ['Builder', 'block'], sleep: ['Good night', 'asleep'], mirror: ['So pretty', 'comb'], water: ['Flower friend', 'grow_s'], photo: ['Photographer', 'wave'], repeat: ['First talk', 'laugh'], buy: ['First shopping', 'food_6'], gift: ['Daily gift', 'proud'], trip_sea: ['The sea', 'room_sea'], trip_samarkand: ['Samarkand', 'room_samarkand'], trip_london: ['London', 'room_london'], trip_snow: ['Snowy mountains', 'room_snow'] };
for (const k in TOYS) STICKERS[k] = [TOYS[k][0], k];
STICKERS.swing[1] = 'hang'; STICKERS.water[1] = 'can'; STICKERS.carrots[1] = 'food_0';
function stick(k) { if (!STICKERS[k] || save.stickers[k]) return; save.stickers[k] = Date.now(); toast(`New sticker: ${STICKERS[k][0]}`, STICKERS[k][1]); }
function album() {
  $('photos').innerHTML = save.album.length ? save.album.map((a) => `<figure><img src="${a.p}" alt="${title()} at: ${a.at}"><figcaption>${a.at}, ${new Date(a.d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</figcaption></figure>`).join('') : '<p>No photos yet. Press "Take a photo" in any room.</p>';
  $('stickers').innerHTML = Object.entries(STICKERS).map(([k, [n, im]]) => `<figure class="${save.stickers[k] ? '' : 'no'}"><img src="img/${im}.webp" alt=""><figcaption>${n}</figcaption></figure>`).join(''); $('got').textContent = `${Object.keys(save.stickers).filter(k => STICKERS[k]).length} of ${Object.keys(STICKERS).length}`; $('albumBox').showModal();
}
/* levels: caring for the pet fills the bar; every new level brings a few coins */
const XP = { tub: 12, shower: 12, brush: 12, book: 12, dance: 8, sleep: 8, swing: 6, slide: 6, ball: 6, carrots: 6, cook: 10, blocks: 8, water: 6, mirror: 5, hands: 5, photo: 5, trip: 15, repeat: 8, gift: 5, buy: 5, food: 6 }, step = (l) => 30 + l * 15;
const level = () => { let l = 1, x = save.xp; while (x >= step(l)) x -= step(l++); return [l, x / step(l)]; };
function drawLevel() { const [l, f] = level(); $('level').innerHTML = `<b>Level ${l}</b><i><u style="width:${Math.round(f * 100)}%"></u></i>`; }
const giveFood = (treat) => { const L = FOOD.map((x, i) => i).filter(i => FOOD[i][1] && (FOOD[i][1] > 3) === treat), i = L[Math.floor(Math.random() * L.length)]; (save.free ??= {})[i] = (save.free[i] || 0) + 1; sliders(); keep(); return i; };      // the pet never gives coins: a healthy food every day, a treat for a new level
function gain(k) { stick(k); const l = level()[0]; save.xp += XP[k] || 3; const n = level()[0]; drawLevel(); if (n > l) { const i = giveFood(true); setTimeout(() => { toast(`Level ${n}! Free ${FOOD[i][0].toLowerCase()} in the fridge.`, 'food_' + i); ding(); sparkle(10); }, 900); } keep(); }
let toastAt = Promise.resolve(); function toast(txt, im) { toastAt = toastAt.then(async () => { const e = $('toast'); e.innerHTML = `<img src="img/${im}.webp" alt=""><span>${txt}</span>`; e.classList.add('on'); ding(); await wait(2600); e.classList.remove('on'); await wait(300); }); }
const dayNow = () => new Date().toLocaleDateString('en-CA'), giftReady = () => save.gift !== dayNow();

/* the pet listens, then says it back in its own voice. The recording stays on this device and is forgotten at once. */
async function repeat() {
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { hint(`${title()} can't hear you. Allow the microphone for this page.`); await wait(3200); hint(''); return; }
  hint('Speak now. I am listening!'); T().earL = -.12; T().earR = .12; T().headR = .05; T().smile = .6; const rec = new MediaRecorder(st), parts = []; rec.ondataavailable = (e) => parts.push(e.data); const ended = new Promise(r => rec.onstop = r), an = ac.createAnalyser(), mic = ac.createMediaStreamSource(st), d = new Float32Array(an.fftSize); mic.connect(an); rec.start();
  const t0 = performance.now(); let heard = 0, loud = 0; for (;;) { await wait(60); an.getFloatTimeDomainData(d); const v = Math.sqrt(d.reduce((a, b) => a + b * b, 0) / d.length), n = performance.now(); if (v > .018) { loud = n; heard++; T().headY = heard % 4 < 2 ? .15 : -.05; } if (n - t0 > 8000 || (heard > 3 && n - loud > 900) || (!heard && n - t0 > 5000)) break; }
  rec.stop(); await ended; st.getTracks().forEach(x => x.stop()); mic.disconnect(); hint(''); rest(); if (heard < 3) { hint("I didn't hear anything. Try again!"); await shake('headR', .05, 3, 240); await wait(1600); hint(''); return; }
  let buf; try { buf = await ac.decodeAudioData(await new Blob(parts, { type: rec.mimeType }).arrayBuffer()); } catch { return; }
  const a = buf.getChannelData(0), sr = buf.sampleRate, h = sr / 50, env = []; for (let i = 0; i < a.length / h; i++) { let s = 0; for (let j = Math.floor(i * h); j < Math.min(a.length, (i + 1) * h); j++) s += a[j] * a[j]; env.push(Math.sqrt(s / h)); } const top = Math.max(...env, 1e-4), first = Math.max(0, env.findIndex(v => v > top * .12) - 4), last = env.length - [...env].reverse().findIndex(v => v > top * .12) + 6, rate = FACE.id === 'rex' ? 1.32 : 1.5;
  const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = Math.min(5, .5 / top); s.buffer = buf; s.playbackRate.value = rate; s.connect(g); g.connect(out); const at0 = ac.currentTime + .05; s.start(at0, first / 50, (last - first) / 50); pet.talking = true; T().smile = .5;
  for (let k; (k = (ac.currentTime - (ac.outputLatency || 0) + .035 - at0) * rate * 50) < last - first;) { const v = (env[first + Math.max(0, Math.floor(k))] || 0) / top; T().mouth = v < .1 ? 0 : Math.min(1, .2 + v * .8); await new Promise(requestAnimationFrame); } T().mouth = 0; await wait(150); pet.talking = false; await show('laugh'); gain('repeat'); need.fun = clamp(need.fun + 8);
}
Object.assign(ACTS, { gift: ['Daily gift', async () => { if (!giftReady()) return; save.gift = dayNow(); const i = giveFood(false); toast(`Your gift for today: free ${FOOD[i][0].toLowerCase()} in the fridge.`, 'food_' + i); await show('happy'); gain('gift'); tabs(); }], repeat: ['Repeat after me', repeat], photo: ['Take a photo', photo], home: ['Furniture', null], things: ['Bath shop', null], trip: ['Travel', null], album: ['Album', null] });
if (SITE) {                                             // the prices of the website come from its database
  const at = (id, a) => { if (SITE.prices[id]) a[1] = SITE.prices[id]; else console.warn('no price for', id); };
  FOOD.forEach((f, i) => f[1] && at(`${FACE.id}_food_${i}`, f)); for (const k in WEAR) at('acc_' + k, WEAR[k]); for (const k in SUITS) at(k, SUITS[k]); for (const L of [...Object.values(SHELF), DECOR, TOYS]) for (const k in L) at(k, L[k]);
  for (const k in TRIPS) if (SITE.prices['trip_' + k]) TRIPS[k] = SITE.prices['trip_' + k]; else console.warn('no price for trip_' + k);
  const names = { hunger: 'Food', clean: 'Clean', energy: 'Energy', fun: 'Fun' }; for (const k in names) { const i = $('need-' + k); i.disabled = true; i.parentElement.firstChild.textContent = names[k] + ' '; } $('need-weight').parentElement.hidden = true; $('soundHere').append($('sound'));
}
const OPEN = { toys: () => { market('toys'); $('market').showModal(); }, home: () => { market('home'); $('market').showModal(); }, things: () => { market('things'); $('market').showModal(); }, trip: trips, album };
for (const k of ['dance', 'book', 'swing', 'slide', 'ball', 'sleep', 'carrots']) { const f = ACTS[k][1]; ACTS[k][1] = async () => { await f(); gain(k); }; }

/* LEARN: made from learn.js by tools/learn.py */
/* LEARNING WITH THE PET: word snack, speaking friend, mistake monster, exam coach (3 Jan 2027).
   This block is put inside app.js by tools/learn.py (between the LEARN marks). It never gives IkroCoins.
   On the website the words, the mistakes and the mock come from SITE.learn; on the test page there are samples. */
const LEARN = SITE ? SITE.learn || null : {
  words: async () => [['journey', 'sayohat'], ['purchase', 'xarid qilmoq'], ['huge', 'ulkan'], ['borrow', 'qarzga olmoq'], ['delicious', 'mazali'], ['crowded', 'gavjum'], ['improve', 'yaxshilamoq'], ['weather', 'ob-havo'], ['neighbour', "qo'shni"], ['ancient', 'qadimiy'], ['healthy', "sog'lom"], ['arrive', 'yetib kelmoq']].map(([word, uz], i) => ({ id: i, word, uz })).sort(() => Math.random() - .5),
  answer: () => {},
  mistakes: async () => [{ title: 'Sample homework', n: 3, left: 3, ask: [['She ___ to school every day.', 'goes', 'go', 'going'], ['There ___ many people in the park.', 'are', 'is', 'be'], ['I have lived here ___ 2020.', 'since', 'for', 'from']] }],
  mock: async () => window.petMock || null,
};
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), mix = (a) => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);

/* the card under the room: the pet stays in full view. It answers with the number of the button, or -1 for the way out */
let cardDone = null;
function card({ top = '', q = '', a = [], out = 'Skip', hear = null }) {
  document.body.classList.add('learning'); const box = $('quiz'); box.hidden = false; $('quizTop').textContent = top; $('quizQ').innerHTML = q; $('quizHear').hidden = !hear || !window.speechSynthesis; $('quizHear').onclick = () => { const u = new SpeechSynthesisUtterance(hear); u.lang = 'en-GB'; u.rate = .9; speechSynthesis.cancel(); speechSynthesis.speak(u); };
  $('quizA').dataset.n = a.length; $('quizA').innerHTML = a.map((t, i) => `<button data-a="${i}">${esc(t)}</button>`).join(''); $('quizOut').textContent = out; $('quizOut').hidden = !out; (box.getBoundingClientRect().bottom > innerHeight || room.getBoundingClientRect().top < 0) && room.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  return new Promise(r => cardDone = (i) => { cardDone = null; lastTouch = performance.now(); r(i); });
}
function closeCard() { cardDone?.(-1); document.body.classList.remove('learning'); $('quiz').hidden = true; window.speechSynthesis?.cancel(); }
$('quizA').onclick = (e) => { const b = e.target.closest('[data-a]'); if (b) { audio(); cardDone?.(+b.dataset.a); } };
$('quizOut').onclick = () => cardDone?.(-1);
const freeze = (right, chosen) => { for (const b of $('quizA').children) { b.disabled = true; if (+b.dataset.a === right) b.className = 'right'; else if (+b.dataset.a === chosen) b.className = 'wrong'; } $('quizOut').hidden = true; };
async function cheer(k) { T().smile = 1; T().lid = 1; ding(); sparkle(6); const s = say(k); await jump(.7); T().lid = 0; await s; }
async function oops(k) { T().curve = .5; T().sad = .5; tone(330, 240, .18, .07); const s = say(k); await shake('headR', .05, 4, 170); await s; T().curve = 0; mood(); }

/* 1. word snack: three words from the student's own list. A right answer makes the pet happier. */
let larder = null;
async function wordSnack(byHand) {
  if (!LEARN) return; larder ||= await LEARN.words().catch(() => null); const L = larder || [];
  if (L.length < 4) { larder = null; if (byHand) { hint('No words in your list yet. They come from your lessons.'); await wait(3200); hint(''); } return; }
  const three = L.slice(0, 3); let good = 0, done = 0; T().gazeY = .5; T().smile = .5; const first = say('snack_ask');
  for (const w of three) {
    const wrong = mix(L.filter(o => o !== w && o.uz.toLowerCase() !== w.uz.toLowerCase() && o.word.toLowerCase() !== w.word.toLowerCase())).filter((o, i, a) => a.findIndex(x => x.uz.toLowerCase() === o.uz.toLowerCase()) === i).slice(0, 2), all = mix([w, ...wrong]), right = all.indexOf(w);
    const i = await card({ top: `Word ${done + 1} of 3`, q: esc(w.word), a: all.map(o => o.uz), hear: w.word }); if (i < 0) break;
    hush(); freeze(right, i); done++; L.splice(L.indexOf(w), 1); LEARN.answer(w, i === right);
    if (i === right) { good++; need.fun = clamp(need.fun + 5); sliders(); await cheer(pick(['right1', 'right2'])); await wait(200); } else { await oops('wrong1'); await wait(900); }
  }
  closeCard(); hush(); await first; rest(); if (L.length < 6) larder = null; if (!done) return;
  const fresh = Date.now() - (save.snack || 0) > SNACK; save.snack = Date.now(); if (done === 3) { if (fresh) gain('snack'); need.fun = clamp(need.fun + 4); sliders(); toast(`${good} of 3 words right`, good === 3 ? 'happy' : 'food_0'); await say('snack_end'); } keep();
}
const SNACK = 30 * 60e3, snackTime = () => LEARN && !missed && Date.now() - (save.snack || 0) > SNACK;

/* 2. speaking friend: a Part 1 question, the pet listens and answers with a reaction. Nothing is recorded or sent: only how long the student speaks is counted. */
const ASKS = 12;
async function listen(line) {
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { return null; }
  const an = ac.createAnalyser(), mic = ac.createMediaStreamSource(st), d = new Float32Array(an.fftSize); mic.connect(an); let stop = false, spoke = 0, loud = 0, floor = .008, prev = performance.now(); const t0 = prev;
  card({ top: 'I am listening', q: `${line}<small id="heard">Speak now</small>`, a: ["I'm finished"], out: '' }).then(() => stop = true); T().earL = -.12; T().earR = .12; T().headR = .05; T().smile = .6;
  try {
    while (!stop) {
      await wait(60); an.getFloatTimeDomainData(d); const v = Math.sqrt(d.reduce((a, b) => a + b * b, 0) / d.length), n = performance.now(), dt = n - prev; prev = n; if (v < floor * 2) floor = floor * .97 + v * .03;
      if (v > Math.max(.012, floor * 2.6)) { loud = n; spoke += dt; } else if (loud && n - loud < 500) spoke += dt;      // the short gaps between words belong to the speech
      const s = Math.floor(spoke / 1000), e = $('heard'); if (e && s) e.textContent = `${s} second${s === 1 ? '' : 's'}`; T().headY = loud && n - loud < 400 ? (Math.floor(n / 420) % 2 ? .18 : -.06) : 0; lastTouch = n;
      if ((spoke > 1000 && n - loud > 3500) || n - t0 > 60000 || (!loud && n - t0 > 12000)) break;
    }
  } finally { st.getTracks().forEach(x => x.stop()); mic.disconnect(); cardDone = null; rest(); }
  return spoke / 1000;
}
async function chatting() {
  if (missed) await comfort(); if (touchy()) return refuse(); await go('living'); await pet.pose(body = 'neutral'); T().smile = .6; await say('talk_start'); let total = 0, done = 0;
  for (let n = save.talk || 0; done < 3; n++) {
    const id = 'q' + n % ASKS, line = esc(LINES[id]); save.talk = (n + 1) % ASKS; T().headR = .05; T().turnX = .15; say(id);
    let i = await card({ top: `Question ${done + 1} of 3. Your voice is not recorded.`, q: line, a: ['Answer', 'Another question'], out: 'Finish' }); if (i < 0) break; hush(); if (i === 1) continue;
    let t = await listen(line); if (t === null) { closeCard(); hint(`${title()} can't hear you. Allow the microphone for this page.`); await wait(4200); hint(''); return; }
    if (t < 4) { const more = say('more'); i = await card({ top: t < 1 ? "I didn't hear you well" : 'A good start', q: line + '<small>Add one reason or one example.</small>', a: ['Say more', 'Next question'], out: 'Finish' }); await more; if (i < 0) break; if (i === 0) t += await listen(line) || 0; if (t < 1) continue; }
    done++; total += t; $('quiz').hidden = true; need.fun = clamp(need.fun + 6); sliders(); await show(pick(['love', 'proud']), 'great'); await pet.pose('neutral'); rest();
  }
  closeCard(); hush(); if (!done) return; const s = Math.round(total), best = s > (save.talked || 0); if (best) save.talked = s; toast(`You spoke for ${s} seconds${best && done > 1 ? '. Your best!' : ''}`, 'wave'); if (done === 3) gain('talk'); await show('happy'); keep();
}

/* 3. mistake monster: it is as strong as the number of mistakes on one page of the notebook; every mistake put right hits it */
const beast = { n: 0, left: 0 }; new ResizeObserver(() => $('monster').hidden || setTimeout(drawBeast, 30)).observe(room);
function drawBeast(pop) { if (!beast.n) return; const e = $('monster'), b = petBox(), w = room.clientWidth, s = b.s * (w < 600 ? .27 + .17 * beast.left / beast.n : .34 + .24 * beast.left / beast.n); Object.assign(e.style, { width: s + 'px', left: Math.min(w - s - 6, w * .5 + b.s * (w < 600 ? .02 : .16)) + 'px', top: b.y - s * 1.06 + 'px' }); e.querySelector('b').textContent = beast.left ? `${beast.left} mistake${beast.left === 1 ? '' : 's'}` : ''; e.querySelector('u').style.width = beast.left / beast.n * 100 + '%'; if (pop) e.animate([{ transform: 'scale(0) rotate(-12deg)' }, { transform: 'scale(1.1)' , offset: .7 }, { transform: 'none' }], 420); }
async function hitBeast() {
  T().turnX = T().gazeX = .8; T().sq = -.08; await wait(140); T().sq = 0; T().armL = .35; T().armR = -.3; pet.jump(.7); await wait(240); beast.left--; splat(); const e = $('monster'); e.animate([{ transform: 'none' }, { transform: 'translateX(26px) rotate(14deg)' }, { transform: 'translateX(-10px) rotate(-8deg)' }, { transform: 'none' }], 460);
  const r = e.getBoundingClientRect(), o = room.getBoundingClientRect(); for (let i = 0; i < 9; i++) add({ k: 'spark', x: r.left - o.left + rnd(.1, .9) * r.width, y: r.top - o.top + rnd(.2, .9) * r.height, r: rnd(8, 16), life: .7 }); if (!beast.left) e.querySelector('img').src = 'img/monster_out.webp'; drawBeast(); T().armL = T().armR = 0; await wait(420);
}
async function monster() {
  if (missed) await comfort(); if (need.hunger < 15) return refuse(); cross = 0; await go('living'); await pet.pose(body = 'neutral'); let L = []; try { L = (await LEARN.mistakes()).filter(p => p.left > 0); } catch { hint('The notebook could not open. Try again.'); await wait(3000); hint(''); return; }
  if (!L.length) { await cheer('mon_none'); return; }
  const e = $('monster'), W = room.clientWidth, a = at(0, 0).x, z = at(1, 0).x, [, y, s] = PLACES.living; await stroll([(W * .5 - petBox().s * (W < 600 ? .31 : .24) - a) / (z - a), y, s]); const all = L.reduce((n, p) => n + p.left, 0);
  try {
    for (let k = 0, i; ; k = (k + 1) % L.length) {
      const p = L[k]; beast.n = beast.left = p.left; e.querySelector('img').src = 'img/monster.webp'; e.hidden = false; drawBeast(true); noise(.3, 300, .5); T().turnX = T().gazeX = .6; const s0 = say('mon_start');
      i = await card({ top: SITE ? `${all} question${all === 1 ? '' : 's'} to put right in your notebook` : 'Sample mistakes', q: `${esc(p.title || 'Practice page')}<small>${p.left} mistake${p.left === 1 ? '' : 's'} on this page. Every one you put right hits the monster.</small>`, a: L.length > 1 ? ['Fight', 'Another monster'] : ['Fight'], out: 'Not now' }); hush(); await s0; if (i < 0) break; if (i === 1) continue;
      let hits = 0;
      if (p.ask) { for (const [q, ...o] of p.ask) { const m = mix(o), r = m.indexOf(o[0]), c = await card({ top: `${beast.left} to go`, q: esc(q), a: m, out: 'Stop' }); if (c < 0) break; freeze(r, c); if (c === r) { hits++; await hitBeast(); if (beast.left) await cheer('mon_hit'); } else { await oops('wrong1'); await wait(900); } } }
      else { $('quiz').hidden = true; const left = await LEARN.fight(p); hits = Math.max(0, p.left - (left ?? p.left)); for (let n = 0; n < hits; n++) await hitBeast(); if (hits && beast.left) await cheer('mon_hit'); }
      document.body.classList.add('learning'); $('quiz').hidden = true; if (hits) { need.fun = clamp(need.fun + Math.min(25, hits * 5)); sliders(); }
      if (!beast.left) { T().turnX = .5; await wait(300); await show('happy', 'mon_win'); e.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(30px) scale(.4) rotate(40deg)' }], 620); await wait(600); e.hidden = true; gain('monster'); await pet.pose('neutral'); }
      else { const s1 = hits ? `${hits} hit${hits === 1 ? '' : 's'}! ${beast.left} left for next time.` : 'The monster is still here. Try again later.'; hint(s1); await wait(2600); hint(''); }
      break;
    }
  } finally { closeCard(); e.hidden = true; }
  await backHome();
}

/* 4. exam coach: counts the days to the mock, calms the student on the day, and is proud of a higher band */
const TZ = 'Asia/Tashkent', dayKey = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(t)), daysTo = (k) => Math.round((Date.parse(k + 'T12:00Z') - Date.parse(dayKey(Date.now()) + 'T12:00Z')) / 864e5);
const TIPS = [[6, 'Do one Reading and one Listening page today, and time yourself.'], [3, 'Write one Task 2 essay. Look at your old mistakes, not at new books.'], [1, 'Do only easy practice today. Prepare your pens and passport, and go to bed early.']];
let mock = null; const readMock = async () => { mock = LEARN ? await LEARN.mock().catch(() => null) : null; if (mock) { mock.day = mock.at ? dayKey(mock.at) : mock.due || null; mock.days = mock.day ? daysTo(mock.day) : null; if (mock.days < 0) mock.day = mock.days = null; } return mock; };
const inDays = (n) => n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`, whenMock = () => mock.at ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(mock.at)) : new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(mock.day + 'T12:00Z'));
async function breathing() {                            // the pet breathes with the student: the ball grows, then gets smaller
  const c = $('calm'); c.hidden = false; try { for (let n = 0; n < 3; n++) for (const [t, big] of [['Breathe in', 1], ['Breathe out', 0]]) { c.firstChild.textContent = t; c.dataset.big = big; T().sq = big ? .06 : -.04; T().lid = big ? .3 : 1; T().headY = big ? -.3 : .2; for (let k = 0; k < 40; k++) { if (!cardDone) return false; await wait(100); } } return true; } finally { c.hidden = true; rest(); }
}
async function coach() {
  if (missed) await comfort(); await go('living'); await pet.pose(body = 'neutral'); await readMock(); if (mock?.up && save.cheered !== mock.up.id) await cheerBand(mock.up);
  if (!mock?.day) { const s = say('ex_none'); await card({ top: 'My mock', q: 'You have no mock yet.<small>Choose a day on the Mock page. I will count the days with you.</small>', out: 'Close' }); closeCard(); hush(); return s; }
  const d = mock.days, s = say(d === 0 ? 'ex_today' : 'ex_soon'), tip = (TIPS.find(t => d >= t[0]) || [0, 'Eat well, drink water, and read every question twice. You are ready.'])[1];
  for (;;) { const i = await card({ top: whenMock(), q: `Your mock is ${inDays(d)}<small>${tip}</small>`, a: ['Breathe with me'], out: 'Close' }); hush(); if (i < 0) break; card({ top: 'Slowly, with me', q: 'Breathe in and out 3 times', out: 'Stop' }); const ok = await breathing(); if (ok) { await cheer('better'); gain('calm'); } }
  closeCard(); await s;
}
async function cheerBand(up) { save.cheered = up.id; keep(); toast(`${up.skill}: ${up.from} to ${up.to}`, 'proud'); await show('proud', 'ex_up'); for (let i = 0; i < 3; i++) { sparkle(6); await jump(.9); } gain('band'); await pet.pose('neutral'); rest(); }
// when the house opens: a higher band first, then the day of the mock
async function coachHello() { if (!LEARN || window.PET_TEST) return; await readMock(); if (!mock) return; if (mock.day && mock.days <= 7 && !missed) dayNote = `Your mock is ${inDays(mock.days)}: ${whenMock()}`; note(); if (mock.up && save.cheered !== mock.up.id && !missed) { while (busy) await wait(300); act(async () => { await cheerBand(mock.up); }); } }

Object.assign(STICKERS, { snack: ['Word snack', 'food_2'], talk: ['Brave speaker', 'wave'], monster: ['Monster beaten', 'monster_out'], calm: ['Calm and ready', 'neutral'], band: ['Higher band', 'proud'] }); Object.assign(XP, { snack: 10, talk: 15, monster: 20, calm: 6, band: 25 });
Object.assign(ACTS, { snack: ['Word snack', async () => { if (missed) await comfort(); await go('kitchen'); await wordSnack(true); }], talk: ['Talk with me', chatting], monster: ['Mistake monster', monster], coach: ['My mock', coach] });
if (LEARN) { HERE.living.splice(HERE.living.indexOf('repeat') + 1, 0, 'talk', 'monster', 'coach'); HERE.kitchen.splice(1, 0, 'snack'); }
if (!SITE) { const day = (n) => new Date(Date.now() + n * 864e5).toISOString(), M = { 'No mock': null, 'Mock today': { at: day(0) }, 'Mock in 3 days': { at: day(3) }, 'Higher band': { at: day(9), up: { id: 'test' + Date.now(), skill: 'Reading', from: '5.5', to: '6.0' } } }; const b = document.createElement('div'); b.className = 'bar'; b.innerHTML = Object.keys(M).map(k => `<button>${k}</button>`).join(''); $('moods').before(b); b.onclick = (e) => { if (!(e.target.textContent in M)) return; audio(); window.petMock = M[e.target.textContent]; if (window.petMock?.up) window.petMock.up.id = 'test' + Date.now(); ask(coach); }; }
/* LEARN ends */
/* ROOMS: made from rooms.js by tools/rooms.py */
// Things that were only drawn in the rooms, now played by hand: hide and seek, stepping stones, tree house, telescope, tent, globe.
// NOOKS (who.js) holds the places in the pictures, in picture points (1344 x 756).
var hole = null;                                       // the pet is seen only inside this shape (behind a bush, in the tent)
function drawHole() { canvas.style.clipPath = hole ? `polygon(${hole.map(([x, y]) => { const p = at(x / 1344, y / 756); return p.x.toFixed(1) + 'px ' + p.y.toFixed(1) + 'px'; }).join(',')})` : ''; }
const spotAt = (e) => { const r = room.getBoundingClientRect(), o = at(0, 0); return [(e.clientX - r.left - o.x) / o.k * 756, (e.clientY - r.top - o.y) / o.k * 756]; };
const inBox = ([x, y], b, m = 0) => x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m;
const glide = (ms, f) => new Promise(done => { const t0 = performance.now(); (function g() { const k = Math.min(1, (performance.now() - t0) / ms); f(k * k * (3 - 2 * k)); stand(); k < 1 ? requestAnimationFrame(g) : done(); })(); });
const gladder = (o, n = 4, top = 20) => { if (o.fun < top) { o.fun += n; need.fun = clamp(need.fun + n); sliders(); } };
const veil = async (f) => { $('fade').classList.add('on'); await wait(220); await f(); stand(); await wait(40); $('fade').classList.remove('on'); await wait(180); };

/* hide and seek in the garden: count to three, then find the pet four times */
async function hide() {
  await go('garden'); if (missed) await comfort(); const o = { fun: 0 }; let found = 0, last = -1, quiet = 0, hit = false;
  for (const n of ['One', 'Two', 'Three']) { hint(`Close your eyes. ${n}!`); T().lid = 1; tone(520, 520, .12, .08); await wait(700); } T().lid = 0;
  await veil(() => { spot = [.5, 2, .5]; }); hint(`Find ${FACE.him} and tap!`);
  try {
    while (found < 4 && quiet < 5 && !wish) {
      let i; do i = Math.floor(Math.random() * NOOKS.hide.length); while (i === last); last = i; const h = NOOKS.hide[i], low = h.at[1] + h.at[2] * .62; hit = false;
      spot = [h.at[0], low, h.at[2]]; hole = h.see; cam = camFor(h.at[0]); stand(); drawLights(); T().smile = 1; T().turnX = h.at[0] < .5 ? .3 : -.3; await wait(rnd(300, 900)); if (wish) break; pop(); noise(.15, 2600, .12);
      pushIt = (e) => { const r = room.getBoundingClientRect(), b = petBox(); if (Math.abs(e.clientX - r.left - b.x) < b.s * .34 && e.clientY - r.top > b.y - b.s * 1.02) { hit = true; lastTouch = performance.now(); } };
      await glide(320, k => { spot[1] = low + (h.at[1] - low) * k; }); for (let k = 0; k < 26 && !hit && !wish; k++) await wait(100); pushIt = null;
      if (hit) { found++; quiet = 0; gladder(o, 5); ding(); T().lid = 1; pet.vel.sq -= 1.4; const b = petBox(); for (let k = 0; k < 7; k++) add({ k: 'spark', x: b.x + rnd(-.3, .3) * b.s, y: b.y - rnd(.5, .95) * b.s, r: rnd(8, 15), life: .8 }); hint(`Found ${found} of 4`); const s = found % 2 ? say('peek') : say('haha'); await wait(650); T().lid = 0; await s; }
      else { quiet++; hint(`${title()} is hiding again. Look!`); }
      await glide(260, k => { spot[1] = h.at[1] + (low - h.at[1]) * k; });
    }
  } finally { pushIt = null; hole = null; T().turnX = T().lid = 0; hint(''); }
  await veil(() => { spot = null; cam = .5; }); drawLights(); if (found > 3) { await show('happy'); gain('hide'); }
}

/* stepping stones: the pet hops to the stone the student taps, every stone has its own note */
async function stones() {
  await go('garden'); if (missed) await comfort(); const S = NOOKS.stones, N = [523, 587, 659, 784, 880, 1047, 1175], o = { fun: 0 }, seen = new Set(), to = (i) => { const [x, y] = S[i]; return [x / 1344, y / 756, .56 * Math.max(.3, (y / 756 - .40) / .385)]; }; let n = 0, all = false;
  const land = async (i) => { T().turnX = Math.sign(S[i][0] - S[n][0]) * .6; T().sq = -.08; await wait(80); T().sq = .05; await slideTo(to(i), 340, .09); n = i; thud(); tone(N[i % 7], N[i % 7], .3, .1, 0, 'triangle'); pet.vel.sq -= 1.3; T().sq = 0; seen.add(i); const b = petBox(); add({ k: 'spark', x: b.x + b.s * .2, y: b.y - b.s * .8, r: 10, life: .7 }); };
  await hop(to(0)); seen.add(0); tone(N[0], N[0], .3, .1, 0, 'triangle'); T().smile = 1; say('stones');
  await play(`Tap a stone. ${title()} hops there.`, async (e) => {
    const [x, y] = spotAt(e), i = S.reduce((b, p, k) => Math.hypot(p[0] - x, (p[1] - y) * 1.6) < Math.hypot(S[b][0] - x, (S[b][1] - y) * 1.6) ? k : b, 0);
    if (i === n) { await pet.jump(.6); tone(N[i % 7], N[i % 7] * 2, .2, .08); } while (i !== n && !wish) await land(n + Math.sign(i - n)); T().turnX = 0; gladder(o);
    if (seen.size === S.length && !all) { all = true; gain('stones'); sparkle(8); ding(); await say('yay'); }
  });
  T().turnX = 0; await hop(null); T().smile = 1;
}

/* the globe or the compass: where to go today */
async function globe() { await say('globe'); setTimeout(() => run('trip'), 60); }

/* the telescope: move it with the finger and find the thing in the far place */
const FAR = {
  sea: [['the sandcastle', 160, 300, 278, 450], ['the umbrella', 5, 210, 240, 325], ['the bucket', 98, 412, 155, 475], ['the pink shell', 245, 450, 280, 476]],
  snow: [['the chimney', 115, 130, 165, 195], ['the sledge', 690, 408, 948, 505], ['the top of the mountain', 590, 105, 710, 175], ['the wooden fence', 765, 330, 1000, 402]],
  samarkand: [['the big blue dome', 868, 118, 936, 232], ['the gate in the middle', 445, 240, 572, 360]],
  london: [['the clock tower', 612, 40, 675, 300], ['the red phone box', 30, 168, 188, 488], ['the red bus', 232, 285, 278, 306], ['the pink flowers', 180, 375, 242, 422]],
};
async function scope() {
  const box = document.createElement('div'), D = Math.min(room.clientWidth, room.clientHeight) * .92, W = D * 3.1, H = W * 756 / 1344, o = { fun: 0 }; box.id = 'scope';
  box.innerHTML = '<div id="lensView" tabindex="0" role="application" aria-label="Telescope. Move with the arrow keys, press Enter to choose the middle."><i></i></div><p role="status"></p><button>Stop looking</button>';
  const v = box.firstChild, say1 = (t) => { box.querySelector('p').textContent = t; }; let x = .5, y = .5, stop = false, aim = null, got = false, down = null, seen = performance.now();
  v.style.width = v.style.height = D + 'px'; v.style.backgroundSize = `${W}px ${H}px`;
  const draw = () => { const mx = D / 2 / W, my = D / 2 / H; x = Math.max(mx, Math.min(1 - mx, x)); y = Math.max(my, Math.min(1 - my, y)); v.style.backgroundPosition = `${D / 2 - x * W}px ${D / 2 - y * H}px`; };
  const choose = (px, py) => { if (!aim || got) return; if (inBox([px * 1000, py * 565], aim.slice(1), 14)) { got = true; ding(); v.firstChild.animate([{ opacity: 1, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(1.1)' }], 620); } else { pop(); say1(`Not that one. Find ${aim[0]}.`); } };
  v.onpointerdown = (e) => { v.setPointerCapture(e.pointerId); down = { x: e.clientX, y: e.clientY, a: x, b: y, far: 0 }; seen = lastTouch = performance.now(); };
  v.onpointermove = (e) => { if (!down) return; const a = e.clientX - down.x, b = e.clientY - down.y; down.far = Math.max(down.far, Math.hypot(a, b)); x = down.a - a / W; y = down.b - b / H; draw(); };
  v.onpointerup = (e) => { const d = down; down = null; if (!d || d.far > 9) return; const r = v.getBoundingClientRect(); choose(x + (e.clientX - r.left - D / 2) / W, y + (e.clientY - r.top - D / 2) / H); }; v.onpointercancel = () => { down = null; };
  v.onkeydown = (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k && e.key !== 'Enter') return; e.preventDefault(); seen = lastTouch = performance.now(); if (k) { x += k[0] * .05; y += k[1] * .08; draw(); } else choose(x, y); };
  box.lastChild.onclick = () => { stop = true; }; hint(''); room.append(box); v.focus({ preventScroll: true }); const places = Object.keys(FAR).sort(() => Math.random() - .5); let n = 0; const s = say('scope');
  try {
    for (const p of places.slice(0, 3)) {
      v.style.backgroundImage = `url(img/room_${p}.webp)`; aim = pick(FAR[p]); got = false; const cx = (aim[1] + aim[3]) / 2000, cy = (aim[2] + aim[4]) / 1130; x = cx < .5 ? .84 : .16; y = .5; draw(); say1(`Find ${aim[0]}.`); seen = performance.now(); let told = seen;
      while (!got && !stop && !wish && performance.now() - seen < 40000) { await wait(100); if (performance.now() - told > 9000) { told = performance.now(); const a = cx - x, b = cy - y; say1(`Find ${aim[0]}. ${Math.abs(a) > .12 ? (a < 0 ? 'Look left.' : 'Look right.') : Math.abs(b) > .14 ? (b < 0 ? 'Look up.' : 'Look down.') : 'It is very near.'}`); } }
      if (!got) break; n++; gladder(o, 6); say1(`Yes! That is ${aim[0]}.`); hush(); await say('found'); await wait(300);
    }
  } finally { box.remove(); } await s; if (n > 2) gain('scope');
}

/* the tree house: the student helps the pet climb; up there are the window, the telescope and the way down */
async function tree() {
  await go('garden'); if (missed) await comfort(); const G = NOOKS.tree, [top, low] = FACE.slide, o = { fun: 0 }, side = Math.sign(top[0] - low[0]), on = (k) => low.map((n, i) => n + (top[i] - n) * k);
  await hop(low); await zoomTo(extra() > 20 ? 1.3 : 1.6, G.look[0], G.look[1], 600); T().smile = 1; let k = 0;
  await play(`Tap to help ${FACE.him} climb.`, async () => { const a = k; k = Math.min(1, k + .25); pop(); T().armL = k * 4 % 2 ? .3 : -.1; T().armR = k * 4 % 2 ? .1 : -.3; T().rot = side * .1; const c = camFor(G.look[0]), c0 = cam; await glide(300, e => { spot = on(a + (k - a) * e); spot[1] -= Math.sin(e * Math.PI) * .02; cam = c0 + (c - c0) * e; }); thud(); T().armL = T().armR = 0; return k >= 1; }, 12000);
  T().rot = 0;
  if (k >= 1) {
    await slideTo(G.porch, 420, .05); thud(); await zoomTo(extra() > 20 ? 1.7 : 2.3, G.look[0], G.look[1], 500); T().smile = 1; flap(.28, 4, 200); await say('tree'); gladder(o, 8); gain('tree');
    const peek = async () => { await glide(260, e => { spot = [G.porch[0], G.porch[1], G.porch[2] * (1 - e * .25)]; }); hole = G.door; await glide(260, e => { spot = [G.porch[0] - .05 * e, G.porch[1], G.porch[2] * .75]; }); hole = G.window; const w = G.in; spot = [w[0], w[1] + .10, w[2]]; stand(); await wait(250); pop(); await glide(300, e => { spot = [w[0], w[1] + .10 * (1 - e), w[2]]; }); T().lid = 0; const s = say('peek'); gladder(o); await wait(900); await s; await glide(250, e => { spot = [w[0], w[1] + .10 * e, w[2]]; }); hole = G.door; await glide(260, e => { spot = [G.porch[0] - .05 * (1 - e), G.porch[1], G.porch[2] * .75]; }); hole = null; await glide(240, e => { spot = [G.porch[0], G.porch[1], G.porch[2] * (.75 + .25 * e)]; }); };
    await play(`Tap the window or the telescope. Tap ${FACE.him} to slide down.`, async (e) => { const q = spotAt(e); if (inBox(q, G.scope, 8)) { await scope(); return; } if (inBox(q, G.pane, 10)) { await peek(); return; } const r = room.getBoundingClientRect(), b = petBox(); return Math.abs(e.clientX - r.left - b.x) < b.s * .36 && e.clientY - r.top < b.y + 20 && e.clientY - r.top > b.y - b.s; }, 15000);
    hole = null; await slideTo(top, 300, .03); k = 1;
  }
  if (k > 0) { noise(.7, 1400, .25); T().earL = -.4; T().earR = .4; T().rot = side * .13; say('slide'); const a = k; await glide(700 * a + 150, e => { spot = on(a * (1 - e * e)); }); thud(); pet.vel.sq -= 2; T().rot = T().earL = T().earR = 0; }
  await zoomTo(1, lens[1], lens[2], 500); await hop(null); T().smile = 1;
}

/* the tent: the pet hides inside, the student taps, and it looks out from another side each time */
async function tent(t) {
  const G = NOOKS.tent, o = { fun: 0 }, [u, v, s] = G.in; await stroll([u - .12, PLACES.bedroom[1] - .04, PLACES.bedroom[2] * .86]); await zoomTo(extra() > 20 ? 1.3 : 1.7, G.look[0], G.look[1], 600); T().sq = -.08; await wait(120); T().sq = 0; pop(); await slideTo([u, v, s], 480, .05); hole = G.see; stand(); await glide(380, e => { spot = [u + .13 * e, v, s]; }); noise(.3, 1800, .14);
  const WAYS = [[-.13, 0, .18], [.13, 0, -.18], [0, .30, 0], [-.13, .05, .25], [0, .30, 0]]; let n = 0;
  try {
    await play(`Where is ${title()}? Tap the tent.`, async () => { const [dx, dy, r] = WAYS[n % 5], f = (e) => { spot = [u + dx * (1 - e * .62), v + dy * (1 - e * .55), s]; }; f(0); stand(); T().rot = r; T().smile = 1; T().lid = 0; pop(); noise(.12, 2400, .14); await glide(280, f); gladder(o, 4, 24); const q = n === 0 || n === 3 ? say('peek') : say(pick(['haha', 'yay'])); await wait(700); await q; await glide(240, e => f(1 - e)); T().rot = 0; return ++n > 4; }, 12000);
    await glide(360, e => { spot = [u + .13 * (1 - e), v, s]; });
  } finally { hole = null; T().rot = 0; stand(); }
  pop(); await slideTo([u - .12, PLACES.bedroom[1] - .04, PLACES.bedroom[2] * .86], 460, .06); thud(); await zoomTo(1, lens[1], lens[2], 500); if (n) await USE.hug(t);
}

Object.assign(USE, { tent }); STICKERS.hide = ['Hide and seek', 'surprised']; Object.assign(XP, { hide: 8, stones: 6, scope: 8, tree: 8, tent: 6 });
Object.assign(ACTS, { hide: ['Hide and seek', hide], stones: ['Stepping stones', stones], globe: ['Globe', globe], scope: ['Telescope', async () => { await scope(); }], tree: ['Tree house', tree] });
if (!NOOKS.tree) delete ACTS.tree;
HERE.garden.splice(1, 0, ...(NOOKS.tree ? ['tree'] : []), 'hide', 'stones'); if (NOOKS.tree) HERE.garden.splice(HERE.garden.indexOf('slide'), 0, 'scope');
if (!SITE) window.petLab = { toy: (id) => ask(() => (BIG[id] || playToy)(id)), at, petBox, canvas, room, use, save, things: () => THINGS, pushing: () => !!pushIt };
// The bigger toys for the garden. Nothing moves before the student's hand: every jump, push and throw is a tap or a pull.
const bigB = Object.assign(document.createElement('div'), { id: 'bigB' }), bigF = Object.assign(document.createElement('div'), { id: 'bigF' }); for (const e of [bigB, bigF]) { e.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden'; e.setAttribute('aria-hidden', 'true'); } room.insertBefore(bigB, $('shadow')); canvas.after(bigF);
const bigPic = async (n, box = bigB, css = '') => { const i = (await pic('big_' + n)).cloneNode(); i.alt = ''; i.style.cssText = 'position:absolute;transform-origin:50% 100%;' + css; i.ratio = i.naturalHeight / i.naturalWidth || (await pic('big_' + n)).naturalHeight / (await pic('big_' + n)).naturalWidth; box.append(i); return i; };
const bigAt = (i, u, v, w, turn = '') => { const p = at(u, v), W = w * p.k * 1344 / 756, H = W * i.ratio; Object.assign(i.style, { width: W + 'px', left: p.x - W / 2 + 'px', top: p.y - H + 'px', transform: turn }); };      // middle of the picture and its lowest point
const bigEnd = async (id, n) => { bigB.replaceChildren(); bigF.replaceChildren(); pushIt = grab = null; canvas.style.touchAction = ''; hint(''); rest(); if (n) gain(id); sliders(); await hop(null); T().smile = 1; };
const bigStart = async () => { await go('garden'); if (missed) await comfort(); middle(); cross = 0; await pet.pose(body = careBody()); rest(); };
// runs f(dt) for every picture until nobody has played for a while or another button is pressed
const bigRun = (o, f, idle = 11000) => new Promise(done => { let was = performance.now(); o.last = was; (function g() { const now = performance.now(), dt = Math.min(.04, (now - was) / 1000); was = now; if (f(dt) !== true && (wish || now - o.last > idle)) return done(); requestAnimationFrame(g); })(); });
const bigTap = (o, f) => { pushIt = (e) => { o.last = lastTouch = performance.now(); f(e); }; };
const splashAt = (x, y, n = 18) => { noise(.35, 1500, .3); for (let i = 0; i < n; i++) add({ k: 'dot', x: x + rnd(-40, 40), y, vx: rnd(-190, 190), vy: rnd(-330, -120), g: 800, r: rnd(2, 5), life: .8, c: pick(['#bfe6fa', '#8fcdf0', '#ffffff']) }); };
const BIG = {
  async toy_tramp() {                                          // tap when the pet lands: every good push is higher
    await bigStart(); const i = await bigPic('tramp'), V = .70, S = .50, o = { fun: 0 }; let y = 0, vy = 0, n = 0, sink = 0, want = 0, high = 0; bigAt(i, .5, .90, .32); await hop([.5, V, S]); hint(`Tap ${FACE.him} to jump. Tap again when ${FACE.him === 'her' ? 'she' : 'he'} lands!`); T().smile = 1;
    bigTap(o, () => { want = performance.now(); });
    await bigRun(o, (dt) => {
      const now = performance.now(), fresh = now - want < 380;
      if (y <= 0 && vy <= 0) { if (fresh) { const back = vy < -.1; vy = back ? Math.min(1.55, -vy + .22) : .75; want = 0; n++; sink = 1; tone(150 + vy * 60, 330 + vy * 260, .16, .13); T().armL = .34; T().armR = -.34; gladder(o, 3); if (vy > 1.4 && !speaking) say('haha'); high = vy; if (n % 4 === 0) sparkle(3); } else if (vy < -.35) { vy *= -.45; sink = .6; thud(); T().armL = T().armR = 0; } else { vy = 0; T().armL = T().armR = 0; } y = 0; }
      if (vy || y > 0) { y += vy * dt; vy -= 2.6 * dt; if (y < 0) y = 0; }
      sink *= 1 - Math.min(1, dt * 7); spot = [.5, V - y * .33 + sink * .018, S]; T().sq = y > .02 ? .05 : -.05 * sink; T().headY = vy > 0 ? -.3 : vy < -.2 ? .3 : 0; T().earL = -vy * .25; T().earR = vy * .25; stand(); bigAt(i, .5, .90, .32, `scaleY(${1 - sink * .05})`); return y > 0;
    });
    await bigEnd('toy_tramp', n);
  },
  async toy_pool() {                                           // tap the pet to jump, tap the water to splash
    await bigStart(); const X = [], o = { fun: 0 }; for (let a = 0; a <= 12; a++) { const t = Math.PI * (1 - a / 12); X.push(`${((132 + 103 * Math.cos(t)) / 2.68).toFixed(1)}% ${((78 + 38 * Math.sin(t)) / 1.8).toFixed(1)}%`); }
    const i = await bigPic('pool'), f = await bigPic('pool', bigF, `clip-path:polygon(0% 43.3%,${X.join(',')},100% 43.3%,100% 100%,0% 100%);`), put = (sy = 1) => { for (const e of [i, f]) bigAt(e, .5, .94, .36, `scaleY(${sy})`); }; put(); let n = 0, busyJump = false; await hop([.5, .84, .50]); { const b = petBox(); splashAt(b.x, b.y - b.s * .1); } say('haha'); T().smile = 1; hint(`Tap ${FACE.him} to jump. Tap the water to splash!`);
    bigTap(o, async (e) => { const r = room.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, b = petBox(); n++; gladder(o, 4, 24); need.clean = clamp(need.clean + 2); if (y < b.y - b.s * .22 && Math.abs(x - b.x) < b.s * .3) { if (busyJump) return; busyJump = true; await pet.jump(.9); const q = petBox(); splashAt(q.x, q.y - q.s * .12, 26); thud(); if (n % 3 === 0 && !speaking) say('yay'); busyJump = false; } else { splashAt(near1(x, b.x - b.s * .5, b.x + b.s * .5), b.y - b.s * .1, 14); T().lid = 1; T().turnX = x < b.x ? -.5 : .5; T().armL = .25; T().armR = -.25; setTimeout(() => { T().lid = T().turnX = T().armL = T().armR = 0; }, 420); } });
    await bigRun(o, () => { put(); return busyJump; }); T().lid = 0; await bigEnd('toy_pool', n);
  },
  async toy_hoop() {                                           // every tap keeps the hoop turning; without taps it slowly falls
    await bigStart(); const o = { fun: 0 }, NS = 'http://www.w3.org/2000/svg', R = [bigB, bigF].map(box => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%'); s.innerHTML = '<g fill="none"><path stroke="#5b2c83"/><path stroke="#8b4bc0"/><path stroke="#ffc93c"/><path stroke="rgba(255,255,255,.45)"/></g>'; box.append(s); return s.firstChild; });
    let e = 0, ph = 0, a = 0, n = 0, turns = 0, best = 0; const H = `Tap to turn the hoop. Keep it up!`; hint(H); spot = [.5, PLACES.garden[1], PLACES.garden[2]]; bigTap(o, () => { if (e < .05) { noise(.12, 1800, .2); } e = Math.min(1, e + .24); n++; gladder(o, 2); tone(400 + e * 300, 500 + e * 300, .06, .05); });
    await bigRun(o, (dt) => {
      e = Math.max(0, e - dt * .2); const spin = e > .01 ? 2.5 + e * 6 : 0, was = Math.floor(ph / 6.283); ph += spin * dt; a += spin * dt * 50; if (Math.floor(ph / 6.283) > was) { turns++; noise(.1, 900, .07); hint(`${turns} turn${turns === 1 ? '' : 's'}!`); if (turns === 10 && !speaking) { say('yay'); sparkle(6); } } if (!e && turns) { best = Math.max(best, turns); turns = 0; hint(`${best} turns! Tap to try again.`); }
      const up = Math.min(1, e * 2.2), b = petBox(), w = b.s * .60, h = w * .26, x = b.x + Math.cos(ph) * b.s * .05 * up, y = b.y - b.s * (.02 + .27 * up) + Math.sin(ph) * b.s * .012 * up; T().bend = Math.sin(ph) * .26 * up; T().armL = .30 * up; T().armR = -.30 * up; T().smile = up; T().headR = -Math.sin(ph) * .03 * up;
      R.forEach((g, k) => { const d = `M${-w / 2} 0 A${w / 2} ${h / 2} 0 0 ${k ? 0 : 1} ${w / 2} 0`; g.setAttribute('transform', `translate(${x} ${y}) rotate(${Math.cos(ph) * 5 * up})`); [...g.children].forEach((q, n) => { q.setAttribute('d', d); q.setAttribute('stroke-width', b.s * [.034, .026, .026, .007][n]); if (n === 3) q.setAttribute('transform', `translate(0 ${-b.s * .007})`); if (n === 2) { q.setAttribute('stroke-dasharray', `${w * .075} ${w * .075}`); q.setAttribute('stroke-dashoffset', (k ? -1 : 1) * a / 360 * w * 3); } }); }); return e > .02;
    });
    await bigEnd('toy_hoop', n);
  },
  async toy_rope() {                                           // the first tap starts the rope, then a tap for every jump
    await bigStart(); const o = { fun: 0 }, NS = 'http://www.w3.org/2000/svg', L = [bigB, bigF].map(box => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%'); s.innerHTML = '<path fill="none" stroke="#2f6fa8" stroke-linecap="round"/><path fill="none" stroke="#a9d4f2" stroke-linecap="round" stroke-dasharray="7 9"/><g stroke="#cf3b35" stroke-linecap="round"><line/><line/></g>'; box.append(s); return s; });
    let ph = 3.3, on = false, y = 0, vy = 0, n = 0, all = 0, best = 0, speed = 3.6; const P0 = PLACES.garden; hint('Tap to start. Then tap to jump over the rope!'); spot = [.5, P0[1], P0[2]];
    bigTap(o, () => { if (!on) { on = true; ph = 0; n = 0; speed = 3.6; hint('Jump when the rope comes down!'); return; } if (y <= 0) { vy = .92; y = .001; pop(); } });
    await bigRun(o, (dt) => {
      const b0 = petBox(); if (on) { const was = ph; ph += speed * dt; if (was < Math.PI && ph >= Math.PI) { noise(.07, 2200, .22); if (y > .022) { n++; all++; best = Math.max(best, n); speed = Math.min(5.4, speed + .1); gladder(o, 3); hint(`${n} jump${n === 1 ? '' : 's'}!`); tone(600 + n * 25, 700 + n * 25, .08, .07); if (n % 5 === 0) { sparkle(5); if (!speaking) say('yay'); } } else { on = false; thud(); T().headR = .07; setTimeout(() => { T().headR = 0; }, 500); hint(`Oh! ${n} jump${n === 1 ? '' : 's'}. Tap to try again.`); ph = Math.PI + .12; } } if (ph > Math.PI * 2) ph -= Math.PI * 2; }
      if (y > 0) { y += vy * dt; vy -= 3.0 * dt; if (y <= 0) { y = vy = 0; thud(); pet.vel.sq -= 1; } } spot = [.5, P0[1] - y * P0[2], P0[2]]; stand(); T().armL = .16; T().armR = -.16; T().smile = on ? 1 : .4;
      const b = petBox(), fl = b.y + y * b.s, hx = b.s * .205, hy = b.y - b.s * .245, c = Math.cos(ph), mid = c > 0 ? hy - c * b.s * .78 : hy - c * (fl - hy + b.s * .012), front = Math.sin(ph) > -.15 && Math.sin(ph) < .15 ? c < 0 : Math.sin(ph) > 0, cy = (mid - hy) * 4 / 3 + hy, wide = b.s * .16, d = `M${b.x - hx} ${hy} C${b.x - hx - wide} ${cy} ${b.x + hx + wide} ${cy} ${b.x + hx} ${hy}`;
      L.forEach((s, k) => { const [p, q, g] = s.children, show = k === (front ? 1 : 0); for (const [e, w] of [[p, .016], [q, .008]]) { e.style.display = show ? '' : 'none'; e.setAttribute('d', d); e.setAttribute('stroke-width', b.s * w); } g.style.display = k ? '' : 'none'; g.setAttribute('stroke-width', b.s * .024); [...g.children].forEach((l, j) => { const X = b.x + (j ? hx : -hx); for (const [a, v] of [['x1', X], ['y1', hy + b.s * .02], ['x2', X + (j ? 1 : -1) * b.s * .012], ['y2', hy - b.s * .045]]) l.setAttribute(a, v); }); }); return y > 0;
    });
    await bigEnd('toy_rope', all);
  },
  async toy_skate() {                                          // a push with the finger rolls the board, a tap makes a jump
    await bigStart(); const i = await bigPic('skate'), o = { fun: 0 }, V = .745, S = .46; let u = .5, v = 0, y = 0, vy = 0, n = 0, face = 1, h = null, hum = 0; await hop([.5, V, S]); T().smile = 1; hint(`Push ${FACE.him} left or right. Tap to jump!`);
    const play1 = () => { o.last = lastTouch = performance.now(); n++; gladder(o, 3); }, width = () => at(1, 0).x - at(0, 0).x;
    pushIt = () => {}; canvas.style.touchAction = 'none'; grab = { down(e) { h = { x: e.clientX, t: performance.now(), far: 0 }; o.last = h.t; return true; }, move(e) { if (!h) return; h.far = Math.max(h.far, Math.abs(e.clientX - h.x)); h.to = e.clientX; }, up() { const d = h; h = null; if (!d) return; if (d.far < 9) { if (y <= 0) { vy = 1.0; y = .001; noise(.08, 700, .4); play1(); } return; } const s = (d.to - d.x) / width() / Math.max(.06, (performance.now() - d.t) / 1000); v = near1(v + s * .6, -.75, .75); noise(.3, 500, .2); play1(); if (Math.abs(v) > .5 && !speaking) say('slide'); } };
    await bigRun(o, (dt) => {
      u += v * dt; v *= 1 - Math.min(1, dt * .55); if (Math.abs(v) < .012) v = 0; if (u < .13 || u > .87) { u = near1(u, .13, .87); if (Math.abs(v) > .1) { thud(); pet.vel.sq -= 1; } v *= -.6; } if (v) face = v > 0 ? 1 : -1;
      if (y > 0) { y += vy * dt; vy -= 3.0 * dt; if (y <= 0) { y = vy = 0; thud(); pet.vel.sq -= 1.2; } } const now = performance.now(); if (Math.abs(v) > .05 && y <= 0 && now - hum > 130) { hum = now; noise(.12, 260, .05 + Math.abs(v) * .16, 0, true); }
      spot = [u, V - y * S, S]; cam += (camFor(u) - cam) * Math.min(1, dt * 7); stand(); T().rot = near1(v * .22, -.13, .13); T().armL = .12 + Math.abs(v) * .35; T().armR = -.12 - Math.abs(v) * .35; T().turnX = near1(v * 2, -.8, .8); T().earL = T().earR = near1(-v * .5, -.35, .35); bigAt(i, u, .875 - y * S, .25, `scaleX(${face}) rotate(${y > .02 ? -vy * 7 : 0}deg)`); return Math.abs(v) > .02 || y > 0;
    });
    await bigEnd('toy_skate', n); cam = .5; stand(); drawLights();
  },
  async toy_sand() { await bigStart(); setTimeout(() => use([0, 0, 0, 0, 'sand']), 60); },
};
USE.sand = async () => {                                       // four buckets of sand make a castle
  const o = { fun: 0 }, box = await bigPic('sand'), cas = await bigPic('castle', bigF), small = extra() > 20, A = small ? .385 : .27, C = small ? .62 : .72, w = small ? .15 : .18; spot = [.5, .76, .52]; stand(); let n = 0; const put = () => { bigAt(box, A, .95, small ? .20 : .26); bigAt(cas, C, .97, w); cas.style.clipPath = `inset(${100 - n * 25}% 0 0 0)`; }; put(); const keepPut = setInterval(put, 200);
  const ok = await hands(done => ({ pic: 'big_bucket', size: .24, home: [A, .74], hint: 'Bring the sand here. Build a castle!', draw(i) { tg.clearRect(0, 0, 256, 256); const k = 250 / i.naturalHeight, W = i.naturalWidth * k; tg.drawImage(i, (256 - W) / 2, 3, W, 250); }, path: () => { const p = at(C, .86); return { x: p.x, y: p.y, ms: 620, back: true }; },
    use(x, y) { watch(x, y); const p = at(C, .86), s = petBox().s; if (job.wait || Math.abs(x - p.x) > s * .24 || Math.abs(y - p.y) > s * .34) return; n++; put(); noise(.4, 900, .35); gladder(o, 5); for (let k = 0; k < 16; k++) add({ k: 'dot', x: p.x + rnd(-.1, .1) * s, y: p.y + rnd(-.1, .05) * s, vx: rnd(-90, 90), vy: rnd(-150, -30), g: 700, r: rnd(1.5, 3.5), life: .7, c: pick(['#e6c88c', '#cfa968', '#f3deb0']) }); T().smile = 1; if (n > 3) return done(); hint(`${4 - n} more`); const j = job; j.wait = true; hold = null; home(); setTimeout(() => { j.wait = false; }, 250); } }));
  if (ok) { gain('toy_sand'); ding(); for (let k = 0; k < 10; k++) { const p = at(C + rnd(-.08, .08), rnd(.62, .95)); add({ k: 'spark', x: p.x, y: p.y, r: rnd(8, 15), life: .9, t: -k * .07 }); } await show('happy', 'proud'); await wait(900); } clearInterval(keepPut); bigB.replaceChildren(); bigF.replaceChildren();
};
TOY.toy_disc = { out: 1, w: .24, x: .55, y: .13, g: .9, b: .25, text: 'Pull the disc and let it fly.' }; PLAY.toy_disc = PLAY.ball;
Object.assign(TOYS, { toy_rope: ['Skipping rope', 30], toy_disc: ['Flying disc', 30], toy_sand: ['Sand box', 70], toy_hoop: ['Hoop', 70], toy_skate: ['Skateboard', 120], toy_pool: ['Paddling pool', 150], toy_tramp: ['Trampoline', 200] });
for (const k of ['rope', 'disc', 'sand', 'hoop', 'skate', 'pool', 'tramp']) { const id = 'toy_' + k; STICKERS[id] = [TOYS[id][0], id]; XP[id] = 8; if (SITE) { if (SITE.prices?.[id] != null) TOYS[id][1] = SITE.prices[id]; else delete TOYS[id]; } }      // on the site a toy is shown only when the database has its price
/* ROOMS end */
/* ---------- start ---------- */
const load = async (n) => createImageBitmap(await (await fetch('img/' + n + '.webp')).blob(), { premultiplyAlpha: 'premultiply' });
async function start() {
  const raw = await (await fetch('img/poses.json')).json();
  pet = Pet(canvas, { info: petInfo(raw), load, face: FACE }); pet.suit = inClothes; pet.fits = fits; putOn(); Object.assign(window, { pet, petSay: say, petBusy: () => busy, petSave: save, petAudio: audio });
  const fit = () => { const d = Math.min(2, devicePixelRatio || 1); for (const c of [canvas, fx, sw]) { c.width = room.clientWidth * d; c.height = room.clientHeight * d; } SW.was = ''; stand(); }; new ResizeObserver(fit).observe(room); fit();
  cameBack(Date.now() - save.last); named(); tabs(); drawLights(); sliders(); drawLevel(); await dress().catch(() => {}); body = careBody(); await pet.pose(body); rest(); if (missed) pet.breathRate = 1.2; else keep();
  let last = performance.now(); const loop = (now) => { const dt = Math.min(.1, (now - last) / 1000); last = now; pet.render(dt, now / 1000); drawSwing(); fxStep(dt); const s = $('shadow').style, b = petBox(), w = b.s * .62; s.width = w + 'px'; s.height = w * .15 + 'px'; s.transform = `translate(${b.x - w * (.5 + FACE.light[place].dir[0] * .09)}px, ${pet.floor * room.clientHeight - w * .085}px) scale(${1 - pet.y * 1.6})`; s.opacity = spot || asleep ? 0 : 1 - pet.y * 2; requestAnimationFrame(loop); };
  requestAnimationFrame(loop); life(); setInterval(keep, 20000); setInterval(() => { if (need.clean > 92 && !asleep && !document.hidden) sparkle(3); }, 2600); addEventListener('pagehide', keep);
  coachHello().catch(() => {}); window.petKeep = keep; if (!save.name && !window.PET_TEST && !SITE) $('naming').showModal();
  for (const p of [...Object.keys(PLACES).filter(p => !away(p)).map(p => 'room_' + p), 'table', 'tub', 'tub_front', 'sponge', 'shower', 'brush', 'ball', 'bed', 'bed_up', ...Object.values(FACE.lights).flatMap(Object.values).flat().filter(n => typeof n === 'string')]) new Image().src = `img/${p}.webp`;
  for (const n of Object.keys(pet.info)) { await pet.need(n); for (const k of ['alt', 'shut', 'talk', 'sad']) if (pet.info[n][k]) await pet.need(pet.info[n][k]); }   // the rest loads quietly
}
start().catch(e => { bubble.textContent = FACE.name + ' could not load: ' + e.message; bubble.classList.add('on'); });
}
