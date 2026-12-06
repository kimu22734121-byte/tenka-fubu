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

  // 兵ひとり（原点は足もと。右向きに描き、左軍は反転する）
  function soldier(type, col, flag) {
    const g = mk('g', {}), body = mk('g', { class: 'sd' }, g);
    if (type === '騎馬') {
      mk('ellipse', { cx: 0, cy: -13, rx: 15, ry: 7, fill: '#5a3a22' }, body); mk('path', { d: 'M10 -16 L19 -26 L24 -22 L16 -12Z', fill: '#5a3a22' }, body);
      [[-9, 0], [-4, 0], [6, 0], [11, 0]].forEach(([x]) => mk('path', { d: `M${x} -8 L${x - 1} 0`, stroke: '#3b2615', 'stroke-width': 2.2 }, body));
      mk('rect', { x: -4, y: -32, width: 8, height: 15, rx: 3, fill: col[0] }, body); mk('circle', { cx: 0, cy: -36, r: 4.5, fill: '#e9c9a0' }, body); mk('path', { d: 'M-5 -37 Q0 -45 5 -37Z', fill: '#2a2a2a' }, body);
      mk('path', { d: 'M6 -30 L34 -42', stroke: '#6b4a2a', 'stroke-width': 1.8 }, body); mk('path', { d: 'M34 -42 l6 -3 l-3 6Z', fill: '#d8d8d8' }, body);
    } else {
      mk('path', { d: 'M-3 -14 L-4 0 M3 -14 L4 0', stroke: '#2b2118', 'stroke-width': 3 }, body);
      mk('rect', { x: -6, y: -30, width: 12, height: 18, rx: 3, fill: col[0] }, body); mk('rect', { x: -6, y: -20, width: 12, height: 3, fill: col[1] }, body);
      mk('circle', { cx: 0, cy: -35, r: 5, fill: '#e9c9a0' }, body); mk('path', { d: 'M-6.5 -36 Q0 -46 6.5 -36 L8 -33 L-8 -33Z', fill: '#262626' }, body);
      if (type === '槍足軽') { mk('path', { d: 'M8 -2 L16 -52', stroke: '#6b4a2a', 'stroke-width': 2 }, body); mk('path', { d: 'M16 -52 l-2.5 8 l5 0Z', fill: '#dcdcdc' }, body); }
      else if (type === '弓足軽') { mk('path', { d: 'M12 -44 Q24 -28 12 -10', stroke: '#6b4a2a', 'stroke-width': 2, fill: 'none' }, body); mk('path', { d: 'M12 -44 L12 -10', stroke: '#eee', 'stroke-width': .8 }, body); }
      else if (type === '鉄砲') { mk('path', { d: 'M2 -24 L28 -29', stroke: '#2a2a2a', 'stroke-width': 3 }, body); mk('path', { d: 'M-2 -23 L5 -25', stroke: '#6b4a2a', 'stroke-width': 4 }, body); }
      else { mk('path', { d: 'M8 -22 L24 -38', stroke: '#e4e4e4', 'stroke-width': 2.4 }, body); } // 足軽・水軍：刀
    }
    if (flag) { mk('path', { d: 'M-8 -30 L-8 -62', stroke: '#4a3a22', 'stroke-width': 1.6 }, g); mk('path', { d: 'M-8 -62 h14 v22 h-14Z', fill: col[0], stroke: '#f3e6c6', 'stroke-width': 1 }, g); mk('circle', { cx: -1, cy: -51, r: 3.5, fill: '#f3e6c6' }, g); }
    return g;
  }

  // 一方の軍。before=戦う前の隊の兵の数、after=戦った後
  function army(side, type, before, after, ter) {
    const total = Math.max(2, Math.min(15, Math.round(before / 80))), alive = Math.max(0, Math.min(total, Math.round(after / Math.max(1, before) * total)));
    const g = mk('g', {}), cols = Math.ceil(total / 3), figs = [];
    for (let i = 0; i < total; i++) {
      const row = i % 3, col = Math.floor(i / 3), depth = 0.82 + row * 0.16;
      const x = (side === 'A' ? -1 : 1) * (col * 15 + (row % 2) * 6), y = 158 + row * 26;
      const w = mk('g', { transform: `translate(${x} ${y}) scale(${side === 'A' ? depth : -depth} ${depth})` }, g);
      w.appendChild(soldier(type, COL[side], i === 0 || (i % 7 === 3)));
      figs.push({ el: w, row, col, dies: false, x, y });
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
      [L, R].forEach(a => a.figs.forEach(f => WA(f.el.firstChild.firstChild, [{ transform: 'translateY(0)' }, { transform: 'translateY(-4px)' }, { transform: 'translateY(0)' }], { duration: 170 * T, iterations: 3 })));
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
      const f = atkSide.figs[i % atkSide.figs.length]; WA(f.el.firstChild.firstChild, [{ transform: 'translateX(0)' }, { transform: 'translateX(' + dir * 7 + 'px)' }, { transform: 'translateX(0)' }], { duration: 200 * T });
      await wait(ev.kind === 'slash' ? 95 : ev.kind === 'arrow' ? 80 : 150);
    }
    await wait(260);
    // 倒れる・数字
    defSide.figs.filter(f => f.dies).forEach((f, i) => setTimeout(() => { const s = f.el.firstChild; WA(s, [{ transform: 'rotate(0deg)', opacity: 1 }, { transform: `rotate(${-dir * 80}deg) translateY(6px)`, opacity: 0.1 }], { duration: 520 * T, fill: 'forwards', easing: 'ease-in' }); }, i * 55 * T));
    WA(defSide.g, [{ filter: 'brightness(1)' }, { filter: 'brightness(2)' }, { filter: 'brightness(1)' }], { duration: 300 * T });
    const num = mk('text', { x: 200 + dir * gap * 0.6 + dir * 40, y: 120, 'text-anchor': 'middle', class: 'sc-num' }, svg); num.textContent = `−${fmt(ev.dmg)}`; WA(num, [{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: .25 }, { transform: 'translateY(-14px)', opacity: 1, offset: .8 }, { transform: 'translateY(-20px)', opacity: 0 }], { duration: 1100 * T, fill: 'forwards' });
    const dEl = root.querySelector(atk === left ? '.sc-d' : '.sc-a'); dEl.querySelector('i').textContent = fmt(ev.dAfter); dEl.classList.add('hit');
    cap.textContent = ev.eff === 2 ? '効果は抜群！' : ev.eff === 0 ? 'いまひとつ…' : ''; cap.className = 'sc-cap' + (ev.eff === 2 ? ' g' : ev.eff === 0 ? ' b' : '');
    if (ev.counter > 0 && !skip) { await wait(420); const aEl = root.querySelector(atk === left ? '.sc-a' : '.sc-d'); aEl.querySelector('i').textContent = fmt(ev.aAfter); aEl.classList.add('hit'); atkSide.figs.slice(0, 2).forEach(f => WA(f.el.firstChild, [{ transform: 'rotate(0)' }, { transform: `rotate(${dir * -10}deg)` }, { transform: 'rotate(0)' }], { duration: 250 * T })); burst(200 - dir * gap * .4, 190, '#fff', 12); }
    await wait(720);
    root.classList.remove('show'); await sleep(skip ? 0 : 180);
    root.remove(); root = null; playing = false;
  }
  return { play, busy: () => playing };
})();
