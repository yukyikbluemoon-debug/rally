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
  let lastTod = '';
  function newRace(laps, up) {
    const speeds = []; for (let i = 0; i < N_CARS - 1; i++) speeds.push(PACE.lo + (PACE.hi - PACE.lo) * i / (N_CARS - 2)); speeds.sort(() => Math.random() - 0.5); /* some rivals are quick, some are slow */
    const cars = [], easy = Save.d.set.ease === 'easy', order = []; for (let i = 1; i < N_CARS; i++) order.push(i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
    order.splice(11, 0, 0); /* you start twelfth */
    order.forEach((id, g) => { cars[id] = { id, name: NAMES[id], col: COL[id], s: -20 - (g >> 1) * 10 - (g & 1) * 4, u: g & 1 ? 11 : 5, v: 45, du: 0, st: 0, fuel: 1, tyre: 0, dmg: 0, pit: 0, req: false, box: 0, stops: 0, spin: 0, yaw: 0, draft: 0,
      lane: g & 1 ? 11 : 5, think: 1 + Math.random() * 3, pace: id ? speeds[id - 1] - (easy ? 0.014 : 0) : PACE.me, up: id ? NONE : Object.assign({ e: 0, a: 0, s: 0, p: 0 }, up || ups()), fin: 0, at: 0.13 + Math.random() * 0.12 }; });
    const slip = []; if (laps >= 10 && Math.random() < 0.8) slip.push(0.2 + Math.random() * 0.55); if (laps >= 20) slip.push(0.25 + Math.random() * 0.5);
    return { slip, laps, cars, me: cars[0], t: 0, bot: false, state: 'count', cd: 3, over: 0, lapT: 0, bestLap: 0, last: 0, pos: 12 };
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
    if (c.fin) top = 55; if (inp.cap != null) top = Math.min(top, inp.cap);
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
    if (c.u > W - 1.2) { const h = Math.max(0, c.du); c.u = W - 1.2; c.dmg = Math.min(1, c.dmg + h * 0.012 * (c.id ? 0.4 : 1)); c.v -= (h > 2 ? h * 0.5 : 0) + 7 * dt; c.du = -h * 0.25; const w0 = c.wall; c.wall = 0.25; if (c.v > 15) { sparks(r, c.s, W - 0.35, 0.35, c.v, h > 2 ? 22 : 2, -1, h > 2 ? 7 : 4); if (h > 5 && !(w0 > 0)) crash(r, c); if (h > 3) { bits(r, c, 5); puff(r, c.s, c.u, c.v, 4, '#8a8d96'); } } }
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
          if (dv > 15) { const c = Math.random() < 0.5 ? a : b; if (c.spin <= 0) { c.spin = 1.3; c.sd = Math.random() < 0.5 ? -1 : 1; crash(r, c); } } }
        const e = (5 - Math.abs(g)) * 0.5; back.s -= e; front.s += e * 0.2;
      } else { const e = (2.3 - Math.abs(d)) * 0.5 * (d >= 0 ? 1 : -1); a.u -= e; b.u += e; const m = (a.du + b.du) / 2; a.du = m - e; b.du = m + e; a.v -= 0.02; b.v -= 0.02; if (Math.random() < 0.5) sparks(r, b.s - g / 2, (a.u + b.u) / 2, 0.55, (a.v + b.v) / 2, e > 0.3 || e < -0.3 ? 6 : 2, 0); if (a.id === 0 || b.id === 0) r.bump = 0.5; }
    }
  }
  function standing(r) { return r.cars.slice().sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.s - a.s)); }
  // ----- the safety car: after a heavy crash it leads everyone round slowly, nose to tail, until they have bunched up -----
  const SC_V = 41;
  function crash(r, c) { // called for a spin or a hard hit on the wall
    const lead = r.order && r.order[0], left = lead ? r.laps - lead.s / TR.L : 0; if (r.sc || !lead || r.t < 25 || r.t < (r.scFree || 0) || left < 1.6 || (r.scN || 0) >= (r.laps >= 20 ? 3 : r.laps >= 10 ? 2 : 1) || Math.random() > (c.id ? 0.55 : 0.9)) return;
    r.scN = (r.scN || 0) + 1; r.sc = { id: 16, col: [250, 214, 40], s: lead.s + 70, u: -3, v: Math.max(45, lead.v - 6), t: 0, out: 0, st: 0, push: 0, yaw: 0, dmg: 0, pit: 0, brk: 0, who: c.id }; r.news = 'sc';
  }
  function stepSC(r, dt) {
    const q = r.sc, lead = r.order[0]; q.t += dt; q.v += cl((q.out ? 62 : SC_V) - q.v, -7 * dt, 7 * dt); q.s += q.v * dt; const tu = q.out ? -12 : 4; q.st = cl((tu - q.u) * 0.3, -1, 1); q.u += cl(tu - q.u, -3.2 * dt, 3.2 * dt);
    const tr = r.cars.filter(c => !c.pit && !c.fin).map(c => [((q.s - c.s) % TR.L + TR.L) % TR.L, c]).sort((a, b) => a[0] - b[0]); tr.forEach((a, i) => { a[1].scGap = a[0]; a[1].scWant = 16 + i * 8.6; });
    const tail = tr.length ? tr[tr.length - 1] : [0, { scWant: 0 }], packed = tr.length >= r.cars.length - 4 && tail[0] < tail[1].scWant + 26;
    if (!q.out && ((packed && q.t > 16) || q.t > 90 || r.laps - lead.s / TR.L < 1.05)) { q.out = 0.01; r.news = 'ready'; }
    if (q.out) { q.out += dt; if (q.out > 3.2) { r.sc = null; r.scFree = r.t + 45; r.news = 'green'; for (const c of r.cars) { c.scGap = null; c.think = 0.2 + Math.random(); c.draft = 0; } } }
  }
  function driveSC(r, c, o) { // file in behind and hold the gap
    let st = cl((4 - c.u) * 0.12 - c.push * 0.09, -0.6, 0.6); const e = (c.scGap == null ? 60 : c.scGap) - (c.scWant || 60);
    o.cap = cl(r.sc.v + e * 0.32, 24, c.scGap > 420 ? 84 : 72);
    for (const q of r.cars) if (q !== c && q.pit < 2) { const g = near(c, q), d = q.u - c.u; if (Math.abs(g) < 6.6 && Math.abs(d) < 3.4 && d * st > 0) st = Math.abs(d) < 2.5 ? -0.25 * Math.sign(d) : 0; if (g > 0 && g < 8 && Math.abs(d) < 2.2) o.cap = Math.min(o.cap, Math.max(20, q.v - (8 - g) * 0.7)); }
    o.st = st; o.brk = c.v > o.cap + 9 ? 1 : 0; o.lift = false;
    const left = r.laps - c.s / TR.L; if ((c.id || r.bot) && !c.pit && !c.req && left > 1.6 && c.scStop !== r.scN && (c.fuel < Math.min(0.62, left / 8.5) || c.dmg > 0.35)) { c.req = true; } c.scStop = r.scN; /* a slow lap is the cheap time to stop */
  }
  function step(r, inp, dt) {
    r.dt = dt;
    if (r.state === 'count') { r.cd -= dt; if (r.cd <= 0) r.state = 'run'; for (const c of r.cars) { c.push = 0; c.s += 0; } return; }
    r.t += dt; r.bump = Math.max(0, (r.bump || 0) - dt * 4);
    if (r.sc) stepSC(r, dt);
    else if (r.slip.length && r.order && r.order[0].s / TR.L / r.laps > r.slip[0]) { r.slip.shift(); const list = r.cars.filter(c => c.id && !c.pit && c.v > 60 && c.spin <= 0); if (list.length) { const c = list[Math.random() * list.length | 0]; c.spin = 1.6; c.sd = Math.random() < 0.5 ? -1 : 1; c.dmg = Math.min(1, c.dmg + 0.3); puff(r, c.s, c.u, c.v, 6, '#d5d8de'); r.bang = c.id; crash(r, c); if (!r.sc) crash(r, c); } } /* a blown tyre somewhere in the field */
    for (const c of r.cars) {
      const l0 = Math.floor(c.s / TR.L);
      O.cap = null;
      if (r.sc && !c.pit && !c.fin) { c.push = c.push || 0; driveSC(r, c, O); stepCar(r, c, O, dt); } else if (c.id || r.bot || c.fin) { c.push = c.push || 0; drive(r, c, O); stepCar(r, c, O, dt); } else { O.st = inp.st; O.brk = inp.brk; O.lift = false; stepCar(r, c, O, dt); }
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
  let kit = {}, polys = 0; const bag = new Map(); // the crowd is gathered by colour and painted a colour at a time
  function put(col, a, b, c, d) { let g = bag.get(col); if (!g) bag.set(col, g = []); if (!proj(a, l0) || l0[0] < -60 || l0[0] > VW + 60 || !proj(c, l2)) return; proj(b, l1); g.push(l0[0], l0[1], l1[0], l1[1], l2[0], l2[1]); if (proj(d, l1)) g.push(l1[0], l1[1]); else g.length -= 6; }
  function dot(col, p, r) { let g = bag.get(col + '|'); if (!g) bag.set(col + '|', g = []); if (proj(p, l0) && l0[0] > -20 && l0[0] < VW + 20) g.push(l0[0], l0[1], Math.max(0.4, cam.foc * r / l0[2])); }
  function empty() { for (const [k, g] of bag) { if (!g.length) continue; const o = k.endsWith('|'); cx.fillStyle = o ? k.slice(0, -1) : k; cx.beginPath(); if (o) for (let i = 0; i < g.length; i += 3) { cx.moveTo(g[i] + g[i + 2], g[i + 1]); cx.arc(g[i], g[i + 1], g[i + 2], 0, 7); } else for (let i = 0; i < g.length; i += 8) { cx.moveTo(g[i], g[i + 1]); cx.lineTo(g[i + 2], g[i + 3]); cx.lineTo(g[i + 4], g[i + 5]); cx.lineTo(g[i + 6], g[i + 7]); cx.closePath(); } cx.fill(); polys++; g.length = 0; } }
  function poly(col, a, b, c, d) {
    let n = 0; const src = d ? 4 : 3; polys++;
    for (let i = 0; i < src; i++) { const p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d, x = p[0] - cam.x, z = p[2] - cam.z, q = cA[i]; q[0] = x * cam.fz - z * cam.fx; q[1] = p[1] - cam.y; q[2] = x * cam.fx + z * cam.fz; }
    for (let i = 0; i < src; i++) { const p = cA[i], q = cA[(i + 1) % src];
      if (p[2] > 0.8) { const o = cB[n++]; o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; }
      if ((p[2] > 0.8) !== (q[2] > 0.8)) { const k = (0.8 - p[2]) / (q[2] - p[2]), o = cB[n++]; o[0] = p[0] + (q[0] - p[0]) * k; o[1] = p[1] + (q[1] - p[1]) * k; o[2] = 0.8; } }
    if (n < 3) return;
    let l = 1e9, r = -1e9; for (let i = 0; i < n; i++) { const o = cB[i]; o[0] = VW / 2 + cam.foc * o[0] / o[2]; o[1] = cam.hor - cam.foc * o[1] / o[2]; if (o[0] < l) l = o[0]; if (o[0] > r) r = o[0]; }
    if (r < 0 || l > VW) return; { let t = 1e9, u = -1e9; for (let i = 0; i < n; i++) { const y = cB[i][1]; if (y < t) t = y; if (y > u) u = y; } if (u < -kit.tilt || t > VH + kit.tilt || (u - t < 0.35 && r - l < 0.35)) return; }
    if (kit.batch) { kit.open(col); cx.moveTo(cB[0][0], cB[0][1]); for (let i = 1; i < n; i++) cx.lineTo(cB[i][0], cB[i][1]); cx.closePath(); return; }
    cx.fillStyle = col; cx.beginPath(); cx.moveTo(cB[0][0], cB[0][1]); for (let i = 1; i < n; i++) cx.lineTo(cB[i][0], cB[i][1]); cx.fill(); if (kit.seam) { cx.closePath(); cx.strokeStyle = col; cx.lineWidth = 1; cx.stroke(); }
  }
  const css = (c, k) => 'rgb(' + (c[0] * k | 0) + ',' + (c[1] * k | 0) + ',' + (c[2] * k | 0) + ')';
  const CROWD = ['#ff5a1f', '#49b8d8', '#e8c43a', '#f0f0f0', '#b450a0', '#3f6fd0', '#e8e4da'];
  const CR = [[255, 90, 31], [73, 184, 216], [232, 196, 58], [240, 240, 240], [180, 80, 160], [63, 111, 208], [232, 228, 218], [60, 150, 90], [200, 50, 60]], SKIN = [[236, 190, 150], [190, 136, 98], [120, 82, 58]];
  const strip = (s, e, u0, u1, col) => poly(col, P(s, u0, 0), P(s, u1, 0), P(e, u1, 0), P(e, u0, 0));
  function ball(p, r, col) { if (!proj(p, J)) return 0; const q = cam.foc * r / J[2]; cx.fillStyle = col; cx.beginPath(); cx.arc(J[0], J[1], Math.max(0.4, q), 0, 7); cx.fill(); return q; }
  function drawCrew(c, ahead) { // five of the crew: they run in, jack the car up, change the right side, run round and change the left, while one fuels it
    const white = c.col[0] + c.col[1] + c.col[2] > 560, L = tod.car * (tod === TOD.night ? 0.92 : 1), sh = (a, k) => css(a, k * L), suit = white ? [44, 66, 126] : [238, 238, 234], f = 1 - c.box / c.box0, T = performance.now() / 1000, q = c.q || ((u, d, h) => P(c.s + d, c.u + u, h)), mix = (a, b, k) => a + (b - a) * cl(k, 0, 1);
    const tyre = (u, d, h, r) => { ball(q(u, d, h), r, '#16171b'); ball(q(u, d - 0.02, h), r * 0.6, '#b9bdc6'); ball(q(u, d - 0.04, h), r * 0.42, '#3a3d45'); };
    const limb = (a, b, w, col) => { seg(a, b, w * 1.25, 'rgba(12,14,20,.55)'); seg(a, b, w, col); };
    const man = (u, d, low, busy, carry, ph) => { if ((d > 1.9) !== ahead) return; cx.lineCap = 'round';
      const run = !busy, w = run ? Math.sin(T * 11 + ph) : 0, b = run ? Math.abs(w) * 0.07 : Math.sin(T * 5 + ph) * 0.015, hip = (low ? 0.5 : 0.9) + b, nk = hip + (low ? 0.5 : 0.56), in1 = u > 0 ? -1 : 1, lean = busy ? in1 * 0.16 : 0, z = Math.sin(T * 24 + ph) * 0.03;
      cx.globalAlpha = 0.35; for (const k of [0.3, 0.2]) if (proj(q(u + 0.08, d, 0.01), J)) { const g = cam.foc / J[2]; cx.fillStyle = '#05070c'; cx.beginPath(); cx.ellipse(J[0], J[1], g * (k + 0.15), g * k * 0.45, 0, 0, 7); cx.fill(); } cx.globalAlpha = 1;
      for (const k of [-1, 1]) { const ft = q(u + k * 0.15, d + k * w * 0.36, 0.07 + (run ? Math.max(0, k * w) * 0.16 : 0)), kn = low ? q(u + k * 0.17 + in1 * 0.22, d, 0.42) : q(u + k * 0.13, d + k * w * 0.2 + 0.08, hip * 0.52); limb(q(u + k * 0.1, d, hip), kn, 0.19, sh(suit, 0.86)); limb(kn, ft, 0.16, sh(suit, 0.78)); ball(ft, 0.09, '#17181d'); }
      const hx = u + in1 * (busy ? 0.62 : 0.2), hh = busy ? (low ? 0.5 + z : hip + 0.32 + z) : hip + 0.12; limb(q(u + lean - in1 * 0.2, d + 0.06, nk - 0.08), q(hx, d + 0.16, hh), 0.13, sh(suit, 0.8));
      limb(q(u, d, hip + 0.04), q(u + lean, d, nk - 0.06), 0.4, sh(suit, 1)); seg(q(u, d - 0.1, hip + 0.02), q(u + lean, d - 0.1, nk - 0.02), 0.11, sh(c.col, 1)); seg(q(u - 0.16, d - 0.1, hip + 0.02), q(u + 0.16, d - 0.1, hip + 0.02), 0.07, '#23252c');
      limb(q(u + lean + in1 * 0.16, d - 0.06, nk - 0.08), q(hx, d - 0.12, hh), 0.13, sh(suit, 0.94)); ball(q(hx, d - 0.12, hh), 0.08, '#22242b');
      const hd = q(u + lean * 1.4, d, nk + 0.17), r0 = ball(hd, 0.185, 'rgba(12,14,20,.6)'); ball(hd, 0.165, sh(c.col, 1)); if (r0 > 3) { ball(q(u + lean * 1.4 + in1 * 0.05, d - 0.03, nk + 0.15), 0.1, '#1b2230'); ball(q(u + lean * 1.4 - 0.05, d - 0.05, nk + 0.25), 0.045, 'rgba(255,255,255,.7)'); }
      if (carry === 1) tyre(u + in1 * 0.42, d - 0.16, busy ? 0.38 : hip + 0.02, 0.36);
      if (carry === 2) { limb(q(u + in1 * 0.14, d + 0.3, nk - 0.25), q(u + in1 * 0.2, d + 0.36, nk + 0.42), 0.36, sh([214, 40, 34], 1)); seg(q(u + in1 * 0.14, d + 0.3, nk - 0.2), q(u + in1 * 0.62, d + 0.8, 0.85), 0.09, '#d8b13a'); } cx.lineCap = 'butt'; };
    const side = (d0, ph) => { /* one tyre changer: from the wall, to the right side, round the back, to the left side, and away */
      if (f < 0.14) man(mix(-3.4, 2, f / 0.14), mix(-4.4, d0, f / 0.14), false, false, 1, ph); else if (f < 0.46) man(1.85, d0, true, true, f < 0.3 ? 0 : 1, ph);
      else if (f < 0.56) { const k = (f - 0.46) / 0.1; man(mix(1.85, -1.85, k), k < 0.5 ? mix(d0, -3.6, k * 2) : mix(-3.6, d0, k * 2 - 1), false, false, 1, ph); } else if (f < 0.9) man(-1.85, d0, true, true, f < 0.72 ? 0 : 1, ph); else man(mix(-1.85, -3.2, (f - 0.9) / 0.1), d0, false, false, 1, ph); };
    side(1.6, 0); const jr = f < 0.5, ju = f < 0.12 ? mix(-3.2, 2.3, f / 0.12) : f < 0.5 ? 2.3 : f < 0.57 ? mix(2.3, -2.3, (f - 0.5) / 0.07) : -2.3, jd = (f < 0.12 || (f > 0.5 && f < 0.57)) ? 3.6 : 0.1; man(ju, jd, false, jd < 1, 0, 4);
    if (jd < 1 && !ahead) { cx.lineCap = 'round'; seg(q(jr ? 1.1 : -1.1, 0.1, 0.14), q(jr ? 2.0 : -2.0, 0.1, 0.16), 0.2, '#d8402c'); seg(q(jr ? 1.9 : -1.9, 0.1, 0.18), q(jr ? 2.25 : -2.25, 0.1, 1.0), 0.07, '#c9ced8'); cx.lineCap = 'butt'; }
    side(-1.5, 2);
    const fu = f < 0.12 ? mix(-3.6, -1.5, f / 0.12) : f < 0.9 ? -1.5 : mix(-1.5, -3.2, (f - 0.9) / 0.1); man(fu, -2.9, false, f > 0.12 && f < 0.9, 2, 1);
    if (f > 0.1 && f < 0.92) { man(0.1, 4.2, false, true, 0, 3); if (ahead) { seg(q(0.1, 3.8, 1.2), q(0.1, 3.8, 2.0), 0.06, '#c9ced8'); poly('#d8302a', q(-0.5, 3.7, 1.75), q(0.7, 3.7, 1.75), q(0.7, 3.7, 2.25), q(-0.5, 3.7, 2.25)); label('STOP', q(-0.5, 3.69, 2.25), q(0.7, 3.69, 2.25), q(-0.5, 3.69, 1.75), '#ffffff', 120, 50, '800 40px Archivo, Arial, sans-serif'); } }
    if (!ahead) { tyre(-3.0, 2.5, 0.36, 0.36); tyre(-3.0, 1.6, 0.36, 0.36); tyre(-2.95, 2.05, 0.98, 0.36); }
  }
  function drawFx(r) {
    for (const p of r.fx) {
      const w = P(p.s, p.u, p.h), x = w[0] - cam.x, z = w[2] - cam.z, d = x * cam.fx + z * cam.fz; if (d < 1.5) continue;
      const sx = VW / 2 + cam.foc * (x * cam.fz - z * cam.fx) / d, sy = cam.hor - cam.foc * (w[1] - cam.y) / d, k = p.t / p.life;
      if (p.k === 1) { const q = Math.min(VW * 0.07, cam.foc * (0.3 + k * 0.7) / d); glow(sx, sy, q * 1.35, tod === TOD.night ? '130,140,165' : '214,217,224', 0.5 * (1 - k)); }
      else if (p.k === 2) { const q = Math.max(1, cam.foc * 0.16 / d); cx.fillStyle = p.c; cx.fillRect(sx - q, sy - q, q * 2, q * 1.4); }
      else { const q = Math.max(1, cam.foc * 0.055 / d), o = P(p.s - (p.vs - r.me.v) * 0.022, p.u - p.vu * 0.03, Math.max(0.02, p.h - p.vh * 0.03)), ox = o[0] - cam.x, oz = o[2] - cam.z, od = ox * cam.fx + oz * cam.fz; if (od < 1.5) continue;
        cx.strokeStyle = p.c[Math.min(4, k * 5 | 0)]; cx.lineWidth = q; cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(VW / 2 + cam.foc * (ox * cam.fz - oz * cam.fx) / od, cam.hor - cam.foc * (o[1] - cam.y) / od); cx.stroke(); cx.fillStyle = cx.strokeStyle; cx.fillRect(sx - q / 2, sy - q / 2, q, q); }
    }
  }
  // ----- the time of day: each race is run in the afternoon, at dusk or under floodlights -----
  const TOD = {
    day: { sky: ['#3f86d8', '#9cc8f2', '#e4f1fb'], hill: ['#8fb0c4', '#6f9a86'], cloud: '#ffffff', ca: 0.9, land: [1, 1, 1], road: [1, 1, 1], stand: [1, 1, 1], car: 1, sun: [-0.45, 0.8, 0.4], amb: 0.58, lamp: 0 },
    dusk: { sky: ['#3b3f7d', '#d9708a', '#ffc27a'], hill: ['#8a5a7c', '#5a4468'], cloud: '#ffb59a', ca: 0.85, land: [0.92, 0.72, 0.66], road: [1.02, 0.88, 0.86], stand: [1, 0.82, 0.78], car: 1, sun: [-0.8, 0.42, -0.3], amb: 0.56, lamp: 0.55 },
    night: { sky: ['#05070f', '#0c1430', '#24345c'], hill: ['#141d38', '#0d1426'], cloud: '#2b3a5e', ca: 0.5, land: [0.3, 0.38, 0.42], road: [0.86, 0.9, 1], stand: [0.62, 0.66, 0.82], car: 0.96, sun: [0.1, 0.98, 0.1], amb: 0.52, lamp: 1 },
  };
  let tod = TOD.day; const tc = new Map();
  function tint(kind, r, g, b, k) { // colours for the scenery, tinted by the light and remembered
    const id = kind + (r << 16 | g << 8 | b) + '_' + (k = Math.round((k || 1) * 40)); let v = tc.get(id);
    if (!v) { const m = tod[kind], c = (x, q) => Math.min(255, x * q * k / 40 | 0); tc.set(id, v = 'rgb(' + c(r, m[0]) + ',' + c(g, m[1]) + ',' + c(b, m[2]) + ')'); } return v;
  }
  const setTod = (n) => { tod = TOD[n] || TOD.day; tc.clear(); bag.clear(); };
  const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  // project a point: false when it is behind the camera
  const J = [0, 0, 0]; function proj(p, o) { const x = p[0] - cam.x, z = p[2] - cam.z, d = x * cam.fx + z * cam.fz; if (d < 0.8) return false; o[0] = VW / 2 + cam.foc * (x * cam.fz - z * cam.fx) / d; o[1] = cam.hor - cam.foc * (p[1] - cam.y) / d; o[2] = d; return true; }
  const l0 = [0, 0, 0], l1 = [0, 0, 0], l2 = [0, 0, 0];
  function seg(a, b, w, col) { if (!proj(a, l0) || !proj(b, l1) || (l0[0] < -40 && l1[0] < -40) || (l0[0] > VW + 40 && l1[0] > VW + 40) || (l0[1] < -40 && l1[1] < -40) || (l0[1] > VH + 40 && l1[1] > VH + 40 + kit.tilt)) return; cx.strokeStyle = col; cx.lineWidth = Math.max(0.5, cam.foc * w / Math.min(l0[2], l1[2])); cx.beginPath(); cx.moveTo(l0[0], l0[1]); cx.lineTo(l1[0], l1[1]); cx.stroke(); }
  function label(txt, o, x, y, col, w, h, font) { // writing laid flat on a surface: o is its top left corner, x and y point along and down it
    if (!proj(o, l0) || !proj(x, l1) || !proj(y, l2)) return; const ax = l1[0] - l0[0], ay = l1[1] - l0[1], bx = l2[0] - l0[0], by = l2[1] - l0[1]; if (ax * by - ay * bx < 14) return; /* too small, or seen from behind */
    cx.save(); cx.transform(ax / w, ay / w, bx / h, by / h, l0[0], l0[1]); cx.fillStyle = col; cx.font = font; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(txt, w / 2, h * 0.54, w * 0.94); cx.restore();
  }

  // ----- the car: a body lofted through nine cross-sections, with a cabin, wheels and paint on top -----
  const makeBody = (fineMesh) => {
    const V = [], Fc = []; let st = [ /* along, half widths from the sill up, shoulder height, top height */
      [-2.5, 0.86, 0.98, 0.93, 0.72, 0.9, 0.97], [-2.1, 0.96, 1.08, 1.0, 0.8, 0.95, 1.03], [-1.5, 1.0, 1.13, 1.05, 0.82, 0.97, 1.05], [-0.7, 0.98, 1.06, 1.01, 0.82, 0.93, 1.02], [0.5, 0.98, 1.06, 1.01, 0.82, 0.9, 1.0], [1.05, 0.98, 1.08, 1.01, 0.8, 0.88, 0.97], [1.5, 1.0, 1.13, 1.03, 0.77, 0.84, 0.91], [2.1, 0.95, 1.07, 0.93, 0.66, 0.7, 0.77], [2.5, 0.78, 0.92, 0.78, 0.5, 0.52, 0.58]];
    if (fineMesh) { const o = []; for (let i = 0; i < st.length - 1; i++) { const a = st[Math.max(0, i - 1)], b = st[i], c = st[i + 1], d = st[Math.min(st.length - 1, i + 2)]; o.push(b, b.map((x, k) => k ? (-a[k] + 9 * b[k] + 9 * c[k] - d[k]) / 16 : (x + c[k]) / 2)); } o.push(st[8]); st = o; } const N = st.length - 1;
    const face = (ids, role, bias) => { const a = V[ids[0]], b = V[ids[1]], c = V[ids[2]]; let n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
      const l = Math.hypot(n[0], n[1], n[2]) || 1, m = [0, 0, 0]; for (const i of ids) for (let k = 0; k < 3; k++) m[k] += V[i][k] / ids.length; n = n.map(x => x / l); if (n[0] * m[0] + n[1] * m[1] * 0.4 + n[2] * (m[2] - 0.6) < 0) n = n.map(x => -x); const f = { ids, n, m, role, b: bias || 0 }; Fc.push(f); return f; };
    const v = (u, d, h) => V.push([u, d, h]) - 1, quad = (p, role, bias) => face(p.map(q => v(q[0], q[1], q[2])), role, bias);
    const half = (a, b, c, e, hs, ht) => fineMesh ? [[a, 0.2], [(a + b) / 2 + 0.025, 0.36], [b, 0.54], [(b + c) / 2 + 0.03, (0.54 + hs) / 2 + 0.02], [c, hs - 0.02], [(c + e) / 2 + 0.03, (hs + ht) / 2 + 0.012], [e, ht], [0.3, ht + 0.03]] : [[a, 0.2], [b, 0.52], [c, hs], [e, ht], [0.3, ht + 0.03]];
    const rows = st.map(([d, a, b, c, e, hs, ht]) => { const h = half(a, b, c, e, hs, ht); return h.map(q => [-q[0], q[1]]).concat(h.slice().reverse()).map(q => v(q[0], d, q[1])); }), M = rows[0].length - 1, mid = M >> 1;
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const g = face([rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]], 'main'); if (j === mid) g.role = 'str'; else if (Math.abs(g.n[0]) > 0.6 && g.m[2] < 0.42 + Math.max(0, -g.m[1] - 0.3) * 0.2) g.role = 'low'; }
    for (const q of [rows[0], rows[N]]) for (let j = 0; j < mid; j++) face([q[j], q[j + 1], q[M - 1 - j], q[M - j]], V[q[j]][2] < 0.45 ? 'low' : 'main');
    // cabin
    const rb = [[-0.86, -1.75, 1.0], [0.86, -1.75, 1.0]], rt = [[-0.6, -0.85, 1.46], [0.6, -0.85, 1.46]], ft = [[-0.62, 0.15, 1.46], [0.62, 0.15, 1.46]], fb = [[-0.84, 0.98, 0.96], [0.84, 0.98, 0.96]];
    const mixp = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), inset = (q, x0, x1, y0, y1, up) => { const e = (x, y) => mixp(mixp(q[0], q[1], x), mixp(q[3], q[2], x), y); return [e(x0, y0), e(x1, y0), e(x1, y1), e(x0, y1)].map(p => [p[0] * (up ? 1 : 1.012), p[1], p[2] + 0.008]); };
    const back = [rb[0], rb[1], rt[1], rt[0]], front = [fb[0], fb[1], ft[1], ft[0]], R = [rb[1], fb[1], ft[1], rt[1]], L = [rb[0], fb[0], ft[0], rt[0]], roof = [rt[0], rt[1], ft[1], ft[0]];
    quad(back, 'main'); quad(inset(back, 0.09, 0.91, 0.1, 0.92, 1), 'glass', 0.02); quad(front, 'main'); quad(inset(front, 0.07, 0.93, 0.06, 0.94, 1), 'glass', 0.02);
    for (const q of [R, L]) { quad(q, 'main'); quad(inset(q, 0.3, 0.47, 0.14, 0.88), 'glass', 0.02); quad(inset(q, 0.5, 0.75, 0.14, 0.88), 'glass', 0.02); }
    quad(roof, 'main', 0.03); quad(inset(roof, 0.26, 0.74, 0, 1, 1), 'str', 0.05);
    // spoiler, bumper, lamps, grille
    quad([[-0.94, -2.4, 0.97], [0.94, -2.4, 0.97], [0.94, -2.52, 1.2], [-0.94, -2.52, 1.2]], 'spB', 0.04); quad([[-0.94, -2.39, 0.97], [0.94, -2.39, 0.97], [0.94, -2.51, 1.2], [-0.94, -2.51, 1.2]], 'spF', 0.03); Fc[Fc.length - 1].n = [0, 0.9, 0.4]; Fc[Fc.length - 2].n = [0, -0.95, 0.3];
    for (const k of [-1, 1]) { quad([[k * 0.48, -2.512, 0.66], [k * 0.86, -2.512, 0.66], [k * 0.86, -2.512, 0.83], [k * 0.48, -2.512, 0.83]], 'tail', 0.05); quad([[k * 0.42, 2.512, 0.36], [k * 0.72, 2.505, 0.36], [k * 0.7, 2.505, 0.5], [k * 0.42, 2.512, 0.5]], 'head', 0.05); }
    quad([[-0.7, -2.512, 0.24], [0.7, -2.512, 0.24], [0.7, -2.512, 0.42], [-0.7, -2.512, 0.42]], 'dark', 0.05); quad([[-0.42, -2.512, 0.62], [0.42, -2.512, 0.62], [0.42, -2.512, 0.86], [-0.42, -2.512, 0.86]], 'str', 0.05);
    // wheel arches
    for (const k of [-1, 1]) for (const d of [1.5, -1.5]) { const p = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; p.push([k * 1.135, d + Math.cos(a) * 0.49, 0.36 + Math.sin(a) * 0.47]); } p.push([k * 1.1, d - 0.49, 0.2], [k * 1.1, d + 0.49, 0.2]); quad(p, 'arch', 0.05); Fc[Fc.length - 1].n = [k, 0, 0]; }
    return { V, F: Fc };
  }, BODYL = makeBody(false), BODYH = makeBody(true);
  const TRIM = [[250, 250, 246], [20, 40, 70], [24, 26, 34], [214, 40, 48], [252, 214, 70], [240, 240, 240], [250, 230, 90], [250, 200, 60], [30, 40, 60], [230, 60, 50], [20, 60, 40], [250, 250, 250], [245, 225, 180], [250, 240, 120], [40, 70, 160], [240, 190, 80], [28, 30, 38]];
  const SCAR = 16, NUM = ['7', '12', '88', '31', '5', '64', '10', '27', '3', '41', '19', '9', '55', '76', '38', '21', 'SC'], TEAM = ['DUSTLINE', 'NIMBO', 'KOI COLA', 'GECKO', 'BOLTO', 'MANGO', 'TUKTUK', 'LUMO'];
  const vx = Array.from({ length: 900 }, () => [0, 0, 0, 0]), ord = [];
  function drawCar(c, s) {
    const jf = c.pit === 3 ? 1 - c.box / c.box0 : 0, lift = jf > 0.14 && jf < 0.93 && !(jf > 0.5 && jf < 0.57) ? 0.28 : 0, fr = c.frame, far = fr ? fr.far : Math.abs(near({ s: cam.s }, { s })) * cam.zf, BODY = c.mesh || (far < 42 ? BODYH : BODYL), MW = BODY.wh || { r: 0.37, a: 0.8, b: 1.11 }, crew = c.pit === 3 && far < 110; if (crew) drawCrew(c, true);
    // the car's own axes in the world: across, along and up from the track
    const O = fr ? fr.O : P(s, c.u, 0), A = fr ? O : P(s, c.u + 0.5, 0), U0 = fr ? O : P(s, c.u, 1), Fw = fr ? O : P(s + 1, c.u, 0), n1 = (a, b) => { const d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; return d.map(x => x / l); };
    const ex = fr ? fr.X : n1(A, O), ez = fr ? fr.Z : n1(U0, O), ey = fr ? fr.Y : n1(Fw, O), ca = Math.cos(c.yaw), sa = Math.sin(c.yaw), rl = cl(-(c.st || 0) * 0.035 - (c.push || 0) * 0.012, -0.07, 0.07);
    const X = ex.map((x, i) => x * ca - ey[i] * sa), Y = ey.map((y, i) => y * ca + ex[i] * sa), Z = ez;
    const W3 = (u, d, h, o) => { o = o || [0, 0, 0]; for (let i = 0; i < 3; i++) o[i] = O[i] + X[i] * u + Y[i] * d + Z[i] * h; return o; };
    const rel = [cam.x - O[0], cam.y - O[1], cam.z - O[2]], eye = [rel[0] * X[0] + rel[1] * X[1] + rel[2] * X[2], rel[0] * Y[0] + rel[1] * Y[1] + rel[2] * Y[2], rel[0] * Z[0] + rel[1] * Z[1] + rel[2] * Z[2] - lift];
    const S = tod.sun, sun = [S[0] * X[0] + S[1] * X[1] + S[2] * X[2], S[0] * Y[0] + S[1] * Y[1] + S[2] * Y[2], S[0] * Z[0] + S[1] * Z[1] + S[2] * Z[2]];
    const lampK = tod.lamp > 0.9 ? 0.98 + 0.24 * Math.cos(s * Math.PI / 40) : 1, el = Math.hypot(eye[0], eye[1], eye[2]) || 1, ev = [eye[0] / el, eye[1] / el, eye[2] / el];
    // shadow
    const sx = -S[0] * 0.5, k0 = tod.lamp > 0.9 ? 0.35 : 0.5; cx.globalAlpha = k0; poly('#05070c', W3(-1.12 + sx, -2.6, 0.01), W3(1.12 + sx, -2.6, 0.01), W3(1.12 + sx * 1.2, 2.6, 0.01), W3(-1.12 + sx * 1.2, 2.6, 0.01)); cx.globalAlpha = k0 * 0.5; poly('#05070c', W3(-1.35 + sx, -2.8, 0.01), W3(1.35 + sx, -2.8, 0.01), W3(1.35 + sx, 2.8, 0.01), W3(-1.35 + sx, 2.8, 0.01)); cx.globalAlpha = 1;
    const T2 = c.trim || TRIM[c.id], hurt = c.dmg > 0.08 ? c.dmg : 0, det = far < 120, fine = far < 60;
    // wheels, the far side first
    const wheel = (k, d, face) => {
      const r = MW.r, h = MW.r, sp = c.s / r, out = eye[0] * k > 1, st = d > 0 ? cl((c.st || 0) * 0.25, -0.3, 0.3) : 0;
      if (!face) for (let i = 0; i < 8; i++) { const a = Math.PI * 2 * i / 8, b = a + Math.PI / 4, m = a + Math.PI / 8, nd = Math.cos(m), nh = Math.sin(m); if (nd * (eye[1] - d - nd * r) + nh * (eye[2] + lift - h - nh * r) <= 0) continue; const g = 26 + 26 * Math.max(0, nh); poly('rgb(' + (g | 0) + ',' + (g | 0) + ',' + (g + 4 | 0) + ')', W3(k * MW.a + st * Math.cos(a) * r, d + Math.cos(a) * r, h + Math.sin(a) * r), W3(k * MW.b + st * Math.cos(a) * r, d + Math.cos(a) * r, h + Math.sin(a) * r), W3(k * MW.b + st * Math.cos(b) * r, d + Math.cos(b) * r, h + Math.sin(b) * r), W3(k * MW.a + st * Math.cos(b) * r, d + Math.cos(b) * r, h + Math.sin(b) * r)); }
      if (!out || !face) return; const disc = (R, col, n) => { cx.fillStyle = col; cx.beginPath(); for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n; if (!proj(W3(k * (MW.b + 0.035) + st * Math.cos(a) * R, d + Math.cos(a) * R, h + Math.sin(a) * R), J)) return; if (i) cx.lineTo(J[0], J[1]); else cx.moveTo(J[0], J[1]); } cx.fill(); };
      disc(r, '#17181c', 14); disc(r * 0.64, '#c9ccd2', 12); disc(r * 0.5, '#3a3d45', 10); if (fine) for (let i = 0; i < 5; i++) { const a = -sp * (c.v > 30 ? 0.13 : 1) + i * 1.2566; seg(W3(k * (MW.b + 0.04), d, h), W3(k * (MW.b + 0.04), d + Math.cos(a) * r * 0.6, h + Math.sin(a) * r * 0.6), 0.055, '#d9dce2'); }
    };
    const ws = eye[0] > 0 ? [[-1, 1.5], [-1, -1.5]] : [[1, 1.5], [1, -1.5]], wn = eye[0] > 0 ? [[1, 1.5], [1, -1.5]] : [[-1, 1.5], [-1, -1.5]]; if (det) for (const q of BODY.open ? ws : ws.concat(wn)) wheel(q[0], q[1], false);
    // body
    let ok = true; for (let i = 0; i < BODY.V.length; i++) { const v = BODY.V[i], q = vx[i], w = hurt ? hurt * 0.16 : 0, u = v[0] + (w ? (hash(c.id + 1, i) - 0.5) * w : 0), d = v[1] + (w ? (hash(i, c.id + 9) - 0.5) * w : 0), h = v[2]; W3(u + rl * (h - 0.4), d, h + lift, J); const wx = J[0] - cam.x, wz = J[2] - cam.z, z = wx * cam.fx + wz * cam.fz; if (z < 0.7) { ok = false; break; } q[0] = VW / 2 + cam.foc * (wx * cam.fz - wz * cam.fx) / z; q[1] = cam.hor - cam.foc * (J[1] - cam.y) / z; q[2] = z; }
    if (ok) {
      ord.length = 0; for (const f of BODY.F) { if (!det && f.b && f.role !== 'glass') continue; const e = f.n[0] * (eye[0] - f.m[0]) + f.n[1] * (eye[1] - f.m[1]) + f.n[2] * (eye[2] - f.m[2]); if (e <= 0) continue; let z = 0; for (const i of f.ids) z += vx[i][2]; f.z = z / f.ids.length - f.b * 6; ord.push(f); }
      ord.sort((a, b) => b.z - a.z); cx.lineJoin = 'round';
      for (const f of ord) {
        let col = f.role === 'main' ? c.col : f.role === 'str' || f.role === 'low' ? T2 : f.role === 'glass' ? [38, 52, 74] : f.role === 'arch' || f.role === 'dark' ? [18, 19, 24] : f.role === 'spB' ? c.col : f.role === 'spF' ? [40, 42, 50] : f.role === 'tail' ? (c.brk ? [255, 70, 50] : [150, 20, 22]) : [240, 240, 220];
        const dl = Math.max(0, f.n[0] * sun[0] + f.n[1] * sun[1] + f.n[2] * sun[2]); let k = (tod.amb + 0.14 * Math.max(0, f.n[2]) + 0.44 * dl) * tod.car, add = 0; k *= lampK; if (f.role === 'tail') k = 1; else if (f.role === 'main' || f.role === 'str' || f.role === 'low') { const rz = 2 * (f.n[0] * ev[0] + f.n[1] * ev[1] + f.n[2] * ev[2]) * f.n[2] - ev[2], ry = 2 * (f.n[0] * ev[0] + f.n[1] * ev[1] + f.n[2] * ev[2]) * f.n[1] - ev[1]; add = Math.pow(dl, 18) * 60 + (rz > 0 ? Math.pow(1 - Math.min(1, rz), 2) * 44 + (Math.abs(rz - 0.3) < 0.09 ? 16 : 0) : 0) * (tod === TOD.night ? 0.5 : 1) + (tod.lamp > 0.9 && ry > 0 && rz > 0.25 && rz < 0.6 ? 34 * (lampK - 0.6) : 0); }
        if (hurt && f.role !== 'glass' && f.role !== 'tail' && hash(c.id * 7 + 3, f.ids[0]) < hurt * 0.55) k *= 0.55;
        const C = (x) => Math.min(255, x * k + add | 0); cx.beginPath(); for (let i = 0; i < f.ids.length; i++) { const q = vx[f.ids[i]]; if (i) cx.lineTo(q[0], q[1]); else cx.moveTo(q[0], q[1]); } cx.closePath();
        if (f.role === 'glass' && fine) { const a = vx[f.ids[0]], b = vx[f.ids[3]], g = cx.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, 'rgb(' + C(30) + ',' + C(38) + ',' + C(54) + ')'); g.addColorStop(1, tod === TOD.night ? '#4a5c86' : tod === TOD.dusk ? '#c98a86' : '#86a9cc'); cx.fillStyle = g; } else cx.fillStyle = 'rgb(' + C(col[0]) + ',' + C(col[1]) + ',' + C(col[2]) + ')';
        cx.fill(); if (det) { cx.strokeStyle = cx.fillStyle; cx.lineWidth = 0.7; cx.stroke(); }
        if (f.role === 'tail' && c.brk && det) { cx.globalCompositeOperation = 'lighter'; glow((vx[f.ids[0]][0] + vx[f.ids[2]][0]) / 2, (vx[f.ids[0]][1] + vx[f.ids[2]][1]) / 2, cam.foc * 0.55 / f.z, '255,60,40', 0.55); cx.globalCompositeOperation = 'source-over'; }
      }
      if (det) for (const q of wn) { if (BODY.open) wheel(q[0], q[1], false); wheel(q[0], q[1], true); }
      if (far < 75 && !c.mesh) { // numbers and names
        const ink = T2[0] + T2[1] + T2[2] > 380 ? '#15171d' : '#ffffff', ink2 = c.col[0] + c.col[1] + c.col[2] > 420 ? '#15171d' : '#ffffff', H = lift, F7 = '800 60px Archivo, Arial, sans-serif', t = (h) => rl * (h - 0.4), L = (txt, a, b, d, col, w, h, f) => label(txt, W3(a[0] + t(a[2]), a[1], a[2] + H), W3(b[0] + t(b[2]), b[1], b[2] + H), W3(d[0] + t(d[2]), d[1], d[2] + H), col, w, h, f);
        if (eye[2] > 1.5) L((c.num || NUM[c.id]), [-0.42, 0.05, 1.475], [0.42, 0.05, 1.475], [-0.42, -0.78, 1.475], ink, 80, 70, F7);
        if (eye[1] < -2.6) { L((c.num || NUM[c.id]), [-0.36, -2.53, 0.87], [0.36, -2.53, 0.87], [-0.36, -2.53, 0.6], ink, 120, 46, '800 44px Archivo, Arial, sans-serif'); L((c.team || (c.id === SCAR ? 'SAFETY CAR' : TEAM[c.id % 8])), [-0.9, -2.54, 1.19], [0.9, -2.54, 1.19], [-0.9, -2.42, 0.98], ink2, 300, 38, '800 34px Archivo, Arial, sans-serif'); }
        if (eye[0] > 1.3) { L((c.num || NUM[c.id]), [1.075, -0.6, 0.9], [1.075, 0.25, 0.9], [1.1, -0.6, 0.38], ink2, 90, 56, '800 58px Archivo, Arial, sans-serif'); } else if (eye[0] < -1.3) L((c.num || NUM[c.id]), [-1.075, 0.25, 0.9], [-1.075, -0.6, 0.9], [-1.1, 0.25, 0.38], ink2, 90, 56, '800 58px Archivo, Arial, sans-serif');
      }
    }
    if (c.id === SCAR) { const on = performance.now() % 500 < 250; for (const k of [-1, 1]) { poly('#23252c', W3(k * 0.12, -0.5, 1.5), W3(k * 0.56, -0.5, 1.5), W3(k * 0.56, -0.5, 1.66), W3(k * 0.12, -0.5, 1.66)); poly((k > 0) === on ? '#ffb000' : '#7a5200', W3(k * 0.14, -0.52, 1.52), W3(k * 0.54, -0.52, 1.52), W3(k * 0.54, -0.52, 1.64), W3(k * 0.14, -0.52, 1.64)); if ((k > 0) === on && proj(W3(k * 0.34, -0.52, 1.58), J)) { cx.globalCompositeOperation = 'lighter'; glow(J[0], J[1], cam.foc * 1.1 / J[2], '255,170,0', 0.8); cx.globalCompositeOperation = 'source-over'; } } }
    if (crew) drawCrew(c, false);
  }
  function glow(x, y, r, rgb, a) { if (r < 1) return; const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2); }

  // ----- the sky and the far hills turn with the camera -----
  const CLOUD = []; for (let i = 0; i < 16; i++) CLOUD.push([i / 16 * 6.283 + hash(i, 3) * 0.3, 0.1 + hash(i, 5) * 0.34, 0.6 + hash(i, 7) * 0.9]);
  const STAR = []; for (let i = 0; i < 420; i++) STAR.push([hash(i, 1) * 6.283, 0.05 + hash(i, 2) * 0.75, hash(i, 4)]);
  function sky(t) {
    const H = cam.hor, g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, tod.sky[0]); g.addColorStop(0.62, tod.sky[1]); g.addColorStop(1, tod.sky[2]); cx.fillStyle = g; cx.fillRect(0, 0, VW, H + 1);
    const hd = Math.atan2(cam.fx, cam.fz), X = (a) => { let d = a - hd; d -= Math.round(d / 6.28318) * 6.28318; return Math.abs(d) > 1.2 ? null : VW / 2 + Math.tan(d) * cam.foc; }, px = VH / 480;
    if (tod === TOD.night) for (const q of STAR) { const x = X(q[0]); if (x == null) continue; cx.globalAlpha = 0.35 + 0.6 * q[2]; cx.fillStyle = '#dfe8ff'; cx.fillRect(x, H - q[1] * cam.foc, 1.2 * px, 1.2 * px); } cx.globalAlpha = 1;
    const sx = X(tod === TOD.dusk ? 0.7 : tod === TOD.night ? 2.4 : 1.6); if (sx != null) { const y = H - cam.foc * (tod === TOD.dusk ? 0.07 : 0.42); cx.globalCompositeOperation = 'lighter'; glow(sx, y, cam.foc * 0.4, tod === TOD.night ? '120,140,190' : tod === TOD.dusk ? '255,170,90' : '255,244,210', 0.55); cx.globalCompositeOperation = 'source-over'; cx.fillStyle = tod === TOD.night ? '#e8edf8' : '#fff3cf'; cx.beginPath(); cx.arc(sx, y, cam.foc * 0.03, 0, 7); cx.fill(); }
    cx.fillStyle = tod.cloud; for (const q of CLOUD) { const x = X(q[0] + t * 0.0016); if (x == null) continue; const y = H - q[1] * cam.foc, r = cam.foc * 0.05 * q[2]; cx.globalAlpha = tod.ca * 0.34; for (let i = 0; i < 6; i++) { cx.beginPath(); cx.ellipse(x + (i - 2.5) * r * 0.95, y - Math.sin(i * 1.2) * r * 0.35, r * (1.1 + 0.4 * Math.sin(i * 2.1 + q[0])), r * 0.52, 0, 0, 7); cx.fill(); } } cx.globalAlpha = 1;
    for (let j = 0; j < 2; j++) { cx.fillStyle = tod.hill[j]; cx.beginPath(); cx.moveTo(0, H + 2); const n = 60; for (let i = 0; i <= n; i++) { const x = VW * i / n, a = hd + Math.atan((x - VW / 2) / cam.foc), h = j ? 0.018 + 0.012 * Math.sin(a * 11) + 0.007 * Math.sin(a * 27 + 2) : 0.05 + 0.022 * Math.sin(a * 5 + 1) + 0.014 * Math.sin(a * 13) + 0.004 * Math.sin(a * 41); cx.lineTo(x, H - h * cam.foc); } cx.lineTo(VW, H + 2); cx.fill(); }
  }
  const ADS = [['DUSTLINE 500', '#ff5a1f', '#15171d'], ['KOI COLA', '#c8202c', '#ffffff'], ['GECKO GRIP TYRES', '#1f7a4a', '#ffffff'], ['MANGO FUEL', '#ffb21f', '#15171d'], ['NIMBO AIR', '#2456b8', '#ffffff'], ['TUKTUK EXPRESS', '#f4f2ec', '#15171d']];
  const CAMS = [['Chase', 'ท้ายรถ'], ['High', 'มุมสูง'], ['In car', 'ในรถ'], ['Trackside', 'ข้างสนาม'], ['TV', 'ถ่ายทอดสด']], SHOW = [3, 0, 3, 1, 2]; let camSel = 0, camNow = 0, camT = 0, camSpot = null;
  function aim(r, dt) { // place the camera; returns false for the fixed trackside ones, which look any way they like
    const m = r.me; cam.u += (m.u - cam.u) * Math.min(1, dt * 5); let mode = camSel; if (mode === 4) { camT += dt; mode = SHOW[(camT / 11 | 0) % SHOW.length]; } if (m.pit === 3 || r.state === 'count') mode = mode === 3 || mode === 2 ? 0 : mode; if (mode !== camNow) { camNow = mode; cam.bk = null; cam.zoom = null; camSpot = null; } r.view = mode;
    const land = VW > VH, sh = mode === 3 || m.pit === 3 ? 0 : m.wall > 0 || m.slip > 3 ? 0.12 : r.bump > 0.3 ? 0.18 : m.draft > 0.4 && m.v > 60 ? 0.018 * m.draft : 0; cam.base = land ? VW * 0.56 : VW * 0.95;
    if (mode === 3) {
      if (camSpot == null || m.s > camSpot + 95 || m.s < camSpot - 330) camSpot = Math.ceil((m.s + 20) / 330) * 330 + 40; const pm = mod(camSpot), pit = pm > TR.pitIn - 40 || pm < TR.pitOut - TR.L + 40, c = P(camSpot, pit ? -13.6 : -8, 0), y = pit ? 6 : 3.6; cam.s = camSpot; cam.x = c[0]; cam.y = y; cam.z = c[2];
      const t = P(m.s + m.v * 0.05, m.u, 0.8); let fx = t[0] - c[0], fz = t[2] - c[2]; const l = Math.hypot(fx, fz) || 1; cam.fx = fx / l; cam.fz = fz / l; const z = cl(l * VW / (land ? 34 : 17), VW * 0.55, VW * 5); cam.zoom = cam.zoom == null ? z : cam.zoom + (z - cam.zoom) * Math.min(1, dt * 5); cam.foc = cam.zoom; cam.hor = VH * 0.56 + cam.foc * (t[1] - y) / l; cam.zf = cl(cam.base / cam.foc, 0.12, 1.2); return false;
    }
    const want = m.pit === 3 ? 9.5 : mode === 1 ? 24 : mode === 2 ? 0.1 : 12.4; cam.bk = cam.bk == null ? want : cam.bk + (want - cam.bk) * Math.min(1, dt * 2.5); const hi = mode === 1 ? 11 : mode === 2 ? 1.42 : 4.4 - (12.4 - cam.bk) * 0.2, cs = cam.s = m.s - cam.bk, c = P(cs, mode === 2 ? m.u : cam.u, hi), t = mode === 2 ? P(m.s + 26, m.u + 0.3, 0) : P(m.s + 20, cam.u * 0.75 + 2.2, 0);
    cam.x = c[0] + (Math.random() - 0.5) * sh; cam.y = c[1] + (Math.random() - 0.5) * sh; cam.z = c[2]; const fx = t[0] - c[0], fz = t[2] - c[2], l = Math.hypot(fx, fz); cam.fx = fx / l; cam.fz = fz / l; cam.foc = cam.base * (mode === 1 ? 1.05 : mode === 2 ? 0.9 : 1); cam.zf = 1; cam.hor = VH * (mode === 1 ? (land ? 0.16 : 0.22) : mode === 2 ? 0.44 : land ? 0.34 : 0.36); return true;
  }
  function banner(g, txt) { const q = ADS[(g / 40 % 6 + 6) % 6 | 0], L = 14, u = W - 0.06; poly(q[1], P(g, u, 0.12), P(g + L, u, 0.12), P(g + L, u, 1.3), P(g, u, 1.3)); if (txt) label(q[0], P(g + L, u, 1.3), P(g, u, 1.3), P(g + L, u, 0.12), q[2], 560, 60, '800 46px Archivo, Arial, sans-serif'); }
  function render(r, dt) {
    const m = r.me, T = performance.now() / 1000, fwd = aim(r, dt), cs = cam.s;
    sky(T); const hz = cl(cam.hor, -VH, VH * 2), gg = cx.createLinearGradient(0, hz, 0, Math.max(hz + 1, VH)); gg.addColorStop(0, tint('land', 96, 140, 78)); gg.addColorStop(0.25, tint('land', 80, 128, 56)); gg.addColorStop(1, tint('land', 70, 116, 48)); cx.fillStyle = gg; cx.fillRect(0, Math.max(0, hz), VW, Math.max(0, VH - Math.max(0, hz)));
    let list = []; if (fwd) for (let d = -8 - (((cs - 8) % 5) + 5) % 5; d < 640;) { const w = d < 90 ? 5 : d < 260 ? 10 : 20; list.push([cs + d, w]); d += w; }
    else { for (let d = -420; d < 420;) { const a = Math.abs(d + 5) * cam.zf, w = a < 70 ? 5 : a < 200 ? 10 : 20; list.push([cs + d, w]); d += w; } list.sort((a, b) => Math.abs(a[0] + a[1] / 2 - cs) - Math.abs(b[0] + b[1] / 2 - cs)); }
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i][0], w = list[i][1]; if (!fwd) { const p = P(s + w / 2, 9, 0), z = (p[0] - cam.x) * cam.fx + (p[2] - cam.z) * cam.fz; if (z < -26) continue; } const e = s + w + 0.14, ms = mod(s + 0.01), idx = Math.round(ms / 5), odd = (idx / 4 | 0) & 1, bk = bankAt(s), lit = (1 + bk * 0.25) * (tod.lamp > 0.9 ? 0.96 + 0.26 * Math.cos((s + w / 2) * Math.PI / 40) : 1), d = Math.abs(s - cs) * cam.zf, nr = d < 90, mid = d < 220;
      const pit = ms > TR.pitIn - 30 || ms < TR.pitOut - TR.L + 30, turn = at(TR.k, ms) > 0, stands = turn || ms < TR.front || ms > TR.t2 + 380;
      strip(s, e, -80, pit ? -13 : -4, odd ? tint('land', 88, 142, 62) : tint('land', 78, 130, 54));
      if (pit) { strip(s, e, -13, -4, tint('road', 92, 97, 107)); strip(s, e, -4.6, -4.3, tint('road', 240, 240, 234)); strip(s, e, -8.3, -8.15, tint('road', 200, 202, 208)); const boxes = ms < 90 || ms > TR.L - 80; if (boxes && (idx & 1)) strip(s, e, -11.8, -8.6, tint('road', 116, 122, 134));
        poly(tint('stand', 226, 222, 212), P(s, -13, 0), P(e, -13, 0), P(e, -13, 1), P(s, -13, 1)); poly(tint('stand', 200, 60, 46), P(s, -13, 1), P(e, -13, 1), P(e, -13, 1.2), P(s, -13, 1.2));
        if (boxes && mid) { const q = ADS[(idx >> 1) % 6]; if ((idx & 1) === 0) { poly(q[1], P(s + 0.6, -14.2, 2.7), P(s + w - 0.6, -14.2, 2.7), P(s + w - 0.6, -17, 3.1), P(s + 0.6, -17, 3.1)); poly(tint('stand', 60, 64, 74), P(s + 0.6, -14.2, 2.4), P(s + w - 0.6, -14.2, 2.4), P(s + w - 0.6, -14.2, 2.7), P(s + 0.6, -14.2, 2.7)); seg(P(s + 0.7, -14.2, 0), P(s + 0.7, -14.2, 2.5), 0.12, '#8b909a'); seg(P(s + w - 0.7, -14.2, 0), P(s + w - 0.7, -14.2, 2.5), 0.12, '#8b909a'); } } }
      if (nr) for (let q = 0; q < 5; q++) { const u = -4.5 - hash(idx, 50 + q) * 24, x = s + hash(idx, 60 + q) * w; if (u < (pit ? -14 : -4.4)) seg(P(x, u, 0.02), P(x + 0.5, u - 0.9, 0.02), 0.22, tint('land', 60 + q * 9, 108 + q * 9, 44)); }
      if (fwd && d < 330 && !pit) for (let g = Math.ceil(s / 20) * 20; g < s + w; g += 20) { // the infield: campers, tents and trees, furthest from the track first
        const n = g / 20, u = -24 - hash(n, 41) * 34, kd = hash(n, 42), C = CR[hash(n, 43) * 9 | 0]; if (kd < 0.34) { const bx = (a, b, h0, h1, col) => { const z = (k) => tint('stand', col[0], col[1], col[2], k); poly(z(0.8), P(g, a, h0), P(g, b, h0), P(g, b, h1), P(g, a, h1)); poly(z(0.66), P(g, b, h0), P(g + 7, b, h0), P(g + 7, b, h1), P(g, b, h1)); poly(z(1), P(g, a, h1), P(g, b, h1), P(g + 7, b, h1), P(g + 7, a, h1)); }; bx(u - 1.3, u + 1.3, 0.4, 3, [236, 236, 232]); poly(tint('stand', C[0], C[1], C[2]), P(g, u + 1.32, 1.1), P(g + 7, u + 1.32, 1.1), P(g + 7, u + 1.32, 1.6), P(g, u + 1.32, 1.6)); poly(tod.lamp ? '#ffe2a0' : '#3a4658', P(g - 0.02, u - 0.8, 1.8), P(g - 0.02, u + 0.8, 1.8), P(g - 0.02, u + 0.8, 2.6), P(g - 0.02, u - 0.8, 2.6)); }
        else if (kd < 0.55) { const t = P(g + 2, u, 3.4), z = (k) => tint('stand', C[0], C[1], C[2], k); poly(z(0.75), P(g + 4, u + 2.4, 1.5), P(g, u + 2.4, 1.5), t); poly(z(1), P(g, u - 2.4, 1.5), P(g, u + 2.4, 1.5), t); for (const q of [-2.3, 2.3]) seg(P(g, u + q, 0), P(g, u + q, 1.5), 0.1, '#c9ced8'); }
        else if (kd < 0.85) { const h = 4 + kd * 5; seg(P(g, u, 0), P(g, u, h * 0.5), 0.45, tint('land', 92, 66, 44)); for (let q = 0; q < 3; q++) poly(tint('land', 40 + q * 12, 88 + q * 14, 42 + q * 6), P(g, u - 2.4 + q * 0.6, h * (0.26 + q * 0.2)), P(g, u + 2.4 - q * 0.6, h * (0.26 + q * 0.2)), P(g, u, h * (0.72 + q * 0.17))); }
      }
      strip(s, e, -4, 0, tint('road', 124, 128, 136));
      const v = (hash(idx, 1) - 0.5) * 0.05 + (hash(idx >> 3, 2) - 0.5) * 0.09; strip(s, e, 0, W, tint('road', 70, 73, 83, lit + v));
      if (mid) for (let q = 0; q < 6; q++) if (hash(idx * 6 + q, 8) < 0.4) strip(s, s + w * 0.96, q * 3 + 0.05, q * 3 + 3, tint('road', 70, 73, 83, lit + v + (hash(q, idx) - 0.5) * 0.1)); /* patches of newer and older tarmac */
      strip(s, e, 3.5, 5.3, tint('road', 57, 60, 69, lit)); strip(s, e, 7.8, 9.8, tint('road', 58, 61, 70, lit)); strip(s, e, 12.4, 13.6, tint('road', 62, 65, 75, lit)); /* the dark lines worn in by the tyres */
      if (nr) { seg(P(s, 6, 0.01), P(e, 6, 0.01), 0.05, 'rgba(20,22,28,.5)'); seg(P(s, 12, 0.01), P(e, 12, 0.01), 0.05, 'rgba(20,22,28,.5)'); if (idx % 4 === 0) seg(P(s, 0.7, 0.01), P(s, W - 0.7, 0.01), 0.05, 'rgba(20,22,28,.4)'); if (hash(idx >> 2, 21) < 0.3) { const u = 3 + hash(idx >> 2, 22) * 11, k = (idx & 3) * 0.35; seg(P(s, u + k, 0.012), P(e, u + k + 0.35, 0.012), 0.17, 'rgba(14,15,19,.3)'); seg(P(s, u + k + 1.5, 0.012), P(e, u + k + 1.85, 0.012), 0.17, 'rgba(14,15,19,.3)'); } }
      strip(s, e, 0, 0.6, tint('road', 255, 208, 60)); strip(s, e, 0.75, 0.95, tint('road', 255, 208, 60)); strip(s, e, W - 0.6, W, tint('road', 235, 232, 224));
      if ((idx >> 1) % 3 < 2 && !turn) strip(s, e, 9 - 0.12, 9 + 0.12, tint('road', 208, 210, 216));
      if (ms < 3 || ms > TR.L - 3 || (ms < 5 && w > 5)) for (let q = 0; q < 18; q++) for (let h = 0; h < 4; h++) poly((q + h) & 1 ? '#16161a' : tint('road', 244, 242, 236), P(h * 1.2 + s, q, 0.02), P(h * 1.2 + s, q + 1, 0.02), P(h * 1.2 + 1.2 + s, q + 1, 0.02), P(h * 1.2 + 1.2 + s, q, 0.02));
      const a = P(s, W, 0), b = P(e, W, 0), a1 = F(s, 0, 1.4), b1 = F(e, 0, 1.4), a2 = F(s, 0, 1.7), b2 = F(e, 0, 1.7);
      if (stands) {
        poly(tint('stand', 58, 62, 72), F(s, 16, 0), F(e, 16, 0), F(e, 16, 15), F(s, 16, 15));
        for (let k = 6; k >= 0; k--) {
          const o = 4 + k * 1.75, y = 2.6 + k * 1.15; poly(tint('stand', k & 1 ? 98 : 112, k & 1 ? 102 : 116, k & 1 ? 114 : 128), F(s, o, y), F(e, o, y), F(e, o, y + 1.2), F(s, o, y + 1.2));
          const n = w > 10 ? 3 : w > 5 ? 4 : d < 45 ? 6 : 5; for (let j = 0; j < n; j++) { const v = hash(idx * 9 + j, k + 3); if (v < 0.1) continue; const C = CR[v * 97 % 9 | 0], sk = SKIN[v * 53 % 3 | 0], up = hash(j + idx, k) < 0.35 ? Math.max(0, Math.sin(T * 5 + v * 40)) * 0.28 : 0, x0 = s + w * (j + 0.14) / n, x1 = s + w * (j + 0.78) / n, y0 = y + 0.1 + up; put(tint('stand', C[0], C[1], C[2]), F(x0, o - 0.1, y0), F(x1, o - 0.1, y0), F(x1, o - 0.1, y0 + 0.62), F(x0, o - 0.1, y0 + 0.62)); if (d < 100) { const hd = F((x0 + x1) / 2, o - 0.12, y0 + 0.76); dot(tint('stand', sk[0], sk[1], sk[2]), hd, 0.17); if (d < 50 && v < 0.75) { hd[1] += 0.06; dot(tint('stand', C[2], C[0], C[1]) + ' ', hd, 0.15); } if (d < 60 && up > 0.05) { const a = F(x0, o - 0.12, y0 + 0.5), b = F(x0 - 0.05, o - 0.12, y0 + 1.05); seg(a, b, 0.1, tint('stand', sk[0], sk[1], sk[2])); } } }
        }
        empty();
        poly(tint('stand', 232, 234, 238), F(s, 5.5, 13.2), F(e, 5.5, 13.2), F(e, 17, 15.2), F(s, 17, 15.2)); poly(tint('stand', odd ? 210 : 240, odd ? 60 : 240, odd ? 46 : 236), F(s, 5.5, 12.7), F(e, 5.5, 12.7), F(e, 5.5, 13.3), F(s, 5.5, 13.3));
        if (idx % 4 === 0 && mid) { seg(F(s, 6, 2.6), F(s, 6, 13), 0.18, tint('stand', 150, 156, 168)); const fl = CR[(idx >> 2) % 9], wv = Math.sin(T * 6 + idx) * 0.3; seg(F(s, 5.5, 13.2), F(s, 5.5, 16), 0.09, '#cfd3da'); poly(tint('stand', fl[0], fl[1], fl[2]), F(s, 5.5, 16), F(s + 1.8, 5.5 + wv, 15.9), F(s + 1.8, 5.5 + wv, 14.9), F(s, 5.5, 15)); }
      } else {
        poly(tint('land', 66, 112, 50), F(s, 1, 0), F(e, 1, 0), F(e, 16, 5), F(s, 16, 5)); if (mid && hash(idx, 31) < 0.5) { const o = 9 + hash(idx, 32) * 9, y = (o - 1) / 3, h = 4 + hash(idx, 33) * 3.5; seg(F(s, o, y), F(s, o, y + h * 0.5), 0.4, tint('land', 92, 66, 44)); for (let q = 0; q < 3; q++) poly(tint('land', 44 + q * 10, 92 + q * 12, 44 + q * 6), F(s - 2.1 + q * 0.5, o, y + h * (0.28 + q * 0.2)), F(s + 2.1 - q * 0.5, o, y + h * (0.28 + q * 0.2)), F(s, o, y + h * (0.72 + q * 0.17))); }
      }
      // floodlights
      for (let g = Math.ceil(s / 80) * 80; g < s + w; g += 80) if (d < 420) { const top = F(g, 3, 21); seg(F(g, 3, 0), top, 0.35, tint('stand', 140, 146, 158)); poly(tod.lamp ? '#fffbe6' : '#c9ced8', F(g - 2.2, 2.4, 20.4), F(g + 2.2, 2.4, 20.4), F(g + 2.2, 2.4, 22.6), F(g - 2.2, 2.4, 22.6)); if (tod.lamp && proj(top, J)) { cx.globalCompositeOperation = 'lighter'; glow(J[0], J[1], Math.min(VH * 0.4, cam.foc * 11 / J[2]), '255,240,200', 0.7 * tod.lamp); cx.globalCompositeOperation = 'source-over'; } }
      poly(tint('stand', 226, 222, 212), a, b, b1, a1); poly(odd ? tint('stand', 194, 59, 46) : tint('stand', 239, 236, 228), a1, b1, b2, a2);
      if (mid && hash(idx, 71) < 0.42) { const h = 0.35 + hash(idx, 72) * 0.6; seg(P(s + 0.2, W - 0.05, h), P(s + w * (0.5 + hash(idx, 73) * 0.5), W - 0.05, h + 0.08), 0.1, 'rgba(24,24,30,.38)'); } /* where cars have leaned on it */
      if (fwd && d > 3) for (let g = Math.ceil(s / 40) * 40; g < s + w; g += 40) banner(g, mid);
      if (mid) { // catch fence
        cx.globalAlpha = 0.13; poly('#dfe6f0', a2, b2, F(e, -0.8, 6.2), F(s, -0.8, 6.2)); cx.globalAlpha = 1; seg(F(s, 0, 1.7), F(s, -0.1, 4.6), 0.1, tint('stand', 176, 182, 192)); seg(F(s, -0.1, 4.6), F(s, -1, 6.3), 0.1, tint('stand', 176, 182, 192)); if (nr) for (const h of [2.6, 3.5, 4.4]) seg(F(s, -0.05, h), F(e, -0.05, h), 0.03, 'rgba(220,226,236,.55)'); seg(F(s, -1, 6.3), F(e, -1, 6.3), 0.06, tint('stand', 176, 182, 192));
      }
      if (idx === 1 || (w > 5 && ms < 10)) { // the start gantry and the scoring tower
        const y = 8.4, g0 = P(s, -4, 0), g1 = P(s, -4, 9.6); seg(g0, g1, 0.5, tint('stand', 90, 96, 108)); poly('#15171d', P(s, -4, y), F(s, 0.5, y), F(s, 0.5, y + 1.7), P(s, -4, y + 1.7)); label('DUSTLINE 500', P(s, -2, y + 1.6), F(s, -1, y + 1.6), P(s, -2, y + 0.1), '#ff7a3f', 560, 60, '800 54px Archivo, Arial, sans-serif');
        poly('#15171d', P(s, -26, 0), P(s, -21, 0), P(s, -21, 26), P(s, -26, 26)); const o = r.order || standing(r); for (let q = 0; q < Math.min(10, o.length); q++) label((q + 1) + '  ' + NUM[o[q].id], P(s, -26, 25 - q * 2.4), P(s, -21, 25 - q * 2.4), P(s, -26, 23 - q * 2.4), o[q].id ? '#ffd23f' : '#ff7a3f', 110, 44, '800 40px Archivo, Arial, sans-serif');
      }
    }
    if (!fwd) for (let g = Math.ceil((cs - 200) / 40) * 40; g < cs + 200; g += 40) banner(g, true);
    const vis = [], all = r.sc ? r.cars.concat(r.sc) : r.cars; for (const q of all) { if (r.view === 2 && q === m) continue; const d = near({ s: cs }, q); if (Math.abs(d) > 520) continue; const p = P(q.s, q.u, 0.5), z = (p[0] - cam.x) * cam.fx + (p[2] - cam.z) * cam.fz; if (z > 0.5) vis.push([z, q]); }
    vis.sort((x, y) => y[0] - x[0]); for (const [, q] of vis) drawCar(q, q.s);
    if (r.fx) drawFx(r);
    // speed: streaks at the edges, more of them in a tow
    const z = cl((m.v - 62) / 26, 0, 1) * (0.35 + 0.65 * m.draft); if (z > 0.05 && !m.pit && r.view !== 3 && r.view !== 1) { cx.strokeStyle = '#ffffff'; cx.lineWidth = Math.max(1, VH / 520); for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283, q = 0.62 + Math.random() * 0.25, x = Math.cos(a) * VW * 0.62, y = Math.sin(a) * VH * 0.62; if (Math.abs(x) < VW * 0.3) continue; cx.globalAlpha = 0.16 * z; cx.beginPath(); cx.moveTo(VW / 2 + x * q, cam.hor + 20 + y * q); cx.lineTo(VW / 2 + x * (q + 0.16), cam.hor + 20 + y * (q + 0.16)); cx.stroke(); } cx.globalAlpha = 1; }
    if (r.view === 2) { // the bonnet and the windscreen frame
      const lk = tod.lamp > 0.9 ? 0.98 + 0.24 * Math.cos(m.s * Math.PI / 40) : 1, k = VH / 100, j = Math.sin(m.s * 0.9) * 0.12 * k * cl(m.v / 80, 0, 1), y0 = VH - 21 * k + j, X = (x) => VW / 2 + x * k - (m.st || 0) * 1.2 * k, C = (a, q) => css(a.map(x => Math.min(255, x * q * lk * (tod === TOD.night ? 0.85 : 1))), 1);
      const g = cx.createLinearGradient(0, y0, 0, VH); g.addColorStop(0, C(m.col, 1.08)); g.addColorStop(1, C(m.col, 0.62)); cx.fillStyle = g; cx.beginPath(); cx.moveTo(X(-62), VH + 2); cx.quadraticCurveTo(X(-50), y0 + 3 * k, X(-34), y0); cx.quadraticCurveTo(X(0), y0 - 3 * k, X(34), y0); cx.quadraticCurveTo(X(50), y0 + 3 * k, X(62), VH + 2); cx.fill();
      cx.fillStyle = C(TRIM[0], 0.95); cx.beginPath(); cx.moveTo(X(-9), y0 - 1.4 * k); cx.lineTo(X(9), y0 - 1.4 * k); cx.lineTo(X(17), VH + 2); cx.lineTo(X(-17), VH + 2); cx.fill(); cx.fillStyle = '#14161c'; cx.fillRect(0, 0, VW, 3.2 * k); cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(VW * 0.045, 0); cx.lineTo(0, VH * 0.62); cx.fill(); cx.beginPath(); cx.moveTo(VW, 0); cx.lineTo(VW * 0.955, 0); cx.lineTo(VW, VH * 0.62); cx.fill();
    }
  }

  // ----- the screen: buttons, dials, menus, sound -----
  let root = null, R = null, raf = 0, last = 0, acc = 0, paused = false, speed = 1, laps = 20, au = null, opt = {}, owe = 0, wait = 0, msg = '', msgT = 0; const key = {}, held = {};
  const $q = (s) => root.querySelector(s);
  const CSS = '#sw{position:fixed;inset:0;z-index:60;background:#0c0e14;color:#fff;font-family:Archivo,system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden}#sw canvas.v{position:absolute;inset:0;width:100%;height:100%;image-rendering:auto}' +
    '#sw .top{position:absolute;left:0;right:0;top:0;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 0;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;pointer-events:none}#sw .bx{background:rgba(12,14,20,.74);border-radius:4px;padding:6px 10px;font-size:12px;line-height:1.35}#sw .bx b{font-size:24px;font-variant-numeric:tabular-nums}' +
    '#sw .bars{margin-top:6px;width:128px}#sw .swb{display:flex;align-items:center;gap:6px;font-size:11px}#sw .swb i{flex:1;height:6px;background:rgba(255,255,255,.2);border-radius:2px;overflow:hidden}#sw .swb i u{display:block;height:100%;background:#45d483}#sw .swb span{width:46px}' +
    '#sw button{font:inherit;color:#fff;background:rgba(12,14,20,.72);border:2px solid rgba(255,255,255,.35);border-radius:8px;cursor:pointer;min-height:44px}#sw button:focus-visible{outline:3px solid #ffd23f}#sw button.on{background:#ff5a1f;border-color:#ff5a1f;color:#14100c}#sw .pad button.lit{background:linear-gradient(to top,#ff5a1f var(--f,100%),rgba(12,14,20,.72) var(--f,100%));border-color:#fff}#sw .sm{font-size:13px;font-weight:700;padding:0 12px;pointer-events:auto}' +
    '#sw .pad{position:absolute;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);display:flex;gap:10px}#sw .pad.l{left:14px}#sw .pad.r{right:14px}#sw .pad button{width:74px;height:74px;font-size:26px;font-weight:800}#sw .pad.r button{font-size:14px}' +
    '#sw .side{position:absolute;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 106px);display:flex;flex-direction:column;gap:8px;align-items:stretch}#sw .msg{position:absolute;left:0;right:0;top:27%;text-align:center;font-weight:800;font-size:28px;text-shadow:0 2px 0 #000,0 0 10px #000;pointer-events:none}' +
    '#sw.inmenu .top,#sw.inmenu .side,#sw.inmenu .pad,#sw.inmenu .msg{visibility:hidden}#sw .menu{position:absolute;inset:0;background:rgba(8,10,16,.8);overflow:auto;touch-action:pan-y;display:flex}#sw .in{margin:auto;width:min(440px,100%);padding:24px 18px;box-sizing:border-box}#sw h2{font-size:38px;line-height:1.05;margin:0 0 8px}#sw p{margin:0 0 12px;line-height:1.5;color:#d3d7e0}#sw .row{display:flex;gap:8px;margin:0 0 12px}#sw .row button{flex:1;font-weight:700;padding:8px 4px}#sw .row small{display:block;font-weight:400;font-size:12px}#sw .go{width:100%;background:#ff5a1f;border-color:#ff5a1f;color:#14100c;font-weight:800;font-size:19px;margin-bottom:10px}#sw .wide{width:100%;margin-bottom:10px;font-weight:700}' +
    '#sw .flag{position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 96px);background:#ffd23f;color:#15171d;font-weight:800;font-size:14px;padding:5px 14px;border-radius:4px;white-space:nowrap}#sw .flag[hidden]{display:none}#sw.inmenu .flag{visibility:hidden}' +
    '#sw .cars{margin-top:6px;width:128px}#sw .cars b{font-size:12px}#sw .cars em{display:block;font-style:normal;color:#ffd23f}#sw .cars div{display:flex;justify-content:space-between}#sw .cars span{color:#ff8a4d;letter-spacing:1px}' +
    '#sw .up{display:flex;gap:10px;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,.14);padding:10px 0}#sw .up small{display:block;color:#d3d7e0;font-size:13px;line-height:1.4}#sw .up button{min-width:84px;font-weight:700}#sw button:disabled{opacity:.45;cursor:default}#sw .up+.go{margin-top:16px}' +
    '#sw table{width:100%;border-collapse:collapse;margin:0 0 14px;font-variant-numeric:tabular-nums}#sw td{padding:5px 6px;border-bottom:1px solid rgba(255,255,255,.14);font-size:14px}#sw td:last-child{text-align:right}#sw tr.me td{background:#ff5a1f;color:#14100c;font-weight:700}';
  const clock = (t) => (t / 60 | 0) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60).toFixed(2);
  const num = (n) => Math.round(n).toLocaleString('en-US');
  function say(t, s) { msg = t; msgT = s || 2; }
  // how sharp the picture is: it starts high and steps down by itself on a slow machine
  const QL = [1000, 760, 560, 400, 270]; let ql = 0, slow = 0, warm = 0;
  function pace(dt) { if (document.hidden || dt > 0.09) return; if (++warm < 90) return; slow = slow * 0.98 + (dt > 0.0215 ? 1 : 0) * 0.02; if (slow > 0.45 && ql < QL.length - 1) { ql++; slow = 0; warm = 0; size(); } }
  function size() { const w = root.clientWidth, h = root.clientHeight, k = Math.min(w, h) / Math.min(QL[ql], Math.min(w, h) * Math.min(2, window.devicePixelRatio || 1)); VW = Math.round(w / k); VH = Math.round(h / k); cv.width = VW; cv.height = VH; }
  function sound(on) {
    try {
      if (!on) { if (au) { au.g.gain.value = 0; au.c.close(); au = null; } return; }
      if (au) return; const C = window.AudioContext || window.webkitAudioContext, c = new C(), g = c.createGain(), f = c.createBiquadFilter(), a = c.createOscillator(), b = c.createOscillator();
a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.frequency.value = 700; a.connect(f); b.connect(f); f.connect(g); g.connect(c.destination); g.gain.value = 0; a.start(); b.start();
      const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      const loop = (type, fr, Q) => { const n = c.createBufferSource(), q = c.createBiquadFilter(), v = c.createGain(); n.buffer = nb; n.loop = true; q.type = type; q.frequency.value = fr; q.Q.value = Q; v.gain.value = 0; n.connect(q); q.connect(v); v.connect(c.destination); n.start(0, Math.random()); return { q, v }; };
      const o2 = c.createOscillator(), v2 = c.createGain(), pn = c.createStereoPanner ? c.createStereoPanner() : null; o2.type = 'sawtooth'; v2.gain.value = 0; const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 900; o2.connect(f2); f2.connect(v2); if (pn) { v2.connect(pn); pn.connect(c.destination); } else v2.connect(c.destination); o2.start();
      au = { c, g, a, b, nb, crowd: loop('bandpass', 900, 0.6), wind: loop('lowpass', 500, 0.3), skid: loop('bandpass', 2300, 5), o2, v2, pn, cheer: 0, side: {} };
    } catch (e) { au = null; }
  }
  function burst(fr, len, vol, type) { if (!au) return; const c = au.c, n = c.createBufferSource(), q = c.createBiquadFilter(), v = c.createGain(), t = c.currentTime; n.buffer = au.nb; q.type = type || 'lowpass'; q.frequency.setValueAtTime(fr, t); q.frequency.exponentialRampToValueAtTime(Math.max(40, fr * 0.35), t + len); v.gain.setValueAtTime(vol * Save.d.set.vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(q); q.connect(v); v.connect(c.destination); n.start(t, Math.random()); n.stop(t + len); }
  let radT = 0; const radio = (txt, force) => { // the spotter on the radio, in English like the co-driver
    try { const S = window.speechSynthesis; if (!au || !S || Save.d.set.voice === 0 || !Save.d.set.vol || speed > 2 || (!force && (performance.now() - radT < 5000 || S.speaking))) return; radT = performance.now(); if (force) S.cancel(); burst(3200, 0.12, 0.12, 'highpass'); const u = new SpeechSynthesisUtterance(txt); u.lang = 'en-US'; u.rate = 1.2; u.pitch = 0.9; u.volume = Math.min(1, Save.d.set.vol * 0.9); S.speak(u); } catch (e) { /* no voice here */ } };
  const near2 = (r, c) => near(r.me, c);
  function mix(r, dt) { // everything heard around the car
    const m = r.me, V = Save.d.set.vol, set = (p, v) => p.setTargetAtTime(v, au.c.currentTime, 0.06), ms = mod(m.s), loud = at(TR.k, ms) > 0 || ms < TR.front || ms > TR.t2 + 380 ? 1 : 0.35; au.cheer = Math.max(0, au.cheer - dt * 0.35);
    set(au.crowd.v.gain, V * (0.022 * loud + 0.12 * au.cheer)); set(au.crowd.q.frequency, 800 + 500 * au.cheer); set(au.wind.v.gain, V * 0.05 * Math.pow(cl(m.v / 88, 0, 1), 2) * (1 - 0.5 * m.draft)); set(au.skid.v.gain, V * (m.spin > 0 ? 0.14 : cl((m.slip || 0) / 14, 0, 0.06)));
    let best = null, bd = 60; for (const c of r.cars) if (c !== m && c.pit < 2) { const g = near2(r, c), d = Math.hypot(g, (c.u - m.u) * 2); if (d < bd) { bd = d; best = c; } const was = au.side[c.id]; if (was != null && was * g < 0 && Math.abs(g) < 12 && Math.abs(c.v - m.v) > 2.5 && speed <= 2) burst(1500, 0.35, 0.13, 'bandpass'); au.side[c.id] = Math.abs(g) < 40 ? g : null; }
    if (best) { const g = near2(r, best), dop = cl(1 + (m.v - best.v) * (g > 0 ? 0.006 : -0.006), 0.8, 1.2); au.o2.frequency.value = (58 + best.v * 2.35) * dop; set(au.v2.gain, V * 0.05 * (1 - bd / 60)); if (au.pn) set(au.pn.pan, cl((best.u - m.u) / 6, -0.8, 0.8)); } else set(au.v2.gain, 0);
    if ((r.bump || 0) > 0.95 && !(au.hit > 0)) { burst(260, 0.4, 0.5); au.hit = 0.4; } else if ((r.bump || 0) > 0.45 && !(au.hit > 0)) { burst(700, 0.14, 0.12); au.hit = 0.3; } au.hit = (au.hit || 0) - dt; if (m.wall > 0.2 && !(au.hit > 0)) { burst(1900, 0.2, 0.14, 'bandpass'); au.hit = 0.15; }
    if (r.bang) { au.cheer = 1; r.bang = 0; } if (r.pos === 1 && au.pos > 1) { au.cheer = 1; radio('P one! You are leading!'); } au.pos = r.pos;
    if (r.state === 'run' && !m.pit && !m.fin && !r.sc) { let L = false, Rr = false; for (const c of r.cars) if (c !== m && c.pit < 2 && Math.abs(near2(r, c)) < 5.2) { if (c.u > m.u + 1.6 && c.u < m.u + 5) Rr = true; else if (c.u < m.u - 1.6 && c.u > m.u - 5) L = true; } const k = L && Rr ? 'Three wide, you are in the middle' : L ? 'Car inside' : Rr ? 'Car outside' : ''; if (k && k !== au.said) radio(k); else if (!k && au.said) radio('Clear'); au.said = k; }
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
  function start(botOn) { R = newRace(laps); R.bot = !!botOn; speed = opt.auto ? opt.auto : 1; owe = 0; wait = 0; paused = false; acc = 0; { const all = ['day', 'dusk', 'night'].filter(x => x !== lastTod); lastTod = lastTod ? all[Math.random() * 2 | 0] : 'day'; setTod(lastTod); } R.fx = []; cam.bk = null; camSpot = null; cam.u = R.me.u; unmenu(); for (const k in key) key[k] = 0; for (const k in held) held[k] = 0; if (Save.d.set.vol > 0) sound(true); say(T('Hold ◀ to stay low in the turns', 'กด ◀ ค้างในโค้งเพื่อเกาะไลน์ล่าง'), 4); btns(); }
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
  const togCam = () => { camSel = (camSel + 1) % CAMS.length; camT = 0; Save.d.set.swCam = camSel; Save.store(); say(T('Camera: ', 'กล้อง: ') + T(CAMS[camSel][0], CAMS[camSel][1]), 1.4); };
  function doit(x) {
    if (x === 'start') start(); else if (x === 'again') start(R && R.bot); else if (x === 'menu') { noAuto(); R = null; first(); demo(); } else if (x === 'shop') { noAuto(); shop(); } else if (x === 'first') first(); else if (x === 'resume') resume(); else if (x === 'pause') pause(); else if (x === 'bot') togBot(); else if (x === 'pit') togPit();
    else if (x === 'cam') togCam(); else if (x === 'spd') { speed = speed === 1 ? 2 : speed === 2 ? 4 : speed === 4 ? 99 : 1; if (opt.auto) opt.speed(speed); btns(); } else if (x === 'exit') close();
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
    const fl = $q('.flag'), y = r => (!r.sc ? '' : !r.bot && !r.me.pit && !r.me.req && !r.sc.out && r.laps - r.me.s / TR.L > 1.6 && (r.me.fuel < Math.min(0.62, (r.laps - r.me.s / TR.L) / 8.5) || r.me.dmg > 0.35) ? T('SAFETY CAR: best time to pit, press PIT', 'เซฟตี้คาร์: เข้าพิตตอนนี้คุ้มสุด กด PIT') : T('SAFETY CAR: hold position', 'เซฟตี้คาร์: ห้ามแซง')), ft = y(R); if (fl.textContent !== ft) { fl.textContent = ft; fl.hidden = !ft; }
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
      if (r.news && R) { const n = r.news; r.news = ''; if (n === 'sc') { say(T('Safety car!', 'เซฟตี้คาร์ออก!'), 3.5); radio('Caution, caution. Safety car is out. Hold your position.', true); if (au) au.cheer = 0.8; } else if (n === 'ready') { say(T('Get ready...', 'เตรียมตัว...'), 3); radio('Safety car is coming in. Get ready.', true); } else if (n === 'green') { say(T('Green flag! Go!', 'ธงเขียว! ลุย!'), 2.5); radio('Green, green, green!', true); if (au) au.cheer = 1; } }
      if (r.newLap && R) { r.newLap = 0; const l = r.laps - Math.floor(r.me.s / TR.L); if (l === 1) { say(T('Last lap', 'รอบสุดท้าย'), 2.5); radio('White flag. Last lap.', true); if (au) au.cheer = 1; } else if (l > 0) say(T('Lap time ', 'เวลารอบ ') + r.last.toFixed(2), 1.8); }
      if (r.state === 'done' && R) results();
    }
    render(r, dt); pace(dt); if (R && R.state !== 'done') { hud(); lights(dt); }
    if (au && !paused) { const m = r.me, f = 55 + m.v * 2.3; au.a.frequency.value = f; au.b.frequency.value = f * 0.5; if (m.pit === 3) { const j = 1 - m.box / m.box0, on = ((j > 0.17 && j < 0.44) || (j > 0.58 && j < 0.88)) && now % 700 < 380; au.a.frequency.value = on ? 520 + Math.random() * 60 : 55; au.b.frequency.value = on ? 260 : 28; } /* the wheel guns */
      mix(r, dt); au.g.gain.value = Save.d.set.vol * (0.05 + (r.bump || 0) * 0.05); }
  }
  const KM = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'b', KeyS: 'b', Space: 'b' };
  function onKey(e) {
    const dn = e.type === 'keydown', k = KM[e.code], inMenu = !!$q('.menu'); if (e.code === 'Tab' || (inMenu && (e.code === 'Enter' || e.code === 'Space'))) { e.stopPropagation(); return; }
    e.stopImmediatePropagation(); if (k) { key[k] = dn ? 1 : 0; e.preventDefault(); return; }
    if (!dn || e.repeat || !R) return; if (e.code === 'KeyB') togBot(); else if (e.code === 'KeyC') togCam(); else if (e.code === 'KeyP') togPit(); else if (e.code === 'Escape') { if (paused) resume(); else pause(); }
  }
  const onHide = () => { if (document.hidden) { if (opt.auto) { if (au) au.g.gain.value = 0; } else pause(); } }, onSize = () => size(), onBlur = () => { for (const k in key) key[k] = 0; for (const k in held) held[k] = 0; };
  const noAuto = () => { if (opt.auto) { opt.auto = 0; opt.stop(); } }; /* taking over ends the autopilot */
  function open(o) { // o: exit(), and for the autopilot auto (its speed), laps, speed(n), stop(), keep(dt), done(place, prize, race)
    if (root) return; opt = o || {}; Speedway.on = true; camSel = CAMS[Save.d.set.swCam] ? Save.d.set.swCam : 0; root = document.createElement('div'); root.id = 'sw';
    root.innerHTML = '<style>' + CSS + '</style><canvas class="v"></canvas><div class="top"><div><div class="bx lap"></div><div class="bx bars">' + [['b1', T('Fuel', 'น้ำมัน')], ['b2', T('Tyres', 'ยาง')], ['b3', T('Body', 'ตัวถัง')], ['b4', T('Draft', 'ลมดูด')]].map(a => '<div class="swb ' + a[0] + '"><span>' + a[1] + '</span><i><u></u></i></div>').join('') + '</div><div class="bx cars" hidden></div></div><canvas class="map bx" width="76" height="76" style="padding:0"></canvas><div style="text-align:right"><div class="bx spd"></div><button class="sm" data-x="pause" aria-label="Pause" style="margin-top:6px">II</button></div></div><div class="msg" role="status"></div>' +
      '<div class="flag" hidden></div><div class="side"><button class="sm" data-x="cam">' + T('Camera', 'กล้อง') + '</button><button class="sm" data-x="spd" hidden>×1</button><button class="sm" data-x="bot">BOT</button><button class="sm" data-x="pit">PIT</button></div><div class="pad l"><button data-h="l" aria-label="Left">◀</button><button data-h="r" aria-label="Right">▶</button></div><div class="pad r"><button data-h="b">' + T('BRAKE', 'เบรก') + '</button></div>';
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
  // neighbours of one colour are gathered into a single shape: a phone paints one big shape far faster than fifty small ones
  let bCol = null, bN = 0, bSeam = false; const shut = () => { if (bCol == null) return; cx.fillStyle = bCol; cx.fill(); if (bSeam) { cx.strokeStyle = bCol; cx.lineWidth = 1; cx.stroke(); } bCol = null; bN = 0; };
  kit = { batch: false, tilt: 0, open(col) { if (bCol !== col || bSeam !== kit.seam || bN > 90) { shut(); bCol = col; bSeam = kit.seam; cx.beginPath(); } bN++; }, shut, seam: false, cam, poly, seg, label, glow, ball, proj, sky, tint, drawCar, drawCrew, hash, css, put, dot, empty, ADS, CR, SKIN, use(c, w, h) { cv = c; cx = c.getContext('2d'); VW = w; VH = h; }, get cx() { return cx; }, get tod() { return tod; } };
  return { kit, on: false, setTod, set cam(n) { camSel = n; camT = 0; }, get quality() { return [ql, VW, VH]; }, bench(n) { const p = polys, t = performance.now(); for (let i = 0; i < n; i++) render(R, 0.016); cx.getImageData(0, 0, 1, 1); return [((performance.now() - t) / n).toFixed(1) + 'ms', ((polys - p) / n | 0) + ' polys']; }, set q(n) { ql = n; warm = -1e9; size(); }, open, close, sim, TR, BOT, PACE, UPS, UP_COST, ups, buyUp, skip: (s) => { owe += s; }, get race() { return R; }, PRIZE };
})();
