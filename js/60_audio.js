'use strict';
// ==== 60_audio.js ====
// ---------- sound: everything is synthesised ----------
const ENG = { /* each car its own voice: base pitch, the three oscillator levels, the third one's pitch, filter brightness, how far the revs climb */
  pikku: [66, [0.5, 0.35, 0.3], 1.505, 1, 2.3], volpe: [58, [0.6, 0.2, 0.4], 2.0, 1.05, 2.4], tundra: [44, [0.4, 0.6, 0.2], 1.26, 0.8, 2.1],
  kestrel: [60, [0.5, 0.3, 0.45], 1.5, 1.1, 2.4], sabre: [62, [0.55, 0.25, 0.5], 2.01, 1.2, 2.5], hopper: [72, [0.3, 0.55, 0.2], 1.34, 1, 2.3],
  tuk: [92, [0.2, 0.7, 0.1], 1.5, 1.3, 2.0], bushman: [48, [0.45, 0.55, 0.25], 1.26, 0.85, 2.1], falco: [54, [0.6, 0.15, 0.55], 3.0, 1.4, 2.6],
  formula: [82, [0.6, 0.1, 0.6], 2.0, 1.6, 3.0], viper: [76, [0.35, 0.45, 0.3], 1.5, 1.05, 2.4], atlas: [40, [0.4, 0.65, 0.25], 1.26, 0.75, 2.0] };
