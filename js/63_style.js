'use strict';
// ==== 63_style.js ====
// ---------- dressing up a car: skins, under-car light, wheels, glass, nitro flame, tyre smoke and the start number. Looks only: nothing here changes how a car drives ----------
// bought once, worn by any car; mis: not for sale, won with that mission
const STYLE = {
  skin: { name: 'Skin', free: 'Factory', items: [
    { id: 'fade', name: 'Fade', cr: 800 }, { id: 'twotone', name: 'Two-tone', cr: 800 }, { id: 'check', name: 'Checkers', cr: 1000 }, { id: 'tiger', name: 'Tiger', cr: 1200 }, { id: 'camo', name: 'Camo', cr: 1200 }, { id: 'carbon', name: 'Carbon', cr: 1500 }, { id: 'flame', name: 'Flames', cr: 1500 },
    { id: 'gold', name: 'Gold', mis: 'gppod' } ] },
  neon: { name: 'Under-car light', free: 'None', items: [
    { id: 'blue', name: 'Blue', c: [50, 140, 255], cr: 900 }, { id: 'ice', name: 'Ice blue', c: [120, 230, 255], cr: 900 }, { id: 'green', name: 'Green', c: [50, 255, 120], cr: 900 }, { id: 'red', name: 'Red', c: [255, 45, 50], cr: 900 }, { id: 'orange', name: 'Orange', c: [255, 120, 30], cr: 900 }, { id: 'pink', name: 'Pink', c: [255, 70, 190], cr: 900 }, { id: 'purple', name: 'Purple', c: [160, 70, 255], cr: 900 }, { id: 'white', name: 'White', c: [225, 235, 255], cr: 900 },
    { id: 'rainbow', name: 'Rainbow', rb: 1, mis: 'king' } ] },
  fx: { name: 'Light effect', free: 'Always on', items: [{ id: 'pulse', name: 'Breathing', cr: 700 }, { id: 'blink', name: 'Flashing', cr: 700 }] },
  rim: { name: 'Wheels', free: 'Silver', items: [{ id: 'black', name: 'Black', c: [44, 46, 54], cr: 400 }, { id: 'white', name: 'White', c: [250, 250, 250], cr: 400 }, { id: 'gold', name: 'Gold', c: [226, 176, 58], cr: 600 }, { id: 'red', name: 'Red', c: [214, 44, 44], cr: 400 }, { id: 'blue', name: 'Blue', c: [60, 150, 240], cr: 400 }, { id: 'green', name: 'Green', c: [90, 214, 90], cr: 400 }, { id: 'rainbow', name: 'Rainbow', rb: 1, mis: 'perfect' }] },
  tint: { name: 'Window tint', free: 'No tint', items: [{ id: 'smoke', name: 'Smoked', c: [14, 16, 22], cr: 400 }, { id: 'blue', name: 'Blue', c: [30, 90, 200], cr: 500 }, { id: 'red', name: 'Red', c: [190, 40, 44], cr: 500 }, { id: 'gold', name: 'Gold', c: [214, 160, 50], cr: 500 }, { id: 'purple', name: 'Purple', c: [120, 60, 200], cr: 500 }, { id: 'green', name: 'Green', c: [30, 150, 100], cr: 500 }] },
  nos: { name: 'Nitro flame', free: 'Blue', items: [{ id: 'red', name: 'Red', c: [255, 60, 40], cr: 600 }, { id: 'green', name: 'Green', c: [60, 255, 110], cr: 600 }, { id: 'purple', name: 'Purple', c: [170, 80, 255], cr: 600 }, { id: 'pink', name: 'Pink', c: [255, 90, 200], cr: 600 }, { id: 'gold', name: 'Gold', c: [255, 190, 50], cr: 600 }, { id: 'rainbow', name: 'Rainbow', rb: 1, mis: 'long' }] },
  smoke: { name: 'Tyre smoke', free: 'White', items: [{ id: 'blue', name: 'Blue', c: [110, 170, 255], cr: 600 }, { id: 'red', name: 'Red', c: [255, 110, 100], cr: 600 }, { id: 'green', name: 'Green', c: [120, 235, 140], cr: 600 }, { id: 'purple', name: 'Purple', c: [190, 130, 255], cr: 600 }, { id: 'yellow', name: 'Yellow', c: [255, 220, 100], cr: 600 }, { id: 'black', name: 'Black', c: [60, 60, 66], cr: 600 }, { id: 'rainbow', name: 'Rainbow', rb: 1, mis: 'slide' }] },
};
const styleItem = (k, id) => STYLE[k] && STYLE[k].items.find(i => i.id === id) || null;
function styleOwned(k, id) { if (!id) return true; const it = styleItem(k, id); return !!it && (it.mis ? !!(Save.d.missions || {})[it.mis] : !!(Save.d.styles || {})[k + ':' + id]); }
function styleBuy(k, id) { const it = styleItem(k, id); if (!it || it.mis || styleOwned(k, id) || Save.d.credits < it.cr) return false; Save.d.credits -= it.cr; (Save.d.styles || (Save.d.styles = {}))[k + ':' + id] = 1; return true; }
function rainbow(t) { const h = Math.floor((((t % 1) + 1) % 1) * 36) / 6, f = (n) => Math.round(255 * clamp(Math.abs(((h + n) % 6) - 3) - 1, 0, 1) * 0.86 + 34); return [f(0), f(4), f(2)]; }
// what a car wears right now, ready to draw. raw: a look being tried on
function lookOf(id, raw) {
  const L = raw || (Save.d.look || {})[id] || {}, t = performance.now() / 1000, col = (k, sp) => { const it = styleItem(k, L[k]); return !it ? null : it.rb ? rainbow(t * sp) : it.c; };
  const o = { skin: styleItem('skin', L.skin) ? L.skin : null, neon: col('neon', 0.22), rim: col('rim', 0.3), tint: col('tint', 0), nos: col('nos', 0.9), smoke: col('smoke', 0.35), num: L.num == null ? '7' : String(L.num), neonA: 1 };
  { const r = styleItem('rim', L.rim), n = styleItem('neon', L.neon); o.rimQ = !r ? null : r.rb ? rainbow(Math.floor(t * 1.2) / 6) : r.c; o.neonQ = n && !n.rb ? n.c : null; } /* steady colours, for the cars that are painted ahead of time */
  if (o.neon && L.fx === 'pulse') o.neonA = 0.32 + 0.68 * (0.5 + 0.5 * Math.sin(t * 3.2)); else if (o.neon && L.fx === 'blink') o.neonA = (t * 5 % 1) < 0.55 ? 1 : 0.06;
  return o;
}
function smokeCss(run) { if (run !== G.run || G.attract) return null; const c = lookOf(run.car.spec.id).smoke; return c ? 'rgb(' + c.join() + ')' : null; }
// some rivals dress up too, about half of the field
function rivalLook(i) { const pick = (k, p) => { const l = STYLE[k].items.filter(q => !q.mis); return Math.random() < p ? l[(Math.random() * l.length) | 0].id : ''; }; return { skin: pick('skin', 0.4), neon: pick('neon', 0.45), rim: pick('rim', 0.5), tint: pick('tint', 0.4), nos: pick('nos', 0.4) }; }
