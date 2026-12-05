// 天下布武伝 地図の描画（SVG）：国の塗り分け、家紋、旗印、城、ズーム・パン、国の選択
'use strict';
const SVGNS = 'http://www.w3.org/2000/svg';
const NO_OWNER_COLOR = '#b9ae95';

// ---- 家紋（-10〜10の座標で描く） ----
function monInner(type, c) {
  const st = `fill="none" stroke="${c}" stroke-width="1.5"`, fl = `fill="${c}"`;
  const rot = (n, f) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i})">${f}</g>`).join('');
  switch (type) {
    case 'mokko': return `<circle r="8.3" ${st}/>` + [[-3.3, -3.3], [3.3, -3.3], [-3.3, 3.3], [3.3, 3.3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.7" ${fl}/>`).join('');
    case 'hishi': return [[0, -4.2], [4.2, 0], [0, 4.2], [-4.2, 0]].map(([x, y]) => `<path d="M${x},${y - 3.6}L${x + 3.6},${y}L${x},${y + 3.6}L${x - 3.6},${y}Z" ${fl}/>`).join('');
    case 'tora': return `<circle r="8.3" ${st}/><path d="M-5,4Q-4,-6 0,-7Q-1,-1 0,0Q1,-1 0,-7Q4,-6 5,4Q0,1 -5,4Z" ${fl}/>`;
    case 'mitsuboshi': return `<rect x="-7" y="-5.5" width="14" height="2.6" ${fl}/>` + [-4.6, 0, 4.6].map(x => `<circle cx="${x}" cy="3" r="2.2" ${fl}/>`).join('');
    case 'uroko': return `<path d="M0,-8L-4,-1L4,-1Z M-4,-0.4L-8,6.6L0,6.6Z M4,-0.4L0,6.6L8,6.6Z" ${fl}/>`;
    case 'tomoe': return `<circle r="8.6" ${st}/>` + rot(3, `<circle cx="0" cy="-3.6" r="2.4" ${fl}/><path d="M0,-6Q6,-5 5,1" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`);
    case 'cross': return `<circle r="8.3" ${st}/><path d="M-8,0H8M0,-8V8" stroke="${c}" stroke-width="2" fill="none"/>`;
    case 'kiri': return `<ellipse cx="0" cy="-5" rx="1.9" ry="3" ${fl}/><ellipse cx="-4.4" cy="-2.2" rx="1.9" ry="3" transform="rotate(-35 -4.4 -2.2)" ${fl}/><ellipse cx="4.4" cy="-2.2" rx="1.9" ry="3" transform="rotate(35 4.4 -2.2)" ${fl}/><ellipse cx="0" cy="0.8" rx="1.9" ry="3.2" ${fl}/><path d="M-6,5.5H6M0,2V8" stroke="${c}" stroke-width="1.6" fill="none"/>`;
    case 'kuyo': return `<circle r="2" ${fl}/>` + rot(8, `<circle cx="0" cy="-5.8" r="1.8" ${fl}/>`);
    case 'kikyo': return rot(5, `<path d="M0,-1L-3.2,-7Q0,-9.8 3.2,-7Z" ${fl}/>`);
    case 'bars': return `<circle r="8.5" ${st}/><path d="M-6.4,-4.4H6.4M-7.6,0H7.6M-6.4,4.4H6.4" stroke="${c}" stroke-width="2" fill="none"/>`;
    case 'ichi': return `<circle r="8.4" ${st}/><rect x="-6" y="-1.3" width="12" height="2.6" ${fl}/><circle cx="0" cy="-4.8" r="1.7" ${fl}/><circle cx="0" cy="4.8" r="1.7" ${fl}/>`;
    case 'sun': return `<circle r="3.6" ${fl}/>` + rot(8, `<path d="M0,-5.4V-8.6" stroke="${c}" stroke-width="1.7" stroke-linecap="round"/>`);
    default: return `<circle r="8" ${st}/>`;
  }
}
// 家紋バッジ（丸い和紙色の地に家紋）
function monBadge(type, color, r) {
  const k = r / 10;
  return `<g transform="scale(${k})"><circle r="10.4" fill="#f4ecd8" stroke="#2a2118" stroke-width="1"/><circle r="9" fill="none" stroke="${color}" stroke-width="1.2"/><g transform="scale(.82)">${monInner(type, shade(color, -0.45))}</g></g>`;
}
function shade(hex, amt) { // 色を暗く(-)/明るく(+)
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}
// 家紋だけをSVG文字列で返す（パネル用など）
function monSvg(daimyo, size) {
  if (!daimyo) return `<svg width="${size}" height="${size}" viewBox="-11 -11 22 22"><circle r="9" fill="#cfc4a8" stroke="#2a2118"/></svg>`;
  return `<svg width="${size}" height="${size}" viewBox="-11 -11 22 22">${monBadge(daimyo.mon, daimyo.color, 10)}</svg>`;
}

const TenkaMap = (() => {
  const el = id => document.getElementById(id);
  const svg = () => el('map');
  const state = { owners: {}, selected: null, focusDaimyo: null, view: { cx: 0, cy: 0, s: 1 }, k: 1, mode3d: false, fitS: 1, size: { w: 1, h: 1 }, onSelect: null, effects: true };
  const refs = { prov: {}, mk: {}, lift: {}, wall: {}, mts: [] };
  const K3 = 0.62, ELEV_UNIT = 6; // 3D：地図を寝かせる比率／標高1あたりの高さ（画面上）
  const elevH = p => state.mode3d ? p.elev * ELEV_UNIT : 0;
  const liftOf = p => elevH(p) / state.k;
  let layers = {};

  function node(name, attrs, parent) {
    const n = document.createElementNS(SVGNS, name);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  const ownerOf = pid => state.owners[pid] ? DAIMYO_BY_ID[state.owners[pid]] : null;
  const colorOf = pid => { const d = ownerOf(pid); return d ? d.color : NO_OWNER_COLOR; };

  function build() {
    const s = svg(); s.innerHTML = '';
    const defs = node('defs', {}, s);
    defs.innerHTML = `
      <radialGradient id="seaG" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#2f5578"/><stop offset="1" stop-color="#16293f"/></radialGradient>
      <pattern id="seigaiha" width="52" height="26" patternUnits="userSpaceOnUse">
        <g fill="none" stroke="#9cc3dc" stroke-width="1.1" opacity=".30">
          <g id="sg"><circle cx="0" cy="26" r="26"/><circle cx="0" cy="26" r="19"/><circle cx="0" cy="26" r="12"/><circle cx="0" cy="26" r="5"/></g>
          <use href="#sg" x="52"/><use href="#sg" x="26" y="-13"/><use href="#sg" x="26" y="13"/>
        </g>
      </pattern>
      <linearGradient id="shade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${MAP_SIZE.w}" y2="${MAP_SIZE.h}">
        <stop offset="0" stop-color="#fff6d8" stop-opacity=".22"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1a0e00" stop-opacity=".28"/></linearGradient>
      <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0,0H6" stroke="#3a2a10" stroke-width=".6" opacity=".12"/></pattern>
      <radialGradient id="vig" cx="50%" cy="50%" r="70%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>`;

    // 海
    node('rect', { x: -900, y: -900, width: MAP_SIZE.w + 1800, height: MAP_SIZE.h + 1800, fill: 'url(#seaG)' }, s);
    layers.waves = node('g', { class: 'waves' }, s);
    node('rect', { x: -900, y: -900, width: MAP_SIZE.w + 1800, height: MAP_SIZE.h + 1800, fill: 'url(#seigaiha)' }, layers.waves);
    // 海岸の波紋と島の影（ここから world グループ：3Dのとき縦に縮めて寝かせる）
    const world = layers.world = node('g', { id: 'world' }, s);
    const coast = node('g', { 'pointer-events': 'none' }, world);
    ISLAND_PATHS.forEach(d => {
      [[22, .10], [14, .14], [7, .2]].forEach(([w, o]) => node('path', { d, fill: 'none', stroke: '#bfe0f0', 'stroke-width': w, 'stroke-linejoin': 'round', opacity: o }, coast));
      node('path', { d, fill: '#000', opacity: .38, transform: 'translate(3.5,5)' }, coast);
    });
    // 国
    layers.provs = node('g', { class: 'provs' }, world);
    PROVINCES.slice().sort((a, b) => a.cy - b.cy).forEach(p => { // 北から南へ描く（3Dで手前の国が奥の国を隠す）
      const g = node('g', { class: 'prov', 'data-id': p.id }, layers.provs);
      refs.wall[p.id] = node('path', { class: 'wall', d: '' }, g);
      const lift = refs.lift[p.id] = node('g', { class: 'lift' }, g);
      node('path', { d: p.d, class: 'land', fill: colorOf(p.id) }, lift);
      p.mts.forEach(m => mountain(lift, m.x, m.y, m.s * 7));
      if (p.id === '駿河') mountain(lift, FUJI.x, FUJI.y, 12, true);
      refs.prov[p.id] = g;
    });
    // 陰影・古地図の質感（島全体に重ねる）
    const over = layers.over = node('g', { 'pointer-events': 'none' }, world);
    ISLAND_PATHS.forEach(d => { node('path', { d, fill: 'url(#shade)' }, over); node('path', { d, fill: 'url(#hatch)' }, over); });
    // 山・川・富士
    const deco = layers.rivers = node('g', { 'pointer-events': 'none' }, world);
    RIVER_PATHS.forEach(d => { node('path', { d, fill: 'none', stroke: '#e8f2f4', 'stroke-width': 3.2, opacity: .45, 'stroke-linecap': 'round' }, deco); node('path', { d, fill: 'none', stroke: '#5f8fa8', 'stroke-width': 1.6, opacity: .95, 'stroke-linecap': 'round' }, deco); });
    // 選択・隣接の表示
    layers.nb = node('g', {}, world);
    layers.sel = node('path', { id: 'selPath', d: '' }, world); layers.sel.style.display = 'none';
    layers.arrows = node('g', { 'pointer-events': 'none' }, world);
    // 家紋・城・名前
    layers.marks = node('g', { class: 'marks' }, s);
    PROVINCES.forEach(p => refs.mk[p.id] = buildMark(p));
    node('rect', { x: -900, y: -900, width: MAP_SIZE.w + 1800, height: MAP_SIZE.h + 1800, fill: 'url(#vig)', 'pointer-events': 'none' }, s);
  }

  function mountain(parent, x, y, h, snow) {
    const g = node('g', { class: 'mt', transform: `translate(${x},${y})` }, parent); g.dataset.x = x; g.dataset.y = y; refs.mts.push(g);
    const w = h * 1.5, d = `M${-w / 2},${h * .45}L${-w * .08},${-h * .5}L${w * .12},${-h * .5}L${w / 2},${h * .45}Z`;
    node('path', { d, fill: snow ? '#f3efe4' : '#6f6a4f', stroke: '#2a2118', 'stroke-width': .7, 'stroke-linejoin': 'round', opacity: snow ? .95 : .55 }, g);
    if (snow) node('path', { d: `M${-w * .22},${-h * .08}L${-w * .08},${-h * .5}L${w * .12},${-h * .5}L${w * .26},${-h * .08}L${w * .1},${-h * .02}L0,${-h * .16}L${-w * .1},${-h * .02}Z`, fill: '#fff', opacity: .95 }, g);
    else node('path', { d: `M${-w * .08},${-h * .5}L${w * .12},${-h * .5}L${w * .5},${h * .45}L${w * .12},${h * .45}Z`, fill: '#2a2118', opacity: .22 }, g);
  }

  // 3D用：国の南向きの側面（壁）を作る
  function wallPath(p, L) {
    let out = '';
    p.d.split('M').filter(Boolean).forEach(seg => {
      const pts = seg.replace('Z', '').split('L').map(t => t.split(',').map(Number));
      let A = 0; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; A += x1 * y2 - x2 * y1; }
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length], dx = x2 - x1, ny = A > 0 ? -dx : dx; // 外向き法線のy成分
        if (ny > 0.01) out += `M${x1},${y1}L${x2},${y2}L${x2},${y2 - L}L${x1},${y1 - L}Z`;
      }
    });
    return out;
  }
  function paint(pid) { // 色（3Dのときは高いほど明るく、側面は暗く）
    const p = PROVINCE_BY_ID[pid], c = colorOf(pid);
    refs.lift[pid].querySelector('path.land').setAttribute('fill', state.mode3d ? shade(c, 0.035 * p.elev) : c);
    refs.wall[pid].setAttribute('fill', shade(c, -0.4));
  }
  function apply3D() {
    const on = state.mode3d; state.k = on ? K3 : 1;
    layers.world.setAttribute('transform', on ? `scale(1 ${K3})` : '');
    layers.over.style.display = layers.rivers.style.display = on ? 'none' : '';
    PROVINCES.forEach(p => {
      const L = liftOf(p);
      refs.lift[p.id].setAttribute('transform', on ? `translate(0,${-L})` : '');
      refs.wall[p.id].setAttribute('d', on ? wallPath(p, L) : '');
      paint(p.id);
    });
    refs.mts.forEach(g => g.setAttribute('transform', `translate(${g.dataset.x},${g.dataset.y})` + (on ? ` scale(1 ${1 / K3})` : '')));
    select(state.selected, false, true);
  }
  function set3D(on) {
    if (on === state.mode3d) return;
    const s = svg(); s.style.transition = 'opacity .15s'; s.style.opacity = 0;
    setTimeout(() => {
      state.mode3d = on; apply3D();
      const sel = state.selected; fit(); if (sel) focusOn(sel);
      s.style.opacity = 1;
    }, 160);
  }

  // 国ごとの印（家紋バッジ・城・名前・本拠なら旗印）
  function buildMark(p) {
    const g = node('g', { class: 'mk', 'data-id': p.id }, layers.marks);
    const inner = node('g', { class: 'mk-in' }, g);
    inner.innerHTML = markInner(p);
    return { g, inner, full: true, shown: true };
  }
  function markInner(p) {
    const d = ownerOf(p.id);
    const castle = `<g class="castle-ic" transform="translate(0,9)"><path d="M-6,4L-4.6,-2H4.6L6,4Z" fill="#f2e9d2" stroke="#2a2118" stroke-width=".9"/><path d="M-6.5,-2L0,-7.2L6.5,-2Z" fill="#3a3a44" stroke="#2a2118" stroke-width=".9"/><path d="M-3.6,-2L0,-4.7L3.6,-2Z" fill="#f2e9d2" stroke="#2a2118" stroke-width=".7"/><path d="M-4,-4.7L0,-9L4,-4.7Z" fill="#3a3a44" stroke="#2a2118" stroke-width=".8"/></g>`;
    const badge = d ? `<g class="badge" transform="translate(0,-5)">${monBadge(d.mon, d.color, 7.5)}</g>` : `<circle class="badge" cx="0" cy="-5" r="5" fill="#d8cfb4" stroke="#2a2118" stroke-width=".9" opacity=".8"/>`;
    let flag = '';
    if (d && d.capital === p.id) flag = `<g class="flag" transform="translate(11,-18)"><path d="M0,0V25" stroke="#2a2118" stroke-width="1.4"/><path d="M.5,1H15.5V13H.5Z" fill="${d.color}" stroke="#2a2118" stroke-width="1"/><g transform="translate(8,7) scale(.5)">${monInner(d.mon, '#f6ecd0')}</g></g>`;
    return `${flag}${castle}${badge}<text class="nm" y="26" font-size="11">${p.name}</text>`;
  }

  // ---- 見た目の更新 ----
  function repaint(pid) {
    const p = PROVINCE_BY_ID[pid];
    paint(pid);
    refs.mk[pid].inner.innerHTML = markInner(p);
  }
  function setOwners(owners) { state.owners = Object.assign({}, owners); PROVINCES.forEach(p => repaint(p.id)); }
  function setOwner(pid, did) { state.owners[pid] = did; repaint(pid); }

  // ズームに合わせて印の大きさ・表示を更新
  let raf = 0;
  function requestUpdate() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }
  function update() {
    const { s, cx, cy } = state.view, { w, h } = state.size;
    const vw = w / s, vh = h / s, K = state.k;
    svg().setAttribute('viewBox', `${cx - vw / 2} ${cy * K - vh / 2} ${vw} ${vh}`);
    const z = s / state.fitS, k = 1 / s * Math.min(1, 0.5 + 0.17 * (z - 1) + 0.0); // 引いているときは小さく、寄ると一定の大きさ
    PROVINCES.forEach(p => {
      const m = refs.mk[p.id]; const px = p.area * s * s;
      const level = px > 1500 ? 2 : px > 520 ? 1 : 0; // 2=全部 1=家紋と城 0=家紋だけ
      const dim = state.focusDaimyo && state.owners[p.id] !== state.focusDaimyo;
      m.g.setAttribute('transform', `translate(${p.cx},${p.cy * K - elevH(p) - (level === 2 ? 8 : level === 1 ? 4 : 0) * k}) scale(${k})`);
      const nm = m.inner.querySelector('.nm'), fl = m.inner.querySelector('.flag'), cs = m.inner.querySelector('.castle-ic');
      if (cs) cs.style.display = level >= 1 ? '' : 'none';
      if (nm) nm.style.display = level === 2 ? '' : 'none';
      if (fl) fl.style.display = level >= 1 && px > 800 ? '' : 'none';
      m.g.style.display = (level === 0 && px < 150) ? 'none' : '';
      m.g.classList.toggle('dim', !!dim);
      m.inner.classList.toggle('mini', level === 0);
    });
  }
  function clampView() {
    const v = state.view, { w, h } = state.size;
    v.s = Math.max(state.fitS * 0.85, Math.min(state.fitS * 9, v.s));
    const vw = w / v.s, vh = h / (v.s * state.k), m = 0.25;
    v.cx = Math.max(-vw * m + vw / 2 - 40, Math.min(MAP_SIZE.w + vw * m - vw / 2 + 40, v.cx));
    v.cy = Math.max(-vh * m + vh / 2 - 40, Math.min(MAP_SIZE.h + vh * m - vh / 2 + 40, v.cy));
  }
  function fit(animate) {
    const wrap = el('mapwrap'); const w = wrap.clientWidth || 1, h = wrap.clientHeight || 1;
    state.size = { w, h };
    state.fitS = Math.min(w / (MAP_SIZE.w - 30), h / ((MAP_SIZE.h - 40) * state.k + (state.mode3d ? 50 : 0)));
    // 縦長の画面では日本列島の中心付近から始める
    state.view = { cx: MAP_SIZE.w * 0.5 - 10, cy: MAP_SIZE.h * 0.5 + 10, s: state.fitS };
    clampView(); update();
  }
  function zoomAt(factor, px, py) { // px,py は画面座標（省略時は中心）
    const v = state.view, { w, h } = state.size;
    px = px == null ? w / 2 : px; py = py == null ? h / 2 : py;
    const ky = state.k, ux = v.cx + (px - w / 2) / v.s, uy = v.cy + (py - h / 2) / (v.s * ky);
    v.s *= factor; clampView();
    v.cx = ux - (px - w / 2) / v.s; v.cy = uy - (py - h / 2) / (v.s * ky);
    clampView(); requestUpdate();
  }
  function panBy(dx, dy) { const v = state.view; v.cx -= dx / v.s; v.cy -= dy / (v.s * state.k); clampView(); requestUpdate(); }
  function focusOn(pid, zoomTo) {
    const p = PROVINCE_BY_ID[pid]; if (!p) return;
    const v = state.view; if (zoomTo) v.s = Math.max(v.s, state.fitS * zoomTo);
    v.cx = p.cx; v.cy = p.cy; clampView(); requestUpdate();
  }

  // ---- 入力（タップ選択・ドラッグ・ピンチ・ホイール） ----
  function bindInput() {
    const s = svg(), pts = new Map(); let start = null, moved = false, pinch = null;
    const dist = () => { const a = [...pts.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
    const mid = () => { const a = [...pts.values()], r = s.getBoundingClientRect(); return { x: (a[0].x + a[1].x) / 2 - r.left, y: (a[0].y + a[1].y) / 2 - r.top }; };
    s.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
      if (pts.size === 1) { start = { x: e.clientX, y: e.clientY }; moved = false; }
      if (pts.size === 2) { pinch = { d: dist() }; moved = true; }
      try { s.setPointerCapture(e.pointerId); } catch (_) {}
    });
    s.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 1) {
        if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) { moved = true; s.classList.add('drag'); hideHint(); }
        if (moved) panBy(dx, dy);
      } else if (pts.size === 2 && pinch) {
        const d = dist(), m = mid(); zoomAt(d / pinch.d, m.x, m.y); pinch.d = d; hideHint();
      }
    });
    const up = e => {
      const had = pts.has(e.pointerId); pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (!had) return;
      if (pts.size === 0) {
        s.classList.remove('drag');
        if (!moved && e.type === 'pointerup') {
          const t = document.elementFromPoint(e.clientX, e.clientY), g = t && t.closest && t.closest('.prov');
          select(g ? g.getAttribute('data-id') : null, true);
        }
      }
    };
    s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
    s.addEventListener('wheel', e => { e.preventDefault(); const r = s.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); hideHint(); }, { passive: false });
    el('zin').onclick = () => zoomAt(1.5); el('zout').onclick = () => zoomAt(1 / 1.5);
    el('zfit').onclick = () => { fit(); };
    window.addEventListener('resize', () => { const v = state.view, old = state.fitS; const rel = v.s / old; const c = { cx: v.cx, cy: v.cy }; fit(); state.view.s = state.fitS * rel; state.view.cx = c.cx; state.view.cy = c.cy; clampView(); update(); });
  }
  function hideHint() { el('mapHint').classList.add('off'); }

  // ---- 選択 ----
  function select(pid, fromTap, quiet) {
    state.selected = pid;
    layers.nb.innerHTML = '';
    if (!pid) { layers.sel.style.display = 'none'; } else {
      const p = PROVINCE_BY_ID[pid], tr = q => state.mode3d ? `translate(0,${-liftOf(q)})` : '';
      layers.sel.setAttribute('d', p.d); layers.sel.setAttribute('transform', tr(p)); layers.sel.style.display = '';
      p.neighbors.forEach(n => node('path', { d: PROVINCE_BY_ID[n].d, class: 'nbPath', transform: tr(PROVINCE_BY_ID[n]) }, layers.nb));
    }
    if (!quiet && state.onSelect) state.onSelect(pid, !!fromTap);
  }

  // 攻め込む矢印のアニメーション（出兵で使う）
  function showArrow(fromId, toId, ms) {
    const a = PROVINCE_BY_ID[fromId], b = PROVINCE_BY_ID[toId]; if (!a || !b) return;
    const g = node('g', { class: 'arrow-g' }, layers.arrows);
    const mx = (a.cx + b.cx) / 2, my = (a.cy + b.cy) / 2 - 14;
    node('path', { d: `M${a.cx},${a.cy}Q${mx},${my} ${b.cx},${b.cy}`, class: 'arrow-line' }, g);
    const ang = Math.atan2(b.cy - my, b.cx - mx) * 180 / Math.PI;
    node('path', { d: 'M-9,-7L7,0L-9,7Z', class: 'arrow-head', transform: `translate(${b.cx},${b.cy}) rotate(${ang})` }, g);
    setTimeout(() => g.remove(), ms || 1800);
  }

  function focusDaimyo(did) { state.focusDaimyo = did || null; PROVINCES.forEach(p => refs.prov[p.id].classList.toggle('dim', !!did && state.owners[p.id] !== did)); requestUpdate(); }
  function init(onSelect) { state.onSelect = onSelect; build(); bindInput(); fit(); }
  return { init, set3D, setOwners, setOwner, select, focusOn, focusDaimyo, showArrow, fit, update, get state() { return state; } };
})();
