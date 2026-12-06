// 天下布武伝 自作武将（武将帳・作成画面・顔のパーツ・レーダーチャート）と設定
'use strict';
const CFG = (function () {
  const def = { customDeath: false, entry: 'ronin', diff: 'd3', bgm: true, vol: 0.6, sfx: true, anim: true, tut: true, duel: 'manual' }; let c = { ...def };
  try { c = { ...def, ...JSON.parse(localStorage.getItem('tenka_cfg') || '{}') }; } catch (_) {}
  c.diff = { easy: 'd2', normal: 'd3', hard: 'd4' }[c.diff] || c.diff;
  return { get: k => c[k], set: (k, v) => { c[k] = v; try { localStorage.setItem('tenka_cfg', JSON.stringify(c)); } catch (_) {} }, get customDeath() { return !!c.customDeath; }, get entry() { return c.entry; } };
})();

// ---------- 顔のパーツ（SVGを重ねて作る） ----------
const Face = (function () {
  const SKIN = '#e9c39a', SHADE = '#a8623a', HAIR = '#17151a', LINE = '#3a2418';
  const NAMES = { shape: ['standard', '面長', '角ばり', '細面'], hair: ['茶筅髷', '総髪', '坊主', '月代と髷', '若衆髷'], helm: ['なし', '烏帽子', '兜', '鉢金'], beard: ['なし', '口髭', '顎髭', '長い髭'], eye: ['切れ長', '丸い目', 'つり目', '細い目'] };
  NAMES.shape[0] = '丸顔';
  const COUNT = Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [k, v.length]));
  const HEAD = [
    'M27 38 Q27 19 50 19 Q73 19 73 38 L72 56 Q70 74 58 80 Q50 85 42 80 Q30 74 28 56Z',
    'M30 34 Q30 15 50 15 Q70 15 70 34 L69 58 Q67 78 56 87 Q50 91 44 87 Q33 78 31 58Z',
    'M26 36 Q26 19 50 19 Q74 19 74 36 L74 60 Q73 79 60 83 H40 Q27 79 26 60Z',
    'M29 36 Q29 17 50 17 Q71 17 71 36 L69 58 Q64 76 52 87 Q50 89 48 87 Q36 76 31 58Z',
  ];
  let uid = 0;
  const PHOTO = new Set(['akechi', 'ashikaga', 'chosokabe', 'hojo_u', 'hosokawa', 'imagawa', 'kinoshita', 'matsudaira', 'mori_m', 'shimazu_h', 'takeda_s', 'takenaka', 'takigawa', 'uesugi_k', 'yamamoto']);
  function svg(f, o) {
    o = o || {};
    if (f && f.photo) { const z = o.size ? `width:${o.size}px;height:${o.size}px;` : 'width:100%;height:100%;'; return `<img class="face face-photo" src="img/face/${f.photo}.jpg" alt="" style="${z}object-fit:cover;border-radius:9px;border:3px solid ${o.gold ? '#c9a24a' : '#6a4a2a'};box-sizing:border-box;display:block;background:#e6d7b0">`; }
 const cloth = o.cloth || '#4a5a7a', gold = !!o.gold, id = 'fc' + (++uid);
    const shape = (f.shape | 0) % 4, helm = f.helm | 0, hair = f.hair | 0, eye = f.eye | 0, bd = f.beard | 0, head = HEAD[shape];
    let h = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" ${o.size ? `width="${o.size}" height="${o.size}"` : ''} class="face"><defs><clipPath id="${id}"><path d="${head}"/></clipPath></defs>`;
    const paper = gold ? '#efdca0' : '#e6d7b0', edge = gold ? '#c9a24a' : '#6a4a2a';
    h += `<defs><clipPath id="${id}c"><rect x="3.2" y="3.2" width="93.6" height="93.6" rx="6"/></clipPath><radialGradient id="${id}g" cx="50%" cy="45%" r="75%"><stop offset="0.55" stop-color="${paper}"/><stop offset="1" stop-color="${gold ? '#bf9a4a' : '#a88c58'}"/></radialGradient><filter id="${id}n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3"/><feColorMatrix type="saturate" values="0"/></filter></defs>`;
    h += `<rect width="100" height="100" rx="9" fill="${edge}"/><rect x="3.2" y="3.2" width="93.6" height="93.6" rx="6" fill="url(#${id}g)"/><rect x="3.2" y="3.2" width="93.6" height="93.6" rx="6" filter="url(#${id}n)" opacity=".16" style="mix-blend-mode:multiply"/><rect x="3.2" y="3.2" width="93.6" height="93.6" rx="6" fill="none" stroke="rgba(60,30,10,.45)" stroke-width=".8"/><rect width="100" height="5" rx="2" fill="${gold ? '#8a1a14' : '#2a2a30'}" opacity=".85"/>`;
    h += `<g clip-path="url(#${id}c)">`;
    // 背景：金屏風ふうの帯と家紋の丸
    const mon = o.cloth || '#4a5a7a';
    h += `<rect x="3" y="3" width="94" height="60" fill="${gold ? '#d9b866' : '#cdb784'}" opacity=".55"/><path d="M3 20 H97 M3 42 H97" stroke="${gold ? '#b8923c' : '#9a8250'}" stroke-width=".7" opacity=".5"/>`;
    h += `<g opacity=".55"><circle cx="17" cy="19" r="9" fill="none" stroke="${mon}" stroke-width="1.4"/><circle cx="17" cy="19" r="5.6" fill="${mon}"/><path d="M17 13.4 Q21 17 17 19 Q13 21 17 24.6" fill="none" stroke="#efe4c4" stroke-width="1.5"/></g>`;
    h += `<g opacity=".55"><circle cx="83" cy="19" r="9" fill="none" stroke="${mon}" stroke-width="1.4"/><circle cx="83" cy="19" r="5.6" fill="${mon}"/><path d="M83 13.4 Q87 17 83 19 Q79 21 83 24.6" fill="none" stroke="#efe4c4" stroke-width="1.5"/></g>`;
    // 畳の縁
    h += `<rect x="3" y="92.4" width="94" height="4.6" fill="#2f4a3a"/><rect x="3" y="92.4" width="94" height="1" fill="#c9a24a"/>`;
    for (let i = 0; i < 12; i++) h += `<path d="M${9 + i * 8} 94.7 l2 -1.3 l2 1.3 l-2 1.3z" fill="#e8d9a8" opacity=".85"/>`;
    // 肩衣または具足
    if (helm === 2) {
      h += `<path d="M2 100 Q6 82 28 77 L42 73 H58 L72 77 Q94 82 98 100Z" fill="#23232b"/>`;
      for (let i = 0; i < 4; i++) h += `<path d="M${10 + i * 2} ${86 + i * 4} H${90 - i * 2}" stroke="${cloth}" stroke-width="2.4" opacity=".9"/>`;
      h += `<path d="M2 100 L4 84 L22 80 L24 100Z M98 100 L96 84 L78 80 L76 100Z" fill="#2c2c36" stroke="#c9a24a" stroke-width="1.2"/><path d="M40 73 L50 90 L60 73" fill="none" stroke="#c9a24a" stroke-width="2"/>`;
    } else {
      h += `<path d="M2 100 L3 86 Q6 80 26 77 L42 73 H58 L74 77 Q94 80 97 86 L98 100Z" fill="${cloth}"/><path d="M3 86 Q6 80 26 77 L30 80 Q12 84 8 92Z M97 86 Q94 80 74 77 L70 80 Q88 84 92 92Z" fill="rgba(0,0,0,.22)"/><circle cx="50" cy="95" r="5.6" fill="#f1e6cc" opacity=".92"/><circle cx="50" cy="95" r="3.4" fill="none" stroke="${cloth}" stroke-width="1.4"/><circle cx="50" cy="95" r="1.1" fill="${cloth}"/>`;
      h += `<path d="M30 78 L44 100 M70 78 L56 100" stroke="rgba(0,0,0,.22)" stroke-width="1.4"/><path d="M40 73 L50 90 L60 73" fill="#f1e6cc" stroke="#d9c9a3" stroke-width="1"/><path d="M42 73 L50 86 L58 73" fill="#d5b88a"/>`;
    }
    if (helm !== 2) {
      h += `<path d="M3 92 L1 84 Q6 76 24 74 L36 72 L30 80 Q12 82 7 92Z M97 92 L99 84 Q94 76 76 74 L64 72 L70 80 Q88 82 93 92Z" fill="${cloth}" stroke="rgba(0,0,0,.35)" stroke-width=".8"/>`;
      for (let y = 82; y < 92; y += 4) for (let x = 12; x < 90; x += 6) if (x < 30 || x > 70) h += `<circle cx="${x + (y % 8 ? 3 : 0)}" cy="${y}" r=".7" fill="rgba(255,255,255,.28)"/>`;
    }
    h += `<path d="M41 62 H59 V78 Q50 86 41 78Z" fill="${SKIN}" stroke="${LINE}" stroke-width=".8"/><path d="M41 74 Q50 84 59 74 V78 Q50 86 41 78Z" fill="rgba(90,40,20,.35)"/>`;
    // 後ろ髪
    if (hair === 1 && helm !== 2) h += `<path d="M24 38 Q17 68 25 90 L36 82 Q28 62 30 44Z M76 38 Q83 68 75 90 L64 82 Q72 62 70 44Z" fill="${HAIR}"/>`;
    if (hair === 4 && helm !== 2) h += `<path d="M60 22 Q94 18 90 60 Q86 40 70 34Z" fill="${HAIR}"/>`;
    h += `<path d="M26 46 Q20 50 24 58 Q27 60 28 56Z M74 46 Q80 50 76 58 Q73 60 72 56Z" fill="${SKIN}" stroke="${LINE}" stroke-width=".8"/>`;
    h += `<path d="${head}" fill="${SKIN}"/>`;
    // 陰影：右側と顎、額のつや
    h += `<g clip-path="url(#${id})"><path d="M60 10 H86 V96 H50 Q68 70 66 52 Q66 30 60 10Z" fill="${SHADE}" opacity=".2"/><path d="M20 70 Q50 98 80 70 V100 H20Z" fill="${SHADE}" opacity=".22"/><path d="M34 22 Q50 14 66 22 Q50 26 34 22Z" fill="#fff" opacity=".22"/><path d="M33 56 Q35 66 42 74" fill="none" stroke="${SHADE}" stroke-width="1.2" opacity=".35"/><path d="M67 56 Q65 66 58 74" fill="none" stroke="${SHADE}" stroke-width="1.2" opacity=".35"/></g>`;
    h += `<path d="${head}" fill="none" stroke="${LINE}" stroke-width="1.1"/>`;
    // 髪・月代
    if (helm !== 2 && helm !== 1) {
      if (hair === 0) h += `<path d="M26 42 Q23 17 50 15 Q77 17 74 42 Q73 31 66 26 Q50 21 34 26 Q27 31 26 42Z" fill="${HAIR}"/><path d="M36 25 Q50 20 64 25 Q60 31 50 31 Q40 31 36 25Z" fill="#aab4c8" opacity=".55"/><path d="M52 21 Q58 6 74 7 Q72 14 64 17 Q60 20 58 24Z" fill="${HAIR}"/><path d="M60 14 L70 10" stroke="#555" stroke-width=".8"/>`;
      if (hair === 1) h += `<path d="M26 44 Q23 16 50 15 Q77 16 74 44 Q72 28 62 24 Q50 20 38 24 Q28 28 26 44Z" fill="${HAIR}"/><path d="M36 22 Q50 17 64 22 Q50 20 36 22Z" fill="#fff" opacity=".25"/>`;
      if (hair === 3) h += `<path d="M26 44 Q24 28 34 22 Q38 34 36 46Z M74 44 Q76 28 66 22 Q62 34 64 46Z" fill="${HAIR}"/><path d="M36 22 Q50 18 64 22 Q60 28 50 28 Q40 28 36 22Z" fill="#aab4c8" opacity=".5"/><path d="M42 21 Q50 4 60 19Z" fill="${HAIR}"/><path d="M44 19 Q50 12 58 18" stroke="#444" stroke-width=".7" fill="none"/>`;
      if (hair === 4) h += `<path d="M27 42 Q25 16 50 16 Q75 16 73 42 Q70 27 50 24 Q30 27 27 42Z" fill="${HAIR}"/><circle cx="67" cy="20" r="4.4" fill="${HAIR}"/>`;
      if (hair === 2) h += `<path d="M28 38 Q50 12 72 38 Q50 20 28 38Z" fill="#6a6470" opacity=".38"/>`;
    }
    // 眉・目・鼻・口（鋭い目つきと濃い眉で凛々しく）
    const up = eye === 2 ? 2.4 : 1;
    h += `<path d="M28 ${40 - up} Q38 ${36 - up} 48 ${43} Q38 ${40.8} 28 ${42.6 - up}Z M72 ${40 - up} Q62 ${36 - up} 52 ${43} Q62 ${40.8} 72 ${42.6 - up}Z" fill="${HAIR}"/>`;
    const E = (m) => { // m=1 左, -1 右（中心50に対して対称）
      const X = x => 50 + m * (50 - x);
      if (eye === 3) return `<path d="M${X(31)} 50 Q${X(38)} 47 ${X(46)} 50" fill="none" stroke="#120d0e" stroke-width="2.6" stroke-linecap="round"/>`;
      if (eye === 1) return `<path d="M${X(32)} 50 Q${X(39)} 43.5 ${X(46)} 49 Q${X(39)} 54 ${X(32)} 50Z" fill="#fbf6ec" stroke="#120d0e" stroke-width="1.3"/><circle cx="${X(39.5)}" cy="48.8" r="3" fill="#2a1a14"/><circle cx="${X(39.5)}" cy="48.8" r="1.4" fill="#000"/><circle cx="${X(40.6)}" cy="47.6" r=".8" fill="#fff"/><path d="M${X(32)} 49.6 Q${X(39)} 43 ${X(46.5)} 48.6" fill="none" stroke="#120d0e" stroke-width="2"/>`;
      const o2 = eye === 2 ? -2.2 : 0;
      return `<path d="M${X(31)} ${51 + o2} Q${X(39)} 47.2 ${X(47)} 49.8 Q${X(39)} 51.8 ${X(31)} ${51 + o2}Z" fill="#f4ecd8" stroke="#120d0e" stroke-width="1"/><circle cx="${X(40)}" cy="49.4" r="2.2" fill="#2a1a14"/><circle cx="${X(40)}" cy="49.6" r="1.1" fill="#000"/><circle cx="${X(40.9)}" cy="48.6" r=".7" fill="#fff"/><path d="M${X(30)} ${51.4 + o2} Q${X(39)} 45.6 ${X(48)} 49.8" fill="none" stroke="#120d0e" stroke-width="2.3" stroke-linecap="round"/><path d="M${X(33)} 52.6 Q${X(40)} 54 ${X(46)} 51" fill="none" stroke="${SHADE}" stroke-width=".8" opacity=".6"/>`;
    };
    h += E(1) + E(-1);
    h += `<path d="M49.2 47 Q47.4 56 46 60.5" fill="none" stroke="${SHADE}" stroke-width="1.3" opacity=".7"/><path d="M44 62.5 Q50 66.5 56 62.5" fill="none" stroke="${LINE}" stroke-width="1.2"/><circle cx="46.8" cy="63" r=".9" fill="#5a2a1a"/><circle cx="53.2" cy="63" r=".9" fill="#5a2a1a"/><path d="M52.5 50 Q55 58 54.5 62" fill="none" stroke="${SHADE}" stroke-width="1" opacity=".35"/>`;
    h += `<path d="M42.5 70.4 Q50 68.6 57.5 70.4" fill="none" stroke="#6a2a22" stroke-width="2" stroke-linecap="round"/><path d="M44.5 73.6 Q50 75.2 55.5 73.6" fill="none" stroke="${SHADE}" stroke-width="1" opacity=".6"/><path d="M42.4 70.2 Q41.6 71.4 42.6 72" fill="none" stroke="#6a2a22" stroke-width="1"/><path d="M57.6 70.2 Q58.4 71.4 57.4 72" fill="none" stroke="#6a2a22" stroke-width="1"/>`;
    if (bd === 1 || bd === 3) h += `<path d="M36 66.6 Q43 62.6 50 66 Q57 62.6 64 66.6 Q58 69 50 68 Q42 69 36 66.6Z" fill="${HAIR}"/>`;
    if (bd === 2) h += `<path d="M43 75.5 Q50 93 57 75.5 Q50 80 43 75.5Z" fill="${HAIR}"/>`;
    if (bd === 3) h += `<path d="M29 58 Q30 84 50 94 Q70 84 71 58 Q65 80 50 82 Q35 80 29 58Z" fill="${HAIR}"/>`;
    // かぶりもの
    if (helm === 1) h += `<path d="M28 31 Q28 3 50 3 Q72 3 72 31 Q50 25 28 31Z" fill="#101016" stroke="#52525c" stroke-width=".9"/><path d="M30 30 Q50 26 70 30" fill="none" stroke="#c9a24a" stroke-width="1.5"/><path d="M42 5 Q50 2 58 5" stroke="#555" stroke-width=".8" fill="none"/><path d="M28 31 Q22 36 24 48 M72 31 Q78 36 76 48" stroke="#c9a24a" stroke-width="1" fill="none"/>`;
    if (helm === 2) h += `<path d="M22 46 Q20 8 50 5 Q80 8 78 46 L72 41 Q50 28 28 41Z" fill="#23232b" stroke="#c9a24a" stroke-width="1.5"/><path d="M26 30 Q50 14 74 30" fill="none" stroke="#3a3a46" stroke-width="2"/><path d="M20 40 L10 58 L28 50Z M80 40 L90 58 L72 50Z" fill="#2c2c36" stroke="#c9a24a" stroke-width="1.1"/><path d="M50 8 Q36 -4 22 4 Q34 8 44 16Z M50 8 Q64 -4 78 4 Q66 8 56 16Z" fill="#dcb04a" stroke="#8a6a22" stroke-width=".6"/><path d="M28 39 Q50 31 72 39" fill="none" stroke="${cloth}" stroke-width="2.6"/><path d="M30 42 L24 56 M70 42 L76 56" stroke="${cloth}" stroke-width="2" opacity=".8"/>`;
    if (helm === 3) h += `<path d="M26 39 Q50 30 74 39 L73 33 Q50 24 27 33Z" fill="#f4ecd8" stroke="#9a9a9a" stroke-width=".6"/><path d="M34 31 Q50 27 66 31 L65 40 H35Z" fill="#8a8e96" stroke="#3c3c44" stroke-width="1"/><circle cx="50" cy="35.5" r="2" fill="#c9a24a"/><path d="M74 36 Q86 38 88 52" fill="none" stroke="#f4ecd8" stroke-width="2.4"/>`;
    return h + '</g></svg>';
  }
  const hashN = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  function forBusho(b) { // 実在の武将は、決まった組み合わせで
    if (b.face) return b.face; if (b.id === 'oda_nobunaga') return { shape: 3, hair: 0, helm: 2, beard: 1, eye: 2 };
    if (PHOTO.has(b.id)) return { photo: b.id };
    const h = hashN(b.id); return { shape: h % 4, hair: (h >>> 3) % 5, helm: (h >>> 6) % 3 === 0 ? 2 : (h >>> 6) % 3 === 1 ? 0 : 3, beard: (h >>> 9) % 4, eye: (h >>> 12) % 4 };
  }
  return { NAMES, COUNT, svg, forBusho };
})();

