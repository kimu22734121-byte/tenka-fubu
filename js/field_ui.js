// 天下布武伝 戦場の画面（マス目の描画・操作・演出）
'use strict';
const FieldUI = (() => {
  const S = 60, W = Field.C * S, H = Field.R * S, NS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PAL = { '平': '#d7dfae', '道': '#e8d8a8', '森': '#86a860', '山': '#c3b392', '川': '#79abd0', '橋': '#79abd0', '城': '#d7dfae' };
  let b, ctx, human, auto, quick, sel, mode, tkind, busy, wake, onDone, svg, L, units = {}, logs = [], finished;

  // ---------- 描画 ----------
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); if (parent) parent.appendChild(e); return e; };
  function tileSvg(t, r, c) {
    const x = c * S, y = r * S, k = r * 31 + c * 17; let s = `<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${PAL[t]}"/>`;
    const px = n => x + ((k * (n + 3)) % 40) + 8, py = n => y + ((k * (n + 7)) % 40) + 10;
    if (t === '平') for (let i = 0; i < 3; i++) s += `<path d="M${px(i)} ${py(i)}l2 -6m3 6l1 -5m3 5l3 -6" stroke="#9db46f" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/>`;
    if (t === '道') s += `<rect x="${x + 7}" y="${y + 7}" width="46" height="46" rx="13" fill="#f3e8c6" opacity=".75"/><circle cx="${px(1)}" cy="${py(2)}" r="1.6" fill="#c9b27a"/><circle cx="${px(3)}" cy="${py(4)}" r="1.4" fill="#c9b27a"/>`;
    if (t === '森') for (let i = 0; i < 3; i++) { const tx = x + 14 + i * 16 + (i === 1 ? 0 : 0), ty = y + 22 + (i === 1 ? -6 : 8); s += `<rect x="${tx - 1.5}" y="${ty + 10}" width="3" height="8" fill="#5a3f26"/><path d="M${tx} ${ty - 12}L${tx + 10} ${ty + 4}H${tx - 10}Z" fill="#3f7a3a"/><path d="M${tx} ${ty - 4}L${tx + 12} ${ty + 12}H${tx - 12}Z" fill="#2f6a30"/>`; }
    if (t === '山') s += `<path d="M${x + 4} ${y + 50}L${x + 22} ${y + 14}L${x + 40} ${y + 50}Z" fill="#8a7658"/><path d="M${x + 22} ${y + 14}L${x + 29} ${y + 28}L${x + 22} ${y + 25}L${x + 16} ${y + 28}Z" fill="#f4f0e6"/><path d="M${x + 26} ${y + 50}L${x + 42} ${y + 24}L${x + 58} ${y + 50}Z" fill="#a08a6a"/><path d="M${x + 42} ${y + 24}L${x + 47} ${y + 34}L${x + 42} ${y + 32}L${x + 37} ${y + 34}Z" fill="#f4f0e6"/>`;
    if (t === '川' || t === '橋') { s += `<path d="M${x + 4} ${y + 20}q7 -7 13 0t13 0t13 0t13 0" stroke="#e6f3ff" stroke-width="2" fill="none" opacity=".85"/><path d="M${x + 4} ${y + 42}q7 -7 13 0t13 0t13 0t13 0" stroke="#e6f3ff" stroke-width="2" fill="none" opacity=".7"/>`; }
    if (t === '橋') s += `<rect x="${x + 14}" y="${y + 2}" width="32" height="56" fill="#a07a4c" stroke="#5a3f26" stroke-width="1.5"/>` + [10, 20, 30, 40, 50].map(o => `<path d="M${x + 14} ${y + o}h32" stroke="#5a3f26" stroke-width="1.2"/>`).join('');
    if (t === '城') s += `<g transform="translate(${x + 30},${y + 36}) scale(2.7)"><path d="M-6,4L-4.6,-2H4.6L6,4Z" fill="#f2e9d2" stroke="#2a2118" stroke-width=".7"/><path d="M-6.5,-2L0,-7.2L6.5,-2Z" fill="#3a3a44" stroke="#2a2118" stroke-width=".7"/><path d="M-3.6,-2L0,-4.7L3.6,-2Z" fill="#f2e9d2" stroke="#2a2118" stroke-width=".5"/><path d="M-4,-4.7L0,-9L4,-4.7Z" fill="#3a3a44" stroke="#2a2118" stroke-width=".6"/></g>`;
    return s + `<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="none" stroke="rgba(60,40,20,.28)" stroke-width="1"/>`;
  }
  const sideInfo = side => { const x = ctx[side]; const d = x.did && DAIMYO_BY_ID[x.did]; return { color: d ? d.color : '#8a8470', mon: d ? d.mon : null, name: d ? d.name : '空き国' }; };
  function unitSvg(u) {
    const si = sideInfo(u.side), up = u.side === 'A';
    const body = up ? 'M30 5L50 15L53 51H7L10 15Z' : 'M7 9H53L50 45L30 55L10 45Z';
    const my = up ? 38 : 31, hy = up ? 55 : 57;
    const flag = si.mon ? `<g transform="translate(${up ? 41 : 40},${up ? 1 : 3})"><path d="M0 0V16" stroke="#2a2118" stroke-width="1.4"/><path d="M.5 1H17V12H.5Z" fill="${si.color}" stroke="#2a2118" stroke-width=".8"/><g transform="translate(8.7,6.5) scale(.5)">${monInner(si.mon, '#f6ecd0')}</g></g>` : '';
    return `<ellipse cx="30" cy="54" rx="22" ry="5" fill="rgba(0,0,0,.28)"/>
      <path class="koma" d="${body}" fill="${si.color}" stroke="#1e1812" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="${body}" fill="rgba(255,248,225,.22)" transform="translate(30 ${up ? 30 : 30}) scale(.8) translate(-30 -30)"/>
      <text class="mk" x="30" y="${my + 4}" text-anchor="middle" font-size="25" font-weight="700" fill="#1e1812">${HEISHU_BY_ID[u.type].mark}</text>
      ${flag}
      <rect x="8" y="${hy}" width="44" height="4.5" rx="2" fill="#2a2118"/><rect class="hp" x="8.8" y="${hy + .8}" width="${Math.max(0, 42.4 * u.n / u.n0)}" height="2.9" rx="1.4" fill="${u.n / u.n0 > .5 ? '#6fbf4a' : u.n / u.n0 > .25 ? '#e0b030' : '#d03a20'}"/>
      <rect x="8" y="${hy + 5}" width="44" height="2" fill="#2a2118"/><rect class="mo" x="8" y="${hy + 5}" width="${44 * Math.max(0, u.morale) / 100}" height="2" fill="#a88ad0"/>
      <circle class="mine-dot" cx="9" cy="${up ? 12 : 14}" r="3.6" fill="${u.side === human ? '#ffd36a' : 'none'}" stroke="${u.side === human ? '#7a1a0c' : 'none'}" stroke-width="1"/>
      ${u.confused ? '<text x="30" y="14" text-anchor="middle" font-size="16">💫</text>' : ''}${u.hidden ? '<text x="30" y="14" text-anchor="middle" font-size="14" fill="#2a2118">伏</text>' : ''}`;
  }
  const pos = u => `translate(${u.c * S}px,${u.r * S}px)`;
  function build() {
    svg.innerHTML = ''; units = {};
    const t = el('g', {}, svg); let html = ''; for (let r = 0; r < Field.R; r++) for (let c = 0; c < Field.C; c++) html += tileSvg(b.grid[r][c], r, c); t.innerHTML = html;
    el('g', { id: 'btWall' }, svg);
    L = { hl: el('g', {}, svg), un: el('g', {}, svg), fx: el('g', { 'pointer-events': 'none' }, svg) };
    b.units.forEach(u => { const g = el('g', { class: 'bu' }, L.un); g.style.transform = pos(u); g.innerHTML = unitSvg(u); units[u.id] = g; });
    wallBadge();
  }
  function wallBadge() {
    const w = $('btWall'); const x = b.castle.c * S, y = b.castle.r * S;
    w.innerHTML = `<rect x="${x + 3}" y="${y + 2}" width="${S - 6}" height="11" rx="3" fill="rgba(30,24,18,.85)"/><rect x="${x + 5}" y="${y + 9}" width="${(S - 10) * Math.max(0, b.wall) / Math.max(1, b.wall0)}" height="2.6" fill="#e6c76e"/><text x="${x + S / 2}" y="${y + 9}" text-anchor="middle" font-size="9" fill="#f4ecd8">城壁 ${b.wall}</text>`;
  }
  function renderUnits() {
    b.units.forEach(u => { const g = units[u.id]; g.style.transform = pos(u); g.innerHTML = unitSvg(u); g.classList.toggle('dead', !u.alive); g.classList.toggle('done', u.alive && u.side === human && u.acted && b.phase === human); g.classList.toggle('sel', sel === u); g.classList.toggle('hid', u.hidden); });
    wallBadge(); $('btDay').textContent = `第${b.day}日`; $('btWeather').textContent = b.weather === '雨' ? '☂ 雨' : '☀ 晴'; $('btWeather').className = 'bt-weather ' + (b.weather === '雨' ? 'rain' : 'sun'); $('btRain').classList.toggle('on', b.weather === '雨');
    $('btPhase').textContent = b.phase === human ? '自軍の手番' : '敵の手番';
  }
  function hl(cells, cls) { cells.forEach(([r, c]) => el('rect', { x: c * S + 2, y: r * S + 2, width: S - 4, height: S - 4, rx: 6, class: 'hl ' + cls, 'data-r': r, 'data-c': c }, L.hl)); }
  const clearHl = () => { L.hl.innerHTML = ''; };

  // ---------- 演出 ----------
  const center = p => ({ x: p.c * S + S / 2, y: p.r * S + S / 2 });
  function pop(p, text, cls) { const { x, y } = center(p); const t = el('text', { x, y: y - 10, 'text-anchor': 'middle', class: 'pop ' + (cls || '') }, L.fx); t.textContent = text; setTimeout(() => t.remove(), 1300); }
  function fx(kind, from, to) {
    const a = center(from), z = center(to || from);
    if (kind === 'slash') { const l = el('path', { d: `M${z.x - 18} ${z.y - 18}L${z.x + 18} ${z.y + 18}M${z.x + 14} ${z.y - 20}L${z.x - 10} ${z.y + 16}`, class: 'fx-slash' }, L.fx); setTimeout(() => l.remove(), 500); }
    if (kind === 'arrow') { const l = el('line', { x1: a.x, y1: a.y, x2: z.x, y2: z.y, class: 'fx-arrow' }, L.fx); setTimeout(() => l.remove(), 500); }
    if (kind === 'shot') { const l = el('line', { x1: a.x, y1: a.y, x2: z.x, y2: z.y, class: 'fx-shot' }, L.fx); const c = el('circle', { cx: z.x, cy: z.y, r: 8, class: 'fx-flash' }, L.fx); setTimeout(() => { l.remove(); c.remove(); }, 500); }
    if (kind === 'fire') for (let i = 0; i < 6; i++) { const c = el('circle', { cx: z.x + (i - 2.5) * 7, cy: z.y + 10 - (i % 3) * 8, r: 7, class: 'fx-fire', style: `animation-delay:${i * 60}ms` }, L.fx); setTimeout(() => c.remove(), 1100); }
    if (kind === 'ring') { const c = el('circle', { cx: z.x, cy: z.y, r: 10, class: 'fx-ring' }, L.fx); setTimeout(() => c.remove(), 900); }
  }
  async function playEvents(evs) {
    for (const e of evs) {
      if (e.t === 'move') { renderUnits(); await sleep(quick ? 0 : 340); }
      else if (e.t === 'fx') { if (!quick) { fx(e.kind, e.unit, e.target); await sleep(220); } }
      else if (e.t === 'dmg') { if (!quick) { pop(e.unit, `−${e.amt}`, 'dmg'); if (e.eff === 2) pop({ r: e.unit.r - 0.4, c: e.unit.c }, '効果は抜群！', 'eff'); if (e.eff === 0) pop({ r: e.unit.r - 0.4, c: e.unit.c }, 'いまひとつ…', 'weak'); } renderUnits(); if (!quick) await sleep(360); }
      else if (e.t === 'rout') { if (!quick) pop(e.unit, e.unit.n > 0 ? '敗走！' : '壊滅！', 'eff'); renderUnits(); log(`${e.unit.b.name}の隊が${e.unit.n > 0 ? '敗走した' : '壊滅した'}`); if (!quick) await sleep(380); }
      else if (e.t === 'wall') { if (!quick) pop(b.castle, `城壁 −${e.amt}`, 'dmg'); wallBadge(); if (!quick) await sleep(240); }
      else if (e.t === 'tactic') {
        if (!quick) { const k = e.kind; if (k === '火計' && e.target) fx('fire', e.target); else if (k === '鼓舞' || k === '伏兵') fx('ring', e.unit); else if (e.target) fx('ring', e.target); pop(e.unit, `${k}${e.ok ? '！' : ' 失敗'}`, e.ok ? 'tac' : 'weak'); }
        log(`${e.unit.b.name}の${e.kind}：${e.ok ? '成功' : '失敗'}`); renderUnits(); if (!quick) await sleep(700);
      }
      else if (e.t === 'duel') { log(`一騎討ち：${e.winner.b.name}の勝ち`); }
      else if (e.t === 'text') { log(e.text); if (!quick) await sleep(500); }
    }
    renderUnits();
  }
  function log(t) { logs.push(t); if (logs.length > 40) logs.shift(); const box = $('btLog'); box.innerHTML = logs.slice(-4).map(x => `<div>${esc(x)}</div>`).join(''); }

  // ---------- 情報・操作パネル ----------
  function info(u) {
    const box = $('btInfo'); if (!u) { box.innerHTML = '<div class="bt-hint">自軍の駒（金の点）をタップして命令</div>'; return; }
    const si = sideInfo(u.side), t = Field.terr(b, u.r, u.c), x = u.b;
    box.innerHTML = `<div class="bi"><span class="bimk" style="background:${si.color}">${HEISHU_BY_ID[u.type].mark}</span>
      <div class="bin"><b>${esc(x.name)}</b>${u.chief ? '<span class="tag">大将</span>' : ''}<small>${u.type}・${esc(si.name)}家・${t}</small></div>
      <div class="bib"><small>兵 ${u.n.toLocaleString()}／${u.n0.toLocaleString()}</small><div class="bar"><i style="width:${100 * u.n / u.n0}%;background:linear-gradient(90deg,#4a9a3a,#a8d060)"></i></div><small>士気 ${Math.round(u.morale)}</small><div class="bar"><i style="width:${u.morale}%;background:linear-gradient(90deg,#6a4a9a,#a88ad0)"></i></div></div>
      <div class="bist">統${x.lead} 武${x.bu} 知${x.chi} 魅${x.mi}</div></div>`;
  }
  function acts() {
    const box = $('btActs'); box.innerHTML = '';
    const add = (label, fn, cls, dis) => { const bt = document.createElement('button'); bt.className = 'fuda small ' + (cls || ''); bt.textContent = label; bt.disabled = !!dis; bt.onclick = fn; box.appendChild(bt); };
    const hint = t => { const d = document.createElement('div'); d.className = 'bt-hint'; d.textContent = t; box.appendChild(d); };
    if (busy || b.over || b.phase !== human || auto) { hint(auto ? 'おまかせで進行中…' : b.over ? '' : '敵が動いています…'); return; }
    if (!sel) { add('手番を終える', endMyTurn, 'red'); return; }
    const u = sel;
    if (mode === 'move') { hint('青いマスをタップして移動。その場で行動するなら下のボタン'); add('その場で行動', () => { mode = 'act'; refreshAll(); }); add('待機', () => { u.moved = u.acted = true; deselect(); }); }
    else if (mode === 'act') {
      const tg = Field.targetsFrom(b, u, u.r, u.c), nT = tg.units.length + (tg.castle ? 1 : 0);
      add(`攻撃${nT ? '' : '（届かない）'}`, () => { mode = 'atk'; refreshAll(); }, '', !nT);
      add('計略', () => { mode = 'tac'; refreshAll(); }, '', !u.b.id || Field.TACTICS.every(t => !Field.tacticOk(b, u, t.id)));
      add('一騎討ち', startDuel, '', !Field.duelOk(b, u));
      add('待機', () => { u.acted = true; deselect(); });
    } else if (mode === 'atk') { hint('赤いマスの相手をタップして攻撃'); add('もどる', () => { mode = 'act'; refreshAll(); }); }
    else if (mode === 'tac') {
      hint('使う計略をえらぶ（武将ごとに1日1回）');
      Field.TACTICS.forEach(t => add(t.id, () => useTactic(t.id), '', !Field.tacticOk(b, u, t.id) || (t.range > 0 && !Field.tTargets(b, u, t.id).length)));
      add('もどる', () => { mode = 'act'; refreshAll(); });
    } else if (mode === 'tacT') { hint(`${tkind}をかける相手（赤）をタップ`); add('もどる', () => { mode = 'tac'; refreshAll(); }); }
    else if (mode === 'duelT') { hint('一騎討ちを申し込む相手をタップ'); add('もどる', () => { mode = 'act'; refreshAll(); }); }
  }
  function refreshAll() {
    clearHl(); renderUnits(); info(sel); acts();
    if (!sel || b.phase !== human || busy || auto) return;
    const u = sel;
    if (mode === 'move') { hl([...Field.reach(b, u).keys()].map(k => [Math.floor(k / Field.C), k % Field.C]), 'mv'); hl([[u.r, u.c]], 'cur'); }
    if (mode === 'atk') { const tg = Field.targetsFrom(b, u, u.r, u.c); hl(tg.units.map(x => [x.r, x.c]), 'at'); if (tg.castle) hl([[b.castle.r, b.castle.c]], 'at'); }
    if (mode === 'tacT') hl(Field.tTargets(b, u, tkind).map(x => [x.r, x.c]), 'at');
    if (mode === 'duelT') hl(Field.foes(b, u).filter(x => Field.dist(u, x) === 1 && x.b.id && !x.hidden && !b.duelUsed.has(x.b.id)).map(x => [x.r, x.c]), 'at');
    if (mode === 'act' || mode === 'tac') hl([[u.r, u.c]], 'cur');
  }
  function deselect() { sel = null; mode = 'idle'; refreshAll(); checkEndOfTurn(); }
  function select(u) { sel = u; mode = u.moved ? 'act' : 'move'; refreshAll(); }

  // ---------- 入力 ----------
  function onCell(r, c) {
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
      if (!u && rc.has(k)) { busy = true; const ev = Field.move(b, sel, r, c); return playEvents(ev).then(() => { busy = false; if (b.over) return finish(); if (!sel.alive) return deselect(); mode = 'act'; refreshAll(); }); }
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
      if (b.phase === 'A' && !b.over) { dayBanner(); await sleep(quick ? 0 : 700); }
      renderUnits();
    }
    await finish();
  }
  function dayBanner() { const d = $('btBanner'); d.textContent = `第${b.day}日`; d.className = 'show'; setTimeout(() => d.className = '', 900); }
  async function finish() {
    if (finished) return; finished = true; busy = true; if (wake) { const w = wake; wake = null; w(); } clearHl(); acts(); renderUnits();
    const res = Field.result(b, b.retreat), mine = human === 'A' ? res.win : !res.win;
    const bn = $('btBanner'); bn.textContent = b.retreat ? '退却' : mine ? '勝利' : '敗北'; bn.className = 'big ' + (mine && !b.retreat ? 'win' : 'lose'); await sleep(quick ? 300 : 1900); bn.className = '';
    $('battle').classList.add('hidden'); closeModal(); onDone(res);
  }

  // ---------- 外から呼ぶ ----------
  function open(c) {
    return new Promise(resolve => {
      ctx = c; human = c.playerSide || 'A'; b = Field.create(c); auto = false; quick = false; sel = null; mode = 'idle'; busy = false; wake = null; logs = []; finished = false; onDone = resolve;
      svg = $('btSvg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const a = sideInfo('A'), d = sideInfo('D');
      $('btPlace').textContent = `${c.pr.name}の合戦`; $('btSides').textContent = `${a.name}家（攻）　対　${d.name}${c.D.did ? '家' : ''}（守）`;
      $('battle').classList.remove('hidden'); $('btModal').classList.add('hidden'); build(); $('btAuto').textContent = 'おまかせ'; renderUnits(); info(null); acts(); log(`${b.weather === '雨' ? '雨の中、' : ''}合戦が始まった。十日のうちに城を落とせ！`);
      dayBanner(); run();
    });
  }
  function init() {
    svg = $('btSvg');
    svg.addEventListener('click', e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse()); const c = Math.floor(q.x / S), rr = Math.floor(q.y / S); if (c >= 0 && rr >= 0 && c < Field.C && rr < Field.R) onCell(rr, c); });
    $('btAuto').onclick = () => { auto = !auto; $('btAuto').textContent = auto ? '手動にもどす' : 'おまかせ'; if (auto) { sel = null; mode = 'idle'; clearHl(); if (wake) { const w = wake; wake = null; w(); } } acts(); };
    $('btQuick').onclick = () => { quick = true; auto = true; if (wake) { const w = wake; wake = null; w(); } };
    $('btRetreat').onclick = () => {
      if (b.over || finished) return;
      const m = modal('<div class="duel-t">退却しますか？</div><p class="duel-m">残った兵は国にもどるが、追撃で少し減る。</p><div class="duel-b"><button class="fuda" data-y="0">戦う</button><button class="fuda red" data-y="1">退却する</button></div>');
      m.querySelectorAll('[data-y]').forEach(bt => bt.onclick = () => { closeModal(); if (bt.getAttribute('data-y') === '1') { b.over = true; if (human === 'A') { b.retreat = true; b.winner = 'D'; } else { b.winner = 'A'; b.notes.push('城を捨てて退いた'); } if (wake) { const w = wake; wake = null; w(); } if (!busy) run2(); } });
    };
  }
  function run2() { /* 手番待ちのままのとき、退却で終わらせる */ if (!finished) finish(); }
  return { init, open, get state() { return b; }, get hooks() { return { onCell, endMyTurn }; } };
})();
