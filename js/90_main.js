'use strict';
// ==== 90_main.js ====
// ---------- game loop ----------
const G = { rivals: [], finished: 0, state: 'boot', W: null, run: null, ghost: null, ghostRec: null, time: 0, attract: false, acc: 0, last: 0, chunkBudget: 2, loadToken: 0, input: { steer: 0, thr: 0, brk: 0, hb: false }, fps: 60 };
const hasUI = typeof UI !== 'undefined';

const FX = {
  land(car, v) { cam.shake = Math.min(1, cam.shake + v / 260); const col = dustCol(G.W, car.surf); for (let k = 0; k < 10; k++) { const a = Math.random() * TAU; spawnP(0, car.x + Math.cos(a) * 8, car.y + Math.sin(a) * 8, 1, Math.cos(a) * 50 + car.vx * 0.2, Math.sin(a) * 50 + car.vy * 0.2, 6, 0.6, 3, 8, col); } Audio2.thud(Math.min(1, v / 160)); if (G.run.car === car && hasUI) UI.haptic(20); },
  jump(car) { Audio2.whoosh(); },
  splash(car, big) { for (let k = 0; k < 26; k++) { const a = Math.random() * TAU, s = 30 + Math.random() * 90; spawnP(1, car.x, car.y, 2, Math.cos(a) * s, Math.sin(a) * s, 80 + Math.random() * 120, 0.7, Math.random() < 0.4 ? 2 : 1, 0, Math.random() < 0.5 ? '#eaf4fa' : cssCol(G.W.theme.water[2])); } Audio2.splash(); },
  knock(run, o, car) {
    const W = run.W, m = W.models[W.om[o]];
    bakeModel(m, m.Nang);
    const a = Math.random() * TAU;
    debris.push({ m, x: W.ox[o], y: W.oy[o], z: 1, vx: car.vx * 0.9 + Math.cos(a) * 40, vy: car.vy * 0.9 + Math.sin(a) * 40, vz: 90 + Math.random() * 80, rot: W.orot[o], w: (Math.random() - 0.5) * 14, life: 2.2 });
    if (debris.length > 24) debris.shift();
    Audio2.knock(); cam.shake = Math.min(1, cam.shake + 0.15);
  },
  crash(car, imp, x, y, mi) {
    cam.shake = Math.min(1, cam.shake + imp / 200);
    const m = mi >= 0 ? G.W.models[mi] : null, leafy = m && /pine|spruce|birch|oak|sitka|cedar|sakura|maple|olive|cypress|acacia|palm|bush|hedge|poplar|bamboo/.test(m.name);
    for (let k = 0; k < 8; k++) { const a = Math.random() * TAU, s = 30 + Math.random() * 70; spawnP(1, x, y, 4 + Math.random() * 8, Math.cos(a) * s, Math.sin(a) * s, 60 + Math.random() * 60, 0.7, 1, 0, leafy ? (m.name.startsWith('sakura') ? '#f5b5cc' : m.name.startsWith('snow') ? '#ffffff' : '#4f8a45') : (k % 2 ? '#f6c62c' : '#d8d8d8')); }
    Audio2.crash(Math.min(1, imp / 180)); if (hasUI) UI.haptic(40);
  },
  beep(n) { if (G.attract || (G.rivals.length && n > 0)) return; Audio2.beep(n); if (hasUI) UI.count(n); },
  split(run, i) { if (G.attract) return; Audio2.chime(); if (hasUI) UI.split(run, i); },
  finish(run) { if (G.attract) return; if (G.esc) { Audio2.finish(); return; } Audio2.finish(); if (hasUI) UI.finish(run); },
  msg(t) { if (hasUI && !G.attract) UI.toast(t); },
};