// ---------- 五角形のレーダーチャート ----------
function radarSvg(v, size) {
  size = size || 120; const c = 60, r = 38, L = ['統', '武', '知', '政', '魅'], K = ['lead', 'bu', 'chi', 'sei', 'mi'];
  const pt = (i, k) => [c + Math.sin(i * 2 * Math.PI / 5) * r * k, c - Math.cos(i * 2 * Math.PI / 5) * r * k];
  const ring = k => K.map((_, i) => pt(i, k).join(',')).join(' ');
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 0 140 120" width="${size}" height="${Math.round(size*120/140)}" class="radar">`;
  [0.5, 1].forEach(k => s += `<polygon points="${ring(k)}" fill="none" stroke="#9a8a6a" stroke-width=".8"/>`);
  K.forEach((_, i) => { const p = pt(i, 1); s += `<line x1="${c}" y1="${c}" x2="${p[0]}" y2="${p[1]}" stroke="#b8aa88" stroke-width=".6"/>`; });
  s += `<polygon points="${K.map((k, i) => pt(i, Math.max(.05, v[k] / 100)).join(',')).join(' ')}" fill="rgba(184,50,31,.45)" stroke="#9a2a14" stroke-width="1.6"/>`;
  K.forEach((k, i) => { const p = pt(i, 1.3); s += `<text x="${p[0]}" y="${p[1] + 4}" text-anchor="middle" font-size="11" fill="#4a3a22">${L[i]}${v[k]}</text>`; });
  return s + '</svg>';
}

