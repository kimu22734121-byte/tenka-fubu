// 天下布武伝 地図の描画（SVG）：国の塗り分け、家紋、旗印、城、ズーム・パン、国の選択
'use strict';
const SVGNS = 'http://www.w3.org/2000/svg';
const NO_OWNER_COLOR = '#b9ae95';

// ---- 家紋（-10〜10の座標で描く）。実在の家紋を単純化した形。色は c（地は呼び出し側で和紙色） ----
const INK = '#241b13';
function monInner(type, c) {
  const W = w => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`, F = `fill="${c}"`;
  const rot = (n, f, off) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i + (off || 0)})">${f}</g>`).join('');
  const ring = (r, w) => `<circle r="${r}" ${W(w || 1.3)}/>`;
  const bird = (x, y, sx) => `<g transform="translate(${x},${y}) scale(${sx},1)"><ellipse rx="2.5" ry="1.7" ${F}/><circle cx="2.1" cy="-1.5" r="1.2" ${F}/><path d="M-2,0L-5,-1.3L-4.5,1Z" ${F}/><path d="M3,-1.6L4.4,-1.2L3.1,-0.9Z" ${F}/></g>`;
  const star5 = (r, r2) => { let p = ''; for (let i = 0; i < 10; i++) { const rr = i % 2 ? r2 : r, a = Math.PI * i / 5 - Math.PI / 2; p += (i ? 'L' : 'M') + (rr * Math.cos(a)).toFixed(2) + ',' + (rr * Math.sin(a)).toFixed(2); } return p + 'Z'; };
  const bars = (n, w, h, gap, y0) => Array.from({ length: n }, (_, i) => `<rect x="${-w / 2}" y="${(y0 || 0) + (i - (n - 1) / 2) * gap - h / 2}" width="${w}" height="${h}" ${F}/>`).join('');
  const sq = (x, y, r) => `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" ${W(1.1)}/>`;
  const mokko = (r, k) => rot(k, `<circle cx="0" cy="${-r * .62}" r="${r * .42}" ${W(1.1)}/><circle cx="0" cy="${-r * .6}" r="${r * .13}" ${F}/>`) + `<circle r="${r * .2}" ${F}/>`;
  const tomoe = (dir, r) => rot(3, `<circle cx="0" cy="${-r * .5}" r="${r * .3}" ${F}/><path d="M${-dir * r * .3},${-r * .5}Q${-dir * r * .2},${-r * .95} ${dir * r * .55},${-r * .82}Q${dir * r * .1},${-r * .75} ${dir * r * .3},${-r * .45}Z" ${F}/>`);
  switch (type) {
    case 'oda': return ring(8.8, 1.2) + mokko(8.2, 5);                                   // 織田木瓜
    case 'mitsumori': return [[0, -4.2], [-4.2, 3], [4.2, 3]].map(([x, y]) => `<g transform="translate(${x},${y}) scale(.46)">${mokko(8, 4)}<circle r="8.8" ${W(1.6)}/></g>`).join(''); // 三つ盛木瓜
    case 'takeda': return [[0, -4.4], [4.4, 0], [0, 4.4], [-4.4, 0]].map(([x, y]) => `<path d="M${x},${y - 4.4}L${x + 4.4},${y}L${x},${y + 4.4}L${x - 4.4},${y}Z" ${F}/><path d="M${x},${y - 1.6}L${x + 1.6},${y}L${x},${y + 1.6}L${x - 1.6},${y}Z" fill="#f4ecd8"/>`).join(''); // 武田菱
    case 'takesuzume': return `<path d="M-6,6Q-8,-2 -3,-6M-6,6Q-3,0 0,-2M6,6Q8,-2 3,-6M6,6Q3,0 0,-2M0,8V1" ${W(1.3)}/><path d="M-1,-7Q-5,-8 -7,-5Q-3,-5 -1,-7ZM1,-7Q5,-8 7,-5Q3,-5 1,-7Z" ${F}/>` + bird(-3, 2.5, 1) + bird(3, 2.5, -1); // 竹に雀
    case 'uesugi': return ring(8.8, 1.2) + `<path d="M-5,6Q-6,0 -3,-4M5,6Q6,0 3,-4M0,8V2" ${W(1.2)}/><path d="M-1.4,-6.5Q-5,-7 -6,-4.5Q-3,-4.5 -1.4,-6.5ZM1.4,-6.5Q5,-7 6,-4.5Q3,-4.5 1.4,-6.5Z" ${F}/>` + bird(-3, 1.5, 1) + bird(3, 1.5, -1); // 丸に竹に雀
    case 'mori': return ring(8.8, 1.2) + `<rect x="-6.6" y="-6.4" width="13.2" height="2.6" ${F}/>` + [[-3.6, -.2], [3.6, -.2], [0, 5.2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" ${F}/>`).join(''); // 一文字に三つ星
    case 'uroko': return `<path d="M0,-8.4L-4.1,-1L4.1,-1Z M-4.3,-0.2L-8.4,7L0,7Z M4.3,-0.2L0,7L8.4,7Z" ${F}/>`; // 三つ鱗
    case 'hiki2': return ring(8.8, 1.3) + `<rect x="-7.2" y="-3.9" width="14.4" height="2.6" ${F}/><rect x="-7.2" y="1.3" width="14.4" height="2.6" ${F}/>`; // 二つ引両
    case 'hiki3': return ring(8.8, 1.3) + `<rect x="-7.4" y="-5.4" width="14.8" height="2" ${F}/><rect x="-7.9" y="-1" width="15.8" height="2" ${F}/><rect x="-7.4" y="3.4" width="14.8" height="2" ${F}/>`; // 三つ引両
    case 'cross': return ring(8.6, 1.5) + `<path d="M-8.6,0H8.6M0,-8.6V8.6" ${W(2.4)}/>`; // 丸に十字
    case 'nami': return ring(8.8, 1.2) + `<path d="M-6.4,-1.6Q-3.2,-5.6 0,-1.6T6.4,-1.6M-6.4,3.2Q-3.2,-.8 0,3.2T6.4,3.2" ${W(1.7)}/>`; // 二頭波
    case 'sangai': return [-4.6, 0, 4.6].map((y, i) => `<path d="M0,${y - (5.2 - i * .6)}L${5.8 - i * .6},${y}L0,${y + (5.2 - i * .6)}L${-5.8 + i * .6},${y}Z" ${W(1.3)}/>`).join(''); // 三階菱
    case 'katabami7': return ring(8.9, 1.1) + [[0, 0], ...Array.from({ length: 6 }, (_, i) => [5.4 * Math.sin(i * Math.PI / 3), -5.4 * Math.cos(i * Math.PI / 3)])].map(([x, y]) => `<g transform="translate(${x},${y}) scale(.5)"><path d="M0,3C-6,-2 -3,-6 0,-3C3,-6 6,-2 0,3Z" ${F}/><path d="M0,3C-6,8 -9,3 -4,2ZM0,3C6,8 9,3 4,2Z" ${F}/></g>`).join(''); // 七つ片喰
    case 'yotsume': return sq(-2.9, -2.9, 2.5) + sq(2.9, -2.9, 2.5) + sq(-2.9, 2.9, 2.5) + sq(2.9, 2.9, 2.5) + `<rect x="-6.6" y="-6.6" width="13.2" height="13.2" ${W(1.3)}/>`; // 平四つ目結
    case 'yotsume45': return `<g transform="rotate(45)">${sq(-2.7, -2.7, 2.3)}${sq(2.7, -2.7, 2.3)}${sq(-2.7, 2.7, 2.3)}${sq(2.7, 2.7, 2.3)}</g>`; // 隅立て四つ目結
    case 'gyoyo': return ring(8.8, 1.3) + `<path d="M0,6Q-6,2 -5,-4Q-1,-3 0,2Q1,-3 5,-4Q6,2 0,6Z" ${F}/><path d="M0,-7V6" stroke="#f4ecd8" stroke-width=".8"/>`; // 杏葉
    case 'nichiashi': return `<circle r="2.4" ${F}/>` + rot(12, `<path d="M-1.3,-3.6L0,-9.2L1.3,-3.6Z" ${F}/>`) ; // 十二日足
    case 'ogi': return `<path d="M0,6.5L-8,-2Q0,-9.5 8,-2Z" ${W(1.3)}/><path d="M0,6.5L-5.5,-4.4M0,6.5L-2.7,-6.2M0,6.5V-6.8M0,6.5L2.7,-6.2M0,6.5L5.5,-4.4" ${W(1)}/><circle cx="0" cy="-2.2" r="2.1" ${F}/>`; // 扇に月
    case 'tsuru': return ring(8.8, 1.1) + [-1, 1].map(d => `<g transform="scale(${d},1)"><path d="M-.8,5.5Q-1,-1 -4.5,-3Q-4.6,-5.2 -3,-5.4L-3.6,-3.4" ${W(1.2)}/><path d="M-.8,5Q-6.5,3 -7,-1Q-4,0 -2,1.6" ${F}/><circle cx="-3.2" cy="-5.3" r="1" ${F}/></g>`).join(''); // 向い鶴
    case 'higi': return `<path d="M-6,5L-5,-3M-3,5L-3,-5M0,5V-6M3,5L3,-5M6,5L5,-3" ${W(1.2)}/><path d="M-7,-2Q0,-9 7,-2" ${W(1.2)}/><path d="M-3,6.5Q0,3 3,6.5" ${F}/>`; // 檜扇に鷲羽
    case 'tomoe': return ring(8.9, 1.1) + tomoe(1, 8.4); // 左三つ巴
    case 'wachigai': return `<circle cx="-2.9" r="5.3" ${W(1.7)}/><circle cx="2.9" r="5.3" ${W(1.7)}/>`; // 輪違い
    case 'fuji': return ring(8.9, 1.1) + [-1, 1].map(d => `<g transform="scale(${d},1)"><path d="M-1,-6.4Q-5,-7 -6,-3" ${W(1.2)}/>${[[-4.2, -3], [-5.2, -.4], [-3.2, -.2], [-4.2, 2.4], [-2.2, 2.4], [-3.2, 5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.35" ${F}/>`).join('')}</g>`).join('') + `<path d="M0,-6.6V7" ${W(1.1)}/>`; // 下り藤
    case 'rindo': return rot(3, `<path d="M0,-1.2Q-3.3,-4.2 -2.7,-8Q0,-7 0,-5.5Q0,-7 2.7,-8Q3.3,-4.2 0,-1.2Z" ${F}/>`) + `<path d="M-6,6Q-9,1 -5,-.5Q-5,3 -2.5,4.5M6,6Q9,1 5,-.5Q5,3 2.5,4.5" ${F} opacity="0"/>` + rot(3, `<path d="M0,0Q-3,3 -4.6,7.2Q-1,6 0,0Z" ${F}/>`, 60); // 笹竜胆
    case 'oshiki': return `<path d="M0,-8.6L8.6,0L0,8.6L-8.6,0Z" ${W(1.4)}/>` + bars(3, 8, 1.7, 3.2, 0); // 折敷に三文字
    case 'warihishi': return ring(8.8, 1.3) + `<g transform="scale(.78)">${monInner('takeda', c)}</g>`; // 丸に割菱
    case 'tsukihoshi': return `<path d="M-1,-8A8,8 0 1,0 -1,8A6,6 0 1,1 -1,-8Z" transform="translate(-2,0) scale(.82)" ${F}/><path d="${star5(3.6, 1.5)}" transform="translate(3.6,0)" ${F}/>`; // 月星
    case 'ume': return ring(8.8, 1) + rot(5, `<circle cx="0" cy="-4.4" r="2.9" ${W(1.2)}/>`) + `<circle r="1.5" ${F}/>`; // 梅鉢
    case 'kiri': return `<path d="M0,-7.8Q-2.4,-6.8 -2,-5Q0,-3.8 2,-5Q2.4,-6.8 0,-7.8Z M-3.4,-7.4Q-6,-4.8 -4.4,-3Q-2.6,-3.4 -2.4,-5.4Q-3.6,-6.4 -3.4,-7.4Z M3.4,-7.4Q6,-4.8 4.4,-3Q2.6,-3.4 2.4,-5.4Q3.6,-6.4 3.4,-7.4Z" ${F}/><path d="M-6.8,-1.2Q-2,-4 0,-1.2Q2,-4 6.8,-1.2Q4,2 0,1Q-4,2 -6.8,-1.2Z M-1,1V7.4M1,1V7.4" ${F}/><path d="M-6,7.6H6" ${W(1.5)}/>`; // 五七桐
    case 'kikyo': return rot(5, `<path d="M0,-.8L-3.1,-7.4Q0,-9.6 3.1,-7.4Z" ${W(1.2)}/>`) + `<circle r="1.1" ${F}/>`; // 桔梗
    case 'kuyo': return `<circle r="2.2" ${F}/>` + rot(8, `<circle cx="0" cy="-5.8" r="1.9" ${F}/>`) + ring(8.9, 1); // 九曜
    case 'sun': return `<circle r="3.4" ${F}/>` + rot(8, `<path d="M0,-5.2V-8.8" ${W(1.8)}/>`); // 日輪
    default: return ring(8, 1.4);
  }
}
// 家紋バッジ（丸い和紙色の地に、黒で家紋）
function monBadge(type, color, r) {
  const k = r / 10;
  return `<g transform="scale(${k})"><circle r="10.4" fill="#f4ecd8" stroke="#2a2118" stroke-width="1"/><circle r="9.3" fill="none" stroke="${color}" stroke-width="1.4"/><g transform="scale(.84)">${monInner(type, INK)}</g></g>`;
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
  const state = { owners: {}, selected: null, focusDaimyo: null, view: { cx: 0, cy: 0, s: 1 }, k: 1, mode3d: false, fitS: 1, size: { w: 1, h: 1 }, onSelect: null, effects: true, player: null };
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
    const castle = `<g class="castle-ic" transform="translate(0,16)"><path d="M-6,4L-4.6,-2H4.6L6,4Z" fill="#f2e9d2" stroke="#2a2118" stroke-width=".9"/><path d="M-6.5,-2L0,-7.2L6.5,-2Z" fill="#3a3a44" stroke="#2a2118" stroke-width=".9"/><path d="M-3.6,-2L0,-4.7L3.6,-2Z" fill="#f2e9d2" stroke="#2a2118" stroke-width=".7"/><path d="M-4,-4.7L0,-9L4,-4.7Z" fill="#3a3a44" stroke="#2a2118" stroke-width=".8"/></g>`;
    const mine = d && d.id === state.player;
    const ring = mine ? `<circle class="mine-ring" cx="0" cy="-10" r="21.5" fill="none" stroke="#ffd36a" stroke-width="3.4"/><circle cx="0" cy="-10" r="19.4" fill="none" stroke="#7a1a0c" stroke-width="1.2"/>` : '';
    const badge = d ? `${ring}<g class="badge" transform="translate(0,-10)">${monBadge(d.mon, d.color, 17)}</g>` : `<circle class="badge" cx="0" cy="-10" r="10" fill="#d8cfb4" stroke="#2a2118" stroke-width=".9" opacity=".8"/>`;
    let flag = '';
    if (d && d.capital === p.id) flag = `<g class="flag" transform="translate(19,-32)"><path d="M0,0V32" stroke="#2a2118" stroke-width="1.6"/><path d="M.5,1H21.5V17H.5Z" fill="${d.color}" stroke="#2a2118" stroke-width="1"/><g transform="translate(11,9) scale(.68)">${monInner(d.mon, '#f6ecd0')}</g></g>`;
    return `${flag}${castle}${badge}<text class="nm${mine ? ' mine' : ''}" y="33" font-size="12">${p.name}</text>`;
  }

  // ---- 見た目の更新 ----
  function repaint(pid) {
    const p = PROVINCE_BY_ID[pid];
    paint(pid);
    refs.prov[pid].classList.toggle('mine', !!state.player && state.owners[pid] === state.player);
    refs.mk[pid].inner.innerHTML = markInner(p);
  }
  function setPlayer(did) { state.player = did || null; PROVINCES.forEach(p => repaint(p.id)); requestUpdate(); }
  function setOwners(owners) { state.owners = Object.assign({}, owners); PROVINCES.forEach(p => repaint(p.id)); }
  function setOwner(pid, did) { state.owners[pid] = did; repaint(pid); }

  // ズームに合わせて印の大きさ・表示を更新
  let raf = 0;
  function requestUpdate() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }
  function update() {
    const { s, cx, cy } = state.view, { w, h } = state.size;
    const vw = w / s, vh = h / s, K = state.k;
    svg().setAttribute('viewBox', `${cx - vw / 2} ${cy * K - vh / 2} ${vw} ${vh}`);
    const z = s / state.fitS, k = 1 / s * Math.min(1.8, 0.62 + 0.2 * (z - 1)); // 全体では小さめ、拡大すると家紋・文字も一緒に大きくなる
    PROVINCES.forEach(p => {
      const m = refs.mk[p.id]; const px = p.area * s * s;
      const level = px > 1900 ? 2 : px > 700 ? 1 : 0; // 2=全部 1=家紋と城 0=家紋だけ
      const dim = state.focusDaimyo && state.owners[p.id] !== state.focusDaimyo;
      m.g.setAttribute('transform', `translate(${p.cx},${p.cy * K - elevH(p) - (level === 2 ? 12 : level === 1 ? 6 : 0) * k}) scale(${k})`);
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
  return { init, set3D, setPlayer, setOwners, setOwner, select, focusOn, focusDaimyo, showArrow, fit, update, get state() { return state; } };
})();
