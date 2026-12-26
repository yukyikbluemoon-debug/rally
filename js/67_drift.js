'use strict';
// ==== 67_drift.js ====
// ---------- drift contest: two laps alone, scored on angle, speed and how long the slide is held ----------
const DRIFT_LAPS = 2, DRIFT_PAY = [0, 500, 1100, 2000];
const DRIFT_NAMES = ['K. Tsuchida', 'M. Keane', 'R. Vasquez', 'J. Sato', 'A. Novak'];
const DRIFT_TARGET = { c1: [1500, 4000, 7500], c2: [1500, 4000, 8000], c3: [1000, 2500, 4500], c4: [1500, 4000, 7500], c5: [1500, 4000, 8000] }; // bronze, silver, gold
function driftTarget(id) { return DRIFT_TARGET[id] || DRIFT_TARGET.c1; }
function driftCircuits() { return CIRCUITS.filter(c => !c.gp); }
function driftMedal(id, score) { const t = driftTarget(id); return score >= t[2] ? 3 : score >= t[1] ? 2 : score >= t[0] ? 1 : 0; }
function driftStep(run, dt) {
  const car = run.car, D = run.drift || (run.drift = { score: 0, chain: 0, held: 0, gap: 0, mult: 1, hits: 0, resets: 0, best: 0, lost: 0 });
  if (run.hits !== D.hits || run.resets !== D.resets) { D.hits = run.hits; D.resets = run.resets; if (D.chain > 20) D.lost = 1.2; D.chain = 0; D.held = 0; D.mult = 1; } // a knock loses the whole chain
  D.lost = Math.max(0, D.lost - dt); D.link = Math.max(0, (D.link || 0) - dt); if (!D.link && !D.chain) { D.held = 0; D.mult = 1; }
  const bend = driftArc(run.W.track, car.fi - 5, 12); // the judges watch the corners: swinging about on a straight earns nothing
  if (bend && car.slip > 24 && car.speed > 55 && !car.air && !car.shoulder && car.vf > 0) {
    D.gap = 0; D.held += dt; D.mult = Math.min(5, 1 + Math.floor(D.held / 1.5));
    const k = missionSpecial('diff') ? 1.15 : 1;
    D.chain += Math.min(car.slip, 140) * car.speed / 190 * dt * D.mult * k;
  } else { D.gap += dt; if (D.gap > 0.9 && D.chain > 0) driftBank(D); }
}
function driftBank(D) { D.score += D.chain; D.best = Math.max(D.best, D.chain); D.chain = 0; D.link = 6; } // the multiplier waits six seconds for the next corner
function driftRows(id, mine) {
  const t = driftTarget(id), rows = DRIFT_NAMES.map((n, i) => ({ name: n, pts: Math.round(t[0] * 0.8 + (t[2] * 1.05 - t[0] * 0.8) * (4 - i) / 4 * (0.96 + 0.08 * hashf(i * 5 + 3, id.length * 11 + id.charCodeAt(id.length - 1), 7)) ) }));
  if (mine != null) rows.push({ name: 'You', you: true, pts: mine });
  rows.sort((a, b) => b.pts - a.pts); rows.forEach((r, i) => { r.pos = i + 1; });
  return rows;
}
function bankDrift(run) {
  const d = Save.d, id = run.W.stage.id, D = run.drift; driftBank(D);
  const score = Math.round(D.score), book = d.drift || (d.drift = {}), prev = book[id] || { score: 0, medal: 0, paid: 0 }, medal = driftMedal(id, score);
  let cr = 150 + Math.max(0, DRIFT_PAY[medal] - DRIFT_PAY[prev.paid]);
  cr = Math.round(cr * (d.set.ease === 'easy' ? 0.8 : 1));
  book[id] = { score: Math.max(score, prev.score), medal: Math.max(medal, prev.medal), paid: Math.max(medal, prev.paid) };
  d.credits += cr; d.stats.runs++; d.stats.time += run.finishT; Save.store();
  const rows = driftRows(id, score);
  return { drifted: true, score, medal, credits: cr, best: Math.round(D.best), newBest: score > prev.score, t: run.finishT, rows, pos: rows.find(r => r.you).pos };
}
