'use strict';
// ==== 80_rivals.js ====
// ---------- circuit rivals ----------
const DIFF = [[0.62, 0.7, 0.78], [0.76, 0.85, 0.93], [0.9, 0.97, 1.05]];
const RIVAL_NAMES = ['Virtanen', 'Moretti', 'Sato'];
const RIVAL_PRIZE = [2500, 1500, 900, 400], GP_PRIZE = [2500, 1900, 1500, 1100, 800, 550, 350, 200];
// ---------- grand prix rules: everyone in Formula cars, eight on the grid, three dry compounds, DRS and a virtual safety car ----------
const CMP = { S: { grip: 1.035, wear: 1.8 }, M: { grip: 1, wear: 1 }, H: { grip: 0.97, wear: 0.6 } };
const GP_NAMES = ['Virtanen', 'Moretti', 'Odhiambo', 'Lindqvist', 'Pryce', 'Benali', 'Sato'];
function rivalSet(stage) { const d = DIFF[Save.d.set.diff == null ? 1 : Save.d.set.diff]; if (!stage.gp) return { skills: d, names: RIVAL_NAMES }; const lo = d[0] * 0.97, hi = d[2] * 1.01; return { skills: GP_NAMES.map((n, i) => lo + (hi - lo) * i / 6), names: GP_NAMES }; }
const gpRule = (W) => !!W.stage.gp && LAPS >= 5; /* in the longer races two different dry compounds must be used */
function gpPlan(laps) { /* a one-stop strategy: start compound, the one to switch to, and the lap to stop on */
  const o = laps >= 7 ? [['S', 'H', 3], ['M', 'H', 4], ['H', 'M', 5], ['S', 'M', 3], ['M', 'S', 5]] : laps >= 5 ? [['S', 'M', 2], ['M', 'S', 3], ['M', 'H', 3], ['S', 'H', 2], ['H', 'S', 4]] : [['S', 'S', 99], ['M', 'M', 99], ['S', 'S', 99]];
  const p = o[(Math.random() * o.length) | 0]; return { start: p[0], next: p[1], lap: p[2] };
}
function gpDrs(tr) { /* DRS zones: the long straights of a lap */
  if (tr.drs) return tr.drs; const z = []; let r0 = -1;
  for (let i = tr.startI; i < tr.startI + tr.lap; i++) { const st = Math.abs(tr.k[i]) < 1 / 380; if (st && r0 < 0) r0 = i; if ((!st || i === tr.startI + tr.lap - 1) && r0 >= 0) { if (i - r0 > 150) z.push([r0 + 18 - tr.startI, i - 12 - tr.startI]); r0 = -1; } }
  return (tr.drs = z.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0])).slice(0, 3));
}
function gpFit(r) { /* what goes on at a stop in a dry grand prix */
  if (r.tyre !== 'dry' || !r.W.stage.gp) { r.cmp = null; if (r.tyre !== 'dry') r.wetUsed = 1; return; } /* a wet race: the compound rule no longer applies */
  const tr = r.W.track, lap = Math.floor((r.car.fi - tr.startI) / tr.lap), left = LAPS - lap - 1, used = Object.keys(r.used || {});
  let c = r.plan && r.plan.next ? r.plan.next : left <= 2 ? 'S' : left <= 4 ? 'M' : 'H';
  if (gpRule(r.W) && used.length === 1 && used[0] === c) c = c === 'S' ? 'M' : 'S';
  r.cmp = c; (r.used || (r.used = {}))[c] = 1; if (r.plan) r.plan.next = null;
}
function gpStep(r, inp, all) { /* each step of a grand prix car: DRS, the pit limiter, the tyre rule and the virtual safety car */
  const tr = r.W.track, car = r.car, lap = Math.floor((car.fi - tr.startI) / tr.lap), rel = (car.fi - tr.startI) - lap * tr.lap, me = r === G.run;
  if (me && G.vsc > 0 && (G.vsc -= DT) <= 0) { G.vsc = 0; if (hasUI) UI.toast('Green flag: racing again'); }
  if ((r.resets || 0) !== (r._rv || 0)) { r._rv = r.resets || 0; if (!G.vsc && (G.vscN || 0) < 2 && lap < LAPS - 1 && Math.random() < 0.5) { G.vsc = 24; G.vscN = (G.vscN || 0) + 1; if (hasUI) UI.toast('Virtual Safety Car'); } } /* a car off and recovered */
  if (r.hits !== (r._hv || 0)) { if ((r._sp || 0) > 150 && car.speed < 70 && !G.vsc && (G.vscN || 0) < 2 && lap < LAPS - 1 && Math.random() < 0.45) { G.vsc = 24; G.vscN = (G.vscN || 0) + 1; if (hasUI) UI.toast('Virtual Safety Car'); } r._hv = r.hits; }
  r._sp = car.speed;
  if (r.drs && (rel > r.drs || rel < r.drsA - 4 || G.vsc)) r.drs = 0;
  if (!r.drs && lap >= 1 && !G.vsc && WXS.wet < 0.4 && all) for (const z of gpDrs(tr)) if (rel >= z[0] && rel < z[0] + 3) { /* within a second of the car ahead at the line */
    let best = 1e9; for (const o of all) { if (o === r) continue; const d = (o.car.fi - car.fi) * STEP; if (d > 0 && d < best) best = d; }
    if (best / Math.max(car.speed, 60) < 1) { r.drs = z[1]; r.drsA = z[0]; } }
  r.lim = 0; const sv = tr.svc && tr.svc.find((q, j) => !(r.svcSeen && r.svcSeen[j]) && car.fi > q.i - 45 && car.fi < q.i + (q.n || 1) * 12 + 8);
  if (sv && car.d * sv.side > tr.w[sv.i | 0] * 0.3) { r.lim = 1; inp.nos = false; if (car.speed > 167) { const k = 167 / car.speed; car.vx *= k; car.vy *= k; } } /* 80 km/h in the pit lane */
  if (r.tyre !== 'dry') r.wetUsed = 1;
  if (gpRule(r.W) && !r.gpPen && !r.wetUsed && lap >= LAPS - 1 && r.tyre === 'dry' && Object.keys(r.used || {}).length < 2) { r.gpPen = 1; r.penalty += 20; if (me && hasUI) UI.toast('Tyre rule: +20 s'); }
  if (me && gpRule(r.W) && lap === LAPS - 2 && !r._gpWarn && !r.wetUsed && r.tyre === 'dry' && Object.keys(r.used || {}).length < 2) { r._gpWarn = 1; if (hasUI) UI.toast('Pit this lap for another compound'); }
}
function gridPlace(W, car, slot) { // two by two behind the line
  placeCar(W, car, W.track.startI - 9 - (slot >> 1) * 9);
  const s = slot & 1 ? 22 : -22; car.x -= Math.sin(car.a) * s; car.y += Math.cos(car.a) * s;
}
function makeRivals(W, run, skills, grid) { // grid: the names in starting order, from qualifying
  if (!W.stage.circuit) return [];
  const RS = rivalSet(W.stage); if (W.stage.gp) skills = RS.skills;
  gridPlace(W, run.car, grid ? grid.indexOf('You') : skills.length);
  const cars = CARS.filter(c => c.id !== run.car.spec.id && !isCustom(c.id) && (!W.stage.raid || RAID_CARS.includes(c.id)));
  const first = (Math.random() * cars.length) | 0;
  return skills.map((skill, i) => {
    const r = makeRun(W, run.car.spec.id, 0, undefined, halfUp(run.car.spec.id)); // they carry half of your upgrades
    r.body = W.stage.gp ? 'formula' : cars[(first + i * 3) % cars.length].id; r.car.model = carModel(r.body, W.stage.gp ? ((Save.d.paint.formula || 0) + 1 + i) % CAR_BY_ID.formula.paints.length : i); // different bodies, the same machinery as yours: a fair fight
    if (!W.stage.gp) r.look = rivalLook(i);
    r.skill = skill; r.name = RS.names[i]; r.home = ((i % 3) - 1) * 24; r.lane = r.home; r.inp = { steer: 0, thr: 0, brk: 0, hb: false };
    gridPlace(W, r.car, grid ? grid.indexOf(RS.names[i]) : i);
    r.nosCap = r.nos = nitroCap(run.car.spec.id) / 2; // half your tank, like the other upgrades
    r.tyre = Math.random() < 0.7 ? tyreAdvice(W) : condTyre(W); /* most follow the forecast, some gamble */
    if (W.stage.gp) { r.plan = gpPlan(LAPS); r.cmp = r.tyre === 'dry' ? r.plan.start : null; r.used = r.cmp ? { [r.cmp]: 1 } : {}; } /* each picks its own strategy */
    return r;
  });
}
// a rival moves over for whoever is just ahead of it, then drifts back to its own lane
function rivalLane(r, all) {
  let want = r.home;
  for (const o of all) {
    if (o === r) continue;
    const gap = (o.car.fi - r.car.fi) * STEP;
    if (gap > 0 && gap < 90 && Math.abs(o.car.d - r.car.d) < 22) want = o.car.d > 0 ? o.car.d - 30 : o.car.d + 30;
  }
  r.lane += clamp(clamp(want, -34, 34) - r.lane, -0.35, 0.35);
}
function bumpCars(a, b, mine) { // mine: a is the player
  const p = a.car, q = b.car;
  if (p.air || q.air || Math.abs(p.x - q.x) > 30 || Math.abs(p.y - q.y) > 30) return 0;
  let best = 1e9, nx = 0, ny = 0, pi = 0, qj = 0;
  for (const i of _carC) for (const j of _carC) {
    const dx = q.x + Math.cos(q.a) * j - p.x - Math.cos(p.a) * i, dy = q.y + Math.sin(q.a) * j - p.y - Math.sin(p.a) * i, d = Math.hypot(dx, dy);
    if (d < best) { best = d; pi = i; qj = j; nx = dx / (d || 1); ny = dy / (d || 1); }
  }
  const pen = 12.4 - best;
  if (pen <= 0) return 0;
  p.x -= nx * pen / 2; p.y -= ny * pen / 2; q.x += nx * pen / 2; q.y += ny * pen / 2;
  const close = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
  if (close <= 0) return 0;
  // a nose into someone's tail or flank unsettles the one who is hit, and the one who hit drives on
  const hit = pi > 0 && qj <= 0 ? [p, q] : qj > 0 && pi <= 0 ? [q, p] : null;
  // rivals can never spin the player, and unless the player did the hitting they barely move them
  if (hit && !(mine && hit[1] === p) && close > 8 && hit[1].cool <= 0 && hit[1].speed > 50) { spinOut(hit[0], hit[1], close); return close; }
  const k = close * 0.65, own = mine && !(hit && hit[0] === p) ? 0.2 : 1; p.vx -= nx * k * own; p.vy -= ny * k * own; q.vx += nx * k; q.vy += ny * k;
  return close;
}
function spinOut(by, car, close) {
  const side = (by.x - car.x) * -Math.sin(car.a) + (by.y - car.y) * Math.cos(car.a); // which corner was tapped
  car.w = -(sign(side) || (Math.random() < 0.5 ? -1 : 1)) * clamp(2.4 + close * 0.05, 2.4, 4.5);
  car.spin = clamp(0.45 + close * 0.008, 0.45, 0.9); car.cool = 2;
  car.vx *= 0.82; car.vy *= 0.82; by.vx *= 0.97; by.vy *= 0.97;
}
function stepRivals(G, fx) {
  const run = G.run, all = [run].concat(G.rivals);
  for (const r of G.rivals) {
    if (G.esc) r.lane = G.esc.host.lane(r); else rivalLane(r, all); const pit = pitLane(r), wait = pitExit(r, all);
    botDrive(r, r.skill, r.inp); if (G.esc) G.esc.host.drive(r, r.inp); nurse(r, r.inp); pitBrake(r, pit, r.inp); if (wait) { r.inp.thr = 0; r.inp.brk = 1; r.inp.nos = false; }
    const gap = (run.car.fi - r.car.fi) * STEP; // about to run into the player: lift off
    if (gap > 0 && gap < 45 && Math.abs(run.car.d - r.car.d) < (G.esc && G.esc.race ? 13 : 22) && r.car.speed > run.car.speed + 6) r.inp.thr = 0;
    const was = r.state;
    r.inp.nos = !r.pitNear && botNitro(r); condStep(r, r.inp); boostCar(r, r.inp, all); stepRun(r, r.inp, null);
    if (was === 'run' && r.state === 'done') r.place = ++G.finished;
    unstick(r);
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const imp = bumpCars(all[i], all[j], i === 0);
    if (i === 0 && imp > 30 && run.car.hitT <= 0) { run.car.hitT = 0.3; Audio2.crash(Math.min(0.6, imp / 200)); cam.shake = Math.min(1, cam.shake + 0.2); }
  }
}
// a robot-driven car that has stopped getting anywhere (knocked into the scenery) is put back on the road
function unstick(r) {
  if (r.state !== 'run' || r.svcT > 0 || (r.tickS = (r.tickS || 0) + 1) < 360) return;
  if (r.car.fi - r.lastFi < 8) {
    r.jams = Math.abs(r.car.fi - (r.jamFi == null ? -1e9 : r.jamFi)) < 60 ? (r.jams || 1) + 1 : 1; r.jamFi = r.car.fi;
    resetCar(r, 0);
    if (r.jams >= 3) { placeCar(r.W, r.car, Math.min(r.jamFi + 25, r.W.track.finishI - 5)); r.jams = 0; } /* the same spot three times over: set down beyond it */
  }
  r.lastFi = r.car.fi; r.tickS = 0;
}
// ---------- the tow and nitro: close behind another car the air is easier; nitro is a shove that lasts as long as the tank ----------
function nitroCap(carId) { return 3 + 2.4 * (carUp(carId).n || 0) + (missionSpecial('bottle') ? 2 : 0); } // seconds of boost
// the robot uses nitro on a clear straight: nothing sharp for a good way ahead
function botNitro(r) {
  if (!(r.nos > 0) || r.state !== 'run' || r.car.speed < 110 || r.car.air || (r.cond && r.cond.heat > 0.8)) return false; // and not when the engine is already hot
  if (r.allow < r.car.speed * (r.boosting ? 1.06 : 1.2)) return false; // the braking point is close: nitro now only means arriving too fast
  const tr = r.W.track, i0 = r.car.fi | 0;
  for (let i = i0; i < Math.min(tr.n - 1, i0 + 60); i += 3) if (Math.abs(tr.k[i]) > 1 / 500) return false;
  return Math.abs(r.car.d) < tr.w[i0] * 0.7;
}
function boostCar(r, inp, all) {
  const car = r.car; let tow = 0;
  if (r.W.stage.gp && r.state === 'run' && !G.attract) gpStep(r, inp, all);
  if (all && r.state === 'run' && car.speed > 90) for (const o of all) {
    if (o === r) continue;
    const gap = (o.car.fi - car.fi) * STEP;
    if (gap > 10 && gap < 90 && Math.abs(o.car.d - car.d) < 22) tow = Math.max(tow, 1 - (gap - 10) / 80);
  }
  r.tow = tow;
  let pk = 1 + 0.3 * tow, tk = 1 + 0.07 * tow;
  if (r.nosCap) {
    const tr = r.W.track, lap = tr.lap ? Math.floor((car.fi - tr.startI) / tr.lap) : 0;
    if (r.W.stage.circuit && r.state === 'run' && lap > (r.nosLap || 0)) { r.nosLap = lap; r.nos = Math.min(r.nosCap, r.nos + r.nosCap * 0.35); } // a little back each lap
    const was = r.boosting; r.boosting = !!(inp.nos && r.state === 'run' && r.nos > 0 && car.thr > 0);
    if (r.boosting && !was) r.kick = 0.5; /* the first half second shoves you forward */
    if (r.boosting) { r.nos = Math.max(0, r.nos - DT); pk *= 2.0 * (r.kick > 0 ? 1.5 : 1); tk *= 1.25; r.kick = (r.kick || 0) - DT; }
    if (r.boosting && r !== G.run && Math.random() < 0.6) { const ca = Math.cos(car.a), sa = Math.sin(car.a), sp = 80 + Math.random() * 60; spawnP(1, car.x - ca * 15, car.y - sa * 15, 3, -ca * sp + car.vx * 0.6, -sa * sp + car.vy * 0.6, 10, 0.25, 3, 0, Math.random() < 0.4 ? '#ffffff' : '#4fc3ff'); } /* rivals' flames */
  }
  if (r.drs) { tk *= 1.07; pk *= 1.03; } /* the rear wing open */
  if (G.vsc && r.W.stage.gp) { tk *= 0.6; pk *= 0.75; r.boosting = false; } /* everyone slows under the virtual safety car */
  if (r.cond && r.cond.hot) pk *= 0.55; // an overheated engine loses its edge
  car.powK = pk; car.topK = tk; car.bv = (car.bv || 0) + ((r.boosting ? 1 : 0) - (car.bv || 0)) * Math.min(1, DT * 4);
}
// ---------- car condition: engine heat, tyres, suspension and fuel wear as you drive; a service stop puts everything right ----------
const SVC_TIME = 18;
function raidCallTime(r) { /* the mechanic drives out from the nearest stop or the bivouac: the further, the longer */
  const tr = r.W.track, pts = [tr.startI, tr.finishI].concat(tr.svc ? tr.svc.map(s => s.i) : []); let d = 1e9; for (const i of pts) d = Math.min(d, Math.abs(i - r.car.fi) * STEP);
  return Math.round(SVC_TIME + Math.min(60, d / 7500 * 12));
}
function svcBay(r, s) { /* a long service zone has four bays: the car in front takes the first free bay, the next one the bay after */
  if (!(s.n > 1)) return 0;
  const who = s.who || (s.who = []), zEnd = s.i + s.n * 12 + 4, held = []; if (who.indexOf(r) < 0) who.push(r);
  for (let k = who.length - 1; k >= 0; k--) { const o = who[k]; if (o.state !== 'run' || o.car.fi > zEnd || o.exitS === s) who.splice(k, 1); }
  (s.occ || []).forEach((o, b) => { if (o && o.state === 'run' && (o.svcT > 0 || o.exitS === s) && o.car.fi < zEnd) held[b] = 1; });
  const q = who.filter(o => !(o.svcT > 0)).sort((a, b) => b.car.fi - a.car.fi);
  let b = 0; for (const o of q) { while (b < s.n - 1 && held[b]) b++; if (o === r) return b * 12 + 2; b++; }
  return (s.n - 1) * 12 + 2;
}
function pitExit(r, all) { /* pulling out of a bay: keep off the bays, and wait for cars coming through */
  const s = r.exitS; if (!s || r.state !== 'run' || r.svcT > 0) return false;
  const tr = r.W.track, car = r.car;
  if (car.fi > s.i + ((s.n || 1) - 1) * 12 + 16 || (r.exitT = (r.exitT || 0) + DT) > 6) { r.exitS = null; return false; }
  r.lane = -s.side * tr.w[s.i | 0] * 0.35;
  if (car.speed > 30 || r.exitT > 4) return false;
  for (const o of all) if (o !== r && o.state === 'run' && !(o.svcT > 0) && o.car.speed > 35 && o.car.fi < car.fi + 3 && o.car.fi > car.fi - 40) return true;
  return false;
}
function raidProj(x) { /* a raid car's expected time at the finish: time so far, plus the road left at its own moving speed */
  const tr = x.W.track; if (x.state === 'done') return x.finishT; if (x.state !== 'run' && x.state !== 'count') return 1e9;
  const done = (x.car.fi - tr.startI) * STEP, v = done > 600 ? done / Math.max(1, x.t - (x.stopT || 0)) : 160;
  return x.t + x.penalty + (callWait(x)) + Math.max(0, tr.finishI - x.car.fi) * STEP / Math.max(30, v);
}
const callWait = (x) => (x.svcT > 0 ? x.svcT : 0) + (x.callT || 0); /* time still to sit out at a stop */
function syncCustom() { /* a 4x4, buggy or pickup you build can enter the raid; each sounds like its type */
  for (const id of CUSTOM_IDS) {
    const t = (Save.d[id] || {}).type || 'rally', i = RAID_CARS.indexOf(id);
    if (['truck', 'buggy', 'pickup'].includes(t)) { if (i < 0) RAID_CARS.push(id); } else if (i >= 0) RAID_CARS.splice(i, 1);
    ENG[id] = ENG[CUSTOM_TPL[t]] || ENG.kestrel;
    if (Save.d.car === id && !Save.d.owned[id]) Save.d.car = 'pikku';
  }
}
function raidCall(r) { if (r.svcT > 0 || r.callT) return; r.callT = raidCallTime(r); r.called = (r.called || 0) + 1; r.wantPit = false; }
function raidUp(id) { const u = Object.assign({ sp: 1 }, carUp(id)); u.e = Math.min(u.e || 0, RAID_ENGINE); u.u = Math.min(u.u || 0, RAID_ENGINE); return u; } /* engine and turbo upgrades count up to level 3 in a raid */
// ---------- changing weather: a stage can turn wet, snowy or stormy partway through, or clear up; the tyres decide how much it hurts ----------
const CLIM = { fi: 'rain', se: 'snow', wa: 'rain', it: 'rain', jp: 'rain', th: 'rain', ke: 'rain', au: 'sand', ma: 'sand', is: 'snow' };
const WXS = { kind: 'clear', int: 0, tgt: 0, wet: 0, snow: 0, sand: 0, plan: null, fc: 0, fcTo: 'clear', fcAt: 0.5, news: null };
const TYRES = { dry: [1, 0.86, 0.82], wet: [0.97, 1, 0.88], snow: [0.94, 0.94, 1], gravel: [1, 0.95, 0.84], sand: [1, 0.95, 0.84], mud: [1, 0.98, 0.84] }; /* grip on a dry, wet and snowy road */
// how each tyre suits the ground: [sideways grip, traction, rolling drag], as multipliers
const FIT_GROUP = { tarmac: 'road', cobble: 'road', wood: 'road', gravel: 'gravel', dirt: 'gravel', sand: 'sand', mud: 'mud' };
const TYRE_FIT = {
  dry: { gravel: [0.95, 0.95, 1], sand: [0.92, 0.92, 1.1], mud: [0.92, 0.92, 1.1] },
  gravel: { road: [0.95, 1, 1], gravel: [1.05, 1.05, 0.85] },
  sand: { road: [0.88, 0.95, 1.5], sand: [1.1, 1.12, 0.65] },
  mud: { road: [0.88, 0.95, 1.5], mud: [1.12, 1.15, 0.65] },
};
const FIT_NONE = [1, 1, 1];
function tyreFit(t, key) { const f = TYRE_FIT[t || 'dry']; return (f && f[FIT_GROUP[key]]) || FIT_NONE; }
/* share of the road on each kind of ground, largest first */
function surfMix(W) {
  const tr = W.track; if (!tr) return [[W.stage.country.surf, 1]];
  if (tr._mix) return tr._mix;
  const n = {}; let all = 0;
  for (let i = tr.startI; i < tr.finishI && i < tr.n; i++) { const k = SURFS[tr.surf[i]].key; n[k] = (n[k] || 0) + 1; all++; }
  return (tr._mix = Object.keys(n).map(k => [k, n[k] / all]).sort((a, b) => b[1] - a[1]));
}
function groundTyre(W) { /* the tyre for the ground that covers most of the road */
  const g = {}; for (const [k, v] of surfMix(W)) { const q = FIT_GROUP[k]; if (q) g[q] = (g[q] || 0) + v; }
  const best = Object.keys(g).sort((a, b) => g[b] - g[a])[0];
  return !best || best === 'road' ? 'dry' : best;
}
const tyreWrong = (r, W) => { const want = condTyre(W), wx = (t) => t === 'wet' || t === 'snow'; return r.tyre !== want && (wx(r.tyre) || wx(want)); }; /* only the weather makes a tyre wrong enough to stop for */
function wxPow() { return Math.random() < 0.4 ? 0.82 + Math.random() * 0.18 : 0.3 + Math.random() * 0.45; }
// how little can be seen, 0 to 1: beyond this the weather closes in and only the road just ahead shows
function wxBlind() { return clamp(WXS.kind === 'fog' ? ((WXS.fog || 0) - 0.5) / 0.45 : WXS.kind === 'clear' ? 0 : (WXS.int - 0.55) / 0.42, 0, 1); }
function planWeather(W, change) {
  const st = W.stage, base = st.weather, cl = st.clim || CLIM[st.country.id], on = base === 'rain' || base === 'snow' || base === 'sand';
  const pw = wxPow(); /* light, steady or heavy: a quarter of the time it is heavy */
  Object.assign(WXS, { kind: on ? base : base === 'fog' ? 'fog' : 'clear', int: on ? pw : 0, tgt: on ? pw : 0, pow: pw, vt: 25, fog: base === 'fog' ? 0.4 + Math.random() * 0.6 : 0, fogT: 0, snowAcc: base === 'snow' ? 0.4 + 0.5 * pw : 0, wet: base === 'rain' ? pw : 0, snow: base === 'snow' ? pw : 0, sand: base === 'sand' ? pw : 0, plan: null, news: null });
  let p = null;
  if (change && cl && base !== 'fog') {
    if (!on && Math.random() < 0.5) p = { to: cl === 'rain' && Math.random() < 0.35 ? 'fog' : cl, at: 0.25 + Math.random() * 0.4 };
    else if (on && Math.random() < 0.35) p = { to: 'clear', at: 0.35 + Math.random() * 0.35 };
  }
  WXS.plan = p; /* the forecast is right more often than not */
  WXS.fc = p ? 55 + (Math.random() * 30 | 0) : (change && cl && base !== 'fog' ? 10 + (Math.random() * 25 | 0) : 0);
  WXS.fcTo = p ? p.to : (on ? 'clear' : cl || 'clear'); WXS.fcAt = p ? p.at : 0.5;
}
function stepWeather(run, dt) {
  const tr = run.W.track, pl = WXS.plan;
  if (pl && !pl.go && run.state === 'run' && (run.car.fi - tr.startI) / (tr.finishI - tr.startI) >= pl.at) {
    pl.go = 1; WXS.pow = wxPow(); WXS.tgt = pl.to === 'clear' || pl.to === 'fog' ? 0 : WXS.pow;
    if (pl.to === 'fog') { WXS.fog = 0.01; WXS.fogT = 0.5 + Math.random() * 0.5; }
    if (pl.to !== 'clear' && WXS.kind !== pl.to) { WXS.kind = pl.to; WXS.int = 0; initWeather(pl.to); }
    WXS.news = pl.to === 'fog' ? 'Fog is rolling in' : WXS.pow > 0.81 && pl.to !== 'clear' ? { rain: 'Heavy rain is coming', snow: 'A blizzard is starting', sand: 'A thick sandstorm ahead' }[pl.to] : { rain: 'Rain is coming', snow: 'Snow is starting', sand: 'Sandstorm ahead', clear: 'Skies clearing' }[pl.to];
  }
  if (WXS.tgt > 0 && (WXS.vt = (WXS.vt || 25) - dt) <= 0) { WXS.vt = 12 + Math.random() * 20; WXS.tgt = clamp((WXS.pow || 0.6) + (Math.random() - 0.5) * 0.7, 0.25, 1); } /* it eases off and comes on harder */
  WXS.int += clamp(WXS.tgt - WXS.int, -dt / 14, dt / 14);
  if (WXS.kind === 'fog') { /* banks of fog: thick, then thin again */
    if ((WXS.vt = (WXS.vt || 20) - dt) <= 0) { WXS.vt = 12 + Math.random() * 20; WXS.fogT = 0.3 + Math.random() * 0.7; }
    WXS.fog += clamp((WXS.fogT || WXS.fog) - WXS.fog, -dt / 14, dt / 14);
  }
  WXS.snowAcc = clamp((WXS.snowAcc || 0) + (WXS.kind === 'snow' && WXS.int > 0.3 ? dt / 150 * WXS.int : -dt / 400), 0, 1); /* snow settles on the verges */
  const k = WXS.kind;
  WXS.wet += clamp((k === 'rain' ? WXS.int : 0) - WXS.wet, -dt / 70, dt / 30); /* the road soaks up slowly and dries slower */
  WXS.snow += clamp((k === 'snow' ? WXS.int : 0) - WXS.snow, -dt / 90, dt / 40);
  WXS.sand = k === 'sand' ? WXS.int : 0;
}
function tyreGrip(t, surf, su) {
  const T = TYRES[t || 'dry'], sn = surf === SURF.snow || surf === SURF.ice ? 1 : WXS.snow, w = WXS.wet * (1 - sn);
  const f = T[0] * (1 - sn) * (1 - WXS.wet) + T[1] * w + T[2] * sn;
  return su.dust && sn < 0.5 ? 1 + (f - 1) * 0.5 : f; /* on loose ground the tyre matters less */
}
const snowRoad = (W) => W.stage.country.surf === 'snow' || W.stage.country.surf === 'ice';
function condFor(W, kind) { if (snowRoad(W) || kind === 'snow') return 'snow'; const g = groundTyre(W); return g === 'dry' && kind === 'rain' ? 'wet' : g; }
function condTyre(W) { return condFor(W, WXS.snow > 0.5 ? 'snow' : WXS.wet > 0.5 ? 'rain' : 'clear'); } /* right for the road as it is now */
function fitTyre(W) { const pl = WXS.plan; return pl && pl.go ? condFor(W, pl.to) : condTyre(W); } /* what the crew fits at a service */
function tyreAdvice(W) { return WXS.fc >= 60 && WXS.fcAt < 0.5 ? condFor(W, WXS.fcTo) : condTyre(W); } /* what the forecast suggests */
function condStep(r, inp) {
  const car = r.car, c = r.cond || (r.cond = { heat: 0, tyre: 1, susp: 1, fuel: 1, hot: false, pull: Math.random() < 0.5 ? -1 : 1 }), dt = DT, tr = r.W.track;
  if (r.state !== 'run') return;
  const lv = car.spec.lv || { e: 0, t: 0, s: 0 }, sp = car.speed, top = 269 * car.spec.top;
  if (r.svcT > 0) { // the crew at work: the car stays put while the clock runs
    r.svcT -= dt; r.stopT = (r.stopT || 0) + dt; car.vx = car.vy = car.w = 0; inp.thr = 0; inp.brk = 0; inp.hb = false; inp.nos = false; inp.steer = 0;
    if (r.svcT <= 0) { r.svcT = 0; r.exitS = r.svcKind === 'full' && !r.svcAt ? null : r.svcAt; r.exitT = 0; r.svcAt = null; Object.assign(c, r.svcKind === 'fuel' ? { tyre: 1, fuel: 1 } : { heat: 0, tyre: 1, susp: 1, fuel: 1, hot: false }); /* a refuel stop does fuel, tyres and nitro only */ r.nos = r.nosCap || 0; r.tyre = fitTyre(r.W); gpFit(r); r.wantPit = false; r.serviced = (r.serviced || 0) + 1; r._warn = {}; }
    return;
  }
  if (tr.svc) tr.svc.forEach((s, k) => { // stopped in the box: the crew starts work
    if (sp < 14 && car.fi - s.i > -6 && car.fi - s.i < 6 + ((s.n || 1) - 1) * 12 && car.d * s.side > tr.w[s.i | 0] * 0.2 && !(r.svcSeen && r.svcSeen[k])) { (r.svcSeen || (r.svcSeen = {}))[k] = 1; if (s.n > 1) (s.occ || (s.occ = []))[clamp(Math.round((car.fi - s.i - 2) / 12), 0, s.n - 1)] = r; r.svcAt = s; r.svcKind = s.kind || 'full'; r.svcT = r.svcDur = r.W.stage.gp ? (c.susp < 0.6 ? 12 : 5) : s.kind === 'fuel' ? 12 : SVC_TIME; /* a grand prix crew changes four tyres in seconds */ if (s.kind === 'fuel' && (c.susp < 0.6 || c.hot)) { r.svcKind = 'full'; r.svcT = r.svcDur = 12 + 20; } } /* a damaged car at a refuel stop: the crew mends it too, for 20 s more */
  });
  if (r.callT) { inp.thr = 0; inp.brk = sp > 2 ? 1 : 0; inp.nos = false; inp.hb = false; if (sp < 6) { r.svcT = r.svcDur = r.callT; r.svcKind = 'full'; r.callT = 0; } } /* waiting for the mechanic: pull up */
  if (tr.raid) { /* short cuts: the track position jumps further than the car moved */
    const mv = Math.hypot(car.x - (r._cx == null ? car.x : r._cx), car.y - (r._cy == null ? car.y : r._cy)), adv = (car.fi - (r._cf == null ? car.fi : r._cf)) * STEP; r._cx = car.x; r._cy = car.y; r._cf = car.fi;
    if (adv > mv * 1.6 + 6) { r.cutA = (r.cutA || 0) + adv - mv; if (r.cutA > 160) { r.cutA = 0; r.penalty += 10; r.cuts = (r.cuts || 0) + 1; } } else r.cutA = Math.max(0, (r.cutA || 0) - mv * 0.02);
  }
  c.fuel = Math.max(0, c.fuel - (0.003 + 0.0022 * (car.thr || 0) + (r.boosting ? 0.02 : 0)) * (tr.raid ? RAID_FUEL / (car.spec.tankK || 1) : r.W.stage.gp ? 0.09 : tr.loop ? 1.25 : 1) * dt); /* a grand prix car starts with enough for the race */ // a circuit race burns more: long races need a stop
  const hard = car.thr > 0.5 && sp > top * 0.75;
  const hT = (0.3 + 0.3 * (car.thr || 0) * (hard ? 1 : 0.5) + (r.boosting ? 0.85 : 0)) * (1 - 0.2 * lv.e); /* the engine settles at a working heat; long bursts of nitro push it over */
  c.heat = clamp(c.heat + (hT - c.heat) * (hT > c.heat ? (r.boosting ? 0.07 : 0.03) : 0.05) * dt, 0, 1);
  if (c.heat > 0.92) c.hot = true; else if (c.heat < 0.7) c.hot = false;
  c.tyre = Math.max(0, c.tyre - (r.cmp && r.tyre === 'dry' ? CMP[r.cmp].wear : 1) * (r.W.stage.gp ? 0.42 : 1) * (0.0016 * clamp(sp / 200, 0, 1.3) + 0.012 * (car.slide || 0) + (car.hb ? 0.02 : 0) + (car.on ? 0 : 0.008)) * (1 - 0.35 * lv.t) * (car.tyreX || 1) * (tr.raid ? 0.75 : 1) * dt);
  const rk = tr.raid ? 0.65 : 1; /* raid cars are built for rough roads */
  if (r.hits !== (r._hits || 0)) { c.susp = Math.max(0, c.susp - 0.07 * rk * (r.hits - (r._hits || 0)) * (1 - 0.4 * lv.s) / (car.spec.tough || 1)); r._hits = r.hits; }
  if (car.squash > 0.75 && !r._sq) { c.susp = Math.max(0, c.susp - (car.squash - 0.65) * 0.12 * rk * (1 - 0.4 * lv.s) / (car.spec.tough || 1)); r._sq = true; } else if (car.squash < 0.3) r._sq = false;
  car.gripK = (0.66 + 0.34 * Math.min(1, c.tyre / 0.6)) * (0.92 + 0.08 * c.susp);
  car.bumpX = 1 + (1 - c.susp) * 1.5;
  car.lean = c.susp < 0.7 ? c.pull * (0.7 - c.susp) * 0.35 : 0; car.shake = c.susp < 0.5 && sp > 30 ? (Math.random() - 0.5) * (0.5 - c.susp) * 0.25 : 0; /* a broken car sits crooked and shakes */
  if (c.susp < 0.7 && sp > 40) inp.steer = clamp(inp.steer + c.pull * (0.7 - c.susp) * 0.22, -1, 1); // a bent car pulls to one side
  if (r.easy) { /* easy: slower wear, nothing breaks, and the crew tops the car up as it passes each stop */
    if (r._ec) for (const [k, f] of [['fuel', 0.4], ['tyre', 0.5], ['susp', 0.5]]) if (c[k] < r._ec[k]) c[k] += (r._ec[k] - c[k]) * f; /* wear at about half the rate */
    c.fuel = Math.max(0.22, c.fuel); c.tyre = Math.max(0.35, c.tyre); c.susp = Math.max(0.72, c.susp); c.heat = Math.min(0.85, c.heat); c.hot = false;
    if (tr.svc) tr.svc.forEach((s, k) => { if (!(r.svcSeen && r.svcSeen[k]) && car.fi > s.i + (s.n || 1) * 12 + 6 && car.fi - s.i < 80) { (r.svcSeen || (r.svcSeen = {}))[k] = 1; Object.assign(c, { heat: 0, tyre: 1, susp: 1, fuel: 1, hot: false }); r.tyre = fitTyre(r.W); r.nos = r.nosCap || 0; r.serviced = (r.serviced || 0) + 1; r._warn = {}; r._dthru = 1; } });
    r._ec = { fuel: c.fuel, tyre: c.tyre, susp: c.susp };
  }
  if (c.fuel <= 0) { inp.thr = 0; inp.nos = false; if (sp < 3) { r.dryT = (r.dryT || 0) + dt; if (r.dryT > 1.5) { r.state = 'out'; r.out = 'fuel'; } } } // out of fuel: out of the race
}
// robot drivers come in when the car is worn or the fuel will not last; they move over to the box side and brake into it
function nurse(r, inp) { /* a raid car with a damaged suspension backs off until the next stop */
  const c = r.cond, car = r.car; if (!r.W.track.raid || !c || c.susp > 0.45 || r.svcT > 0) return;
  if (car.speed > 269 * car.spec.top * (0.5 + c.susp * 0.4)) { inp.thr = Math.min(inp.thr, 0.25); inp.nos = false; }
}
function pitLane(r, mode) { // mode: the player's setting for their own bot; rivals always stop when they need to
  r.pitNear = 0; /* no nitro only on the way into the box */
  if (mode) r.lane = 0; // the player's bot drives its own line except on the way into the box
  const tr = r.W.track, c = r.cond; if (!tr.svc || !c || r.state !== 'run' || r.svcT > 0 || r.callT || mode === 'never') return null;
  const left = (tr.finishI - r.car.fi) * STEP, need = left / 190 * 0.0052 * (tr.loop ? 1.25 : 1) + 0.05, nosOut = mode && !r.W.stage.gp && r.nosCap && r.nos < r.nosCap * 0.1 && left > 190 * 50 && (r.nosCap >= 6 || c.fuel < 0.75 || c.tyre < 0.75);
  const lapU = tr.lap ? tr.lap * STEP / 190 * 0.0062 * 1.25 : 0; // fuel for one lap, with a little nitro
  const fuelLow = tr.svc.length > 1 ? c.fuel < lapU * (mode ? 1.3 : 2.2) + 0.03 && left > tr.lap * STEP : c.fuel < need; // a circuit: stop when the next lap is in doubt; a rally stage has one service, so stop if the finish is
  if (tr.raid) { /* a raid day: two refuel stops; the mechanic can drive out anywhere, at a cost in time */
    const per = RAID_PER / (r.car.spec.tankK || 1), fi = r.car.fi, nx = tr.svc.filter((s, j) => !(r.svcSeen && r.svcSeen[j]) && s.i > fi - 5).map(s => s.i), d1 = ((nx[0] || tr.finishI) - fi) * STEP, d2 = ((nx[1] || tr.finishI) - fi) * STEP;
    const far = d1 > (tr.finishI - tr.startI) * STEP * 0.12; /* the mechanic only when the next stop is a long limp away */
    if ((c.susp < 0.2 && far) || c.susp < 0.08 || c.tyre < 0.06 || (c.fuel < d1 * per + 0.01 && c.fuel < 0.25)) { raidCall(r); return null; }
    r.wantPit = nx.length > 0 && (c.fuel < d2 * per * 1.15 + 0.04 || c.tyre < 0.45 || c.susp < 0.6 || c.hot || tyreWrong(r, r.W) || !!nosOut);
  } else
  r.wantPit = (fuelLow && !r.W.stage.gp) || (gpRule(r.W) && r.tyre === 'dry' && !r.wetUsed && Object.keys(r.used || {}).length < 2 && r.plan && Math.floor((r.car.fi - tr.startI) / tr.lap) + 1 >= r.plan.lap) || c.tyre < 0.28 || c.susp < 0.35 || c.hot || !!nosOut || (r.tyre !== condTyre(r.W) && left > (tr.finishI - tr.startI) * STEP * 0.25); /* or the wrong tyres for the weather */ // the player's bot also stops to refill an empty nitro tank, if there is a long way to go
  if (!r.wantPit) return null;
  const k = tr.svc.findIndex((s, j) => !(r.svcSeen && r.svcSeen[j]) && s.i + ((s.n || 1) - 1) * 12 - r.car.fi > -5 && s.i - r.car.fi < 200);
  if (k < 0) return null;
  const s = tr.svc[k]; r.pitNear = 1; r.bayOff = svcBay(r, s); r.lane = s.side * tr.w[s.i | 0] * (s.i + r.bayOff - r.car.fi < 22 ? 0.7 : 0); /* pass the cars already stopped, then pull into your own bay */
  return s;
}
const _pp = { x: 0, y: 0, a: 0 };
function pitBrake(r, s, inp) {
  if (!s) return;
  const car = r.car, tr = r.W.track, ti = s.i + (r.bayOff || 0), dist = (ti - car.fi) * STEP;
  if (dist < 420) { trackPoint(tr, Math.min(car.fi + 7, ti), s.side * tr.w[s.i | 0] * (ti - car.fi < 22 ? 0.7 : 0), _pp); inp.steer = clamp(angDiff(Math.atan2(_pp.y - car.y, _pp.x - car.x), car.a) * 2.2, -1, 1); } // aim for the box
  const v = Math.sqrt(2 * 85 * Math.max(0, dist));
  if (car.speed > v + 4 || dist < 4) { inp.thr = 0; inp.brk = car.speed > 2 ? 1 : 0; inp.hb = false; inp.nos = false; }
}
// gaps for the timing tower: the clock when each car passed each stretch of road
function markGaps(r, t) { const k = r.car.fi / 8 | 0; if (!r.ct) { r.ct = []; r.cs = []; r.ck = k; } while (r.ck < k) { r.ct[++r.ck] = t; r.cs[r.ck] = r.stopT || 0; } }
function gapTo(r, lead, t) { if (r.place && lead.place) return r.finishT - lead.finishT; const k = r.car.fi / 8 | 0, v = lead.ct && lead.ct[k]; return v == null ? null : t - v - ((lead.stopT || 0) - ((lead.cs && lead.cs[k]) || 0)); } /* time the leader has stood at a stop since it was here comes off the gap at once */
// ---------- qualifying: one lap alone; the rivals' laps are driven by the robot on the same road ----------
function qualiLap(W, carId, skill, up) {
  const r = makeRun(W, carId, 0, 'quali', up), inp = { steer: 0, thr: 0, brk: 0, hb: false };
  r.nosCap = r.nos = nitroCap(carId) / 2;
  for (let n = 0; r.state !== 'done' && n < 120 * 150; n++) { botDrive(r, skill, inp); inp.nos = botNitro(r); boostCar(r, inp, null); stepRun(r, inp, null); }
  return r.state === 'done' ? r.finishT : 999;
}
function qualiResult(run, G) {
  const RS = rivalSet(run.W.stage), skills = RS.skills, id = run.car.spec.id;
  let lapOf = (s) => qualiLap(run.W, id, s, halfUp(id));
  if (skills.length > 3) { const a = skills[0], b = skills[skills.length - 1], ta = lapOf(a), tb = lapOf(b); lapOf = (s) => ta + (tb - ta) * (s - a) / (b - a || 1); } /* eight cars: two laps driven, the rest in between */
  const rows = [{ name: 'You', you: true, t: run.finishT }].concat(skills.map((s, i) => ({ name: RS.names[i], t: lapOf(s) * (0.99 + Math.random() * 0.02) })));
  rows.sort((a, b) => a.t - b.t); rows.forEach((r, i) => { r.pos = i + 1; });
  G.grid = rows.map(r => r.name);
  return { quali: true, t: run.finishT, rows, pos: rows.findIndex(r => r.you) + 1 };
}
// finished cars keep the order they crossed the line; the rest are ranked by distance
function raceOrder(G) {
  return [G.run].concat(G.rivals).sort((a, b) => (a.place && b.place) ? a.finishT - b.finishT || a.place - b.place : a.place ? -1 : b.place ? 1 : b.car.fi - a.car.fi); /* a time penalty can cost places */
}
// between physics steps the picture shows a blend of the last two
function blendCar(car, al) {
  if (car._px == null || Math.hypot(car.x - car._px, car.y - car._py) > 20) return;
  car._rx = car.x; car._ry = car.y; car._ra = car.a; car._lerp = true; car.x = lerp(car._px, car.x, al); car.y = lerp(car._py, car.y, al); car.a = car._pa + angDiff(car.a, car._pa) * al; car._lx = car.x; car._ly = car.y;
}
function unblendCar(car) {
  if (!car._lerp) return;
  if (car.x === car._lx && car.y === car._ly) { car.x = car._rx; car.y = car._ry; car.a = car._ra; }
  car._lerp = false;
}

