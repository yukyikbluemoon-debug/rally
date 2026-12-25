'use strict';
// ==== 75_botlog.js ====
// ---------- bot log: says what the bot chose and why, as it happens, and keeps a list to read later ----------
const BotLog = (() => {
  const KEY = 'dustline.botlog', MAX = 80;
  let list = [], shown = [], timer = 0;
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(a)) list = a; } catch (e) { /* no saved log */ }
  const th = () => (Save.d.set.lang || DEFAULT_LANG) === 'th';
  const el = (tag, id, cls) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; return e; };
  const stage = document.getElementById('stage');
  const pop = el('div', 'bl-pop'), btn = el('button', 'bl-btn'), panel = el('div', 'bl-panel');
  pop.hidden = btn.hidden = panel.hidden = true;
  stage.appendChild(pop); document.getElementById('apbar').appendChild(btn); stage.appendChild(panel);
  const line = (tag, m) => { const e = el(tag); e.textContent = th() ? m.th : m.en; return e; }; /* text only: names can come from a friend's file */
  function button() { btn.hidden = !list.length; btn.textContent = th() ? 'บันทึกบอท' : 'Bot log'; }
  function draw() {
    panel.textContent = '';
    const box = el('div', '', 'bl-box'), head = el('div', '', 'bl-head'), title = el('b'), close = el('button'), ul = el('ul');
    title.textContent = th() ? 'บันทึกของบอท' : 'Bot log'; close.textContent = th() ? 'ปิด' : 'Close';
    close.addEventListener('click', () => { panel.hidden = true; });
    for (let i = list.length - 1; i >= 0; i--) { const li = line('li', list[i]), t = el('small'); t.textContent = list[i].at; li.prepend(t); ul.appendChild(li); }
    head.append(title, close); box.append(head, ul); panel.appendChild(box);
  }
  btn.addEventListener('click', (e) => { e.stopPropagation(); btn.blur(); panel.hidden = !panel.hidden; if (!panel.hidden) draw(); });
  function add(thText, enText) {
    const d = new Date(), m = { th: thText, en: enText, at: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') };
    list.push(m); if (list.length > MAX) list = list.slice(-MAX);
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* kept for this visit only */ }
    shown = shown.concat(m).slice(-3); pop.textContent = ''; for (const s of shown) pop.appendChild(line('div', s));
    pop.hidden = false; clearTimeout(timer); timer = setTimeout(() => { pop.hidden = true; shown = []; }, 6000);
    button(); if (!panel.hidden) draw();
  }
  button();
  return { add, list: () => list };
})();
