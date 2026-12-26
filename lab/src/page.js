// ==== lab: the panel around the test drive ====
import './gl.js';
/* global G, Save, UI, Audio2, initWeather, WXS */
const lab = window.Lab, $ = (i) => document.getElementById(i), NAME = { old: 'แบบเดิม', low: 'เบา', mid: 'กลาง', high: 'สวย' };
if (matchMedia('(pointer:coarse)').matches) lab.level = 'low';
const soft = () => /Basic Render|SwiftShader|llvmpipe|Software|softpipe/i.test(lab.gpu()); /* the browser is painting without the graphics chip */
let part = '', bot = true, runs = {}, busy = false, frames = [], last = 0, stop = false, watch = false;
const css = document.createElement('style'); css.textContent = `#apbar,#bl-pop,#ap-ns{display:none!important}
#lb-top{position:absolute;left:var(--gl,16px);top:calc(var(--st,0px) + 78px);z-index:46;font:600 12px/1 'Barlow Semi Condensed',system-ui,sans-serif;color:#f3f0e6;background:rgba(13,15,21,.86);border:1px solid rgba(255,255,255,.25);border-radius:12px;padding:6px 11px;white-space:nowrap;cursor:pointer;touch-action:manipulation}#lb-top b{color:#ffd23f;font-size:14px}
#lb{position:absolute;inset:0;z-index:47;background:rgba(8,10,16,.82);display:flex;overflow-y:auto;touch-action:pan-y;color:#f3f0e6;font:500 15px/1.5 'Barlow Semi Condensed',system-ui,sans-serif}#lb[hidden],#lb-top[hidden],#lb-go[hidden]{display:none}#lb>div{margin:auto;width:min(94vw,470px);padding:16px 0 28px;display:flex;flex-direction:column;gap:12px}
#lb h1{font:900 34px/1.1 'Saira Extra Condensed','Arial Narrow',sans-serif;margin:0;text-transform:uppercase}#lb h1 small{font:600 14px/1.3 'Barlow Semi Condensed',system-ui,sans-serif;color:#ff8a5a;display:block;text-transform:none}#lb p{margin:0;color:#c3c7d2}#lb h2{font-size:14px;margin:0 0 5px;color:#9ba1ae;font-weight:600}
#lb .sg{display:flex;border:2px solid rgba(255,255,255,.18);border-radius:5px;overflow:hidden}#lb .sg button{flex:1;min-height:44px;font-weight:700;font-size:15px;color:#f3f0e6}#lb .sg button.on{background:#f3f0e6;color:#15171c}
#lb .bt{min-height:50px;border-radius:5px;font-weight:800;font-size:18px;border:2px solid rgba(255,255,255,.22);color:#f3f0e6;background:rgba(27,30,40,.9);text-align:center;text-decoration:none;display:flex;align-items:center;justify-content:center}#lb .bt.go{background:#ff5a1f;border-color:#ff5a1f;color:#15171c}#lb table{width:100%;border-collapse:collapse;background:rgba(27,30,40,.9)}#lb td,#lb th{padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.12);text-align:right;font-variant-numeric:tabular-nums}#lb td:first-child,#lb th:first-child{text-align:left}#lb th{font-size:12px;color:#9ba1ae;font-weight:600}#lb textarea{width:100%;box-sizing:border-box;height:92px;background:#15171c;color:#c3c7d2;border:1px solid rgba(255,255,255,.2);font-size:12px}
#lb-go{position:absolute;left:0;right:0;bottom:24%;z-index:46;text-align:center;font:800 18px/1.4 'Barlow Semi Condensed',system-ui,sans-serif;color:#fff;text-shadow:0 2px 6px #000;pointer-events:none}`; document.head.appendChild(css);
$('stage').insertAdjacentHTML('beforeend', '<button id="lb-top"></button><div id="lb-go" hidden></div><div id="lb"></div>');
const seg = (k, v, o) => '<div class="sg">' + o.map(q => '<button data-k="' + k + '" data-v="' + q[0] + '" class="' + (String(v) === String(q[0]) ? 'on' : '') + '">' + q[1] + '</button>').join('') + '</div>';
const report = () => 'Dustline Lab\n' + Object.entries(runs).map(([k, r]) => NAME[k] + ': ' + r.fps + ' fps, ช้าสุด ' + r.low + ' fps, ' + r.w + 'x' + r.h + (r.tri ? ', ' + Math.round(r.tri / 1000) + 'k tri, ' + r.calls + ' draws' : '')).join('\n') + '\nจอ ' + innerWidth + 'x' + innerHeight + ' @' + devicePixelRatio + '\nชิป ' + lab.gpu() + '\n' + navigator.userAgent + (soft() ? '\nไม่ได้ใช้การ์ดจอ' : '') + (part ? '\n' + part : '') + (lab.err ? '\nERR ' + lab.err : '');
function panel(open) {
  const p = $('lb'); p.hidden = !open; if (!open) { if (G.state === 'paused') G.state = 'race'; return; } if (G.state === 'race' && !busy) { G.state = 'paused'; Audio2.silence && Audio2.silence(); }
  const have = Object.keys(runs).length; p.innerHTML = '<div><h1>Dustline Lab<small>หน้าทดสอบภาพแบบใหม่ (WebGL) · สนาม Midnight Touge · ไม่กระทบเงินหรือความคืบหน้าในเกมจริง</small></h1>' + (soft() ? '<p style="color:#ffd23f;border:2px solid #ffd23f;border-radius:5px;padding:9px 12px"><b>เบราว์เซอร์นี้ไม่ได้ใช้การ์ดจอ</b> ภาพแบบใหม่จะช้ามาก และเกมเดิมก็จะช้ากว่าที่ควร<br>ใน Chrome: ตั้งค่า → ระบบ → เปิด “ใช้การเร่งกราฟิกเมื่อพร้อมใช้งาน” แล้วเปิด Chrome ใหม่<br>ถ้าเปิดอยู่แล้ว ให้ดูว่าเครื่องลงไดรเวอร์การ์ดจอหรือยัง หรือกำลังรีโมตเข้าเครื่องอยู่</p>' : '') + (part ? '<p style="color:#ff8a5a">' + part + '</p>' : '') + (lab.err ? '<p style="color:#ff8a7a">วาดแบบใหม่ไม่ได้บนเครื่องนี้ กำลังใช้แบบเดิมแทน</p>' : '') +
    '<div><h2>ภาพ</h2>' + seg('level', lab.level, [['old', 'แบบเดิม'], ['low', 'เบา'], ['mid', 'กลาง'], ['high', 'สวย']]) + '</div><div><h2>อากาศ</h2>' + seg('wet', lab.wet ? 1 : 0, [[0, 'คืนฟ้าใส'], [1, 'คืนฝนตก']]) + '</div><div><h2>ใครขับ</h2>' + seg('bot', bot ? 1 : 0, [[1, 'บอทขับให้ดู'], [0, 'ขับเอง']]) + '</div><button class="bt go" data-k="play">' + (G.W && G.run && !G.attract ? 'เล่นต่อ' : 'เริ่ม') + '</button><button class="bt" data-k="test">วัดความลื่นทุกแบบ (ราว 1 นาที)</button>' +
    (have ? '<table><tr><th>ภาพ</th><th>เฉลี่ย</th><th>ช่วงช้าสุด</th></tr>' + Object.entries(runs).map(([k, r]) => '<tr><td>' + NAME[k] + '</td><td><b>' + r.fps + '</b> fps</td><td>' + r.low + ' fps</td></tr>').join('') + '</table><p>50 ขึ้นไปคือลื่น · 30–50 พอเล่นได้ · ต่ำกว่า 30 คือกระตุก</p><textarea readonly>' + report().replace(/</g, '&lt;') + '</textarea><button class="bt" data-k="copy">คัดลอกผลส่งให้ผู้พัฒนา</button>' : '') + '<button class="bt" data-k="again">เริ่มด่านใหม่</button><a class="bt" href="../">กลับไปเกมหลัก</a></div>';
}
const wait = (ms) => new Promise(r => setTimeout(r, ms));
function weather() { WXS.kind = lab.wet ? 'rain' : 'clear'; WXS.int = WXS.tgt = lab.wet ? 0.6 : 0; WXS.wet = lab.wet ? 0.7 : 0; if ('plan' in WXS) WXS.plan = null; }
async function start() {
  Save.d.set.ease = 'easy'; Save.d.set.wxChange = 0; Save.d.set.ghost = 0; Save.d.set.quali = 0; Save.d.car = 'kestrel'; Save.d.owned.kestrel = 1; Save.d.seen = Object.assign({}, Save.d.seen, { help: 1 }); Save.d.set.view = Save.d.set.view === '2d' ? 'chase' : 'chase';
  window.View3D_keep = 1; UI.startStage('jp3', 'race'); for (let i = 0; i < 400; i++) { await wait(50); if (G.W && G.W.stage.id === 'jp3' && !G.attract && G.run && G.state !== 'loading') break; } G.auto = bot ? 1 : 0; weather();
}
async function test() {
  busy = true; part = ''; stop = false; const keep = lab.level, kb = bot; runs = {}; bot = true; $('lb').hidden = true; const go = $('lb-go'); go.hidden = false;
  const live = async (ms) => { for (const t = performance.now(); performance.now() - t < ms && !stop;) { await wait(100); if (document.hidden) { stop = true; part = 'วัดไม่ครบ เพราะสลับไปหน้าอื่นระหว่างวัด'; } } }, L = ['old', 'low', 'mid', 'high'];
  for (const lv of L) {
    lab.level = lv; go.innerHTML = 'กำลังวัด ' + (L.indexOf(lv) + 1) + '/4: ' + NAME[lv] + '<br><small>อย่าสลับไปหน้าอื่น</small>'; await start(); if (G.run) G.run.count = Math.min(G.run.count, 0.05); await live(3000); if (stop) break;
    frames = []; last = 0; watch = true; await live(9000); watch = false; const f = frames.slice().sort((a, b) => b - a), n = f.length, sum = f.reduce((a, b) => a + b, 0); if (stop) break;
    const bad = f.slice(0, Math.max(1, Math.round(n * 0.05))), i = lab.info(), v = document.getElementById('v3d'), one = lv === 'old'; runs[lv] = { fps: n ? Math.round(n * 1000 / sum) : 0, low: n ? Math.round(1000 / (bad.reduce((a, b) => a + b, 0) / bad.length)) : 0, w: one ? v && v.width : i && i.w, h: one ? v && v.height : i && i.h, tri: one ? 0 : i && i.tri, calls: i && i.calls };
    if (lab.err) { part = 'หยุดวัด เพราะวาดแบบใหม่ไม่ได้'; break; } if (!one && runs[lv].fps < 12) { part = lv === 'high' ? '' : 'ข้ามระดับที่สูงกว่านี้ เพราะหนักเกินไปสำหรับเครื่องนี้'; break; }
  }
  go.hidden = true; lab.level = keep; bot = kb; busy = false; panel(true);
}
$('lb').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k, v = b.dataset.v; Audio2.init(); Audio2.click();
  if (k === 'level') { lab.level = v; lab.err = ''; panel(true); } else if (k === 'wet') { lab.wet = v === '1'; weather(); panel(true); } else if (k === 'bot') { bot = v === '1'; G.auto = bot ? 1 : 0; panel(true); } else if (k === 'play') { if (G.W && G.run && !G.attract) panel(false); else { $('lb').hidden = true; await start(); } } else if (k === 'again') { $('lb').hidden = true; await start(); } else if (k === 'test') test();
  else if (k === 'copy') { const t = report(); try { await navigator.clipboard.writeText(t); b.textContent = 'คัดลอกแล้ว'; } catch (x) { const a = $('lb').querySelector('textarea'); a.focus(); a.select(); try { document.execCommand('copy'); b.textContent = 'คัดลอกแล้ว'; } catch (y) { b.textContent = 'กดค้างที่ข้อความเพื่อคัดลอก'; } } }
});
$('lb-top').addEventListener('click', () => { if (!busy) { Audio2.click(); panel($('lb').hidden); } });
// at the end of the run, back to the panel instead of the results
const fin = UI.finish; UI.finish = (run) => { if (G.attract) return; G.notes = 0; setTimeout(() => { if (busy) start(); else { bot = !!G.auto; panel(true); } }, 1800); }; void fin;
const sh = UI.show; UI.show = (n, a) => { if (n === 'title') { panel(true); return; } sh(n, a); };
let shown = 0, cnt = 0, t0 = performance.now(); (function tick(now) { requestAnimationFrame(tick); if ($('ui').firstChild && G.attract && !busy) { $('ui').innerHTML = ''; panel(true); } $('lb-top').hidden = !!$('ui').firstChild; if (watch && last) frames.push(now - last); last = now; cnt++; if (now - t0 > 700) { const f = Math.round(cnt * 1000 / (now - t0)); cnt = 0; t0 = now; const i = lab.level !== 'old' && lab.info(); $('lb-top').innerHTML = '⚙ ' + NAME[lab.level] + ' · <b>' + f + '</b> fps' + (i && !G.attract ? ' · ' + Math.round(i.tri / 1000) + 'k' : ''); shown = f; } })(performance.now());
Save.store = () => { }; window.LabTest = { start, test, panel, report, get runs() { return runs; } };
setTimeout(() => { $('ui').innerHTML = ''; panel(true); }, 300);
