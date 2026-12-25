'use strict';
// ==== 11_cars.js ====
// ---------- cars ----------
// Model space: x runs rear (0) to nose (L-1), y across, z up.
const CARS = [
  { id: 'pikku', name: 'Pikku 1300', tag: 'Front-drive hatch. Light, honest, hard to upset.', price: 0,
    L: 26, W: 13, hood: 4, roof: 8, cab0: 1, cab1: 17, rakeF: 1.0, rakeR: 0.4, nose: 2, tail: 0, wr: 3, wf: 18, spoiler: 'lip',
    power: 0.80, top: 0.84, grip: 0.96, steer: 1.04, loose: 0.95, drive: 'fwd',
    paints: [
      { body: 0xf0ede4, acc: 0xe2452b, acc2: 0xf2a33a, style: 'side' },
      { body: 0xf6c42d, acc: 0x1d1d24, style: 'band' },
      { body: 0x3fa66b, acc: 0xf0ede4, style: 'center' },
      { body: 0xd9483b, acc: 0xf0ede4, style: 'split' },
      { body: 0x49b8d8, acc: 0xf6c42d, style: 'side' } ] },
  { id: 'volpe', name: 'Volpe GT', tag: 'Rear-drive coupe. Loves to go sideways.', price: 3500,
    L: 29, W: 13, hood: 4, roof: 7, cab0: 6, cab1: 18, rakeF: 1.3, rakeR: 1.7, nose: 3, tail: 0, wr: 4, wf: 21, spoiler: 'duck',
    power: 0.92, top: 0.93, grip: 0.92, steer: 1.10, loose: 0.9, drive: 'rwd',
    paints: [
      { body: 0xc7352e, acc: 0xf3efe6, style: 'twin' },
      { body: 0xf3efe6, acc: 0x2c5fb8, acc2: 0xc7352e, style: 'center' },
      { body: 0x23262e, acc: 0xe8b43a, style: 'side' },
      { body: 0x2e8f8a, acc: 0xf3efe6, style: 'band' },
      { body: 0xe07b2c, acc: 0x23262e, style: 'twin' } ] },
  { id: 'tundra', name: 'Tundra 4x4', tag: 'Tall, heavy, unstoppable on loose ground.', price: 8000,
    L: 28, W: 14, hood: 5, roof: 10, cab0: 1, cab1: 19, rakeF: 0.6, rakeR: 0.0, nose: 1, tail: 0, wr: 3, wf: 20, spoiler: 'rack', lift: 1,
    power: 0.90, top: 0.86, grip: 1.04, steer: 0.92, loose: 1.16, drive: 'awd',
    paints: [
      { body: 0x5d7a4a, acc: 0xe9e2cf, style: 'side' },
      { body: 0xd8c9a0, acc: 0x7a4a2c, style: 'band' },
      { body: 0xe9e2cf, acc: 0xd9483b, acc2: 0x2c5fb8, style: 'side' },
      { body: 0x3b3f4a, acc: 0xf6c42d, style: 'center' },
      { body: 0xb5532e, acc: 0xe9e2cf, style: 'split' } ] },
  { id: 'kestrel', name: 'Kestrel RS', tag: 'All-wheel-drive rally weapon. Grip everywhere.', price: 15000,
    L: 28, W: 14, hood: 4, roof: 8, cab0: 3, cab1: 19, rakeF: 1.5, rakeR: 1.0, nose: 3, tail: 0, wr: 3, wf: 20, spoiler: 'wing', scoop: 1,
    power: 1.05, top: 1.0, grip: 1.08, steer: 1.05, loose: 1.06, drive: 'awd',
    paints: [
      { body: 0x2456c9, acc: 0xf4d23c, style: 'split' },
      { body: 0xf0ede4, acc: 0x1ba39c, acc2: 0xd9483b, style: 'side' },
      { body: 0x8a2be2, acc: 0xf0ede4, style: 'band' },
      { body: 0xe2452b, acc: 0x1d1d24, style: 'center' },
      { body: 0x1d1d24, acc: 0x7be04a, style: 'side' } ] },
  { id: 'sabre', name: 'Sabre S4', tag: 'Mid-engined monster. Enormous power, tiny margin.', price: 26000,
    L: 30, W: 15, hood: 3, roof: 7, cab0: 9, cab1: 20, rakeF: 2.0, rakeR: 0.8, nose: 4, tail: 0, wr: 4, wf: 22, spoiler: 'bigwing', scoop: 1, wide: 1,
    power: 1.22, top: 1.1, grip: 1.03, steer: 1.12, loose: 1.0, drive: 'awd',
    paints: [
      { body: 0xf0ede4, acc: 0xd9483b, acc2: 0x2c5fb8, style: 'center' },
      { body: 0xf6c42d, acc: 0x1d1d24, style: 'split' },
      { body: 0xd9483b, acc: 0xf0ede4, style: 'twin' },
      { body: 0x1d2f6f, acc: 0xf08a2c, style: 'side' },
      { body: 0x2bb673, acc: 0xf0ede4, style: 'band' } ] },
  { id: 'hopper', name: 'Dune Hopper', tag: 'Long-travel buggy. Floats over sand and bumps.', price: 12000,
    L: 25, W: 15, hood: 3, roof: 8, wr: 2, wf: 18, buggy: 1,
    power: 0.98, top: 0.9, grip: 0.98, steer: 1.0, loose: 1.3, drive: 'rwd',
    paints: [
      { body: 0xf08a2c, acc: 0x1d1d24 }, { body: 0x49b8d8, acc: 0xf0ede4 }, { body: 0xd9483b, acc: 0xf6c42d },
      { body: 0x7be04a, acc: 0x1d1d24 }, { body: 0xf0ede4, acc: 0xd9483b } ] },
  { id: 'tuk', name: 'Tuk Racer', tag: 'Three wheels, no fear. Turns on a coin.', price: 1000, L: 22, W: 13, hood: 4, roof: 10, wr: 2, wf: 16, kind: 'tuk',
    power: 0.84, top: 0.82, grip: 0.95, steer: 1.22, loose: 1.0, drive: 'rwd',
    paints: [{ body: 0x1f5fc8, acc: 0xf2c230 }, { body: 0x2bb673, acc: 0xf0ede4 }, { body: 0xd9483b, acc: 0x1d1d24 }] },
  { id: 'bushman', name: 'Bushman Ute', tag: 'A pickup that shrugs off any road.', price: 4000,
    L: 30, W: 14, hood: 5, roof: 10, cab0: 12, cab1: 21, rakeF: 0.6, rakeR: 0.0, nose: 1, tail: 0, wr: 4, wf: 22, spoiler: 'none', lift: 1, bed: 1,
    power: 0.98, top: 0.9, grip: 1.0, steer: 0.95, loose: 1.2, drive: 'awd',
    paints: [{ body: 0xd9702c, acc: 0xf0ede4, style: 'side' }, { body: 0x2f4a7a, acc: 0xf6c42d, style: 'band' }, { body: 0xe9e2cf, acc: 0xd9483b, style: 'split' }] },
  { id: 'falco', name: 'Falco V12', tag: 'Low, wide supercar. Born for circuits.', price: 20000,
    L: 31, W: 15, hood: 3, roof: 5, cab0: 9, cab1: 20, rakeF: 2.6, rakeR: 2.2, nose: 5, tail: 0, wr: 4, wf: 23, spoiler: 'wing', wide: 1,
    power: 1.28, top: 1.18, grip: 1.14, steer: 1.08, loose: 0.75, drive: 'rwd',
    paints: [{ body: 0xf6c42d, acc: 0x1d1d24, style: 'center' }, { body: 0xd9262c, acc: 0xf0ede4, style: 'twin' }, { body: 0x23262e, acc: 0x49b8d8, style: 'side' }] },
  { id: 'formula', name: 'Apex F1', tag: 'Open wheels and huge grip. Hopeless off tarmac.', price: 30000, L: 30, W: 15, hood: 3, roof: 6, wr: 3, wf: 21, kind: 'formula',
    power: 1.36, top: 1.22, grip: 1.3, steer: 1.18, loose: 0.6, drive: 'rwd',
    paints: [{ body: 0xd9262c, acc: 0xf0ede4 }, { body: 0x1d2f6f, acc: 0xf6c42d }, { body: 0x1ba39c, acc: 0x1d1d24 }, { body: 0xf6c42d, acc: 0x1d1d24 }, { body: 0x2bb673, acc: 0xf0ede4 }, { body: 0xf08a2c, acc: 0x1d2f6f }, { body: 0xe86fa8, acc: 0x23262e }, { body: 0xf0ede4, acc: 0x2456c9 }] },
];
CARS.push( /* two raid cars: a light buggy with a small tank, and a big, tough 4x4 with a huge one */
  { id: 'viper', name: 'Sandviper T3', tag: 'Raid buggy. Fast and light on sand, but a small fuel tank.', price: 18000,
    L: 27, W: 16, hood: 3, roof: 8, wr: 3, wf: 19, buggy: 1, raid: 1, tankK: 0.8, tough: 0.85,
    power: 1.08, top: 1.0, grip: 1.0, steer: 1.04, loose: 1.34, drive: 'rwd',
    paints: [{ body: 0xf6c42d, acc: 0x1d1d24 }, { body: 0x1d2f6f, acc: 0xf08a2c }, { body: 0xf0ede4, acc: 0x2bb673 }] },
  { id: 'atlas', name: 'Atlas T1', tag: 'Big raid 4x4. Slower, but tough, with a huge tank.', price: 22000,
    L: 32, W: 16, hood: 6, roof: 11, cab0: 2, cab1: 21, rakeF: 0.8, rakeR: 0.2, nose: 2, tail: 0, wr: 4, wf: 23, spoiler: 'rack', lift: 1, wide: 1, raid: 1, tankK: 1.3, tough: 1.5,
    power: 1.06, top: 0.95, grip: 1.04, steer: 0.9, loose: 1.22, drive: 'awd',
    paints: [{ body: 0xe9e2cf, acc: 0xd9483b, acc2: 0x1d2f6f, style: 'side' }, { body: 0x23262e, acc: 0xf6c42d, style: 'band' }, { body: 0xd9702c, acc: 0xf0ede4, style: 'split' }] });
