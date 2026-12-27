'use strict';
// ==== 65_career.js ====
// ---------- saved progress and championship rules ----------
const VERSION = '5.0';
const DEFAULT_LANG = /^th/i.test((typeof navigator !== 'undefined' && navigator.language) || '') ? 'th' : 'en';
const SAVE_KEY = 'dustline.save.v1', GHOST_KEY = 'dustline.ghost.';
const MEDAL_NAMES = ['', 'Bronze', 'Silver', 'Gold'];
const MEDAL_PAY = [0, 450, 1050, 1800];
const RALLY_PAY = [3000, 2200, 1600, 1100, 800, 400, 200, 100];
const UNLOCK_POS = 5;
// the special stages: the first win at each level pays most, winning again pays less, and an honest try always pays a little
const ESC_FIRST = [600, 1200, 2000], ESC_AGAIN = [200, 350, 500], ESC_TRY = 80;
function escPay(run, key, lvl, won, out) {
  const d = Save.d, book = d.escPaid || (d.escPaid = {}); let cr = !won ? ESC_TRY : book[key + lvl] ? ESC_AGAIN[lvl] : ESC_FIRST[lvl]; if (won) book[key + lvl] = 1;
  cr = Math.round(cr * (d.set.ease === 'easy' ? 0.8 : 1)); d.credits += cr; d.stats.runs++; d.stats.time += run.finishT || run.t || 0;
  const missions = checkMissions(run, Object.assign({ esc: key, lvl, won }, out)); Save.store(); return { cr, missions };
}
function defaultSave() {
  return {
    v: 1, credits: 0, owned: { pikku: 1 }, car: 'pikku', paint: {}, best: {}, paidMedal: {}, paidRally: {}, seen: {}, scoreV: 4, gpV: 3, open: 0, up: {}, missions: {}, look: {}, styles: {}, drift: {}, speedway: {}, esc: {}, touge: {}, escPaid: {},
    set: { vol: 0.8, music: 1, voice: 1, notes: 1, cam: 'fixed', view: 'high', perf: 'auto', pace: 1.5, camV: 2, auto: null, vib: 1, gfx: 1, mph: 0, ghost: 1, apKeep: 1, quali: 1, botPit: 'smart', botKeys: 1, wxChange: 1, ease: 'pro', steer: 'buttons', assist: 1 },
    stats: { runs: 0, dist: 0, air: 0, hits: 0, time: 0 }, stamp: 0,
  };
}
const Save = {
  d: defaultSave(), ok: true, cloud: null,
  load() {
    try {
      const s = localStorage.getItem(SAVE_KEY);
      if (s) { this.merge(JSON.parse(s)); if (!this.d.set.lang) this.d.set.lang = 'th'; } /* players from before stay in Thai */
    } catch (e) { this.ok = false; }
  },
  merge(o) {
    if (!o || o.v !== 1) return;
    const d = defaultSave();
    for (const k in o) if (k === 'set' || k === 'stats') Object.assign(d[k], o[k]); else d[k] = o[k];
    if (!d.set.camV) { d.set.camV = 2; d.set.cam = 'fixed'; } // version 3 made the fixed view the default
    this.d = d;
    if (!(o.scoreV >= 4)) { // the stages grew by half, and before that version 9 changed the handling: old times no longer compare, so they are cleared. Open rallies, cars and credits stay.
      let open = d.open || 0;
      try { for (let ci = 1; ci < COUNTRIES.length && unlocked(ci); ci++) open = Math.max(open, ci); } catch (e) { /* keep what we have */ }
      d.open = open; d.best = {}; d.scoreV = 4;
      try { for (const s of STAGES) localStorage.removeItem(GHOST_KEY + s.id); localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch (e) { /* ignore */ }
    }
    if (!(o.gpV >= 3)) { /* the grand prix circuits were redrawn at full size: their old times and ghosts belong to roads that are gone */
      const ids = CIRCUITS.filter(c => c.gp).map(c => c.id);
      if (d.circ) for (const k in d.circ) if (ids.includes(k.replace(/x\d+$/, ''))) delete d.circ[k];
      if (d.fghost) for (const id of ids) delete d.fghost[id];
      d.gpV = 3;
      try { for (const id of ids) localStorage.removeItem(GHOST_KEY + id); } catch (e) { /* ignore */ }
    }
  },
  store() {
    this.d.stamp = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.d)); this.ok = true; } catch (e) { this.ok = false; }
    if (this.cloud) this.cloud.push();
  },
  ghost(id) { try { const s = localStorage.getItem(GHOST_KEY + id); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
  setGhost(id, g) { try { localStorage.setItem(GHOST_KEY + id, JSON.stringify(g)); } catch (e) { /* storage full or blocked: the ghost is a nicety */ } },
  // optional account save: each player's own private document, when the page is granted a database
  async initCloud(onPull) {
    try {
      if (!window.claude || !window.claude.use) return;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const ref = db.doc('data/users/' + id + '/save');
      const c = { on: false, busy: false, dirty: false, timer: 0 };
      c.push = () => { if (!c.on) return; c.dirty = true; clearTimeout(c.timer); c.timer = setTimeout(c.flush, 1500); };
      c.flush = async () => {
        if (c.busy || !c.dirty) return;
        c.busy = true; c.dirty = false;
        try { await ref.set(JSON.parse(JSON.stringify(Save.d))); } catch (e) { if (e && (e.code === 'invalid_argument' || e.code === 'revoked' || e.code === 'not_granted' || e.code === 'quota_exceeded')) c.on = false; }
        c.busy = false; if (c.dirty && c.on) c.push();
      };
      const snap = await ref.get();
      c.on = true; this.cloud = c;
      const o = snap.exists ? snap.data() : null;
      if (o && o.v === 1 && (o.stamp || 0) > (this.d.stamp || 0)) {
        this.merge(JSON.parse(JSON.stringify(o)));
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.d)); } catch (e) { /* local copy is optional here */ }
        if (onPull) onPull();
      } else if (this.d.stamp) c.push();
    } catch (e) { /* no account save in this view */ }
  },
  reset() {
    const set = this.d.set;
    try { for (const s of STAGES) localStorage.removeItem(GHOST_KEY + s.id); } catch (e) { /* ignore */ }
    this.d = defaultSave(); this.d.set = set; this.store();
  },
};

