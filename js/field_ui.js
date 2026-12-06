// 天下布武伝 戦場の画面（マス目の描画・操作・演出）
'use strict';
const FieldUI = (() => {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const S = 60, W = Field.C * S, H = Field.R * S, NS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PAL = { '平': '#d7dfae', '道': '#e8d8a8', '森': '#86a860', '山': '#c3b392', '川': '#79abd0', '橋': '#79abd0', '城': '#d7dfae' };
  let b, ctx, human, auto, quick, sel, mode, tkind, busy, wake, onDone, svg, L, units = {}, logs = [], finished, rows = [], is3d = true;

  // ---------- 描画（2D／3D） ----------
  const K3 = 44, OFF3 = 52, U3 = 1.0, ELEV = { '平': 0, '道': 0, '橋': 0, '川': -5, '森': 3, '山': 16, '城': 12 };
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); if (parent) parent.appendChild(e); return e; };
  const elevOf = (r, c) => is3d ? ELEV[b.grid[clamp(Math.round(r), 0, Field.R - 1)][clamp(Math.round(c), 0, Field.C - 1)]] : 0;
  const topY = (r, c) => is3d ? OFF3 + r * K3 - elevOf(r, c) : r * S;
  const faceH = (r, c) => is3d ? Math.max(0, elevOf(r, c) - (r < Field.R - 1 ? elevOf(r + 1, c) : 0)) : 0;
  const cellH = () => is3d ? K3 : S;
  const center = p => ({ x: p.c * S + S / 2, y: topY(p.r, p.c) + cellH() / 2 - (is3d ? 14 : 0) });
  const viewH = () => is3d ? OFF3 + Field.R * K3 + 22 : H + 14;
  const bigShade = (hex, amt) => (typeof shade === 'function' ? shade(hex, amt) : hex);

  function flatDecor(t, r, c) { // 地面の模様（2D・3D共通）
    const x = c * S, y = r * S, k = r * 31 + c * 17; let s = '';
    const px = n => x + ((k * (n + 3)) % 40) + 8, py = n => y + ((k * (n + 7)) % 40) + 10;
    if (t === '平') for (let i = 0; i < 3; i++) s += `<path d="M${px(i)} ${py(i)}l2 -6m3 6l1 -5m3 5l3 -6" stroke="#9db46f" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/>`;
    if (t === '道') s += `<rect x="${x + 7}" y="${y + 7}" width="46" height="46" rx="13" fill="#f3e8c6" opacity=".75"/><circle cx="${px(1)}" cy="${py(2)}" r="1.6" fill="#c9b27a"/><circle cx="${px(3)}" cy="${py(4)}" r="1.4" fill="#c9b27a"/>`;
    if (t === '川' || t === '橋') s += `<path d="M${x + 4} ${y + 20}q7 -7 13 0t13 0t13 0t13 0" stroke="#e6f3ff" stroke-width="2" fill="none" opacity=".85"/><path d="M${x + 4} ${y + 42}q7 -7 13 0t13 0t13 0t13 0" stroke="#e6f3ff" stroke-width="2" fill="none" opacity=".7"/>`;
    if (t === '橋') s += `<rect x="${x + 14}" y="${y + 2}" width="32" height="56" fill="#a07a4c" stroke="#5a3f26" stroke-width="1.5"/>` + [10, 20, 30, 40, 50].map(o => `<path d="M${x + 14} ${y + o}h32" stroke="#5a3f26" stroke-width="1.2"/>`).join('');
    return s;
  }
  const castleSvg = (x, y, sc) => `<g transform="translate(${x},${y}) scale(${sc})"><path d="M-6,4L-4.6,-2H4.6L6,4Z" fill="#f2e9d2" stroke="#2a2118" stroke-width=".7"/><path d="M-6.5,-2L0,-7.2L6.5,-2Z" fill="#3a3a44" stroke="#2a2118" stroke-width=".7"/><path d="M-3.6,-2L0,-4.7L3.6,-2Z" fill="#f2e9d2" stroke="#2a2118" stroke-width=".5"/><path d="M-4,-4.7L0,-9L4,-4.7Z" fill="#3a3a44" stroke="#2a2118" stroke-width=".6"/></g>`;
  function tile2d(t, r, c) {
    const x = c * S, y = r * S; let s = `<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${PAL[t]}"/>` + flatDecor(t, r, c);
    const k = r * 31 + c * 17;
    if (t === '森') for (let i = 0; i < 3; i++) { const tx = x + 14 + i * 16, ty = y + 22 + (i === 1 ? -6 : 8); s += `<rect x="${tx - 1.5}" y="${ty + 10}" width="3" height="8" fill="#5a3f26"/><path d="M${tx} ${ty - 12}L${tx + 10} ${ty + 4}H${tx - 10}Z" fill="#3f7a3a"/><path d="M${tx} ${ty - 4}L${tx + 12} ${ty + 12}H${tx - 12}Z" fill="#2f6a30"/>`; }
    if (t === '山') s += `<path d="M${x + 4} ${y + 50}L${x + 22} ${y + 14}L${x + 40} ${y + 50}Z" fill="#8a7658"/><path d="M${x + 22} ${y + 14}L${x + 29} ${y + 28}L${x + 22} ${y + 25}L${x + 16} ${y + 28}Z" fill="#f4f0e6"/><path d="M${x + 26} ${y + 50}L${x + 42} ${y + 24}L${x + 58} ${y + 50}Z" fill="#a08a6a"/><path d="M${x + 42} ${y + 24}L${x + 47} ${y + 34}L${x + 42} ${y + 32}L${x + 37} ${y + 34}Z" fill="#f4f0e6"/>`;
    if (t === '城') s += castleSvg(x + 30, y + 36, 2.7);
    return s + `<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="none" stroke="rgba(60,40,20,.28)" stroke-width="1"/>`;
  }
  function tile3d(t, r, c) { // 地面（上面と前の面）
    const x = c * S, y = topY(r, c), f = faceH(r, c), col = t === '山' ? '#c3b392' : t === '城' ? '#d9d2bc' : PAL[t];
    let s = `<rect x="${x}" y="${y}" width="${S}" height="${K3}" fill="${col}"/>`;
    if (f > 0) s += `<rect x="${x}" y="${y + K3}" width="${S}" height="${f + 0.6}" fill="${bigShade(col, -0.28)}"/><path d="M${x} ${y + K3}h${S}" stroke="rgba(255,255,255,.35)" stroke-width="1"/>`;
    s += `<g transform="translate(0,${y - r * S}) scale(1 ${K3 / S}) translate(0,${r * S * (1 - K3 / S) / (K3 / S) * 0})">`; // 模様はつぶして貼る
    s += `</g>`;
    const tx = `<g transform="translate(${x},${y}) scale(1 ${K3 / S}) translate(${-x},${-r * S})">${flatDecor(t, r, c)}</g>`;
    return s + tx + `<rect x="${x}" y="${y}" width="${S}" height="${K3}" fill="none" stroke="rgba(60,40,20,.28)" stroke-width="1"/>`;
  }
  function props3d(t, r, c) { // 立ち上がる飾り（木・山・城）
    const x = c * S, y = topY(r, c), by = y + K3 * 0.78; let s = '';
    if (t === '森') for (let i = 0; i < 3; i++) { const tx = x + 12 + i * 18, ty = by - (i === 1 ? 6 : 0) - 6; s += `<ellipse cx="${tx}" cy="${ty + 7}" rx="9" ry="3" fill="rgba(0,0,0,.2)"/><rect x="${tx - 1.6}" y="${ty - 2}" width="3.2" height="9" fill="#5a3f26"/><path d="M${tx} ${ty - 30}L${tx + 11} ${ty - 10}H${tx - 11}Z" fill="#3f7a3a"/><path d="M${tx} ${ty - 20}L${tx + 13} ${ty + 1}H${tx - 13}Z" fill="#2f6a30"/>`; }
    if (t === '山') s += `<path d="M${x + 2} ${by}L${x + 24} ${by - 40}L${x + 44} ${by}Z" fill="#8a7658"/><path d="M${x + 24} ${by - 40}L${x + 44} ${by}L${x + 30} ${by}Z" fill="#6f5d44"/><path d="M${x + 24} ${by - 40}L${x + 32} ${by - 25}L${x + 24} ${by - 28}L${x + 17} ${by - 24}Z" fill="#f4f0e6"/><path d="M${x + 28} ${by}L${x + 46} ${by - 28}L${x + 60} ${by}Z" fill="#a08a6a"/><path d="M${x + 46} ${by - 28}L${x + 60} ${by}L${x + 50} ${by}Z" fill="#85704f"/><path d="M${x + 46} ${by - 28}L${x + 51} ${by - 19}L${x + 46} ${by - 21}L${x + 42} ${by - 18}Z" fill="#f4f0e6"/>`;
    if (t === '城') s += `<ellipse cx="${x + 30}" cy="${by + 2}" rx="24" ry="5" fill="rgba(0,0,0,.25)"/>` + castleSvg(x + 30, by - 4, 3.1);
    return s;
  }
  const sideInfo = side => { const x = ctx[side]; const d = x.did && DAIMYO_BY_ID[x.did]; return { color: d ? d.color : '#8a8470', mon: d ? d.mon : null, name: d ? d.name : '空き国' }; };
  const fmtN = n => Math.round(n).toLocaleString();
  function buildUnit(u) {
    const si = sideInfo(u.side), up = u.side === 'A';
    const body = up ? 'M30 5L50 15L53 51H7L10 15Z' : 'M7 9H53L50 45L30 55L10 45Z', my = up ? 38 : 31;
    const flag = si.mon ? `<g transform="translate(${up ? 41 : 40},${up ? 1 : 3})"><path d="M0 0V16" stroke="#2a2118" stroke-width="1.4"/><path d="M.5 1H17V12H.5Z" fill="${si.color}" stroke="#2a2118" stroke-width=".8"/><g transform="translate(8.7,6.5) scale(.5)">${monInner(si.mon, '#f6ecd0')}</g></g>` : '';
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'bu');
    g.innerHTML = `<ellipse cx="30" cy="54" rx="22" ry="5" fill="rgba(0,0,0,.3)"/><g class="ub" style="animation-delay:${(-Math.random() * 2).toFixed(2)}s">
      <path class="koma" d="${body}" fill="${si.color}" stroke="#1e1812" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="${body}" fill="rgba(255,248,225,.22)" transform="translate(30 30) scale(.8) translate(-30 -30)"/>
      <text class="mk" x="30" y="${my + 4}" text-anchor="middle" font-size="25" font-weight="700" fill="#1e1812">${HEISHU_BY_ID[u.type].mark}</text>${flag}
      <circle cx="9" cy="${up ? 12 : 14}" r="3.8" fill="${u.side === human ? '#ffd36a' : 'none'}" stroke="${u.side === human ? '#7a1a0c' : 'none'}" stroke-width="1"/>
      <text class="st" x="30" y="14" text-anchor="middle" font-size="16"></text></g>
      <rect x="8" y="58" width="44" height="6" rx="3" fill="#1e1812"/><rect class="hp" x="9" y="59" width="42" height="4" rx="2" fill="#6fbf4a"/>
      <rect x="8" y="64.5" width="44" height="2.6" rx="1.3" fill="#1e1812"/><rect class="mo" x="8.6" y="65" width="42.8" height="1.6" fill="#b79be0"/>`;
    L.units.appendChild(g); // 仮置き（後で行のグループへ移す）
    const cnt = el('text', { class: 'cnt', x: 0, y: 0, 'text-anchor': 'middle' }, L.cnt); cnt.textContent = fmtN(u.n);
    return { g, cnt, shown: u.n };
  }
  function fitBoard() { const m = svg.parentNode, cw = m.clientWidth - 8, ch = m.clientHeight - 8, ratio = W / viewH(); if (cw <= 0 || ch <= 0) return; const w = Math.min(cw, ch * ratio); svg.style.width = w + 'px'; svg.style.height = (w / ratio) + 'px'; }
  function build() {
    svg.innerHTML = ''; units = {}; rows = [];
    svg.setAttribute('viewBox', `0 ${0} ${W} ${viewH()}`); svg.classList.toggle('is3d', is3d); fitBoard();
    if (is3d) { const defs = el('defs', {}, svg); defs.innerHTML = '<linearGradient id="btSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#46391f"/><stop offset="1" stop-color="#2a2012"/></linearGradient>'; el('rect', { x: 0, y: 0, width: W, height: viewH(), fill: 'url(#btSky)' }, svg); }
    const world = el('g', {}, svg);
    for (let r = 0; r < Field.R; r++) {
      const rg = el('g', {}, world), bg = el('g', {}, rg), pg = el('g', {}, rg), ug = el('g', {}, rg); let h = '', p = '';
      for (let c = 0; c < Field.C; c++) { const t = b.grid[r][c]; h += is3d ? tile3d(t, r, c) : tile2d(t, r, c); if (is3d) p += props3d(t, r, c); }
      bg.innerHTML = h; pg.innerHTML = p; rows.push(ug);
    }
    L = { units: el('g', {}, svg), hl: el('g', {}, svg), cnt: el('g', { 'pointer-events': 'none' }, svg), wall: el('g', {}, svg), fx: el('g', { 'pointer-events': 'none' }, svg) };
    b.units.forEach(u => { units[u.id] = buildUnit(u); });
    renderUnits(true);
  }
  const unitXY = u => is3d ? { x: u.c * S + S * (1 - U3) / 2, y: topY(u.r, u.c) + K3 * 0.62 - 54 * U3, s: U3 } : { x: u.c * S, y: u.r * S, s: 1 };
  const unitTf = u => { const p = unitXY(u); return `translate(${p.x}px,${p.y}px) scale(${p.s})`; };
  function wallBadge() {
    const c = center(b.castle), x = b.castle.c * S, y = (is3d ? topY(b.castle.r, b.castle.c) - 46 : b.castle.r * S + 1);
    L.wall.innerHTML = `<rect x="${x + 3}" y="${y}" width="${S - 6}" height="11" rx="3" fill="rgba(30,24,18,.88)"/><rect x="${x + 5}" y="${y + 8}" width="${(S - 10) * Math.max(0, b.wall) / Math.max(1, b.wall0)}" height="2.6" fill="#e6c76e"/><text x="${x + S / 2}" y="${y + 8.5}" text-anchor="middle" font-size="9" fill="#f4ecd8">城壁 ${b.wall}</text>`;
  }
  function tween(o, from, to) { const t0 = performance.now(), el0 = o.cnt; const f = t => { const k = Math.min(1, (t - t0) / 420); el0.textContent = fmtN(from + (to - from) * k); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  function renderUnits(first) {
    b.units.forEach(u => {
      const o = units[u.id], g = o.g; g.style.transform = unitTf(u);
      const par = rows[u.r]; if (g.parentNode !== par) par.appendChild(g);
      const f = Math.max(0, u.n / u.n0); const hp = g.querySelector('.hp'); hp.style.transform = `scaleX(${f})`; hp.setAttribute('fill', f > .5 ? '#6fbf4a' : f > .25 ? '#e0b030' : '#d03a20');
      g.querySelector('.mo').style.transform = `scaleX(${Math.max(0, u.morale) / 100})`;
      if (o.shown !== u.n) { if (first || quick) o.cnt.textContent = fmtN(u.n); else tween(o, o.shown, u.n); o.shown = u.n; }
      g.querySelector('.st').textContent = u.confused ? '💫' : u.hidden ? '伏' : '';
      g.classList.toggle('dead', !u.alive); g.classList.toggle('done', u.alive && u.side === human && u.acted && b.phase === human); g.classList.toggle('sel', sel === u); g.classList.toggle('hid', u.hidden);
      g.classList.toggle('foe', u.side !== human);
      const p = unitXY(u); o.cnt.style.transform = `translate(${p.x + 30 * p.s}px,${p.y + 54 * p.s + 19}px)`; o.cnt.classList.toggle('foe', u.side !== human); o.cnt.classList.toggle('gone', !u.alive);
    });
    wallBadge(); $('btDay').textContent = `第${b.day}日`; $('btWeather').textContent = b.weather === '雨' ? '☂ 雨' : '☀ 晴'; $('btWeather').className = 'bt-weather ' + (b.weather === '雨' ? 'rain' : 'sun'); $('btRain').classList.toggle('on', b.weather === '雨');
    $('btPhase').textContent = b.phase === human ? '自軍の手番' : '敵の手番';
    const sum = s => b.units.filter(u => u.alive && u.side === s).reduce((t, u) => t + u.n, 0); $('btTotA').textContent = `自軍 ${fmtN(sum(human))}`; $('btTotD').textContent = `敵 ${fmtN(sum(human === 'A' ? 'D' : 'A'))}`;
  }
  let hlSet = new Set();
  function hl(cells, cls) { cells.forEach(([r, c]) => { hlSet.add(r * Field.C + c); el('rect', { x: c * S + 2, y: topY(r, c) + 2, width: S - 4, height: cellH() - 4, rx: 6, class: 'hl ' + cls }, L.hl); }); }
  const clearHl = () => { L.hl.innerHTML = ''; hlSet = new Set(); };

  // ---------- 演出 ----------
  const WA = (node, kf, opt) => { try { return node.animate(kf, opt); } catch (_) { return null; } };
  function pop(p, text, cls) { const { x, y } = center(p); const t = el('text', { x, y: y - 10, 'text-anchor': 'middle', class: 'pop ' + (cls || '') }, L.fx); t.textContent = text; setTimeout(() => t.remove(), 1300); }
  function dust(p) { const { x, y } = center(p); for (let i = 0; i < 3; i++) { const c = el('circle', { cx: x + (i - 1) * 9, cy: y + 14, r: 5, class: 'fx-dust' }, L.fx); c.style.animationDelay = `${i * 50}ms`; setTimeout(() => c.remove(), 700); } }
  function lunge(u, t) { // 攻め手が相手のほうへ踏み込む
    const g = units[u.id].g, a = center(u), z = center(t), dx = Math.sign(z.x - a.x) * 14 * (Math.abs(z.x - a.x) > 1 ? 1 : 0) + (z.x - a.x) * 0.25, dy = (z.y - a.y) * 0.25, base = unitTf(u);
    WA(g, [{ transform: base }, { transform: `translate(${parseFloat(base.match(/translate\(([-\d.]+)px/)[1]) + dx}px,${parseFloat(base.match(/,([-\d.]+)px/)[1]) + dy}px) scale(${is3d ? U3 : 1})`, offset: .35 }, { transform: base }], { duration: 300, easing: 'ease-out' });
  }
  function shake(u) { const o = units[u.id]; if (!o) return; const ub = o.g.querySelector('.ub'); WA(ub, [{ transform: 'translateX(0)', filter: 'brightness(1)' }, { transform: 'translateX(-5px)', filter: 'brightness(2.2)' }, { transform: 'translateX(5px)', filter: 'brightness(1.6)' }, { transform: 'translateX(-3px)', filter: 'brightness(1)' }, { transform: 'translateX(0)' }], { duration: 340 }); }
  function bolt(from, to, cls, ms) { const a = center(from), z = center(to), n = el('g', { class: cls }, L.fx); el('circle', { r: cls === 'fx-ball' ? 5 : 2.5, fill: cls === 'fx-ball' ? '#ffe28a' : '#f4ecd8' }, n); const ang = Math.atan2(z.y - a.y, z.x - a.x) * 180 / Math.PI; if (cls === 'fx-arr') { el('path', { d: 'M-12 0H4M4 0l-4 -3M4 0l-4 3', stroke: '#f4ecd8', 'stroke-width': 2, fill: 'none' }, n); }
    n.style.transform = `translate(${a.x}px,${a.y}px)`; WA(n, [{ transform: `translate(${a.x}px,${a.y}px) rotate(${ang}deg)` }, { transform: `translate(${z.x}px,${z.y}px) rotate(${ang}deg)` }], { duration: ms, easing: 'ease-in', fill: 'forwards' }); setTimeout(() => n.remove(), ms + 40); }
  function fx(kind, from, to) {
    const a = center(from), z = center(to || from);
    if (kind === 'slash') { lunge(from, to); setTimeout(() => { const l = el('path', { d: `M${z.x - 18} ${z.y - 18}L${z.x + 18} ${z.y + 18}M${z.x + 14} ${z.y - 20}L${z.x - 10} ${z.y + 16}`, class: 'fx-slash' }, L.fx); setTimeout(() => l.remove(), 500); }, 110); }
    if (kind === 'arrow') { bolt(from, to, 'fx-arr', 260); }
    if (kind === 'shot') { const f = el('circle', { cx: a.x, cy: a.y, r: 9, class: 'fx-flash' }, L.fx); setTimeout(() => f.remove(), 400); bolt(from, to, 'fx-ball', 200); setTimeout(() => { const c = el('circle', { cx: z.x, cy: z.y, r: 10, class: 'fx-flash' }, L.fx); setTimeout(() => c.remove(), 400); }, 190); }
    if (kind === 'fire') for (let i = 0; i < 7; i++) { const c = el('circle', { cx: z.x + (i - 3) * 6, cy: z.y + 10 - (i % 3) * 8, r: 8, class: 'fx-fire', style: `animation-delay:${i * 60}ms` }, L.fx); setTimeout(() => c.remove(), 1200); }
    if (kind === 'ring') { const c = el('circle', { cx: z.x, cy: z.y, r: 10, class: 'fx-ring' }, L.fx); setTimeout(() => c.remove(), 900); }
  }
  async function playEvents(evs) {
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      if (e.t === 'move') { if (!quick) dust(e.from); renderUnits(); await sleep(quick ? 0 : 360); if (!quick) dust(e.to); }
      else if (e.t === 'fx') {
        if (!quick) Sound.sfx(e.kind === 'shot' ? 'shot' : e.kind === 'arrow' ? 'arrow' : 'clash');
        if (!quick && e.target && e.target.n !== undefined && (e.kind === 'slash' || e.kind === 'arrow' || e.kind === 'shot') && typeof BattleScene !== 'undefined') {
          let dmg = 0, counter = 0, eff = 1;
          for (let j = i + 1; j < evs.length && evs[j].t !== 'fx'; j++) if (evs[j].t === 'dmg') { if (evs[j].unit === e.target) { dmg += evs[j].amt; eff = evs[j].eff; } else if (evs[j].unit === e.unit) counter += evs[j].amt; }
          await BattleScene.play({ a: e.unit, d: e.target, kind: e.kind, ter: Field.terr(b, e.target.r, e.target.c), rain: b.weather === '雨', eff, dmg, counter, aBefore: e.unit.n + counter, aAfter: e.unit.n, dBefore: e.target.n + dmg, dAfter: e.target.n }, $('btSceneHost'), auto);
        } else if (!quick) { fx(e.kind, e.unit, e.target); await sleep(e.kind === 'slash' ? 260 : e.kind === 'arrow' ? 280 : e.kind === 'shot' ? 230 : 160); } }
      else if (e.t === 'dmg') { if (!quick) { shake(e.unit); pop(e.unit, `−${fmtN(e.amt)}`, 'dmg'); if (e.eff === 2) pop({ r: e.unit.r - 0.5, c: e.unit.c }, '効果は抜群！', 'eff'); if (e.eff === 0) pop({ r: e.unit.r - 0.5, c: e.unit.c }, 'いまひとつ…', 'weak'); } renderUnits(); if (!quick) await sleep(420); }
      else if (e.t === 'rout') { if (!quick) { pop(e.unit, e.unit.n > 0 ? '敗走！' : '壊滅！', 'eff'); for (let i = 0; i < 4; i++) dust({ r: e.unit.r, c: e.unit.c + (i - 1.5) * 0.25 }); } renderUnits(); log(`${e.unit.b.name}の隊が${e.unit.n > 0 ? '敗走した' : '壊滅した'}`); if (!quick) await sleep(420); }
      else if (e.t === 'wall') { if (!quick) { pop(b.castle, `城壁 −${e.amt}`, 'dmg'); const w = L.wall; WA(w, [{ transform: 'translateX(0)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 260 }); } wallBadge(); if (!quick) await sleep(260); }
      else if (e.t === 'tactic') {
        if (!quick) { const k = e.kind; if (k === '火計' && e.target) fx('fire', e.target); else if (k === '鼓舞' || k === '伏兵') fx('ring', e.unit); else if (e.target) fx('ring', e.target); pop(e.unit, `${k}${e.ok ? '！' : ' 失敗'}`, e.ok ? 'tac' : 'weak'); }
        log(`${e.unit.b.name}の${e.kind}：${e.ok ? '成功' : '失敗'}`); renderUnits(); if (!quick) await sleep(760);
      }
      else if (e.t === 'duel') { log(`一騎討ち：${e.winner.b.name}の勝ち`); }
      else if (e.t === 'text') { log(e.text); if (!quick) await sleep(500); }
    }
    renderUnits();
  }
  function log(t) { logs.push(t); if (logs.length > 40) logs.shift(); const box = $('btLog'); box.innerHTML = logs.slice(-4).map(x => `<div>${esc(x)}</div>`).join(''); }

  // ---------- 射程のモデルと相性表 ----------
  function refHtml(selType) {
    const types = HEISHU.map(h => h.id), sym = m => m >= 1.4 ? ['◎', 'g2'] : m >= 1.15 ? ['○', 'g1'] : m <= 0.75 ? ['×', 'b2'] : m <= 0.9 ? ['△', 'b1'] : ['・', 'n'];
    const model = h => { const rg = h.range; let s = ''; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.abs(x) + Math.abs(y), me = x === 0 && y === 0; s += `<rect x="${(x + 3) * 11 + 1}" y="${(y + 3) * 11 + 1}" width="10" height="10" rx="2" class="${me ? 'rm-me' : d <= rg ? 'rm-on' : 'rm-off'}"/>`; } return `<div class="rm${h.id === selType ? ' sel' : ''}"><svg viewBox="0 0 78 78" width="62" height="62">${s}</svg><b>${h.mark} ${h.id}</b><small>射程${h.range}・移動${h.move}</small></div>`; };
    const rows = types.map(a => `<tr class="${a === selType ? 'sel' : ''}"><th>${HEISHU_BY_ID[a].mark} ${a}</th>${types.map(d => { const [t, c] = sym(matchOf(a, d)); return `<td class="${c}">${t}</td>`; }).join('')}</tr>`).join('');
    return `<div class="ref-t">射程のモデル<small>（赤が攻撃できるマス・中央が自分）</small></div><div class="rms">${HEISHU.map(model).join('')}</div>
      <div class="ref-t">兵種の相性表<small>（左の兵種が攻めたとき）</small></div>
      <table class="mt"><tr><th></th>${types.map(t => `<th>${HEISHU_BY_ID[t].mark}</th>`).join('')}</tr>${rows}</table>
      <div class="ref-n">◎ 大きく有利　○ 有利　・ ふつう　△ 不利　× 大きく不利<br>水軍は海沿いの国との戦いで強い。雨の日は鉄砲が撃てない。</div>`;
  }
  function renderRef() { const t = sel ? sel.type : null; $('btRef').innerHTML = refHtml(t); }

  // ---------- 情報・操作パネル ----------
  function info(u) {
    const box = $('btInfo'); if (!u) { box.innerHTML = '<div class="bt-hint">自軍の駒（金の点）をタップして命令</div>'; return; }
    const si = sideInfo(u.side), t = Field.terr(b, u.r, u.c), x = u.b;
    box.innerHTML = `<div class="bi"><span class="bimk" style="background:${si.color}">${HEISHU_BY_ID[u.type].mark}</span>
      <div class="bin"><b>${esc(x.name)}</b>${u.chief ? '<span class="tag">大将</span>' : ''}<small>${u.type}・${esc(si.name)}家・${t}</small></div>
      <div class="bib"><small>兵 ${u.n.toLocaleString()}／${u.n0.toLocaleString()}</small><div class="bar"><i style="width:${100 * u.n / u.n0}%;background:linear-gradient(90deg,#4a9a3a,#a8d060)"></i></div><small>士気 ${Math.round(u.morale)}</small><div class="bar"><i style="width:${u.morale}%;background:linear-gradient(90deg,#6a4a9a,#a88ad0)"></i></div></div>
      <div class="bist">統${x.lead} 武${x.bu} 知${x.chi} 魅${x.mi}</div></div>`;
  }
  let deploying = false, deployDone = null;
  const zoneOk = (r, c) => (human === 'A' ? r >= 8 : r >= 1 && r <= 4) && Field.terr(b, r, c) !== '城';
  function acts() {
    const box = $('btActs'); box.innerHTML = '';
    const add = (label, fn, cls, dis) => { const bt = document.createElement('button'); bt.className = 'fuda small ' + (cls || ''); bt.textContent = label; bt.disabled = !!dis; bt.onclick = fn; box.appendChild(bt); };
    const hint = t => { const d = document.createElement('div'); d.className = 'bt-hint'; d.textContent = t; box.appendChild(d); };
    if (deploying) { hint('配置：武将をタップし、光るマスをタップして置きかえ（味方どうしは入れかえ）'); add('配置完了・出陣', () => { deploying = false; sel = null; clearHl(); const d = deployDone; deployDone = null; if (d) d(); }, 'red'); return; }
    if (busy || b.over || b.phase !== human || auto) { hint(auto ? 'おまかせで進行中…' : b.over ? '' : '敵が動いています…'); return; }
    if (!sel) { add('手番を終える', endMyTurn, 'red'); return; }
    const u = sel;
    const undo = () => { if (u.prev && !u.acted) add('移動を取り消す', () => { u.r = u.prev.r; u.c = u.prev.c; u.hidden = u.prev.hidden; u.moved = false; u.prev = null; mode = 'move'; refreshAll(); }, 'red'); };
    if (mode === 'move') { hint('青いマスをタップして移動。その場で行動するなら下のボタン'); add('その場で行動', () => { mode = 'act'; refreshAll(); }); add('待機', () => { u.moved = u.acted = true; deselect(); }); }
    else if (mode === 'act') {
      const tg = Field.targetsFrom(b, u, u.r, u.c), nT = tg.units.length + (tg.castle ? 1 : 0);
      add(`攻撃${nT ? '' : '（届かない）'}`, () => { mode = 'atk'; refreshAll(); }, '', !nT);
      add('計略', () => { mode = 'tac'; refreshAll(); }, '', !u.b.id || Field.TACTICS.every(t => !Field.tacticOk(b, u, t.id)));
      add('一騎討ち', startDuel, '', !Field.duelOk(b, u));
      add('待機', () => { u.acted = true; deselect(); }); undo();
    } else if (mode === 'atk') { hint('赤いマスの相手をタップして攻撃'); add('もどる', () => { mode = 'act'; refreshAll(); }); undo(); }
    else if (mode === 'tac') {
      hint('使う計略をえらぶ（武将ごとに1日1回）');
      Field.TACTICS.forEach(t => add(t.id, () => useTactic(t.id), '', !Field.tacticOk(b, u, t.id) || (t.range > 0 && !Field.tTargets(b, u, t.id).length)));
      add('もどる', () => { mode = 'act'; refreshAll(); });
    } else if (mode === 'tacT') { hint(`${tkind}をかける相手（赤）をタップ`); add('もどる', () => { mode = 'tac'; refreshAll(); }); }
    else if (mode === 'duelT') { hint('一騎討ちを申し込む相手をタップ'); add('もどる', () => { mode = 'act'; refreshAll(); }); }
  }
  function refreshAll() {
    clearHl(); renderUnits(); info(sel); acts(); renderRef();
    if (deploying) { const z = []; for (let r = 0; r < Field.R; r++) for (let c = 0; c < Field.C; c++) if (zoneOk(r, c)) z.push([r, c]); hl(z, 'mv'); if (sel) hl([[sel.r, sel.c]], 'cur'); return; }
    if (!sel || b.phase !== human || busy || auto) return;
    const u = sel;
    const rangeCells = () => { const rg = Field.rangeOf(u), a = []; for (let r = 0; r < Field.R; r++) for (let c = 0; c < Field.C; c++) { const d = Math.abs(r - u.r) + Math.abs(c - u.c); if (d >= 1 && d <= rg) a.push([r, c]); } return a; };
    if (mode === 'move') {
      const rc = Field.reach(b, u); hl([...rc.keys()].map(k => [Math.floor(k / Field.C), k % Field.C]), 'mv'); hl([[u.r, u.c]], 'cur');
      // 今のターンに攻撃が届く敵に印
      const can = Field.foes(b, u).filter(x => !x.hidden && [...rc.keys()].some(k => { const r = Math.floor(k / Field.C), c = k % Field.C; const d = Math.abs(r - x.r) + Math.abs(c - x.c); return d >= 1 && d <= Field.rangeOf(u); }));
      hl(can.map(x => [x.r, x.c]), 'soft');
    }
    if (mode === 'act' || mode === 'atk') { const tg = Field.targetsFrom(b, u, u.r, u.c); const hit = new Set(tg.units.map(x => x.r * Field.C + x.c)); hl(rangeCells().filter(([r, c]) => !hit.has(r * Field.C + c)), 'rg'); }
    if (mode === 'atk') { const tg = Field.targetsFrom(b, u, u.r, u.c); hl(tg.units.map(x => [x.r, x.c]), 'at'); if (tg.castle) hl([[b.castle.r, b.castle.c]], 'at'); }
    if (mode === 'tacT') hl(Field.tTargets(b, u, tkind).map(x => [x.r, x.c]), 'at');
    if (mode === 'duelT') hl(Field.foes(b, u).filter(x => Field.dist(u, x) === 1 && x.b.id && !x.hidden && !b.duelUsed.has(x.b.id)).map(x => [x.r, x.c]), 'at');
    if (mode === 'act' || mode === 'tac') hl([[u.r, u.c]], 'cur');
  }
  function deselect() { sel = null; mode = 'idle'; refreshAll(); checkEndOfTurn(); }
  function select(u) { if (!u.moved) u.prev = null; sel = u; mode = u.moved ? 'act' : 'move'; refreshAll(); }

  // ---------- クリックの位置 → マス ----------
  function hitCell(x, y) {
    if (!is3d) { const c = Math.floor(x / S), r = Math.floor(y / S); return c >= 0 && r >= 0 && c < Field.C && r < Field.R ? [r, c] : null; }
    const c = Math.floor(x / S); if (c < 0 || c >= Field.C) return null;
    let ground = null; for (let r = Field.R - 1; r >= 0; r--) { const t = topY(r, c); if (y >= t && y < t + K3 + faceH(r, c)) { ground = [r, c]; break; } }
    let uh = null; b.units.filter(u => u.alive).forEach(u => { const p = unitXY(u); if (x >= p.x + 6 && x <= p.x + 54 * p.s + 6 && y >= p.y && y <= p.y + 60 * p.s && (!uh || u.r > uh.r)) uh = u; });
    if (ground && hlSet.has(ground[0] * Field.C + ground[1])) return ground;
    if (uh) return [uh.r, uh.c];
    return ground;
  }

  // ---------- 入力 ----------
  function onCell(r, c) {
    if (deploying) {
      const u = Field.unitAt(b, r, c);
      if (u && u.side === human) { if (sel && sel !== u) { const t = { r: u.r, c: u.c }; u.r = sel.r; u.c = sel.c; sel.r = t.r; sel.c = t.c; sel = null; Sound.sfx('click'); } else sel = u; return refreshAll(); }
      if (sel && !u && zoneOk(r, c)) { sel.r = r; sel.c = c; sel = null; return refreshAll(); }
      if (u) { info(u); return; }
      sel = null; return refreshAll();
    }
    if (busy || b.over || b.phase !== human || auto) return;
    const u = Field.unitAt(b, r, c);
    if (mode === 'atk' && sel) {
      const tg = Field.targetsFrom(b, sel, sel.r, sel.c);
      if (u && tg.units.includes(u)) return act(() => Field.attack(b, sel, u));
      if (tg.castle && r === b.castle.r && c === b.castle.c) return act(() => Field.attack(b, sel, 'castle'));
      mode = 'act'; return refreshAll();
    }
    if (mode === 'tacT' && sel) { if (u && Field.tTargets(b, sel, tkind).includes(u)) return act(() => Field.tactic(b, sel, tkind, u)); mode = 'tac'; return refreshAll(); }
    if (mode === 'duelT' && sel) { if (u && u.side !== human && Field.dist(sel, u) === 1 && u.b.id && !u.hidden && !b.duelUsed.has(u.b.id)) return playerDuel(sel, u); mode = 'act'; return refreshAll(); }
    if (mode === 'move' && sel) {
      const k = r * Field.C + c, rc = Field.reach(b, sel);
      if (u === sel) { mode = 'act'; return refreshAll(); }
      if (!u && rc.has(k)) { busy = true; const from = { r: sel.r, c: sel.c, hidden: sel.hidden }; const ev = Field.move(b, sel, r, c); sel.prev = ev.length <= 1 && !(from.r === r && from.c === c) ? from : null; return playEvents(ev).then(() => { busy = false; if (b.over) return finish(); if (!sel.alive) return deselect(); mode = 'act'; refreshAll(); }); }
    }
    if (u && u.side === human && !u.acted) return select(u);
    if (u) { info(u); return; }
    if (sel) { sel = null; mode = 'idle'; refreshAll(); }
  }
  async function act(fn) { busy = true; clearHl(); acts(); const ev = fn(); await playEvents(ev); busy = false; if (b.over) return finish(); if (sel) { sel.acted = true; } deselect(); }
  function useTactic(id) {
    const u = sel; if (Field.TACTICS.find(t => t.id === id).range === 0) return act(() => Field.tactic(b, u, id, null));
    tkind = id; mode = 'tacT'; refreshAll();
  }
  function endMyTurn() { if (busy) return; sel = null; mode = 'idle'; clearHl(); if (wake) { const w = wake; wake = null; w(); } }
  function checkEndOfTurn() { if (b.over || b.phase !== human || busy) return; if (!Field.live(b, human).some(u => !u.acted)) setTimeout(() => { if (!busy && b.phase === human && !Field.live(b, human).some(u => !u.acted)) endMyTurn(); }, 450); }

  // ---------- 一騎討ち ----------
  function modal(html) { const m = $('btModal'); m.innerHTML = `<div class="bt-card">${html}</div>`; m.classList.remove('hidden'); return m; }
  const closeModal = () => $('btModal').classList.add('hidden');
  const icon = { '斬る': '⚔', '受ける': '🛡', 'かわす': '💨' };
  function duelUI(d, mineIsU) {
    if (CFG.get('duel') === 'auto') { for (;;) { const r = Field.duelRound(d, Field.aiPick(), Field.aiPick()); if (r.done) break; } return Promise.resolve(Field.duelFinish(b, d)); }
    return new Promise(resolve => {
      const me = mineIsU ? 'u' : 't', draw = (msg) => {
        const m = modal(`<div class="duel-t">一騎討ち</div>
          <div class="duel-v"><div><b>${esc(d.u.b.name)}</b><small>武勇 ${d.u.b.bu}</small><div class="bar"><i style="width:${d.hp.u}%;background:linear-gradient(90deg,#c8452c,#e0884a)"></i></div></div><span>VS</span>
          <div><b>${esc(d.t.b.name)}</b><small>武勇 ${d.t.b.bu}</small><div class="bar"><i style="width:${d.hp.t}%;background:linear-gradient(90deg,#c8452c,#e0884a)"></i></div></div></div>
          <div class="duel-r">${d.rounds.map(r => `<span>${r.pu[0]}／${r.pt[0]}${r.w === null ? '（相打ち）' : r.w === 'u' ? '（左の勝ち）' : '（右の勝ち）'}</span>`).join('')}</div>
          <p class="duel-m">${msg || `第${d.round + 1}合：どれで挑む？　<small>斬る＞かわす＞受ける＞斬る</small>`}</p>
          <div class="duel-b">${Field.PICKS.map(p => `<button class="fuda" data-p="${p}">${icon[p]} ${p}</button>`).join('')}</div>`);
        m.querySelectorAll('[data-p]').forEach(bt => bt.onclick = async () => {
          const mine = bt.getAttribute('data-p'), foe = Field.aiPick(), res = mineIsU ? Field.duelRound(d, mine, foe) : Field.duelRound(d, foe, mine);
          m.querySelectorAll('button').forEach(x => x.disabled = true);
          if (res.done) { const w = Field.duelWinner(d); const ev = Field.duelFinish(b, d); draw(`${w === me ? '勝った！' : '敗れた…'}`); m.querySelector('.duel-b').innerHTML = ''; await sleep(900); closeModal(); resolve(ev); }
          else draw(res.w === null ? '相打ち！' : (res.w === me ? 'うまく決まった！' : 'やられた！'));
          if (!res.done) await sleep(700), draw();
        });
      };
      draw();
    });
  }
  async function playerDuel(u, t) {
    busy = true; clearHl();
    if (!Field.duelAccept(b, u, t)) { await playEvents(Field.declined(b, t)); busy = false; mode = 'act'; return refreshAll(); }
    await playEvents([{ t: 'text', text: `${t.b.name}が一騎討ちを受けた！` }]);
    const ev = await duelUI(Field.duelNew(u, t), true); await playEvents(ev); busy = false; if (b.over) return finish(); u.acted = true; deselect();
  }
  function startDuel() { mode = 'duelT'; refreshAll(); }
  async function askDuel(e) { // 敵から申し込まれた
    const m = modal(`<div class="duel-t">一騎討ちの申し込み</div><p class="duel-m">${esc(e.unit.b.name)}が、${esc(e.target.b.name)}に一騎討ちを挑んできた！</p><div class="duel-b"><button class="fuda red" data-y="1">受ける</button><button class="fuda" data-y="0">断る</button></div>`);
    const yes = await new Promise(res => m.querySelectorAll('[data-y]').forEach(bt => bt.onclick = () => res(bt.getAttribute('data-y') === '1')));
    closeModal();
    if (!yes) return Field.declined(b, e.target);
    return duelUI(Field.duelNew(e.unit, e.target), false);
  }

  // ---------- 進行 ----------
  async function aiPhase(side) {
    for (let guard = 0; guard < 20 && !b.over; guard++) {
      const ev = Field.aiStep(b, side, auto || quick ? null : human); if (!ev) break;
      const req = ev.find(e => e.t === 'duelReq');
      if (req) { const ev2 = await askDuel(req); await playEvents(ev.filter(e => e !== req)); await playEvents(ev2); }
      else await playEvents(ev);
      if (!quick) await sleep(auto ? 120 : 220);
    }
  }
  async function run() {
    while (!b.over) {
      const side = b.phase;
      if (side === human && !auto) {
        sel = null; mode = 'idle'; refreshAll();
        if (!Field.live(b, human).some(u => !u.acted)) { /* 動ける部隊がない */ } else await new Promise(res => { wake = res; });
        if (b.over) break;
      } else await aiPhase(side);
      if (b.over) break;
      const ev = Field.endPhase(b); await playEvents(ev);
      if (b.phase === 'A' && !b.over) { dayBanner(); await sleep(quick ? 0 : 700); } else if (!b.over && !quick) { dayBanner(b.phase === human ? '自軍の手番' : '敵の手番'); await sleep(550); }
      renderUnits();
    }
    await finish();
  }
  function dayBanner(t) { const d = $('btBanner'); d.textContent = t || `第${b.day}日`; d.className = 'show'; setTimeout(() => d.className = '', 900); }
  async function finish() {
    if (finished) return; finished = true; busy = true; if (wake) { const w = wake; wake = null; w(); } clearHl(); acts(); renderUnits();
    const res = Field.result(b, b.retreat), mine = human === 'A' ? res.win : !res.win;
    const bn = $('btBanner'); bn.textContent = b.retreat ? '退却' : mine ? '勝利' : '敗北'; bn.className = 'big ' + (mine && !b.retreat ? 'win' : 'lose'); await sleep(quick ? 300 : 1900); bn.className = '';
    $('battle').classList.add('hidden'); closeModal(); Sound.play(b.retreat || !mine ? 'lose' : 'win', { then: 'map' }); onDone(res);
  }

  // ---------- 外から呼ぶ ----------
  function open(c) {
    return new Promise(resolve => {
      Sound.play('battle'); Sound.sfx('horagai'); if (window.TutHook) setTimeout(() => TutHook('battle'), 1200); ctx = c; human = c.playerSide || 'A'; b = Field.create(c); auto = false; quick = CFG.get('anim') === false; sel = null; mode = 'idle'; busy = false; wake = null; logs = []; finished = false; onDone = resolve;
      svg = $('btSvg');
      const a = sideInfo('A'), d = sideInfo('D');
      $('btPlace').textContent = `${c.pr.name}の合戦`; $('btSides').textContent = `${a.name}家（攻）　対　${d.name}${c.D.did ? '家' : ''}（守）`;
      $('battle').classList.remove('hidden'); $('btModal').classList.add('hidden'); build(); $('btAuto').textContent = 'おまかせ'; info(null); acts(); log(`${b.weather === '雨' ? '雨の中、' : ''}合戦が始まった。十日のうちに城を落とせ！`);
      deploying = false; deployDone = null;
      const go = () => { dayBanner(); run(); };
      if (c.playerSide && !quick && Field.live(b, human).length > 1) { deploying = true; deployDone = go; refreshAll(); log('出陣前に武将の配置を決められる。'); } else go();
    });
  }
  function init() {
    svg = $('btSvg'); window.addEventListener('resize', () => { if (b && !finished) fitBoard(); });
    svg.addEventListener('click', e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse()); const cell = hitCell(q.x, q.y); if (cell) onCell(cell[0], cell[1]); });
    $('btRefBtn').onclick = () => { const m = modal(`<div class="ref-card" style="text-align:left">${refHtml(sel ? sel.type : null)}</div><div class="duel-b"><button class="fuda" id="refClose" type="button">とじる</button></div>`); m.querySelector('#refClose').onclick = closeModal; };
    $('bt3d').onclick = () => { is3d = !is3d; try { localStorage.setItem('tenka_bt3d', is3d ? '1' : '0'); } catch (_) {} if (b && !finished) { build(); refreshAll(); } $('bt3d').textContent = is3d ? '2D' : '3D'; };
    try { is3d = localStorage.getItem('tenka_bt3d') !== '0'; } catch (_) {} $('bt3d').textContent = is3d ? '2D' : '3D';
    $('btAuto').onclick = () => { auto = !auto; $('btAuto').textContent = auto ? '手動にもどす' : 'おまかせ'; if (auto) { sel = null; mode = 'idle'; clearHl(); if (wake) { const w = wake; wake = null; w(); } } acts(); };
    $('btQuick').onclick = () => { quick = true; auto = true; if (wake) { const w = wake; wake = null; w(); } };
    $('btRetreat').onclick = () => {
      if (b.over || finished) return;
      const m = modal('<div class="duel-t">退却しますか？</div><p class="duel-m">残った兵は国にもどるが、追撃で少し減る。</p><div class="duel-b"><button class="fuda" data-y="0">戦う</button><button class="fuda red" data-y="1">退却する</button></div>');
      m.querySelectorAll('[data-y]').forEach(bt => bt.onclick = () => { closeModal(); if (bt.getAttribute('data-y') === '1') { b.over = true; if (human === 'A') { b.retreat = true; b.winner = 'D'; } else { b.winner = 'A'; b.notes.push('城を捨てて退いた'); } if (wake) { const w = wake; wake = null; w(); } if (!busy) run2(); } });
    };
  }
  function run2() { /* 手番待ちのままのとき、退却で終わらせる */ if (!finished) finish(); }
  return { init, open, screenOf: (r, c) => { const m = svg.getScreenCTM(); return [m.a * (c * S + S / 2) + m.e, m.d * (topY(r, c) + cellH() / 2) + m.f]; }, get state() { return b; }, get hooks() { return { onCell, endMyTurn }; } };
})();