['custom', 'custom2', 'custom3'].forEach(id => CARS.push({ id, paints: [{ body: 0, acc: 0 }] })); /* three workshop slots for cars you build yourself: filled in from your designs by applyCustom */
/* the spec sheet: top speed (km/h), power (hp) and weight (kg) after the real cars each one is modelled on.
   Speeds on screen are the speeds the cars really cover ground at (SPD_SHOW is 1): a car is 4 m long and 7.5 game pixels
   make a metre, so what the eye sees and what the dial says agree. Top speed and pull come from the sheet; brakes from CAR_BRAKE. */
const SPD_SHOW = 1;
const CAR_SPEC = { pikku: [175, 90, 900], tuk: [150, 45, 420], volpe: [220, 150, 1000], bushman: [180, 200, 2050], tundra: [190, 300, 2350], hopper: [170, 220, 850], kestrel: [230, 300, 1250], sabre: [250, 480, 900], falco: [330, 700, 1600], formula: [350, 1000, 770], viper: [165, 200, 900], atlas: [170, 360, 2000] };
/* how far each car can be built up: engine power, top speed, grip, brakes at the top upgrade, as multiples of the stock car.
   A road car has a long way to go; a racing car is near its limit from the factory. */
const CAR_UPH = { pikku: [2.2, 1.3, 1.25, 1.3], tuk: [2.0, 1.3, 1.2, 1.3], volpe: [1.85, 1.25, 1.25, 1.3], bushman: [1.6, 1.2, 1.2, 1.3], tundra: [1.5, 1.18, 1.2, 1.3],
  hopper: [1.4, 1.15, 1.2, 1.25], kestrel: [1.27, 1.12, 1.15, 1.2], sabre: [1.25, 1.1, 1.15, 1.2], falco: [1.2, 1.08, 1.12, 1.15], formula: [1.08, 1.06, 1.1, 1.1],
  viper: [1.25, 1.08, 1.15, 1.2], atlas: [1.25, 1.08, 1.15, 1.2] };