function parOf(stage) { return (typeof PARS !== 'undefined' && PARS[stage.id]) || stage_lenGuess(stage); }
function stage_lenGuess(stage) { return 60; }
function upPar(stage) { return parOf(stage) * (1 - 0.5 * upGain(Save.d.car)); } // rivals and medals keep up with half of what your upgrades give
function medalTimes(stage) { const p = upPar(stage); return [p * 1.4, p * 1.2, p * 1.07]; } // bronze, silver, gold
function medalFor(stage, t) { const m = medalTimes(stage); return t <= m[2] ? 3 : t <= m[1] ? 2 : t <= m[0] ? 1 : 0; }
function rivalTime(stage, ri) {
  const r = RIVALS[ri], p = upPar(stage);
  const wob = (hashf(ri * 7 + 1, stage.no * 13 + 5, 99) - 0.5) * 0.05;
  // every driver has a home rally
  const home = r.flag === stage.country.id ? -0.025 : 0;
  return p * (r.pace + wob + home);
}
function stageBoard(stage, myT) {
  const rows = RIVALS.map((r, i) => ({ name: r.name, flag: r.flag, t: rivalTime(stage, i) }));
  if (myT != null) rows.push({ name: 'You', you: true, t: myT });
  rows.sort((a, b) => a.t - b.t);
  rows.forEach((r, i) => { r.pos = i + 1; r.gap = r.t - rows[0].t; });
  return rows;
}
// classification over the stages of a rally the player has finished
function rallyBoard(country) {
  const best = Save.d.best, done = country.stages.filter(s => best[s.id]);
  if (!done.length) return null;
  const rows = RIVALS.map((r, i) => ({ name: r.name, flag: r.flag, t: done.reduce((a, s) => a + rivalTime(s, i), 0) }));
  rows.push({ name: 'You', you: true, t: done.reduce((a, s) => a + best[s.id].t, 0) });
  rows.sort((a, b) => a.t - b.t);
  rows.forEach((r, i) => { r.pos = i + 1; r.gap = r.t - rows[0].t; });
  return { rows, complete: done.length === country.stages.length, done: done.length, pos: rows.find(r => r.you).pos };
}
function rallyPos(country) { const b = rallyBoard(country); return b && b.complete ? b.pos : 0; }
function unlocked(ci) { if (ci === 0 || (COUNTRIES[ci] && COUNTRIES[ci].bonus) || ci <= (Save.d.open || 0)) return true; const p = rallyPos(COUNTRIES[ci - 1]); return p > 0 && p <= UNLOCK_POS; }
function seasonBoard() {
  const pts = {}; RIVALS.forEach(r => pts[r.name] = 0); pts.You = 0;
  let rallies = 0;
  for (const c of COUNTRIES) { const b = rallyBoard(c); if (c.bonus || !b || !b.complete) continue; rallies++; b.rows.forEach(r => pts[r.name] += POINTS[r.pos - 1] || 0); }
  const rows = Object.keys(pts).map(n => ({ name: n, you: n === 'You', pts: pts[n], flag: (RIVALS.find(r => r.name === n) || {}).flag }));
  rows.sort((a, b) => b.pts - a.pts || (a.you ? -1 : 1));
  rows.forEach((r, i) => r.pos = i + 1);
  return { rows, rallies, pos: rows.find(r => r.you).pos, complete: rallies === COUNTRIES.filter(c => !c.bonus).length };
}
function nextStage() {
  for (let ci = 0; ci < COUNTRIES.length; ci++) { if (!unlocked(ci)) break; for (const s of COUNTRIES[ci].stages) if (!Save.d.best[s.id]) return s; }
  // everything driven: point at the weakest rally the player can still improve
  let worst = null, wp = 0;
  for (let ci = 0; ci < COUNTRIES.length; ci++) { if (!unlocked(ci)) break; const p = rallyPos(COUNTRIES[ci]); if (p > wp) { wp = p; worst = COUNTRIES[ci]; } }
  return (worst || COUNTRIES[0]).stages[0];
}
function medalCount() { let n = 0, g = 0; for (const s of STAGES) { const b = Save.d.best[s.id]; if (b && b.medal) { n++; if (b.medal === 3) g++; } } return { n, g }; }

