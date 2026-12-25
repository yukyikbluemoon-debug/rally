'use strict';
// Dustline 500: a banked oval seen from behind the car. It has its own screen, camera, physics and loop; it shares only the credits and settings.
const Speedway = (() => {
  const W = 18, G0 = 9.8, N_CARS = 16, HALF = 2.4;
  const PRIZE = { 5: [6000, 3600, 2400, 1500, 900, 600, 400, 300], 10: [13000, 8000, 5200, 3200, 2000, 1300, 900, 600], 20: [30000, 18000, 12000, 7500, 4500, 3000, 2000, 1500] };
  const UPS = [
    { id: 'e', en: 'Engine', th: 'เครื่องยนต์', den: 'A little more top speed', dth: 'ความเร็วปลายเพิ่มขึ้นเล็กน้อย' },
    { id: 'a', en: 'Aero', th: 'แอโร', den: 'The slipstream carries you for longer when you pull out', dth: 'แรงส่งจากลมดูดค้างนานขึ้นตอนเบี่ยงออกแซง' },
    { id: 's', en: 'Suspension', th: 'ช่วงล่าง', den: 'Drifts up the banking less, and the tyres last longer', dth: 'ไหลขึ้นหากำแพงน้อยลง และยางทนขึ้น' },
    { id: 'p', en: 'Pit crew', th: 'ทีมพิต', den: 'Shorter pit stops', dth: 'จอดพิตสั้นลง' },
  ], UP_COST = [3000, 7000, 15000];
  const ups = () => { const b = Save.d.speedway || (Save.d.speedway = {}); return b.up || (b.up = {}); };
  function buyUp(id) { const u = ups(), n = u[id] || 0; if (n >= 3 || Save.d.credits < UP_COST[n]) return 0; Save.d.credits -= UP_COST[n]; u[id] = n + 1; Save.store(); return UP_COST[n]; }
  const T = (en, th) => ((Save.d.set.lang || DEFAULT_LANG) === 'th' ? th : en);
  const cl = (x, a, b) => (x < a ? a : x > b ? b : x);

  // ----- the track: distances are along the inner edge; u runs from there up the banking to the wall -----
  const TR = (() => {
    const R = 250, Lf = 520, Rk = 200, tA = 155 * Math.PI / 180, kA = 50 * Math.PI / 180, D = Math.PI / 180;
    const back = 2 * Lf * Math.cos(25 * D) + 2 * Rk * Math.sin(25 * D) - 2 * R * Math.sin(25 * D);
    const seg = [[Lf, 0, 4], [R * tA, 1 / R, 31], [back, 0, 4], [R * tA, 1 / R, 31], [Lf, 0, 4], [Rk * kA, 1 / Rk, 18]];
    const L = seg.reduce((a, q) => a + q[0], 0), n = Math.round(L / 4), st = L / n;
    const k = new Float32Array(n), b0 = new Float32Array(n), b = new Float32Array(n), x = new Float32Array(n + 1), z = new Float32Array(n + 1), th = new Float32Array(n + 1);
    let px = 0, pz = 0, a = 0;
    for (let i = 0; i < n; i++) {
      let s = (i + 0.5) * st, j = 0; while (j < 5 && s > seg[j][0]) s -= seg[j++][0];
      k[i] = seg[j][1]; b0[i] = seg[j][2] * D;
      x[i] = px; z[i] = pz; th[i] = a;
      a -= k[i] * st; px += Math.sin(a + k[i] * st / 2) * st; pz += Math.cos(a + k[i] * st / 2) * st;
    }
    for (let i = 0; i <= n; i++) { const f = i / n; x[i === n ? n : i] = (i === n ? px : x[i]) - px * f; z[i] = (i === n ? pz : z[i]) - pz * f; } /* close the last few centimetres */
    th[n] = a;
    for (let i = 0; i < n; i++) { let q = 0; for (let m = -14; m <= 14; m++) q += b0[(i + m + n) % n]; b[i] = q / 29; }
    return { L, n, st, k, b, x, z, th, gap: Math.hypot(px, pz), pitIn: L - Rk * kA - 160, pitOut: L + 180, front: Lf, t1: Lf + R * tA, t2: Lf + R * tA + back };
  })();
  const mod = (s) => ((s % TR.L) + TR.L) % TR.L;
  const at = (arr, s) => arr[Math.min(TR.n - 1, mod(s) / TR.st | 0)];
  const bankAt = (s) => { const q = mod(s) / TR.st, i = q | 0, f = q - i; return TR.b[i % TR.n] * (1 - f) + TR.b[(i + 1) % TR.n] * f; };
  const _p = [0, 0, 0];
  function P(s, u, up, o) { // a point on the track: along, across, and standing off the surface
    const q = mod(s) / TR.st, i = Math.min(TR.n - 1, q | 0), f = q - i, b = u > 0 || up ? bankAt(s) : 0, B = u > 0 ? b : 0, a = TR.th[i] + (TR.th[i + 1] - TR.th[i]) * f;
    const off = u * Math.cos(B) - (up || 0) * Math.sin(B); o = o || [0, 0, 0];
    o[0] = TR.x[i] + (TR.x[i + 1] - TR.x[i]) * f + Math.cos(a) * off; o[1] = u * Math.sin(B) + (up || 0) * Math.cos(B); o[2] = TR.z[i] + (TR.z[i + 1] - TR.z[i]) * f - Math.sin(a) * off;
    return o;
  }
  function F(s, u, y) { const b = bankAt(s), o = P(s, W, 0), i = Math.min(TR.n - 1, mod(s) / TR.st | 0), a = TR.th[i]; o[0] += Math.cos(a) * u; o[2] -= Math.sin(a) * u; o[1] = W * Math.sin(b) + y; return o; } // beyond the wall

  // ----- cars -----
  const COL = [[255, 90, 31], [73, 184, 216], [232, 196, 58], [236, 236, 236], [200, 52, 60], [70, 110, 210], [70, 170, 90], [160, 80, 180], [240, 140, 40], [40, 48, 62], [120, 200, 60], [230, 110, 160], [150, 110, 70], [30, 150, 150], [180, 190, 205], [120, 30, 40]];
  const NAMES = ['You', 'Moretti', 'Virtanen', 'Sato', 'Walker', 'Dupont', 'Silva', 'Okafor', 'Larsen', 'Novak', 'Hayes', 'Chaiwat', 'Romero', 'Fischer', 'Boone', 'Tanaka'];
  function newRace(laps, up) {
    const speeds = []; for (let i = 0; i < N_CARS - 1; i++) speeds.push(PACE.lo + (PACE.hi - PACE.lo) * i / (N_CARS - 2)); speeds.sort(() => Math.random() - 0.5); /* some rivals are quick, some are slow */
    const cars = [], easy = Save.d.set.ease === 'easy', order = []; for (let i = 1; i < N_CARS; i++) order.push(i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
    order.splice(11, 0, 0); /* you start twelfth */
    order.forEach((id, g) => { cars[id] = { id, name: NAMES[id], col: COL[id], s: -20 - (g >> 1) * 10 - (g & 1) * 4, u: g & 1 ? 11 : 5, v: 45, du: 0, st: 0, fuel: 1, tyre: 0, dmg: 0, pit: 0, req: false, box: 0, stops: 0, spin: 0, yaw: 0, draft: 0,
      lane: g & 1 ? 11 : 5, think: 1 + Math.random() * 3, pace: id ? speeds[id - 1] - (easy ? 0.014 : 0) : PACE.me, up: id ? NONE : Object.assign({ e: 0, a: 0, s: 0, p: 0 }, up || ups()), fin: 0, at: 0.13 + Math.random() * 0.12 }; });
    return { laps, cars, me: cars[0], t: 0, bot: false, state: 'count', cd: 3, over: 0, lapT: 0, bestLap: 0, last: 0, pos: 12 };
  }
  const BOT = { pace: 1.021, think: 2, top: 12 }; /* your robot looks for a gap more often than the rivals do */
  const NONE = { e: 0, a: 0, s: 0, p: 0 }, PACE = { lo: 0.976, hi: 1.024, me: 1.004 };
  const LANES = [2.5, 6.5, 10.5, 14.5];
  const gapTo = (a, b) => b.s - a.s; /* race distance; lapped cars are handled with the wrap below */
  const near = (a, b) => { let g = mod(b.s - a.s); if (g > TR.L / 2) g -= TR.L; return g; };
  function gripA(c, b) { const mu = 0.98 - 0.32 * Math.pow(c.tyre, 1.4) - 0.1 * c.dmg, t = Math.tan(c.u > 0 ? b : 0); return G0 * (t + mu) / (1 - mu * t); }
  function drive(r, c, o) { // the robot driver, for rivals and for you
    let ahead = null, ag = 1e9;
    for (const q of r.cars) { if (q === c || q.pit > 1) continue; const g = near(c, q); if (g > 0 && g < ag && Math.abs(q.u - c.u) < 2.7) { ag = g; ahead = q; } }
    c.think -= r.dt;
    const blocked = ahead && ((ag < 11 && ahead.v < c.v + 0.4) || (ag < 60 && ahead.v < c.v - 5));
    if (c.think <= 0 || (blocked && c.think < (c.id ? 1.6 : 9))) {
      c.think = c.id ? 2.2 + Math.random() * 2.4 : BOT.think + Math.random() * 0.5; let best = 1e9, bl = c.lane;
      for (const l of LANES) {
        if (!c.id && l > BOT.top) continue; /* your robot stays off the wall */
        let cost = Math.abs(l - c.u) * 0.25 + l * 0.16 + Math.random() * 1.2;
        for (const q of r.cars) { if (q === c || q.pit > 1 || Math.abs(q.u - l) > 2.6) continue; const g = near(c, q);
          if (g > -8 && g < 9) cost += 9; else if (g >= 9 && g < 45) cost += q.v < c.v - 1 ? 5 : -1.6; } /* a tow is worth having, a slow car is not */
        if (cost < best) { best = cost; bl = l; }
      }
      c.lane = bl;
    }
    let st = cl((c.lane - c.u) * 0.32 - c.push * 0.09, -1, 1);
    for (const q of r.cars) if (q !== c && q.pit < 2 && Math.abs(near(c, q)) < 6.2) { const d = q.u - c.u; if (Math.abs(d) < 3.1 && d * st > 0) st = -0.25 * Math.sign(d); }
    o.st = st; o.brk = 0;
    const s = mod(c.s), b = bankAt(s + 30), k = Math.max(at(TR.k, s), at(TR.k, s + 70)); let lim = 1e9;
    if (k) lim = Math.sqrt(G0 * ((m => (Math.tan(at(TR.b, s + 90)) + m) / (1 - m * Math.tan(at(TR.b, s + 90))))(0.98 - 0.32 * Math.pow(c.tyre, 1.4) - 0.1 * c.dmg)) / k * 1.03);
    if (ahead && ag < 6.4) lim = Math.min(lim, ahead.v - 0.3); else if (ahead && ahead.v < c.v - 6 && ag < (c.v - ahead.v) * 1.6) lim = Math.min(lim, ahead.v + 2);
    if (c.v > lim + 1.5) o.brk = 1; o.lift = c.v > lim;
    const left = r.laps - c.s / TR.L; /* laps still to run */
    if (!c.pit && !c.req && left > 1.1 && (c.fuel < Math.min(c.at, left / 8.5) || c.tyre > 0.86 || c.dmg > 0.6)) c.req = true;
  }
  const O = { st: 0, brk: 0, lift: false };
  function stepCar(r, c, inp, dt) {
    const s = mod(c.s), b = bankAt(s), k0 = at(TR.k, s), off = Math.max(c.u, 0) * Math.cos(b), k = k0 / (1 + off * k0);
    const need = c.v * c.v * k, have = gripA(c, b), slip = Math.max(0, need - have);
    c.push = (1.1 * Math.min(1, need / 30) + slip * 0.42) * (1 - 0.12 * c.up.s); /* the bend carries the car up the hill, a little always and a lot past the grip */
    c.slip = slip;
    let best = 0; for (const q of r.cars) { if (q === c || q.pit > 1) continue; const g = near(c, q), d = Math.abs(q.u - c.u); if (g > 4 && g < 42 && d < 2.5) best = Math.max(best, (1 - g / 48) * (1 - d / 5)); }
    c.draft += best > c.draft ? (best - c.draft) * Math.min(1, dt * 2.5) : -Math.min(c.draft - best, dt / (2.6 + 0.6 * c.up.a)); /* the run it gave you lasts a few seconds after you pull out */
    let top = (85 + 5.5 * c.draft - 9 * c.dmg - 2.5 * c.tyre) * (c.id || !r.bot ? c.pace : BOT.pace) * (1 + 0.003 * c.up.e), st = inp.st, brk = inp.brk;
    if (c.u < 0 && c.pit < 2) top = Math.min(top, 72);
    if (c.fuel <= 0) { top = 30; if (!c.pit) c.req = true; }
    if (c.fin) top = 55;
    if (c.req && !c.pit && s > TR.pitIn - 380 && s < TR.pitIn) { st = cl((1 - c.u) * 0.4, -1, 1); if (s > TR.pitIn - 130) brk = c.v > 45 ? 1 : 0; }
    if (c.req && !c.pit && s >= TR.pitIn && s < TR.pitIn + 60) { c.pit = 2; c.req = false; c.boxS = c.s - (s - TR.L) - 70 + c.id * 9; }
    if (c.pit) {
      const lane = c.pit === 4 && c.s > c.boxS + 40 ? (c.s % TR.L > TR.pitOut - TR.L - 40 && c.s % TR.L < 400 ? 3 : -7) : c.boxS - c.s < 25 && c.pit === 2 ? -10 : -7;
      top = 32; st = cl((lane - c.u) * 0.5, -1, 1); brk = c.v > 33 ? 1 : 0;
      if (c.pit === 2) { const d = c.boxS - c.s; if (c.v * c.v / 46 > d) brk = 1; if (d < 1 || (d < 6 && c.v < 2)) { c.pit = 3; c.box = 6 - 0.7 * c.up.p + c.dmg * 3; c.box0 = c.box; c.v = 0; } }
      else if (c.pit === 3) { c.v = 0; c.box -= dt; c.fuel = Math.min(1, c.fuel + dt / 3.5); if (c.box <= 0) { c.fuel = 1; c.tyre = 0; c.dmg = 0; c.stops++; c.pit = 4; } c.st = 0; c.yaw *= 0.9; const f = 1 - c.box / c.box0; if (r.fx && ((f > 0.17 && f < 0.44) || (f > 0.58 && f < 0.88)) && Math.random() < 0.25) sparks(r, c.s + (Math.random() < 0.5 ? 1.6 : -1.5), c.u + (f < 0.5 ? 1.35 : -1.35), 0.4, 0, 2, f < 0.5 ? 1 : -1, 2.5); /* the wheel guns */ if (c.pit === 4) puff(r, c.s - 2, c.u, 2, 6, '#d5d8de'); return; }
      else if (c.s >= c.boxS && mod(c.s) > TR.pitOut - TR.L && mod(c.s) < TR.front) { c.pit = 0; c.lane = 4; c.think = 3; }
    }
    if (c.spin > 0) { c.spin -= dt; c.v = Math.max(18, c.v - 26 * dt); c.yaw += 5 * dt * c.sd; st = 0; if (Math.random() < 0.6) puff(r, c.s, c.u, c.v, 1, '#d5d8de'); }
    else c.yaw += (Math.atan2(c.du, Math.max(c.v, 12)) * 1.5 + c.st * 0.05 - c.yaw) * Math.min(1, dt * 7);
    c.kst = st; c.brk = brk;
    c.st += (st - c.st) * Math.min(1, dt * 7);
    const acc = brk ? -26 : inp.lift && !c.pit ? -4 : cl((top - c.v) * (c.v > top ? 0.5 : 0.16) + (c.v < top - 0.3 && c.v > 50 ? 2.4 * c.draft : 0), -14, 9.5);
    c.v = Math.max(0, c.v + (acc - Math.abs(c.st) * 0.9 - slip * 0.25) * dt);
    c.du += (c.st * 9.5 * cl(c.v / 25, 0, 1) + c.push - c.du) * Math.min(1, dt * 6);
    c.u += c.du * dt;
    if (c.u > W - 1.2) { const h = Math.max(0, c.du); c.u = W - 1.2; c.dmg = Math.min(1, c.dmg + h * 0.012 * (c.id ? 0.4 : 1)); c.v -= (h > 2 ? h * 0.5 : 0) + 7 * dt; c.du = -h * 0.25; c.wall = 0.25; if (c.v > 15) { sparks(r, c.s, W - 0.35, 0.35, c.v, h > 2 ? 22 : 2, -1, h > 2 ? 7 : 4); if (h > 3) { bits(r, c, 5); puff(r, c.s, c.u, c.v, 4, '#8a8d96'); } } }
    const lo = c.pit ? -11 : -4; if (c.u < lo) { c.u = lo; c.du = Math.max(0, c.du); }
    c.wall = Math.max(0, (c.wall || 0) - dt);
    const d = c.v * dt / (1 + off * k0); c.s += d;
    if (!c.fin) { c.fuel = Math.max(0, c.fuel - d / TR.L / 8.5 * (1 - 0.1 * c.draft)); c.tyre = Math.min(1, c.tyre + d / TR.L / 11 * (1 + slip * 0.05) * (1 - 0.08 * c.up.s)); }
  }
  // sparks, smoke and bits of bodywork, in track coordinates; only the race on screen has them (r.fx)
  const FIRE = [['#fff0a0', '#ffd23f', '#ff9a1f', '#ff5a1f', '#c22a12'], ['#ffd23f', '#ff9a1f', '#ff5a1f', '#e0321a', '#8f1c10']];
  function sparks(r, s, u, h, v, n, side, hot) {
    if (!r.fx || Math.abs(near(r.me, { s })) > 170) return;
    for (let i = 0; i < n && r.fx.length < 240; i++) r.fx.push({ k: 0, c: FIRE[Math.random() * 2 | 0], s: s + (Math.random() - 0.5) * 1.6, u, h: h + Math.random() * 0.5, vs: v * (0.55 + Math.random() * 0.4), vu: side * (1 + Math.random() * 5) + (side ? 0 : (Math.random() - 0.5) * 9), vh: 1 + Math.random() * (hot || 4.5), t: 0, life: 0.3 + Math.random() * 0.5 });
  }
  function puff(r, s, u, v, n, col) { if (!r.fx || Math.abs(near(r.me, { s })) > 170) return; for (let i = 0; i < n && r.fx.length < 240; i++) r.fx.push({ k: 1, c: col, s: s + (Math.random() - 0.5) * 2, u: u + (Math.random() - 0.5) * 1.6, h: 0.3, vs: v * 0.35, vu: (Math.random() - 0.5) * 2, vh: 0.8 + Math.random(), t: 0, life: 0.7 + Math.random() * 0.6 }); }
  function bits(r, c, n) { if (!r.fx || Math.abs(near(r.me, c)) > 170) return; for (let i = 0; i < n && r.fx.length < 240; i++) r.fx.push({ k: 2, c: css(c.col, 0.7 + Math.random() * 0.3), s: c.s, u: c.u, h: 0.7, vs: c.v * (0.5 + Math.random() * 0.4), vu: (Math.random() - 0.5) * 10, vh: 2 + Math.random() * 5, t: 0, life: 0.8 + Math.random() * 0.6 }); }
  function stepFx(r, dt) { const a = r.fx; let n = 0; for (const p of a) { p.t += dt; if (p.t >= p.life) continue; p.s += p.vs * dt; p.u += p.vu * dt; if (p.k !== 1) p.vh -= 14 * dt; p.h += p.vh * dt; if (p.h < 0.03) { p.h = 0.03; p.vh *= -0.4; p.vs *= 0.8; } a[n++] = p; } a.length = n; }
  function touchCars(r) {
    const cs = r.cars;
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j]; if (a.pit > 1 || b.pit > 1) continue;
      const g = near(a, b), d = b.u - a.u; if (Math.abs(g) > 5 || Math.abs(d) > 2.3) continue;
      const back = g > 0 ? a : b, front = back === a ? b : a, dv = back.v - front.v;
      if (Math.abs(g) > 3.6 && Math.abs(d) < 1.9) { /* nose to tail */
        if (dv > 0) { const m = (back.v + front.v) / 2; back.v = m - 0.4; front.v = m + 0.4; if (dv > 1.2) sparks(r, front.s - 2.4, (a.u + b.u) / 2, 0.5, m, Math.min(26, 3 + dv * 2 | 0), 0, 6);
          if (dv > 4) { bits(r, front, 5); puff(r, front.s - 2, front.u, m, 4, '#8a8d96'); for (const c of [a, b]) c.dmg = Math.min(1, c.dmg + dv * 0.01); r.bump = 1; }
          if (dv > 15) { const c = Math.random() < 0.5 ? a : b; if (c.spin <= 0) { c.spin = 1.3; c.sd = Math.random() < 0.5 ? -1 : 1; } } }
        const e = (5 - Math.abs(g)) * 0.5; back.s -= e; front.s += e * 0.2;
      } else { const e = (2.3 - Math.abs(d)) * 0.5 * (d >= 0 ? 1 : -1); a.u -= e; b.u += e; const m = (a.du + b.du) / 2; a.du = m - e; b.du = m + e; a.v -= 0.02; b.v -= 0.02; if (Math.random() < 0.5) sparks(r, b.s - g / 2, (a.u + b.u) / 2, 0.55, (a.v + b.v) / 2, e > 0.3 || e < -0.3 ? 6 : 2, 0); if (a.id === 0 || b.id === 0) r.bump = 0.5; }
    }
  }
  function standing(r) { return r.cars.slice().sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.s - a.s)); }
  function step(r, inp, dt) {
    r.dt = dt;
    if (r.state === 'count') { r.cd -= dt; if (r.cd <= 0) r.state = 'run'; for (const c of r.cars) { c.push = 0; c.s += 0; } return; }
    r.t += dt; r.bump = Math.max(0, (r.bump || 0) - dt * 4);
    for (const c of r.cars) {
      const l0 = Math.floor(c.s / TR.L);
      if (c.id || r.bot || c.fin) { c.push = c.push || 0; drive(r, c, O); stepCar(r, c, O, dt); } else { O.st = inp.st; O.brk = inp.brk; O.lift = false; stepCar(r, c, O, dt); }
      if (Math.floor(c.s / TR.L) > l0 && c.s > TR.L * 0.5) {
        if (!c.id && !c.fin) { r.last = r.t - r.lapT; r.lapT = r.t; if (!r.bestLap || r.last < r.bestLap) r.bestLap = r.last; r.newLap = 1; }
        if (!c.fin && c.s >= r.laps * TR.L) c.fin = r.t - (c.s - r.laps * TR.L) / Math.max(c.v, 10);
      }
    }
    touchCars(r);
    const o = standing(r); r.pos = o.indexOf(r.me) + 1; r.order = o;
    if (r.me.fin) { r.over += dt; if (r.over > 3 && r.state === 'run') r.state = 'done'; }
  }

  // ----- drawing: a small picture made of flat polygons, blown up into pixels -----
  let cv, cx, VW = 270, VH = 480; const cam = { x: 0, y: 0, z: 0, fx: 0, fz: 1, foc: 250, hor: 170, u: 9 };
  const cA = [], cB = []; for (let i = 0; i < 12; i++) { cA.push([0, 0, 0]); cB.push([0, 0, 0]); }
  function poly(col, a, b, c, d) {
    let n = 0; const src = d ? 4 : 3;
    for (let i = 0; i < src; i++) { const p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d, x = p[0] - cam.x, z = p[2] - cam.z, q = cA[i]; q[0] = x * cam.fz - z * cam.fx; q[1] = p[1] - cam.y; q[2] = x * cam.fx + z * cam.fz; }
    for (let i = 0; i < src; i++) { const p = cA[i], q = cA[(i + 1) % src];
      if (p[2] > 0.8) { const o = cB[n++]; o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; }
      if ((p[2] > 0.8) !== (q[2] > 0.8)) { const k = (0.8 - p[2]) / (q[2] - p[2]), o = cB[n++]; o[0] = p[0] + (q[0] - p[0]) * k; o[1] = p[1] + (q[1] - p[1]) * k; o[2] = 0.8; } }
    if (n < 3) return;
    let l = 1e9, r = -1e9; for (let i = 0; i < n; i++) { const o = cB[i]; o[0] = VW / 2 + cam.foc * o[0] / o[2]; o[1] = cam.hor - cam.foc * o[1] / o[2]; if (o[0] < l) l = o[0]; if (o[0] > r) r = o[0]; }
    if (r < 0 || l > VW) return;
    cx.fillStyle = col; cx.beginPath(); cx.moveTo(cB[0][0], cB[0][1]); for (let i = 1; i < n; i++) cx.lineTo(cB[i][0], cB[i][1]); cx.fill();
  }
  const css = (c, k) => 'rgb(' + (c[0] * k | 0) + ',' + (c[1] * k | 0) + ',' + (c[2] * k | 0) + ')';
  const CROWD = ['#ff5a1f', '#49b8d8', '#e8c43a', '#f0f0f0', '#b450a0', '#3f6fd0', '#e8e4da'];
  const strip = (s, e, u0, u1, col) => poly(col, P(s, u0, 0), P(s, u1, 0), P(e, u1, 0), P(e, u0, 0));
  function drawCrew(c, ahead) { // five of the crew: they run in, jack the car up, change the right side, run round and change the left, while one fuels it
    const suit = c.col[0] + c.col[1] + c.col[2] > 560 ? [40, 62, 120] : [240, 240, 236], f = 1 - c.box / c.box0, T = performance.now() / 1000, q = (u, d, h) => P(c.s + d, c.u + u, h), mix = (a, b, k) => a + (b - a) * cl(k, 0, 1);
    const box = (u, d, hu, hs, h0, h1, col) => { const L = u - hu, R = u + hu, k = d - hs, e = d + hs;
      poly(css(col, 0.7), q(L, k, h0), q(L, e, h0), q(L, e, h1), q(L, k, h1)); poly(css(col, 0.6), q(R, k, h0), q(R, e, h0), q(R, e, h1), q(R, k, h1)); poly(css(col, 1), q(L, k, h1), q(R, k, h1), q(R, e, h1), q(L, e, h1)); poly(css(col, 0.84), q(L, k, h0), q(R, k, h0), q(R, k, h1), q(L, k, h1)); };
    const man = (u, d, low, busy, carry, ph) => { if ((d > 1.9) !== ahead) return;
      const run = !busy, b = run ? Math.abs(Math.sin(T * 11 + ph)) * 0.12 : 0, w = run ? Math.sin(T * 11 + ph) * 0.22 : 0, y = (low ? 0.42 : 0.78) + b, in1 = u > 0 ? -1 : 1, arm = busy ? 0.5 + Math.sin(T * 24 + ph) * 0.06 : 0.12;
      poly('rgba(10,12,18,.4)', q(u - 0.4, d - 0.35, 0.02), q(u + 0.45, d - 0.35, 0.02), q(u + 0.45, d + 0.35, 0.02), q(u - 0.4, d + 0.35, 0.02));
      box(u - 0.14, d + w, 0.11, 0.13, 0, y, [40, 42, 52]); box(u + 0.14, d - w, 0.11, 0.13, 0, y, [40, 42, 52]);
      box(u, d, 0.29, 0.18, y, y + 0.66, suit); box(u, d - 0.19, 0.1, 0.01, y + 0.02, y + 0.64, c.col);
      box(u + in1 * arm, d, 0.26, 0.09, y + 0.34, y + 0.5, suit); box(u, d, 0.17, 0.17, y + 0.68, y + 1.02, c.col); box(u, d + 0.02, 0.18, 0.18, y + 0.8, y + 0.9, [30, 34, 44]);
      if (carry === 1) box(u + in1 * 0.55, d, 0.15, 0.36, y - 0.1, y + 0.6, [24, 24, 28]);
      if (carry === 2) { box(u + in1 * 0.2, d + 0.35, 0.2, 0.3, y + 0.35, y + 0.95, [215, 40, 34]); box(u + in1 * 0.2, d + 0.72, 0.07, 0.14, y + 0.35, y + 0.5, [230, 200, 60]); } };
    const side = (d0, ph) => { /* one tyre changer: from the wall, to the right side, round the back, to the left side, and away */
      if (f < 0.14) man(mix(-3.4, 2, f / 0.14), mix(-4.4, d0, f / 0.14), false, false, 1, ph); else if (f < 0.46) man(2, d0, true, true, f < 0.3 ? 0 : 1, ph);
      else if (f < 0.56) { const k = (f - 0.46) / 0.1; man(mix(2, -2, k), k < 0.5 ? mix(d0, -3.6, k * 2) : mix(-3.6, d0, k * 2 - 1), false, false, 1, ph); } else if (f < 0.9) man(-2, d0, true, true, f < 0.72 ? 0 : 1, ph); else man(mix(-2, -3.2, (f - 0.9) / 0.1), d0, false, false, 1, ph); };
    side(1.6, 0); side(-1.5, 2);
    const jr = f < 0.5, ju = f < 0.12 ? mix(-3.2, 2.3, f / 0.12) : f < 0.5 ? 2.3 : f < 0.57 ? mix(2.3, -2.3, (f - 0.5) / 0.07) : -2.3, jd = (f < 0.12 || (f > 0.5 && f < 0.57)) ? 3.6 : 0.1; man(ju, jd, false, jd < 1, 0, 4);
    if (jd < 1 && !ahead) { box(jr ? 1.55 : -1.55, 0.1, 0.5, 0.14, 0.05, 0.24, [220, 60, 40]); }
    const fu = f < 0.12 ? mix(-3.6, -1.35, f / 0.12) : f < 0.9 ? -1.35 : mix(-1.35, -3.2, (f - 0.9) / 0.1); man(fu, -3.0, false, f > 0.12 && f < 0.9, 2, 1);
    if (f > 0.1 && f < 0.92) { man(0.1, 4.2, false, true, 0, 3); if (ahead) box(0.1, 3.7, 0.55, 0.05, 1.5, 1.95, [235, 60, 50]); } /* the man with the stop board */
    if (!ahead) { box(-2.9, 2.6, 0.16, 0.36, 0, 0.72, [24, 24, 28]); box(-2.9, 1.7, 0.16, 0.36, 0, 0.72, [24, 24, 28]); }
  }
  function drawFx(r) {
    for (const p of r.fx) {
      const w = P(p.s, p.u, p.h), x = w[0] - cam.x, z = w[2] - cam.z, d = x * cam.fx + z * cam.fz; if (d < 1.5) continue;
      const sx = VW / 2 + cam.foc * (x * cam.fz - z * cam.fx) / d, sy = cam.hor - cam.foc * (w[1] - cam.y) / d, k = p.t / p.life;
      if (p.k === 1) { const q = Math.min(VW * 0.07, cam.foc * (0.3 + k * 0.7) / d); cx.globalAlpha = 0.34 * (1 - k); cx.fillStyle = p.c; cx.beginPath(); cx.arc(sx, sy, q, 0, 7); cx.fill(); cx.globalAlpha = 1; }
      else if (p.k === 2) { const q = Math.max(1, cam.foc * 0.16 / d); cx.fillStyle = p.c; cx.fillRect(sx - q, sy - q, q * 2, q * 1.4); }
      else { const q = Math.max(1, cam.foc * 0.055 / d), o = P(p.s - (p.vs - r.me.v) * 0.022, p.u - p.vu * 0.03, Math.max(0.02, p.h - p.vh * 0.03)), ox = o[0] - cam.x, oz = o[2] - cam.z, od = ox * cam.fx + oz * cam.fz; if (od < 1.5) continue;
        cx.strokeStyle = p.c[Math.min(4, k * 5 | 0)]; cx.lineWidth = q; cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(VW / 2 + cam.foc * (ox * cam.fz - oz * cam.fx) / od, cam.hor - cam.foc * (o[1] - cam.y) / od); cx.stroke(); cx.fillStyle = cx.strokeStyle; cx.fillRect(sx - q / 2, sy - q / 2, q, q); }
    }
  }
  function drawCar(c, s) {
    const jf = c.pit === 3 ? 1 - c.box / c.box0 : 0, lift = jf > 0.14 && jf < 0.93 && !(jf > 0.5 && jf < 0.57) ? 0.28 : 0, crew = c.pit === 3 && near({ s: cam.s }, { s }) < 110; if (crew) drawCrew(c, true);
    const ca = Math.cos(c.yaw), sa = Math.sin(c.yaw), q = (du, ds, h) => P(s + ds * ca - du * sa, c.u + du * ca + ds * sa, h ? h + lift : 0.01);
    const box = (u, d, hu, hs, h0, h1, col) => {
      const L = u - hu, R = u + hu, k = d - hs, f = d + hs;
      poly(css(col, 0.7), q(L, k, h0), q(L, f, h0), q(L, f, h1), q(L, k, h1)); poly(css(col, 0.6), q(R, k, h0), q(R, f, h0), q(R, f, h1), q(R, k, h1));
      poly(css(col, 1), q(L, k, h1), q(R, k, h1), q(R, f, h1), q(L, f, h1)); poly(css(col, 0.82), q(L, k, h0), q(R, k, h0), q(R, k, h1), q(L, k, h1));
    };
    poly('rgba(10,12,18,0.5)', q(-1.4, -2.7), q(1.6, -2.7), q(1.6, 2.6), q(-1.4, 2.6));
    const K = [24, 24, 28], far = near({ s: cam.s }, { s }) > 130;
    if (!far) for (const d of [1.6, -1.5]) for (const u of [-1.05, 1.05]) box(u, d, 0.28, 0.55, 0, 0.72, K);
    box(0, 0, 1.15, HALF, 0.32, 1.1, c.col);
    if (!far) { box(0, 1.5, 0.35, 0.85, 1.1, 1.13, [245, 245, 245]); }
    box(0, -0.2, 0.86, 1.05, 1.1, 1.78, [44, 56, 74]); box(0, -0.3, 0.8, 0.65, 1.78, 1.9, c.col);
    if (!far) { box(0, -0.3, 0.3, 0.64, 1.9, 1.92, [245, 245, 245]); box(0, -2.3, 1.2, 0.14, 1.35, 1.5, [30, 30, 34]); for (const u of [-0.75, 0.75]) box(u, -2.45, 0.24, 0.05, 0.7, 0.92, c.brk ? [255, 90, 70] : [190, 34, 30]); }
    if (crew) drawCrew(c, false);
  }
  function render(r, dt) {
    const m = r.me; cam.u += (m.u - cam.u) * Math.min(1, dt * 5); cam.bk = (cam.bk || 13) + ((m.pit === 3 ? 9.5 : 13) - (cam.bk || 13)) * Math.min(1, dt * 2.5); const cs = cam.s = m.s - cam.bk, c = P(cs, cam.u, 5.0 - (13 - cam.bk) * 0.3), t = P(m.s + 20, cam.u * 0.75 + 2.2, 0);
    const sh = m.pit === 3 ? 0 : m.wall > 0 || m.slip > 3 ? 0.12 : r.bump > 0.3 ? 0.18 : 0; cam.x = c[0] + (Math.random() - 0.5) * sh; cam.y = c[1] + (Math.random() - 0.5) * sh; cam.z = c[2];
    let fx = t[0] - c[0], fz = t[2] - c[2]; const l = Math.hypot(fx, fz); cam.fx = fx / l; cam.fz = fz / l;
    const land = VW > VH; cam.foc = land ? VW * 0.56 : VW * 0.95; cam.hor = VH * (land ? 0.34 : 0.36);
    const g = cx.createLinearGradient(0, 0, 0, cam.hor); g.addColorStop(0, '#5a9ee8'); g.addColorStop(1, '#cfe6fa'); cx.fillStyle = g; cx.fillRect(0, 0, VW, cam.hor + 1);
    cx.fillStyle = '#4c7a38'; cx.fillRect(0, cam.hor, VW, VH); cx.fillStyle = '#35592c'; cx.fillRect(0, cam.hor - 4, VW, 5);
    const list = []; for (let d = -8 - (((cs - 8) % 5) + 5) % 5; d < 620;) { const w = d < 90 ? 5 : d < 260 ? 10 : 20; list.push(cs + d, w); d += w; }
    for (let i = list.length - 2; i >= 0; i -= 2) {
      const s = list[i], w = list[i + 1], e = s + w + 0.12, ms = mod(s + 0.01), idx = Math.round(ms / 5), odd = (idx / 4 | 0) & 1, bk = bankAt(s), lit = 1 + bk * 0.25;
      const pit = ms > TR.pitIn - 30 || ms < TR.pitOut - TR.L + 30, turn = at(TR.k, ms) > 0, stands = turn || ms < TR.front || ms > TR.t2 + 380;
      strip(s, e, -80, pit ? -13 : -4, odd ? '#568a3e' : '#4e8037');
      if (pit) { strip(s, e, -13, -4, '#5c616b'); strip(s, e, -4.6, -4.3, '#f0f0ea'); strip(s, e, -13, -12.6, '#d9d5cb'); if ((idx & 1) && ms < 90 || ms > TR.L - 80 && (idx & 1)) strip(s, e, -11.8, -8.6, '#747a86'); }
      strip(s, e, -4, 0, '#7c8088');
      strip(s, e, 0, W, css(odd ? [70, 74, 84] : [66, 70, 80], lit));
      strip(s, e, 3.6, 5.2, css([58, 61, 70], lit)); strip(s, e, 8, 9.6, css([60, 63, 72], lit)); /* the dark lines worn in by the tyres */
      strip(s, e, 0, 0.7, '#ffd03c'); strip(s, e, W - 0.7, W, '#ebe8e0');
      if ((idx >> 1) % 3 < 2 && !turn) strip(s, e, 9 - 0.13, 9 + 0.13, '#c8cad0');
      if (ms < 3 || ms > TR.L - 3 || (ms < 5 && w > 5)) for (let q = 0; q < 9; q++) for (let h = 0; h < 2; h++) poly((q + h) & 1 ? '#16161a' : '#f4f2ec', P(h * 2.5 + s, q * 2, 0.02), P(h * 2.5 + s, q * 2 + 2, 0.02), P(h * 2.5 + 2.5 + s, q * 2 + 2, 0.02), P(h * 2.5 + 2.5 + s, q * 2, 0.02));
      const a = P(s, W, 0), b = P(e, W, 0), a1 = F(s, 0, 1.5), b1 = F(e, 0, 1.5), a2 = F(s, 0, 2.1), b2 = F(e, 0, 2.1);
      if (stands) for (let k = 4; k >= 0; k--) {
        const o = 4 + k * 2.4, y = 3.2 + k * 1.5; poly(k & 1 ? '#5a5e6a' : '#6c707c', F(s, o, y), F(e, o, y), F(e, o, y + 1.6), F(s, o, y + 1.6));
        const n = w > 5 ? 2 : 3; for (let j = 0; j < n; j++) { const v = Math.abs(Math.sin(idx * 12.99 + k * 78.2 + j * 37.7) * 43758.5) % 1; if (v < 0.12) continue; const x0 = s + w * (j + 0.1) / n, x1 = s + w * (j + 0.8) / n; poly(CROWD[v * 61 % 7 | 0], F(x0, o - 0.1, y + 0.35), F(x1, o - 0.1, y + 0.35), F(x1, o - 0.1, y + 1.35), F(x0, o - 0.1, y + 1.35)); }
      } else { poly('#3f6b2f', F(s, 1, 0), F(e, 1, 0), F(e, 14, 5), F(s, 14, 5)); if (idx % 6 === 0) poly(CROWD[(idx / 6 | 0) % 7], F(s, 2, 2), F(e, 2, 2), F(e, 2, 5), F(s, 2, 5)); }
      poly('#e0dcd2', a, b, b1, a1); poly(odd ? '#c23b2e' : '#efece4', a1, b1, b2, a2);
    }
    const vis = []; for (const q of r.cars) { const d = near({ s: cs }, q); if (d > 0.5 && d < 520) vis.push([d, q]); }
    vis.sort((x, y) => y[0] - x[0]); for (const [, q] of vis) drawCar(q, q.s);
    if (r.fx) drawFx(r);
  }

  // ----- the screen: buttons, dials, menus, sound -----
  let root = null, R = null, raf = 0, last = 0, acc = 0, paused = false, speed = 1, laps = 20, au = null, opt = {}, owe = 0, wait = 0, msg = '', msgT = 0; const key = {}, held = {};
  const $q = (s) => root.querySelector(s);
  const CSS = '#sw{position:fixed;inset:0;z-index:60;background:#0c0e14;color:#fff;font-family:Archivo,system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden}#sw canvas.v{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}' +
    '#sw .top{position:absolute;left:0;right:0;top:0;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 0;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;pointer-events:none}#sw .bx{background:rgba(12,14,20,.74);border-radius:4px;padding:6px 10px;font-size:12px;line-height:1.35}#sw .bx b{font-size:24px;font-variant-numeric:tabular-nums}' +
    '#sw .bars{margin-top:6px;width:128px}#sw .swb{display:flex;align-items:center;gap:6px;font-size:11px}#sw .swb i{flex:1;height:6px;background:rgba(255,255,255,.2);border-radius:2px;overflow:hidden}#sw .swb i u{display:block;height:100%;background:#45d483}#sw .swb span{width:46px}' +
    '#sw button{font:inherit;color:#fff;background:rgba(12,14,20,.72);border:2px solid rgba(255,255,255,.35);border-radius:8px;cursor:pointer;min-height:44px}#sw button:focus-visible{outline:3px solid #ffd23f}#sw button.on{background:#ff5a1f;border-color:#ff5a1f;color:#14100c}#sw .pad button.lit{background:linear-gradient(to top,#ff5a1f var(--f,100%),rgba(12,14,20,.72) var(--f,100%));border-color:#fff}#sw .sm{font-size:13px;font-weight:700;padding:0 12px;pointer-events:auto}' +
    '#sw .pad{position:absolute;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);display:flex;gap:10px}#sw .pad.l{left:14px}#sw .pad.r{right:14px}#sw .pad button{width:74px;height:74px;font-size:26px;font-weight:800}#sw .pad.r button{font-size:14px}' +
    '#sw .side{position:absolute;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 106px);display:flex;flex-direction:column;gap:8px;align-items:stretch}#sw .msg{position:absolute;left:0;right:0;top:27%;text-align:center;font-weight:800;font-size:28px;text-shadow:0 2px 0 #000,0 0 10px #000;pointer-events:none}' +
    '#sw.inmenu .top,#sw.inmenu .side,#sw.inmenu .pad,#sw.inmenu .msg{visibility:hidden}#sw .menu{position:absolute;inset:0;background:rgba(8,10,16,.8);overflow:auto;touch-action:pan-y;display:flex}#sw .in{margin:auto;width:min(440px,100%);padding:24px 18px;box-sizing:border-box}#sw h2{font-size:38px;line-height:1.05;margin:0 0 8px}#sw p{margin:0 0 12px;line-height:1.5;color:#d3d7e0}#sw .row{display:flex;gap:8px;margin:0 0 12px}#sw .row button{flex:1;font-weight:700;padding:8px 4px}#sw .row small{display:block;font-weight:400;font-size:12px}#sw .go{width:100%;background:#ff5a1f;border-color:#ff5a1f;color:#14100c;font-weight:800;font-size:19px;margin-bottom:10px}#sw .wide{width:100%;margin-bottom:10px;font-weight:700}' +
    '#sw .cars{margin-top:6px;width:128px}#sw .cars b{font-size:12px}#sw .cars em{display:block;font-style:normal;color:#ffd23f}#sw .cars div{display:flex;justify-content:space-between}#sw .cars span{color:#ff8a4d;letter-spacing:1px}' +
    '#sw .up{display:flex;gap:10px;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,.14);padding:10px 0}#sw .up small{display:block;color:#d3d7e0;font-size:13px;line-height:1.4}#sw .up button{min-width:84px;font-weight:700}#sw button:disabled{opacity:.45;cursor:default}#sw .up+.go{margin-top:16px}' +
    '#sw table{width:100%;border-collapse:collapse;margin:0 0 14px;font-variant-numeric:tabular-nums}#sw td{padding:5px 6px;border-bottom:1px solid rgba(255,255,255,.14);font-size:14px}#sw td:last-child{text-align:right}#sw tr.me td{background:#ff5a1f;color:#14100c;font-weight:700}';
  const clock = (t) => (t / 60 | 0) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60).toFixed(2);
  const num = (n) => Math.round(n).toLocaleString('en-US');
  function say(t, s) { msg = t; msgT = s || 2; }
  function size() { const w = root.clientWidth, h = root.clientHeight, k = Math.min(w, h) / 270; VW = Math.round(w / k); VH = Math.round(h / k); cv.width = VW; cv.height = VH; }
  function sound(on) {
    try {
      if (!on) { if (au) { au.g.gain.value = 0; au.c.close(); au = null; } return; }
      if (au) return; const C = window.AudioContext || window.webkitAudioContext, c = new C(), g = c.createGain(), f = c.createBiquadFilter(), a = c.createOscillator(), b = c.createOscillator();
      a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.frequency.value = 700; a.connect(f); b.connect(f); f.connect(g); g.connect(c.destination); g.gain.value = 0; a.start(); b.start(); au = { c, g, a, b };
    } catch (e) { au = null; }
  }
  function menu(html) { let m = $q('.menu'); if (!m) { m = document.createElement('div'); m.className = 'menu'; root.appendChild(m); root.classList.add('inmenu'); } m.innerHTML = '<div class="in">' + html + '</div>'; const b = m.querySelector('.go'); if (b) b.focus({ preventScroll: true }); }
  const unmenu = () => { const m = $q('.menu'); if (m) m.remove(); root.classList.remove('inmenu'); };
  function first() {
    const best = Save.d.speedway || {}, mins = { 5: 5, 10: 9, 20: 18 };
    menu('<h2>Dustline 500</h2><p><b>v' + VERSION + '</b></p><p>' + T('Sixteen cars on a banked oval. Sit in the slipstream of the car ahead, wait, then swing out and pass. The low line is shorter; the wall is at the top.', 'รถ 16 คันบนสนามวงรีโค้งเอียง เกาะท้ายคันหน้าให้ลมดูด แล้วค่อยเบี่ยงออกแซง ไลน์ล่างสั้นกว่า ส่วนด้านบนสุดคือกำแพง') + '</p>' +
      '<div class="row">' + [5, 10, 20].map(n => '<button data-l="' + n + '" class="' + (n === laps ? 'on' : '') + '">' + n + ' ' + T('laps', 'รอบ') + '<small>~' + mins[n] + ' ' + T('min', 'นาที') + (best[n] ? ' · ' + T('best P', 'ดีสุดที่ ') + best[n] : '') + '</small></button>').join('') + '</div>' +
      '<p>' + T('First prize', 'รางวัลที่ 1') + ' <b>' + num(pay(laps, 1)) + '</b> ' + T('credits; every place pays something.', 'เครดิต ทุกอันดับได้เงิน') + ' ' + (laps === 5 ? T('No pit stop needed.', 'ไม่ต้องเข้าพิต') : laps === 10 ? T('Fuel for one stop.', 'ต้องเข้าพิตราว 1 ครั้ง') : T('Fuel for two stops.', 'ต้องเข้าพิตราว 2 ครั้ง')) + ' ' + T('This car has its own upgrades; the garage ones do not count here.', 'รถคันนี้มีอัปเกรดของตัวเอง อัปเกรดจากอู่ไม่มีผลที่นี่') + '</p>' +
      '<button class="go" data-x="start">' + T('Start race', 'เริ่มแข่ง') + '</button><button class="wide" data-x="shop">' + T('Upgrade car', 'อัปเกรดรถ') + ' · ' + num(Save.d.credits) + ' ' + T('cr', 'เครดิต') + '</button><button class="wide" data-x="exit">' + T('Back', 'กลับ') + '</button>');
  }
  const upLine = (u) => UPS.map(q => T(q.en, q.th) + ' <b>' + (u[q.id] || 0) + '/3</b>').join(' · ');
  function shop() {
    const u = ups();
    menu('<h2>' + T('Upgrade car', 'อัปเกรดรถ') + '</h2><p>' + T('Credits', 'เครดิต') + ' <b>' + num(Save.d.credits) + '</b></p>' + UPS.map(q => { const n = u[q.id] || 0, max = n >= 3, c = UP_COST[n];
      return '<div class="up"><div><b>' + T(q.en, q.th) + ' ' + n + '/3</b><small>' + T(q.den, q.dth) + '</small></div><button data-u="' + q.id + '"' + (max || Save.d.credits < c ? ' disabled' : '') + '>' + (max ? T('Full', 'เต็ม') : num(c)) + '</button></div>'; }).join('') + '<button class="go" data-x="first">' + T('Done', 'เสร็จ') + '</button>');
  }
  function start(botOn) { R = newRace(laps); R.bot = !!botOn; speed = opt.auto ? opt.auto : 1; owe = 0; wait = 0; paused = false; acc = 0; R.fx = []; cam.bk = 13; cam.u = R.me.u; unmenu(); for (const k in key) key[k] = 0; for (const k in held) held[k] = 0; if (Save.d.set.vol > 0) sound(true); say(T('Hold ◀ to stay low in the turns', 'กด ◀ ค้างในโค้งเพื่อเกาะไลน์ล่าง'), 4); btns(); }
  function results() {
    const o = standing(R), p = o.indexOf(R.me) + 1, pr = pay(R.laps, p), lead = o[0];
    if (!R.paid) { R.paid = 1; Save.d.credits += pr; const b = Save.d.speedway || (Save.d.speedway = {}); if (!b[R.laps] || p < b[R.laps]) b[R.laps] = p; Save.store(); if (R.bot && opt.done) opt.done(p, pr, R); wait = 5; }
    const line = (c, i) => '<tr class="' + (c.id ? '' : 'me') + '"><td>' + (i + 1) + '</td><td>' + (c.id ? c.name : T('You', 'คุณ')) + '</td><td>' + (i === 0 ? (c.fin ? clock(c.fin) : '') : c.fin && lead.fin ? '+' + (c.fin - lead.fin).toFixed(2) : lead.s - c.s > TR.L ? '-' + ((lead.s - c.s) / TR.L | 0) + ' ' + T('lap', 'รอบ') : T('running', 'ยังวิ่งอยู่')) + '</td></tr>';
    menu('<h2>' + (p === 1 ? T('You win!', 'คุณชนะ!') : T('Finished P', 'เข้าเส้นชัยที่ ') + p) + '</h2><p>' + T('Prize', 'เงินรางวัล') + ' <b>' + num(pr) + '</b> ' + T('credits', 'เครดิต') + (R.bestLap ? ' · ' + T('best lap', 'รอบเร็วสุด') + ' ' + clock(R.bestLap) : '') + '</p><p>' + T('Car', 'รถ') + ': ' + upLine(R.me.up) + '</p><table>' + o.map((c, i) => (i < 8 || !c.id ? line(c, i) : '')).join('') + '</table>' +
      '<button class="go" data-x="again">' + T('Race again', 'แข่งอีกครั้ง') + '</button><button class="wide" data-x="shop">' + T('Upgrade car', 'อัปเกรดรถ') + '</button><button class="wide" data-x="menu">' + T('Change laps', 'เปลี่ยนจำนวนรอบ') + '</button><button class="wide" data-x="exit">' + T('Main menu', 'เมนูหลัก') + '</button>');
    sound(false);
  }
  function pause() { if (!R || R.state === 'done' || paused) return; paused = true; if (au) au.g.gain.value = 0; menu('<h2>' + T('Paused', 'พักเกม') + '</h2><p>' + T('Car', 'รถ') + ': ' + upLine(R.me.up) + '</p><button class="go" data-x="resume">' + T('Continue', 'เล่นต่อ') + '</button><button class="wide" data-x="again">' + T('Restart', 'เริ่มใหม่') + '</button><button class="wide" data-x="exit">' + T('Quit race', 'ออกจากการแข่ง') + '</button>'); }
  function resume() { paused = false; unmenu(); }
  function btns() { if (!R) return; $q('[data-x=bot]').classList.toggle('on', R.bot); $q('[data-x=pit]').classList.toggle('on', R.me.req || R.me.pit > 0); const s = $q('[data-x=spd]'); s.hidden = !R.bot; s.textContent = speed === 99 ? T('Skip', 'ข้าม') : '×' + speed; }
  const togBot = () => { if (!R) return; R.bot = !R.bot; if (!R.bot) noAuto(); if (!R.bot) speed = 1; else { R.me.lane = R.me.u; R.me.think = 1; } say(R.bot ? T('Bot is driving', 'บอทขับให้') : T('You are driving', 'คุณขับเอง'), 1.5); btns(); };
  const togPit = () => { if (!R || R.me.pit) return; R.me.req = !R.me.req; say(R.me.req ? T('Pitting this lap', 'จะเข้าพิตรอบนี้') : T('Staying out', 'ไม่เข้าพิต'), 1.6); btns(); };
  function doit(x) {
    if (x === 'start') start(); else if (x === 'again') start(R && R.bot); else if (x === 'menu') { noAuto(); R = null; first(); demo(); } else if (x === 'shop') { noAuto(); shop(); } else if (x === 'first') first(); else if (x === 'resume') resume(); else if (x === 'pause') pause(); else if (x === 'bot') togBot(); else if (x === 'pit') togPit();
    else if (x === 'spd') { speed = speed === 1 ? 2 : speed === 2 ? 4 : speed === 4 ? 99 : 1; if (opt.auto) opt.speed(speed); btns(); } else if (x === 'exit') close();
  }
  let D = null; function demo() { D = newRace(99); D.state = 'run'; D.bot = true; cam.u = D.me.u; } /* the race that runs behind the menu */
  function hud() {
    const m = R.me, lap = cl(Math.floor(m.s / TR.L) + 1, 1, R.laps), left = R.laps - m.s / TR.L;
    $q('.lap').innerHTML = T('Lap', 'รอบ') + ' ' + lap + '/' + R.laps + '<br><b>' + R.pos + '</b>/' + N_CARS; $q('.spd').innerHTML = '<b>' + Math.round(m.v * 3.6) + '</b> km/h<br>' + clock(R.t);
    const bar = (q, v, bad) => { const e = $q(q); e.style.width = (v * 100).toFixed(0) + '%'; e.style.background = bad ? '#ff5b4d' : '#45d483'; };
    bar('.b1 u', m.fuel, m.fuel < 0.2 && left > m.fuel * 8.5); bar('.b2 u', 1 - m.tyre, m.tyre > 0.7); bar('.b3 u', 1 - m.dmg, m.dmg > 0.5); bar('.b4 u', m.draft, false); $q('.b4 u').style.background = '#49b8d8';
    let t = msgT > 0 ? msg : ''; if (R.state === 'count') t = String(Math.ceil(R.cd));
    else if (m.pit === 3) { const f = 1 - m.box / m.box0; t = (f < 0.14 ? T('Jacking up ', 'แม่แรงยกรถ ') : f < 0.5 ? T('Right side tyres ', 'เปลี่ยนยางขวา ') : f < 0.57 ? T('Round to the left ', 'วิ่งอ้อมไปซ้าย ') : f < 0.9 ? T('Left side tyres ', 'เปลี่ยนยางซ้าย ') : T('Ready ', 'เตรียมออก ')) + Math.max(0, m.box).toFixed(1); } else if (m.pit === 4 && m.s < m.boxS + 40) t = T('GO!', 'ออกได้!'); else if (m.pit) t = T('Pit lane', 'ทางเข้าพิต'); else if (m.fin) t = T('Finish!', 'เข้าเส้นชัย!');
    else if (!t && m.fuel <= 0) t = T('Out of fuel', 'น้ำมันหมด'); else if (!t && !m.req && m.fuel < 0.14 && left > m.fuel * 8.5) t = T('Low fuel: press PIT', 'น้ำมันใกล้หมด กด PIT');
    const cu = $q('.cars'), show = R.state === 'count' || R.t < 12; if (cu.hidden === show) { cu.hidden = !show; if (show) cu.innerHTML = '<b>' + T('Car upgrades', 'อัปเกรดรถ') + '</b>' + (opt.note ? '<em>' + opt.note + '</em>' : '') + UPS.map(q => '<div>' + T(q.en, q.th) + '<span>' + '●'.repeat(m.up[q.id]) + '○'.repeat(3 - m.up[q.id]) + '</span></div>').join(''); }
    const e = $q('.msg'); if (e.textContent !== t) e.textContent = t;
    const c = $q('.map'), x = c.getContext('2d'); x.clearRect(0, 0, 76, 76); x.drawImage(mapImg(), 0, 0); for (let i = N_CARS - 1; i >= 0; i--) { const p = P(R.cars[i].s, R.cars[i].u, 0), q = mp(p[0], p[2]); x.fillStyle = i ? '#49b8d8' : '#ff5a1f'; const z = i ? 3 : 5; x.fillRect(q[0] - z / 2, q[1] - z / 2, z, z); }
    btns();
  }
  let mI = null, mB = null; const mp = (x, z) => [38 + (x - mB.x) * mB.k, 38 - (z - mB.z) * mB.k];
  function mapImg() { if (mI) return mI; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < TR.n; i++) { a = Math.min(a, TR.x[i]); b = Math.max(b, TR.x[i]); c = Math.min(c, TR.z[i]); d = Math.max(d, TR.z[i]); } mB = { x: (a + b) / 2, z: (c + d) / 2, k: 66 / Math.max(b - a, d - c) };
    mI = document.createElement('canvas'); mI.width = mI.height = 76; const x = mI.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= TR.n; i += 3) { const p = mp(TR.x[i % TR.n], TR.z[i % TR.n]); if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); } x.closePath(); x.stroke(); return mI; }
  const INP = { st: 0, brk: 0 }, lit = { l: 0, r: 0, b: 0 };
  const pay = (n, p) => Math.round((PRIZE[n][p - 1] || n * 50) * (Save.d.set.ease === 'easy' ? 0.8 : 1)); /* everyone who finishes gets something */
  function lights(dt) { // while the bot drives: light the buttons it is pressing
    const m = R.me, on = R.bot && !m.fin && R.state === 'run' && Save.d.set.botKeys !== 0, st = m.kst || 0, v = { l: st < -0.1 ? -st : 0, r: st > 0.1 ? st : 0, b: m.brk ? 1 : 0 };
    if (v.l) lit.r = 0; if (v.r) lit.l = 0;
    for (const k in v) { const e = $q('[data-h=' + k + ']'); if (on && v[k]) { lit[k] = 0.15; e.style.setProperty('--f', Math.round(cl(v[k], 0.2, 1) * 100) + '%'); } else lit[k] -= dt; e.classList.toggle('lit', !!on && lit[k] > 0); }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (opt.auto) { opt.keep(dt); if (R && R.state === 'done' && (wait -= dt) <= 0) { close(); return; } } const r = R || D; if (!r) return;
    if (!paused && r.state !== 'done') {
      INP.st = (key.r || held.r ? 1 : 0) - (key.l || held.l ? 1 : 0); INP.brk = key.b || held.b ? 1 : 0;
      acc += dt * (speed === 99 ? 1 : speed); let n = 0; while (acc > 1 / 60 && n++ < 28) { step(r, INP, 1 / 60); acc -= 1 / 60; if (r.state === 'done') break; } if (n >= 28) acc = 0; if (r.fx) stepFx(r, dt * Math.min(speed, 4));
      if (R && r.bot && (speed === 99 || owe > 0)) { const t0 = performance.now(); while (performance.now() - t0 < 14 && r.state !== 'done' && (speed === 99 || owe > 0)) { step(r, INP, 1 / 60); owe -= 1 / 60; } } /* skipping ahead */ msgT -= dt;
      if (r.newLap && R) { r.newLap = 0; const l = r.laps - Math.floor(r.me.s / TR.L); if (l === 1) say(T('Last lap', 'รอบสุดท้าย'), 2.5); else if (l > 0) say(T('Lap time ', 'เวลารอบ ') + r.last.toFixed(2), 1.8); }
      if (r.state === 'done' && R) results();
    }
    render(r, dt); if (R && R.state !== 'done') { hud(); lights(dt); }
    if (au && !paused) { const m = r.me, f = 55 + m.v * 2.3; au.a.frequency.value = f; au.b.frequency.value = f * 0.5; if (m.pit === 3) { const j = 1 - m.box / m.box0, on = ((j > 0.17 && j < 0.44) || (j > 0.58 && j < 0.88)) && now % 700 < 380; au.a.frequency.value = on ? 520 + Math.random() * 60 : 55; au.b.frequency.value = on ? 260 : 28; } /* the wheel guns */
      au.g.gain.value = Save.d.set.vol * (0.05 + (r.bump || 0) * 0.05); }
  }
  const KM = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'b', KeyS: 'b', Space: 'b' };
  function onKey(e) {
    const dn = e.type === 'keydown', k = KM[e.code], inMenu = !!$q('.menu'); if (e.code === 'Tab' || (inMenu && (e.code === 'Enter' || e.code === 'Space'))) { e.stopPropagation(); return; }
    e.stopImmediatePropagation(); if (k) { key[k] = dn ? 1 : 0; e.preventDefault(); return; }
    if (!dn || e.repeat || !R) return; if (e.code === 'KeyB') togBot(); else if (e.code === 'KeyP') togPit(); else if (e.code === 'Escape') { if (paused) resume(); else pause(); }
  }
  const onHide = () => { if (document.hidden) { if (opt.auto) { if (au) au.g.gain.value = 0; } else pause(); } }, onSize = () => size(), onBlur = () => { for (const k in key) key[k] = 0; for (const k in held) held[k] = 0; };
  const noAuto = () => { if (opt.auto) { opt.auto = 0; opt.stop(); } }; /* taking over ends the autopilot */
  function open(o) { // o: exit(), and for the autopilot auto (its speed), laps, speed(n), stop(), keep(dt), done(place, prize, race)
    if (root) return; opt = o || {}; Speedway.on = true; root = document.createElement('div'); root.id = 'sw';
    root.innerHTML = '<style>' + CSS + '</style><canvas class="v"></canvas><div class="top"><div><div class="bx lap"></div><div class="bx bars">' + [['b1', T('Fuel', 'น้ำมัน')], ['b2', T('Tyres', 'ยาง')], ['b3', T('Body', 'ตัวถัง')], ['b4', T('Draft', 'ลมดูด')]].map(a => '<div class="swb ' + a[0] + '"><span>' + a[1] + '</span><i><u></u></i></div>').join('') + '</div><div class="bx cars" hidden></div></div><canvas class="map bx" width="76" height="76" style="padding:0"></canvas><div style="text-align:right"><div class="bx spd"></div><button class="sm" data-x="pause" aria-label="Pause" style="margin-top:6px">II</button></div></div><div class="msg" role="status"></div>' +
      '<div class="side"><button class="sm" data-x="spd" hidden>×1</button><button class="sm" data-x="bot">BOT</button><button class="sm" data-x="pit">PIT</button></div><div class="pad l"><button data-h="l" aria-label="Left">◀</button><button data-h="r" aria-label="Right">▶</button></div><div class="pad r"><button data-h="b">' + T('BRAKE', 'เบรก') + '</button></div>';
    document.body.appendChild(root); cv = $q('canvas.v'); cx = cv.getContext('2d'); size();
    root.addEventListener('click', (e) => { const l = e.target.closest('[data-l]'), x = e.target.closest('[data-x]'); const u = e.target.closest('[data-u]'); if (u) { if (buyUp(u.dataset.u)) shop(); } else if (l) { laps = +l.dataset.l; first(); } else if (x) { x.blur(); doit(x.dataset.x); } });
    root.querySelectorAll('[data-h]').forEach(b => { const k = b.dataset.h; b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } held[k] = 1; b.classList.add('on'); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { held[k] = 0; b.classList.remove('on'); }); });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true); window.addEventListener('resize', onSize); window.addEventListener('blur', onBlur); document.addEventListener('visibilitychange', onHide);
    R = null; paused = false; speed = 1; demo(); if (opt.auto) { const keep = laps; laps = opt.laps; start(true); laps = keep; } else first(); last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function close() {
    cancelAnimationFrame(raf); sound(false); window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKey, true); window.removeEventListener('resize', onSize); window.removeEventListener('blur', onBlur); document.removeEventListener('visibilitychange', onHide);
    root.remove(); root = null; R = D = null; Speedway.on = false; const f = opt.exit; opt = {}; if (f) f();
  }
  function sim(n, player, up) { // a whole race with no picture, for testing
    const r = newRace(n, up || NONE); r.state = 'run'; r.bot = !player; const inp = { st: 0, brk: 0 }; let i = 0, w = 0; for (; r.state !== 'done' && i < 60 * 3600; i++) { if (player) player(r, inp); step(r, inp, 1 / 60); if (r.me.wall > 0) w++; }
    return { r, t: r.t, pos: standing(r).indexOf(r.me) + 1, best: r.bestLap, stops: r.cars.map(c => c.stops), dmg: r.cars.map(c => +c.dmg.toFixed(2)), wall: w / 60 };
  }
  return { on: false, open, close, sim, TR, BOT, PACE, UPS, UP_COST, ups, buyUp, skip: (s) => { owe += s; }, get race() { return R; }, PRIZE };
})();