const CAR_UPG = { pikku: 0.157, volpe: 0.145, tundra: 0.095, kestrel: 0.083, sabre: 0.085, hopper: 0.086, tuk: 0.15, bushman: 0.104, falco: 0.083, formula: 0.077, viper: 0.07, atlas: 0.068 }; /* stage time saved fully built, measured with the bot over four rally surfaces */
const CAR_BRAKE = { formula: 2.4, falco: 1.5, sabre: 1.3, kestrel: 1.2, volpe: 1.1, viper: 1.1 }; /* how hard each car can stop: a Formula car brakes at about 4 g */
for (const c of CARS) { c.brakeK = CAR_BRAKE[c.id] || 1; c.upH = CAR_UPH[c.id] || [1.3, 1.12, 1.15, 1.2]; c.upG = CAR_UPG[c.id] || 0.083; const s = CAR_SPEC[c.id]; if (!s) continue; c.vmax = s[0]; c.hp0 = s[1]; c.kg0 = s[2]; c.top = s[0] / SPD_SHOW / 129.1; c.power = 1.5 * Math.pow(s[1] / s[2], 0.25); c.pwkg = s[1] * 745.7 / s[2]; c.vol0 = carVol(c); } /* pwkg: watts per kilo, what the car pulls with */
const CAR_BY_ID = {}; CARS.forEach(c => CAR_BY_ID[c.id] = c);