// a circuit race pays by finishing place
function bankRace(run, G) {
  const stage = run.W.stage, d = Save.d, t = run.finishT, circ = d.circ || (d.circ = {}), prev = circ[stage.id + (LAPS === 3 ? '' : 'x' + LAPS)] || null;
  const order = raceOrder(G), pos = order.indexOf(run) + 1, lapT = run.W.track.lap * STEP;
  const rows = order.map((r, i) => ({ pos: i + 1, you: r === run, name: r === run ? 'You' : r.name, t: r.place ? r.finishT : null, lap: Math.min(LAPS, Math.floor((r.car.fi - r.W.track.startI) * STEP / lapT) + 1) }));
  const newBest = !prev || t < prev.t;
  circ[stage.id + (LAPS === 3 ? '' : 'x' + LAPS)] = { t: newBest ? t : prev.t, pos: prev ? Math.min(prev.pos, pos) : pos };
  // the cup: points for each place, over all five circuits in turn
  let cupInfo = null; const ck = G.cup, list = CUPS[ck] || [], cup = ck ? d[ck] : null;
  if (cup && !cup.done && list[cup.i] && list[cup.i].id === stage.id) {
    const before = Object.keys(cup.pts).sort((a, b) => cup.pts[b] - cup.pts[a] || (b === 'You') - (a === 'You')); /* the standings before this race */
    order.forEach((r, i) => { const n = r === run ? 'You' : r.name; cup.pts[n] = (cup.pts[n] || 0) + ((stage.gp ? POINTS : [10, 6, 4, 2])[i] || 0); });
    cup.i++; G.cup = false; cup.done = cup.i >= list.length;
    const table = Object.keys(cup.pts).sort((a, b) => cup.pts[b] - cup.pts[a] || (b === 'You') - (a === 'You')).map((n, i) => ({ pos: i + 1, name: n, you: n === 'You', pts: cup.pts[n], was: before.indexOf(n) + 1 }));
    const place = table.findIndex(r => r.you) + 1, bonus = cup.done ? ((ck === 'gp' ? [9000, 6000, 4000, 2600, 1700, 1100, 700, 400] : [6000, 3000, 1500, 500])[place - 1] || 0) : 0;
    d.credits += bonus;
    cupInfo = { table, place, bonus, done: cup.done, race: cup.i, key: ck };
  }
  const prize = Math.round(((stage.gp ? GP_PRIZE : RIVAL_PRIZE)[pos - 1] || 0) * (stage.gp ? 1.4 : 1) * LAPS / 3 * (d.set.ease === 'easy' ? 0.8 : 1)); // a grand prix pays more; easy mode pays 80%
  d.credits += prize; d.stats.runs++; d.stats.time += t;
  Save.store();
  return { race: true, cup: cupInfo, t, pos, rows, newBest, credits: prize };
}