const Audio2 = (() => {
  let ac = null, master, engGain, engFilt, o1, o2, o3, nosGain, nosFilt, rvGain, rvFilt, rvO, rvO2, skidGain, skidFilt, rollGain, rollFilt, ambGain, ambFilt, crowdGain, musGain, noiseBuf;
  let vol = 0.8, musicOn = true, musicTimer = null, musStep = 0, musNext = 0, musWanted = false, ready = false;
  const A = {};
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = vol;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const noise = () => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(); return s; };
    // engine
    engGain = ac.createGain(); engGain.gain.value = 0; engFilt = ac.createBiquadFilter(); engFilt.type = 'lowpass'; engFilt.frequency.value = 500; engFilt.Q.value = 2.5;
    o1 = ac.createOscillator(); o1.type = 'sawtooth'; o2 = ac.createOscillator(); o2.type = 'square'; o3 = ac.createOscillator(); o3.type = 'sawtooth';
    const g1 = ac.createGain(); g1.gain.value = 0.5; const g2 = ac.createGain(); g2.gain.value = 0.35; const g3 = ac.createGain(); g3.gain.value = 0.3;
    o1.connect(g1); o2.connect(g2); o3.connect(g3); g1.connect(engFilt); g2.connect(engFilt); g3.connect(engFilt); engFilt.connect(engGain); engGain.connect(master);
    o1.start(); o2.start(); o3.start(); A._g = [g1, g2, g3];
    // nitro: a rushing roar on top of the engine
    nosGain = ac.createGain(); nosGain.gain.value = 0; nosFilt = ac.createBiquadFilter(); nosFilt.type = 'bandpass'; nosFilt.frequency.value = 1800; nosFilt.Q.value = 1.1;
    noise().connect(nosFilt); nosFilt.connect(nosGain); nosGain.connect(master);
    // the engine of the nearest rival, louder as it comes alongside
    rvGain = ac.createGain(); rvGain.gain.value = 0; rvFilt = ac.createBiquadFilter(); rvFilt.type = 'lowpass'; rvFilt.frequency.value = 800;
    rvO = ac.createOscillator(); rvO.type = 'sawtooth'; rvO2 = ac.createOscillator(); rvO2.type = 'square'; const rg2 = ac.createGain(); rg2.gain.value = 0.4;
    rvO.connect(rvFilt); rvO2.connect(rg2); rg2.connect(rvFilt); rvFilt.connect(rvGain); rvGain.connect(master); rvO.start(); rvO2.start();
    // tyres
    skidGain = ac.createGain(); skidGain.gain.value = 0; skidFilt = ac.createBiquadFilter(); skidFilt.type = 'bandpass'; skidFilt.frequency.value = 1000; skidFilt.Q.value = 5;
    noise().connect(skidFilt); skidFilt.connect(skidGain); skidGain.connect(master);
    rollGain = ac.createGain(); rollGain.gain.value = 0; rollFilt = ac.createBiquadFilter(); rollFilt.type = 'lowpass'; rollFilt.frequency.value = 500;
    noise().connect(rollFilt); rollFilt.connect(rollGain); rollGain.connect(master);
    // weather and crowd
    ambGain = ac.createGain(); ambGain.gain.value = 0; ambFilt = ac.createBiquadFilter(); ambFilt.type = 'highpass'; ambFilt.frequency.value = 2500;
    noise().connect(ambFilt); ambFilt.connect(ambGain); ambGain.connect(master);
    crowdGain = ac.createGain(); crowdGain.gain.value = 0; const cf = ac.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 1100; cf.Q.value = 0.8;
    const lfo = ac.createOscillator(); lfo.frequency.value = 7; const lg = ac.createGain(); lg.gain.value = 300; lfo.connect(lg); lg.connect(cf.frequency); lfo.start();
    noise().connect(cf); cf.connect(crowdGain); crowdGain.connect(master);
    musGain = ac.createGain(); musGain.gain.value = 0.5; musGain.connect(master);
    ready = true;
    if (musWanted) A.music(true);
  }
  function tone(f, t0, dur, type, g, f2, dest) {
    if (!ready) return;
    const o = ac.createOscillator(), gg = ac.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    gg.gain.setValueAtTime(0.0001, t0); gg.gain.exponentialRampToValueAtTime(g, t0 + 0.008); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gg); gg.connect(dest || master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function burst(t0, dur, g, type, f, q, f2, dest) {
    if (!ready) return;
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur); fl.Q.value = q || 1;
    const gg = ac.createGain(); gg.gain.setValueAtTime(g, t0); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(gg); gg.connect(dest || master); s.start(t0, Math.random()); s.stop(t0 + dur + 0.02);
  }
  A.init = () => { init(); loadVoice(); if (!vbuf) A.primeVoice(); };
  A.setVol = (v) => { vol = v; if (master) master.gain.value = v; };
  A.click = () => { if (ready) tone(660, ac.currentTime, 0.05, 'square', 0.06, 880); };
  A.back = () => { if (ready) tone(520, ac.currentTime, 0.06, 'square', 0.05, 360); };
  A.deny = () => { if (ready) { tone(160, ac.currentTime, 0.12, 'sawtooth', 0.08); tone(120, ac.currentTime + 0.1, 0.14, 'sawtooth', 0.08); } };
  A.buy = () => { if (ready) [523, 659, 784, 1047].forEach((f, i) => tone(f, ac.currentTime + i * 0.07, 0.16, 'square', 0.07)); };
  A.beep = (n) => { if (ready) tone(n === 0 ? 880 : 440, ac.currentTime, n === 0 ? 0.5 : 0.16, 'square', 0.12); };
  A.chime = () => { if (ready) { tone(784, ac.currentTime, 0.12, 'triangle', 0.16); tone(1175, ac.currentTime + 0.09, 0.22, 'triangle', 0.16); } };
  A.finish = () => { if (ready) [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, ac.currentTime + i * 0.09, 0.3, 'triangle', 0.14)); };
  A.medal = (m) => { if (ready) { const b = [392, 440, 523][m - 1] || 392;[1, 1.25, 1.5, 2, 2.5, 3].forEach((k, i) => tone(b * k, ac.currentTime + i * 0.08, 0.35, 'square', 0.06)); } };
  A.thud = (v) => { if (ready) { tone(110, ac.currentTime, 0.2, 'sine', 0.35 * v + 0.08, 40); burst(ac.currentTime, 0.14, 0.2 * v + 0.04, 'lowpass', 700, 1, 200); } };
  A.crash = (v) => { if (ready) { burst(ac.currentTime, 0.3, 0.35 * v + 0.1, 'lowpass', 2400, 1, 300); tone(80, ac.currentTime, 0.22, 'sine', 0.4 * v + 0.1, 36); tone(310, ac.currentTime, 0.07, 'square', 0.07, 120); } };
  A.knock = () => { if (ready) { burst(ac.currentTime, 0.09, 0.2, 'bandpass', 1500, 2, 600); tone(240, ac.currentTime, 0.06, 'square', 0.06, 110); } };
  A.splash = () => { if (ready) burst(ac.currentTime, 0.5, 0.3, 'bandpass', 2600, 0.7, 700); };
  let rumGain = null; /* the ground growling: one low rushing noise, as loud as the danger is close */
  A.rumble = (v) => { if (!ready || (!rumGain && !v)) return; if (!rumGain) { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = 0.5; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 150; f.Q.value = 1.2; rumGain = ac.createGain(); rumGain.gain.value = 0; s.connect(f); f.connect(rumGain); rumGain.connect(master); s.start(); } rumGain.gain.setTargetAtTime(v * 0.75, ac.currentTime, 0.12); };
  A.boom = (v) => { if (ready) { const t = ac.currentTime; burst(t, 0.9, 0.55 * v, 'lowpass', 900, 0.8, 60); tone(70, t, 0.7, 'sine', 0.55 * v, 26); burst(t, 0.12, 0.3 * v, 'highpass', 1800, 0.7); } };
  A.whoosh = () => { if (ready) burst(ac.currentTime, 0.35, 0.1, 'bandpass', 500, 1.5, 1600); };
  let crowdNear = 0;
  A.update = (run, dt, G) => {
    if (!ready) return;
    const car = run.car, t = ac.currentTime, quiet = G.state !== 'race';
    const gainM = quiet ? (G.state === 'attract' ? 0.25 : 0) : 1;
    const sp = car.spec, rpm = car.rpm;
    const E = ENG[sp.id] || ENG.pikku, boost = !!run.boosting && !quiet;
    if (A._eng !== sp.id) { A._eng = sp.id; A._g.forEach((g, k) => g.gain.value = E[1][k]); }
    const f = E[0] * (1 + rpm * E[4]) * (car.shiftT > 0 ? 0.9 : 1) * (boost ? 1.07 : 1);
    o1.frequency.setTargetAtTime(f, t, 0.03); o2.frequency.setTargetAtTime(f * 0.5, t, 0.03); o3.frequency.setTargetAtTime(f * E[2], t, 0.03);
    const tune = (sp.lv && sp.lv.e) || 0; /* a built engine: brighter, louder, a harder edge */
    engFilt.frequency.setTargetAtTime((260 + rpm * 1500 + car.thr * 900) * E[3] * (boost ? 1.4 : 1) * (1 + 0.45 * tune), t, 0.05);
    nosGain.gain.setTargetAtTime((boost ? 0.13 : 0) * gainM, t, boost ? 0.04 : 0.15); nosFilt.frequency.setTargetAtTime(1300 + car.speed * 6, t, 0.1);
    let nr = null, nd = 1e9; for (const o of (G.rivals || [])) { const d = Math.hypot(o.car.x - car.x, o.car.y - car.y); if (d < nd) { nd = d; nr = o; } }
    if (nr) { const R = ENG[nr.body] || E, rf = R[0] * (1 + nr.car.rpm * R[4]) * (nr.boosting ? 1.07 : 1); rvO.frequency.setTargetAtTime(rf, t, 0.05); rvO2.frequency.setTargetAtTime(rf * 0.5, t, 0.05); rvFilt.frequency.setTargetAtTime((300 + nr.car.rpm * 1200) * R[3], t, 0.1); }
    rvGain.gain.setTargetAtTime(nr ? 0.07 * clamp(1 - nd / 260, 0, 1) * (0.4 + 0.6 * (nr.car.thr || 0)) * gainM : 0, t, 0.08);
    engGain.gain.setTargetAtTime((0.045 + car.thr * 0.075 + rpm * 0.03) * (1 + 0.3 * tune) * gainM, t, 0.05);
    const boostLv = (sp.lv && sp.lv.u) || 0; /* turbo: a whistle that climbs with the revs, and a sigh at each gear change */
    if (!A._turbo) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; g.gain.value = 0; o.connect(g); g.connect(master); o.start(); A._turbo = { o, g, gear: 1 }; }
    A._turbo.o.frequency.setTargetAtTime(1500 + rpm * 2600, t, 0.12); A._turbo.g.gain.setTargetAtTime(0.022 * boostLv * car.thr * rpm * gainM, t, 0.12);
    if (boostLv && car.gear > A._turbo.gear && !quiet) burst(t, 0.18, 0.05 * boostLv + 0.02, 'highpass', 3200, 0.8, 1400);
    A._turbo.gear = car.gear;
    const su = SURFS[car.surf] || SURFS[0], slide = car.air ? 0 : clamp((car.slip - 18) / 90, 0, 1);
    if (su.dust) {
      skidFilt.frequency.setTargetAtTime(500, t, 0.05); skidFilt.Q.value = 0.7;
      skidGain.gain.setTargetAtTime(slide * 0.22 * gainM, t, 0.05);
      rollFilt.frequency.setTargetAtTime(car.surf === SURF.snow ? 300 : 520 + car.speed * 2, t, 0.1);
      rollGain.gain.setTargetAtTime((car.air ? 0 : clamp(car.speed / 260, 0, 1) * (car.surf === SURF.rough ? 0.3 : 0.17)) * gainM, t, 0.08);
    } else {
      skidFilt.frequency.setTargetAtTime(car.surf === SURF.ice ? 2200 : 950 + car.slip * 3, t, 0.05); skidFilt.Q.value = car.surf === SURF.ice ? 1 : 7;
      skidGain.gain.setTargetAtTime(slide * (car.surf === SURF.ice ? 0.08 : 0.2) * gainM, t, 0.04);
      rollFilt.frequency.setTargetAtTime(car.surf === SURF.cobble || car.surf === SURF.wood ? 260 : 380, t, 0.1);
      rollGain.gain.setTargetAtTime((car.air ? 0 : clamp(car.speed / 280, 0, 1) * (car.surf === SURF.cobble || car.surf === SURF.wood ? 0.3 : 0.07)) * gainM, t, 0.08);
    }
    const w = WXS.int > 0.3 ? WXS.kind : (WXS.kind === 'fog' ? 'fog' : 'clear');
    ambFilt.frequency.value = w === 'rain' ? 2600 : 500; ambFilt.type = w === 'rain' ? 'highpass' : 'lowpass';
    ambGain.gain.setTargetAtTime((w === 'rain' ? 0.05 : w === 'sand' ? 0.12 : w === 'snow' || w === 'fog' ? 0.04 : 0.012) * gainM, t, 0.3);
    // crowd: loud near the start, finish and fan zones
    const tr = run.W.track; let near = 0;
    const fi = car.fi, dz = (i) => clamp(1 - Math.abs(fi - i) / 60, 0, 1);
    near = Math.max(run.W.stage.escape ? 0 : dz(tr.startI - 6), dz(tr.finishI + 10));
    for (const z of tr.zones) if (z.t === 'crowd') near = Math.max(near, dz((z.i0 + z.i1) / 2));
    crowdNear += (near - crowdNear) * Math.min(1, dt * 3);
    crowdGain.gain.setTargetAtTime(crowdNear * 0.11 * gainM, t, 0.1);
  };
  A.tap = () => { init(); if (!ac) return null; const d = ac.createMediaStreamDestination(); master.connect(d); return d.stream; }; // the trailer tool records the game's own sound
  A.silence = () => { if (!ready) return; const t = ac.currentTime; for (const g of [engGain, skidGain, rollGain, ambGain, crowdGain]) g.gain.setTargetAtTime(0, t, 0.05); };
  // a small looping groove for the menus
  const SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
  const BASS = [0, 0, 7, 0, 5, 5, 3, 3], ARP = [0, 2, 4, 2, 5, 4, 2, 4, 1, 2, 4, 6, 5, 4, 2, 1];
  A.music = (on) => {
    musWanted = on;
    if (!ready) return;
    if (on && musicOn && !musicTimer) {
      musNext = ac.currentTime + 0.1;
      musicTimer = setInterval(() => {
        while (musNext < ac.currentTime + 0.25) {
          const s = musStep++, t = musNext, st = 60 / 104 / 4, bar = Math.floor(s / 16) % 8;
          const root = 110 * Math.pow(2, BASS[bar] / 12);
          if (s % 4 === 0 || s % 16 === 10) tone(root / 2, t, 0.22, 'triangle', 0.22, null, musGain);
          if (s % 2 === 0) tone(root * 2 * Math.pow(2, SCALE[ARP[(s / 2) % 16 | 0]] / 12), t, 0.14, 'square', 0.035, null, musGain);
          if (s % 4 === 2) burst(t, 0.04, 0.05, 'highpass', 7000, 1, null, musGain);
          if (s % 8 === 4) burst(t, 0.1, 0.09, 'bandpass', 1800, 1, null, musGain);
          if (s % 8 === 0) tone(120, t, 0.12, 'sine', 0.3, 45, musGain);
          musNext += st;
        }
      }, 80);
    } else if ((!on || !musicOn) && musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  };
  A.setMusic = (on) => { musicOn = !!on; A.music(musWanted); };
  A.suspend = (s) => { if (ac) { if (s) ac.suspend(); else ac.resume(); } };
  // co-driver
  // The voice is the device's own speech voice. Pick the best English one it has, preferring British male voices.
  let voiceOn = true, voice = null, primed = false, lastSay = 0;
  const SS = window.speechSynthesis || null;
  const VOICE_RANK = [/Google UK English Male/i, /Daniel.*(Enhanced|Premium)/i, /Arthur/i, /Microsoft (Ryan|Thomas) Online/i, /Daniel/i, /Oliver/i, /Microsoft (Ryan|George|Thomas)/i, /Google UK English Female/i, /(Serena|Kate|Martha|Stephanie).*(Enhanced|Premium)/i, /Microsoft (Sonia|Libby|Maisie) Online/i, /Serena|Kate|Martha|Sonia|Libby|Hazel|Susan/i];
  function pickVoice() {
    let best = null, bs = -1;
    for (const v of SS.getVoices()) {
      if (!/^en/i.test(v.lang)) continue;
      let sc = /en[-_]GB/i.test(v.lang) ? 40 : /en[-_](AU|IE|NZ|ZA)/i.test(v.lang) ? 20 : 10;
      const r = VOICE_RANK.findIndex(x => x.test(v.name)); if (r >= 0) sc += 100 - r * 5;
      if (/Enhanced|Premium|Natural|Neural|Online/i.test(v.name)) sc += 8;
      if (/Compact|eSpeak|Albert|Bad News|Bells|Boing|Bubbles|Cellos|Jester|Organ|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Superstar|Good News|Bahh/i.test(v.name)) sc -= 60;
      if (sc > bs) { bs = sc; best = v; }
    }
    return best;
  }
  if (SS && SS.addEventListener) SS.addEventListener('voiceschanged', () => { voice = null; });
  A.setVoice = (on) => { voiceOn = !!on; if (!on) { try { if (SS) SS.cancel(); for (const x of vsrc) x.stop(); vsrc = []; vEnd = 0; } catch (e) { /* fine */ } } };
  // phones only let a page speak after a touch: say nothing, quietly, on the first one
  A.primeVoice = () => { if (primed || !SS) return; primed = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; SS.speak(u); } catch (e) { /* no speech here */ } };
  A.voiceName = () => { try { if (!SS) return ''; if (!voice) voice = pickVoice(); return voice ? voice.name : ''; } catch (e) { return ''; } };
  // The recorded co-driver: one sound file holding every call, cut up by the table in VOICE_PACK.
  let vbuf = null, vgain = null, vsrc = [], vEnd = 0, vTried = false;
  function loadVoice() {
    if (vTried || !ready || typeof VOICE_PACK === 'undefined') return; vTried = true;
    try {
      const bin = atob(VOICE_PACK.mp3), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const done = (b) => { vbuf = b; vgain = ac.createGain(); vgain.gain.value = 1.0; vgain.connect(master); };
      const pr = ac.decodeAudioData(u8.buffer, done, () => { });
      if (pr && pr.catch) pr.catch(() => { });
    } catch (e) { /* the device voice takes over */ }
  }
  A.voiceKind = () => vbuf ? 'recorded' : (SS ? 'device' : 'none');
  // keys: names of recorded calls, said one after another. idle = only if the co-driver is not already talking
  // in Thai, the calls are spoken by the phone's own Thai voice; with none on the phone, the recorded English one is used
  const TH_CALLS = {"l1": "ซ้ายหนึ่ง", "l2": "ซ้ายสอง", "l2l": "ซ้ายสอง ยาว", "l3": "ซ้ายสาม", "l3l": "ซ้ายสาม ยาว", "l4": "ซ้ายสี่", "l4l": "ซ้ายสี่ ยาว", "l5": "ซ้ายห้า", "l5l": "ซ้ายห้า ยาว", "l6": "ซ้ายหก", "l6l": "ซ้ายหก ยาว", "lhp": "ซ้าย หักศอก", "lsq": "ซ้าย ฉาก", "r1": "ขวาหนึ่ง", "r2": "ขวาสอง", "r2l": "ขวาสอง ยาว", "r3": "ขวาสาม", "r3l": "ขวาสาม ยาว", "r4": "ขวาสี่", "r4l": "ขวาสี่ ยาว", "r5": "ขวาห้า", "r5l": "ขวาห้า ยาว", "r6": "ขวาหก", "r6l": "ขวาหก ยาว", "rhp": "ขวา หักศอก", "rsq": "ขวา ฉาก", "into": "ต่อด้วย", "crest": "ข้ามเนิน", "bridge": "ข้ามสะพาน", "water": "ระวัง น้ำ", "finish": "เต็มที่ เข้าเส้นชัย", "wrong": "ผิดทาง กลับรถ", "split_up": "ช่วงนี้ดี ไปต่อ", "split_down": "เสียเวลา", "done_gold": "ขับยอดเยี่ยม เหรียญทอง", "done_silver": "เยี่ยม เหรียญเงิน", "done_bronze": "ดีมาก เหรียญทองแดง", "done_ok": "จบด่าน", "done_best": "ทำสถิติใหม่", "ready": "ผู้นำทางพร้อมแล้ว"};
  let thv;
  const thaiVoice = () => { try { if (!SS || typeof Save === 'undefined' || Save.d.set.voiceTh !== 1) return null; /* off: the recorded English co-driver sounds better */ if (thv === undefined || thv === null) { const vs = SS.getVoices(); if (!vs.length) return null; thv = vs.filter(v => /^th/i.test(v.lang)).sort((a, b) => (/Google/i.test(b.name) ? 1 : 0) - (/Google/i.test(a.name) ? 1 : 0))[0] || null; } return thv; } catch (e) { return null; } };
  if (SS && SS.addEventListener) SS.addEventListener('voiceschanged', () => { thv = undefined; });
  A.call = (keys, idle) => {
    if (!voiceOn) return;
    const tv = thaiVoice();
    if (tv) { speak(keys.map(k => TH_CALLS[k]).filter(Boolean).join(' '), idle, tv); return; }
    if (!vbuf) { loadVoice(); const W = typeof VOICE_PACK !== 'undefined' ? VOICE_PACK.words : {}; speak(keys.map(k => (W[k] || k).replace(/\.+$/, '')).join(', ') + '.', idle); return; }
    const now = ac.currentTime, busy = now < vEnd - 0.05;
    if (busy && idle) return;
    let t = now + 0.02;
    if (busy) {
      // corners coming faster than they can be said: drop the "into" and run the calls together; if the queue is far behind, start again
      if (vEnd - now > 1.8) { for (const x of vsrc) { try { x.stop(); } catch (e) { /* ended */ } } vsrc = []; }
      else { t = vEnd + 0.02; keys = keys.filter(k => k !== 'into'); }
    }
    for (const k of keys) {
      const c = VOICE_PACK.clips[k]; if (!c) continue;
      const src = ac.createBufferSource(); src.buffer = vbuf; src.connect(vgain);
      src.start(t, Math.max(0, c[0] - 0.02), c[1] + 0.06); vsrc.push(src);
      src.onended = () => { const i = vsrc.indexOf(src); if (i >= 0) vsrc.splice(i, 1); };
      t += c[1] - (k === 'into' ? 0.1 : 0.02);
    }
    vEnd = t;
  };
  A.voiceBusy = () => (vbuf && ac ? ac.currentTime < vEnd : !!(SS && (SS.speaking || SS.pending)));
  // fallback: the device's own speech voice
  function speak(text, idle, sv) {
    if (!voiceOn || !SS) return;
    try {
      const busy = SS.speaking || SS.pending, now = performance.now();
      if (busy && idle) return;
      if (busy && (SS.pending || now - lastSay > 1100)) SS.cancel(); // a stale call is worse than a cut one
      if (!voice && !sv) voice = pickVoice();
      const vv = sv || voice, u = new SpeechSynthesisUtterance(text);
      const g = vv && /Google/i.test(vv.name);
      u.rate = sv ? 1.3 : g ? 1.12 : 1.2; u.pitch = 1; u.volume = Math.min(1, 0.2 + vol * 0.8); if (vv) { u.voice = vv; u.lang = vv.lang; } else u.lang = 'en-GB';
      lastSay = now; SS.speak(u);
    } catch (e) { /* no speech here */ }
  }
  return A;
})();