// ---------- 武将帳（localStorage、最大10人） ----------
const Book = (function () {
  const KEY = 'tenka_book', MAX = 10;
  const load = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
  const save = a => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (_) {} };
  const blank = () => ({ id: 'k' + Date.now().toString(36) + Math.floor(Math.random() * 99), fam: '', given: '', yomi: '', home: '尾張', heishu: '足軽', face: { shape: 0, hair: 0, helm: 0, beard: 0, eye: 0 }, st: { lead: 70, bu: 70, chi: 70, sei: 70, mi: 70 } });
  return { MAX, load, save, blank, upsert(e) { const a = load(), i = a.findIndex(x => x.id === e.id); if (i >= 0) a[i] = e; else if (a.length < MAX) a.push(e); else return false; save(a); return true; }, remove(id) { save(load().filter(x => x.id !== id)); } };
})();

// ---------- 自作武将をゲームに入れる ----------
const Custom = (function () {
  const bid = e => 'c_' + e.id;
  const entered = e => BUSHO.some(b => b.id === bid(e));
  // mode: 'direct'＝家臣としてすぐ配置、'ronin'＝浪人として登場（人事の登用で家臣にする）
  function enter(e, mode, did, pid, year) {
    if (entered(e)) return null;
    const b = { id: bid(e), name: e.fam + e.given, yomi: e.yomi || '', born: year - 25, died: 9999, lead: e.st.lead, bu: e.st.bu, chi: e.st.chi, sei: e.st.sei, mi: e.st.mi,
      daimyo: mode === 'direct' ? did : null, prov: pid, loyalty: mode === 'direct' ? 95 : 0, ambition: '中', heishu: e.heishu, status: mode === 'direct' ? '仕官中' : '浪人', custom: true, face: e.face, exp: 0, bookId: e.id };
    BUSHO.push(b); return b;
  }
  return { enter, entered, bid };
})();