// a raid day: every car's time, a car still out on the course gets a projected time; the totals carry on to the next day
function bankRaid(run, G) {
  const d = Save.d, R = d.raid, tr = run.W.track, len = tr.finishI - tr.startI, all = [run].concat(G.rivals);
  const est = (r) => r.state === 'out' ? null : raidProj(r);
  const ts = all.map(est), ok = ts.filter(t => t != null), best = ok.length ? Math.min.apply(null, ok) : run.t;
  const rows = all.map((r, k) => ({ name: r === run ? 'You' : r.name, you: r === run, t: ts[k] != null ? ts[k] : best + RAID_DNF, dnf: ts[k] == null }));
  rows.sort((a, b) => a.t - b.t); rows.forEach((r, i) => r.pos = i + 1);
  const me = rows.find(r => r.you), out = { raid: true, rows, t: me.t, pos: me.pos, dnf: me.dnf, day: run.W.stage.si + 1, table: rows, done: true, prize: 0, place: me.pos };
  if (!R || R.done || RAID[R.day] !== run.W.stage) return out;
  rows.forEach(r => { R.tot[r.name] = (R.tot[r.name] || 0) + r.t; });
  R.days[R.day] = { t: me.t, pos: me.pos, dnf: me.dnf };
  R.cond = run.cond ? { tyre: run.cond.tyre, susp: run.cond.susp } : null;
  R.day++; R.done = R.day >= RAID.length; R.mid = null;
  out.table = raidTable(R); out.place = out.table.find(r => r.you).pos; out.done = R.done;
  if (R.done) { out.prize = Math.round((RAID_PRIZE[out.place - 1] || 0) * (d.set.ease === 'easy' ? 0.8 : 1)); d.credits += out.prize; R.place = out.place; }
  { const S = d.rstat || (d.rstat = { runs: 0, wins: 0, pods: 0, best: null, days: {} }), id = run.W.stage.id; /* records: best day times, wins, best total */
    if (!me.dnf && (!S.days[id] || me.t < S.days[id])) { S.days[id] = me.t; out.dayBest = true; }
    if (R.done) { S.runs++; if (out.place === 1) S.wins++; if (out.place <= 3) S.pods++; const tot = R.tot.You; if (!S.best || tot < S.best) { S.best = tot; out.totBest = true; } } }
  d.stats.runs++; d.stats.time += me.t; Save.store();
  return out;
}
function raidSnap(run, G) { /* save the day at a refuel stop, so it can go on from here */
  const R = Save.d.raid; if (!R || R.done || RAID[R.day] !== run.W.stage) return;
  const one = (r) => ({ name: r === run ? 'You' : r.name, fi: r.car.fi, t: r.t, pen: r.penalty, stopT: r.stopT || 0, cond: Object.assign({}, r.cond), tyre: r.tyre, nos: r.nos, seen: Object.assign({}, r.svcSeen), state: r.state, finishT: r.finishT, place: r.place, hits: r.hits, called: r.called || 0, cuts: r.cuts || 0 });
  R.mid = { day: R.day, cars: [run].concat(G.rivals).map(one), wx: { kind: WXS.kind, int: WXS.int, tgt: WXS.tgt, wet: WXS.wet, snow: WXS.snow, sand: WXS.sand, fog: WXS.fog, fogT: WXS.fogT, plan: WXS.plan, fc: WXS.fc, fcTo: WXS.fcTo, fcAt: WXS.fcAt }, fin: G.finished };
  Save.store();
}
function raidResume(G, M) { /* put every car back where the day was saved */
  const W = G.W, tr = W.track, P = { x: 0, y: 0, a: 0 };
  M.cars.forEach((m, k) => {
    const r = m.name === 'You' ? G.run : G.rivals.find(x => x.name === m.name); if (!r) return;
    placeCar(W, r.car, m.fi); trackPoint(tr, m.fi, (k - 1.5) * 14, P); r.car.x = P.x; r.car.y = P.y;
    Object.assign(r, { t: m.t, penalty: m.pen, stopT: m.stopT, cond: Object.assign({}, m.cond), tyre: m.tyre, nos: m.nos, svcSeen: Object.assign({}, m.seen), hits: m.hits, _hits: m.hits, called: m.called, cuts: m.cuts, _cutSaid: m.cuts, finishT: m.finishT || 0, place: m.place || 0, ct: null, _cx: null, _cf: null, _ck: {} });
    if (m.state === 'done' || m.state === 'out') r.state = m.state;
    (tr.svc || []).forEach((s, j) => { if (s.i < m.fi) r._ck[j] = 1; });
  });
  Object.assign(WXS, M.wx, { news: null }); initWeather(WXS.kind); G.finished = M.fin || 0;
}
function raidTable(R) { const t = Object.keys(R.tot).map(n => ({ name: n, you: n === 'You', t: R.tot[n] })).sort((a, b) => a.t - b.t); t.forEach((r, i) => r.pos = i + 1); return t; }

