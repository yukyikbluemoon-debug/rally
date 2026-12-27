'use strict';
// ==== 66_missions.js ====
// ---------- missions: one-time goals, paid in credits and sometimes a free upgrade step ----------
const MISSIONS = [
  { id: 'first', name: 'First flag', tag: 'Finish any race or stage', cr: 300, ok: (r, o) => !o.drifted || o.score > 0 },
  { id: 'clean', name: 'Not a scratch', tag: 'Finish without hitting anything or resetting', cr: 600, ok: (r, o) => !o.drifted && r.hits === 0 && r.resets === 0 },
  { id: 'win', name: 'Circuit winner', tag: 'Win a circuit race', cr: 800, ok: (r, o) => !!o.race && o.pos === 1 },
  { id: 'drift', name: 'Sideways', tag: 'Drift for 6 seconds in total in one run', cr: 700, part: 't', ok: (r) => r.driftT >= 6 },
  { id: 'air', name: 'Flying start', tag: 'Spend 3 seconds in the air in one run', cr: 600, part: 's', ok: (r) => r.airT >= 3 },
  { id: 'gold', name: 'Golden stage', tag: 'Take a gold medal on a rally stage', cr: 1000, part: 'e', ok: (r, o) => !o.drifted && o.medal === 3 },
  { id: 'storm', name: 'All weathers', tag: 'Finish in rain or snow without a reset', cr: 800, part: 'b', ok: (r) => r.resets === 0 && (r.W.stage.weather === 'rain' || r.W.stage.weather === 'snow') },
  { id: 'harbour', name: 'King of the harbour', tag: 'Win at Harbour Grand Prix', cr: 1200, part: 'u', sp: 'slicks', ok: (r, o) => !!o.race && o.pos === 1 && !!r.W.stage.harbour },
  { id: 'gppod', name: 'On the podium', tag: 'Finish top 3 in a Grand Prix race', cr: 1500, part: 'w', sp: 'carbon', ok: (r, o) => !!o.race && o.pos <= 3 && !!r.W.stage.gp },
  { id: 'long', name: 'Long haul', tag: 'Win a race of 5 laps or more', cr: 1200, part: 'g', sp: 'bottle', ok: (r, o) => !!o.race && o.pos === 1 && LAPS >= 5 },
  { id: 'raid', name: 'Desert hand', tag: 'Finish a Rally Raid day in the top 3', cr: 1200, part: 's', ok: (r, o) => !!o.raid && o.pos <= 3 && !o.dnf },
  { id: 'perfect', name: 'Flawless victory', tag: 'Win a circuit race without a single hit or reset', cr: 1500, part: 'c', sp: 'exhaust', ok: (r, o) => !!o.race && o.pos === 1 && r.hits === 0 && r.resets === 0 },
  { id: 'slide', name: 'Show-off', tag: 'Take any medal in a drift contest', cr: 700, ok: (r, o) => !!o.drifted && o.medal >= 1 },
  { id: 'king', name: 'Drift king', tag: 'Take gold in a drift contest', cr: 1500, sp: 'diff', ok: (r, o) => !!o.drifted && o.medal === 3 },
  { id: 'lava', name: 'Out of the fire', tag: 'Escape the eruption on Normal or Hard', cr: 1000, esc: 1, ok: (r, o) => o.esc === 'esc1' && o.won && o.lvl >= 1 },
  { id: 'convoy', name: 'Nobody left behind', tag: 'Earn three stars with the relief convoy', cr: 1500, esc: 1, ok: (r, o) => o.esc === 'esc2' && o.won && o.stars === 3 },
  { id: 'pair', name: 'Side by side', tag: 'Win the two-leg tandem drift', cr: 1000, esc: 1, ok: (r, o) => o.esc === 'tgd' && o.won },
  { id: 'pass', name: 'King of the pass', tag: 'Beat Ren to the bottom on Hard', cr: 2000, esc: 1, ok: (r, o) => o.esc === 'tgr' && o.won && o.lvl === 2 },
];
// parts that are not for sale: owned once their mission is done, and fitted to every car of yours
const SPECIALS = {
  exhaust: { name: 'Titanium exhaust', tag: '5% more power' },
  slicks: { name: 'Racing slicks', tag: '4% more grip' },
  carbon: { name: 'Carbon bonnet', tag: '4% less weight' },
  bottle: { name: 'Twin nitro bottle', tag: '2 more seconds of nitro' },
  diff: { name: 'Drift differential', tag: '15% more drift points' },
};
function missionSpecial(id) { const done = (typeof Save !== 'undefined' && Save.d.missions) || {}; return MISSIONS.some(m => m.sp === id && done[m.id]); }
function missionReward(m) { const g = m.part && UPGRADES.find(x => x.id === m.part); return { cr: m.cr, part: g ? g.name : null }; }
// after a finished run: pay every mission it completes, and put the free part on the car that did it
function checkMissions(run, out) {
  const d = Save.d, done = d.missions || (d.missions = {}), won = [];
  for (const m of MISSIONS) {
    if (done[m.id] || !m.esc !== !out.esc || !m.ok(run, out)) continue; // the special stages have goals of their own
    done[m.id] = 1; let cr = m.cr, part = null;
    if (m.part) {
      const id = run.car.spec.id, up = d.up || (d.up = {}), u = up[id] || (up[id] = {});
      if ((u[m.part] || 0) < UP_MAX) { part = UPGRADES.find(x => x.id === m.part).name; u[m.part] = (u[m.part] || 0) + 1; }
      else cr += UP_PRICE[0]; // that part is already full on this car
    }
    d.credits += cr; won.push({ name: m.name, cr, part, special: m.sp ? SPECIALS[m.sp].name : null });
  }
  if (won.length) Save.store();
  return won;
}
