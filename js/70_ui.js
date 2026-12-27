'use strict';
// ==== 70_ui.js ====
// ---------- menus, HUD, input ----------
const UI = (() => {
  const $ = (id) => document.getElementById(id);
  const U = {};
  let screen = '', touchMode = false, results = null, curCountry = 0, garageIdx = 0, garageFrom = 'title', settingsFrom = 'title', guideFrom = 'settings', settingsTab = 'game', pendingImp = null, ang = 0, shopId = 'custom';
  let condT = 0, towerT = 0, noteIdx = 0, saidTo = -1, voiced = -1, noteKey = '', countT = 0, toastT = 0, deltaT = 0, surfT = 0, lastSurf = -1, mapBase = null, mapT = 0, lastStage = null, confirmReset = false;
  const keys = {}, tb = { left: 0, right: 0, brake: 0, gas: 0, hb: 0 };
  const set = () => Save.d.set;
  const fmtCr = (n) => Math.round(n).toLocaleString('en-GB');
  const ICON_BACK = '<svg viewBox="0 0 24 24"><path d="M15 4 6 12l9 8" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
  const ICON_FWD = '<svg viewBox="0 0 24 24"><path d="M9 4l9 8-9 8" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
  const flagBand = (id) => { const f = FLAGS[id]; let cols = f[0].slice(); if (f[2] != null && cols.length < 3) cols = cols.length === 1 ? [cols[0], f[2], cols[0]] : [cols[0], f[2], cols[1]]; return cols.map(c => '<i style="background:' + cssCol(c) + '"></i>').join(''); };
  const medalDot = (m) => '<span class="medal m' + (m || 0) + '"></span>';
  const SEV_COL = ['', '#ff5a5a', '#ff8a3c', '#ffd23f', '#b7e04a', '#5fd98a', '#8fe0e0'];
  const TOD_NAME = { day: 'Day', sunset: 'Sunset', dusk: 'Dusk', night: 'Night' }, WX_NAME = { clear: 'Clear', rain: 'Rain', snow: 'Snowfall', fog: 'Fog', sand: 'Sandstorm' };
  const kmOf = (len) => (len / 7.5 / 1000);

  // ----- stage mini maps -----
  const _mini = {};
  function miniOf(stage) {
    if (_mini[stage.id]) return _mini[stage.id];
    if (stage.raid) { const p = stage.pts.concat([stage.pts[0]]), pts = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of p) { pts.push(q[0], q[1]); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } return _mini[stage.id] = { pts, x0, y0, x1, y1, len: stage.lap * STEP, notes: 0 }; } /* a raid loop is too long to build just for a picture */
    const tr = stage.circuit ? buildCircuit(stage, 1).race : buildTrack(stage.script, stage.country.surf, stage.country.width), pts = [];
    for (let i = tr.startI; i <= tr.finishI; i += 4) pts.push(tr.x[i], tr.y[i]);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
    return _mini[stage.id] = { pts, x0, y0, x1, y1, len: tr.length, notes: tr.notes.length };
  }
  function drawMini(cv, stage, pad, lw) {
    const m = miniOf(stage), c = cv.getContext('2d'), W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    const sc = Math.min((W - pad * 2) / (m.x1 - m.x0 || 1), (H - pad * 2) / (m.y1 - m.y0 || 1));
    const ox = (W - (m.x1 - m.x0) * sc) / 2, oy = (H - (m.y1 - m.y0) * sc) / 2;
    c.lineJoin = c.lineCap = 'round';
    for (const [col, w] of [['rgba(0,0,0,.6)', lw + 3], ['#f3f0e6', lw]]) {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath();
      for (let i = 0; i < m.pts.length; i += 2) { const x = ox + (m.pts[i] - m.x0) * sc, y = oy + (m.pts[i + 1] - m.y0) * sc; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      c.stroke();
    }
    const dot = (i, col) => { c.fillStyle = col; c.beginPath(); c.arc(ox + (m.pts[i] - m.x0) * sc, oy + (m.pts[i + 1] - m.y0) * sc, lw * 1.5, 0, TAU); c.fill(); };
    dot(0, '#46d98a'); dot(m.pts.length - 2, '#ff5a5a');
    return { sc, ox, oy, m };
  }
  let styleTry = {}, styScroll = 0, styFire = 0;
  function drawCar(cv, id, paint, a) {
    const lk = lookOf(id, screen === 'style' ? styleTry : null); lk.fire = screen === 'style' && styFire > performance.now(); if (View3D.show(cv, id, paint, a, lk)) return; /* the smooth car on its turntable */
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height);
    const m = carModel(id, paint), x = cv.width / 2, y = cv.height * 0.66;
    c.globalAlpha = 0.3; drawStackShadowLive(c, m, x, y, a, 0); c.globalAlpha = 1;
    drawStackLive(c, m, x, y, a);
  }

  // ----- screens -----
  const cleanDesign = (d) => { const o = customDef(), n = (v) => clamp(+v || 0, 0, 1); if (CUSTOM_TPL[d.type]) o.type = d.type; o.L = n(d.L); o.W = n(d.W); o.H = n(d.H);
    if (['none', 'lip', 'wing', 'bigwing', 'rack'].includes(d.spoiler)) o.spoiler = d.spoiler; if (['side', 'band', 'center', 'split', 'twin'].includes(d.style)) o.style = d.style;
    o.body = (d.body | 0) % CUSTOM_COLS.length; o.acc = (d.acc | 0) % CUSTOM_COLS.length; o.name = String(d.name || '').replace(/[<>"&]/g, '').slice(0, 16); delete o.parts; return o; };
  const pickFile = (cb) => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = () => { const r = new FileReader(); r.onload = () => { let o = null; try { o = JSON.parse(r.result); } catch (e) { /* not ours */ } cb(o); }; if (f.files[0]) r.readAsText(f.files[0]); }; f.click(); };
  /* a save as one line of text, for copying to another computer: gzip then base64 where the browser can, plain JSON otherwise */
  const packText = async (obj) => {
    const txt = JSON.stringify(obj); if (!window.CompressionStream) return txt;
    const u8 = new Uint8Array(await new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return 'DR1:' + btoa(s);
  };
  const unpackText = async (str) => {
    try {
      let s = String(str).trim();
      if (s.startsWith('DR1:')) { const u8 = Uint8Array.from(atob(s.slice(4).replace(/\s+/g, '')), c => c.charCodeAt(0)); s = await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
      return JSON.parse(s);
    } catch (e) { return null; }
  };
  const savePack = () => { const gh = {}; for (const s of STAGES) { const g = Save.ghost(s.id); if (g) gh[s.id] = g; } return { app: 'dustline', kind: 'save', v: 1, at: Date.now(), save: Save.d, ghosts: gh }; };
  function textBox(text, onOk) { /* a box to copy the save out of, or to paste it into */
    const isTh = (set().lang || DEFAULT_LANG) === 'th', paste = !!onOk, wrap = document.createElement('div'), box = document.createElement('div'), title = document.createElement('p'), ta = document.createElement('textarea'), row = document.createElement('div'), ok = document.createElement('button'), close = document.createElement('button');
    wrap.id = 'sv-box'; box.className = 'bl-box'; row.className = 'bl-head'; ta.value = text; ta.readOnly = !paste; ta.spellcheck = false;
    title.textContent = paste ? (isTh ? 'วางข้อมูลเซฟที่คัดลอกมา (Ctrl+V) แล้วกดตกลง' : 'Paste the copied save data (Ctrl+V), then press OK') : (isTh ? 'ข้อมูลเซฟของคุณ เก็บข้อความนี้ทั้งหมดไว้ แล้วนำไปวางในเกมที่อีกเครื่อง' : 'Your save data. Keep all of this text and paste it into the game on the other computer');
    ok.textContent = paste ? (isTh ? 'ตกลง' : 'OK') : (isTh ? 'คัดลอก' : 'Copy'); close.textContent = isTh ? 'ปิด' : 'Close';
    const copy = () => { ta.select(); const done = () => toast('Copied'), no = () => { let did = false; try { did = document.execCommand('copy'); } catch (e) { /* by hand then */ } toast(did ? 'Copied' : 'Press Ctrl+C to copy'); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, no); else no(); };
    ok.addEventListener('click', () => { if (paste) { const v = ta.value; wrap.remove(); onOk(v); } else copy(); });
    close.addEventListener('click', () => wrap.remove());
    wrap.addEventListener('keydown', (e) => e.stopPropagation()); /* typing here must not drive the car or close menus */
    row.append(close, ok); box.append(title, ta, row); wrap.appendChild(box); $('stage').appendChild(wrap);
    ta.focus(); if (!paste) ta.select();
  }
  function notice(ok, head, body) { /* the result of a save: stays up until it is closed */
    const old = $('sv-box'); if (old) old.remove();
    const wrap = document.createElement('div'), box = document.createElement('div'), h = document.createElement('p'), t = document.createElement('p'), row = document.createElement('div'), close = document.createElement('button');
    wrap.id = 'sv-box'; box.className = 'bl-box'; row.className = 'bl-head'; h.className = ok ? 'sv-ok' : 'sv-no'; h.textContent = head; t.textContent = body; close.textContent = (set().lang || DEFAULT_LANG) === 'th' ? 'ตกลง' : 'OK';
    close.addEventListener('click', () => wrap.remove()); row.append(close); box.append(h, t, row); wrap.appendChild(box); $('stage').appendChild(wrap); close.focus();
  }
  const shareFile = (name, obj) => { /* phones: the share sheet; computers: a "save as" window where the browser has one, otherwise a download. The player is always told what happened */
    const txt = JSON.stringify(obj), file = new File([txt], name, { type: 'application/json' }), th = (set().lang || DEFAULT_LANG) === 'th';
    const saved = (where) => notice(true, th ? '✔ บันทึกแล้ว' : '✔ Saved', name + '\n' + where);
    const cancelled = () => notice(false, th ? 'ยังไม่ได้บันทึก' : 'Not saved', th ? 'คุณยกเลิกการบันทึก' : 'You cancelled the save');
    const failed = () => { textBox(txt); const p = $('sv-box') && $('sv-box').querySelector('p'); if (p) p.textContent = th ? '✖ บันทึกไฟล์ไม่สำเร็จ คัดลอกข้อความนี้ไปเก็บแทนได้' : '✖ The file was not saved. Copy this text and keep it instead'; };
    const stopped = (e) => /abort|cancel|denied|declin/i.test(String(e && (e.name + ' ' + e.code + ' ' + e.message) || ''));
    const download = () => {
      if (window.claude && window.claude.use) { /* inside Claude the viewer confirms each save */
        window.claude.use('downloads').then(dl => dl ? dl.save({ filename: name, data: txt }).then(() => saved(th ? 'ดูในโฟลเดอร์ดาวน์โหลด' : 'Look in your Downloads folder'), (e) => stopped(e) ? cancelled() : failed()) : failed()).catch(failed); return;
      }
      try {
        const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        notice(true, th ? 'ส่งให้เบราว์เซอร์ดาวน์โหลดแล้ว' : 'Sent to the browser to download', name + '\n' + (th ? 'ปกติอยู่ในโฟลเดอร์ Downloads (บน PC กด Ctrl+J เพื่อดู) ถ้าไม่มีไฟล์ ให้ใช้ปุ่มคัดลอกข้อมูล' : 'It is normally in your Downloads folder (Ctrl+J on a computer). If it is not there, use Copy data'));
      } catch (e) { failed(); }
    };
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches) {
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: name }).then(() => saved(th ? 'ส่งต่อไปยังแอปที่คุณเลือกแล้ว' : 'Passed to the app you chose'), (e) => e && e.name === 'AbortError' ? cancelled() : download()); return; } } catch (e) { /* download instead */ }
    } else if (window.showSaveFilePicker && !(window.claude && window.claude.use)) {
      showSaveFilePicker({ suggestedName: name, types: [{ description: 'Dustline', accept: { 'application/json': ['.json'] } }] })
        .then(async (h) => { try { const w = await h.createWritable(); await w.write(txt); await w.close(); notice(true, th ? '✔ บันทึกแล้ว' : '✔ Saved', h.name + '\n' + (th ? 'อยู่ในโฟลเดอร์ที่คุณเลือก' : 'In the folder you chose')); } catch (e) { failed(); } }, (e) => e && e.name === 'AbortError' ? cancelled() : download()); return;
    }
    download();
  };
  function fxResults() { /* rows slide in, places move to where they now stand, medals pop and the winnings count up */
    const sec = $('ui').querySelector('.screen'); if (!sec) return; sec.classList.add('fx');
    sec.querySelectorAll('.board tr').forEach((tr, i) => { tr.style.setProperty('--i', i); const w = +tr.dataset.was, p = +tr.dataset.pos;
      if (w && p && w !== p && tr.animate) tr.animate([{ transform: 'translateY(' + (w - p) * tr.offsetHeight + 'px)', background: 'rgba(255,90,31,.3)' }, { transform: 'none', background: 'transparent' }], { duration: 1000, delay: 750, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); });
    const wk = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT), nodes = [];
    while (wk.nextNode()) { const n = wk.currentNode, v = n.nodeValue.trim(); if (/^\+?(\d{1,3}(,\d{3})+|\d{3,})$/.test(v) && n.parentElement.closest('.pay,.chip,.credits')) nodes.push([n, v]); }
    nodes.forEach(([n, v]) => { const plus = v[0] === '+', to = +v.replace(/[^\d]/g, ''), t0 = performance.now(), D = 1100;
      const step = () => { const k = Math.min(1, (performance.now() - t0 - 300) / D), e = k < 0 ? 0 : 1 - Math.pow(1 - k, 3); n.nodeValue = n.nodeValue.replace(/\+?[\d,]+/, (plus ? '+' : '') + fmtCr(Math.round(to * e))); if (k < 1 && n.isConnected) requestAnimationFrame(step); };
      step(); });
  }
  let tabTurn = false, perfNow = '';
  function show(name, arg) {
    const old = name && name === screen && arg === undefined && !tabTurn ? document.querySelector('#ui .scroll') : null, keepY = old ? old.scrollTop : 0; tabTurn = false; /* the same page drawn again after a choice: stay where the reader was */
    screen = name;
    const ui = $('ui');
    $('hud').hidden = !(name === '' || name === 'pause');
    if (name === '') { ui.innerHTML = ''; return; }
    if (G.W && !G.attract && G.state !== 'loading' && name !== 'pause' && name !== 'results' && name !== 'cresults' && name !== 'dresults' && name !== 'quali' && name !== 'dnf' && name !== 'tyres' && name !== 'rday' && name !== 'escover' && name !== 'tgend' && !(name === 'guide' && guideFrom === 'pause') && !(name === 'settings' && (arg === 'pause' || (!arg && settingsFrom === 'pause')))) toAttract();
    if (toastT > 0.05 && name !== 'pause') toastT = 0.05;
    ui.innerHTML = SCREENS[name](arg);
    if (AFTER[name]) AFTER[name](arg);
    const sc = ui.querySelector('.scroll'); if (sc && keepY) sc.scrollTop = keepY; U.list = !!sc; G.still = 0;
    if (['results', 'cresults', 'rday', 'dresults'].includes(name) && arg && arg.missions && arg.missions.length) { const w = ui.querySelector('.wrap'); if (w) w.insertAdjacentHTML('afterbegin', arg.missions.map(m => '<div class="news mwon"><span>Mission complete</span> <b>' + m.name + '</b> <span>+' + fmtCr(m.cr) + ' CR</span>' + (m.part ? ' <span>Free upgrade:</span> <b>' + m.part + '</b>' : '') + (m.special ? ' <span>Special part:</span> <b>' + m.special + '</b>' : '') + '</div>').join('')); }
    if (['results', 'cresults', 'rday', 'quali', 'champ', 'dresults'].includes(name)) fxResults();
    const first = ui.querySelector('.btn.go') || ui.querySelector('button');
    if (first && !touchMode) first.focus({ preventScroll: true });
    Audio2.music(name !== 'pause' && name !== 'tyres' && !(name === 'guide' && guideFrom === 'pause'));
  }
  const bar = (title, back, extra) => '<div class="bar"><button class="back" data-a="' + back + '" aria-label="Back">' + ICON_BACK + '</button><h2>' + title + '</h2>' + (extra || '<div class="credits num">' + fmtCr(Save.d.credits) + '<small>CR</small></div>') + '</div>';
  const boardRows = (rows, timeFmt) => '<table class="board"><tbody>' + rows.map(r => '<tr class="' + (r.you ? 'you' : '') + '" data-pos="' + r.pos + '"' + (r.was ? ' data-was="' + r.was + '"' : '') + '><td>' + r.pos + '</td><td>' + (r.flag ? '<span class="fl">' + flagBand(r.flag) + '</span>' : '<span class="fl"><i style="background:#15171c"></i></span>') + r.name + '</td>' + timeFmt(r) + '</tr>').join('') + '</tbody></table>';
  const timeCells = (r) => '<td class="t">' + fmtTime(r.t) + '</td><td class="g">' + (r.gap > 0 ? '+' + r.gap.toFixed(2) : '') + '</td>';

  const escPaid = (p) => !p ? '' : '<p class="esc-pay"><span class="chip gold">+' + fmtCr(p.cr) + ' CR</span></p>' + p.missions.map(m => '<p class="esc-pay"><b>Mission complete</b> <span>' + m.name + '</span> <span class="chip gold">+' + fmtCr(m.cr) + ' CR</span></p>').join('');
  const SCREENS = {
    title() {
      const ns = nextStage(), mc = medalCount(), drove = Object.keys(Save.d.best).length;
      return '<section class="screen clear" id="s-title"><div class="logo"><h1>Dustline</h1><div class="dust"><i></i><i></i><i></i><i></i><span class="plate">LEGENDS</span></div><b class="vtag">v' + VERSION + '</b>' +
        '<p>Ten countries, thirty stages, thirteen circuits, seven Rally Raid loops, five special modes and twelve cars, plus the ones you build.</p></div>' +
        '<div class="tmenu"><button class="btn go" data-a="drive" data-v="' + ns.id + '">' + (drove ? 'Continue' : 'Start rally') + '<small>SS' + (ns.si + 1) + ' ' + ns.name + ' · ' + ns.country.name + '</small></button>' +
        '<div class="row"><button class="btn sm" data-a="rallies">Rallies</button><button class="btn sm" data-a="circuits">Circuits</button><button class="btn sm" data-a="raid">Rally Raid</button><button class="btn sm" data-a="special">Special modes</button><button class="btn sm" data-a="missions">Missions</button><button class="btn sm" data-a="garage">Garage</button><button class="btn sm" data-a="settings">Settings</button><button class="btn sm" data-a="lang">' + ((set().lang || DEFAULT_LANG) === 'th' ? 'English' : 'ภาษาไทย') + '</button></div>' +
        '<div class="ver"><span>A family remix of Dustline Rally</span></div><div class="tstat"><span><b>' + drove + '</b>/' + STAGES.length + ' stages</span><span><b>' + mc.n + '</b> medals</span><span><b>' + fmtCr(Save.d.credits) + '</b> credits</span>' + (Save.ok ? '' : '<span style="color:var(--bad)">This browser is blocking saves</span>') + '</div></div></section>';
    },
    special() { // everything that is not a plain race against the clock or the field
      const e = Save.d.esc || {}, t = Save.d.touge || {}, n = (k) => ESC_LV.filter(l => e[k + l.id] && e[k + l.id].n).length, tw = [0, 1, 2].filter(i => t[i] || t['r' + i]).length, dr = Object.values(Save.d.drift || {}).filter(q => q.medal).length, sp = Object.values(Save.d.speedway || {}).filter(q => +q > 0), O = Escape.word;
      const card = (a, v, ico, name, tag, st) => '<button class="panel spc" data-a="' + a + '" data-v="' + v + '"><i style="background:' + ico + '"></i><span><b>' + name + '</b><em>' + tag + '</em></span><small>' + st + '</small></button>', lv = (k) => k ? O('Won ' + k + '/3', 'ชนะ ' + k + '/3 ระดับ') : O('New', 'ยังไม่เคยชนะ');
      return '<section class="screen">' + bar('Special modes', 'title') + '<div class="scroll"><div class="wrap spcs">' +
        card('escst', 'tg1', 'linear-gradient(160deg,#16307a 45%,#f6f8ff 46% 54%,#2f5a3c 55%)', O('Tandem drift', 'ดริฟท์คู่'), O('Two cars down a mountain pass at night', 'แข่งลงเขาตอนกลางคืน สองคัน ถนนเส้นเดียว'), lv(tw)) +
        card('escst', 'esc1', 'linear-gradient(180deg,#3a1210 35%,#ff6a1e 60%,#ffd23f)', O('Eruption', 'ภูเขาไฟระเบิด'), O('Outrun the lava with seven other cars', 'หนีลาวาพร้อมรถอีก 7 คัน'), lv(n(''))) +
        card('escst', 'esc2', 'linear-gradient(180deg,#9fc4ea 40%,#ffffff 41%)', O('Relief convoy', 'ขบวนรถกู้ภัย'), O('Four trucks, an avalanche, people to pick up', 'รถบรรทุก 4 คัน รับคนหนีหิมะถล่ม'), lv(n('snow-'))) +
        card('driftlist', '', 'repeating-linear-gradient(115deg,#22252e 0 10px,#e8ecf2 10px 14px)', O('Drift contest', 'แข่งดริฟต์'), O('Two laps alone, scored on style', 'สองรอบ เก็บแต้มจากความสวย'), O(dr + ' medals', dr + ' เหรียญ')) +
        card('speedway', '', 'linear-gradient(180deg,#5aa0e0 40%,#3a3d46 41% 70%,#f2c21a 71% 76%,#3a3d46 77%)', 'Dustline 500', O('Pack racing on the banked oval', 'แข่งเป็นกลุ่มบนวงรีเอียง'), sp.length ? O('Best P', 'ดีสุดอันดับ ') + Math.min(...sp) : O('New', 'ยังไม่เคยแข่ง')) + '</div></div></section>';
    },
    driftlist() {
      const book = Save.d.drift || {};
      return '<section class="screen">' + bar('Drift contest', 'special') + '<div class="scroll"><div class="set"><p class="note">Two laps alone. Slide at an angle to score, hold it to multiply up to 5×. Hit something and the chain is lost. Tap the handbrake to start a slide. Rear-drive cars slide best.</p>' +
        '<button class="panel carpick" data-a="garage" data-v="driftlist"><canvas width="64" height="48" id="pickcar"></canvas><div style="text-align:left;flex:1"><b>' + CAR_BY_ID[Save.d.car].name + '</b><span>Change car or paint</span></div></button></div><div class="wrap stages circ">' +
        driftCircuits().map(c => { const b = book[c.id], t = driftTarget(c.id); return '<div class="panel stg"><canvas width="152" height="152" data-mini="' + c.id + '"></canvas><div class="mid"><span class="pix ss">' + c.country.name + '</span><b>' + c.name + '</b><div class="best num">' + (b ? medalDot(b.medal) + grp(b.score) : '<span style="color:var(--mute)">Not driven</span>') + '</div><div class="tg num"><span>' + medalDot(3) + ' ' + grp(t[2]) + '</span><span>' + medalDot(2) + ' ' + grp(t[1]) + '</span><span>' + medalDot(1) + ' ' + grp(t[0]) + '</span></div></div><button class="btn go sm" data-a="drift" data-v="' + c.id + '">Drift</button></div>'; }).join('') + '</div></div></section>';
    },
    dresults(o) {
      const st = G.W.stage;
      return '<section class="screen">' + bar('Drift over', 'driftlist') + '<div class="scroll"><div class="wrap"><div class="plate rtime"><span class="pix">' + st.name + '</span><div class="big">' + grp(o.score) + '</div><div class="sub">' + (o.medal ? '<span class="chip ' + ['', 'bronze', 'silver', 'gold'][o.medal] + '">' + MEDAL_NAMES[o.medal] + ' medal</span>' : '<span class="chip">No medal</span>') + (o.newBest ? '<span class="chip good">New best</span>' : '') + '<span class="chip gold">+' + fmtCr(o.credits) + ' CR</span></div></div>' +
        '<p class="note"><span>Longest chain</span> <b>' + grp(o.best) + '</b></p><div class="acts"><button class="btn go" data-a="drift" data-v="' + st.id + '">Drift again</button><button class="btn" data-a="driftlist">Drift contest</button></div><div class="panel side"><h3>Scores</h3>' + boardRows(o.rows, r => '<td class="t">' + grp(r.pts) + '</td>') + '</div></div></div></section>';
    },
    missions() {
      const done = Save.d.missions || {}, have = Object.keys(SPECIALS).filter(missionSpecial).length, n = MISSIONS.filter(m => done[m.id]).length;
      return '<section class="screen">' + bar('Missions', 'title') + '<div class="scroll"><div class="set"><p class="note">' + n + ' / ' + MISSIONS.length + '</p><div class="panel opt spl"><div><b>Special parts</b><span>Not for sale. Fitted to all your cars once won</span></div>' + Object.keys(SPECIALS).map(k => '<p class="' + (missionSpecial(k) ? 'got' : '') + '"><b>' + SPECIALS[k].name + '</b> <span>' + SPECIALS[k].tag + '</span></p>').join('') + '</div>' + MISSIONS.map(m => { const r = missionReward(m); return '<div class="panel opt mis' + (done[m.id] ? ' done' : '') + '"><div><b>' + m.name + '</b><span>' + m.tag + '</span></div><div class="rw"><b>+' + fmtCr(r.cr) + ' CR</b>' + (r.part ? '<span><span>' + r.part + '</span> +1</span>' : '') + (m.sp ? '<span class="chip gold">' + SPECIALS[m.sp].name + '</span>' : '') + (done[m.id] ? '<span class="chip good">Done</span>' : '') + '</div></div>'; }).join('') + '<p class="note">Free upgrades go on the car that completes the mission.</p></div></div></section>';
    },
    rallies() {
      const sb = seasonBoard();
      let h = '<section class="screen">' + bar('Championship', 'title') + '<div class="scroll"><div class="wrap"><div class="rgrid">';
      COUNTRIES.forEach((c, ci) => {
        const open = unlocked(ci), pos = rallyPos(c), b = Save.d.best;
        h += '<button class="plate rally' + (open ? '' : ' locked') + '" data-a="' + (open ? 'rally' : 'locked') + '" data-v="' + ci + '"><div class="band">' + flagBand(c.id) + '</div><div class="in"><div class="no">' + (ci + 1) + '</div><div class="nm"><b>' + c.name + '</b><span>' + (c.bonus ? 'Bonus · ' : '') + c.rally + ' · ' + SURFS[SURF[c.surf]].name + '</span></div>' +
          '<div class="rt">' + (open ? '<div class="dots">' + c.stages.map(s => '<i class="m' + (b[s.id] ? (b[s.id].medal || 0) : '') + '"></i>').join('') + '</div><div class="pos">' + (pos ? 'P' + pos : c.stages.filter(s => b[s.id]).length + '/3') + '</div>' : '<div class="pos">Top ' + UNLOCK_POS + ' in ' + COUNTRIES[ci - 1].name + '</div>') + '</div></div></button>';
      });
      h += '</div><div class="panel side"><h3>Season standings' + (sb.rallies ? ' after ' + sb.rallies + ' of 7 rallies' : '') + '</h3>' +
        (sb.rallies ? boardRows(sb.rows, r => '<td class="t">' + r.pts + ' pts</td>') : '<p class="note">Finish all three stages of a rally to score points. A top-' + UNLOCK_POS + ' result opens the next country.</p>') + '</div></div></div></section>';
      return h;
    },
    circuits() {
      const diff = set().diff == null ? 1 : set().diff, best = Save.d.circ || {};
      let h = '<section class="screen">' + bar('Circuits', 'title') + '<div class="scroll"><div class="set circ-top"><div class="panel opt"><div><b>Rivals</b><span>Three cars, ' + (set().laps || 3) + ' laps</span></div><div class="seg">' + ['Easy', 'Normal', 'Hard'].map((n, i) => '<button data-a="diff" data-v="' + i + '" class="' + (diff === i ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>' +
        '<div class="panel opt"><div><b>Laps</b><span>More laps: fuel and tyres run out, so you stop at the pits</span></div><div class="seg">' + [3, 5, 7].map(n => '<button data-a="laps" data-v="' + n + '" class="' + ((set().laps || 3) === n ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>' +
        '<button class="panel carpick" data-a="garage" data-v="circuits"><canvas width="64" height="48" id="pickcar"></canvas><div style="text-align:left;flex:1"><b>' + CAR_BY_ID[Save.d.car].name + '</b><span>Change car or paint</span></div></button></div><div class="wrap stages circ" style="margin-top:12px">';
      const cupCard = (k, title, sub) => { const cup = Save.d[k], on = cup && !cup.done && cup.i > 0; return '<div class="panel stg" style="grid-column:1/-1"><div class="mid"><b>' + title + '</b><div class="best num">' + (on ? '<span>Race ' + (cup.i + 1) + ' of ' + CUPS[k].length + '</span> · <span>' + (cup.pts.You || 0) + ' pts</span>' : '<span>' + sub + '</span>') + '</div></div>' + (on ? '<button class="btn sm" data-a="cupreset" data-v="' + k + '">Start over</button>' : '') + '<button class="btn go sm" data-a="cup" data-v="' + k + '">' + (on ? 'Next race' : 'Start cup') + '</button></div>'; };
      const card = (c) => { const b = best[c.id + ((set().laps || 3) === 3 ? '' : 'x' + set().laps)]; return '<div class="panel stg"><canvas width="152" height="152" data-mini="' + c.id + '"></canvas><div class="mid"><span class="pix ss">' + c.country.name + '</span><b>' + c.name + '</b><div class="meta">' + c.blurb + '</div><div class="best num">' + (b ? 'P' + b.pos + ' · ' + fmtTime(b.t) : '<span style="color:var(--mute)">Not raced</span>') + '</div></div><button class="btn go sm" data-a="drive" data-v="' + c.id + '">Race</button></div>'; };
      h += cupCard('cup', 'Circuit Cup', 'Five races, points at every finish') + CUPS.cup.map(card).join('') + cupCard('gp', 'Grand Prix', 'Eight big circuits, a bigger prize') + CUPS.gp.map(card).join('');
      return h + '</div></div></section>';
    },
    tyres() { // before the start: the forecast, and which tyres to fit
      const st = G.W.stage, adv = tyreAdvice(G.W), now = WXS.int > 0.5 ? WXS.kind : (WXS.kind === 'fog' ? 'fog' : 'clear');
      const later = WXS.fc ? { rain: 'Rain later', snow: 'Snow later', sand: 'Sandstorm later', fog: 'Fog later', clear: 'Clearing later' }[WXS.fcTo] : 'No change expected';
      const tip = '<p class="wxl" style="color:var(--hot)">Tap a tyre to start</p>';
      const TY = [['dry', st.gp ? 'Dry tyres' : 'Road tyres', 'Fastest on a dry road. Slides in the wet'], ...(st.gp ? [] : [['gravel', 'Gravel tyres', 'Bite on gravel and dirt'], ['sand', 'Sand tyres', 'Float over sand. Poor on tarmac'], ['mud', 'Mud tyres', 'Deep tread for mud. Poor on tarmac']]), ['wet', 'Wet tyres', 'Grip in the rain. Wear fast when dry'], ['snow', 'Snow tyres', 'Studs for snow and ice. Slow on tarmac']];
      const pl = G.run.plan, cseg = (k) => '<div class="seg">' + [['S', 'Soft (S)'], ['M', 'Medium (M)'], ['H', 'Hard (H)']].map(o => '<button data-a="gpc" data-k="' + k + '" data-v="' + o[0] + '" class="cmp' + o[0] + (pl && pl[k] === o[0] ? ' on' : '') + '">' + o[1] + '</button>').join('') + '</div>';
      const mix = st.gp ? '' : '<p class="wxl">' + mixHtml(G.W) + '</p>';
      const gpH = st.gp && pl ? '<div class="gpst"><p class="wxl"><span>Start on</span></p>' + cseg('start') + '<p class="wxl"><span>At the stop</span></p>' + cseg('next') + '<p class="note">' + (LAPS >= 5 ? 'Rule: use two different dry compounds, or +20 s' : 'Short race: no tyre rule') + '</p><p class="note">Soft: fastest, wears quickly. Medium: in between. Hard: slower, lasts</p></div>' : '';
      return '<section class="screen"><div class="panel dlg tyd"><span class="pix" style="color:var(--hot)">' + (st.circuit ? '' : 'SS' + (st.si + 1) + ' ') + st.name + '</span><h2>Tyres</h2>' + mix + gpH +
        '<p class="wxl"><span>Now</span> <b>' + WX_NAME[now] + '</b></p><p class="wxl"><span>Forecast</span> ' + (WXS.fc ? '<b>' + WXS.fc + '%</b> ' : '') + '<span>' + later + '</span></p>' + tip +
        TY.map(t => '<button class="btn tyb' + (t[0] === adv ? ' go' : '') + '" data-a="tyre" data-v="' + t[0] + '"><b>' + t[1] + '</b>' + (t[0] === adv ? ' <em>Recommended</em>' : '') + '<small>' + t[2] + '</small></button>').join('') + '</div></section>';
    },
    raid() {
      const R = Save.d.raid, on = R && !R.done, car = CAR_BY_ID[Save.d.car], okCar = RAID_CARS.includes(car.id);
      let h = '<section class="screen">' + bar('Rally Raid', 'title') + '<div class="scroll"><div class="wrap"><div class="cols"><div class="stages circ">';
      RAID.forEach((c, i) => { const dd = R && R.days[i];
        h += '<div class="panel stg"><canvas width="152" height="152" data-mini="' + c.id + '"></canvas><div class="mid"><span class="pix ss">Day ' + (i + 1) + ' · ' + kmOf(c.lap * STEP).toFixed(1) + ' km</span><b>' + c.name + '</b><div class="meta"><span class="fl">' + flagBand(c.flag) + '</span> <span>' + c.cname + '</span> · <span>' + c.climName + '</span></div><div class="meta">' + c.blurb + '</div>' +
          '<div class="best num">' + (dd ? 'P' + dd.pos + ' · ' + fmtTime(dd.t) : '<span style="color:var(--mute)">Not raced</span>') + '</div>' + (Save.d.rstat && Save.d.rstat.days[c.id] ? '<div class="best num"><span>Best</span> ' + fmtTime(Save.d.rstat.days[c.id]) + '</div>' : '') + '</div></div>'; });
      h += '</div><div style="display:flex;flex-direction:column;gap:10px"><div class="panel side"><h3>Rally Raid</h3><p class="note">Seven days, seven countries. One long loop a day against three rivals. The times add up.</p>';
      if (on) h += '<h3>Day ' + (R.day + 1) + ' of 7</h3>' + boardRows(raidTable(R), r => '<td class="t">' + fmtTime(r.t) + '</td>') + '<div class="acts"><button class="btn go" data-a="raidgo">Start day ' + (R.day + 1) + '</button><button class="btn sm" data-a="raidquit">Retire</button></div>';
      else h += (R && R.done ? '<p class="note">Last raid: P' + R.place + '</p>' : '') + '<p class="note"><span>Entry fee</span> <b>' + fmtCr(RAID_FEE) + ' CR</b></p><p class="note"><span>Prize for the win</span> <b>' + fmtCr(RAID_PRIZE[0]) + ' CR</b></p>' +
        (!okCar ? '<p class="note" style="color:var(--bad)">Raid cars only: ' + RAID_CARS.map(id => CAR_BY_ID[id].name).join(', ') + '</p>' : Save.d.credits < RAID_FEE ? '<p class="note" style="color:var(--bad)">Not enough credits</p>' : '<button class="btn go" data-a="raidgo">Enter the raid</button>');
      { const S = Save.d.rstat; if (S && S.runs) h += '<p class="note"><span>Raids</span> <b>' + S.runs + '</b> · <span>Wins</span> <b>' + S.wins + '</b> · <span>Podiums</span> <b>' + S.pods + '</b></p><p class="note"><span>Best total</span> <b>' + fmtTime(S.best) + '</b></p>'; }
      h += '<p class="note">Engine upgrades count up to level 3</p><p class="note">Two refuel stops a day: fuel, tyres and nitro. The mechanic can come out anywhere, but it costs time.</p></div>' +
        '<button class="panel carpick" data-a="garage" data-v="raid"><canvas width="64" height="48" id="pickcar"></canvas><div style="text-align:left;flex:1"><b>' + car.name + '</b><span>' + (okCar ? 'Change car or paint' : 'Choose a raid car') + '</span></div></button></div></div></div></div></section>';
      return h;
    },
    rday(o) {
      const st = G.W.stage, R = Save.d.raid, c = (R && R.cond) || { tyre: 1, susp: 1 }, pc = (v) => Math.round(v * 100) + '%';
      const head = '<div class="plate rtime"><span class="pix">Day ' + o.day + ' · ' + st.name + '</span><div class="big">P' + o.pos + '</div><div class="sub"><span class="chip">' + fmtTime(o.t) + '</span>' + (o.dnf ? '<span class="chip">Out of fuel: +10 min</span>' : '') + (o.done && o.prize ? '<span class="chip gold">+' + fmtCr(o.prize) + ' CR</span>' : '') + (o.dayBest ? '<span class="chip good">Best time</span>' : '') + (o.totBest ? '<span class="chip good">Best total</span>' : '') + '</div></div>';
      const acts = o.done ? '<div class="acts"><button class="btn go" data-a="raid">Back</button></div>' :
        '<div class="panel side"><h3>Bivouac</h3><p class="note"><span>Tyres</span> ' + pc(c.tyre) + ' · <span>Suspension</span> ' + pc(c.susp) + '</p><button class="btn go tyb" data-a="rnext" data-v="1"><b>Full service</b><small>Repairs everything. Adds 18 s to your total</small></button><button class="btn tyb" data-a="rnext" data-v="0"><b>Keep going as you are</b><small>Saves the time, keeps the wear</small></button></div>';
      return '<section class="screen">' + bar(o.done ? 'Rally Raid over' : 'Day over', 'raid') + '<div class="scroll"><div class="wrap">' + head + acts + '<div class="panel side"><h3>Day results</h3>' + boardRows(o.rows, r => '<td class="t">' + fmtTime(r.t) + '</td>') + '</div><div class="panel side"><h3>Overall</h3>' + boardRows(o.table, r => '<td class="t">' + fmtTime(r.t) + '</td>') + '</div></div></div></section>';
    },
    guide() { /* how the newer systems work, from the pause menu or the settings */
      const G2 = [['Car condition', ['Four gauges under the nitro bar: engine heat, tyres, suspension and fuel.', 'Green is fine, yellow is half gone, red and flashing is trouble.', 'Smoke means the engine is too hot. A car that leans or shakes has broken suspension.', 'Out of fuel means out of the race.']], ['Service stops', ['Stop inside the yellow box and the crew starts work. Long boxes have four bays.', 'A full service takes 18 seconds and fixes everything. A raid refuel stop takes 12 seconds: fuel, tyres and nitro.', 'The yellow squares on the mini map show where the stops are.']], ['Nitro', ['Use nitro on a straight for a burst of speed.', 'Holding it too long overheats the engine, and it loses power until it cools.', 'A bigger nitro tank is an upgrade in the garage. A service fills it again.']], ['Weather and tyres', ['Rain, snow or a sandstorm can arrive mid-race. The forecast before the start gives the odds.', 'Pick tyres for the ground: road, gravel, sand, mud or snow. Wet tyres are for rain on a hard road.', 'The screen before the start shows what the road is made of and marks the best tyre.', 'The wrong tyres slide more. The crew fits the right ones at a service.']], ['Watching the bot', ['The Auto button lets the bot play. Messages say what it buys, upgrades, races and fits.', 'The Bot log button lists everything it has done.', 'The lit keys or buttons show what it is pressing. A turn button that is partly filled means a gentle turn.']], ['Rally Raid', ['Seven days in a row. Your times add up.', 'Two refuel stops a day. If the fuel will not reach the next one, pause and call the mechanic: the further from a stop, the longer it takes.', 'Between days choose a full service, which adds 18 seconds, or keep going with the wear.', 'Progress saves after every day and at each refuel stop.']]];
      return '<section class="screen">' + bar('How to play', 'guideback', '<span></span>') + '<div class="scroll"><div class="wrap">' + G2.map(s => '<div class="panel side"><h3>' + s[0] + '</h3>' + s[1].map(r => '<p class="note">' + r + '</p>').join('') + '</div>').join('') + '</div></div></section>';
    },
    shop() { /* the workshop: buy the parts in turn, shape and paint the body */
      const id = shopId, D = Save.d[id] || (Save.d[id] = customDef()), sp = CAR_BY_ID[id], n = customDone(id), t = tunedSpec(id);
      const seg = (k, opts) => '<div class="seg">' + opts.map(o => '<button data-a="cset" data-k="' + k + '" data-v="' + o[0] + '" class="' + (String(D[k]) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>';
      const sl = (k, label) => '<div class="panel opt"><div><b>' + label + '</b></div><input type="range" min="0" max="100" value="' + Math.round(D[k] * 100) + '" data-ck="' + k + '" aria-label="' + label + '"></div>';
      const sw = (k) => '<div class="sw">' + CUSTOM_COLS.map((c, i) => '<button class="swatch' + (D[k] === i ? ' on' : '') + '" data-a="cset" data-k="' + k + '" data-v="' + i + '" aria-label="Colour ' + (i + 1) + '" style="background:' + cssCol(c) + '"></button>').join('') + '</div>';
      let h = '<section class="screen">' + bar('Workshop', 'gback') + '<div class="scroll"><div class="wrap shop"><div class="gar"><div class="tcol"><div class="turn"><canvas id="turn" width="96" height="72"></canvas></div><div class="dims" id="cdims">' + dimsHTML(t) + '</div></div><div class="ginfo"><span class="pix" style="color:var(--hot)">' + (n >= 5 ? 'Ready to drive' : n + ' / 5 parts') + '</span> <span class="pst">Slot ' + slotNo(id) + '</span><h3>' + sp.name + '</h3><p>' + (n >= 5 ? 'All five parts are in. It drives!' : 'Buy the parts one by one. The car drives once all five are in.') + '</p>' +
        '<div id="cstats">' + statRows(id, t) + fitHTML(id, t) + '</div>' +
        (n >= 5 ? '<div class="acts"><button class="btn go" data-a="cdrive"' + (Save.d.car === id ? ' disabled' : '') + '>' + (Save.d.car === id ? 'Your car' : 'Drive this car') + '</button></div>' : '') + '</div></div>';
      h += '<div class="set" style="margin-top:12px">' + CUSTOM_PARTS.map((p, i) => { const has = D.parts[p[0]], next = !has && i === n; return '<div class="panel opt"><div><b>' + p[1] + '</b><span>' + (has ? 'Installed' : fmtCr(p[2]) + ' CR') + '</span></div>' + (has ? '<span class="pst">OK</span>' : '<button class="btn sm' + (next ? ' go' : '') + '" data-a="cpart" data-v="' + p[0] + '"' + (next && Save.d.credits >= p[2] ? '' : ' disabled') + '>Buy</button>') + '</div>'; }).join('') +
        '<div class="panel opt col"><div><b>Type</b><span>Sets the drive and the sound. A 4x4, buggy or pickup can enter the Rally Raid</span></div>' + seg('type', [['hatch', 'Hatch'], ['coupe', 'Coupe'], ['rally', 'Rally'], ['truck', '4x4'], ['buggy', 'Buggy'], ['pickup', 'Pickup']]) + '</div>' +
        '<div class="panel opt col"><div><b>Shape</b><span>Drag a slider to see what changes: green is better, red is worse</span></div></div>' + sl('L', 'Length') + sl('W', 'Width') + sl('H', 'Height') +
        (D.type === 'buggy' ? '' : '<div class="panel opt col"><div><b>Spoiler</b></div>' + seg('spoiler', [['none', 'None'], ['lip', 'Lip'], ['wing', 'Wing'], ['bigwing', 'Big wing'], ['rack', 'Roof rack']]) + '</div>') +
        '<div class="panel opt col"><div><b>Body colour</b></div>' + sw('body') + '</div><div class="panel opt col"><div><b>Stripe colour</b></div>' + sw('acc') + '</div>' +
        '<div class="panel opt col"><div><b>Stripes</b></div>' + seg('style', [['side', 'Side'], ['band', 'Band'], ['center', 'Centre'], ['split', 'Split'], ['twin', 'Twin']]) + '</div>' +
        '<div class="panel opt"><div><b>Name</b></div><input type="text" maxlength="16" id="cname" value="' + (D.name || '') + '" placeholder="' + sp.name + '"></div></div></div></div></section>';
      return h;
    },
    dnf(st) { // out of fuel: out of the race
      return '<section class="screen"><div class="panel dlg"><h2>Out of fuel</h2><p>The car ran dry. You are out of this race.</p><button class="btn go" data-a="restart">Try again</button><button class="btn" data-a="' + (st.circuit ? 'circuits' : 'rally') + '"' + (st.circuit ? '' : ' data-v="' + st.ci + '"') + '>Back</button></div></section>';
    },
    quali(o) {
      const st = G.W.stage;
      return '<section class="screen">' + bar('Qualifying', 'circuits') + '<div class="scroll"><div class="wrap"><div class="plate rtime"><span class="pix">' + st.name + '</span><div class="big num">' + fmtTime(o.t) + '</div><div class="sub"><span class="chip">Grid P' + o.pos + '</span></div></div>' +
        '<div class="acts"><button class="btn go" data-a="race" data-v="' + st.id + '">Start race</button><button class="btn" data-a="qretry" data-v="' + st.id + '">Retry lap</button></div>' +
        '<div class="panel side"><h3>Grid</h3>' + boardRows(o.rows, r => '<td class="t">' + fmtTime(r.t) + '</td>') + '</div></div></div></section>';
    },
    cresults(o) {
      const st = G.W.stage, acts = '<div class="acts">' + (o.cup && !o.cup.done ? '<button class="btn go" data-a="cup" data-v="' + o.cup.key + '">Next race</button>' : '<button class="btn go" data-a="drive" data-v="' + st.id + '">Race again</button>') + '<button class="btn" data-a="circuits">Circuits</button></div>';
      return '<section class="screen">' + bar('Race over', 'circuits') + '<div class="scroll"><div class="wrap"><div class="plate rtime"><span class="pix">' + st.name + ' · ' + LAPS + ' laps</span><div class="big">P' + o.pos + '</div><div class="sub"><span class="chip">' + fmtTime(o.t) + '</span>' + (o.newBest ? '<span class="chip good">Best time</span>' : '') + '<span class="chip gold">+' + fmtCr(o.credits) + ' CR</span></div></div>' + acts + '<div class="panel side"><h3>Finishing order</h3>' + boardRows(o.rows, r => '<td class="t">' + (r.t != null ? fmtTime(r.t) : 'Lap ' + r.lap) + '</td>') + '</div>' + (o.cup ? '<div class="panel side"><h3>Cup standings</h3>' + boardRows(o.cup.table, r => '<td class="t">' + (r.was && r.was !== r.pos ? '<em class="' + (r.was > r.pos ? 'dup' : 'ddn') + '">' + (r.was > r.pos ? '▲' : '▼') + Math.abs(r.was - r.pos) + '</em> ' : '') + r.pts + ' pts</td>') + (o.cup.done ? '<p class="note">' + (o.cup.place === 1 ? 'You are the circuit champion' : 'Cup finished') + '</p><p class="note">+' + fmtCr(o.cup.bonus) + ' CR</p>' : '') + '</div>' : '') + '</div></div></section>';
    },
    rally(ci) {
      curCountry = ci;
      const c = COUNTRIES[ci], b = Save.d.best, rb = rallyBoard(c), car = CAR_BY_ID[Save.d.car];
      let h = '<section class="screen">' + bar(c.rally, 'rallies') + '<div class="scroll"><div class="wrap"><div class="plate rhead"><div class="band">' + flagBand(c.id) + '</div><div class="in"><div><b>' + c.name + '</b><p>' + c.blurb + '</p></div><span class="tag">' + SURFS[SURF[c.surf]].name + '</span></div></div><div class="cols"><div class="stages">';
      c.stages.forEach((s, si) => {
        const m = miniOf(s), mt = medalTimes(s), bs = b[s.id];
        h += '<div class="panel stg"><canvas width="152" height="152" data-mini="' + s.id + '"></canvas><div class="mid"><span class="pix ss">SS' + (si + 1) + ' · ' + kmOf(m.len).toFixed(1) + ' km</span><b>' + s.name + '</b><div class="meta">' + TOD_NAME[s.tod] + ' · ' + WX_NAME[s.weather] + ' · ' + s.blurb + '</div>' +
          '<div class="best num">' + (bs ? medalDot(bs.medal) + fmtTime(bs.t) : '<span style="color:var(--mute)">Not driven</span>') + '</div>' +
          '<div class="tg num"><span>' + medalDot(3) + ' ' + fmtTime(mt[2]) + '</span><span>' + medalDot(2) + ' ' + fmtTime(mt[1]) + '</span><span>' + medalDot(1) + ' ' + fmtTime(mt[0]) + '</span></div></div>' +
          '<button class="btn go sm" data-a="drive" data-v="' + s.id + '">Drive</button></div>';
      });
      h += '</div><div style="display:flex;flex-direction:column;gap:10px"><button class="panel carpick" data-a="garage" data-v="rally"><canvas width="64" height="48" id="pickcar"></canvas><div style="text-align:left;flex:1"><b>' + car.name + '</b><span>Change car or paint</span></div>' + ICON_FWD.replace('<svg', '<svg width="18" height="18"') + '</button>' +
        '<div class="panel side"><h3>Classification' + (rb ? (rb.complete ? '' : ' after ' + rb.done + ' of 3 stages') : '') + '</h3>' + (rb ? boardRows(rb.rows, timeCells) : '<p class="note">Seven rivals are waiting. Drive a stage to get on the board.</p>') +
        (rb && rb.complete ? '<p class="note">' + (rb.pos <= UNLOCK_POS ? (ci + 1 < COUNTRIES.length ? COUNTRIES[ci + 1].name + ' is open. ' : '') + 'Drive any stage again to improve your total.' : 'You need a top-' + UNLOCK_POS + ' finish to open ' + (COUNTRIES[ci + 1] ? COUNTRIES[ci + 1].name : 'the finale') + '. Improve any stage time.') + '</p>' : '') + '</div></div></div></div></div></section>';
      return h;
    },
    garage(from) {
      if (from) { garageFrom = from; garageIdx = Math.max(0, CARS.findIndex(c => c.id === Save.d.car)); }
      const c = CARS[garageIdx], owned = !!Save.d.owned[c.id], cur = Save.d.car === c.id, p = Save.d.paint[c.id] || 0;
      const t = tunedSpec(c.id), Nc = carNums(c), open = !isCustom(c.id) || slotOpen(c.id), sn = slotNo(c.id);
      return '<section class="screen">' + bar('Garage', garageFrom === 'rally' || garageFrom === 'circuits' || garageFrom === 'raid' || garageFrom === 'driftlist' ? garageFrom : 'title') + '<div class="scroll"><div class="wrap"><div class="gar"><div class="tcol"><div class="turn"><button class="arr" data-a="gprev" aria-label="Previous car">' + ICON_BACK + '</button><canvas id="turn" width="96" height="72"></canvas><button class="arr" data-a="gnext" aria-label="Next car">' + ICON_FWD + '</button></div><div class="dims">' + dimsHTML(c) + '</div></div>' +
        '<div class="ginfo"><span class="pix" style="color:var(--hot)">' + (garageIdx + 1) + ' / ' + CARS.length + ' · ' + ({ fwd: 'Front-wheel drive', rwd: 'Rear-wheel drive', awd: 'All-wheel drive' })[c.drive] + '</span>' + (RAID_CARS.includes(c.id) ? ' <span class="pst">Raid</span>' : '') + (isCustom(c.id) ? ' <span class="pst">Slot ' + sn + '</span>' : '') + '<h3>' + (open ? c.name : 'Workshop slot ' + sn) + '</h3><p>' + (open ? c.tag : 'An empty workshop slot. Unlock it to build another car of your own.') + '</p>' +
        statRows(c.id, c, null, { pw: carNums(t).u.pw, tp: carNums(t).u.tp, gr: carNums(t).u.gr, lo: carNums(t).u.lo }) + fitHTML(c.id, t) +
        '<div class="sw">' + c.paints.map((pt, i) => '<button class="swatch' + (i === p ? ' on' : '') + '" data-a="paint" data-v="' + i + '" aria-label="Paint ' + (i + 1) + '" style="background:' + cssCol(pt.body) + '"><i style="background:' + cssCol(pt.acc) + '"></i></button>').join('') + '</div>' +
        '<div class="acts">' + (isCustom(c.id) ? (open ? '<button class="btn' + (owned ? '' : ' go') + '" data-a="shop">Workshop<small>' + customDone(c.id) + ' / 5 parts</small></button>' : sn === (Save.d.cslots || 1) + 1 ? '<button class="btn go" data-a="cslot"' + (Save.d.credits >= CUSTOM_SLOT_PRICE ? '' : ' disabled') + '>Unlock slot<small>' + fmtCr(CUSTOM_SLOT_PRICE) + ' credits</small></button>' : '<button class="btn" disabled>Unlock slot ' + (sn - 1) + ' first</button>') : '') + (isCustom(c.id) && !owned ? '' : owned ? '<button class="btn go" data-a="gselect"' + (cur ? ' disabled' : '') + '>' + (cur ? 'Your car' : 'Drive this car') + '</button><button class="btn" data-a="style">Style<small>Skins and lights</small></button><button class="btn" data-a="tune">Upgrades<small>' + upCount(c.id) + ' / ' + UPGRADES.length * UP_MAX + '</small></button>' : '<button class="btn go" data-a="gbuy"' + (Save.d.credits >= c.price ? '' : ' disabled') + '>Buy<small>' + fmtCr(c.price) + ' credits' + (Save.d.credits >= c.price ? '' : ' · ' + fmtCr(c.price - Save.d.credits) + ' short') + '</small></button>') + '</div></div></div></div></div></section>';
    },
    style() {
      const c = CARS[garageIdx], L = styleTry, p = Save.d.paint[c.id] || 0, need = Object.keys(STYLE).map(k => [k, styleItem(k, L[k])]).filter(([k, it]) => it && !styleOwned(k, it.id)), sale = need.filter(q => !q[1].mis), cost = sale.reduce((t, q) => t + q[1].cr, 0), won = need.filter(q => q[1].mis);
      const chip = (k, it) => { const id = it ? it.id : '', on = (L[k] || '') === id, own = styleOwned(k, id), bg = it && (it.rb ? 'conic-gradient(#f44,#fc3,#4e6,#3cf,#74f,#f4a,#f44)' : it.c ? 'rgb(' + it.c.join() + ')' : null); return '<button class="chip' + (on ? ' on' : '') + (own ? '' : ' lk') + '" data-a="sty" data-k="' + k + '" data-v="' + id + '">' + (bg ? '<i style="background:' + bg + '"></i>' : '') + '<b>' + (it ? it.name : STYLE[k].free) + '</b>' + (own ? '' : '<small>' + (it.mis ? '★' : fmtCr(it.cr)) + '</small>') + '</button>'; };
      return '<section class="screen">' + bar('Style', 'gback') + '<div class="scroll"><div class="wrap shop styl"><div class="gar"><div class="tcol"><div class="turn"><canvas id="turn" width="96" height="72"></canvas></div><div class="sbuy">' +
        (sale.length ? '<button class="btn go" data-a="stybuy"' + (Save.d.credits >= cost ? '' : ' disabled') + '><span>Buy</span><small>' + fmtCr(cost) + ' credits' + (Save.d.credits >= cost ? '' : ' · ' + fmtCr(cost - Save.d.credits) + ' short') + '</small></button><p class="note">You are trying it on. Buy it to keep it: it then fits all your cars.</p>' : won.length ? '' : '<p class="note">Looks only: nothing here changes how the car drives.</p>') +
        won.map(q => '<p class="note"><b>' + q[1].name + '</b> · <span>Not for sale. Win it with the mission</span> <b>' + MISSIONS.find(m => m.id === q[1].mis).name + '</b>: <span>' + MISSIONS.find(m => m.id === q[1].mis).tag + '</span></p>').join('') + '</div></div><div class="ginfo"><h3>' + c.name + '</h3>' +
        '<div class="sty"><b>Paint</b><div class="sw">' + c.paints.map((pt, i) => '<button class="swatch' + (i === p ? ' on' : '') + '" data-a="stypaint" data-v="' + i + '" aria-label="Paint ' + (i + 1) + '" style="background:' + cssCol(pt.body) + '"><i style="background:' + cssCol(pt.acc) + '"></i></button>').join('') + '</div></div>' +
        Object.keys(STYLE).map(k => '<div class="sty"><b>' + STYLE[k].name + '</b><div class="chips">' + chip(k, null) + STYLE[k].items.map(it => chip(k, it)).join('') + '</div></div>').join('') +
        '<div class="sty"><b>Start number</b><div class="chips num"><button class="chip" data-a="stynum" data-v="-10">−10</button><button class="chip" data-a="stynum" data-v="-1">−1</button><strong>' + (L.num == null ? 7 : L.num) + '</strong><button class="chip" data-a="stynum" data-v="1">+1</button><button class="chip" data-a="stynum" data-v="10">+10</button></div></div></div></div></div></div></section>';
    },
    tune() {
      const c = CARS[garageIdx], u = carUp(c.id);
      return '<section class="screen">' + bar('Upgrades', 'gback') + '<div class="scroll"><div class="set"><div class="panel opt"><div><b>' + c.name + '</b><span>Upgrades stay with this car</span></div></div>' +
        (() => { const N = carNums(tunedSpec(c.id)), B = carNums(c); return '<div class="panel opt"><div><b>This car now</b></div><div class="nums">' + [['Power', N.hp, B.hp, 'hp'], ['Top speed', N.spd, B.spd, N.unit], ['Weight', N.kg, B.kg, 'kg']].map(r => '<span><span>' + r[0] + '</span> <b>' + grp(r[1]) + '</b> <small>' + r[3] + '</small>' + dlt(r[1], r[2], r[0] === 'Weight') + '</span>').join('') + '</div></div>'; })() +
        UPGRADES.map(g => {
          const lv = u[g.id] || 0, pr = UP_PRICE[lv], can = lv < UP_MAX && Save.d.credits >= pr;
          return '<div class="panel opt"><div><b>' + g.name + '</b><span>' + g.tag + '</span></div><div class="pips">' + [0, 1, 2, 3, 4].map(i => '<i' + (i < lv ? ' class="on"' : '') + '></i>').join('') + '</div>' +
            (lv < UP_MAX ? '<button class="btn sm' + (can ? ' go' : '') + '" data-a="upbuy" data-v="' + g.id + '"' + (can ? '' : ' disabled') + '>Upgrade<small>' + fmtCr(pr) + ' credits</small></button>' : '<button class="btn sm" disabled>Max</button>') + '</div>' +
            (g.id === 'c' && lv ? '<div class="panel opt ecumap"><div><b>ECU map</b><span>Free to change at any time</span></div><div class="seg">' + [[-2, 'Pull ++'], [-1, 'Pull +'], [0, 'Balanced'], [1, 'Speed +'], [2, 'Speed ++']].map(o => '<button data-a="ecumap" data-v="' + o[0] + '" class="' + ((u.map || 0) === o[0] ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div></div>' : '');
        }).join('') + '</div></div></section>';
    },
    settings(from) {
      if (from) settingsFrom = from;
      const s = set(), seg = (key, opts) => '<div class="seg">' + opts.map(o => '<button data-a="set" data-k="' + key + '" data-v="' + o[0] + '" class="' + (String(s[key]) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>';
      const auto = s.auto == null ? (touchMode ? 1 : 0) : s.auto;
      return '<section class="screen">' + bar('Settings', settingsFrom === 'pause' ? 'pause' : 'title', '<span></span>') + '<div class="scroll"><div class="set"><div class="seg stabs">' + [['game', 'Game'], ['av', 'Picture and sound'], ['data', 'Data']].map(t => '<button data-a="stab" data-v="' + t[0] + '" class="' + (settingsTab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>' +
        '<div class="panel opt"><div><b>Difficulty</b><span>' + (set().ease === 'easy' ? 'Easy: the crew picks tyres and looks after the car. Prizes are 80%' : 'Serious: you pick tyres, watch the gauges and plan your stops') + '</span></div>' + seg('ease', [['easy', 'Easy'], ['pro', 'Serious']]) + '</div>' +
'<div class="panel opt"><div><b>Autopilot</b><span>' + (set().apKeep ? 'The Auto button at the top: the bot plays every event and spends the winnings. What it wins is kept' : 'The Auto button at the top: the bot plays every event. Just watching: when you stop it, everything goes back to how it was') + '</span></div>' + seg('apKeep', [[1, 'Keep winnings'], [0, 'Just watch']]) + '</div>' +
        '<div class="panel opt"><div><b>Your name</b><span>Shown with the ghosts you share</span></div><input type="text" maxlength="16" id="pname" value="' + (Save.d.name || '') + '" placeholder="Driver"></div>' +
        '<div class="panel opt"><div><b>Back up progress</b><span>Save everything to a file: credits, cars, upgrades, times and ghosts</span></div><button class="btn sm" data-a="exp">Save file</button></div>' +
        '<div class="panel opt"><div><b>Move to another computer</b><span>Copy your progress as text, then paste it into the game there</span></div><button class="btn sm" data-a="copysave">Copy data</button><button class="btn sm" data-a="pastesave">Paste data</button></div>' +
        '<div class="panel opt"><div><b>Restore progress</b><span>' + (pendingImp ? 'This replaces your progress on this device.' : 'Open a backup file, on this device or another') + '</span></div>' + (pendingImp ? '<button class="btn sm" data-a="impno">Keep mine</button><button class="btn sm go" data-a="impyes">Replace</button>' : '<button class="btn sm" data-a="imp">Open file</button>') + '</div>' +
        '<div class="panel opt"><div><b>Friend ghost</b><span>Open a ghost file a friend sent you, then race it with Ghost car set to Friend</span></div><button class="btn sm" data-a="gimp">Open file</button></div>' +
        '<div class="panel opt"><div><b>How to play</b><span>Gauges, service stops, nitro, tyres and the Rally Raid</span></div><button class="btn sm" data-a="guide" data-v="settings">Open</button></div>' +
        '<div class="panel opt"><div><b>Volume</b></div><input id="vol" type="range" min="0" max="1" step="0.05" value="' + s.vol + '" aria-label="Volume"></div>' +
        '<div class="panel opt"><div><b>Menu music</b></div>' + seg('music', [[1, 'On'], [0, 'Off']]) + '</div>' +
        '<div class="panel opt"><div><b>Co-driver voice</b><span>' + 'Calls hairpins, square corners, crests, water and bridges' + '</span></div>' + seg('voice', [[1, 'On'], [0, 'Off']]) + '</div>' +
        '<div class="panel opt"><div><b>Pace notes</b><span>Arrows for the corners ahead: 1 is tightest, 6 is flat</span></div>' + seg('notes', [[1, 'On'], [0, 'Off']]) + '</div>' +
        '<div class="panel opt"><div><b>Race pace</b><span>How fast rallies, circuits, drift and Rally Raid run. Grand Prix and Dustline 500 always run at true speed</span></div>' + seg('pace', [[1, '×1'], [1.25, '×1.25'], [1.5, '×1.5'], [2, '×2']]) + '</div>' +
        '<div class="panel opt"><div><b>View</b><span>How a stage is drawn. Change it while driving with the C key or the camera button</span></div>' + seg('view', [['high', 'High'], ['top', 'Higher'], ['chase', 'Behind the car'], ['2d', 'Classic']]) + '</div>' +
        '<div class="panel opt"><div><b>Classic camera</b><span>Only for the Classic view. Fixed keeps north up and leans a little with the car. Steady follows the road. Tight stays locked behind the car</span></div>' + seg('cam', [['fixed', 'Fixed'], ['chase', 'Steady'], ['tight', 'Tight']]) + '</div>' +
        '<div class="panel opt"><div><b>Auto accelerate</b><span>The car drives itself forward. You steer and brake</span></div><div class="seg">' + [[1, 'On'], [0, 'Off']].map(o => '<button data-a="set" data-k="auto" data-v="' + o[0] + '" class="' + (auto === o[0] ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div></div>' +
        '<div class="panel opt"><div><b>Show what the bot presses</b><span>While the bot drives, the keys or buttons it uses light up</span></div>' + seg('botKeys', [[1, 'On'], [0, 'Off']]) + '</div>' +
        '<div class="panel opt"><div><b>Bot pit stops</b><span>When the bot drives for you: stop for fuel, tyres, damage, heat or an empty nitro tank</span></div>' + seg('botPit', [['smart', 'Smart'], ['never', 'Never']]) + '</div>' +
        '<div class="panel opt"><div><b>Changing weather</b><span>Rain, snow or a sandstorm can arrive mid-race, or the sky can clear</span></div>' + seg('wxChange', [[1, 'On'], [0, 'Off']]) + '</div>' +
        '<div class="panel opt"><div><b>Qualifying lap</b><span>One lap alone before each circuit race sets the grid</span></div>' + seg('quali', [[1, 'On'], [0, 'Off']]) + '</div>' +
        '<div class="panel opt"><div><b>Ghost car</b><span>Race your own best run, or a friend\'s</span></div>' + seg('ghost', [[1, 'Mine'], [2, 'Friend'], [0, 'Off']]) + '</div>' +
        '<div class="panel opt"><div><b>Speed in</b></div>' + seg('mph', [[0, 'km/h'], [1, 'mph']]) + '</div>' +
        '<div class="panel opt"><div><b>Vibration</b><span>On phones that support it</span></div>' + seg('vib', [[1, 'On'], [0, 'Off']]) + '</div>' +
        '<div class="panel opt"><div><b>Graphics</b><span>Auto trims the scenery and sharpness until the game runs smoothly</span></div>' + seg('perf', [['auto', 'Auto'], ['low', 'Smooth'], ['high', 'Full']]) + '</div>' +
        '<div class="panel opt"><div><b>Shadows</b><span>Only for the Classic view</span></div>' + seg('gfx', [[1, 'On'], [0, 'Off']]) + '</div>' +
        '<div class="panel opt"><div><b>Full screen</b></div><button class="btn sm" data-a="full">Toggle</button></div>' +
        (settingsFrom === 'pause' ? '' : '<div class="panel opt"><div><b>Erase progress</b><span>' + (confirmReset ? 'This deletes every time, medal, car and credit.' : 'Start the championship again from nothing') + '</span></div>' + (confirmReset ? '<button class="btn sm" data-a="noerase">Keep</button><button class="btn sm" style="background:var(--bad);border-color:var(--bad);color:#2a0606" data-a="erase">Erase</button>' : '<button class="btn sm" data-a="askerase">Erase</button>') + '</div>') +
        '<p class="note" style="padding:6px 14px">Progress saves in this browser after every stage' + (Save.cloud && Save.cloud.on ? ', and to your Claude account so other devices can pick it up.' : '.') + '</p></div></div></section>';
    },
    help(stageId) {
      const auto = set().auto == null ? touchMode : !!set().auto;
      return '<section class="screen"><div class="panel dlg"><h2>How to drive</h2>' +
        (touchMode ? '<div class="keys"><kbd>Left pad</kbd><span>Steer. Slide your thumb between the two arrows</span><kbd>Brake</kbd><span>Slow down. Hold when stopped to reverse</span><kbd>Handbrake</kbd><span>Kick the tail out for hairpins</span><kbd>Nitro</kbd><span>A burst of speed while the tank lasts</span>' + (auto ? '<kbd>Auto gas</kbd><span>The car accelerates by itself. Change this in Settings</span>' : '<kbd>Gas</kbd><span>Accelerate</span>') + '</div>'
          : '<div class="keys"><kbd>Arrows / WASD</kbd><span>Steer, accelerate, brake and reverse</span><kbd>Space</kbd><span>Handbrake, for hairpins</span><kbd>N</kbd><span>Nitro</span><kbd>R</kbd><span>Put the car back on the road</span><kbd>C</kbd><span>Switch camera</span><kbd>B</kbd><span>Bot drives for you</span><kbd>Esc</kbd><span>Pause</span></div><p>A gamepad works too.</p>') +
        '<p>The cards at the top are pace notes. The number is how tight the corner is: 1 is a hairpin, 6 is nearly straight.</p><button class="btn go" data-a="go" data-v="' + stageId + '">Go</button></div></section>';
    },
    escape() {
      const th = (set().lang || DEFAULT_LANG) === 'th', id = Escape.car, c = CAR_BY_ID[id], sn = Escape.st === 'esc2', tg = Escape.st === 'tg1', R = Escape.rec[Escape.key], o = (a, b) => th ? b : a;
      return '<section class="screen">' + bar(o(ESC_ST[Escape.st].en, ESC_ST[Escape.st].th), 'special') + '<div class="scroll"><div class="wrap esc-m">' + (tg ? '<div class="row esc-l esc-f">' + [['race', o('First to the bottom', 'แข่งถึงก่อนชนะ')], ['drift', o('Drift, two legs', 'แต้มดริฟท์ 2 ยก')]].map(q => '<button class="btn sm' + (Touge.fmt === q[0] ? ' go' : '') + '" data-a="tgfmt" data-v="' + q[0] + '">' + q[1] + '</button>').join('') + '</div>' : '') + '<div class="esc-c">' + (sn ? '' : '<button class="btn sm" data-a="esccar" data-v="-1" aria-label="Previous">◀</button>') + '<canvas id="esc-car"></canvas>' + (sn ? '' : '<button class="btn sm" data-a="esccar" data-v="1" aria-label="Next">▶</button>') + '</div><h3 style="text-align:center;margin:0">' + (sn ? o('UN relief truck', c.name) : c.name) + (tg ? ' <small style="font:600 15px var(--body);opacity:.8">' + ({ suzume: o('light, turns quickly', 'เบา เลี้ยวไว'), raiden: o('strong, low and wide', 'แรง เตี้ย กว้าง') }[id] || '') + '</small>' : '') + '</h3>' + (tg ? '<div class="esc-p">' + c.paints.map((p, i) => '<button data-a="escpaint" data-v="' + i + '" aria-label="' + o('Colour ', 'สี ') + (i + 1) + '" class="' + (i === (Save.d.paint[id] || 0) % c.paints.length ? 'on' : '') + '" style="background:linear-gradient(135deg,#' + p.body.toString(16).padStart(6, '0') + ' 62%,#' + p.acc.toString(16).padStart(6, '0') + ' 62%)"></button>').join('') + '</div>' : '') +
        '<div class="row esc-l">' + ESC_LV.map((l, i) => '<button class="btn sm' + (i === Escape.lvl ? ' go' : '') + '" data-a="esclv" data-v="' + i + '">' + o(l.en, l.th) + '</button>').join('') + '</div>' +
        '<button class="btn go esc-go" data-a="escgo">' + (tg ? o('Race!', 'แข่งเลย!') : sn ? o('Go!', 'ออกช่วย!') : o('Run!', 'หนี!')) + '</button><p class="note">' + (tg && Touge.fmt === 'race' ? (Touge.time(Escape.lvl) ? o('Won, best time ', 'เคยชนะแล้ว เร็วสุด ') + fmtTime(Touge.time(Escape.lvl)) : o('Ren Kuroda has not lost on this pass', 'เร็น คุโรดะ ยังไม่เคยแพ้ใครบนเขานี้')) : tg ? (Touge.best(Escape.lvl) ? o('Won, best score ', 'เคยชนะแล้ว แต้มสูงสุด ') + grp(Touge.best(Escape.lvl)) : o('Ren Kuroda has not lost on this pass', 'เร็น คุโรดะ ยังไม่เคยแพ้ใครบนเขานี้')) : sn ? (R && R.s ? o('Most brought down: ', 'พาลงมาได้มากสุด ') + R.s + o('', ' คน') : o('Nobody brought down yet', 'ยังไม่เคยพาใครลงมาถึงค่าย')) : R ? (R.n ? o('Escaped, best ', 'เคยรอดแล้ว เร็วสุด ') + fmtTime(R.t) : o('Furthest ', 'ไปได้ไกลสุด ') + R.m.toLocaleString('en-GB') + o(' m', ' ม.')) : o('No escape yet', 'ยังไม่มีใครรอด')) + '</p>' +
        '<p class="note">' + (tg && Touge.fmt === 'race' ? o('Both start side by side. First to the bottom wins. Hook the inside gutter to carry more speed. Hitting the rail costs you time.', 'ออกตัวพร้อมกัน ใครถึงตีนเขาก่อนชนะ · ชิดรางน้ำด้านในโค้ง รถเกาะขึ้น เข้าโค้งได้เร็วขึ้น · ชนราวเสียเวลา') : tg ? o('Two legs downhill. First you lead: slide well and pull away. Then you chase: slide with them, as close as you dare. Tap the handbrake to start a slide. Hook the inside gutter to swing round a bend.', 'แข่งลงเขา 2 ยก · ยกแรกคุณนำ ดริฟท์ให้สวยแล้วหนีให้ห่าง · ยกสองคุณตาม ดริฟท์ให้ชิดคันหน้า ยิ่งใกล้ยิ่งได้แต้ม แต่อย่าชน · แตะเบรกมือก่อนเข้าโค้งเพื่อเริ่มดริฟท์ · ชิดรางน้ำด้านในโค้ง รถจะเกาะขึ้น') : sn ? o('Slow down inside a green ring and people climb on. More people make the truck heavier. The galleries hold the snow back for a while.', 'ชะลอผ่านวงสีเขียว คนจะกระโดดขึ้นรถเอง · คนเยอะรถยิ่งหนัก เร่งช้าลง · อุโมงค์ช่วยกันหิมะไว้ได้พักหนึ่ง') : o('Lava pools slow you down. Blue bottles refill nitro. A red ring on the road means fire is about to land there. Go fast to clear the broken road.', 'บ่อลาวาทำให้รถช้า · ขวดสีฟ้าเติมไนโตร · วงแดงบนถนนคือจุดที่ลูกไฟจะตก · ถนนขาดต้องเร่งให้พอถึงจะข้ามพ้น')) + '</p></div></div></section>';
    },
    tgend(q) {
      if (q.race) { const o = (a, b) => (set().lang || DEFAULT_LANG) === 'th' ? b : a, row = (a, b) => '<p class="note"><span>' + a + '</span> <b>' + b + '</b></p>'; return '<section class="screen"><div class="panel dlg esc-o"><span class="pix" style="color:var(--hot)">' + o(ESC_LV[q.lvl].en, 'ระดับ' + ESC_LV[q.lvl].th) + '</span><h2 style="color:' + (q.won ? 'var(--sun)' : 'var(--hot)') + '">' + (q.won ? o('You win!', 'คุณชนะ!') : o('Ren wins', 'เร็นชนะ')) + '</h2>' + (q.best ? '<p class="pix" style="color:var(--sun)">' + o('New record', 'สถิติใหม่') + '</p>' : '') + (q.t ? row(o('Your time', 'เวลาของคุณ'), fmtTime(q.t)) : '') + row(q.won ? o('Won by', 'ชนะห่าง') : o('Lost by', 'แพ้ห่าง'), q.dt.toFixed(2) + o(' s', ' วิ')) + row(o('Gutter hooks', 'เกี่ยวราง'), q.gut + o('', ' ครั้ง')) + row(o('Rail hits', 'ครูดราว'), q.hits + o('', ' ครั้ง')) + escPaid(q.pay) + '<button class="btn go" data-a="escgo">' + o('Again', 'แข่งอีกครั้ง') + '</button><button class="btn" data-a="escape">' + o('Change car or level', 'เปลี่ยนรถหรือระดับ') + '</button></div></section>'; }
      const th = (set().lang || DEFAULT_LANG) === 'th', o = (a, b) => th ? b : a, p = q.pts[q.n - 1], me = q.pts.reduce((t, x) => t + x.me, 0), foe = q.pts.reduce((t, x) => t + x.foe, 0), win = me > foe, how = { away: o('You left them behind', 'คุณทิ้งคู่แข่งขาด!'), dropped: o('They got away from you', 'คู่แข่งทิ้งคุณขาด'), pass: o('Clean pass!', 'แซงได้สำเร็จ!'), passed: o('They got past you', 'โดนคู่แข่งแซง') }[p.how];
      const line = (x, i) => '<p class="note"><span>' + o('Leg ', 'ยก ') + (i + 1) + ' · ' + (i ? o('you chased', 'คุณตาม') : o('you led', 'คุณนำ')) + '</span> <b>' + grp(x.me) + ' : ' + grp(x.foe) + '</b></p>';
      return '<section class="screen"><div class="panel dlg esc-o"><span class="pix" style="color:var(--hot)">' + o(ESC_LV[q.lvl].en, 'ระดับ' + ESC_LV[q.lvl].th) + '</span><h2 style="color:' + (q.n === 2 && !win ? 'var(--hot)' : 'var(--sun)') + '">' + (q.n === 1 ? o('End of leg 1', 'จบยก 1') : win ? o('You win!', 'คุณชนะ!') : o('Ren wins', 'เร็นชนะ')) + '</h2>' + (how ? '<p class="note"><b>' + how + '</b> +800</p>' : '') + q.pts.map(line).join('') + '<p class="note" style="font-size:1.25em"><span>' + o('Total', 'รวม') + '</span> <b>' + o('You ', 'คุณ ') + grp(me) + ' : ' + grp(foe) + ' Ren</b></p><p class="note"><span>' + o('Longest tandem', 'ดริฟท์คู่นานสุด') + '</span> <b>' + (q.twin / 1.5).toFixed(1) + o(' s', ' วิ') + '</b></p>' +
        escPaid(q.pay) + (q.n === 1 ? '<button class="btn go" data-a="tgleg">' + o('Leg 2: you chase', 'ยก 2: คุณตาม') + '</button>' : '<button class="btn go" data-a="escgo">' + o('Again', 'แข่งอีกครั้ง') + '</button><button class="btn" data-a="escape">' + o('Change car or level', 'เปลี่ยนรถหรือระดับ') + '</button>') + '</div></section>';
    },
    escover(q) {
      const th = (set().lang || DEFAULT_LANG) === 'th', o = (a, b) => th ? b : a, row = (a, b) => '<p class="note"><span>' + a + '</span> <b>' + b + '</b></p>';
      return '<section class="screen"><div class="panel dlg esc-o"><span class="pix" style="color:var(--hot)">' + o(ESC_LV[Escape.lvl].en, 'ระดับ' + ESC_LV[Escape.lvl].th) + '</span><h2 style="color:' + (q.won ? 'var(--sun)' : 'var(--hot)') + '">' + (q.won ? q.snow ? '★'.repeat(q.stars) + '☆'.repeat(3 - q.stars) + ' ' + o('Everyone is safe', 'ถึงค่ายแล้ว!') : o('You made it!', 'รอดแล้ว!') : o(...ESC_ST[Escape.st].lost)) + '</h2>' + (q.best ? '<p class="pix" style="color:var(--sun)">' + o('New record', 'สถิติใหม่') + '</p>' : '') +
        row(o('Distance', 'ระยะทาง'), q.m.toLocaleString('en-GB') + ' / ' + q.tot.toLocaleString('en-GB') + o(' m', ' ม.')) + (q.snow ? row(o('Brought down', q.won ? 'พาคนมาส่งได้' : 'คนบนรถ'), q.saved + ' / ' + q.total + o('', ' คน')) + row(o('Convoy', 'ขบวนช่วยได้'), q.convoy.map(c => c[0] + ' ' + c[1]).join(' · ')) + (q.won ? '' : '<p class="note">' + o('A helicopter dug everyone out. No one was hurt.', 'เฮลิคอปเตอร์มารับทุกคนออกไปแล้ว ไม่มีใครบาดเจ็บ') + '</p>') : q.won ? row(o('Time', 'เวลา'), fmtTime(q.t)) + row(o('You got out', 'ออกมาได้เป็นคันที่'), q.place + ' / 8') : row(o('Cars that outlasted you', 'คันที่ยังรอดอยู่'), q.alive + ' / 8')) + (q.snow ? '' : row(o('Near misses', 'หลบลูกไฟเฉียดๆ'), q.dodge)) +
        escPaid(q.pay) + '<button class="btn go" data-a="escgo">' + (q.snow ? o('Again', 'ออกช่วยอีกครั้ง') : o('Again', 'หนีอีกครั้ง')) + '</button><button class="btn" data-a="escape">' + (q.snow ? o('Change level', 'เปลี่ยนระดับ') : o('Change car or level', 'เปลี่ยนรถหรือระดับ')) + '</button></div></section>';
    },
    pause() {
      const st = G.W.stage;
      return '<section class="screen"><div class="panel dlg"><span class="pix" style="color:var(--hot)">' + (st.escape || st.touge ? (set().lang || DEFAULT_LANG) === 'th' ? ESC_ST[Escape.st].th : ESC_ST[Escape.st].en : (st.circuit ? '' : 'SS' + (st.si + 1) + ' ') + st.name) + '</span><h2>Paused</h2><button class="btn go" data-a="resume">Resume</button>' + (st.raid && G.run.state === 'run' && !(G.run.svcT > 0) && !G.run.callT ? '<button class="btn" data-a="mech"><b>Call the mechanic</b> <small>+' + raidCallTime(G.run) + ' s</small></button>' : '') + '<button class="btn" data-a="restart">Restart stage</button><button class="btn" data-a="guide" data-v="pause">How to play</button><button class="btn" data-a="settings" data-v="pause">Settings</button><button class="btn" data-a="quit">Leave stage</button></div></section>';
    },
    results(o) {
      const st = G.W.stage, c = st.country, mt = medalTimes(st);
      const medalChip = o.medal ? '<span class="chip ' + ['', 'bronze', 'silver', 'gold'][o.medal] + '">' + MEDAL_NAMES[o.medal] + ' medal</span>' : '<span class="chip">No medal · bronze is ' + fmtTime(mt[0]) + '</span>';
      const delta = o.prev == null ? '<span class="chip good">First time set</span>' : o.newBest ? '<span class="chip good">New best ' + fmtDelta(o.t - o.prev) + '</span>' : '<span class="chip bad">' + fmtDelta(o.t - o.prev) + ' off your best</span>';
      let news = '';
      if (o.rallyJust) news += '<div class="news">' + c.rally + ' classified: P' + o.rallyPos + ' of 8.' + (o.unlockedNext ? ' ' + COUNTRIES[st.ci + 1].name + ' is now open.' : (o.rallyPos > UNLOCK_POS && st.ci + 1 < COUNTRIES.length ? ' You need top ' + UNLOCK_POS + ' to open ' + COUNTRIES[st.ci + 1].name + '.' : '')) + '</div>';
      else if (o.unlockedNext) news += '<div class="news">You are up to P' + o.rallyPos + '. ' + COUNTRIES[st.ci + 1].name + ' is now open.</div>';
      if (o.champion) news += '<div class="news">You are the Dustline champion.</div>';
      const nextM = o.medal < 3 ? 'Next: ' + MEDAL_NAMES[o.medal + 1].toLowerCase() + ' at ' + fmtTime(mt[o.medal]) : 'Every medal on this stage is yours';
      const nxt = nextAfter(st), acts = '<div class="acts">' + (o.champion || o.seasonDone ? '<button class="btn go" data-a="champ">Season finale</button>' : nxt ? '<button class="btn go" data-a="drive" data-v="' + nxt.id + '">Next stage<small>' + nxt.name + '</small></button>' : '<button class="btn go" data-a="rally" data-v="' + st.ci + '">Rally board</button>') + '<button class="btn" data-a="drive" data-v="' + st.id + '">Retry</button>' + (Save.ghost(st.id) ? '<button class="btn" data-a="gshare" data-v="' + st.id + '">Share ghost</button>' : '') + '</div>';
      return '<section class="screen">' + bar('Stage complete', 'rally') + '<div class="scroll"><div class="wrap"><div class="plate rtime"><span class="pix">SS' + (st.si + 1) + ' · ' + st.name + ' · ' + c.name + '</span><div class="big">' + fmtTime(o.t) + '</div><div class="sub">' + medalChip + delta + '<span class="chip">P' + o.stagePos + ' of 8</span>' + (Save.d.fghost && Save.d.fghost[st.id] ? '<span class="chip">' + Save.d.fghost[st.id].name + ' ' + fmtTime(Save.d.fghost[st.id].t) + '</span>' : '') + '</div></div>' + news + acts +
        '<div class="res"><div class="panel side"><h3>Stage times</h3>' + boardRows(o.board, timeCells) + '</div><div style="display:flex;flex-direction:column;gap:10px"><div class="panel pay"><h3 class="pix" style="color:var(--mute);margin:0 0 4px;font-weight:400">Prize money</h3>' + o.pay.map(p => '<div><span>' + p[0] + '</span><span class="num">+' + fmtCr(p[1]) + '</span></div>').join('') + '<div><span>Total</span><span class="num">+' + fmtCr(o.credits) + ' CR</span></div></div><p class="note" style="margin:0">' + nextM + (G.run.penalty ? ' · includes ' + G.run.penalty + 's of penalties' : '') + '</p></div></div></div></div></section>';
    },
    champ() {
      const sb = seasonBoard(), win = sb.pos === 1;
      return '<section class="screen">' + bar(win ? 'Champion' : 'Season complete', 'rallies', '<span></span>') + '<div class="scroll"><div class="wrap"><div class="gar"><div class="turn"><canvas id="turn" width="96" height="72"></canvas></div><div class="ginfo"><span class="pix" style="color:var(--hot)">Seven rallies · twenty-one stages</span><h3>' + (win ? 'You won the title' : 'P' + sb.pos + ' in the championship') + '</h3><p>' + (win ? 'Every country, every surface, quicker than all seven rivals. The gold medals are still out there if you want them.' : 'The season is run. Improve any rally result to climb the table and take the title.') + '</p><div class="acts"><button class="btn go" data-a="rallies">Championship</button></div></div></div><div class="panel side"><h3>Final standings</h3>' + boardRows(sb.rows, r => '<td class="t">' + r.pts + ' pts</td>') + '</div></div></div></section>';
    },
  };
  const AFTER = {
    escape() { const c = $('esc-car'), id = Escape.car; View3D.show(c, id, Save.d.paint[id] || 0, 0.75, lookOf(id)); },
    raid() { document.querySelectorAll('[data-mini]').forEach(cv => drawMini(cv, STAGE_BY_ID[cv.dataset.mini], 14, 4)); drawCar($('pickcar'), Save.d.car, Save.d.paint[Save.d.car] || 0, 0.5); },
    style() { const e = document.querySelector('.styl').parentNode; e.scrollTop = styScroll; if (!touchMode && document.activeElement) document.activeElement.blur(); },
    shop() { const id = shopId, D = Save.d[id], draw = () => drawCar($('turn'), id, 0, ang), base = numBase(tunedSpec(id));
      const live = () => { const t = tunedSpec(id); $('cstats').innerHTML = statRows(id, t, base) + fitHTML(id, t); $('cdims').innerHTML = dimsHTML(t, base); if (window.thaiRefresh) window.thaiRefresh(); };
      document.querySelectorAll('[data-ck]').forEach(el => { el.addEventListener('input', () => { D[el.dataset.ck] = +el.value / 100; applyCustom(id, D); draw(); live(); }); el.addEventListener('change', () => { Save.store(); }); });
      const nm = $('cname'); nm.addEventListener('change', () => { D.name = nm.value.replace(/[<>"&]/g, '').slice(0, 16); applyCustom(id, D); Save.store(); show('shop'); }); },
    circuits() { document.querySelectorAll('[data-mini]').forEach(cv => drawMini(cv, STAGE_BY_ID[cv.dataset.mini], 14, 4)); drawCar($('pickcar'), Save.d.car, Save.d.paint[Save.d.car] || 0, 0.5); },
    rally(ci) { document.querySelectorAll('[data-mini]').forEach(cv => drawMini(cv, STAGE_BY_ID[cv.dataset.mini], 14, 4)); drawCar($('pickcar'), Save.d.car, Save.d.paint[Save.d.car] || 0, 0.5); },
    settings() {
      const TAB = { av: ['Volume', 'Menu music', 'Co-driver voice', 'View', 'Classic camera', 'Speed in', 'Vibration', 'Graphics', 'Shadows', 'Full screen'], data: ['Your name', 'Back up progress', 'Move to another computer', 'Restore progress', 'Friend ghost', 'Erase progress'] };
      document.querySelectorAll('.set > .panel.opt, .set > p.note').forEach(el => { const b = el.querySelector('b'), lab = b ? b.textContent : '', tab = el.tagName === 'P' ? 'data' : TAB.av.includes(lab) ? 'av' : TAB.data.includes(lab) ? 'data' : 'game'; el.hidden = tab !== settingsTab; });
      const v = $('vol'); if (!v) return; v.addEventListener('input', () => { set().vol = +v.value; Audio2.setVol(+v.value); Save.store(); }); const pn = $('pname'); pn.addEventListener('change', () => { Save.d.name = pn.value.replace(/[<>"&]/g, '').slice(0, 16); Save.store(); }); },
  };
  function nextAfter(st) {
    const c = st.country;
    if (st.si + 1 < c.stages.length) return c.stages[st.si + 1];
    if (st.ci + 1 < COUNTRIES.length && unlocked(st.ci + 1)) return COUNTRIES[st.ci + 1].stages[0];
    return null;
  }

  // ----- actions -----
  function act(a, v, el) {
    Audio2.init();
    if (G.esc && a === 'restart') a = 'escgo'; if (G.esc && a === 'quit') a = 'escape';
    if (a === 'escape') { Audio2.back(); show('escape'); return; } if (a === 'tgleg') { Audio2.click(); show(''); $('hud').hidden = false; Touge.leg(2); G.last = performance.now(); return; } if (a === 'tgfmt') { Audio2.click(); Touge.fmt = v; show('escape'); return; } if (a === 'escpaint') { Audio2.click(); Save.d.paint[Escape.car] = +v; Save.store(); show('escape'); return; } if (a === 'escst') { Audio2.click(); Escape.st = v; show('escape'); return; } if (a === 'esccar') { Audio2.click(); Escape.turn(+v); show('escape'); return; } if (a === 'esclv') { Audio2.click(); Escape.lvl = +v; show('escape'); return; } if (a === 'escgo') { Audio2.click(); if (AP.on) apSet(false); escStart(); return; }
    switch (a) {
      case 'title': Audio2.back(); show('title'); break;
      case 'rallies': Audio2.click(); show('rallies'); break;
      case 'circuits': Audio2.click(); show('circuits'); break;
      case 'missions': Audio2.click(); show('missions'); break;
      case 'special': Audio2.click(); show('special'); break;
      case 'driftlist': Audio2.click(); show('driftlist'); break;
      case 'speedway': Audio2.click(); if (AP.on) apSet(false); Audio2.suspend(true); Speedway.open({ exit: () => { Audio2.suspend(false); show('special'); } }); break;
      case 'drift': Audio2.click(); G.cup = false; startStage(v, 'drift'); break;
      case 'lang': Audio2.click(); set().lang = (set().lang || DEFAULT_LANG) === 'th' ? 'en' : 'th'; Save.store(); window.thaiRefresh(); show('title'); break;
      case 'cup': {
        Audio2.click(); const k = v === 'gp' ? 'gp' : 'cup'; if (!Save.d[k] || Save.d[k].done) { Save.d[k] = { i: 0, pts: {} }; Save.store(); }
        G.cup = k; const id = CUPS[k][Save.d[k].i].id; if (!Save.d.seen.help) show('help', id); else startStage(id);
      } break;
      case 'cupreset': Audio2.click(); Save.d[v === 'gp' ? 'gp' : 'cup'] = null; Save.store(); show('circuits'); break;
      case 'diff': Audio2.click(); set().diff = +v; Save.store(); show('circuits'); break;
      case 'rally': Audio2.click(); show('rally', v != null && v !== '' && !isNaN(+v) ? +v : curCountry); break;
      case 'locked': Audio2.deny(); toast('Finish top ' + UNLOCK_POS + ' in ' + COUNTRIES[+v - 1].name); break;
      case 'garage': Audio2.click(); show('garage', v || 'title'); break;
      case 'gprev': Audio2.click(); garageIdx = (garageIdx + CARS.length - 1) % CARS.length; show('garage'); break;
      case 'gnext': Audio2.click(); garageIdx = (garageIdx + 1) % CARS.length; show('garage'); break;
      case 'paint': Audio2.click(); Save.d.paint[CARS[garageIdx].id] = +v; Save.store(); show('garage'); break;
      case 'tune': Audio2.click(); show('tune'); break;
      case 'style': Audio2.click(); styleTry = Object.assign({}, (Save.d.look || {})[CARS[garageIdx].id]); styScroll = 0; styFire = 0; show('style'); break;
      case 'sty': case 'stynum': case 'stypaint': case 'stybuy': { const id = CARS[garageIdx].id, k = el.dataset.k, keep = () => { const L = {}; for (const q in styleTry) if (q === 'num' || styleOwned(q, styleTry[q])) L[q] = styleTry[q]; else if (((Save.d.look || {})[id] || {})[q]) L[q] = Save.d.look[id][q]; (Save.d.look || (Save.d.look = {}))[id] = L; Save.store(); };
        styScroll = (document.querySelector('.styl') || {}).parentNode ? document.querySelector('.styl').parentNode.scrollTop : 0;
        if (a === 'stypaint') { Audio2.click(); Save.d.paint[id] = +v; } else if (a === 'stynum') { Audio2.click(); styleTry.num = ((styleTry.num == null ? 7 : +styleTry.num) + +v + 100) % 100; }
        else if (a === 'sty') { Audio2.click(); styleTry[k] = v; if (k === 'nos') styFire = performance.now() + 3500; if (k === 'fx' && v && !styleTry.neon) styleTry.neon = Object.keys(Save.d.styles || {}).filter(q => q.startsWith('neon:')).map(q => q.slice(5))[0] || 'blue'; }
        else { let ok = 0; for (const q in STYLE) if (styleTry[q] && !styleOwned(q, styleTry[q]) && styleBuy(q, styleTry[q])) ok++; if (ok) { Audio2.buy(); toast('It is yours'); } else Audio2.deny(); }
        keep(); show('style'); } break;
      case 'gback': Audio2.back(); show('garage'); break;
      case 'upbuy': {
        const id = CARS[garageIdx].id, up = Save.d.up || (Save.d.up = {}), u = up[id] || (up[id] = {}), lv = u[v] || 0;
        if (lv < UP_MAX && Save.d.credits >= UP_PRICE[lv]) { Save.d.credits -= UP_PRICE[lv]; u[v] = lv + 1; Save.store(); Audio2.buy(); } else Audio2.deny();
        show('tune');
      } break;
      case 'ecumap': { const id = CARS[garageIdx].id, up = Save.d.up || (Save.d.up = {}), u = up[id] || (up[id] = {}); u.map = +v; Save.store(); Audio2.click(); show('tune'); } break;
      case 'gselect': Audio2.click(); Save.d.car = CARS[garageIdx].id; Save.store(); show('garage'); break;
      case 'gbuy': { const c = CARS[garageIdx]; if (Save.d.credits >= c.price) { Save.d.credits -= c.price; Save.d.owned[c.id] = 1; Save.d.car = c.id; Save.store(); Audio2.buy(); show('garage'); } else Audio2.deny(); } break;
      case 'settings': Audio2.click(); confirmReset = false; show('settings', v || 'title'); break;
      case 'set': {
        const k = el.dataset.k; set()[k] = isNaN(+v) ? v : +v; Save.store(); applySettings(); Audio2.click(); show('settings'); if (k === 'voice' && +v === 1) Audio2.call(['ready', 'crest', 'lhp']);
      } break;
      case 'stab': Audio2.click(); settingsTab = v; tabTurn = true; show('settings'); break;
      case 'askerase': confirmReset = true; show('settings'); break;
      case 'noerase': confirmReset = false; show('settings'); break;
      case 'erase': Save.reset(); confirmReset = false; applySettings(); show('title'); toast('Progress erased'); break;
      case 'full': try { if (document.fullscreenElement) document.exitFullscreen(); else $('stage').requestFullscreen().catch(() => toast('Full screen is not available here')); } catch (e) { toast('Full screen is not available here'); } break;
      case 'drive': Audio2.click(); G.cup = false; if (!Save.d.seen.help) show('help', v); else startStage(v); break;
      case 'go': Save.d.seen.help = 1; Save.store(); startStage(v); break;
      case 'resume': resume(); break;
      case 'pause': if (settingsFrom === 'pause') { show('pause'); } break;
      case 'restart': if (G.W.stage.raid && Save.d.raid) { Save.d.raid.mid = null; Save.store(); } startStage(G.W.stage.id, G.run.mode === 'quali' || G.run.mode === 'drift' ? G.run.mode : G.rivals.length ? 'race' : undefined); break;
      case 'race': Audio2.click(); startStage(v, 'race'); break;
      case 'raid': Audio2.click(); show('raid'); break;
      case 'raidgo': {
        let R = Save.d.raid;
        if (!R || R.done) { if (!RAID_CARS.includes(Save.d.car) || Save.d.credits < RAID_FEE) { Audio2.deny(); break; } Save.d.credits -= RAID_FEE; R = Save.d.raid = { day: 0, tot: { You: 0 }, days: [], cond: null }; RIVAL_NAMES.forEach(n => R.tot[n] = 0); Save.store(); Audio2.buy(); }
        else Audio2.click();
        if (!RAID_CARS.includes(Save.d.car)) { show('garage', 'raid'); break; }
        startStage(RAID[R.day].id, 'race');
      } break;
      case 'rnext': { const R = Save.d.raid; if (!R || R.done) { show('raid'); break; } Audio2.click(); Object.keys(R.tot).forEach(n => { if (n !== 'You' || +v) R.tot[n] += SVC_TIME; }); if (+v) R.cond = null; Save.store(); if (!RAID_CARS.includes(Save.d.car)) show('raid'); else startStage(RAID[R.day].id, 'race'); } break;
      case 'raidquit': Audio2.back(); Save.d.raid = null; Save.store(); show('raid'); break;
      case 'mech': raidCall(G.run); resume(); break;
      case 'guide': Audio2.click(); guideFrom = v === 'pause' ? 'pause' : 'settings'; show('guide'); break;
      case 'guideback': Audio2.back(); show(guideFrom === 'pause' ? 'pause' : 'settings'); break;
      case 'shop': Audio2.click(); shopId = isCustom(CARS[garageIdx].id) ? CARS[garageIdx].id : 'custom'; garageIdx = CARS.findIndex(c => c.id === shopId); if (!Save.d[shopId]) Save.d[shopId] = customDef(); show('shop'); break;
      case 'cslot': { const sn = (Save.d.cslots || 1) + 1; if (sn > CUSTOM_IDS.length || Save.d.credits < CUSTOM_SLOT_PRICE) { Audio2.deny(); break; } Save.d.credits -= CUSTOM_SLOT_PRICE; Save.d.cslots = sn; Audio2.buy(); Save.store(); show('garage'); toast('Workshop slot ' + sn + ' is open'); } break;
      case 'cset': { Audio2.click(); const k = el.dataset.k; Save.d[shopId][k] = isNaN(+v) ? v : +v; applyCustom(shopId, Save.d[shopId]); syncCustom(); Save.store(); show('shop'); } break;
      case 'cpart': { const D = Save.d[shopId], i = CUSTOM_PARTS.findIndex(p => p[0] === v), p = CUSTOM_PARTS[i];
        if (!p || D.parts[v] || i !== customDone(shopId) || Save.d.credits < p[2]) { Audio2.deny(); break; }
        Save.d.credits -= p[2]; D.parts[v] = 1; if (customDone(shopId) >= 5) { Save.d.owned[shopId] = 1; toast('Your car is ready!'); } Audio2.buy(); Save.store(); show('shop'); } break;
      case 'cdrive': Audio2.click(); if (Save.d.owned[shopId]) { Save.d.car = shopId; Save.store(); } show('shop'); break;
      case 'exp': { Audio2.click();
        const nw = new Date(), p2 = (n) => String(n).padStart(2, '0'), day = nw.getFullYear() + '-' + p2(nw.getMonth() + 1) + '-' + p2(nw.getDate()) + '-' + p2(nw.getHours()) + p2(nw.getMinutes()); shareFile('dustline-save-' + day + '.json', savePack()); } break;
      case 'copysave': Audio2.click(); packText(savePack()).then(t => textBox(t)); break;
      case 'pastesave': Audio2.click(); textBox('', (v) => unpackText(v).then(o => { if (!o || o.app !== 'dustline' || o.kind !== 'save' || !o.save) { toast('That is not a Dustline backup'); return; } pendingImp = o; show('settings'); })); break;
      case 'imp': Audio2.click(); pickFile((o) => { if (!o || o.app !== 'dustline' || o.kind !== 'save' || !o.save) { toast('That is not a Dustline backup'); return; } pendingImp = o; show('settings'); }); break;
      case 'impno': Audio2.click(); pendingImp = null; show('settings'); break;
      case 'impyes': { const o = pendingImp; pendingImp = null; if (!o) break; Save.merge(o.save); for (const id in (o.ghosts || {})) if (!(STAGE_BY_ID[id] && STAGE_BY_ID[id].gp && !(o.save && o.save.gpV >= 3))) Save.setGhost(id, o.ghosts[id]); applyAllCustom(); syncCustom(); Save.store(); applySettings(); Audio2.buy(); show('title'); toast('Progress restored'); } break;
      case 'gimp': Audio2.click(); pickFile((o) => {
        if (!o || o.app !== 'dustline' || o.kind !== 'ghost' || !STAGE_BY_ID[o.id] || !o.data) { toast('That is not a Dustline ghost'); return; }
        if (STAGE_BY_ID[o.id].gp && !(o.lay >= 3)) { toast('That ghost is from the old Grand Prix layout'); return; }
        (Save.d.fghost || (Save.d.fghost = {}))[o.id] = { data: o.data, car: o.design && isCustom(o.car) ? 'fcustom' : CAR_BY_ID[o.car] && !isCustom(o.car) ? o.car : 'kestrel', paint: o.design && isCustom(o.car) ? 0 : o.paint || 0, design: o.design && isCustom(o.car) ? cleanDesign(o.design) : null, t: +o.t || 0, name: String(o.name || 'Friend').replace(/[<>"&]/g, '').slice(0, 16) };
        if (set().ghost !== 2) set().ghost = 2; Save.store(); show('settings'); toast('Ghost loaded: ' + STAGE_BY_ID[o.id].name); }); break;
      case 'gshare': { Audio2.click(); const g = Save.ghost(v), b = Save.d.best[v]; if (!g) break; const nm = (Save.d.name || 'driver').replace(/[^A-Za-z0-9]/g, '') || 'driver';
        shareFile('ghost-' + v + '-' + nm + '.json', { app: 'dustline', kind: 'ghost', v: 1, lay: STAGE_BY_ID[v] && STAGE_BY_ID[v].gp ? 3 : undefined, id: v, t: b ? b.t : g.t, car: g.car, paint: g.paint, data: g.data, name: Save.d.name || 'Friend', design: isCustom(g.car) && Save.d[g.car] ? cleanDesign(Save.d[g.car]) : undefined }); } break;
      case 'gpc': { Audio2.click(); const pl = G.run.plan; if (pl) { pl[el.dataset.k] = v; if (el.dataset.k === 'start') { G.run.cmp = v; G.run.used = { [v]: 1 }; } pl.lap = Math.ceil(LAPS / 2); } show('tyres'); } break;
      case 'tyre': Audio2.click(); G.run.tyre = v; if (v !== 'dry' && G.run.plan) { G.run.cmp = null; G.run.used = {}; } show(''); G.state = 'race'; G.last = performance.now(); break;
      case 'laps': Audio2.click(); set().laps = +v; Save.store(); show('circuits'); break;
      case 'qretry': Audio2.click(); startStage(v, 'quali'); break;
      case 'quit': if (G.W.stage.raid) show('raid'); else if (G.W.stage.circuit) show('circuits'); else show('rally', G.W.stage.ci); break;
      case 'champ': Audio2.medal(3); show('champ'); break;
    }
  }
  const KEY_EL = { left: 't-left', right: 't-right', up: 't-gas', down: 't-brake', hb: 't-hb', nos: 't-nos' }, keyHold = {};
  let keysShown = false;
  function botKeys(dt) { /* light the keys or buttons the bot is using; a short tap stays lit long enough to see */
    if (!keysShown || !G.auto || G.attract) return;
    const i = G.input, st = i.steer || 0;
    const v = { left: st < -0.06 ? Math.min(1, -st) : 0, right: st > 0.06 ? Math.min(1, st) : 0, up: i.thr > 0 ? i.thr : 0, down: i.brk > 0 ? 1 : 0, hb: i.hb ? 1 : 0, nos: i.nos ? 1 : 0 };
    for (const k in v) {
      const h = keyHold[k] || (keyHold[k] = { t: 0, f: 0 });
      if (v[k]) { h.t = 0.15; h.f = v[k]; } else h.t -= dt;
      for (const e of [$(KEY_EL[k]), $('h-keys').querySelector('[data-k=' + k + ']')]) { e.classList.toggle('on', h.t > 0); e.style.setProperty('--f', Math.round(h.f * 100) + '%'); }
    }
  }
  function applySettings() {
    const s = set();
    Audio2.setVol(s.vol); Audio2.setMusic(s.music); Audio2.setVoice(s.voice);
    View3D.view = s.view || 'high'; { const m = (s.perf || 'auto') + touchMode; if (perfNow !== m) { perfNow = m; View3D.setPace(s.perf || 'auto'); } } cam.fixed = s.cam === 'fixed'; cam.tight = s.cam === 'tight'; V.quality = s.gfx ? 1 : 0;
    $('h-unit').textContent = s.mph ? 'mph' : 'km/h';
    const auto = s.auto == null ? touchMode : !!s.auto;
    $('touch').classList.toggle('auto', auto);
    const show = !!G.auto && s.botKeys !== 0; /* while the bot drives: show what it is pressing */
    $('touch').hidden = !touchMode || (!!G.auto && !show);
    $('touch').classList.toggle('ghost', show);
    $('h-keys').hidden = touchMode || !show;
    $('stage').classList.toggle('botkeys', show && touchMode);
    if (keysShown && !show) for (const e of $('stage').querySelectorAll('#touch .on, #h-keys .on')) e.classList.remove('on');
    keysShown = show;
    $('h-reset').hidden = !touchMode;
    const bot = $('h-bot'); bot.textContent = G.auto ? 'Bot on' : 'Bot off'; bot.classList.toggle('on', !!G.auto); bot.setAttribute('aria-pressed', String(!!G.auto));
  }
  // bot mode: the robot driver from the title screen takes the wheel (G.auto is its skill, 0 is off)
  function toggleBot() { if (AP.on) { apSet(false); return; } G.auto = G.auto ? 0 : 1; applySettings(); toast(G.auto ? 'Bot is driving' : 'You are driving'); }
  // ---------- autopilot: the bot plays the whole game, picking events, driving, and spending the winnings ----------
  const AP = { on: false, t: 0, cam: 0, camT: 0, snap: null, speed: 1, cam0: null };
  const AP_SPEEDS = [1, 2, 4, 99];
  function apBtn() { const b = $('ap-btn'), sp = $('ap-spd'); b.classList.toggle('on', AP.on); b.setAttribute('aria-pressed', AP.on ? 'true' : 'false'); b.querySelector('span').textContent = AP.on ? 'Auto on' : 'Auto'; sp.hidden = !AP.on; sp.textContent = AP.speed === 99 ? 'Skip' : AP.speed + '×'; }
  let apLock = null, apWhy = '', apRetry = 0;
  function apWake(on, say) { /* keep the screen on while autopilot runs: the browser's screen lock, and a tiny silent looping video as a fallback */
    const v = $('ap-ns');
    if (!on) { if (apLock) { const l = apLock; apLock = null; l.release().catch(() => {}); } try { v.pause(); } catch (e) { /* nothing to stop */ } return; }
    try { v.muted = true; const p = v.play(); if (p) p.catch(() => {}); } catch (e) { /* no video here */ }
    const tell = () => { if (say) setTimeout(() => { if (AP.on) toast(apLock ? 'Screen stays on' : 'Screen may sleep: ' + (apWhy || 'not allowed here')); }, 1900); };
    if (apLock || document.visibilityState !== 'visible') { tell(); return; }
    if (!navigator.wakeLock) { apWhy = 'not offered by this browser'; tell(); return; }
    navigator.wakeLock.request('screen').then(l => { apLock = l; apWhy = ''; l.addEventListener('release', () => { if (apLock === l) apLock = null; }); if (!AP.on) { apLock = null; l.release().catch(() => {}); } tell(); })
      .catch(e => { apWhy = /battery|power/i.test(e && e.message || '') ? 'battery saver is on' : (e && e.name) || 'refused'; tell(); });
  }
  document.addEventListener('pointerdown', () => { if (AP.on && !apLock) apWake(true); }, true); /* a tap is a fresh chance to ask */
  // away from the game the browser stops it; on the way back, autopilot plays on through the time you were gone, quickly and without drawing
  let apHidAt = 0, apOwe = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (AP.on) apHidAt = Date.now(); return; }
    if (!AP.on) { apHidAt = 0; return; }
    apWake(true); /* the screen lock lapses when you switch away */
    const away = apHidAt ? (Date.now() - apHidAt) / 1000 : 0; apHidAt = 0;
    if (away > 5) apCatchUp(Math.min(away, 1800) * Math.min(AP.speed, 4));
  });
  function apCatchUp(sec) { if (Speedway.on) { Speedway.skip(sec); return; } apOwe += sec; if (G.apCatch) return; G.apCatch = true; $('apcatch').hidden = false; setTimeout(apChunk, 0); }
  function apChunk() {
    if (!AP.on || apOwe <= 0) { apOwe = 0; G.apCatch = false; $('apcatch').hidden = true; return; }
    const t0 = performance.now();
    while (performance.now() - t0 < 25 && apOwe > 0 && G.state !== 'loading') {
      if (Speedway.on) { Speedway.skip(apOwe); apOwe = 0; break; }
      const racing = G.W && !G.attract && G.state === 'race' && screen === '';
      if (racing) { for (let i = 0; i < 5 && G.state === 'race'; i++) stepGame(0.1); apOwe -= 0.5; U.hud(G, 0.5); }
      else { apOwe -= 0.5; U.hud(G, 0.5); if (G.state === 'loading') break; }
    }
    const m = Math.max(0, Math.ceil(apOwe)); $('apc-t').textContent = Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ' left';
    setTimeout(apChunk, G.state === 'loading' ? 60 : 0);
  }
  function apSet(on) {
    if (on === AP.on) return; AP.on = on; apWake(on, true);
    if (on) {
      AP.t = 0.8; AP.oval = 0; AP.camT = 6; AP.cam0 = set().cam; Save.d.seen.help = 1; G.apWatch = !set().apKeep; AP.snap = set().apKeep ? null : JSON.stringify(Save.d);
      if (G.W && !G.attract) G.auto = 1; toast('Autopilot on');
    } else {
      G.auto = 0; AP.speed = 1; if (AP.cam0) set().cam = AP.cam0; G.apWatch = false;
      if (AP.laps) { set().laps = AP.laps; AP.laps = 0; Save.store(); }
      if (AP.snap) { const keep = Save.d.set; Save.merge(JSON.parse(AP.snap)); Save.d.set = keep; AP.snap = null; applyAllCustom(); syncCustom(); Save.store(); show('title'); toast('Autopilot off: nothing was kept'); BotLog.add('ปิดออโต้: คืนค่าเดิม รถที่ซื้อและอัปเกรดระหว่างออโต้ไม่ถูกเก็บ', 'Auto off: everything is as before, purchases and upgrades were not kept'); }
      else toast('Autopilot off: you are driving');
    }
    applySettings(); apBtn();
  }
  function apFit(id, kind) { const f = carNums(tunedSpec(id)).fit; return kind === 'raid' ? f.sand : kind === 'circ' ? f.tar : (f.grav + f.snow + f.tar * 0.5) / 2.5; }
  function apCarFor(kind) { /* the owned car that suits the next event best */
    const own = CARS.filter(c => Save.d.owned[c.id] && (kind !== 'raid' || RAID_CARS.includes(c.id)) && (!isCustom(c.id) || customDone(c.id) >= 5));
    own.sort((a, b) => apFit(b.id, kind) - apFit(a.id, kind)); return own[0];
  }
  const PART_TH = { e: 'เครื่องยนต์', t: 'ยาง', s: 'ช่วงล่าง', b: 'เบรก', n: 'ไนโตร', w: 'ลดน้ำหนัก', u: 'เทอร์โบ', g: 'เกียร์', c: 'ECU' };
  const KIND_TH = { rally: 'ทางแรลลี่', circ: 'สนามวนรอบ', raid: 'ทะเลทรายและทางไกล' }, KIND_EN = { rally: 'rally roads', circ: 'circuits', raid: 'the long raid' };
  const DRIFT_PICK = ['sabre', 'kestrel', 'volpe', 'falco', 'hopper', 'tuk', 'bushman', 'tundra', 'pikku']; /* best sliders first */
  function apShop(kind) { /* buy a better car when there is money to spare, then upgrade the one that will drive */
    const cur = apCarFor(kind), curF = cur ? apFit(cur.id, kind) : 0, reserve = kind === 'raid' ? RAID_FEE + 500 : 1500;
    const buy = CARS.filter(c => !Save.d.owned[c.id] && !isCustom(c.id) && c.price > 0 && Save.d.credits - c.price >= reserve && (kind !== 'raid' || RAID_CARS.includes(c.id)))
      .map(c => [c, apFit(c.id, kind)]).filter(x => x[1] > curF + 0.06).sort((a, b) => b[1] - a[1])[0];
    if (buy) { Save.d.credits -= buy[0].price; Save.d.owned[buy[0].id] = 1; BotLog.add('ซื้อรถ ' + buy[0].name + ' (−' + buy[0].price + ' เครดิต) เหมาะกับ' + KIND_TH[kind] + 'กว่าคันเดิม', 'Bought ' + buy[0].name + ' (−' + buy[0].price + ' cr): better on ' + KIND_EN[kind]); }
    const car = apCarFor(kind); if (!car) return null; Save.d.car = car.id;
    const order = kind === 'raid' ? ['s', 'e', 't', 'w', 'n', 'u', 'b', 'g', 'c'] : kind === 'circ' ? ['e', 't', 'u', 'w', 'b', 'g', 'n', 'c', 's'] : ['e', 's', 't', 'u', 'w', 'b', 'g', 'n', 'c'];
    const up = Save.d.up || (Save.d.up = {}), u = up[car.id] || (up[car.id] = {});
    for (let k = 0; k < 2; k++) {
      const p = order.map((id, i) => [id, (u[id] || 0) * 10 + i]).filter(x => (u[x[0]] || 0) < UP_MAX).sort((a, b) => a[1] - b[1])[0];
      if (!p) break; const pr = UP_PRICE[u[p[0]] || 0]; if (Save.d.credits - pr < reserve) break;
      Save.d.credits -= pr; u[p[0]] = (u[p[0]] || 0) + 1;
      const g = UPGRADES.find(x => x.id === p[0]);
      BotLog.add('อัป' + PART_TH[p[0]] + ' ' + car.name + ' เป็นขั้น ' + u[p[0]] + '/' + UP_MAX + ' (−' + pr + ' เครดิต)', 'Upgraded ' + g.name.toLowerCase() + ' on ' + car.name + ' to ' + u[p[0]] + '/' + UP_MAX + ' (−' + pr + ' cr)');
    }
    Save.store(); return car;
  }
  function apSay(kind, st) { const c = CAR_BY_ID[Save.d.car], n = st ? st.name : 'Rally Raid';
    BotLog.add('เลือกแข่ง ' + n + ' ใช้ ' + c.name + ' (รถที่มีซึ่งเหมาะกับ' + KIND_TH[kind] + 'ที่สุด)', 'Next: ' + n + ' in the ' + c.name + ' (best owned car for ' + KIND_EN[kind] + ')'); }
  function apNext() { /* rallies, then a cup, then the raid; anything already under way is finished first */
    G.auto = 1; Save.d.seen.help = 1;
    const R = Save.d.raid;
    if (Save.d.credits < 15000 && (AP.oval || 0) < 3) { AP.oval = (AP.oval || 0) + 1; apOval(); return; } /* short of money: the oval pays best. Three at most, then something else. A raid or cup under way is saved and waits */
    AP.oval = 0; apOvalUp(15000); /* the dear last steps are bought when there is plenty */
    if (R && !R.done && R.day > 0 && !R.mid && RAID_CARS.includes(Save.d.car)) { const c = R.cond, fix = c && (c.susp < 0.6 || c.tyre < 0.5) ? 1 : 0; BotLog.add(fix ? 'ให้ช่างซ่อมก่อนเริ่มวันใหม่: ยางหรือช่วงล่างสึกมาก' : 'ไม่ซ่อม ออกวันใหม่เลย: รถยังดีอยู่', fix ? 'Repairing before the next day: tyres or suspension are badly worn' : 'No repair: the car is still fine'); act('rnext', fix); return; }
    if (R && !R.done) { if (apShop('raid')) { apSay('raid'); act('raidgo'); return; } }
    for (const k of ['cup', 'gp']) { const c = Save.d[k]; if (c && !c.done && c.i > 0) { apShop('circ'); apSay('circ', CUPS[k][c.i]); act('cup', k); return; } }
    const k = Save.d.apk = ((Save.d.apk || 0) + 1) % 10;
    if (k === 2 || k === 5) { apDrift(); return; }
    if (k === 9 && apMission()) return;
    if (k === 3) { apShop('circ'); apSay('circ', CUPS.cup[0]); act('cup', 'cup'); return; }
    if (k === 6 && apShop('raid') && Save.d.credits >= RAID_FEE) { apSay('raid'); act('raidgo'); return; }
    if (k === 7) { apShop('circ'); BotLog.add('เลือกแข่ง Grand Prix ' + CUPS.gp[0].name + ' (ใช้รถ Formula)', 'Next: Grand Prix ' + CUPS.gp[0].name + ' (Formula cars)'); act('cup', 'gp'); return; }
    apShop('rally'); apSay('rally', nextStage()); act('drive', nextStage().id);
  }
  let ovalNote = '';
  function apOvalUp(keep) { ovalNote = ''; /* one step on the Dustline 500 car, the least upgraded part first */
    const u = Speedway.ups(), q = ['a', 'e', 's', 'p'].map((id, i) => [id, (u[id] || 0) * 10 + i]).filter(x => (u[x[0]] || 0) < 3).sort((a, b) => a[1] - b[1])[0], price = q && Speedway.UP_COST[u[q[0]] || 0];
    if (q && Save.d.credits - price >= keep && Speedway.buyUp(q[0])) { const g = Speedway.UPS.find(x => x.id === q[0]); ovalNote = (set().lang || DEFAULT_LANG) === 'th' ? 'เพิ่งซื้อ' + g.th + ' −' + price : 'Bought ' + g.en.toLowerCase() + ' −' + price; BotLog.add('อัป' + g.th + ' รถ Dustline 500 เป็นขั้น ' + u[q[0]] + '/3 (−' + price + ' เครดิต)', 'Upgraded ' + g.en.toLowerCase() + ' on the Dustline 500 car to ' + u[q[0]] + '/3 (−' + price + ' cr)'); }
  }
  function apOval() { /* earn money in the Dustline 500 */
    apOvalUp(0); /* the oval has no entry fee, so everything can go into the car */
    BotLog.add('เงินเหลือน้อย ไปหาเงินที่ Dustline 500 (10 รอบ)', 'Short of money: racing the Dustline 500 (10 laps)');
    Audio2.suspend(true);
    Speedway.open({ note: ovalNote, auto: AP.speed, laps: 10, speed: (n) => { AP.speed = n; apBtn(); }, stop: () => apSet(false),
      keep: (dt) => { if (!apLock && (apRetry -= dt) <= 0) { apRetry = 15; apWake(true); } },
      done: (p, pr, r) => BotLog.add('จบ Dustline 500 อันดับ ' + p + (pr ? ' ได้ ' + pr + ' เครดิต' : '') + ' เข้าพิต ' + r.me.stops + ' ครั้ง', 'Finished the Dustline 500 in P' + p + (pr ? ', +' + pr + ' cr' : '') + ', pit stops: ' + r.me.stops),
      exit: () => { Audio2.suspend(false); show('title'); AP.t = 2; } });
  }
  function apDrift() { /* the drift contest: the circuit with the poorest medal, in the car that slides best */
    apShop('circ'); Save.d.car = DRIFT_PICK.find(id => Save.d.owned[id]) || Save.d.car;
    const book = Save.d.drift || {}, list = driftCircuits().slice().sort((a, b) => ((book[a.id] || {}).medal || 0) - ((book[b.id] || {}).medal || 0) || ((book[a.id] || {}).score || 0) - ((book[b.id] || {}).score || 0));
    const c = list[0], n = CAR_BY_ID[Save.d.car].name;
    BotLog.add('เลือกแข่งดริฟต์ ' + c.name + ' ใช้ ' + n, 'Next: drift contest at ' + c.name + ' in the ' + n); act('drift', c.id);
  }
  function apMission() { /* go after a mission that needs a particular event */
    const done = Save.d.missions || {};
    const want = ['harbour', 'long', 'gppod'].filter(id => !done[id]);
    if (!want.length) return false;
    const id = want[(Save.d.apm = (Save.d.apm || 0) + 1) % want.length], m = MISSIONS.find(x => x.id === id);
    if (id === 'long') { apShop('circ'); AP.laps = set().laps || 3; set().laps = 5; BotLog.add('ตามภารกิจ: แข่ง 5 รอบ', 'Mission: ' + m.name + ', a 5-lap race'); act('drive', CUPS.cup[0].id); return true; }
    const c = CUPS.gp.find(x => x.harbour); apShop('circ');
    BotLog.add('ตามภารกิจ: แข่งที่ ' + c.name, 'Mission: ' + m.name + ' at ' + c.name); act('drive', c.id); return true;
  }
  function apTick(dt) {
    botWatch();
    if (!AP.on || Speedway.on) return;
    if (!apLock && (apRetry -= dt) <= 0) { apRetry = 15; apWake(true); } /* the lock can lapse: ask again now and then */
    const racing = G.W && !G.attract && (G.state === 'race' || G.state === 'count') && screen === '';
    if (racing) {
      G.auto = 1; if (G.apCatch) return;
      if (AP.speed === 99) { const t0 = performance.now(); while (performance.now() - t0 < 14 && G.state === 'race' && G.run.state !== 'done') stepGame(0.1); }
      else if (G.state === 'race') for (let i = 1; i < AP.speed; i++) stepGame(dt * gamePace());
      if ((AP.camT -= dt) <= 0) { AP.camT = 16; set().cam = ['chase', 'tight', 'fixed'][AP.cam++ % 3]; applySettings(); }
      return;
    }
    if (G.state === 'loading' || screen === 'pause' || screen === '') return;
    if ((AP.t -= dt) > 0) return;
    AP.t = 1;
    if (screen === 'quali') { const b = $('ui').querySelector('[data-a=race]'); if (b) act('race', b.dataset.v); return; }
    if (screen === 'rday') { apNext(); AP.t = 2; return; }
    if (screen === 'tyres') { const b = $('ui').querySelector('.btn.go'); if (b) b.click(); return; }
    if (['results', 'cresults', 'dresults', 'dnf', 'champ'].includes(screen)) { if (AP.seen !== results) { AP.seen = results; AP.t = AP.speed === 99 ? 1.2 : 4; return; } }
    if (AP.laps) { set().laps = AP.laps; AP.laps = 0; } /* back to your own race length */
    apNext(); AP.t = 2;
  }
  U.apTick = apTick;
  function toAttract() {
    G.attract = true; G.run = makeRun(G.W, 'kestrel', 0); G.rivals = []; G.ghost = null; G.ghostRec = null; G.state = 'attract'; debris.length = 0; results = null;
    $('hud').hidden = true;
  }
  const TYRE_NAME = { dry: 'Road tyres', gravel: 'Gravel tyres', sand: 'Sand tyres', mud: 'Mud tyres', wet: 'Wet tyres', snow: 'Snow tyres' };
  const TYRE_TH = { dry: 'ยางถนนเรียบ', gravel: 'ยางกรวด', sand: 'ยางทราย', mud: 'ยางโคลน', wet: 'ยางฝน', snow: 'ยางหิมะ' };
  const SURF_TH = { tarmac: 'ลาดยาง', gravel: 'กรวด', dirt: 'ดินแดง', sand: 'ทราย', snow: 'หิมะ', ice: 'น้ำแข็ง', mud: 'โคลน', cobble: 'หินปูถนน', wood: 'สะพาน' };
  function botWatch() { /* the bot's car has just stopped for service: say why */
    const r = G.run; if (!r || G.attract || !G.auto) return;
    const busy = r.svcT > 0; if (busy && !r._logSvc) {
      const c = r.cond || {}, why = [];
      if (c.fuel < 0.6) why.push(['น้ำมันเหลือ ' + Math.round(c.fuel * 100) + '%', 'fuel ' + Math.round(c.fuel * 100) + '%']);
      if (c.tyre < 0.6) why.push(['ยางสึก', 'worn tyres']);
      if (c.susp < 0.6) why.push(['ช่วงล่างเสียหาย', 'damaged suspension']);
      if (c.hot) why.push(['เครื่องร้อน', 'hot engine']);
      if (tyreWrong(r, G.W)) why.push(['อากาศเปลี่ยน ต้องเปลี่ยนยาง', 'weather changed, new tyres']);
      BotLog.add('เข้าจุดซ่อม' + (why.length ? ': ' + why.map(w => w[0]).join(', ') : ''), 'Service stop' + (why.length ? ': ' + why.map(w => w[1]).join(', ') : ''));
    }
    r._logSvc = busy;
  }
  function botResult(run, o) { /* how the bot's event ended and what it paid */
    if (!(G.auto || AP.on) || !o || run.mode === 'quali') return;
    if (o.drifted) { BotLog.add('จบดริฟต์ ' + run.W.stage.name + ' ได้ ' + o.score + ' แต้ม (+' + o.credits + ' เครดิต)', 'Drift at ' + run.W.stage.name + ': ' + o.score + ' points (+' + o.credits + ' cr)'); return; }
    const pos = o.pos || run.place, cr = o.raid ? o.prize : o.credits;
    BotLog.add('จบ ' + run.W.stage.name + (pos ? ' อันดับ ' + pos : '') + (cr ? ' ได้ ' + cr + ' เครดิต' : ''), 'Finished ' + run.W.stage.name + (pos ? ' in P' + pos : '') + (cr ? ', +' + cr + ' cr' : ''));
  }
  function mixHtml(W) { return surfMix(W).filter(m => m[1] >= 0.03).map(m => '<span>' + SURFS[SURF[m[0]]].name + '</span> <b>' + Math.round(m[1] * 100) + '%</b>').join(' · '); }
  function startStage(id, mode) {
    const st = STAGE_BY_ID[id];
    if (!mode || st.raid) mode = st.raid ? 'race' : st.circuit && set().quali !== 0 ? 'quali' : 'race';
    LAPS = st.raid ? 1 : mode === 'drift' ? DRIFT_LAPS : st.circuit ? (set().laps || 3) : 3; // a circuit race starts with a qualifying lap unless it is turned off
    if (mode === 'quali' || mode === 'drift' || !st.circuit) G.grid = null;
    if (st.raid) G.grid = Save.d.raid && Save.d.raid.day > 0 ? raidTable(Save.d.raid).map(r => r.name) : null; /* from day 2 the raid leader starts at the front */
    lastStage = st; results = null;
    show(''); $('hud').hidden = true;
    $('l-ss').textContent = (st.raid ? 'Rally Raid · ' + st.country.name : st.circuit ? st.country.name + ' · ' + LAPS + ' laps' : st.country.rally + ' · SS' + (st.si + 1)) + ' · ' + kmOf(miniOf(st).len).toFixed(1) + ' km · ' + TOD_NAME[st.tod] + ' · ' + WX_NAME[st.weather];
    $('l-name').textContent = st.name; $('l-blurb').textContent = st.blurb; $('l-bar').style.width = '0'; $('loading').hidden = false;
    try { drawMini($('l-map'), st, 12, 3); } catch (e) { /* no map for this one */ }
    { const wxN = { clear: 'Clear', rain: 'Rain', snow: 'Snow', sand: 'Sandstorm', fog: 'Fog' }, base = st.weather || 'clear', cl = st.clim || CLIM[st.country.id];
      const ty = condFor({ stage: st }, base === 'rain' ? 'rain' : base === 'snow' ? 'snow' : 'clear'), may = set().wxChange !== 0 && cl && base !== 'fog' && mode !== 'quali' && mode !== 'drift';
      $('l-wx').innerHTML = '<div><span>Surface</span> <b>' + SURFS[SURF[st.country.surf]].name + '</b></div><div><span>Weather</span> <b>' + wxN[base] + '</b></div>' + (may ? '<div><span>' + (base === 'clear' || base === 'fog' ? 'It may turn to' : 'It may clear, or stay') + '</span> <b>' + (base === 'clear' || base === 'fog' ? wxN[cl] : wxN[base]) + '</b></div>' : '') + '<div><span>Suggested tyres</span> <b>' + TYRE_NAME[ty] + '</b></div>'; }
    Audio2.music(false); Audio2.silence();
    const fg = Save.d.fghost && Save.d.fghost[id], g = mode === 'drift' ? null : set().ghost === 2 && fg ? fg : set().ghost ? Save.ghost(id) : null; /* a friend's ghost when there is one and it is chosen */
    if (g && g === fg && g.design) applyCustom('fcustom', g.design); /* their own car, shaped as they built it */
    const same = G.W && G.W.stage.id === id && G.W.bakedAll;
    const done = () => {
      $('loading').hidden = true; $('hud').hidden = false;
      noteIdx = 0; saidTo = -1; voiced = -1; noteKey = ''; lastSurf = -1; surfT = 0; deltaT = 0;
      $('h-notes').innerHTML = ''; $('h-delta').hidden = true; $('h-count').hidden = true; $('h-wrong').hidden = true;
      $('hud').classList.toggle('race', !!st.circuit && mode === 'race'); $('hud').classList.toggle('easy', set().ease === 'easy');
      $('h-ss').textContent = st.circuit ? (mode === 'quali' ? 'Qualifying' : mode === 'drift' ? 'Drift contest' : st.name) : 'SS' + (st.si + 1) + ' ' + st.name;
      // split ticks on the progress bar
      const tr = G.W.track, pr = $('h-prog'); pr.querySelectorAll('b').forEach(b => b.remove());
      for (const s of tr.splits) { const b = document.createElement('b'); b.style.left = ((s - tr.startI) / (tr.finishI - tr.startI) * 100) + '%'; pr.appendChild(b); }
      mapBase = makeCanvas(84, 84); mapBase.info = drawMini(mapBase, st, 8, 2);
      { const inf = mapBase.info, c = mapBase.getContext('2d'), T = G.W.track; /* the service and refuel stops on the map */
        for (const s of (T.svc || [])) { const x = inf.ox + (T.x[s.i] - inf.m.x0) * inf.sc, y = inf.oy + (T.y[s.i] - inf.m.y0) * inf.sc; c.fillStyle = '#1d1d24'; c.fillRect(x - 4, y - 4, 8, 8); c.fillStyle = '#f6c62c'; c.fillRect(x - 3, y - 3, 6, 6); } }
      applySettings();
      G.W.bakedAll = true;
      if (st.raid && Save.d.raid && Save.d.raid.cond) { const c = Save.d.raid.cond; G.run.cond = { heat: 0, tyre: c.tyre, susp: c.susp, fuel: 1, hot: false, pull: 1 }; } /* yesterday's wear, if the crew did not service the car */
      const M = st.raid && Save.d.raid && Save.d.raid.mid && Save.d.raid.mid.day === Save.d.raid.day ? Save.d.raid.mid : null;
      if (M) { raidResume(G, M); toast('Day resumed at the refuel stop'); }
      if (mode !== 'quali' && mode !== 'drift' && !M && !AP.on && (st.gp || (!G.auto && set().ease !== 'easy'))) { G.state = 'paused'; show('tyres'); } else if (mode !== 'quali' && mode !== 'drift' && !M && !st.gp) { const ty = G.run.tyre, top = surfMix(G.W)[0], sf = SURFS[SURF[top[0]]].name, pc = Math.round(top[1] * 100) + '%';
        if (G.auto || AP.on) BotLog.add('ใส่' + TYRE_TH[ty] + ': ทางเป็น' + SURF_TH[top[0]] + ' ' + pc, TYRE_NAME[ty] + ': the road is ' + pc + ' ' + sf.toLowerCase()); else toast(TYRE_NAME[ty]); } /* pick tyres before the start; in easy mode the crew picks, but a grand prix strategy is always yours (autopilot picks its own) */
    };
    const gpCar = st.gp ? 'formula' : Save.d.car; /* a grand prix is raced in Formula cars */
    loadStage(id, gpCar, Save.d.paint[gpCar] || 0, { ghost: g && (!st.gp || g.car === 'formula') ? g : null, mode, grid: mode === 'race' ? G.grid : null }).then(done);
  }
  function escStart() { // the disaster run: no tyres to pick, no notes to read. Straight to it
    const st = STAGE_BY_ID[Escape.st], car = Escape.car, th = (set().lang || DEFAULT_LANG) === 'th'; if (View3D.view === '2d') View3D.view = 'high'; lastStage = st; results = null; G.grid = null; show(''); $('hud').hidden = true;
    const tg = st.touge; $('l-ss').textContent = tg ? th ? 'ดริฟท์คู่ลงเขา' : 'Tandem drift' : th ? 'หนีภัยพิบัติ' : 'Disaster escape'; $('l-name').textContent = th ? ESC_ST[Escape.st].th : ESC_ST[Escape.st].en; $('l-blurb').textContent = tg ? th ? (Touge.fmt === 'race' ? 'กลางคืน สองคัน ถนนเส้นเดียว ใครถึงตีนเขาก่อนชนะ' : 'กลางคืน สองคัน ถนนเส้นเดียว ยกแรกคุณนำ ยกสองคุณตาม') : 'Night, two cars, one road down.' : Escape.st === 'esc2' ? th ? 'ขบวนกู้ภัย UN 4 คัน รับคนตามทางลงจากเขา ก่อนหิมะจะตามทัน' : 'Four UN trucks. Pick people up on the way down.' : th ? 'อย่าให้ลาวาตามทัน กระโดดข้ามถนนที่ขาด หลบลูกไฟ แล้วหนีไปให้สุดทาง' : 'Stay ahead of the lava, jump the broken road, dodge the fire.'; $('l-bar').style.width = '0'; $('l-wx').innerHTML = ''; $('loading').hidden = false; try { drawMini($('l-map'), st, 12, 3); } catch (e) { /* no map */ }
    Audio2.music(false); Audio2.silence();
    loadStage(st.id, car, Save.d.paint[car] || 0, { mode: tg ? 'drift' : 'race' }).then(() => { (tg ? Touge : Escape).begin(Escape.lvl); $('loading').hidden = true; $('hud').hidden = false; noteIdx = 0; saidTo = -1; voiced = -1; noteKey = ''; lastSurf = -1; surfT = 0; deltaT = 0; $('h-notes').innerHTML = ''; $('h-delta').hidden = true; $('h-count').hidden = true; $('h-wrong').hidden = true; $('hud').classList.remove('race'); $('hud').classList.toggle('snow', Escape.st === 'esc2'); mapBase = null; applySettings(); G.W.bakedAll = true; });
  }
  function pause() { if (G.state !== 'race' || G.run.state === 'done') return; G.state = 'paused'; Audio2.silence(); show('pause'); }
  function resume() { if (G.state !== 'paused') return; show(''); G.state = 'race'; G.last = performance.now(); }

  // ----- HUD -----
  function arrowSVG(n) {
    if (n.kind !== 'turn') {
      const p = n.kind === 'jump' ? 'M6 30 Q22 2 38 30' : n.kind === 'water' ? 'M4 20q5-7 9 0t9 0 9 0 9 0M4 30q5-7 9 0t9 0 9 0 9 0' : n.kind === 'bridge' ? 'M4 16h36M4 30h36M12 16v14M22 16v14M32 16v14' : 'M8 8h28v28H8z';
      return '<svg viewBox="0 0 44 44"><path d="' + p + '" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    const deg = n.hp ? 172 : n.sq ? 90 : [150, 115, 85, 60, 38, 20][n.sev - 1], a = deg * Math.PI / 180, d = n.dir;
    // stem up, then an arc toward the turn
    const r = n.hp ? 8 : 12, cx = 22 + d * r - d * (n.hp ? 4 : 0), y0 = 24;
    const ex = cx - d * r * Math.cos(a), ey = y0 - r * Math.sin(a);
    const tx = d * Math.sin(a), ty = -Math.cos(a); // direction at the end
    const hx = ex + tx * 9, hy = ey + ty * 9;
    const sx = cx - d * r;
    return '<svg viewBox="0 0 44 44"><path d="M' + sx + ' 40V' + y0 + 'A' + r + ' ' + r + ' 0 0 ' + (d > 0 ? 1 : 0) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1) + 'L' + hx.toFixed(1) + ' ' + hy.toFixed(1) + '" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M' + (hx + tx * 7).toFixed(1) + ' ' + (hy + ty * 7).toFixed(1) + 'L' + (hx - ty * 7).toFixed(1) + ' ' + (hy + tx * 7).toFixed(1) + 'L' + (hx + ty * 7).toFixed(1) + ' ' + (hy - tx * 7).toFixed(1) + 'z" fill="currentColor"/></svg>';
  }
  function noteCard(n, cls) {
    const col = n.kind === 'turn' ? SEV_COL[n.hp ? 1 : n.sev] : n.kind === 'finish' ? '#ffffff' : '#ffd23f';
    let big, small = '';
    if (n.kind === 'turn') { big = n.hp ? 'HP' : n.sq ? 'SQ' : String(n.sev); small = (n.dir < 0 ? 'left' : 'right') + (n.long ? ' long' : '') + (n.hp ? ' hairpin' : n.sq ? ' square' : ''); }
    else { big = ({ jump: 'Crest', water: 'Water', bridge: 'Bridge', finish: 'Finish' })[n.kind]; }
    return '<div class="pn ' + (cls || '') + '" style="--c:' + col + '">' + (n.kind === 'finish' ? '' : arrowSVG(n)) + '<div>' + big + (small ? '<small>' + small + '</small>' : '') + '</div></div>';
  }
  U.hud = (G, dt) => {
    apTick(dt);
    botKeys(dt);
    ang += dt * 0.9;
    const tc = $('turn');
    if (tc) { if (screen === 'champ') { const m = getModel('trophy'); bakeModel(m, 96); const c = tc.getContext('2d'); c.clearRect(0, 0, 96, 72); drawBaked(c, m, 48, 52, ang); } else drawCar(tc, CARS[garageIdx].id, Save.d.paint[CARS[garageIdx].id] || 0, ang); }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
    pollPad();
    if (!G.run || $('hud').hidden) return;
    const run = G.run, car = run.car, tr = G.W.track;
    $('h-time').textContent = fmtTime(run.state === 'done' ? run.finishT : run.t + run.penalty);
    const kmh = car.speed / 7.5 * 3.6 * SPD_SHOW;
    $('h-speed').textContent = Math.round(set().mph ? kmh * 0.621 : kmh);
    $('h-gear').textContent = car.vf < -2 ? 'R' : car.gear;
    $('h-prog').firstElementChild.style.width = clamp((car.fi - tr.startI) / ((run.mode === 'quali' ? tr.startI + tr.lap : run.mode === 'drift' ? tr.startI + tr.lap * DRIFT_LAPS : tr.finishI) - tr.startI) * 100, 0, 100) + '%';
    if (countT > 0) { countT -= dt; if (countT <= 0) $('h-count').hidden = true; }
    if (deltaT > 0) { deltaT -= dt; if (deltaT <= 0) $('h-delta').hidden = true; }
    const wrong = run.wrongT > 1.2; if (wrong && $('h-wrong').hidden) Audio2.call(['wrong']);
    $('h-wrong').hidden = !wrong;
    // surface call-outs
    if (car.on && car.surf !== lastSurf && run.state === 'run') { if (lastSurf >= 0 && car.surf < 9) { $('h-surf').textContent = SURFS[car.surf].name; $('h-surf').hidden = false; surfT = 2.2; } lastSurf = car.surf; }
    if (surfT > 0) { surfT -= dt; if (surfT <= 0) $('h-surf').hidden = true; }
    // pace notes
    if (set().notes && !G.esc && run.state !== 'done') {
      const notes = tr.notes;
      while (noteIdx < notes.length && (notes[noteIdx].i1 != null ? Math.min(notes[noteIdx].i + 6, notes[noteIdx].i1) : notes[noteIdx].i) < car.fi) noteIdx++;
      const look = (car.speed * 2.3 * gamePace() + 90) / STEP; /* the same warning in real seconds at any pace */
      const a = notes[noteIdx], b = notes[noteIdx + 1];
      const showA = a && a.i - car.fi < look, showB = showA && b && b.i - car.fi < look * 1.6;
      const key = (showA ? noteIdx : -1) + ':' + (showB ? 1 : 0);
      if (key !== noteKey) {
        noteKey = key;
        $('h-notes').innerHTML = (showA ? noteCard(a) : '') + (showB ? noteCard(b, 'nx') : '');
        // each corner is called once: on its own, or as the "into" on the end of the call before it. Ordinary corners stay on the cards only
        if (showA) {
          const quiet = (n) => n.kind === 'turn' && !n.hp && !n.sq && n.sev > 2; // the voice keeps to what can catch you out: ones, twos, hairpins, square corners, crests, water, bridges, the finish
          const keyOf = (n) => n.kind === 'jump' ? 'crest' : n.kind === 'bridge' ? 'bridge' : n.kind === 'water' ? 'water' : n.kind === 'finish' ? 'finish' : (n.dir < 0 ? 'l' : 'r') + (n.hp ? 'hp' : n.sq ? 'sq' : n.sev + (n.long ? 'l' : ''));
          const t = [];
          if (noteIdx > saidTo) { saidTo = noteIdx; if (!quiet(a)) { t.push(keyOf(a)); voiced = noteIdx; } }
          if (showB && b.into && b.kind === 'turn' && noteIdx + 1 > saidTo && !quiet(b)) { if (voiced === noteIdx) t.push('into'); t.push(keyOf(b)); saidTo = voiced = noteIdx + 1; }
          if (t.length) Audio2.call(t);
        }
      }
    } else if (noteKey !== '') { noteKey = ''; $('h-notes').innerHTML = ''; }
    $('h-pos').hidden = !G.rivals.length;
    { const D = run.mode === 'drift' && run.drift, e = $('h-drift'); e.hidden = run.mode !== 'drift';
      if (!e.hidden) { $('h-dscore').textContent = grp(Math.round(D ? D.score : 0)); $('h-dchain').textContent = D && D.lost > 0 ? '✕' : D && D.chain > 5 ? '+' + Math.round(D.chain) + ' ×' + D.mult : ''; } }
    { const e = $('h-gp'), txt = G.W.stage.gp && run.state === 'run' ? (G.vsc ? 'Virtual Safety Car' : run.lim ? 'Pit limiter 80' : run.drs ? 'DRS' : '') : ''; if (e._t !== txt) { e._t = txt; e.textContent = txt; e.hidden = !txt; e.className = G.vsc ? 'vsc' : run.drs ? 'drs' : ''; } }
    if (G.rivals.length && (towerT -= dt) <= 0) { // the timing tower: everyone in order, with the gap to the leader
      towerT = 0.25;
      const lap = clamp(Math.floor((car.fi - tr.startI) / tr.lap) + 1, 1, LAPS), ord = raceOrder(G), lead = ord[0], st0 = G.W.stage; $('h-pos').classList.toggle('many', ord.length > 4);
      const t = '<small>' + (tr.raid ? 'Day ' + (G.W.stage.si + 1) + ' of 7' : 'LAP ' + lap + '/' + LAPS) + '</small>' + ord.map((r, i) => { const g = i ? gapTo(r, lead, run.t) : null; return '<div' + (r === run ? ' class="me"' : '') + '><u>' + (i + 1) + '</u><span>' + (r === run ? 'You' : r.name) + (r.svcT > 0 || r.callT ? '<i class="pst">' + (r.svcT > 0 && r.svcKind === 'fuel' ? 'Pit' : 'Mech') + '</i>' : '') + (r.cmp ? '<b class="cmp cmp' + r.cmp + '">' + r.cmp + '</b>' : st0.gp && r.tyre === 'wet' ? '<b class="cmp cmpW">W</b>' : '') + (r.drs ? '<b class="cmp cmpD">DRS</b>' : '') + '</span><em>' + (g == null ? '' : '+' + g.toFixed(1)) + '</em></div>'; }).join('');
      if ($('h-pos').innerHTML !== t) $('h-pos').innerHTML = t;
    }
    // start lights: five come on one by one, and the race starts when they all go out
    const Ls = $('h-lights'), lit = G.rivals.length > 0 && run.state === 'count';
    Ls.hidden = !(lit || (G.rivals.length && run.state === 'run' && run.t < 0.7));
    if (!Ls.hidden) { const n = lit ? clamp(Math.floor((3.3 - run.count) / 0.6) + 1, 0, 5) : 0; if (n !== Ls._n) { if (n > (Ls._n || 0)) Audio2.beep(1); Ls._n = n; [...Ls.children].forEach((e, i) => e.classList.toggle('on', i < n)); } Ls.classList.toggle('go', !lit); }
    // nitro and the tow
    const cap = run.nosCap || 0; $('h-nos').hidden = !cap;
    if (cap) { const nb = $('h-nos'), sec = run.nos.toFixed(1) + 's'; nb.querySelector('i').style.width = (run.nos / cap * 100).toFixed(1) + '%'; nb.classList.toggle('on', !!run.boosting); if (nb._s !== sec) { nb._s = sec; nb.querySelector('em').textContent = sec; } }
    $('t-nos').classList.toggle('empty', !(run.nos > 0)); $('t-nos').hidden = !cap;
    $('h-tow').hidden = !(run.tow > 0.15 && run.state === 'run');
    // car condition: four gauges, a warning the first time each one gets low, and the service stop
    const cd = run.cond;
    if (cd && (condT -= dt) <= 0) {
      condT = 0.15; const vals = { heat: 1 - cd.heat, tyre: cd.tyre, susp: cd.susp, fuel: cd.fuel }, wn = run._warn || (run._warn = {});
      for (const k in vals) { const e = $('h-c-' + k), v = vals[k]; e.querySelector('b').style.width = Math.round(v * 100) + '%'; e.dataset.p = k === 'heat' ? Math.round(70 + cd.heat * 60) + '°' : Math.round(v * 100) + '%'; /* the engine shows degrees, the rest what is left */ e.className = v < 0.25 ? 'bad' : v < 0.5 ? 'mid' : ''; }
      const warn = (k, on, t) => { if (on && !wn[k]) { wn[k] = 1; toast(t); Audio2.beep(1); } };
      if (tr.raid) { /* how far the fuel goes, and how far to the next stop */
        const per = RAID_PER / (car.spec.tankK || 1), nx = (tr.svc.find((s, k) => !(run.svcSeen && run.svcSeen[k]) && s.i > car.fi) || { i: tr.finishI }).i, rk = cd.fuel / per / 7500, nk = Math.max(0, (nx - car.fi) * STEP / 7500), rg = $('h-range');
        const s = 'Fuel ' + rk.toFixed(1) + ' km · ' + (nx === tr.finishI ? 'finish' : 'next stop') + ' ' + nk.toFixed(1) + ' km'; if (rg._s !== s) { rg._s = s; rg.textContent = s; } rg.hidden = false; rg.className = rk < nk ? 'bad' : '';
        warn('rng', !run.easy && rk < nk && run.state === 'run' && !(run.svcT > 0) && !run.callT, 'Fuel will not reach the next stop: call the mechanic'); if (rk >= nk) wn.rng = 0;
        if ((run.cuts || 0) !== (run._cutSaid || 0)) { run._cutSaid = run.cuts; toast('Short cut: +10 s'); }
        if (run.callT && !run._callSaid) { run._callSaid = 1; toast('Mechanic on the way'); } else if (!run.callT) run._callSaid = 0;
      } else if (!$('h-range').hidden) $('h-range').hidden = true;
      if (WXS.news) { toast(WXS.news); Audio2.beep(1); setTimeout(() => Audio2.beep(1), 150); setTimeout(() => Audio2.beep(1), 300); WXS.news = null; } /* three tones: the weather is changing */
      const tyE = $('h-c-tyre').querySelector('u'), tyS = run.cmp ? run.cmp : { dry: '\u2600', gravel: 'G', sand: 'S', mud: 'M', wet: '\ud83d\udca7', snow: '\u2744' }[run.tyre] || ''; if (tyE.textContent !== tyS) tyE.textContent = tyS;
      const badT = tyreWrong(run, G.W); warn('tyw', badT && run.state === 'run' && !run.easy, 'Wrong tyres: stop at the service'); if (!badT) wn.tyw = 0;
      if (run._dthru) { run._dthru = 0; toast('The crew topped you up'); }
      if (!run.easy) warn('fuel', cd.fuel < 0.2, 'Low fuel'); warn('tyre', cd.tyre < 0.25, 'Tyres worn'); warn('susp', cd.susp < 0.4, 'Suspension damaged'); warn('heat', cd.hot, 'Engine overheating');
      const sv = $('h-svc'); sv.hidden = !(run.svcT > 0);
      if (run.svcT > 0) { sv.querySelector('i').style.width = Math.round((1 - run.svcT / (run.svcDur || SVC_TIME)) * 100) + '%'; const s = String(Math.ceil(run.svcT)); if (sv.lastElementChild.textContent !== s) sv.lastElementChild.textContent = s; if (!run._svcSaid) { run._svcSaid = 1; toast('Service'); } } else if (run._svcSaid) { run._svcSaid = 0; toast('Serviced'); }
      const svl = tr.svc || [], worn = !G.rivals.length || badT || cd.fuel < 0.6 || cd.tyre < 0.6 || cd.susp < 0.6 || cd.hot;
      const svNear = (run.state === 'run' && !(run.svcT > 0) && worn && svl.some((s, k) => !(run.svcSeen && run.svcSeen[k]) && (s.i - car.fi) * STEP > 0 && (s.i - car.fi) * STEP < 420)); if (svNear && $('h-svcnote').hidden) { Audio2.beep(1); setTimeout(() => Audio2.beep(1), 170); } /* two short tones: a stop ahead */
      $('h-svcnote').hidden = !(run.state === 'run' && !(run.svcT > 0) && worn && svl.some((s, k) => !(run.svcSeen && run.svcSeen[k]) && (s.i - car.fi) * STEP > 0 && (s.i - car.fi) * STEP < 420));
    }
    // map
    mapT -= dt;
    if (mapT <= 0 && mapBase) {
      mapT = 0.1; const c = $('h-map').getContext('2d'), inf = mapBase.info;
      c.clearRect(0, 0, 84, 84); c.drawImage(mapBase, 0, 0);
      c.fillStyle = '#49b8d8'; c.strokeStyle = '#1d1d24'; c.lineWidth = 1; for (const r of G.rivals) { c.beginPath(); c.arc(inf.ox + (r.car.x - inf.m.x0) * inf.sc, inf.oy + (r.car.y - inf.m.y0) * inf.sc, 3, 0, TAU); c.fill(); c.stroke(); }
      c.fillStyle = '#ff5a1f'; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(inf.ox + (car.x - inf.m.x0) * inf.sc, inf.oy + (car.y - inf.m.y0) * inf.sc, 3.5, 0, TAU); c.fill(); c.stroke();
    }
    // results after a breath
    if (G.esc) { G.esc.host.hud(); return; }
    if (run.state === 'out' && screen === '') { Audio2.call(['done_ok']); if (run.W.stage.raid) { results = bankRaid(run, G); show('rday', results); } else show('dnf', run.W.stage); }
    if (run.state === 'done' && results && run.doneT > 1.7 && screen === '') { show(results.drifted ? 'dresults' : results.raid ? 'rday' : results.race ? 'cresults' : results.quali ? 'quali' : 'results', results); if (results.medal) Audio2.medal(results.medal); }
  };
  U.count = (n) => { if (G.rivals.length) return; const e = $('h-count'); e.hidden = false; e.textContent = n === 0 ? 'GO' : n; e.className = n === 0 ? 'go pop' : 'pop'; void e.offsetWidth; countT = n === 0 ? 0.9 : 1.2; };
  U.split = (run, i) => {
    const best = Save.d.best[run.W.stage.id], e = $('h-delta'), t = run.splitT[i];
    if (best && best.splits && best.splits[i] != null) { const d = t - best.splits[i]; e.textContent = fmtDelta(d); e.className = d <= 0 ? 'good' : 'bad'; }
    else { e.textContent = run.W.stage.circuit ? 'Lap ' + (i + 2) + ' of ' + LAPS : 'Split ' + (i + 1); e.className = 'neu'; }
    e.hidden = false; deltaT = 3.2;
  };
  U.finish = (run) => { if (G.attract) return; if (run.mode === 'drift') { results = bankDrift(run); results.missions = checkMissions(run, results); $('h-notes').innerHTML = ''; noteKey = ''; toast('Finish'); Audio2.call(['done_ok']); botResult(run, results); return; } if (run.mode === 'quali') { results = qualiResult(run, G); $('h-notes').innerHTML = ''; noteKey = ''; toast('Lap done'); Audio2.call(['done_ok']); return; } if (run.W.stage.circuit) { run.place = run.place || ++G.finished; results = run.W.stage.raid ? bankRaid(run, G) : bankRace(run, G); results.missions = checkMissions(run, results); $('h-notes').innerHTML = ''; noteKey = ''; toast('Finish'); botResult(run, results); Audio2.call([results.pos === 1 ? 'done_gold' : 'done_ok']); return; } results = bankRun(run); results.missions = checkMissions(run, results); $('h-notes').innerHTML = ''; noteKey = ''; toast('Finish'); botResult(run, results); Audio2.call([results.medal === 3 ? 'done_gold' : results.newBest && results.prev != null ? 'done_best' : results.medal === 2 ? 'done_silver' : results.medal === 1 ? 'done_bronze' : 'done_ok']); };
  function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); toastT = 1.8; }
  U.toast = toast;
  U.haptic = (ms) => { if (set().vib && touchMode && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* no haptics */ } } };
  U.loading = (p, t) => { $('l-bar').style.width = Math.round(p * 100) + '%'; $('l-text').textContent = t; };
  U.resize = () => { };

  // ----- input -----
  let pad = { steer: 0, thr: 0, brk: 0, hb: false, on: false }, padPrev = {};
  function pollPad() {
    pad.on = false;
    if (!navigator.getGamepads) return;
    let gp = null; try { for (const g of navigator.getGamepads()) if (g && g.connected) { gp = g; break; } } catch (e) { return; }
    if (!gp) return;
    const dz = (v) => Math.abs(v) < 0.14 ? 0 : (v - sign(v) * 0.14) / 0.86, b = (i) => gp.buttons[i] ? gp.buttons[i].value : 0, pr = (i) => gp.buttons[i] && gp.buttons[i].pressed;
    pad.on = true;
    pad.steer = dz(gp.axes[0] || 0) + (pr(15) ? 1 : 0) - (pr(14) ? 1 : 0);
    pad.thr = Math.max(b(7), pr(0) ? 1 : 0); pad.brk = Math.max(b(6), pr(2) ? 1 : 0); pad.hb = pr(1) || pr(5); pad.nos = pr(4);
    const edge = (i) => { const now = pr(i), was = padPrev[i]; padPrev[i] = now; return now && !was; };
    if (edge(9)) { if (G.state === 'race') pause(); else if (G.state === 'paused') resume(); }
    if (edge(3) && G.state === 'race') resetCar(G.run, 0);
    if (edge(0) && screen && screen !== 'pause') { const f = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.a ? document.activeElement : $('ui').querySelector('.btn.go'); if (f) f.click(); }
  }
  U.readInput = (inp) => {
    const s = set(), auto = s.auto == null ? touchMode : !!s.auto;
    let steer = (keys.right || tb.right ? 1 : 0) - (keys.left || tb.left ? 1 : 0);
    let brk = keys.down || tb.brake ? 1 : 0, thr = keys.up || tb.gas ? 1 : 0, hb = !!(keys.hb || tb.hb);
    if (pad.on) { if (Math.abs(pad.steer) > Math.abs(steer)) steer = clamp(pad.steer, -1, 1); thr = Math.max(thr, pad.thr); brk = Math.max(brk, pad.brk); hb = hb || pad.hb; }
    if (auto && !brk && !hb) thr = 1;
    if (auto && hb) thr = Math.max(thr, 0.6);
    inp.steer = steer; inp.thr = thr; inp.brk = brk; inp.hb = hb; inp.nos = !!(keys.nos || tb.nos || (pad.on && pad.nos));
  };
  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'hb', ShiftLeft: 'hb', ShiftRight: 'hb', KeyN: 'nos', KeyX: 'nos' };
  function nextView() { const v = View3D.next(); set().view = v[0]; Save.store(); applySettings(); toast(v[1] + ' view'); }
  function bindInput() {
    window.addEventListener('keydown', (e) => {
      const k = KEYMAP[e.code];
      const racing = G.state === 'race';
      if (k && (racing || G.state === 'paused')) { keys[k] = true; e.preventDefault(); if (touchMode && racing) { /* keyboard on a touch laptop: keep pads */ } }
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyP') { if (racing) pause(); else if (G.state === 'paused' && screen === 'pause') resume(); else if (screen && screen !== 'title') { const b = $('ui').querySelector('.back'); if (b) b.click(); } }
      else if (e.code === 'KeyR' && racing) { resetCar(G.run, 0); toast('Car reset'); }
      else if (e.code === 'KeyB' && racing) toggleBot();
      else if (e.code === 'KeyC' && racing) nextView();
      Audio2.init();
    });
    window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in tb) tb[k] = 0; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'race' && !AP.on) pause(); Audio2.suspend(true); } else Audio2.suspend(false); }); /* autopilot keeps going: no pause menu waiting when you come back */
    $('ui').addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (el && !el.disabled) act(el.dataset.a, el.dataset.v, el); });
    $('h-pause').addEventListener('click', () => { Audio2.init(); pause(); });
    $('apcatch').addEventListener('click', (e) => { e.stopPropagation(); apOwe = 0; });
    $('ap-btn').addEventListener('click', (e) => { e.stopPropagation(); Audio2.init(); Audio2.click(); e.currentTarget.blur(); apSet(!AP.on); });
    $('ap-spd').addEventListener('click', (e) => { e.stopPropagation(); Audio2.click(); e.currentTarget.blur(); AP.speed = AP_SPEEDS[(AP_SPEEDS.indexOf(AP.speed) + 1) % AP_SPEEDS.length]; apBtn(); });
    ['pointerdown', 'touchstart'].forEach(ev => $('apbar').addEventListener(ev, (e) => e.stopPropagation(), { passive: true }));
    $('ui').addEventListener('click', () => { if (AP.on) AP.t = Math.max(AP.t, 8); }, true); /* you are looking around a menu: autopilot waits */
    $('h-view').addEventListener('click', (e) => { Audio2.init(); e.currentTarget.blur(); if (G.state === 'race') nextView(); });
    $('h-bot').addEventListener('click', (e) => { Audio2.init(); e.currentTarget.blur(); if (G.state === 'race') toggleBot(); });
    $('h-reset').addEventListener('click', () => { if (G.state === 'race') { resetCar(G.run, 0); toast('Car reset'); } });
    const setTouch = () => { if (!touchMode) { touchMode = true; applySettings(); } };
    window.addEventListener('touchstart', setTouch, { passive: true });
    if (window.matchMedia && matchMedia('(pointer:coarse)').matches) touchMode = true;
    // steering pad: one thumb can slide between the two arrows
    const steerIds = {};
    const steerAt = (x) => { const l = $('t-left').getBoundingClientRect(), r = $('t-right').getBoundingClientRect(); const mid = (l.right + r.left) / 2; return x < mid ? 'left' : 'right'; };
    const refreshSteer = () => { tb.left = tb.right = 0; for (const id in steerIds) tb[steerIds[id]] = 1; $('t-left').classList.toggle('on', !!tb.left); $('t-right').classList.toggle('on', !!tb.right); };
    for (const id of ['t-left', 't-right']) {
      const el = $(id);
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); Audio2.init(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } steerIds[e.pointerId] = steerAt(e.clientX); refreshSteer(); });
      el.addEventListener('pointermove', (e) => { if (steerIds[e.pointerId]) { steerIds[e.pointerId] = steerAt(e.clientX); refreshSteer(); } });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, (e) => { delete steerIds[e.pointerId]; refreshSteer(); });
    }
    for (const [id, k] of [['t-brake', 'brake'], ['t-gas', 'gas'], ['t-hb', 'hb'], ['t-nos', 'nos']]) {
      const el = $(id);
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); Audio2.init(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } tb[k] = 1; el.classList.add('on'); });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { tb[k] = 0; el.classList.remove('on'); });
    }
    $('stage').addEventListener('contextmenu', (e) => e.preventDefault());
  }
  U.boot = () => {
    Save.load(); applyAllCustom(); syncCustom();
    bindInput();
    applySettings();
    show('title');
    Save.initCloud(() => { applyAllCustom(); syncCustom(); applySettings(); if (screen === 'title') show('title'); else toast('Progress loaded from your account'); });
    const ns = nextStage();
    loadStage(ns.id, 'kestrel', 0, { attract: true, quiet: true }).then(() => { G.W.bakedAll = true; });
  };
  U.show = show; U.startStage = startStage; U.isTouch = () => touchMode; U.setTouch = (v) => { touchMode = v; applySettings(); };
  return U;
})();

