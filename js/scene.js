// 天下布武伝 合戦の場面（マスの戦闘で、両軍が実際にぶつかる様子を見せる）
'use strict';
const BattleScene = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const WA = (n, kf, o) => { try { return n.animate(kf, o); } catch (_) { return null; } };
  const fmt = n => Math.round(n).toLocaleString('ja-JP');
  const COL = { A: ['#b8321f', '#e8745c'], D: ['#274b8f', '#6f95d6'] };
  const GROUND = { '平': ['#9fbf6a', '#7da24c'], '道': ['#d8c690', '#bba66c'], '橋': ['#a07a4a', '#7e5c33'], '川': ['#7fb3d4', '#5b94b8'], '森': ['#5d8a4a', '#406b33'], '山': ['#9a8f78', '#756c58'], '城': ['#bfb59d', '#968c76'] };
  let root = null, playing = false, skip = false;

  function mk(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

  // 兵ひとり（原点は足もと。右向きに描き、左軍は反転する）。col=[おどし色, 明るい色]
  const SKIN = '#e6c3a0', IRON = '#2c2c33', LAC = '#1d1b22', GOLD = '#d2a845', STEEL = '#e6e9ee', WOOD = '#6b4a2a';
  function P(g, d, f, st, sw) { return mk('path', { d, fill: f || 'none', stroke: st || 'none', 'stroke-width': sw || 0, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g); }
  function lacing(g, x, y, w, rows, col) { for (let i = 0; i < rows; i++) P(g, `M${x} ${y + i * 3.2}h${w}`, null, i % 2 ? col[1] : col[0], 1.5); }
  function head(g, col, cmd) {
    P(g, 'M-4.6 -50 Q-5 -45 -2 -43 Q2 -42 4.4 -45 Q5.4 -49 3.6 -52 Z', SKIN); // 顔
    P(g, 'M-4 -49.6 H4.2', null, '#f4ecd8', 1.4); // 鉢巻
    mk('circle', { cx: 2.2, cy: -47.5, r: 0.7, fill: '#222' }, g); P(g, 'M1 -45.3 q1.6 .8 3 0', null, '#8a4a3a', .7);
    if (cmd) { // 兜（大将）
      P(g, 'M-7.5 -49.5 Q-7 -61 0 -62 Q7.5 -61 7.5 -49.5 Q0 -52 -7.5 -49.5Z', LAC, GOLD, .9);
      P(g, 'M-8.5 -50 L-11.5 -41 L-4.8 -44Z', IRON, col[1], .8); P(g, 'M-11 -43 h6', null, col[0], 1.4); // 錣
      P(g, 'M0 -60 Q-5 -70 -11 -68 Q-6 -66 -3 -60Z M0 -60 Q5 -70 11 -68 Q6 -66 3 -60Z', GOLD, '#8a6a22', .5); // 前立て（鍬形）
      P(g, 'M-3.5 -58 L0 -56 L3.5 -58', null, GOLD, 1);
    } else { // 陣笠
      P(g, 'M-13 -49 Q-6 -63 0 -64 Q6 -63 13 -49 Q0 -53 -13 -49Z', LAC, '#51493a', .8);
      P(g, 'M-12.4 -50 Q0 -53.5 12.4 -50', null, col[0], 1.4); mk('circle', { cx: 0, cy: -58, r: 2.2, fill: GOLD }, g);
      P(g, 'M-4 -51 L-3.6 -45', null, '#c9b88a', .7);
    }
  }
  function foot(type, col, cmd, g) {
    // 脚（脛当て・草鞋）
    [[-6, 0], [1, 0]].forEach(([x]) => { P(g, `M${x} -22 L${x + .6} -3 L${x + 5.4} -3 L${x + 5.6} -22Z`, '#4b4234'); P(g, `M${x + .3} -17 L${x + .8} -4 L${x + 5.2} -4 L${x + 5.4} -17Z`, IRON, '#777', .6); P(g, `M${x - 1} -3 h8.6 l1.2 3 h-11Z`, '#a98c4e'); });
    // 草摺（腰の垂れ）
    for (let i = 0; i < 5; i++) { const x = -9.5 + i * 3.9; P(g, `M${x} -29 L${x - .6} -18 L${x + 3.6} -18 L${x + 3.9} -29Z`, LAC, GOLD, .5); P(g, `M${x - .4} -22 h4`, null, i % 2 ? col[1] : col[0], 1.2); }
    // 胴
    P(g, 'M-9 -46 Q-10 -37 -8.5 -29 L8.5 -29 Q10 -37 9 -46 Q0 -49 -9 -46Z', LAC, GOLD, .8);
    lacing(g, -8, -44, 16, 5, col); P(g, 'M0 -46 V-29', null, GOLD, .6);
    P(g, 'M-9.4 -30 h18.8', null, GOLD, 1.5); // 帯
    // 袖（肩の板）
    [[-14, -47], [8.6, -47]].forEach(([x, y]) => { P(g, `M${x} ${y} h5.6 l.5 11 h-6.6Z`, LAC, GOLD, .6); lacing(g, x + .3, y + 2, 5.2, 3, col); });
    head(g, col, cmd);
  }
  function arm(g, from, to, w) { P(g, `M${from[0]} ${from[1]} L${to[0]} ${to[1]}`, null, '#4b4234', w || 4.2); P(g, `M${from[0]} ${from[1]} L${to[0]} ${to[1]}`, null, IRON, (w || 4.2) - 1.6); mk('circle', { cx: to[0], cy: to[1], r: 2.1, fill: SKIN }, g); }
  function banner(g, col, tall) { // 背中の旗指物
    P(g, `M-11 -34 L-12 ${tall ? -96 : -88}`, null, WOOD, 1.6);
    P(g, `M-12 ${tall ? -94 : -86} h15 v34 h-15Z`, col[0], '#f3e6c6', 1);
    P(g, `M-12 ${tall ? -94 : -86} h15 v3 h-15Z`, '#f3e6c6'); mk('circle', { cx: -4.5, cy: tall ? -77 : -69, r: 4.6, fill: '#f3e6c6' }, g); mk('circle', { cx: -4.5, cy: tall ? -77 : -69, r: 2.2, fill: col[0] }, g);
  }
  function soldier(type, col, flag) {
    const g = mk('g', {}), body = mk('g', { class: 'sd' }, g), cmd = flag === 2;
    if (type === '騎馬') {
      const brown = '#5b3a24', dk = '#3d2616';
      // 馬の脚
      [[-13, -1], [-8, 1], [9, -1], [14, 1]].forEach(([x, k], i) => { P(body, `M${x} -17 L${x + k} -9 L${x + k * 1.6} 0`, null, i % 2 ? dk : brown, 3.2); mk('rect', { x: x + k * 1.6 - 2, y: -2, width: 4.4, height: 2.4, fill: '#222' }, body); });
      P(body, 'M-17 -22 Q-20 -30 -14 -33 Q0 -37 14 -33 Q20 -32 19 -24 Q10 -14 -8 -14 Q-16 -15 -17 -22Z', brown); // 胴
      P(body, 'M-16 -30 Q0 -22 17 -30 L16 -17 Q0 -9 -15 -17Z', col[0], GOLD, .7); P(body, 'M-14 -22 Q0 -15 15 -22', null, col[1], 1.2); // 馬鎧（布）
      P(body, 'M17 -30 Q22 -39 27 -42 L33 -37 Q27 -34 23 -26Z', brown); // 首
      P(body, 'M27 -42 Q35 -43 38 -35 Q36 -32 32 -33 L30 -37Z', brown); P(body, 'M30 -43 L37 -38', null, '#c8b27a', 1); mk('circle', { cx: 32.5, cy: -40, r: 1, fill: '#111' }, body); // 頭と目
      P(body, 'M18 -31 Q22 -42 27 -43', null, '#1c120a', 3.2); P(body, 'M-17 -26 Q-27 -22 -25 -10', null, '#1c120a', 3.2); // たてがみと尾
      P(body, 'M-5 -34 h12 l-1 3 h-10Z', '#8a2a1a', GOLD, .6); // 鞍
      // 騎手
      P(body, 'M-3 -34 L-1 -42 L5 -42 L6 -34Z', LAC, GOLD, .6); lacing(body, -2.5, -40, 7, 3, col);
      P(body, 'M-4 -38 q-5 4 -2 9 M7 -38 q5 4 2 9', null, '#3a3a40', 3);
      const hg = mk('g', { transform: 'translate(1 6) scale(.9)' }, body); head(hg, col, true);
      P(body, 'M5 -41 L18 -38', null, '#3a3a40', 3.2); mk('circle', { cx: 18, cy: -38, r: 2, fill: SKIN }, body);
      P(body, 'M-6 -30 L48 -48', null, WOOD, 2); P(body, 'M48 -48 l9 -3.4 l-2.4 6.2Z', STEEL, '#777', .5); P(body, 'M44 -47 l-1 -6 M45 -47 l1.4 -6', null, col[1], 1.2); // 槍
      banner(body, col, true);
    } else {
      foot(type, col, cmd, body);
      if (type === '槍足軽') {
        arm(body, [8, -43], [14, -34], 4); arm(body, [-9, -42], [3, -32], 4);
        P(body, 'M-2 -4 L27 -92', null, WOOD, 2.2); P(body, 'M27 -92 l-3.2 11 l6.6 -2Z', STEEL, '#889', .6); P(body, 'M25.6 -86 l-5 7 l4 1.6Z', col[0]); // 槍と房
        mk('circle', { cx: 24.6, cy: -78, r: 2, fill: col[1] }, body);
      } else if (type === '弓足軽') {
        P(body, 'M-14 -45 h5 v16 h-5Z', '#5a4630', GOLD, .6); [-13.3, -11.5, -9.7].forEach(x => P(body, `M${x} -45 l-.6 -6`, null, '#eee', 1.2)); // 矢筒
        P(body, 'M18 -88 Q31 -52 18 -14', null, '#4a3220', 2.6); P(body, 'M18 -88 L18 -14', null, '#f4ecd8', .7); P(body, 'M18 -57 H7', null, '#caa', 1); P(body, 'M7 -57 l3 -1.6 v3.2Z', '#eee'); // 弓と矢
        arm(body, [8, -43], [18, -52], 4); arm(body, [-9, -42], [7, -57], 4);
      } else if (type === '鉄砲') {
        P(body, 'M-4 -42 L33 -49', null, '#26262b', 3.2); P(body, 'M-9 -38 L-2 -42 L0 -39 L-6 -35Z', '#6b4a2a'); P(body, 'M10 -44 l-2 -5', null, '#aaa', 1.4); mk('circle', { cx: 8, cy: -50, r: 1.4, fill: '#ff8a2a' }, body);
        arm(body, [8, -43], [20, -46], 4); arm(body, [-9, -42], [-1, -39], 4);
      } else { // 足軽・水軍：刀
        arm(body, [8, -43], [16, -48], 4.2); arm(body, [-9, -42], [3, -33], 4);
        P(body, 'M16 -48 Q26 -60 36 -76', null, '#9aa1ad', 3.2); P(body, 'M16 -48 Q26 -60 36 -76', null, STEEL, 1.6); P(body, 'M13.5 -50 l5.4 4', null, GOLD, 2.2); P(body, 'M16 -48 l-3 3', null, '#2a2a30', 2.4);
        P(body, 'M-11 -31 L-3 -24', null, '#222', 2.2); // 腰の脇差
      }
      if (flag) banner(g, col, cmd);
    }
    if (type === '騎馬' && flag === 0) { /* 一般の騎馬は旗なしでもよい */ }
    const sh = mk('ellipse', { cx: type === '騎馬' ? 2 : 0, cy: 1.5, rx: type === '騎馬' ? 24 : 12, ry: 3, fill: 'rgba(0,0,0,.22)' }); g.insertBefore(sh, g.firstChild); g.__body = body;
    return g;
  }

  // 一方の軍。before=戦う前の隊の兵の数、after=戦った後
  function army(side, type, before, after, ter) {
    const total = Math.max(2, Math.min(12, Math.round(before / 100))), alive = Math.max(0, Math.min(total, Math.round(after / Math.max(1, before) * total)));
    const g = mk('g', {}), cols = Math.ceil(total / 3), figs = [];
    for (let i = 0; i < total; i++) {
      const row = i % 3, col = Math.floor(i / 3), depth = 0.82 + row * 0.16;
      const x = (side === 'A' ? -1 : 1) * (col * 24 + (row % 2) * 9), y = 158 + row * 26;
      const w = mk('g', { transform: `translate(${x} ${y}) scale(${side === 'A' ? depth : -depth} ${depth})` }, g);
      const sg = soldier(type, COL[side], i === 0 ? 2 : (i % 7 === 3 ? 1 : 0)); w.appendChild(sg);
      figs.push({ el: w, s: sg.__body, row, col, dies: false, x, y });
    }
    // 倒れる兵（前列から）
    figs.slice().sort((a, b) => a.col - b.col || a.row - b.row).slice(0, total - alive).forEach(f => f.dies = true);
    return { g, figs, total, alive };
  }

  function build(ev) {
    const gr = GROUND[ev.ter] || GROUND['平'];
    root = document.createElement('div'); root.id = 'btScene';
    root.innerHTML = `<div class="sc-head"><span class="sc-a"></span><span class="sc-vs">合戦</span><span class="sc-d"></span></div><svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid meet"></svg><div class="sc-cap"></div><div class="sc-skip">タップで省略</div>`;
    const svg = root.querySelector('svg');
    const defs = mk('defs', {}, svg), sky = mk('linearGradient', { id: 'scSky', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    [[0, ev.rain ? '#7d8791' : '#8fc3e8'], [1, ev.rain ? '#b9c0c6' : '#f4ecd0']].forEach(([o, c]) => mk('stop', { offset: o, 'stop-color': c }, sky));
    const gd = mk('linearGradient', { id: 'scGr', x1: 0, y1: 0, x2: 0, y2: 1 }, defs); [[0, gr[1]], [1, gr[0]]].forEach(([o, c]) => mk('stop', { offset: o, 'stop-color': c }, gd));
    mk('rect', { width: 400, height: 250, fill: 'url(#scSky)' }, svg);
    mk('path', { d: 'M0 130 L40 96 L80 124 L130 84 L190 128 L250 98 L310 126 L360 92 L400 120 L400 150 L0 150Z', fill: ev.rain ? '#6c7a82' : '#7f9bb0', opacity: .8 }, svg);
    mk('path', { d: 'M0 140 L60 118 L120 138 L190 112 L260 136 L330 114 L400 134 L400 160 L0 160Z', fill: '#58795a', opacity: .9 }, svg);
    if (ev.ter === '城') { mk('rect', { x: 170, y: 86, width: 60, height: 64, fill: '#d9cfb6', stroke: '#6b5a3a' }, svg); mk('path', { d: 'M160 90 L200 62 L240 90Z', fill: '#3b3b46' }, svg); mk('path', { d: 'M178 86 L200 70 L222 86Z', fill: '#4a4a58' }, svg); }
    if (ev.ter === '森' || ev.ter === '山') for (let i = 0; i < 9; i++) mk('path', { d: `M${20 + i * 44} 150 l12 -34 l12 34Z`, fill: ev.ter === '森' ? '#2f5a2d' : '#8a8068' }, svg);
    mk('rect', { y: 150, width: 400, height: 100, fill: 'url(#scGr)' }, svg);
    for (let i = 0; i < 6; i++) mk('path', { d: `M0 ${160 + i * 18} H400`, stroke: 'rgba(0,0,0,.07)', 'stroke-width': 1.2 }, svg);
    if (ev.ter === '川') mk('rect', { y: 205, width: 400, height: 30, fill: 'rgba(70,130,190,.45)' }, svg);
    return svg;
  }

  // ev = { a: 攻め手の隊, d: 受け手の隊, aBefore, aAfter, dBefore, dAfter, kind, ter, rain, eff, dmg, counter }
  async function play(ev, holder, fast) {
    if (playing || !holder) return; playing = true; skip = false;
    const svg = build(ev); holder.appendChild(root);
    root.onclick = () => { skip = true; };
    const atk = ev.a, def = ev.d;
    const left = ev.a.side === 'A' ? ev.a : ev.d, right = ev.a.side === 'A' ? ev.d : ev.a;
    const lb = left === atk ? ev.aBefore : ev.dBefore, la = left === atk ? ev.aAfter : ev.dAfter, rb = right === atk ? ev.aBefore : ev.dBefore, ra = right === atk ? ev.aAfter : ev.dAfter;
    const L = army('A', left.type, lb, la), R = army('D', right.type, rb, ra);
    const ranged = ev.kind !== 'slash', gap = ranged ? 100 : 36;
    L.g.setAttribute('transform', `translate(${200 - gap - 14} 0)`); R.g.setAttribute('transform', `translate(${200 + gap + 14} 0)`);
    svg.appendChild(L.g); svg.appendChild(R.g);
    const fx = mk('g', {}, svg);
    root.querySelector('.sc-a').innerHTML = `<b>${left.b.name}</b> ${left.type} <i>${fmt(lb)}</i>`; root.querySelector('.sc-d').innerHTML = `<b>${right.b.name}</b> ${right.type} <i>${fmt(rb)}</i>`;
    const cap = root.querySelector('.sc-cap'); cap.textContent = '';
    root.classList.add('show');
    const T = fast ? 0.6 : 1, wait = async ms => { const t0 = Date.now(); while (Date.now() - t0 < ms * T && !skip) await sleep(30); };
    // 前進（近接のみ）
    if (!ranged) {
      [[L, 1], [R, -1]].forEach(([a, s]) => WA(a.g, [{ transform: a.g.getAttribute('transform') }, { transform: a.g.getAttribute('transform').replace(/translate\(([-\d.]+)/, (m, x) => `translate(${+x + s * 36}`) }], { duration: 520 * T, fill: 'forwards', easing: 'ease-in' }));
      [L, R].forEach(a => a.figs.forEach(f => WA(f.s, [{ transform: 'translateY(0)' }, { transform: 'translateY(-4px)' }, { transform: 'translateY(0)' }], { duration: 170 * T, iterations: 3 })));
      await wait(560);
    } else await wait(200);
    // 攻撃
    const atkSide = atk === left ? L : R, defSide = atk === left ? R : L, dir = atk === left ? 1 : -1;
    const midX = 200;
    const burst = (x, y, c, r) => { const o = mk('circle', { cx: x, cy: y, r: 2, fill: c, opacity: .9 }, fx); WA(o, [{ r: 2, opacity: .95 }, { r, opacity: 0 }], { duration: 420 * T }); setTimeout(() => o.remove(), 460 * T); };
    const hitN = Math.min(12, Math.max(5, Math.round((ev.dBefore - ev.dAfter) / 30) + 4));
    for (let i = 0; i < hitN && !skip; i++) {
      const y = 150 + Math.random() * 70;
      if (ev.kind === 'slash') { const x = midX + (Math.random() - .5) * 40; const p = mk('path', { d: `M${x - 10} ${y - 18} L${x + 10} ${y + 6}`, stroke: '#fff', 'stroke-width': 2.4, opacity: .95 }, fx); WA(p, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 * T }); setTimeout(() => p.remove(), 320 * T); burst(x, y - 8, '#ffd36a', 9); }
      else if (ev.kind === 'arrow') { const x0 = midX - dir * gap, x1 = midX + dir * gap, p = mk('path', { d: 'M-10 0 H4 M4 0 l-4 -2.5 M4 0 l-4 2.5', stroke: '#f4ecd8', 'stroke-width': 1.6, fill: 'none' }, fx); WA(p, [{ transform: `translate(${x0}px,${y - 30}px) rotate(${dir > 0 ? -12 : 192}deg)` }, { transform: `translate(${(x0 + x1) / 2}px,${y - 74}px) rotate(${dir > 0 ? 0 : 180}deg)` }, { transform: `translate(${x1}px,${y - 20}px) rotate(${dir > 0 ? 25 : 155}deg)` }], { duration: 480 * T, fill: 'forwards' }); setTimeout(() => { p.remove(); burst(x1, y - 14, '#fff', 6); }, 470 * T); }
      else { const x0 = midX - dir * gap + dir * 28, x1 = midX + dir * gap, sm = mk('circle', { cx: x0, cy: y - 28, r: 5, fill: '#ddd', opacity: .8 }, fx); WA(sm, [{ r: 4, opacity: .9 }, { r: 16, opacity: 0 }], { duration: 700 * T }); setTimeout(() => sm.remove(), 720 * T); const p = mk('circle', { cx: x0, cy: y - 28, r: 2.2, fill: '#ffe28a' }, fx); WA(p, [{ transform: 'translateX(0)' }, { transform: `translateX(${x1 - x0}px)` }], { duration: 160 * T, fill: 'forwards' }); setTimeout(() => { p.remove(); burst(x1, y - 20, '#ffcf70', 12); }, 160 * T); }
      // 攻め手の兵が動く
      const f = atkSide.figs[i % atkSide.figs.length]; WA(f.s, [{ transform: 'translateX(0)' }, { transform: 'translateX(' + dir * 7 + 'px)' }, { transform: 'translateX(0)' }], { duration: 200 * T });
      await wait(ev.kind === 'slash' ? 95 : ev.kind === 'arrow' ? 80 : 150);
    }
    await wait(260);
    // 倒れる・数字
    defSide.figs.filter(f => f.dies).forEach((f, i) => setTimeout(() => { const s = f.s; WA(s, [{ transform: 'rotate(0deg)', opacity: 1 }, { transform: `rotate(${-dir * 80}deg) translateY(6px)`, opacity: 0.1 }], { duration: 520 * T, fill: 'forwards', easing: 'ease-in' }); }, i * 55 * T));
    WA(defSide.g, [{ filter: 'brightness(1)' }, { filter: 'brightness(2)' }, { filter: 'brightness(1)' }], { duration: 300 * T });
    const num = mk('text', { x: 200 + dir * gap * 0.6 + dir * 40, y: 120, 'text-anchor': 'middle', class: 'sc-num' }, svg); num.textContent = `−${fmt(ev.dmg)}`; WA(num, [{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: .25 }, { transform: 'translateY(-14px)', opacity: 1, offset: .8 }, { transform: 'translateY(-20px)', opacity: 0 }], { duration: 1100 * T, fill: 'forwards' });
    const dEl = root.querySelector(atk === left ? '.sc-d' : '.sc-a'); dEl.querySelector('i').textContent = fmt(ev.dAfter); dEl.classList.add('hit');
    cap.textContent = ev.eff === 2 ? '効果は抜群！' : ev.eff === 0 ? 'いまひとつ…' : ''; cap.className = 'sc-cap' + (ev.eff === 2 ? ' g' : ev.eff === 0 ? ' b' : '');
    if (ev.counter > 0 && !skip) { await wait(420); const aEl = root.querySelector(atk === left ? '.sc-a' : '.sc-d'); aEl.querySelector('i').textContent = fmt(ev.aAfter); aEl.classList.add('hit'); atkSide.figs.slice(0, 2).forEach(f => WA(f.s, [{ transform: 'rotate(0)' }, { transform: `rotate(${dir * -10}deg)` }, { transform: 'rotate(0)' }], { duration: 250 * T })); burst(200 - dir * gap * .4, 190, '#fff', 12); }
    await wait(720);
    root.classList.remove('show'); await sleep(skip ? 0 : 180);
    root.remove(); root = null; playing = false;
  }
  return { play, busy: () => playing };
})();