function buildCarVox(sp, pt, o) {
  o = o || {};
  const TY = 0x16161b, RIM = 0x9a9aa6, DK = 0x25252d, GL = 0x27364f, GLF = 0x3b5578, HEAD = 0xfff2b0, TAIL = 0xe0262c;
  const B = pt.body, L = sp.L, W = sp.W;
  if (sp.buggy) return buildBuggyVox(sp, pt);
  if (sp.kind) return buildOddVox(sp, pt);
  const lift = sp.lift || 0, z0 = 1 + lift, hood = sp.hood + lift, roof = sp.roof + lift;
  const v = new Vox(L, W, roof + 4);
  v.box(0, 0, z0, L, W, hood + 1, B);
  for (let z = 0; z <= hood; z++) { v.del(0, 0, z); v.del(0, W - 1, z); v.del(L - 1, 0, z); v.del(L - 1, W - 1, z); }
  if (sp.nose) v.cut(L - sp.nose, 0, hood, L, W, hood + 1);
  if (sp.nose > 2) v.cut(L - 1, 0, hood - 1, L, W, hood);
  if (sp.tail) v.cut(0, 0, hood, sp.tail, W, hood + 1);
  // cabin
  for (let z = hood + 1; z <= roof; z++) {
    const k = z - hood - 1;
    const xa = Math.round(sp.cab0 + sp.rakeR * k), xb = Math.round(sp.cab1 - sp.rakeF * k);
    const mid = Math.round((sp.cab0 + sp.cab1) / 2);
    for (let x = xa; x <= xb; x++) for (let y = 1; y <= W - 2; y++) {
      const ex = x === xa || x === xb, ey = y === 1 || y === W - 2;
      let c;
      if (z === roof) c = B;
      else if (ex && ey) c = B;
      else if (ey && x === mid) c = B;
      else if (x >= xb - 1 && !ey) c = GLF;
      else if (ex || ey) c = GL;
      else c = GL;
      v.set(x, y, z, c);
    }
  }
  // wheels
  for (const wx of [sp.wr, sp.wf]) for (const y of [0, W - 1]) {
    const h = 2 + lift;
    v.box(wx + 1, y, 0, wx + 4, y + 1, 1, TY);
    v.box(wx, y, 1, wx + 5, y + 1, h, TY);
    v.box(wx + 1, y, h, wx + 4, y + 1, h + 1, TY);
    v.set(wx + 2, y, 1 + (lift ? 1 : 0), RIM);
    const yi = y === 0 ? 1 : W - 2;
    v.box(wx + 1, yi, 0, wx + 4, yi + 1, 1, TY);
    // mud flap
    v.set(wx - 1, y, 0, 0xc23a30); v.set(wx - 1, y, 1, 0xc23a30);
    if (sp.wide) { v.box(wx - 1, y, h + 1, wx + 6, y + 1, h + 2, shadeCol(B, 0.82)); }
  }
  // livery
  const cy = (W - 1) / 2;
  v.paint((x, y, z, c, top, side) => {
    if (c !== B) return null;
    const a = pt.acc, a2 = pt.acc2 != null ? pt.acc2 : pt.acc;
    if (z === z0 && side) return DK;
    switch (pt.style) {
      case 'twin': if (top && (Math.abs(y - cy) > 0.9 && Math.abs(y - cy) < 3.1)) return a; break;
      case 'center': if (top) { const d = Math.abs(y - cy); if (d < 1.6) return a; if (d < 2.6) return a2; } break;
      case 'side': if (side && !top && z === z0 + 1) return a; if (side && !top && z === z0 + 2 && x < L * 0.6) return a2; if (top && z === roof) return shadeCol(B, 0.93); break;
      case 'split': { const lim = L * 0.42 + (z - z0) * 1.2; if (x < lim) return a; if (x < lim + 2 && (side || top)) return shadeCol(a, 1.35); } break;
      case 'band': if (top && ((x >= L - 8 && x <= L - 6) || (z === roof && x >= sp.cab0 + 3 && x <= sp.cab0 + 5))) return a; if (side && !top && x >= L - 8 && x <= L - 6) return a; break;
    }
    return null;
  });
  if (sp.bed) v.cut(2, 2, z0 + 2, sp.cab0 - 1, W - 2, hood + 1);
  // door plates
  const dm = Math.round((sp.cab0 + sp.cab1) / 2) - 1;
  for (const y of [0, W - 1]) for (let x = dm - 1; x <= dm + 2; x++) for (let z = z0 + 1; z <= hood; z++) v.set(x, y, z, (x === dm + 1 && z === z0 + 2) || (x === dm && z === hood) ? 0x22222a : 0xf7f5ee);
  // lights
  const fz = hood - (sp.nose > 2 ? 2 : 1), fx = L - 1;
  for (const y of [1, 2, 3]) { v.set(fx, y, fz, HEAD, 2); v.set(fx, W - 1 - y, fz, HEAD, 2); }
  for (let y = 4; y <= W - 5; y++) v.set(fx, y, fz, DK);
  for (let y = 1; y <= W - 2; y++) v.set(fx, y, z0, DK);
  for (const y of [1, 2]) { v.set(0, y, hood - 1, TAIL, 2); v.set(0, W - 1 - y, hood - 1, TAIL, 2); if (hood - 2 > z0) { v.set(0, y, hood - 2, 0xa81d22, 2); v.set(0, W - 1 - y, hood - 2, 0xa81d22, 2); } }
  for (let y = 1; y <= W - 2; y++) v.set(0, y, z0, DK);
  v.set(0, Math.floor(cy), z0 + 1, 0xf7f5ee); v.set(0, Math.ceil(cy), z0 + 1, 0xf7f5ee);
  // rally lamp pod on the bonnet
  if (o.lamps !== false) for (const y of [3, 5, W - 6, W - 4]) v.set(L - 2 - (sp.nose > 2 ? 2 : 1), y, hood + (sp.nose ? 0 : 1), 0xfffbe0, 2);
  // aero
  const rz = roof;
  if (sp.spoiler === 'lip') v.box(sp.cab0 - 1, 2, rz, sp.cab0, W - 2, rz + 1, DK);
  if (sp.spoiler === 'duck') v.box(0, 1, hood + 1, 2, W - 1, hood + 2, shadeCol(B, 0.8));
  if (sp.spoiler === 'wing' || sp.spoiler === 'bigwing') {
    const wz = sp.spoiler === 'bigwing' ? roof : roof - 1, wl = sp.spoiler === 'bigwing' ? 4 : 3;
    v.box(0, 0, wz, wl, W, wz + 1, pt.acc);
    for (const y of [2, W - 3]) for (let z = hood + 1; z < wz; z++) v.set(1, y, z, DK);
    for (const y of [0, W - 1]) v.box(0, y, wz - 1, wl, y + 1, wz + 1, DK);
  }
  if (sp.spoiler === 'rack') {
    const xa = sp.cab0 + 2, xb = sp.cab1 - 4;
    v.box(xa, 2, rz + 1, xb, W - 2, rz + 2, 0x2c2c33);
    v.cyl(xa + 3.5, cy + 0.5, rz + 2, rz + 4, 2.6, TY);
    v.box(xb - 1, 2, rz + 2, xb, W - 2, rz + 3, 0xfffbe0, 2);
    // bull bar
    v.box(L - 1, 2, z0, L, W - 2, hood, 0x2c2c33);
  }
  if (sp.scoop) v.box(sp.cab1 - 6, Math.floor(cy), rz + 1, sp.cab1 - 4, Math.ceil(cy) + 1, rz + 2, DK);
  return v;
}

