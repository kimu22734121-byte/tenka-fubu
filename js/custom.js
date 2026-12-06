// 天下布武伝 自作武将（武将帳・作成画面・顔のパーツ・レーダーチャート）と設定
'use strict';
const CFG = (function () {
  const def = { customDeath: false, entry: 'ronin' }; let c = { ...def };
  try { c = { ...def, ...JSON.parse(localStorage.getItem('tenka_cfg') || '{}') }; } catch (_) {}
  return { get: k => c[k], set: (k, v) => { c[k] = v; try { localStorage.setItem('tenka_cfg', JSON.stringify(c)); } catch (_) {} }, get customDeath() { return !!c.customDeath; }, get entry() { return c.entry; } };
})();

// ---------- 顔のパーツ（SVGを重ねて作る） ----------
const Face = (function () {
  const SKIN = '#ecc9a3', HAIR = '#1d1a1c', LINE = '#3a2a22';
  const NAMES = { shape: ['丸顔', '面長', '角ばり', '細面'], hair: ['茶筅髷', '総髪', '坊主', '月代と髷', '若衆髷'], helm: ['なし', '烏帽子', '兜', '鉢金'], beard: ['なし', '口髭', '顎髭', '長い髭'], eye: ['切れ長', '丸い目', 'つり目', '細い目'] };
  const COUNT = Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [k, v.length]));
  const headPath = s => [
    'M26 50 Q26 22 50 22 Q74 22 74 50 Q74 78 50 80 Q26 78 26 50Z',
    'M29 46 Q29 18 50 18 Q71 18 71 46 Q71 70 62 82 Q50 90 38 82 Q29 70 29 46Z',
    'M25 30 Q25 22 34 22 H66 Q75 22 75 30 V62 Q75 80 60 82 H40 Q25 80 25 62Z',
    'M28 44 Q28 20 50 20 Q72 20 72 44 Q72 62 58 78 Q50 90 42 78 Q28 62 28 44Z',
  ][s % 4];
  function svg(f, o) {
    o = o || {}; const cloth = o.cloth || '#4a5a7a', gold = !!o.gold;
    let h = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" ${o.size ? `width="${o.size}" height="${o.size}"` : ''} class="face">`;
    h += `<rect width="100" height="100" rx="10" fill="${gold ? '#e7c978' : '#d9c9a3'}"/>`;
    h += `<path d="M6 100 Q10 82 36 78 L50 92 L64 78 Q90 82 94 100Z" fill="${cloth}"/><path d="M36 78 L50 94 L64 78" fill="none" stroke="#f3e6c6" stroke-width="2.4"/>`;
    h += `<rect x="42" y="72" width="16" height="16" fill="${SKIN}" stroke="${LINE}" stroke-width=".8"/>`;
    const helm = f.helm | 0, hair = f.hair | 0;
    // 後ろ髪
    if (hair === 1 && helm !== 2) h += `<path d="M24 40 Q18 70 26 88 L36 80 Z M76 40 Q82 70 74 88 L64 80Z" fill="${HAIR}"/>`;
    if (hair === 4 && helm !== 2) h += `<path d="M62 24 Q92 22 88 56 Q84 40 70 34Z" fill="${HAIR}"/>`;
    h += `<circle cx="25" cy="52" r="4.5" fill="${SKIN}" stroke="${LINE}" stroke-width=".8"/><circle cx="75" cy="52" r="4.5" fill="${SKIN}" stroke="${LINE}" stroke-width=".8"/>`;
    h += `<path d="${headPath(f.shape | 0)}" fill="${SKIN}" stroke="${LINE}" stroke-width="1"/>`;
    // 髪・月代
    if (helm !== 2) {
      if (hair === 0) h += `<path d="M27 40 Q28 20 50 20 Q72 20 73 40 Q70 30 50 29 Q30 30 27 40Z" fill="${HAIR}"/><path d="M50 22 Q62 6 74 12 Q66 18 58 26Z" fill="${HAIR}"/>`;
      if (hair === 1) h += `<path d="M26 44 Q24 18 50 18 Q76 18 74 44 Q70 28 50 27 Q30 28 26 44Z" fill="${HAIR}"/>`;
      if (hair === 3) h += `<path d="M26 44 Q26 28 36 24 Q40 36 38 44Z M74 44 Q74 28 64 24 Q60 36 62 44Z" fill="${HAIR}"/><path d="M44 24 Q50 8 58 20Z" fill="${HAIR}"/><path d="M36 25 Q50 21 64 25" fill="none" stroke="#2a2a30" stroke-width="1"/>`;
      if (hair === 4) h += `<path d="M27 42 Q27 19 50 19 Q73 19 73 42 Q68 27 50 26 Q32 27 27 42Z" fill="${HAIR}"/><circle cx="68" cy="22" r="4" fill="${HAIR}"/>`;
      if (hair === 2) h += `<path d="M28 38 Q50 14 72 38 Q50 22 28 38Z" fill="#8a7a70" opacity=".35"/>`;
    }
    // 眉・目・鼻・口
    const ey = { 0: ['M33 50 Q38 46 44 50 Q38 52 33 50Z', 'M56 50 Q62 46 67 50 Q62 52 56 50Z'], 1: ['M35 50 a4 4 0 1 0 .1 0Z', 'M57 50 a4 4 0 1 0 .1 0Z'], 2: ['M33 52 L44 47 L44 50 L35 53Z', 'M67 52 L56 47 L56 50 L65 53Z'], 3: ['M33 50 H44', 'M56 50 H67'] }[f.eye | 0];
    if ((f.eye | 0) === 3) h += `<path d="${ey[0]} ${ey[1]}" stroke="#1a1214" stroke-width="2.4" stroke-linecap="round"/>`; else h += `<path d="${ey[0]}" fill="#fff" stroke="#1a1214" stroke-width="1.2"/><path d="${ey[1]}" fill="#fff" stroke="#1a1214" stroke-width="1.2"/><circle cx="39" cy="49.4" r="2.1" fill="#1a1214"/><circle cx="61" cy="49.4" r="2.1" fill="#1a1214"/>`;
    h += `<path d="M31 44 L45 ${(f.eye | 0) === 2 ? 40 : 43}M69 44 L55 ${(f.eye | 0) === 2 ? 40 : 43}" stroke="#1d1a1c" stroke-width="2.4" stroke-linecap="round"/>`;
    h += `<path d="M50 52 L47 62 Q50 64 53 62" fill="none" stroke="${LINE}" stroke-width="1.1"/><path d="M44 70 Q50 72 56 70" fill="none" stroke="#8a4a3a" stroke-width="1.6" stroke-linecap="round"/>`;
    const bd = f.beard | 0;
    if (bd === 1 || bd === 3) h += `<path d="M38 66 Q44 62 50 65 Q56 62 62 66 Q56 68 50 67 Q44 68 38 66Z" fill="${HAIR}"/>`;
    if (bd === 2) h += `<path d="M44 76 Q50 90 56 76 Q50 80 44 76Z" fill="${HAIR}"/>`;
    if (bd === 3) h += `<path d="M30 62 Q32 84 50 92 Q68 84 70 62 Q64 78 50 80 Q36 78 30 62Z" fill="${HAIR}"/>`;
    // かぶりもの
    if (helm === 1) h += `<path d="M30 30 Q32 6 50 6 Q68 6 70 30 Q50 24 30 30Z" fill="#14141a" stroke="#555" stroke-width=".8"/><path d="M32 29 Q50 25 68 29" fill="none" stroke="#c9a24a" stroke-width="1.4"/>`;
    if (helm === 2) h += `<path d="M24 44 Q22 10 50 8 Q78 10 76 44 L70 40 Q50 28 30 40Z" fill="#26262d" stroke="#c9a24a" stroke-width="1.4"/><path d="M22 40 L14 56 L30 48Z M78 40 L86 56 L70 48Z" fill="#2c2c36" stroke="#c9a24a" stroke-width="1"/><path d="M50 10 Q40 -2 28 2 Q38 6 46 14Z M50 10 Q60 -2 72 2 Q62 6 54 14Z" fill="#d2a845"/><path d="M30 38 Q50 32 70 38" fill="none" stroke="#b8321f" stroke-width="2.2"/>`;
    if (helm === 3) h += `<path d="M27 40 Q50 32 73 40 L72 34 Q50 26 28 34Z" fill="#f4ecd8" stroke="#888" stroke-width=".6"/><rect x="36" y="31" width="28" height="9" rx="2" fill="#8a8e96" stroke="#444" stroke-width=".8"/>`;
    return h + '</svg>';
  }
  const hashN = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  function forBusho(b) { // 実在の武将は、決まった組み合わせで
    if (b.face) return b.face; if (b.id === 'oda_nobunaga') return { shape: 3, hair: 0, helm: 2, beard: 1, eye: 2 };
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