// bank a finished run; returns what changed, for the results screen
function bankRun(run) {
  const stage = run.W.stage, c = stage.country, d = Save.d, t = run.finishT;
  const prev = d.best[stage.id] || null;
  const posBefore = rallyPos(c), seasonBefore = seasonBoard();
  const out = { t, prev: prev ? prev.t : null, newBest: !prev || t < prev.t, medal: medalFor(stage, t), pay: [], credits: 0, unlockedNext: false };
  const add = (label, n) => { n = Math.round(n * (d.set.ease === 'easy' ? 0.8 : 1)); if (n > 0) { out.pay.push([label, n]); out.credits += n; } };
  add('Stage finished', 400); // the stages grew by half, and there are upgrades to pay for
  if (run.hits === 0 && run.resets === 0) add('Clean run', 250);
  const paid = d.paidMedal[stage.id] || 0;
  if (out.medal > paid) { add(MEDAL_NAMES[out.medal] + ' medal', MEDAL_PAY[out.medal] - MEDAL_PAY[paid]); d.paidMedal[stage.id] = out.medal; }
  const nextWasOpen = unlocked(stage.ci + 1);
  if (out.newBest) {
    d.best[stage.id] = { t, splits: run.splitT.slice(), medal: Math.max(out.medal, prev ? prev.medal : 0), car: run.car.spec.id };
    if (!G.apWatch) Save.setGhost(stage.id, { data: packGhost(run.rec), car: run.car.spec.id, paint: d.paint[run.car.spec.id] || 0, t });
  } else if (out.medal > prev.medal) prev.medal = out.medal;
  const posAfter = rallyPos(c);
  out.rallyPos = posAfter; out.rallyDone = posAfter > 0; out.rallyJust = posAfter > 0 && posBefore === 0;
  if (posAfter > 0) {
    const paidR = d.paidRally[c.id] || 9;
    if (posAfter < paidR) { add(c.rally + ' P' + posAfter, RALLY_PAY[posAfter - 1] - (paidR <= 8 ? RALLY_PAY[paidR - 1] : 0)); d.paidRally[c.id] = posAfter; }
  }
  out.unlockedNext = !nextWasOpen && stage.ci + 1 < COUNTRIES.length && unlocked(stage.ci + 1);
  const sb = seasonBoard();
  out.champion = sb.complete && sb.pos === 1 && !(seasonBefore.complete && seasonBefore.pos === 1);
  out.seasonDone = sb.complete && !seasonBefore.complete;
  d.credits += out.credits;
  d.stats.runs++; d.stats.dist += run.W.track.length / 7.5 / 1000; d.stats.air += run.airT; d.stats.hits += run.hits; d.stats.time += t;
  Save.store();
  out.board = stageBoard(stage, t);
  out.stagePos = out.board.find(r => r.you).pos;
  return out;
}