function loadStage(stageId, carId, paint, opts) {
  opts = opts || {};
  const token = ++G.loadToken; if (G.esc) G.esc.host.quit();
  G.state = 'loading';
  const stage = STAGE_BY_ID[stageId];
  return new Promise((resolve) => {
    const prog = (p, t) => { if (hasUI && !opts.quiet) UI.loading(p, t); };
    prog(0.02, 'Laying out the stage');
    setTimeout(() => {
      if (token !== G.loadToken) return;
      const W = buildWorld(stage);
      let mi = 0;
      const bakeSome = () => {
        if (token !== G.loadToken) return;
        const t0 = performance.now();
        if (View3D.on) mi = W.models.length; /* the new view paints its own scenery */
        while (mi < W.models.length && performance.now() - t0 < 14) { const m = W.models[mi++]; bakeModel(m, m.Nang); }
        prog(0.15 + 0.6 * mi / W.models.length, 'Stacking the scenery');
        if (mi < W.models.length) return setTimeout(bakeSome, 0);
        // free the previous world
        if (G.W && G.W !== W) for (const ch of G.W.chunks.values()) ch.cv.width = 0;
        planWeather(W, !stage.escape && !opts.attract && opts.mode !== 'quali' && opts.mode !== 'drift' && Save.d.set.wxChange !== 0); /* before the rivals pick their tyres */
        G.W = W; G.run = makeRun(W, carId, paint, opts.mode, stage.raid ? raidUp(carId) : undefined); G.run.easy = Save.d.set.ease === 'easy'; G.vsc = 0; G.vscN = 0;
        { const zk = stage.gp && !opts.attract ? 1.15 : 1; if (V.zoomK !== zk) { V.zoomK = zk; window.dispatchEvent(new Event('resize')); } } /* pull the camera back for the big circuits */
        if (stage.gp) { G.run.plan = gpPlan(LAPS); G.run.cmp = G.run.plan.start; G.run.used = { [G.run.cmp]: 1 }; }
        G.attract = !!opts.attract;
        G.finished = 0; G.rivals = opts.attract || opts.mode === 'quali' || opts.mode === 'drift' ? [] : makeRivals(W, G.run, DIFF[Save.d.set.diff == null ? 1 : Save.d.set.diff], opts.grid);
        G.run.nosCap = G.run.nos = opts.attract ? 0 : nitroCap(carId);
        P.n = 0; debris.length = 0; G.acc = 0;
        initWeather(WXS.kind); G.run.tyre = tyreAdvice(W);
        updateCam(G.run, 0.016, true);
        // ground around the start
        const car = G.run.car; let k = 0; const list = [];
        for (let cy = -4; cy <= 4; cy++) for (let cx = -4; cx <= 4; cx++) list.push([Math.floor(car.x / CS) + cx, Math.floor(car.y / CS) + cy]);
        list.sort((a, b) => Math.hypot(a[0] * CS - car.x, a[1] * CS - car.y) - Math.hypot(b[0] * CS - car.x, b[1] * CS - car.y));
        const gen = () => {
          if (token !== G.loadToken) return;
          const t1 = performance.now();
          if (View3D.on) k = list.length;
          while (k < list.length && performance.now() - t1 < 14) { getChunk(W, list[k][0], list[k][1], true); k++; }
          prog(0.75 + 0.25 * k / list.length, 'Painting the ground');
          if (k < list.length) return setTimeout(gen, 0);
          G.ghost = null; G.ghostRec = null;
          if (opts.ghost) { const rec = unpackGhost(opts.ghost.data); if (rec) { G.ghostRec = rec; G.ghost = { x: rec[0] / 2, y: rec[1] / 2, a: rec[2] / 100, model: carModel(opts.ghost.car || carId, opts.ghost.paint || 0) }; } }
          const go = () => { if (token !== G.loadToken) return; G.state = opts.attract ? 'attract' : 'race'; resolve(W); };
          if (opts.attract || !View3D.on) go(); else { prog(0.98, 'Polishing the car'); View3D.warm().then(go, go); }
        };
        gen();
      };
      bakeSome();
    }, 30);
  });
}