function buildBuggyVox(sp, pt) {
  const TY = 0x16161b, RIM = 0xb0b0ba, DK = 0x25252d, FR = 0x33333c, B = pt.body, L = sp.L, W = sp.W;
  const v = new Vox(L, W, 13);
  const cy = (W - 1) / 2;
  // tub
  v.box(3, 3, 2, L - 2, W - 3, 5, B);
  v.box(L - 6, 4, 2, L, W - 4, 4, B);
  v.box(L - 2, 5, 2, L, W - 5, 3, pt.acc);
  // seats and driver
  v.box(8, 4, 5, 11, W - 4, 7, DK);
  v.box(11, 5, 5, 13, 7, 8, 0x3b5578); v.set(12, 6, 8, 0xf0ede4); v.set(12, 5, 8, 0xf0ede4);
  // engine at the back
  v.box(1, 4, 2, 6, W - 4, 6, 0x55555f);
  v.box(2, 5, 6, 5, W - 5, 7, 0x8a8a96);
  v.set(0, 5, 4, 0x8a8a96); v.set(0, W - 6, 4, 0x8a8a96);
  // roll cage
  for (const y of [3, W - 4]) {
    v.line(7, y, 5, 8, y, 10, FR); v.line(15, y, 5, 13, y, 10, FR); v.line(8, y, 10, 13, y, 10, FR); v.line(8, y, 10, 3, y, 6, FR);
  }
  v.line(8, 3, 10, 8, W - 4, 10, FR); v.line(13, 3, 10, 13, W - 4, 10, FR);
  v.box(9, 4, 10, 13, W - 4, 11, pt.acc);
  // lamps on the cage
  for (const y of [4, 6, W - 7, W - 5]) v.set(13, y, 11, 0xfffbe0, 2);
  // big wheels outside the body
  for (const wx of [sp.wr, sp.wf]) for (const y of [0, W - 2]) {
    v.box(wx + 1, y, 0, wx + 5, y + 2, 1, TY);
    v.box(wx, y, 1, wx + 6, y + 2, 4, TY);
    v.box(wx + 1, y, 4, wx + 5, y + 2, 5, TY);
    const yo = y === 0 ? 0 : W - 1;
    v.set(wx + 2, yo, 2, RIM); v.set(wx + 3, yo, 2, RIM);
    // suspension arms
    v.box(wx + 2, y === 0 ? 2 : W - 3, 2, wx + 4, y === 0 ? 3 : W - 2, 3, FR);
  }
  v.set(0, 4, 3, 0xe0262c, 2); v.set(0, W - 5, 3, 0xe0262c, 2);
  v.set(L - 1, 5, 3, 0xfff2b0, 2); v.set(L - 1, W - 6, 3, 0xfff2b0, 2);
  // number board
  v.box(5, 5, 7, 6, W - 5, 10, 0xf7f5ee); v.set(5, 7, 8, DK);
  return v;
}

