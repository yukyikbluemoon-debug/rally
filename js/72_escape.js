'use strict';
// ==== 72_escape.js ====
// ---------- disaster escape: the volcano goes up, and the lava comes after you ----------
const ESC_LV = [ // v: the lava's speed at the start and what it gains by the end; n: how thick the trouble falls
  { id: 'easy', en: 'Easy', th: 'ง่าย', v: 130, up: 26, n: 0.75 },
  { id: 'mid', en: 'Normal', th: 'กลาง', v: 150, up: 30, n: 1 },
  { id: 'hard', en: 'Hard', th: 'โหด', v: 170, up: 36, n: 1.35 },
];
const ESC_CARS = ['kestrel', 'hopper', 'viper', 'atlas', 'bushman', 'sabre'];
{ // the road: always heading away from the volcano, so it never crosses itself. Bends, then a leap, then bends
  let s = 90721; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, out = ['v420', 's420']; let h = 0;
  const bend = () => { const dir = h > 35 ? -1 : h < -35 ? 1 : rnd() < 0.5 ? -1 : 1, room = 72 - dir * h, deg = Math.round(Math.min(room, 22 + rnd() * 46)), r = Math.round(120 + rnd() * 170); h += dir * deg; out.push((dir < 0 ? 'l' : 'r') + deg + ',' + r, 's' + Math.round(60 + rnd() * 110)); };
  const leap = (n) => out.push('s150', 'j', 'k' + n, 's330');
  const SEC = [0, 11, 0, 13, 14, 0, 16, 0, 17, 0, 18, 0, 20];
  SEC.forEach((gap, i) => { const n = 4 + (rnd() * 3 | 0); for (let k = 0; k < n; k++) bend(); if (i === 4) out.push('s190', 'g', 's240'); if (gap) leap(gap); });
  out.push('s260', 'j', 'k23', 's300');
  const is = COUNTRIES.find(c => c.id === 'is'), T = is.theme;
  const theme = Object.assign({}, T, { lava: true, lanes: 4, ground: [0x2a2524, 0x342d2b, 0x3e3532, 0x4a3f3a], ground2: [0x1e1b1c, 0x282324, 0x332c2b, 0x3e3533], floor: [0x2e2624, 0x382e2b, 0x443733, 0x50413b],
    tuftC: [0x6a4a3a, 0x241c1a], tuft: 'sand', water: [0xc83206, 0xff6a10, 0xffa228], shore: [0x2a1512, 0x5a1c0c], lake: 0.6, lakeScale: 420,
    road: { dirt: { c: [0x4a3c36, 0x574640, 0x64514a, 0x725d54] }, gravel: { c: [0x4a3c36, 0x574640, 0x64514a, 0x725d54] } }, cliff: [0x1a1213, 0x2a1d1c, 0x3a2826, 0x4c3631],
    forest: { thr: 0.5, dens: 0.42, m: [['barebirch0', 4], ['barebirch1', 4], ['boulder1', 2], ['boulder2', 2]] }, open: { dens: 0.1, m: [['boulder0', 3], ['boulder1', 3], ['boulder2', 2], ['barebirch0', 2]] }, side: { dens: 0.24, m: [['boulder0', 4], ['boulder1', 1]] },
    herdEvery: 1e9, campEvery: 1e9 });
  const country = Object.assign({}, is, { id: 'is', name: 'Volcano', rally: 'Escape', surf: 'tarmac', width: 100, theme });
  STAGE_BY_ID.esc1 = { id: 'esc1', name: 'Eruption', tod: 'volcano', weather: 'clear', blurb: 'The mountain is awake. Drive.', country, ci: COUNTRIES.indexOf(is), si: 0, no: 90, escape: true, script: out.join(' ') };
}
const Escape = (() => {
  const L = (en, th) => (Save.d.set.lang || 'th') === 'th' ? th : en, M = 7.5; // units to a metre on the dials
  const KEY = 'dustline-escape'; let rec = {}; try { rec = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* starts empty */ }
  let S = null, lvl = 1, carI = 0; const A = { rec, get S() { return S; }, get lvl() { return lvl; }, set lvl(v) { lvl = v; }, get car() { return ESC_CARS[carI]; }, turn(d) { carI = (carI + d + ESC_CARS.length) % ESC_CARS.length; } };
  const rnd = (a, b) => a + Math.random() * (b - a), living = () => [G.run].concat(G.rivals).filter(r => r.state === 'run' || r.state === 'count');
  const at = (tr, i, d) => { const k = clamp(Math.round(i), 0, tr.n - 1), a = tr.a[k]; return [tr.x[k] - Math.sin(a) * d, tr.y[k] + Math.cos(a) * d, a]; };
  A.begin = (level) => { // everything that will go wrong, laid out along the road before the start
    const W = G.W, tr = W.track, Lv = ESC_LV[level]; tr.svc = null; W.svcPaint = null;
    S = G.esc = { Lv, lava: tr.startI - 95, gaps: [], ev: [], bombs: [], rocks: [], out: 0, n: 0, gap: 999, t: 0, over: 0, msgT: 0, bombT: 5, quake: 0, burst: [], near: 0, near1: 0, intro: 1 };
    for (const m of tr.marks) if (m.t === 'gap') S.gaps.push({ i0: m.i + 1, i1: m.i + 1 + m.n });
    S.end = S.gaps[S.gaps.length - 1].i0; const clear = (i, r) => S.gaps.every(g => i < g.i0 - r || i > g.i1 + r * 0.7) && tr.marks.every(m => m.t !== 'gorge' || Math.abs(m.i - i) > 55);
    const kinds = ['pool', 'wreck', 'tree', 'can', 'boulder', 'wreck', 'pool', 'boulder', 'tree', 'wreck', 'can']; let q = Math.random() * 11 | 0, side = Math.random() < 0.5 ? -1 : 1;
    for (let i = tr.startI + 190; i < S.end - 90;) {
      const p = (i - tr.startI) / (S.end - tr.startI), k = kinds[q++ % 11];
      if (clear(i, 62)) { side = Math.random() < 0.7 ? -side : side; const w = tr.w[i | 0];
        if (k === 'pool') S.ev.push({ k, i, n: rnd(18, 34), side, in: rnd(-3, 5), s: Math.random() * 9 });
        else if (k === 'tree') S.ev.push({ k, i, side, fall: 0, len: w * 1.12 + 26, on: 0 });
        else if (k === 'boulder') S.ev.push({ k, i, side, d: side * 130, on: 0, v: rnd(52, 74) * -side, r: rnd(8, 11) });
        else if (k === 'wreck') { const ln = [-1.5, -0.5, 0.5, 1.5], a = Math.random() * 4 | 0, two = Math.random() < 0.3 + p * 0.5; for (const x of two ? [a, (a + 1 + (Math.random() * 2 | 0)) % 4] : [a]) S.ev.push({ k, i: i + rnd(-3, 3), d: ln[x] * w / 2, rot: rnd(-1.4, 1.4), m: getModel('parked' + (Math.random() * 5 | 0)) }); }
        if (k === 'can' || Math.random() < 0.22) S.ev.push({ k: 'can', i: i + (k === 'can' ? 0 : 7), d: k === 'can' ? rnd(-0.6, 0.6) * w : side * w * 0.72 });
      }
      i += rnd(62, 98) / Lv.n * (1.15 - p * 0.35);
    }
    // seven others run for it too, four abreast
    const sk = Array.from({ length: 7 }, (_, i) => 1.02 - i * 0.027).sort(() => Math.random() - 0.5), NM = GP_NAMES, LN = [-37.5, -12.5, 12.5, 37.5], ids = CARS.filter(c => c.id !== G.run.car.spec.id && !isCustom(c.id) && c.id !== 'formula' && c.id !== 'tuk'); const f = Math.random() * ids.length | 0;
    G.rivals = sk.map((skill, i) => { const r = makeRun(W, 'kestrel', 0, undefined, {}); r.body = ids[(f + i) % ids.length].id; r.car.model = carModel(r.body, i % 4); r.look = rivalLook(i); r.skill = skill; r.sk0 = skill; const slot = i < 5 ? i : i + 1, row = slot >> 2, col = slot & 3; r.name = NM[i]; r.home = r._ln = r.lane = LN[col]; r.inp = { steer: 0, thr: 0, brk: 0, hb: false }; r.nosCap = r.nos = 2.5; r.tyre = G.run.tyre; r.easy = true;
      const put = (c, row, d) => { placeCar(W, c, tr.startI + 6 - row * 10); c.x -= Math.sin(c.a) * d; c.y += Math.cos(c.a) * d; }; put(r.car, row, LN[col]); if (i === 0) { put(G.run.car, 1, LN[1]); G.run._ln = LN[1]; } return r; });
    S.fires = []; { const nm = []; for (const k in W.modelIdx) nm[W.modelIdx[k]] = k; for (let i = 0; i < W.ox.length && S.fires.length < 9; i++) if (/^(cottage|cabin|chapel)/.test(nm[W.om[i]] || '') && i % 2) S.fires.push([W.ox[i], W.oy[i], i]); } G.run.easy = true; S.alive = G.rivals.length + 1; G.run.nosCap = Math.max(G.run.nosCap, 4); G.run.nos = G.run.nosCap; hud(true);
  };
  // where a robot should be on the road to miss what is coming
  A.lane = (r) => {
    const tr = r.W.track, c = r.car, w = tr.w[clamp(c.fi | 0, 0, tr.n - 1)]; const own = r === G.run ? -12.5 : r.home; let want = own, best = 1e9; const free = (s) => own * s > 0 ? own : -own; /* which half is open: keep your lane if it is on that side */
    for (const o of [G.run].concat(G.rivals)) { if (o === r || o.state !== 'run') continue; const d = (o.car.fi - c.fi) * STEP; if (d > 8 && d < 85 && Math.abs(o.car.d - c.d) < 17 && o.car.speed < c.speed + 4) { want = c.d + (o.car.d > c.d ? -25 : 25); if (Math.abs(want) > w - 12) want = c.d - Math.sign(c.d) * 25; break; } }
    for (const e of S.ev) { const d = e.i - c.fi; if (d < -((e.n || 0) + 2) || d > 75 || d > best || e.gone) continue;
      if (e.k === 'pool') { best = d; want = free(-e.side); } else if (e.k === 'tree') { best = d; want = free(-e.side); }
      else if (e.k === 'wreck') { if (Math.abs(e.d - want) < 21) { best = d; want = Math.abs(e.d) > w * 0.6 ? e.d - Math.sign(e.d) * 25 : e.d + (c.d > e.d ? 25 : -25); } }
      else if (e.k === 'boulder' && e.on) { best = d; const tt = d * STEP / Math.max(c.speed, 60), x = e.d + e.v * tt; want = x > 0 ? x - 34 : x + 34; } }
    for (const b of S.bombs.concat(S.rocks)) { const d = b.i - c.fi; if (d < -2 || d > 55 || d > best) continue; if (Math.abs(b.d - want) < 28) { best = d; want = b.d > 0 ? b.d - 32 : b.d + 32; } }
    for (const g of S.gaps) if (g.i0 - c.fi > -4 && g.i0 - c.fi < 34) want = clamp(c.d, -38, 38);
    r._ln = (r._ln || 0) + clamp(clamp(want, -w + 13, w - 13) - (r._ln || 0), -0.75, 0.75); return r._ln;
  };
  const say = (t, big) => { S.msg = t; S.msgT = big || 1.6; }, me = (r) => r === G.run;
  function hurt(r, keep, spin, k) { // a knock costs speed, never the whole run
    if (r.hc > S.t) return false; r.hc = S.t + 0.9; const c = r.car; c.vx *= keep; c.vy *= keep; if (spin) { c.w = (Math.random() < 0.5 ? -1 : 1) * spin; c.spin = 0.45; } r.hits++;
    if (me(r)) { cam.shake = 1; Audio2.crash(0.9); UI.haptic(60); S.hits = (S.hits || 0) + 1; if (k) say(k); } return true; }
  const sparks = (x, y, n, sp, z, big) => { for (let k = 0; k < n; k++) { const a = Math.random() * TAU, s = Math.random() * sp; spawnP(1, x, y, z || 3, Math.cos(a) * s, Math.sin(a) * s, 60 + Math.random() * 140, 0.5 + Math.random() * 0.7, big || 2, 0, ['#ff5a14', '#ff9a28', '#ffd060', '#fff0b0'][Math.random() * 4 | 0]); } };
  const smoke = (x, y, n, col) => { for (let k = 0; k < n; k++) { const a = Math.random() * TAU; spawnP(0, x, y, 4, Math.cos(a) * 34, Math.sin(a) * 34, 40, 0.9, 5, 12, col || '#3a3034'); } };
  A.step = (dt) => {
    const run = G.run, W = G.W, tr = W.track, me0 = run.car; if (!S) return; S.quake = Math.max(0, S.quake - dt); S.msgT -= dt;
    if (run.state === 'count') { S.intro = run.count > 1.1 ? 1 : 0; S.lava = Math.min(S.lava + dt * 3, tr.startI - 80); S.alive = G.rivals.length + 1; return; }
    S.intro = 0; S.t += dt; const p = clamp((S.lava - tr.startI) / (S.end - tr.startI), 0, 1), all = living();
    // the lava: hurries when it is left far behind, holds back a touch when it is at the bumper
    const lead = run.state === 'run' ? me0.fi : S.lava + 60, g = (lead - S.lava) * STEP; let v = S.Lv.v + S.Lv.up * p; if (S.t < 3) v *= 0.55 + S.t * 0.15; v *= g > 620 ? 1.6 : g > 330 ? 1 + (g - 330) / 290 * 0.6 : g < 110 ? 0.86 + g / 110 * 0.14 : 1; if (S.over) v = Math.min(v, 120);
    S.lava = Math.min(S.lava + v * dt / STEP, S.end + 3); S.gap = g;
    if (run.state === 'run') { S.near = g < 150 ? S.near + dt : 0; if (g < 90 && S.t > (S.warn || 0)) { S.warn = S.t + 5; say(L('It is right behind you!', 'ลาวาจี้ท้ายแล้ว!')); UI.haptic(30); } }
    for (const r of all) { const c = r.car; r.cond = { heat: 0.3, tyre: 1, susp: 1, fuel: 1, hot: false, pull: 1 };
      if (r !== run) { const d = (c.fi - me0.fi) * STEP; const lg = (c.fi - S.lava) * STEP; r.skill = r.sk0 * (d > 420 ? 0.8 : d > 200 ? 0.93 : 1); if (G.rivals.length > 7 - 5 * p && lg < 330 && !(r.fallT > 0)) { r.skill = r.sk0 * 1.12; const k = 1 + (lg < 130 ? 0.55 : 0.2) * dt; if (c.speed > 30 && c.speed < 285) { c.vx *= k; c.vy *= k; } r.nos = Math.max(r.nos, 0.4); } /* the pack thins out bit by bit, all the way to the end */
        if (S.t < 6 || Math.abs(d) > 60) c.cool = Math.max(c.cool, 0.2); /* they don't knock each other out */ }
      if (r.fallT > 0) { r.fallT -= dt; c.sink = Math.min(0.5, c.sink + dt * 0.9); c.vx = c.vy = 0; if (r.fallT <= 0) { placeCar(W, c, r.fallTo); r._ln = 0; c.vx = Math.cos(c.a) * 120; c.vy = Math.sin(c.a) * 120; r.hc = S.t + 1; } }
      else if (!c.air) for (const q of S.gaps) if (c.fi > q.i0 + 1 && c.fi < q.i1 - 0.6 && Math.abs(c.d) < 210) { r.fallT = 0.75; r.fallTo = q.i1 + 5; c.sink = 0.01; sparks(c.x, c.y, 26, 90); if (me(r)) { say(L('Too slow for the jump!', 'ช้าไป ตกเหว!')); Audio2.splash(); cam.shake = 1; UI.haptic(80); } break; }
      if (c.fi < S.lava - 1 && !(r === run && S.over)) { sparks(c.x, c.y, 40, 120, 4, 3); smoke(c.x, c.y, 8); r.state = 'caught'; r.caughtT = S.t;
        if (me(r)) { S.over = 1; S.overT = 0; c.vx *= 0.3; c.vy *= 0.3; cam.shake = 1; Audio2.crash(1); Audio2.splash(); UI.haptic(200); say(L('Swallowed!', 'โดนลาวากลืน!'), 3); } else { G.rivals = G.rivals.filter(o => o !== r); if (S.msgT <= 0) say(r.name + L(' is gone', ' โดนลาวากลืน!')); if (S.gap < 700) Audio2.boom(0.4); } }
    }
    S.alive = G.rivals.length + (run.state === 'caught' ? 0 : 1);
    if (run.state === 'caught') { const c = me0; c.sink = Math.min(0.55, (c.sink || 0) + dt * 0.5); c.vx *= 1 - 3 * dt; c.vy *= 1 - 3 * dt; if (Math.random() < 0.3) sparks(c.x, c.y, 2, 50, 4, 3); if ((S.overT += dt) > 2.4 && !S.done) finish(false); }
    if (run.state === 'done' && !S.done && run.doneT > 2) finish(true);
    // the things on the road
    for (const e of S.ev) { if (e.gone) continue; const ahead = e.i - me0.fi;
      if (e.i < S.lava - 4) { e.gone = 1; continue; } let first = e.i - Math.max(...all.map(r => r.car.fi < e.i ? r.car.fi : -1e9));
      if (e.k === 'boulder') { if (!e.on && Math.min(ahead < 0 ? 1e9 : ahead, first) * STEP < 330) { e.on = 1; if (ahead > 0 && ahead < 120) Audio2.boom(0.35); } if (e.on) { e.d += e.v * dt; e.roll = (e.roll || 0) + dt * 6; if (Math.abs(e.d) > 170) { e.gone = 1; continue; } if (Math.random() < 0.25) { const q = at(tr, e.i, e.d); spawnP(0, q[0], q[1], 2, 0, 0, 12, 0.7, 3, 9, '#5a4a44'); } } }
      if (e.k === 'tree' && !e.on && Math.min(ahead < 0 ? 1e9 : ahead, first) * STEP < 360) { e.on = 1; if (ahead > 0 && ahead < 120) Audio2.knock(); }
      if (e.k === 'tree' && e.on && e.fall < 1) { e.fall = Math.min(1, e.fall + dt * 0.95 * (0.35 + e.fall * 1.6)); if (e.fall === 1) { const q = at(tr, e.i, e.side * 10); smoke(q[0], q[1], 7, '#5a4a44'); if (ahead > -10 && ahead < 100) { cam.shake = Math.min(1, cam.shake + 0.25); Audio2.thud(0.6); } } }
      for (const r of all) { const c = r.car, df = c.fi - e.i; if (r.state !== 'run' || r.fallT > 0) continue;
        if (e.k === 'pool') { if (df > 0 && df < e.n && !(c.z > 3) && poolIn(e, df, c.d, tr.w[e.i | 0])) { const k = 1 - 1.5 * dt; c.vx *= k; c.vy *= k; c.bump = 1; if (Math.random() < 0.6) sparks(c.x, c.y, 2, 60); if (me(r) && !(r.pc > S.t)) { say(L('Lava pool! Tyres burning', 'เหยียบลาวา ยางไหม้!')); Audio2.splash(); UI.haptic(50); cam.shake = Math.min(1, cam.shake + 0.5); S.hits = (S.hits || 0) + 1; } r.pc = S.t + 0.8; } }
        else if (e.k === 'can') { if (Math.abs(df) < 3 && Math.abs(c.d - e.d) < 15 && c.z < 14) { e.gone = 1; r.nos = Math.min(r.nosCap + 2, r.nos + 1.6); if (me(r)) { say(L('+ Nitro', '+ ไนโตร')); Audio2.chime(); } break; } }
        else if (e.k === 'wreck') { const dx = Math.abs(df * STEP), dy = Math.abs(c.d - e.d); if (dx < 17 && dy < 13 && c.z < 9 && hurt(r, 0.45, 1.8, L('Hit a wreck!', 'ชนรถที่จอดทิ้ง!'))) { e.gone = 1; const q = at(tr, e.i, e.d); smoke(q[0], q[1], 8, '#3a3236'); sparks(q[0], q[1], 18, 110); debris.push({ m: e.m, x: q[0], y: q[1], z: 4, vx: c.vx * 1.5, vy: c.vy * 1.5, vz: 150, rot: q[2] + e.rot, w: rnd(-7, 7), life: 2.4 }); break; } }
        else if (e.k === 'tree') { if (e.fall > 0.9 && Math.abs(df) < 2.6 && c.z < 7 && c.d * e.side > e.side * treeTip(e, tr) * 1 - 5) { if (hurt(r, 0.42, 0, L('Hit the tree!', 'ชนต้นไม้!'))) { e.gone = 1; const q = at(tr, e.i, c.d); smoke(q[0], q[1], 6, '#5a4a44'); sparks(q[0], q[1], 10, 80); break; } } }
        else if (e.k === 'boulder' && e.on && Math.abs(df * STEP) < e.r + 10 && Math.abs(c.d - e.d) < e.r + 6 && c.z < e.r) { if (hurt(r, 0.4, 2.6, L('Boulder!', 'โดนหินกลิ้งชน!'))) { e.gone = 1; const q = at(tr, e.i, e.d); smoke(q[0], q[1], 8, '#4a3c38'); for (let k = 0; k < 14; k++) spawnP(1, q[0], q[1], 6, rnd(-90, 90), rnd(-90, 90), rnd(50, 150), 0.9, 4, 0, k & 1 ? '#5a4a46' : '#3a302e'); break; } } }
    }
    // fire from the sky
    if (run.state === 'run' && (S.bombT -= dt) <= 0) { const one = (dx) => { const i = me0.fi + (me0.speed * (1.55 + dx) + 60) / STEP; if (i > S.end - 30 || !S.gaps.every(q => i < q.i0 - 16 || i > q.i1 + 22)) return; const w = tr.w[i | 0], d = Math.random() < 0.45 ? clamp(me0.d + rnd(-12, 12), -w + 8, w - 8) : rnd(-1.5, 1.5) * w, q = at(tr, i, d); S.bombs.push({ i, d, x: q[0], y: q[1], t: 1.55 + dx, T: 1.55 + dx, s: Math.random() * 6 }); };
      one(0); if (p > 0.3 && Math.random() < 0.5) one(0.28); if (p > 0.6 && Math.random() < 0.6) one(0.5); S.bombT = rnd(2.2, 4.6) / S.Lv.n * (1.25 - 0.55 * p); }
    for (let j = S.bombs.length - 1; j >= 0; j--) { const b = S.bombs[j]; b.t -= dt; if (b.t > 0) continue; S.bombs.splice(j, 1); const dm = Math.hypot(b.x - me0.x, b.y - me0.y); sparks(b.x, b.y, 30, 150, 3, 3); smoke(b.x, b.y, 9); S.burst.push({ x: b.x, y: b.y, t: 0 });
      if (dm < 700) { Audio2.boom(clamp(1.1 - dm / 700, 0.15, 1)); cam.shake = Math.min(1, cam.shake + clamp(0.9 - dm / 320, 0, 0.8)); }
      for (const r of all) { const c = r.car, d = Math.hypot(b.x - c.x, b.y - c.y); if (d < 27 && c.z < 20 && hurt(r, 0.55, 2.2, L('Direct hit!', 'โดนลูกไฟเต็มๆ!'))) { c.air = true; c.vz = 105; c.z = Math.max(c.z, 1); } else if (me(r) && d < 62 && r.state === 'run') { say(L('Close one!', 'เฉียดไปนิดเดียว!')); S.dodge = (S.dodge || 0) + 1; } }
      if (Math.abs(b.d) < tr.w[b.i | 0]) S.rocks.push({ i: b.i, d: b.d, x: b.x, y: b.y, s: b.s, t0: S.t }); }
    for (let j = S.rocks.length - 1; j >= 0; j--) { const b = S.rocks[j]; if (b.i < S.lava) { S.rocks.splice(j, 1); continue; } if (S.t - b.t0 > 0.5) for (const r of all) { const c = r.car; if (r.state === 'run' && Math.hypot(b.x - c.x, b.y - c.y) < 14 && c.z < 6 && hurt(r, 0.6, 0, L('Hit a rock!', 'ชนก้อนหินไฟ!'))) { S.rocks.splice(j, 1); sparks(b.x, b.y, 14, 100); break; } } }
    for (let j = S.burst.length - 1; j >= 0; j--) if ((S.burst[j].t += dt) > 0.5) S.burst.splice(j, 1);
    for (const q of S.gaps) if (!q.said && q.i0 - me0.fi < me0.speed * 2.1 / STEP + 10 && me0.fi < q.i0 && run.state === 'run') { q.said = 1; say(q.i0 === S.end ? L('Last jump! Nitro!', 'กระโดดครั้งสุดท้าย! กดไนโตร!') : L('Road is gone: jump!', 'ถนนขาด! เร่งแล้วกระโดด!'), 2); Audio2.beep(1); }
  };
  const poolIn = (e, df, d, w) => { const t = df / e.n, x = e.in + Math.sin(e.s + df * 0.7) * 4, bulge = Math.sin(clamp(t, 0, 1) * Math.PI); return e.side * d > w - (w - x) * Math.pow(bulge, 0.45); };
  const treeTip = (e, tr) => { const w = tr.w[clamp(e.i | 0, 0, tr.n - 1)]; return e.side * (w + 26 - e.len); }; // how far across the road the trunk reaches
  A.rescue = (run) => { const c = run.car, tr = run.W.track; placeCar(run.W, c, clamp(c.fi + 2, 0, tr.n - 1)); c.vx = Math.cos(c.a) * 90; c.vy = Math.sin(c.a) * 90; run.resets++; run._ln = 0; if (me(run)) say(L('Back on the road', 'กลับขึ้นถนน')); };
  function finish(won) {
    S.done = 1; const run = G.run, tr = G.W.track, m = Math.round(clamp(run.car.fi - tr.startI, 0, tr.finishI - tr.startI) * STEP / M), id = S.Lv.id, old = rec[id] || { m: 0, t: 0, n: 0 }, best = won ? !old.n || S.t < old.t : !old.n && m > old.m;
    const o = { won, m, t: run.finishT || run.t, tot: Math.round((tr.finishI - tr.startI) * STEP / M), place: won ? (run.place || G.finished + 1) : S.alive + 1, alive: S.alive, best, hits: S.hits || 0, dodge: S.dodge || 0 };
    if (won) { old.n = (old.n || 0) + 1; if (!old.t || o.t < old.t) old.t = o.t; old.m = o.tot; } else if (m > old.m) old.m = m; rec[id] = old; try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) { /* not kept */ }
    if (won) Audio2.medal(3); Audio2.rumble(0); hud(false); UI.show('escover', o);
  }
  A.quit = () => { S = G.esc = null; Audio2.rumble(0); hud(false); };
  // ----- the dials -----
  const el = () => document.getElementById('h-esc'); function hud(on) { const e = el(); if (e) e.hidden = !on; document.getElementById('hud').classList.toggle('esc', !!on); }
  A.hud = () => { const e = el(); if (!e || !S || e.hidden) return; e.style.visibility = S.intro ? 'hidden' : ''; const run = G.run, g = Math.max(0, Math.round(S.gap / M)), t = L('Lava ', 'ลาวาห่าง ') + g + L(' m', ' ม.');
    if (e._t !== t) { e._t = t; e.children[0].textContent = t; e.children[1].firstElementChild.style.width = clamp(100 - S.gap / 6.2, 0, 100) + '%'; e.className = S.gap < 130 ? 'hot' : S.gap < 280 ? 'warm' : ''; }
    const left = Math.max(0, Math.round((G.W.track.finishI - run.car.fi) * STEP / M)), n = L('Safe zone in ', 'เหลืออีก ') + left.toLocaleString('en-GB') + L(' m', ' ม.'); if (e._n !== n) { e._n = n; e.children[2].textContent = n; } const c = S.alive + L(' cars left', ' คันยังรอด'); if (e._c !== c) { e._c = c; e.children[3].textContent = c; }
    for (const q of [1000, 500]) if (run.state === 'run' && left <= q && !(S.told || (S.told = {}))[q]) { S.told[q] = 1; if (left > q - 60) { say(L(q + ' m to safety!', 'อีก ' + q.toLocaleString('en-GB') + ' ม. ถึงเขตปลอดภัย!'), 2); Audio2.chime(); } }
    const m = document.getElementById('h-escmsg'), s = S.msgT > 0 ? S.msg : ''; if (m._s !== s) { m._s = s; m.textContent = s; m.hidden = !s; if (s) { m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); } }
    Audio2.rumble(G.state !== 'race' ? 0 : S.intro ? 0.8 : clamp(1.15 - S.gap / 520, 0.12, 1)); };
  // ----- the picture -----
  A.pull = () => !S || S.intro ? 0 : smooth(clamp(1.35 - S.gap / 260, 0, 1)); // the view draws back as the lava closes in, so you can see it
  A.shake = () => { if (G.state === 'race' && S) { const k = S.intro ? 0.22 : clamp(0.34 - S.gap / 900, 0, 0.3); if (cam.shake < k) cam.shake = k; } };
  const PK = [[Math.PI, 0.62, 0.36, 1], [0.95, 0.2, 0.1, 0.55], [-0.75, 0.26, 0.13, 0.6], [-1.7, 0.3, 0.16, 0.6], [2.1, 0.26, 0.12, 0.5]]; // heading, half width, height, how lively
  A.sky = (cx, X, H, foc, t, VW) => { for (const [a, w, h, k] of PK) { const x = X(a); if (x == null) continue; const W = w * foc, T = h * foc, top = H - T, cr = W * 0.13, pl = 0.8 + 0.2 * Math.sin(t * 3 + a);
      for (let i = 11; i >= 0; i--) { const f = (i / 12 + t * 0.03) % 1, r = foc * (0.03 + f * 0.13) * (0.5 + k * 0.7); cx.globalAlpha = 0.5 * (1 - f) * Math.min(1, f * 6); cx.fillStyle = f < 0.22 ? '#7a3020' : f < 0.5 ? '#3c2226' : '#261a22'; cx.beginPath(); cx.arc(x + Math.sin(i * 2.4 + t * 0.2) * r * 0.5 + f * foc * 0.1, top - f * foc * 0.34 * (0.5 + k * 0.6), r, 0, 7); cx.fill(); } cx.globalAlpha = 1;
      const g = cx.createRadialGradient(x, top, 0, x, top, foc * 0.24 * (0.5 + k * 0.6)); g.addColorStop(0, 'rgba(255,140,40,' + (0.75 * pl) + ')'); g.addColorStop(1, 'rgba(255,80,20,0)'); cx.globalCompositeOperation = 'lighter'; cx.fillStyle = g; const R = foc * 0.24 * (0.5 + k * 0.6); cx.fillRect(x - R, top - R, R * 2, R * 2); cx.globalCompositeOperation = 'source-over';
      const n = 26 * k | 0; for (let i = 0; i < n; i++) { const f = (t * (0.5 + (i % 5) * 0.07) + i * 0.618) % 1, vx = Math.sin(i * 7.3) * 0.11 * k, y = (0.34 * f - 0.36 * f * f) * k; cx.fillStyle = f < 0.4 ? '#ffe08a' : f < 0.7 ? '#ff9a30' : '#e04a14'; const q = Math.max(1.2, foc * 0.0045 * (1.3 - f)); cx.fillRect(x + vx * f * foc - q / 2, top - y * foc - q / 2, q, q); }
      const mg = cx.createLinearGradient(0, top, 0, H); mg.addColorStop(0, '#3a1a18'); mg.addColorStop(0.5, '#2a1618'); mg.addColorStop(1, '#3a1c1a'); cx.fillStyle = mg; cx.beginPath(); cx.moveTo(x - W, H + 2); cx.lineTo(x - W * 0.55, H - T * 0.34); cx.lineTo(x - W * 0.3, H - T * 0.66); cx.lineTo(x - cr, top); cx.lineTo(x - cr * 0.3, top + T * 0.05); cx.lineTo(x + cr * 0.4, top + T * 0.035); cx.lineTo(x + cr, top + T * 0.02); cx.lineTo(x + W * 0.28, H - T * 0.68); cx.lineTo(x + W * 0.52, H - T * 0.38); cx.lineTo(x + W, H + 2); cx.fill();
      cx.lineJoin = cx.lineCap = 'round'; for (const [lw, col] of [[0.016, 'rgba(255,70,10,.5)'], [0.008, '#ff7a1c'], [0.003, '#ffe28a']]) { cx.strokeStyle = col; cx.lineWidth = foc * lw * (0.4 + k * 0.7); for (const [s, e] of [[-0.5, 0.95], [0.25, 1], [0.8, 0.7]]) { cx.beginPath(); cx.moveTo(x + s * cr * 0.7, top + T * 0.04); for (let j = 1; j <= 5; j++) { const f = j / 5 * e; cx.lineTo(x + (s * cr * 0.7) + s * W * 0.62 * f + Math.sin(j * 2.3 + s * 5) * W * 0.035, top + T * (0.04 + 0.96 * f)); } cx.stroke(); } } } };
  A.road = (K) => { // holes torn in the road, and the pools on it
    if (!S) return; const { p3, fan, glowC, T, setZ, view, cx } = K, tr = G.W.track, t = K.t, Q = (i, d, h) => { const k = clamp(i, 0, tr.n - 1.01), a0 = k | 0, f = k - a0, a = tr.a[a0]; return p3(tr.x[a0] + (tr.x[a0 + 1] - tr.x[a0]) * f - Math.sin(a) * d, tr.y[a0] + (tr.y[a0 + 1] - tr.y[a0]) * f + Math.cos(a) * d, h || 0); };
    for (const g of S.gaps) { const z = view(tr.x[g.i0], tr.y[g.i0]); if (z < -140 || z > 1500) continue; setZ(Math.max(0, z)); const mid = (g.i0 + g.i1) / 2, hl = (g.i1 - g.i0) / 2, far = [], near = []; for (let u = -230; u <= 230; u += 23) { const e = Math.pow(Math.max(0, 1 - Math.abs(u) / 231), 0.4), j = Math.sin(u * 0.31) * 0.5 + Math.sin(u * 0.13 + 1) * 0.6; far.push([mid + (hl + j) * e, u]); near.push([mid - (hl - j * 0.7) * e, u]); }
      const fl = 0.85 + 0.15 * Math.sin(t * 2.3); fan(glowC(255 * fl, 92 * fl, 16), far.map(q => Q(q[0], q[1])).concat(near.slice().reverse().map(q => Q(q[0], q[1]))));
      for (let k = 0; k < far.length - 1; k++) { const a = far[k], b = far[k + 1], A2 = near[k], B2 = near[k + 1], d1 = Math.min(1.7, (a[0] - A2[0]) * 0.13), d2 = Math.min(1.7, (b[0] - B2[0]) * 0.13); K.poly(T(74, 50, 44, k & 1 ? 1 : 0.86), Q(a[0], a[1]), Q(b[0], b[1]), Q(b[0], b[1], -d2 * 0.55), Q(a[0], a[1], -d1 * 0.55)); K.poly(glowC(200, 60, 14), Q(a[0], a[1], -d1 * 0.55), Q(b[0], b[1], -d2 * 0.55), Q(b[0], b[1], -d2), Q(a[0], a[1], -d1)); K.poly(T(30, 22, 22), Q(A2[0] - 0.5, A2[1]), Q(B2[0] - 0.5, B2[1]), Q(B2[0], B2[1]), Q(A2[0], A2[1])); } }
    for (const e of S.ev) if (e.k === 'pool' && !e.gone) { const z = view(tr.x[e.i | 0], tr.y[e.i | 0]); if (z < -90 || z > 1100) continue; setZ(Math.max(0, z)); const w = tr.w[e.i | 0], edge = (grow) => { const o = []; for (let k = 0; k <= 12; k++) { const df = e.n * k / 12, x = e.in + Math.sin(e.s + df * 0.7) * 4, b = Math.pow(Math.sin(k / 12 * Math.PI), 0.45); o.push(Q(e.i + df + (k ? k === 12 ? grow * 0.2 : 0 : -grow * 0.2), e.side * (w + 6 - (w + 6 - x + grow) * b))); } return o; };
      const pu = 0.88 + 0.12 * Math.sin(t * 4 + e.s); fan(T(34, 20, 18), edge(4)); fan(glowC(214 * pu, 50, 10), edge(0)); fan(glowC(255, 122 * pu, 24), edge(-7)); fan(glowC(255, 196, 84), edge(-17)); }
    for (const b of S.bombs) { const z = view(b.x, b.y); if (z < -20 || z > 1300) continue; setZ(0); const f = b.t / b.T, ring = (r) => { const o = []; for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; o.push(p3(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, 0.03)); } return o; }; fan('rgba(255,40,20,' + (0.28 + 0.2 * Math.sin(t * 18)).toFixed(2) + ')', ring(27)); const R = ring(27 + f * 46); for (let k = 0; k < 18; k++) K.seg(R[k], R[(k + 1) % 18], 0.32, 'rgba(255,210,90,.9)'); fan('rgba(20,8,8,' + (0.75 * (1 - f)).toFixed(2) + ')', ring(6 + 12 * (1 - f))); }
  };
  A.items = (K, add) => {
    if (!S) return; const { p3, seg, ball, glow, proj, T, glowC, poly } = K, cx = K.cx, tr = G.W.track, t = K.t, J = [0, 0, 0], shine = (p, r, col, a) => { if (!proj(p, J)) return; cx.globalCompositeOperation = 'lighter'; glow(J[0], J[1], K.foc * r / J[2], col, a); cx.globalCompositeOperation = 'source-over'; };
    for (const e of S.ev) { if (e.gone || e.k === 'pool' || Math.abs(e.i - G.run.car.fi) > 320) continue; const q = at(tr, e.i, e.k === 'tree' ? e.side * 20 : e.d);
      if (e.k === 'wreck') add(q[0], q[1], () => { K.mesh(e.m, q[0], q[1], q[2] + e.rot); for (let k = 0; k < 4; k++) { const f = (t * 0.6 + k * 0.25) % 1; ball(p3(q[0] + Math.sin(k * 3 + t) * 4, q[1] + 4, 1.2 + f * 2.6), 0.3 + f * 0.6, 'rgba(40,32,34,' + (0.5 * (1 - f)).toFixed(2) + ')'); } if ((t * 2.4 + e.i | 0) & 1) for (const s of [-1, 1]) shine(p3(q[0] - Math.cos(q[2] + e.rot) * 12 - Math.sin(q[2] + e.rot) * 5 * s, q[1] - Math.sin(q[2] + e.rot) * 12 + Math.cos(q[2] + e.rot) * 5 * s, 0.75), 1.5, '255,150,20', 0.9); });
      else if (e.k === 'can') add(q[0], q[1], () => { const b = 0.75 + Math.sin(t * 4 + e.i) * 0.14, o = Math.cos(t * 3 + e.i); shine(p3(q[0], q[1], b), 2.1, '60,170,255', 0.55); seg(p3(q[0], q[1], b - 0.5), p3(q[0], q[1], b + 0.5), 0.62 * (0.75 + 0.25 * Math.abs(o)), '#1f86ff'); seg(p3(q[0], q[1], b - 0.12), p3(q[0], q[1], b + 0.16), 0.64 * (0.75 + 0.25 * Math.abs(o)), '#eaf6ff'); seg(p3(q[0], q[1], b + 0.5), p3(q[0], q[1], b + 0.68), 0.26, '#c8d2dc'); });
      else if (e.k === 'boulder') { if (e.on) add(q[0], q[1], () => { const r = e.r * 0.18 * 1.12, c = p3(q[0], q[1], r); shine(c, r * 2.4, '255,90,20', 0.4); ball(c, r, T(66, 50, 46)); ball([c[0], c[1] + r * 0.22, c[2]], r * 0.76, T(92, 72, 64)); for (let k = 0; k < 5; k++) { const a = k * 1.257 + e.roll, b = a + 0.7; seg([c[0] + Math.cos(a) * r * 0.75, c[1] + Math.sin(a) * r * 0.75, c[2]], [c[0] + Math.cos(b) * r * 0.25, c[1] + Math.sin(b) * r * 0.25, c[2]], 0.1, '#ff7a20'); } }); }
      else if (e.k === 'tree') { const w = tr.w[clamp(e.i | 0, 0, tr.n - 1)], b = at(tr, e.i, e.side * (w + 26)), th = (1 - e.fall) * 1.5708, len = e.len, tip = (f, h, off) => { const g = at(tr, e.i, e.side * (w + 26 - Math.cos(th) * len * f)); return p3(g[0] + (off || 0) * Math.cos(g[2]), g[1] + (off || 0) * Math.sin(g[2]), 0.4 + Math.sin(th) * len * f * 0.18 + (h || 0)); };
        add(b[0], b[1], () => { for (const [f0, f1, wd] of [[0, 0.4, 0.95], [0.4, 0.75, 0.72], [0.75, 1, 0.42]]) seg(tip(f0), tip(f1), wd, T(48, 34, 30)); for (const f of [0.45, 0.6, 0.72, 0.84, 0.93]) { const k = 1.15 - f; seg(tip(f), tip(f + 0.09, 1.5 * k, 16 * k), 0.24, T(40, 29, 26)); seg(tip(f), tip(f + 0.09, 0.9 * k, -16 * k), 0.24, T(40, 29, 26)); } for (let k = 0; k < 5; k++) { const p = tip(0.3 + k * 0.15, 0.25 + 0.2 * Math.sin(t * 9 + k)); ball(p, 0.3 + 0.07 * Math.sin(t * 13 + k * 2), k & 1 ? '#ff8a24' : '#ff5a14'); ball([p[0], p[1] - 0.1, p[2]], 0.16, '#ffe08a'); } shine(tip(0.6, 0.4), 3.2, '255,110,30', 0.4); }); }
    }
    for (const [x, y, i] of S.fires) { { const z = K.view(x, y); if (z > 900 || z < 95) continue; } add(x - Math.cos(tr.a[20]) * 6, y - Math.sin(tr.a[20]) * 6, () => { for (let k = 0; k < 13; k++) { const f = (t * (0.7 + k % 3 * 0.13) + k * 0.37 + i) % 1; ball(p3(x + Math.sin(k * 2.3 + i) * 13, y + Math.cos(k * 1.7) * 6, 2 + f * 3.6), 0.62 * (1 - f * 0.7), f < 0.3 ? '#ffe08a' : f < 0.6 ? '#ff9a2c' : f < 0.8 ? '#e8501a' : '#4a2a26'); } shine(p3(x, y, 3), 7, '255,120,30', 0.5); }); }
    const board = (i, txt, bg, ink) => { const c = at(tr, i, 0); if (K.view(c[0], c[1]) > 1300) return; add(c[0], c[1], () => { const w = tr.w[i | 0] + 9, q = (d, h) => { const g = at(tr, i, d); return p3(g[0], g[1], h); }; for (const s of [-1, 1]) seg(q(s * w, 0), q(s * w, 9.6), 0.5, T(92, 86, 88)); seg(q(-w, 9.4), q(w, 9.4), 0.4, T(110, 102, 104)); poly(bg, q(-w * 0.8, 6.2), q(w * 0.8, 6.2), q(w * 0.8, 9.2), q(-w * 0.8, 9.2)); K.label(txt, q(-w * 0.78, 9.1), q(w * 0.78, 9.1), q(-w * 0.78, 6.3), ink, 900, 170, '800 118px "Noto Sans Thai", Sarabun, Tahoma, Archivo, Arial, sans-serif'); }); };
    board(tr.startI + 120, (t * 1.6 | 0) & 1 ? L('EVACUATE NOW', 'อพยพด่วน') : L('VOLCANO ALERT', 'ภูเขาไฟระเบิด'), (t * 1.6 | 0) & 1 ? '#d8201a' : '#1a1416', (t * 1.6 | 0) & 1 ? '#ffffff' : '#ffb42e'); board(tr.finishI, L('SAFE ZONE', 'เขตปลอดภัย'), '#12834a', '#ffffff');
    for (const b of S.rocks) add(b.x, b.y, () => { shine(p3(b.x, b.y, 0.7), 2.4, '255,100,20', 0.5); ball(p3(b.x, b.y, 0.6), 1.05, T(56, 40, 38)); ball(p3(b.x - 1, b.y, 0.85), 0.68, T(84, 60, 52)); for (let k = 0; k < 4; k++) ball(p3(b.x + Math.sin(k * 2 + b.s) * 4, b.y, 1 + 0.3 * Math.sin(t * 8 + k)), 0.3, k & 1 ? '#ffb040' : '#ff6a18'); });
    for (const b of S.bombs) add(b.x, b.y, () => { const f = b.t / b.T, h = f * 62 + 0.6, P = (o) => { const g = clamp(f + o, 0, 2); return p3(b.x - 40 * g, b.y + 230 * g, g * 62 + 0.6); }, c = P(0); for (let k = 7; k >= 1; k--) { const q = P(k * 0.028); ball(q, 1.25 * (1 - k * 0.1), k > 4 ? 'rgba(90,50,44,.55)' : k > 2 ? 'rgba(255,90,20,.7)' : 'rgba(255,170,50,.85)'); } shine(c, 6, '255,120,30', 0.75); ball(c, 1.3, '#4a2018'); ball(c, 0.95, '#ff9a30'); ball(c, 0.5, '#fff0b8'); });
    for (const b of S.burst) add(b.x, b.y, () => { const k = b.t / 0.5; shine(p3(b.x, b.y, 1.5), 5 + 9 * k, '255,150,50', 0.95 * (1 - k)); });
    { // the lava itself, a wall of it as wide as the land
      if (S.gap > 900) return; const i0 = clamp(S.lava, 12, tr.n - 14), fr = i0 - (i0 | 0), a0 = i0 | 0; let sx = 0, sy = 0; for (let j = -10; j <= 10; j += 2) { sx += Math.cos(tr.a[a0 + j]); sy += Math.sin(tr.a[a0 + j]); } const a = Math.atan2(sy, sx), fx = Math.cos(a), fy = Math.sin(a), ox = tr.x[a0] + fx * fr * STEP, oy = tr.y[a0] + fy * fr * STEP;
      add(ox - fx * 4, oy - fy * 4, () => { K.setZ(0); const U0 = [-900, -520, -330, -220, -160, -120, -92, -70, -52, -38, -26, -13, 0, 13, 26, 38, 52, 70, 92, 120, 160, 220, 330, 520, 900], D = [0, 5, 12, 22, 36, 56, 84, 130, 240, 700], N = U0.length, tm = S.t * 1.4, P = [];
        for (let r = 0; r < D.length; r++) { const row = []; for (let c = 0; c < N; c++) { const u = U0[c], w = Math.sin(u * 0.045 + tm * 1.3) * 9 + Math.sin(u * 0.13 - tm * 2) * 4 + 9 * Math.exp(-u * u / 2600), f = r ? -D[r] + w * Math.max(0, 1 - r * 0.2) : w, h = r === 0 ? 0 : (r === 1 ? 1.15 : 1.5) + Math.sin(u * 0.07 + r * 1.4 + tm * 2.2) * 0.32; row.push(p3(ox + fx * f - fy * u, oy + fy * f + fx * u, h)); } P.push(row); }
        for (let r = D.length - 2; r >= 0; r--) for (let c = 0; c < N - 1; c++) { const n = Math.sin(U0[c] * 0.06 + r * 2.1 + tm * 0.8) + Math.sin(U0[c] * 0.021 - r * 1.3 + tm * 0.5), hot = r === 0 ? 1.2 : r === 1 ? 0.95 : clamp(0.42 + n * 0.36, 0, 1), col = hot > 1 ? glowC(255, 214, 104) : glowC(96 + 159 * hot, 18 + 128 * hot * hot, 8 + 30 * hot * hot * hot); K.seam(true); poly(col, P[r][c], P[r][c + 1], P[r + 1][c + 1], P[r + 1][c]); K.seam(false); }
        for (let k = 0; k < 9; k++) { const u = Math.sin(k * 5.1 + (tm * 0.7 + k | 0)) * 120, f = (tm * 0.7 + k * 0.37) % 1; ball(p3(ox - fy * u - fx * 14, oy + fx * u - fy * 14, 1.4 + Math.sin(f * 3.14) * 2.2), 0.35 * (1 - f * 0.5), f < 0.5 ? '#ffd870' : '#ff8a28'); } }); }
  };
  A.over = (K) => { // heat from behind, ash and embers in the air
    if (!S) return; const cx = K.cx, w = K.w, h = K.h, t = K.t, k = S.intro ? 0.3 : clamp(1.1 - S.gap / 330, 0, 1) * (0.85 + 0.15 * Math.sin(t * 9)); cx.globalAlpha = 1;
    if (k > 0.02) { const g = cx.createLinearGradient(0, h, 0, h * 0.42); g.addColorStop(0, 'rgba(255,96,16,' + (0.55 * k).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,60,10,0)'); cx.globalCompositeOperation = 'lighter'; cx.fillStyle = g; cx.fillRect(0, h * 0.42, w, h * 0.58); cx.globalCompositeOperation = 'source-over'; }
    const sp = G.run.car.speed / 250, n = K.few ? 34 : 70; for (let i = 0; i < n; i++) { const a = (i * 0.61803) % 1, b = (i * 0.7548) % 1, z = 1 - ((t * (0.12 + sp * 0.5) + a) % 1), e = i % 3 === 0, x = w / 2 + (b - 0.5) * w * 1.1 / (0.25 + z * 1.4) + Math.sin(t + i) * 8, y = h * 0.3 + (((i * 0.4142) % 1) - 0.45) * h * 0.9 / (0.25 + z * 1.4), r = Math.max(1, h * 0.0035 / (0.25 + z)); cx.fillStyle = e ? '#ff9a3a' : 'rgba(120,108,108,.55)'; cx.fillRect(x, y, r * (e ? 1.2 : 1.6), r); }
  };
  return A;
})();