/* a grand prix runs at true speed; everywhere else the whole race runs quicker, clock, rivals and all, so it feels as fast as it should */
function gamePace() { const st = G.W && G.W.stage; return !st || st.gp || G.attract || !G.run || G.run.state === 'count' ? 1 : clamp(+Save.d.set.pace || 1.5, 1, 2); }
function stepGame(dt) {
  const run = G.run;
  G.time += dt;
  G.acc += Math.min(dt, 0.1);
  const inp = G.input, car0 = run.car;
  // the physics runs in fixed steps; the picture shows a blend of the last two steps so it never stutters against the screen's own rhythm
  unblendCar(car0); for (const r of G.rivals) unblendCar(r.car);
  while (G.acc >= DT) {
    G.acc -= DT;
    for (const c of [car0].concat(G.rivals.map(r => r.car))) { c._px = c.x; c._py = c.y; c._pa = c.a; }
    if (G.attract || G.auto) { const pit = G.attract ? null : pitLane(run, Save.d.set.botPit || 'smart'), wait = !G.attract && pitExit(run, [run].concat(G.rivals)); if (G.esc) run.lane = G.esc.host.lane(run); botDrive(run, G.auto || 0.8, inp); if (wait) { inp.thr = 0; inp.brk = 1; } if (G.esc) G.esc.host.drive(run, inp); inp.nos = !G.attract && !run.pitNear && botNitro(run); if (!G.attract) nurse(run, inp); pitBrake(run, pit, inp); } else if (hasUI) { UI.readInput(inp); softenSteer(run, inp); }
    if (!G.attract) { stepWeather(run, DT); condStep(run, inp); }
    if (G.attract && run.state === 'count') run.count = Math.min(run.count, 0.5);
    // pushing against something and going nowhere for three seconds: back on the road
    run.jam = !G.auto && run.state === 'run' && inp.thr > 0 && run.car.speed < 12 ? (run.jam || 0) + 1 : 0;
    if (run.jam > 360) { resetCar(run, 0); run.jam = 0; FX.msg('Back on the road'); }
    if (run.W.track.raid && !G.attract && run.state === 'run') (run.W.track.svc || []).forEach((s, j) => { const _ck = run._ck || (run._ck = {}); if (!_ck[j] && run.car.fi > s.i + (s.n || 1) * 12 + 10) { _ck[j] = 1; raidSnap(run, G); FX.msg('Progress saved'); } });
    const was = run.state;
    boostCar(run, inp, G.rivals.length ? [run].concat(G.rivals) : null); if (run.boosting && !run._wb) Audio2.whoosh(); run._wb = run.boosting;
    stepRun(run, inp, FX);
    if (G.rivals.length) { if (was === 'run' && run.state === 'done') run.place = run.place || ++G.finished; stepRivals(G, FX); for (const r of [run].concat(G.rivals)) markGaps(r, run.t); }
    if (G.esc) G.esc.host.step(DT);
    if (G.auto && !G.attract) unstick(run); // alone on the track too: qualifying, rally stages, drift
    // bot mode: if the robot stays wedged for 3 seconds, put it back on the road
    if (G.auto && !G.attract && run.state === 'run' && !(run.svcT > 0) && run.car.speed < 4) { run.botStuck = (run.botStuck || 0) + 1; if (run.botStuck > 360) { resetCar(run, 0); run.botStuck = 0; } } else run.botStuck = 0;
    if (G.attract && run.state === 'done' && run.doneT > 2.5) { G.run = makeRun(G.W, run.car.spec.id, 0); debris.length = 0; return; }
  }
  if (G.ghostRec && run.state !== 'count') {
    const f = (run.t * 10), i = Math.floor(f) * 3, r = G.ghostRec;
    if (i + 5 < r.length) { const t = f - Math.floor(f); G.ghost.x = lerp(r[i], r[i + 3], t) / 2; G.ghost.y = lerp(r[i + 1], r[i + 4], t) / 2; G.ghost.a = r[i + 2] / 100 + angDiff(r[i + 5] / 100, r[i + 2] / 100) * t; }
  }
  if (G.run === run) { const al = G.acc / DT; blendCar(car0, al); for (const r of G.rivals) blendCar(r.car, al); }
  carEffects(G, dt);
  for (const r of G.rivals) carEffects({ W: G.W, run: r }, dt);
  stepParticles(dt); stepDebris(dt);
  updateCam(run, dt, false);
  Audio2.update(run, dt, G);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (Speedway.on) { G.last = now; return; } // the oval has its own loop
  if (G.film) return; // the trailer tool draws each picture itself (test/film.js)
  const dt = Math.min(0.1, (now - G.last) / 1000 || 0.016); G.last = now;
  G.fps += (1 / Math.max(dt, 0.001) - G.fps) * 0.05;
  if (!G.W || !G.run) { if (hasUI) UI.hud(G, dt); return; }
  // a list is open on a phone: hold the scene behind it still, so that scrolling gets the whole machine
  if (hasUI && UI.list && UI.isTouch() && (G.state === 'attract' || G.state === 'paused')) {
    const k = V.cv.width + 'x' + V.cv.height; if (G.stillW !== G.W || G.stillK !== k) { G.stillW = G.W; G.stillK = k; G.still = 0; }
    if ((G.still = (G.still || 0) + 1) > 3) { UI.hud(G, dt); return; }
  }
  if ((G.state === 'race' && !G.apCatch) || G.state === 'attract') stepGame(dt * gamePace());
  else if (G.state === 'paused') { /* frozen frame */ }
  // a slow phone drops the shadow pass by itself
  if (G.state === 'race' && V.quality > 0) { G.slowT = G.fps < 38 ? (G.slowT || 0) + dt : 0; if (G.slowT > 4) { V.quality = 0; G.slowT = 0; } }
  renderFrame(G, dt);
  if (hasUI) UI.hud(G, dt);
}