function buildOddVox(sp, pt) {
  const TY = 0x16161b, DK = 0x25252d, B = pt.body, A = pt.acc, L = sp.L, W = sp.W, v = new Vox(L, W, 13);
  const wheel = (x, y, wide, h) => { v.box(x + 1, y, 0, x + 4, y + wide, 1, TY); v.box(x, y, 1, x + 5, y + wide, h - 1, TY); v.box(x + 1, y, h - 1, x + 4, y + wide, h, TY); v.set(x + 2, y ? W - 1 : 0, 2, 0xb0b0ba); };
  if (sp.kind === 'tuk') {
    wheel(sp.wr, 0, 2, 4); wheel(sp.wr, W - 2, 2, 4); wheel(sp.wf, 5, 3, 4);
    v.box(1, 2, 2, 15, W - 2, 5, B); v.box(15, 3, 3, 19, W - 3, 6, B); v.box(19, 5, 4, 21, W - 5, 5, B);
    v.box(2, 3, 5, 5, W - 3, 7, 0xd8382c); v.box(10, 4, 5, 12, W - 4, 8, DK); v.set(11, 6, 8, 0xf0ede4);
    for (const x of [2, 15]) for (const y of [2, W - 3]) v.box(x, y, 5, x + 1, y + 1, 10, 0xd8d8de);
    v.box(1, 2, 10, 17, W - 2, 12, A);
    v.set(20, 6, 5, 0xfff2b0, 2); v.set(1, 3, 3, 0xe0262c, 2); v.set(1, W - 4, 3, 0xe0262c, 2);
  } else { // formula
    for (const y of [0, W - 3]) { wheel(sp.wr, y, 3, 5); wheel(sp.wf, y, 3, 4); }
    v.box(2, 5, 1, 20, W - 5, 4, B); v.box(20, 6, 1, 29, W - 6, 3, B); v.box(8, 3, 1, 16, W - 3, 3, B);
    v.box(27, 1, 1, 30, W - 1, 2, A); v.box(0, 2, 4, 3, W - 2, 5, A);
    for (const y of [4, W - 5]) v.box(1, y, 2, 2, y + 1, 4, DK);
    v.box(4, 6, 4, 11, W - 6, 6, B); v.box(12, 6, 4, 16, W - 6, 5, DK); v.ell(13.5, 7.5, 5.5, 1.5, 1.5, 1.5, 0xf0ede4);
    v.box(16, 7, 3, 28, W - 7, 4, A);
  }
  return v;
}

