'use strict';
// ==== 64_carart.js ====
// ---------- detailed cars, painted ahead of time ----------
// The car is worked out pixel by pixel on the processor, once for each direction it is seen from, and kept as a picture. During a race the game only lays
// the right picture down. No graphics chip is needed, and a picture costs far less to draw than the few hundred shapes of the plain car.
function carRaster() {
  const cl = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
  const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  const OUT = new Uint8ClampedArray(4097); for (let i = 0; i <= 4096; i++) { const x = i / 512, t = cl(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1); OUT[i] = 255 * (t <= 0.0031308 ? t * 12.92 : 1.055 * Math.pow(t, 1 / 2.4) - 0.055); }
  const lin = (c) => [LIN[c >> 16 & 255], LIN[c >> 8 & 255], LIN[c & 255]], hs = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hs(i, j), hs(i + 1, j), u), mix(hs(i, j + 1), hs(i + 1, j + 1), u), v); };
  // the light of each time of day: sky overhead, sky at the horizon, ground, sun, and how much of each
  const ENV = {
    day: { z: [0.30, 0.52, 0.95], h: [1.0, 1.08, 1.15], g: [0.16, 0.17, 0.14], t: [0.10, 0.15, 0.10], s: [2.5, 2.35, 2.1], a: 0.62, e: 1.0 },
    sunset: { z: [0.38, 0.40, 0.72], h: [1.5, 0.86, 0.48], g: [0.16, 0.12, 0.10], t: [0.13, 0.09, 0.09], s: [2.7, 1.7, 0.95], a: 0.58, e: 1.0 },
    dusk: { z: [0.20, 0.22, 0.48], h: [0.95, 0.56, 0.62], g: [0.09, 0.08, 0.11], t: [0.07, 0.06, 0.09], s: [1.15, 0.8, 0.85], a: 0.55, e: 1.0 },
    night: { z: [0.055, 0.075, 0.19], h: [0.26, 0.29, 0.56], g: [0.035, 0.04, 0.07], t: [0.022, 0.028, 0.05], s: [0.72, 0.84, 1.3], a: 0.85, e: 1.15 },
  };
  const SUN = (() => { const v = [-0.48, 0.76, -0.44], l = Math.hypot(...v); return v.map(x => x / l); })();
  let N = 0, ZB, MT, NX, NY, NZ, PX, PY, PZ; const room = (n) => { if (n > N) { N = n; ZB = new Float32Array(n); MT = new Uint8Array(n); NX = new Float32Array(n); NY = new Float32Array(n); NZ = new Float32Array(n); PX = new Float32Array(n); PY = new Float32Array(n); PZ = new Float32Array(n); } };
  const MESHES = {}; let VX = new Float32Array(0), VY, VI, VA, VB, VC, OX, OY, OZ; const RA = 0.415, RW = 0.345, DW = 1.33;
  function load(id, m) { const s = atob(m.b), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); const p = new Int16Array(b.buffer, 0, m.nv * 3), n = new Int8Array(b.buffer, m.nv * 6, m.nv * 3), o = m.nv * 9 + (m.nv & 1), x = new Uint16Array(b.buffer.slice(o, o + m.ni * 2)); MESHES[id] = { m, p, n, x, mats: m.mats.map(k => { if (k === 'paint') return { k: 1 }; if (k === 'cab') return { k: 2 }; const q = k.split(','), hx = parseInt(q[0], 16); return { k: q[3] === '1' ? 3 : 0, hx, c: lin(hx), r: +q[1], me: +q[2] }; }) }; }
  // ----- the paint: every line, lamp and grille is a rule about where on the body a point lies -----
  const C = [0, 0, 0], E = [0, 0, 0]; let Ro = 0.3, Me = 0, Cc = 1, W = 0.01; const aa = (x) => cl(x / W + 0.5, 0, 1), ln = (x, w) => { x = Math.abs(x) - w; return cl(0.5 - x / W, 0, 1) * Math.min(1, w * 2 / W + 0.25); };
  const bx = (x, y, cx, cy, rx, ry, k) => { const a = Math.abs(x - cx) - rx + k, b = Math.abs(y - cy) - ry + k; return aa(k - Math.hypot(a > 0 ? a : 0, b > 0 ? b : 0) - Math.min(Math.max(a, b), 0)); };
  const to = (r, g, b, k) => { C[0] += (r - C[0]) * k; C[1] += (g - C[1]) * k; C[2] += (b - C[2]) * k; }, toC = (c, k) => to(c[0], c[1], c[2], k), dim = (k) => { C[0] *= k; C[1] *= k; C[2] *= k; };
  const frac = (x) => x - Math.floor(x), hex = (x, y) => { x *= 34; y *= 34; const f = (a, b) => { const u = a - Math.floor(a) - 0.5, v = (b / 1.732 - Math.floor(b / 1.732)) * 1.732 - 0.866; return [u, v]; }, p = f(x, y), q = f(x - 0.5, y - 0.866), g = p[0] * p[0] + p[1] * p[1] < q[0] * q[0] + q[1] * q[1] ? p : q, a = Math.abs(g[0]), b = Math.abs(g[1]); return Math.max(a * 0.5 + b * 0.866, a); };
  function livery(L, u, h, d, sd, tp, cab) {
    const A = L.A, B = L.B, au = Math.abs(u); let t;
    switch (L.skin) {
      case 'fade': t = ss(0.9, -1.3, d + 0.25 * (h - 0.6)); break;
      case 'twotone': t = aa(0.60 + 0.05 * d - h) * (cab ? 0 : 1); break;
      case 'check': { const e = 0.17, a = Math.floor(d / e + 40), b = Math.floor((sd > 0.5 ? h : u + 3) / e); t = (a + b) & 1 ? 1 : 0; if (d > 0.9) t = 0; break; }
      case 'tiger': { const w = d * 5.2 + Math.sin(h * 7 + au * 5) * 0.55 + vn(d * 3, h * 5 + au * 4) * 1.5; t = ss(0.60, 0.72, Math.abs(frac(w) - 0.5) * 2 * (0.72 + 0.5 * vn(d * 2 + 9, h * 6 + au * 3))); break; }
      case 'camo': { const n = vn(d * 2.7 + 5, h * 3.6 + au * 2.9), m = vn(d * 3.1 + 20, h * 4 - au * 3 + 9); toC(A, 1); if (n > 0.52) to(A[0] * 0.38, A[1] * 0.38, A[2] * 0.38, 1); if (m > 0.62) toC(B, 1); return; }
      case 'carbon': { const a = Math.floor((d + 9) * 26), b = Math.floor((sd > 0.5 ? h + 9 : u + 9) * 26), k = (a + b) & 1 ? 0.032 : 0.013; to(k, k, k * 1.12, 1); Me = 0.1; if (tp > 0.4) toC(A, aa(0.12 - Math.abs(au - 0.26)) * 0.95); if (sd > 0.5) toC(A, aa(0.030 - Math.abs(h - (0.50 - 0.10 * d)))); return; }
      case 'flame': { const w = 0.85 - 1.25 * Math.pow(Math.abs(frac((sd > 0.5 ? h * 3.4 : au * 2.6) + 0.35) - 0.5) * 2, 0.8) - 0.25 * vn((h + au) * 6, d * 1.5); const f = d - w + 0.35; toC(A, 1); to(0.55, 0.02, 0.01, aa(f + 0.10)); to(0.95, 0.16, 0.01, aa(f)); to(1.0, 0.55, 0.05, aa(f - 0.22)); to(1.0, 0.86, 0.32, aa(f - 0.55)); return; }
      case 'gold': to(1.0, 0.62, 0.13, 1); Me = 0.95; Ro = 0.2; return;
      default: { const fx = d + 0.62 * (h - 0.6), q = cl((fx + 1.35) / 1.25, 0, 1), sw = Math.abs(frac(fx * 6.4) - 0.5) * 2; t = q <= 0 ? 1 : q >= 1 ? 0 : cl((sw - q) / (W * 6.4) + 0.5, 0, 1); toC(A, 1); toC(B, t); if (tp > 0.3) { const k = tp * (cab ? aa(0.30 - au) : (d > 0 ? 1 : 0)); to(0.9, 0.9, 0.88, k * ln(au - 0.20, 0.055)); toC(L.S, k * ln(au - 0.105, 0.018)); } return; }
    }
    toC(A, 1); toC(B, t);
  }
  function paint(L, cab, u, h, d, nx, ny) { // u to the side, h up, d forward, in metres; the normal says which way the skin faces
    const au = Math.abs(u), sd = ss(0.45, 0.75, Math.abs(nx)), tp = ss(0.55, 0.8, ny); let k; Ro = 0.26; Me = 0.35; Cc = 1; E[0] = E[1] = E[2] = 0; livery(L, u, h, d, sd, tp, cab); const n1 = L.night;
    if (cab) {
      let sw = bx(d, h, -0.33, 1.12, 0.98, 0.155, 0.05) * aa((1.30 - h) * 1.42 - (d - 0.20)) * aa((d + 1.52) - (h - 0.98) * 0.95) * sd * aa(1.268 - h), gl = sw * (1 - ln(d + 0.44, 0.032)); to(0.012, 0.012, 0.012, sw);
      const ws = bx(u, d, 0, 0.60, 0.60, 0.335, 0.05) * (1 - sd) * aa(0.735 - 0.17 * (1 - cl((d - 0.25) / 0.7, 0, 1)) - au), rw = bx(u, d, 0, -1.50, 0.53, 0.27, 0.06) * (1 - sd), fr = Math.max(bx(u, d, 0, 0.60, 0.625, 0.36, 0.06), bx(u, d, 0, -1.50, 0.555, 0.295, 0.07)) * (1 - sd); to(0.01, 0.01, 0.01, fr); gl = Math.max(gl, ws, rw);
      const T = L.tint; to(T[0], T[1], T[2], gl); Ro = mix(Ro, 0.03, gl); Me *= 1 - Math.max(gl, sw, fr); if (rw > 0.5) { const q = ln(Math.abs(frac(d * 14) - 0.5) / 14, 0.004) * 0.3; to(0.12, 0.05, 0.02, q); } return true;
    }
    const e = Math.min(Math.hypot(d - DW, h - RW), Math.hypot(d + DW, h - RW)), dk = (r, g, b, q, ro) => { if (q <= 0) return; to(r, g, b, q); Ro = mix(Ro, ro, q); Me *= 1 - q; Cc *= 1 - q * 0.9; };
    if (sd > 0.01 && d > -2) { const D = L.dec; if (D) { const x = (d + 2.2) / 4.4 * D.w | 0, y = (1 - (h - 0.1) / 1.1) * D.h | 0; if (x >= 0 && y >= 0 && x < D.w && y < D.h) { const q = (y * D.w + x) * 4, p = u > 0 ? D.b : D.a, al = p[q + 3] / 255 * sd; if (al > 0) { to(LIN[p[q]], LIN[p[q + 1]], LIN[p[q + 2]], al); Me *= 1 - al; } } } }
    if (au > 0.5) dk(0.02, 0.02, 0.02, aa(RA + 0.028 - e), 0.6); if (d > -1.95) dk(0.018, 0.018, 0.018, aa(0.265 - h), 0.55);
    let l = 0; if (sd > 0) l = sd * Math.max(ln(d - 0.70 - (h > 0.5 ? (h - 0.5) * 0.1 : 0), 0.0045) * aa(h - 0.29), ln(d + 0.45, 0.0045) * aa(h - 0.29), ln(h - 0.292, 0.0045) * aa(0.57 - Math.abs(d - 0.12)), ln(d - 1.80, 0.004) * aa(h - 0.5) * aa(0.75 - h), ln(d + 1.80, 0.004) * aa(h - 0.45)); if (tp > 0) l = Math.max(l, tp * ln(au - 0.63 - 0.02 * Math.sin(d * 2), 0.0045) * aa(0.5 - Math.abs(d - 1.45)), (1 - sd) * ln(d - 1.955, 0.0045) * aa(0.66 - au)); if (l > 0) { dim(1 - 0.93 * l); Cc *= 1 - l; }
    if (tp > 0) { k = Math.max(bx(u, d, 0.33, 1.33, 0.13, 0.15, 0.03), bx(u, d, -0.33, 1.33, 0.13, 0.15, 0.03)) * tp; if (k > 0) { const v = 0.004 + 0.046 * ss(0.25, 0.75, Math.abs(frac(d * 18) - 0.5) * 2); dk(v, v, v, k, 0.6); } }
    if (d > 1.55) { const f = 1 - tp; k = Math.max(f * bx(au, h, 0, 0.375, 0.47, 0.095, 0.05), f * bx(au, h, 0, 0.545, 0.44, 0.026, 0.02)); if (k > 0) { const v = W > 0.012 ? 0.02 : 0.002 + 0.058 * ss(0.36, 0.44, hex(u, h)); dk(v, v, v, k, 0.5); } dk(0.004, 0.004, 0.004, f * bx(au - 0.25 * (h - 0.36), h, 0.65, 0.36, 0.095, 0.10, 0.03), 0.6);
      const qx = au + 0.25 * (h - 0.57), qy = h - 0.16 * (au - 0.6), hl = bx(qx, qy, 0.655, 0.575, 0.155, 0.058, 0.03) * (ny < 0.95 ? 1 : 0); if (hl > 0) { dk(0.02, 0.022, 0.028, hl, 0.04); Cc = 1; let q = 0; for (let i = 0; i < 3; i++) { const r = Math.hypot(qx - 0.565 - i * 0.09, qy - 0.572); q = Math.max(q, 1 - ss(0.022, 0.030, r)); to(0.5, 0.5, 0.52, hl * ln(r - 0.036, 0.004)); } const dr = bx(qx, qy, 0.655, 0.527, 0.14, 0.006, 0.005), A = q * (n1 ? 5 : 0.9) + dr * (n1 ? 3 : 1.3); E[0] += hl * A; E[1] += hl * A * 0.93; E[2] += hl * A * 0.82; } }
    if (d < -1.7) { const f = 1 - tp, qy = h - 0.10 * (au - 0.6), tl = bx(au, qy, 0.625, 0.765, 0.185, 0.055, 0.03) * f; if (tl > 0) { dk(0.09, 0.004, 0.006, tl, 0.05); Cc = 1; const i = bx(au, qy, 0.625, 0.765, 0.158, 0.032, 0.02) * (1 - bx(au, qy, 0.625, 0.765, 0.142, 0.017, 0.015)), c = bx(au, qy, 0.625, 0.765, 0.10, 0.007, 0.005), A = tl * (i * (n1 ? 2.6 : 1.2) + c * (n1 ? 1 : 0.5) + (n1 ? 0.10 : 0.02) + (L.brk ? 1.8 : 0)); E[0] += A; E[1] += A * 0.045; E[2] += A * 0.025; }
      dk(0.01, 0.01, 0.01, f * bx(au, h, 0, 0.765, 0.45, 0.03, 0.02), 0.4); k = f * bx(au, h, 0, 0.765, 0.43, 0.012, 0.008) * (n1 ? 2 : 0.8); E[0] += k; E[1] += k * 0.04; E[2] += k * 0.02; k = f * bx(au, h, 0, 0.375, 0.66, 0.075, 0.05); if (k > 0) { const v = 0.012 + 0.04 * ss(0.35, 0.45, Math.abs(frac(u * 7) - 0.5)); dk(v, v, v, k, 0.55); }
      dk(0.02, 0.02, 0.02, f * bx(au, h, 0, 0.565, 0.27, 0.065, 0.02), 0.5); dk(0.8, 0.8, 0.78, f * bx(au, h, 0, 0.565, 0.235, 0.048, 0.01), 0.5); if (au < 0.18 && h > 0.53 && h < 0.60) { const x = (u + 0.2) * 10, q = frac(x), i = Math.floor(x); to(0.03, 0.03, 0.03, f * (q > 0.24 && q < 0.76 && h > 0.541 && h < 0.589 && !(q > 0.40 && q < 0.60 && Math.abs(h - 0.565 - 0.01 * Math.sin(i * 4)) < 0.010) ? 1 : 0)); }
      l = f * ln(h - 0.655, 0.004) * aa(0.82 - au); dim(1 - 0.9 * l); k = f * bx(au, h, 0.70, 0.44, 0.07, 0.016, 0.01); E[0] += k * 0.45; }
    return true;
  }
  // ----- one picture -----
  // o: id, yaw (0 = seen from behind), hc camera height, zc distance, s dots a metre at the car, steer, spin, L the look, q finer sampling
  function frame(o) {
    const M = MESHES[o.id], SS = o.q || 2, S = o.s * SS, F = S * o.zc, ca = Math.cos(o.yaw), sa = Math.sin(o.yaw), pj = (r, h, d) => { const z = o.zc - r * sa + d * ca; return [F * (r * ca + d * sa) / z, F * (o.hc - h) / z - F * o.hc / o.zc]; };
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const r of [-1.12, 1.12]) for (const d of [-2.35, 2.3]) for (const h of [0, 1.68]) { const p = pj(r, h, d); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const w = Math.ceil((x1 - x0) / SS) + 2, h = Math.ceil((y1 - y0) / SS) + 2, sw = w * SS, sh = h * SS, ax = -x0 + SS, ay = -y0 + SS, n = sw * sh; room(n); ZB.fill(0, 0, n); MT.fill(0, 0, n);
    const need = M.m.nv; if (VX.length < need) { VX = new Float32Array(need); VY = new Float32Array(need); VI = new Float32Array(need); VA = new Float32Array(need); VB = new Float32Array(need); VC = new Float32Array(need); OX = new Float32Array(need); OY = new Float32Array(need); OZ = new Float32Array(need); }
    const P = M.p, Q = M.n, I = M.x; const draw = (pt, mir, hub, st, sp) => {
      const [, mi, ds, b, c, i0, ni] = pt, k1 = M.mats[mi].k === 1, cs = Math.cos(st), sn = Math.sin(st), cp = Math.cos(sp), spn = Math.sin(sp);
      for (let i = b; i < b + c; i++) { let x = P[i * 3] / 1000, y = P[i * 3 + 1] / 1000, z = P[i * 3 + 2] / 1000, a = Q[i * 3] / 127, e = Q[i * 3 + 1] / 127, f = Q[i * 3 + 2] / 127; if (sp) { const t = y * cp - z * spn; z = y * spn + z * cp; y = t; const g = e * cp - f * spn; f = e * spn + f * cp; e = g; } if (mir) { x = -x; a = -a; } if (hub) { if (st) { const t = x * cs + z * sn; z = -x * sn + z * cs; x = t; const g = a * cs + f * sn; f = -a * sn + f * cs; a = g; } x += hub[0]; y += hub[1]; z += hub[2]; }
        const X = -x * ca + z * sa, Z = x * sa + z * ca, q = 1 / (o.zc + Z); VX[i] = F * X * q + ax; VY[i] = F * (o.hc - y) * q - F * o.hc / o.zc + ay; VI[i] = q; VA[i] = -a * ca + f * sa; VB[i] = e; VC[i] = a * sa + f * ca; OX[i] = x; OY[i] = y; OZ[i] = z; }
      for (let t = i0; t < i0 + ni; t += 3) { const A = b + I[t] - 0, B = b + I[t + (mir ? 2 : 1)], D = b + I[t + (mir ? 1 : 2)], xa = VX[A], ya = VY[A], xb = VX[B], yb = VY[B], xc = VX[D], yc = VY[D]; let ar = (xb - xa) * (yc - ya) - (xc - xa) * (yb - ya); let fl = 1; if (ar >= 0) { if (!ds || ar === 0) continue; fl = -1; } const ia = 1 / ar; let xs = Math.max(0, Math.ceil(Math.min(xa, xb, xc) - 0.5)), xe = Math.min(sw - 1, Math.floor(Math.max(xa, xb, xc) - 0.5)), ys = Math.max(0, Math.ceil(Math.min(ya, yb, yc) - 0.5)), ye = Math.min(sh - 1, Math.floor(Math.max(ya, yb, yc) - 0.5));
        for (let y = ys; y <= ye; y++) { const py = y + 0.5; for (let x = xs; x <= xe; x++) { const px = x + 0.5, wb = ((px - xa) * (yc - ya) - (xc - xa) * (py - ya)) * ia, wc = ((xb - xa) * (py - ya) - (px - xa) * (yb - ya)) * ia, wa = 1 - wb - wc; if (wa < 0 || wb < 0 || wc < 0) continue; const z = wa * VI[A] + wb * VI[B] + wc * VI[D], i = y * sw + x; if (z <= ZB[i]) continue; const ox = wa * OX[A] + wb * OX[B] + wc * OX[D], oy = wa * OY[A] + wb * OY[B] + wc * OY[D], oz = wa * OZ[A] + wb * OZ[B] + wc * OZ[D]; if (k1 && (ox > 0.5 || ox < -0.5) && oy < 0.8) { const e = oy - RW, f = (oz > 0 ? oz - DW : oz + DW); if (e * e + f * f < RA * RA) continue; }
          ZB[i] = z; MT[i] = mi + 1; NX[i] = fl * (wa * VA[A] + wb * VA[B] + wc * VA[D]); NY[i] = fl * (wa * VB[A] + wb * VB[B] + wc * VB[D]); NZ[i] = fl * (wa * VC[A] + wb * VC[B] + wc * VC[D]); PX[i] = ox; PY[i] = oy; PZ[i] = oz; } } } };
    for (const pt of M.m.parts) { if (pt[0] === 'b') { draw(pt, 0, null, 0, 0); draw(pt, 1, null, 0, 0); } else for (const hb of M.m.hub) draw(pt, hb[0] < 0, hb, hb[3] ? -(o.steer || 0) * 0.45 : 0, pt[0] === 's' ? (o.spin || 0) + (hb[3] ? 0.2 : 0) + 1e-4 : 0); }
    // light it
    const L = o.L, V = ENV[L.env] || ENV.day, H = (-ay), out = new Uint8ClampedArray(w * h * 4), acc = new Float32Array(w * h * 4); W = 1.1 / S; const nl = L.neon;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const i = y * sw + x, mi = MT[i]; if (!mi) continue; const mt = M.mats[mi - 1]; let a = NX[i], b = NY[i], c = NZ[i]; const l = 1 / (Math.hypot(a, b, c) || 1); a *= l; b *= l; c *= l; const hy = PY[i];
      if (mt.k === 1 || mt.k === 2) { const nx = -a * ca + c * sa; paint(L, mt.k === 2, PX[i], hy, PZ[i], nx, b); } else { const q = mt.hx === 0x1546d6 ? L.A : mt.hx === 0xffc21a ? L.B : mt.hx === 0xd8a640 ? L.R : mt.c; C[0] = q[0]; C[1] = q[1]; C[2] = q[2]; Ro = mt.r; Me = mt.me; Cc = q === L.A || q === L.B ? 1 : mt.r < 0.3 ? 0.4 : 0; E[0] = E[1] = E[2] = 0; if (mt.k === 3) { C[0] = C[1] = C[2] = 0.002; Me = 0; Cc = 0; Ro = 1; } }
      // from the eye to this point
      let vx = (x + 0.5 - ax) / F, vy = -((y + 0.5 - ay) / F + o.hc / o.zc), vl = 1 / Math.sqrt(vx * vx + vy * vy + 1); vx *= vl; vy *= vl; const vz = vl; let nv = -(vx * a + vy * b + vz * c); if (nv < 0) nv = 0; const rx = vx + 2 * nv * a, ry = vy + 2 * nv * b, rz = vz + 2 * nv * c;
      const nd = Math.max(0, a * SUN[0] + b * SUN[1] + c * SUN[2]), ao = mix(0.35, 1, ss(0.05, 0.75, hy)) * (b < -0.3 ? 0.5 : 1), up = b * 0.5 + 0.5; let rs = rx * SUN[0] + ry * SUN[1] + rz * SUN[2]; if (rs < 0) rs = 0;
      const pw = 6 + 900 * (1 - Ro) * (1 - Ro) * (1 - Ro), hi = Math.pow(rs, pw) * (0.25 + 2.6 * (1 - Ro)), h2 = Cc > 0 ? Math.pow(rs, 700) * 5 * Cc : 0, fr = Math.pow(1 - nv, 5), Fc = Cc * (0.04 + 0.96 * fr);
      // what the paint mirrors: ground, a dark line of trees, then the sky with a band of thin cloud
      const tr = 0.03 + 0.05 * vn(rx * 4 + 7, rz * 4 + 7), sk = ry > tr ? 1 : 0, kz = Math.sqrt(cl(ry, 0, 1)), cb = sk ? 0.5 * ss(0.45, 0.75, vn(rx * 2.4 / (ry + 0.25) + 3, rz * 2.4 / (ry + 0.25))) : 0;
      const p = ((y / SS) | 0) * w + ((x / SS) | 0); let q = 0; for (let j = 0; j < 3; j++) {
        const sky = mix(V.h[j], V.z[j], kz) + cb * V.h[j] * 0.5, sharp = sk ? sky : ry > -0.04 ? V.t[j] : V.g[j] * (1 + ry * 0.4), soft = mix(V.g[j], mix(V.h[j], V.z[j], 0.5), ss(-0.5, 0.6, ry)), base = C[j], dif = base * (1 - Me) * ((mix(V.g[j] * 1.5, mix(V.h[j], V.z[j], 0.55), up) * V.a) * ao + V.s[j] * nd * 0.42 * (hy > 0.25 ? 1 : 0.4)), f0 = Me > 0 ? mix(0.04, base, Me) : 0.04, env = mix(sharp, soft, cl(Ro * 1.7, 0, 1));
        let v = dif + (env * (f0 + (1 - f0) * fr * (1 - Ro)) * (Me > 0.05 ? 1 : 0.55 * (1 - Ro)) + V.s[j] * hi * f0) * ao * (Me * 1.1 + 0.25) + (sharp * Fc + V.s[j] * h2) * mix(0.5, 1, ao); if (nl && hy < 0.8 && b < 0.6) v += base * nl[j] * 0.6 * (1 - ss(0.1, 0.8, hy)); v = v * V.e + E[j]; q = OUT[v >= 8 ? 4096 : v * 512 | 0]; acc[p * 4 + j] += q; } acc[p * 4 + 3]++; }
    for (let i = 0; i < w * h; i++) { const k = acc[i * 4 + 3]; if (!k) continue; out[i * 4] = acc[i * 4] / k; out[i * 4 + 1] = acc[i * 4 + 1] / k; out[i * 4 + 2] = acc[i * 4 + 2] / k; out[i * 4 + 3] = 255 * k / (SS * SS); }
    return { w, h, ax: ax / SS, ay: ay / SS, px: out };
  }
  return { load, frame, lin };
}
// ----- the keeper of the pictures: asks for the ones that will be needed, in a worker where the browser allows it -----
const CarArt = (() => {
  const looks = new Map(), queue = []; let wk = null, raster = null, busy = 0, seq = 0, own = false, last = null, quality = 2, off = false; const DEG = Math.PI / 180, wait = [];
  const has = (id) => !off && typeof CAR_MESH !== 'undefined' && !!CAR_MESH[id];
  function engine() {
    if (raster || wk) return; own = true;
    try { const u = URL.createObjectURL(new Blob(['"use strict";const R=(' + carRaster.toString() + ')();const K={};onmessage=(e)=>{const m=e.data;if(m.t==="mesh")R.load(m.id,m.m);else if(m.t==="look")K[m.k]=m.L;else if(m.t==="drop")delete K[m.k];else{let f=null;try{m.o.L=K[m.k];f=R.frame(m.o)}catch(x){f={err:String(x)}}postMessage({n:m.n,f},f.px?[f.px.buffer]:[])}}'], { type: 'text/javascript' }));
      wk = new Worker(u); wk.onmessage = (e) => done(e.data.f); wk.onerror = () => { wk = null; own = false; raster = carRaster(); for (const id in CAR_MESH) raster.load(id, CAR_MESH[id]); if (busy) { queue.push(busy); busy = 0; } pump(); }; for (const id in CAR_MESH) wk.postMessage({ t: 'mesh', id, m: CAR_MESH[id] }); } catch (x) { wk = null; own = false; raster = carRaster(); for (const id in CAR_MESH) raster.load(id, CAR_MESH[id]); }
  }
  const lin = (c) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return Array.isArray(c) ? c.map(f) : [f(c >> 16 & 255), f(c >> 8 & 255), f(c & 255)]; }, css = (c) => 'rgb(' + c.map(v => v | 0).join() + ')';
  function decal(num, acc, plain) { // the words and the start number, for each side of the car so that they read the right way round
    const w = 1024, h = 256, make = (mir) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }), X = (d) => (d + 2.2) / 4.4 * w, Y = (y) => h - (y - 0.1) / 1.1 * h, T = (t, x, y) => { g.save(); g.translate(x, y); if (mir) g.scale(-1, 1); g.fillText(t, 0, 0); g.restore(); }, S = (c, p) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.fill(); };
      if (!plain) { S('#ffffff', [[-2.2, 0.60], [-0.55, 0.50], [0.95, 0.36], [0.95, 0.33], [-0.55, 0.455], [-2.2, 0.55]]); S('#ff5a1f', [[-2.2, 0.53], [-0.55, 0.435], [0.95, 0.315], [0.95, 0.30], [-0.55, 0.41], [-2.2, 0.49]]); }
      g.fillStyle = '#fff'; g.fillRect(X(-0.17), Y(0.845), X(0.33) - X(-0.17), Y(0.545) - Y(0.845)); g.fillStyle = '#11131a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 ' + (num.length > 1 ? 58 : 74) + 'px "Arial Black",Arial,sans-serif'; T(num, X(0.08), Y(0.69)); g.font = '900 13px Arial,sans-serif'; T('DUSTLINE', X(0.08), Y(0.572)); if (!plain) { g.fillStyle = '#ffffff'; g.font = 'italic 900 28px "Arial Black",Arial,sans-serif'; T('KESTREL', X(-0.86), Y(0.80)); }
      return g.getImageData(0, 0, w, h).data; }; return { w, h, a: make(false), b: make(true) };
  }
  function look(o) { // o: id, col, acc, skin, rim, tint, neon, num, env
    const k = [o.id, o.col, o.acc, o.skin || '', o.rim || '', o.tint || '', o.neon || '', o.num, o.env].join('|'); let q = looks.get(k); if (q) { looks.delete(k); looks.set(k, q); return q; }
    engine(); const nt = o.env === 'night', L = { A: lin(o.col), B: lin(o.acc), S: lin([255, 90, 31]), R: lin(o.rim || [216, 218, 224]), tint: o.tint ? lin(o.tint).map(v => v * 0.35 + 0.004) : [0.012, 0.016, 0.024], skin: o.skin || '', env: o.env, night: nt, neon: o.neon ? lin(o.neon).map(v => v * (nt ? 1 : 0.35)) : null, dec: decal(String(o.num == null ? 7 : o.num), o.acc, !!o.skin) };
    q = { k, id: o.id, L, f: [], keys: new Set() }; looks.set(k, q); if (wk) wk.postMessage({ t: 'look', k, L }); if (looks.size > 14) { const old = looks.keys().next().value; looks.delete(old); if (wk) wk.postMessage({ t: 'drop', k: old }); } return q;
  }
  const LAD = [7, 11, 17, 26, 38, 54, 72, 100], pick = (s, cap) => { s = Math.min(s, cap); for (const v of LAD) if (v >= s * 0.92) return v; return LAD[LAD.length - 1]; };
  function ask(q, yaw, st, sp, e, zc, s, pr) { // e: how steeply the camera looks down, as height over distance
    const ei = Math.round(Math.log(e) / 0.16), step = s > 30 ? 6 : 10, yi = Math.round(yaw / DEG / step), key = [yi * step, ei, st, sp, s].join(); if (q.keys.has(key)) return key; q.keys.add(key); const ee = Math.exp(ei * 0.16); queue.push({ q, key, pr, n: ++seq, o: { id: q.id, yaw: yi * step * DEG, hc: ee * zc, zc, s, steer: st, spin: sp ? 0.314 : 0, q: s > 60 ? Math.min(quality, 2) : quality }, st, sp, ei, s }); if (queue.length > 160) { queue.sort((a, b) => b.pr - a.pr || b.n - a.n); for (const x of queue.splice(120)) x.q.keys.delete(x.key); } pump(); return key;
  }
  function pump() {
    if (busy || !queue.length) { if (!busy) while (wait.length) wait.pop()(); return; } let b = 0; for (let i = 1; i < queue.length; i++) if (queue[i].pr > queue[b].pr || (queue[i].pr === queue[b].pr && (queue[i].pr >= 5 ? queue[i].n < queue[b].n : queue[i].n > queue[b].n))) b = i; busy = queue.splice(b, 1)[0]; if (looks.get(busy.q.k) !== busy.q) { busy = 0; return pump(); }
    if (wk) wk.postMessage({ t: 'frame', k: busy.q.k, n: busy.n, o: busy.o }); else setTimeout(() => { let f; try { busy.o.L = busy.q.L; f = raster.frame(busy.o); } catch (x) { f = { err: String(x) }; } done(f); }, 0);
  }
  function done(f) { const j = busy; busy = 0; if (j && f && f.px) { const c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.getContext('2d').putImageData(new ImageData(f.px, f.w, f.h), 0, 0); j.q.f.push({ c, ax: f.ax, ay: f.ay, yaw: j.o.yaw, st: j.st, sp: j.sp, ei: j.ei, s: j.s, key: j.key }); if (j.q.f.length > 420) { const x = j.q.f.shift(); j.q.keys.delete(x.key); } } else if (f && f.err) { off = true; CarArt.err = f.err; } pump(); }
  const near = (q, yaw, st, sp, ei, s) => { let b = null, bc = 15; for (const f of q.f) { let d = Math.abs(f.yaw - yaw) % 6.28319; if (d > 3.14159) d = 6.28319 - d; const c = d / DEG + Math.abs(f.ei - ei) * 2.2 + (f.st === st ? 0 : 1.5) + (f.sp === sp ? 0 : 0.4) + Math.abs(Math.log(f.s / s)) * 5; if (c < bc) { bc = c; b = f; } } return b; };
  const hz = document.createElement('canvas'), hg = hz.getContext('2d');
  // p: x, y the car's point on the ground on the screen; s dots a metre; yaw; e; zc; tilt; haze and its colour
  function draw(cx, o, p) {
    if (!has(o.id)) return false; const q = look(o), s = pick(p.s, p.show ? 100 : quality < 2 ? 38 : 72), st = (o.st || 0) > 0.33 ? 1 : (o.st || 0) < -0.33 ? -1 : 0, sp = p.s > 30 && p.v > 1 ? Math.floor(p.odo / 0.23) & 1 : 0, ei = Math.round(Math.log(p.e) / 0.16); let yaw = p.yaw % 6.28319; if (yaw > 3.14159) yaw -= 6.28319; else if (yaw < -3.14159) yaw += 6.28319;
    if (p.show) { // on the turntable: a quick set all the way round first, then sharper and sharper ones just ahead of the turn
      const S0 = 38, step = 12; if (!q.ring) { q.ring = []; for (let i = queue.length - 1; i >= 0; i--) if (queue[i].q !== q) { const x = queue.splice(i, 1)[0]; x.q.keys.delete(x.key); x.q.ring = null; } for (let i = 1; i <= 360 / step; i++) q.ring.push(ask(q, yaw + (i & 1 ? i + 1 : -i + 1) / 2 * step * DEG, st, 0, p.e, p.zc, S0, 9)); } const rest = queue.some(x => x.q === q && x.pr === 9) || (busy && busy.pr === 9); if (!rest && queue.length < 3) for (let i = 0; i < 60 && queue.length < 3; i++) ask(q, yaw + i * 6 * DEG, st, 0, p.e, p.zc, s, 4); } else { ask(q, yaw, st, 0, p.e, p.zc, s, 3); if (sp) ask(q, yaw, st, 1, p.e, p.zc, s, 1); }
    let f = near(q, yaw, st, sp, ei, s); if (!f && last && last !== q && last.id === q.id) f = near(last, yaw, st, sp, ei, s); if (!f) return false; if (q.f.length) last = q;
    let d = yaw - f.yaw; if (d > 3.14159) d -= 6.28319; else if (d < -3.14159) d += 6.28319; d = Math.max(-0.12, Math.min(0.12, d)); const k = p.s / f.s, c = Math.cos(p.tilt || 0), n = Math.sin(p.tilt || 0), b = d * p.e, g = Math.max(-0.10, Math.min(0.10, -d / p.e)); let img = f.c; if (p.haze > 0.04) { const w = f.c.width, h = f.c.height; if (hz.width < w || hz.height < h) { hz.width = Math.max(hz.width, w); hz.height = Math.max(hz.height, h); } hg.globalCompositeOperation = 'copy'; hg.drawImage(f.c, 0, 0); hg.globalCompositeOperation = 'source-atop'; hg.globalAlpha = p.haze; hg.fillStyle = css(p.hc); hg.fillRect(0, 0, w, h); hg.globalAlpha = 1; img = hz; }
    cx.save(); cx.globalAlpha = p.alpha == null ? 1 : p.alpha; cx.transform(c, n, -n, c, p.x, p.y); cx.transform(k, b * k, g * k, k, 0, 0); cx.drawImage(img, 0, 0, f.c.width, f.c.height, -f.ax, -f.ay, f.c.width, f.c.height); cx.restore(); return true;
  }
  function warm(o, p) { if (!has(o.id)) return Promise.resolve(); const q = look(o), s = pick(p.s, quality < 2 ? 38 : 72); for (let i = 0; i <= 7; i++) for (const g of i ? [-1, 1] : [1]) ask(q, g * i * 6 * DEG, 0, 0, p.e, p.zc, s, 8); for (const t of [-1, 1]) for (let i = -3; i <= 3; i++) ask(q, i * 6 * DEG, t, 0, p.e, p.zc, s, 2); return new Promise(r => { const t0 = performance.now(), go = () => { if (!queue.some(x => x.pr === 8) || performance.now() - t0 > 3500) r(); else setTimeout(go, 40); }; go(); }); }
  return { has, draw, warm, set quality(n) { quality = n; }, get stat() { let n = 0; for (const q of looks.values()) n += q.f.length; return { looks: looks.size, pictures: n, waiting: queue.length, worker: !!wk && own, off }; }, set off(v) { off = v; }, get off() { return off; }, err: '' };
})();
