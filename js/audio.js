// 天下布武伝 音楽（audio/ フォルダの音源ファイルを再生する。ファイルがなければ無音のまま動く）
'use strict';
const Sound = (function () {
  const FILES = { title: 'bgm_title', map: 'bgm_map', battle: 'bgm_battle', win: 'bgm_win', lose: 'bgm_lose' };
  const EXT = ['mp3', 'm4a', 'ogg'], LOOP = { title: 1, map: 1, battle: 1 };
  let muted = localStorage.getItem('tenka_mute') === '1', unlocked = false, want = null, cur = null, curName = null, vol = 0.6;
  const cache = {};
  function load(name) { // 拡張子を順に試す。見つからなければ null
    if (name in cache) return cache[name];
    const a = new Audio(); a.preload = 'auto'; a.loop = !!LOOP[name]; a.volume = 0; let i = 0;
    const next = () => { if (i >= EXT.length) { cache[name] = null; if (curName === name) cur = null; return; } a.src = `audio/${FILES[name]}.${EXT[i++]}`; a.load(); };
    a.addEventListener('error', next); cache[name] = a; next(); return a;
  }
  function fade(a, to, ms, done) { const from = a.volume, t0 = performance.now(); (function s(t) { const k = Math.min(1, (t - t0) / ms); a.volume = from + (to - from) * k; if (k < 1) requestAnimationFrame(s); else if (done) done(); })(t0); }
  function apply() {
    if (!unlocked || !want) return;
    if (curName === want.name) { if (cur) { cur.muted = muted; } return; }
    if (cur) { const old = cur; fade(old, 0, 600, () => old.pause()); }
    curName = want.name; const a = load(want.name); cur = a; if (!a) return;
    a.muted = muted; a.currentTime = 0; a.onended = want.then ? () => { play(want.then); } : null;
    a.play().then(() => fade(a, vol, 900)).catch(() => {});
  }
  function play(name, opt) { want = { name, then: opt && opt.then }; if (curName === name && !(opt && opt.again)) return; apply(); }
  function setMuted(m) { muted = m; localStorage.setItem('tenka_mute', m ? '1' : '0'); if (cur) cur.muted = m; button(); }
  function button() { const b = document.getElementById('btnMute'); if (b) b.textContent = muted ? '♪×' : '♪'; }
  function unlock() { if (unlocked) return; unlocked = true; apply(); }
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => window.addEventListener(ev, unlock, { once: false, passive: true }));
  document.addEventListener('visibilitychange', () => { if (cur) { if (document.hidden) cur.pause(); else if (unlocked && !muted) cur.play().catch(() => {}); } });
  window.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('btnMute'); if (b) { b.onclick = () => setMuted(!muted); button(); } });
  return { play, setMuted, isMuted: () => muted };
})();