function boot() {
  V.cv = document.getElementById('game');
  const rs = () => { const r = V.cv.parentElement.getBoundingClientRect(); resizeView(Math.max(200, r.width), Math.max(200, r.height), Math.min(3, window.devicePixelRatio || 1)); if (hasUI) UI.resize(); };
  window.addEventListener('resize', rs); rs();
  if (window.ResizeObserver) new ResizeObserver(rs).observe(V.cv.parentElement);
  if (hasUI) UI.boot();
  requestAnimationFrame(frame);
}
if (!location.hash.startsWith('#gallery')) boot();

// hooks for the test scripts
window.__dbg = {
  G,
  tick(dt) { if (G.W && G.run) { if (G.state === 'race' || G.state === 'attract') stepGame(dt); renderFrame(G, dt); } if (hasUI) UI.hud(G, dt); }, load: (s, c, p, o) => loadStage(s, c || 'pikku', p || 0, o),
  sim(sec, bot) { const run = G.run, inp = G.input; const n = Math.round(sec * 120); for (let i = 0; i < n; i++) { if (bot !== false) botDrive(run, bot || 0.9, inp); if (run.state === 'count') run.count = 0; stepRun(run, inp, FX); if (i % 2 === 0) { carEffects(G, 1 / 60); stepParticles(1 / 60); stepDebris(1 / 60); updateCam(run, 1 / 60, false); } } },
  // a clumsy player: on/off steering and pedals, late reactions, for difficulty checks
  digital(stageId, carId, skill, lag) {
    const run = makeRun(buildWorld(STAGE_BY_ID[stageId]), carId || 'pikku', 0), b = { steer: 0, thr: 0, brk: 0, hb: false }, inp = { steer: 0, thr: 0, brk: 0, hb: false }, q = [];
    let n = 0, stuck = 0; run.botLag = lag / 120;
    while (run.state !== 'done' && n < 120 * 300) {
      botDrive(run, skill, b); const dith = 0.12 + 0.88 * Math.abs(((n / 18) % 1) * 2 - 1); q.push([Math.abs(b.steer) > dith ? sign(b.steer) : 0, b.brk > 0.3 ? 1 : 0]); // taps at about 7 a second
      const o = q.length > lag ? q.shift() : [0, 0];
      inp.steer = o[0]; inp.brk = o[1]; inp.thr = o[1] ? 0 : 1; inp.hb = false; softenSteer(run, inp);
      stepRun(run, inp, null); n++;
      if (run.state === 'run' && run.car.speed < 4) { if (++stuck > 360) { resetCar(run, 0); stuck = 0; } } else stuck = 0;
    }
    return { t: run.finishT, par: PARS[stageId], ratio: +(run.finishT / PARS[stageId]).toFixed(2), hits: run.hits, resets: run.resets, done: run.state === 'done' };
  },
  botTime, botDrive, stepRun, STAGES, CARS, cam, V,
  prof: { render: () => renderFrame(G, 0.016), step: () => { for (let i = 0; i < 2; i++) stepRun(G.run, G.input, FX); }, hud: () => UI.hud(G, 0.016) },
};