const _carModelCache = {};
// ---------- the cars you build yourself: three workshop slots; buy the parts one by one, shape the body, and it drives once all five are in ----------
const CUSTOM_TPL = { hatch: 'pikku', coupe: 'volpe', rally: 'kestrel', truck: 'tundra', buggy: 'hopper', pickup: 'bushman' };
const CUSTOM_PARTS = [['chassis', 'Chassis', 1200], ['engine', 'Engine', 1800], ['wheels', 'Wheels and tyres', 900], ['susp', 'Suspension', 800], ['body', 'Body panels', 1100]];
const CUSTOM_COLS = [0xe2452b, 0xf6c42d, 0x2bb673, 0x2456c9, 0x49b8d8, 0x8a2be2, 0xf08a2c, 0xf0ede4, 0x23262e, 0xd9483b, 0x7be04a, 0xe86fa8];
const CUSTOM_IDS = ['custom', 'custom2', 'custom3'], CUSTOM_SLOT_PRICE = 2500;
const isCustom = (id) => CUSTOM_IDS.includes(id) || id === 'fcustom'; /* fcustom: a friend's design, used only for their ghost */
function customDef() { return { type: 'rally', L: 0.5, W: 0.5, H: 0.5, spoiler: 'wing', body: 0, acc: 7, style: 'side', name: '', parts: {} }; }
function customDone(id) { const p = ((Save.d[id || 'custom']) || {}).parts || {}; return CUSTOM_PARTS.filter(x => p[x[0]]).length; }
function slotNo(id) { return CUSTOM_IDS.indexOf(id) + 1; }
function slotOpen(id) { return slotNo(id) <= (Save.d.cslots || 1); }
function carDims(sp) { return { L: sp.L * 0.14, W: sp.W * 0.115, H: (sp.roof + (sp.lift ? 2 : 0) + 5) * 0.11 }; } /* voxels to metres */
function carVol(sp) { const d = carDims(sp), k = sp.buggy ? 0.62 : sp.raid ? 1.25 : sp.wide ? 1.15 : 1; return d.L * d.W * d.H * k; }
function carKg(sp) { return Math.round((sp.kg0 && sp.vol0 ? sp.kg0 * carVol(sp) / sp.vol0 : carVol(sp) * 135) * (sp.kgK || 1) / 10) * 10; } /* the sheet weight, scaled by size for a car you build */
function applyCustom(id, d) { /* the shape comes from the sliders, the handling from the shape and its weight */
  if (typeof id !== 'string') { d = id; id = 'custom'; }
  const c = Object.assign(customDef(), d || {}), tpl = CAR_BY_ID[CUSTOM_TPL[c.type] || 'kestrel'], k = (v) => (v - 0.5) * 2, car = CAR_BY_ID[id] || (CAR_BY_ID[id] = { id });
  for (const key of Object.keys(car)) delete car[key];
  const n = slotNo(id);
  Object.assign(car, tpl, { id, name: c.name || (id === 'fcustom' ? 'Friend car' : n > 1 ? 'My car ' + n : 'My car'), tag: 'Built by you, part by part.', price: 0, base: tpl.id });
  car.L = Math.round(tpl.L + k(c.L) * 4); car.W = clamp(Math.round(tpl.W + k(c.W) * 2), 12, 17); car.roof = Math.max(4, Math.round(tpl.roof + k(c.H) * 2));
  if (tpl.wf) car.wf = Math.round(tpl.wf + k(c.L) * 3); if (tpl.cab1) car.cab1 = Math.round(tpl.cab1 + k(c.L) * 3);
  if (!tpl.buggy) car.spoiler = c.spoiler;
  car.top = tpl.top * (1 + 0.05 * k(c.L) - 0.03 * k(c.H)); car.steer = tpl.steer * (1 - 0.06 * k(c.L));
  car.grip = tpl.grip * (1 + 0.04 * k(c.W) - 0.03 * k(c.H)); car.loose = tpl.loose * (1 - 0.04 * k(c.W) + 0.07 * k(c.H));
  const sp = { none: [0.02, -0.02], lip: [0, 0], wing: [-0.015, 0.025], bigwing: [-0.03, 0.045], rack: [-0.01, 0] }[car.spoiler] || [0, 0];
  car.top *= 1 + sp[0]; car.grip *= 1 + sp[1];
  car.tankK = (tpl.tankK || 1) * (1 + 0.1 * k(c.L)); car.tough = (tpl.tough || 1) * (1 + 0.1 * k(c.H) + 0.05 * k(c.W));
  const m = carKg(car) / carKg(tpl); /* heavier than its type: pulls away slower, takes knocks better */
  car.power = tpl.power * Math.pow(1 / m, 0.6); car.pwkg = tpl.pwkg * Math.pow(1 / m, 0.6); car.tough *= Math.pow(m, 0.5);
  car.paints = [{ body: CUSTOM_COLS[(c.body | 0) % CUSTOM_COLS.length], acc: CUSTOM_COLS[(c.acc | 0) % CUSTOM_COLS.length], style: c.style }];
  for (const key in _carModelCache) if (key.indexOf(id + ':') === 0) delete _carModelCache[key];
}
function applyAllCustom() { CUSTOM_IDS.forEach(id => applyCustom(id, Save.d[id])); }
CUSTOM_IDS.concat('fcustom').forEach(id => applyCustom(id, null));
// ---------- the numbers behind the bars, and where a car is at home ----------
const FIT_SURF = [['tar', 'Tarmac and circuits'], ['grav', 'Gravel'], ['snow', 'Snow and ice'], ['sand', 'Sand and Rally Raid']];
function carNums(sp) { /* sp: a tuned spec */
  const n = (v) => clamp(v, 0, 1), mph = typeof Save !== 'undefined' && Save.d.set.mph;
  const u = { pw: n((sp.power - 0.75) / 0.9), tp: n((sp.top - 0.5) / 0.92), gr: n((sp.grip - 0.85) / 0.25), st: n((sp.steer - 0.85) / 0.3), lo: n((sp.loose - 0.85) / 0.47), to: n(((sp.tough || 1) - 0.7) / 0.9), tk: n(((sp.tankK || 1) - 0.6) / 0.8) };
  const kmh = 129.1 * sp.top * SPD_SHOW, bc = CAR_BY_ID[sp.id], bp = bc && (bc.pwkg || bc.power), sv = sp.pwkg || sp.power;
  return { u, hp: Math.round(sp.hp0 && bp ? sp.hp0 * sv * (sp.kgK || 1) / bp : sp.power * 160), spd: Math.round(mph ? kmh * 0.6214 : kmh), unit: mph ? 'mph' : 'km/h', grip: Math.round(u.gr * 100), steer: Math.round(u.st * 100), loose: Math.round(u.lo * 100), tough: Math.round(u.to * 100), tank: Math.round(55 * (sp.tankK || 1)), kg: carKg(sp), dims: carDims(sp),
    fit: { tar: 0.4 * u.tp + 0.35 * u.gr + 0.25 * u.st, grav: 0.45 * u.lo + 0.25 * u.to + 0.3 * u.pw, snow: 0.35 * u.gr + 0.35 * u.lo + 0.15 * u.st + (sp.drive === 'awd' ? 0.15 : 0), sand: 0.4 * u.lo + 0.25 * u.to + 0.2 * u.tk + 0.15 * u.pw } };
}
const fitStars = (v) => v >= 0.56 ? 3 : v >= 0.36 ? 2 : 1;
const grp = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function dlt(now, was, inv) { /* green up or red down against the car as it was */
  if (was == null || Math.abs(now - was) < 1) return ''; const up = now > was, good = inv ? !up : up;
  return '<em class="' + (good ? 'dup' : 'ddn') + '">' + (up ? '▲+' : '▼−') + grp(Math.round(Math.abs(now - was))) + '</em>';
}
function statRows(id, t, base, lift) { /* bars with the numbers beside them; lift: the bar values after upgrades */
  const N = carNums(t), B = base || {}, w = (v) => Math.round(clamp(v, 0.05, 1) * 100);
  const row = (label, v, v2, num, unit, key) => '<div class="stat"><span>' + label + '</span><div class="tr"><i style="width:' + w(v) + '%"></i>' + (v2 != null && w(v2) > w(v) ? '<i class="up" style="width:' + (w(v2) - w(v)) + '%"></i>' : '') + '</div><b class="sv">' + grp(num) + (unit ? '<small>' + unit + '</small>' : '') + dlt(num, B[key]) + '</b></div>';
  const L = lift || {};
  return row('Power', N.u.pw, L.pw, N.hp, 'hp', 'hp') + row('Top speed', N.u.tp, L.tp, N.spd, N.unit, 'spd') + row('Grip', N.u.gr, L.gr, N.grip, '', 'grip') + row('Steering', N.u.st, null, N.steer, '', 'steer') +
    row('Loose ground', N.u.lo, L.lo, N.loose, '', 'loose') + row('Toughness', N.u.to, null, N.tough, '', 'tough') + row('Fuel tank', N.u.tk, null, N.tank, 'litres', 'tank');
}
function dimsHTML(t, base) { const N = carNums(t), d = N.dims, B = base || {}, m = (v) => v.toFixed(1);
  return '<div class="ln"><i></i><span><b>' + m(d.L) + '</b> <small>m</small></span><i></i></div><div class="dw"><span>Length</span> <b>' + m(d.L) + '</b><small>m</small> · <span>Width</span> <b>' + m(d.W) + '</b><small>m</small> · <span>Height</span> <b>' + m(d.H) + '</b><small>m</small></div><div class="dw"><span>Weight</span> <b>' + grp(N.kg) + '</b><small>kg</small>' + dlt(N.kg, B.kg, true) + '</div>';
}
function fitHTML(id, t) { const N = carNums(t), raidOk = RAID_CARS.includes(id) || id === 'fcustom';
  const rows = FIT_SURF.map(([k, name]) => { const raidRow = k === 'sand', s = fitStars(N.fit[k]);
    return '<div class="fr"><span>' + name + '</span>' + (raidRow && !raidOk ? '<span class="pst">No Raid entry</span>' : '<div class="pips">' + [0, 1, 2].map(i => '<i' + (i < s ? ' class="on"' : '') + '></i>').join('') + '</div>') + '</div>'; }).join('');
  const ks = FIT_SURF.filter(([k]) => k !== 'sand' || raidOk).map(([k, n]) => [N.fit[k], n]).sort((x, y) => y[0] - x[0]);
  return '<div class="fit"><b class="fh">Best suited to</b>' + rows + '<p class="note"><span>Best on:</span> <b>' + ks[0][1] + '</b> · <span>Weakest on:</span> <b>' + ks[ks.length - 1][1] + '</b></p></div>';
}
function numBase(t) { const N = carNums(t); return { hp: N.hp, spd: N.spd, grip: N.grip, steer: N.steer, loose: N.loose, tough: N.tough, tank: N.tank, kg: N.kg }; }
function carModel(id, paintIdx) {
  const key = id + ':' + paintIdx;
  if (!_carModelCache[key]) {
    const sp = CAR_BY_ID[id];
    const m = buildCarVox(sp, sp.paints[paintIdx % sp.paints.length]).toModel({ noGround: true });
    m.name = key;
    _carModelCache[key] = m;
  }
  return _carModelCache[key];
}

