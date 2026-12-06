// 天下布武伝 音楽（サウンドフォントの音色 audio/sf/ を使い、ブラウザ内で和風の曲を演奏する）
// 音色の出どころ：GeneralUser GS（S. Christian Collins 氏、ソフトウェアへの組み込み自由）
'use strict';
const Sound = (function () {
  let ctx = null, master = null, wet = null, man = null, bufs = {}, loading = null;
  let muted = !CFG.get('bgm'), want = null, cur = null, timer = null;
  const SC = [0, 1, 5, 7, 8]; // 都節（みやこぶし）の音階：D E♭ G A B♭
  const nt = (deg, base) => (base || 62) + SC[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5);

  // ---------- 曲の設計 ----------
  // events: [拍, 楽器, 音(MIDI), 長さ(拍), 強さ(0-1)]
  function mapPiece() { // 地図・内政：しずかな琴とささやく尺八
    const ev = [], chords = [[0, 2, 3, 5], [-2, 0, 1, 3], [-1, 1, 2, 4], [0, 3, 4, 5], [0, 2, 3, 5], [-2, 0, 1, 3], [-1, 1, 2, 4], [0, 2, 3, 5]], pat = [0, 1, 2, 3, 2, 1, 2, 1];
    chords.forEach((c, bar) => pat.forEach((p, i) => ev.push([bar * 4 + i * 0.5, 'koto', nt(c[p] - 5), 2, (i % 4 === 0 ? 0.75 : 0.5) + (i % 3) * 0.04])));
    chords.forEach((c, bar) => ev.push([bar * 4, 'koto', nt(c[0] - 10), 3, 0.55]));
    const mel = [[0, 5, 3], [3, 7, 1], [4, 6, 3], [7.5, 3, 1.5], [8, 5, 2], [10, 6, 2], [12, 8, 3], [15, 7, 1], [16, 6, 3], [19, 5, 1], [20, 3, 3], [23, 2, 1], [24, 3, 2], [26, 5, 2], [28, 6, 3], [31, 5, 1]];
    mel.forEach(([b, d, l]) => ev.push([b, 'shaku', nt(d - 5), l, 0.7]));
    [0, 16].forEach(b => ev.push([b, 'bell', 74, 4, 0.25]));
    return { bpm: 62, beats: 32, ev, loop: true };
  }
  function titlePiece() { // タイトル：尺八の長い旋律
    const ev = [];
    [[0, 0, 4], [4, 2, 2], [6, 3, 2], [8, 5, 5], [13, 4, 1], [14, 3, 2], [16, 2, 4], [20, 3, 2], [22, 5, 2], [24, 7, 6], [30, 6, 2], [32, 5, 3], [35, 3, 1], [36, 2, 3], [39, 0, 1], [40, 0, 7]].forEach(([b, d, l]) => ev.push([b, 'shaku', nt(d), l, 0.8]));
    for (let b = 0; b < 48; b += 2) { ev.push([b, 'koto', nt([0, 2, 3, 5, 3, 2][(b / 2) % 6] - 5), 3, 0.55]); if (b % 8 === 4) ev.push([b + 1, 'koto', nt(8 - 5), 3, 0.5]); }
    ev.push([0, 'taiko', 36, 2, 0.9], [16, 'taiko', 36, 2, 0.6], [32, 'taiko', 36, 2, 0.75], [44, 'taiko', 36, 2, 0.5], [0, 'bell', 62, 5, 0.3], [32, 'bell', 62, 5, 0.3]);
    return { bpm: 54, beats: 48, ev, loop: true };
  }
  function battlePiece() { // 合戦：太鼓、三味線の刻み、笛の声
    const ev = [], bars = 16;
    for (let bar = 0; bar < bars; bar++) {
      const o = bar * 4, fill = bar % 4 === 3;
      [[0, 1], [1.5, .6], [2, .85], [3, .7], [3.5, .6]].forEach(([b, v]) => ev.push([o + b, 'taiko', 38, .5, v]));
      ev.push([o, 'taiko', 31, 1, 1]);
      if (fill) [2.5, 2.75, 3.25, 3.75].forEach((b, i) => ev.push([o + b, 'taiko', 38 + (i % 2) * 3, .25, .8 + i * .05]));
      const sh = bar % 8 < 4 ? [0, 0, 1, 0, 3, 0, 1, 0] : [0, 0, 2, 0, 3, 2, 1, 0];
      sh.forEach((d, i) => ev.push([o + i * .5, 'sham', nt(d - 5), .5, i % 2 ? .5 : .85]));
    }
    const mel = [[0, 5, 1.5], [1.5, 6, .5], [2, 7, 2], [4, 8, 1.5], [5.5, 7, .5], [6, 5, 2], [8, 3, 1], [9, 5, 1], [10, 6, 1], [11, 7, 1], [12, 8, 4]];
    [0, 16, 32, 48].forEach(base => mel.forEach(([b, d, l]) => ev.push([base + b, bars > 0 && base % 32 ? 'flute' : 'shaku', nt(d, 62), l, .8])));
    [0, 32].forEach(b => ev.push([b, 'koto', nt(5), 4, .6], [b + 2, 'koto', nt(7), 4, .6]));
    return { bpm: 138, beats: bars * 4, ev, loop: true };
  }
  function winPiece() { // 勝利：琴の駆け上がりと笛の凱歌
    const ev = [];
    for (let i = 0; i < 10; i++) ev.push([i * .25, 'koto', nt(i - 5), 2, .6 + i * .03]);
    [[2.5, 5, 1], [3.5, 7, 1], [4.5, 8, 1.5], [6, 10, 1], [7, 8, 1], [8, 12, 4]].forEach(([b, d, l]) => ev.push([b, 'flute', nt(d), l, .85]));
    [0, 2.5, 4.5, 6, 8].forEach(b => ev.push([b, 'taiko', 36, 1, 1])); [10, 10.25, 10.5, 10.75].forEach(b => ev.push([b, 'taiko', 38, .25, .9]));
    ev.push([8, 'bell', 74, 5, .5], [8, 'koto', nt(0, 50), 4, .8], [8, 'koto', nt(3, 62), 4, .7]);
    return { bpm: 110, beats: 14, ev, loop: false };
  }
  function losePiece() { // 敗北：鐘と低い尺八
    const ev = [];
    [[0, 3, 4], [4, 2, 4], [8, 0, 6]].forEach(([b, d, l]) => ev.push([b, 'shaku', nt(d - 5), l, .75]));
    [[0, 3], [2, 2], [4, 1], [6, 0], [8, -1]].forEach(([b, d]) => ev.push([b, 'koto', nt(d - 5), 3, .6]));
    ev.push([0, 'bell', 50, 6, .55], [8, 'bell', 50, 6, .45], [0, 'taiko', 31, 2, .8], [8, 'taiko', 31, 2, .6]);
    return { bpm: 50, beats: 14, ev, loop: false };
  }
  const PIECES = { title: titlePiece, map: mapPiece, battle: battlePiece, win: winPiece, lose: losePiece };
  const INST = { koto: 'koto', sham: 'shamisen', shaku: 'shakuhachi', flute: 'flute', taiko: 'taiko', bell: 'bell' };

  // ---------- 音色の読み込みと発音 ----------
  function init() {
    if (ctx) return Promise.resolve();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return Promise.reject();
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : CFG.get('vol');
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    const conv = ctx.createConvolver(), len = ctx.sampleRate * 2.4, imp = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    conv.buffer = imp; wet = ctx.createGain(); wet.gain.value = 0.32; conv.connect(wet); wet.connect(master);
    ctx.__conv = conv;
    loading = fetch('audio/sf/manifest.json').then(r => r.json()).then(m => {
      man = m; const jobs = [];
      Object.values(m).forEach(zs => zs.forEach(z => { if (!bufs[z.f]) bufs[z.f] = fetch('audio/sf/' + z.f).then(r => r.arrayBuffer()).then(b => new Promise((ok, ng) => ctx.decodeAudioData(b, ok, ng))).catch(() => null); jobs.push(bufs[z.f]); }));
      return Promise.all(jobs);
    }).then(() => Promise.all(Object.keys(bufs).map(k => bufs[k].then(b => { bufs[k] = b; })))).catch(() => { man = null; });
    return loading;
  }
  function voice(inst, n, t, dur, vel, out) {
    const zs = man && man[INST[inst]]; if (!zs) return;
    let z = zs.find(q => n >= q.lo && n <= q.hi); if (!z) z = zs.reduce((a, q) => Math.abs(n - (q.lo + q.hi) / 2) < Math.abs(n - (a.lo + a.hi) / 2) ? q : a);
    const buf = bufs[z.f]; if (!buf || !buf.getChannelData) return;
    const s = ctx.createBufferSource(); s.buffer = buf;
    s.playbackRate.value = Math.pow(2, ((n - z.root) * 100 + (z.cents || 0)) / 1200);
    if (z.loop) { s.loop = true; s.loopStart = z.loop[0]; s.loopEnd = z.loop[1]; }
    const g = ctx.createGain(), sus = inst === 'shaku' || inst === 'flute', rel = sus ? 0.28 : inst === 'taiko' ? 0.5 : 1.2, v = Math.min(1, vel) * (inst === 'taiko' ? 1.0 : inst === 'bell' ? 0.7 : 0.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (sus ? 0.07 : 0.004));
    const end = t + dur * 60 / (cur ? cur.bpm : 100) + (sus ? 0 : 0.2);
    g.gain.setValueAtTime(v, Math.max(t + 0.01, end - rel)); g.gain.exponentialRampToValueAtTime(0.001, end + (sus ? rel : rel * 0.9));
    const sendG = ctx.createGain(); sendG.gain.value = inst === 'taiko' ? 0.5 : 0.9;
    s.connect(g); g.connect(out); g.connect(sendG); sendG.connect(ctx.__conv);
    s.start(t); s.stop(end + rel + 0.1);
  }

  // ---------- 演奏の進行 ----------
  function startPiece(name, then) {
    stopPiece(0.8);
    const p = PIECES[name](); const out = ctx.createGain(); out.gain.value = 1; out.connect(master);
    const evs = p.ev.slice().sort((a, b) => a[0] - b[0]);
    cur = { name, then, bpm: p.bpm, p, evs, out, t0: ctx.currentTime + 0.15, idx: 0, loopN: 0, done: false };
    pump();
  }
  function stopPiece(fade) { if (!cur) return; const o = cur.out; o.gain.setTargetAtTime(0, ctx.currentTime, (fade || 0.5) / 3); setTimeout(() => o.disconnect(), (fade || 0.5) * 1000 + 800); cur.done = true; cur = null; }
  function pump() {
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      if (!ctx || !cur || cur.done) return; const spb = 60 / cur.bpm, horizon = ctx.currentTime + 0.3;
      for (;;) {
        if (cur.idx >= cur.evs.length) {
          if (cur.p.loop) { cur.idx = 0; cur.loopN++; cur.t0 += cur.p.beats * spb; continue; }
          if (ctx.currentTime > cur.t0 + cur.p.beats * spb) { const nx = cur.then; cur.done = true; cur = null; if (nx) play(nx); return; } break;
        }
        const e = cur.evs[cur.idx], t = cur.t0 + e[0] * spb; if (t > horizon) break;
        if (t >= ctx.currentTime - 0.05) voice(e[1], e[2], Math.max(t, ctx.currentTime), e[3], e[4], cur.out);
        cur.idx++;
      }
    }, 60);
  }
  function apply() {
    if (!want || !ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (cur && cur.name === want.name && !cur.done) return;
    (loading || Promise.resolve()).then(() => { if (!man || !want) return; if (cur && cur.name === want.name && !cur.done) return; startPiece(want.name, want.then); });
  }
  function play(name, opt) { want = { name, then: opt && opt.then }; if (ctx) apply(); }
  function setMuted(m) { muted = m; CFG.set('bgm', !m); if (master) master.gain.setTargetAtTime(m ? 0 : CFG.get('vol'), ctx.currentTime, 0.05); button(); }
  function setVol(v) { CFG.set('vol', v); if (master && !muted) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }
  function button() { const b = document.getElementById('btnMute'); if (b) b.textContent = muted ? '♪×' : '♪'; }
  function unlock() { if (!ctx) init().then(apply, () => {}); else if (ctx.state === 'suspended') ctx.resume(); }
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => window.addEventListener(ev, unlock, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
  window.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('btnMute'); if (b) { b.onclick = () => setMuted(!muted); button(); } });
  // ---------- 効果音（合成。あとから音源に差し替えるときは、ここだけ直す） ----------
  let sfxBuf = null;
  function noise(ms) { if (!sfxBuf) { sfxBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = sfxBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const n = ctx.createBufferSource(); n.buffer = sfxBuf; n.loop = true; n._ms = ms; return n; }
  function env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function tone(type, f0, f1, t, dur, peak, dest) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, 0.004, peak, dur); o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.05); }
  function burst(t, dur, freq, q, peak, type) { const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q; env(g, t, 0.003, peak, dur); n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + dur + 0.05); }
  function sfx(name) {
    if (!CFG.get('sfx') || !ctx || ctx.state !== 'running' || muted && false) return; const t = ctx.currentTime + 0.005;
    try {
      if (name === 'click') { tone('triangle', 1000, 600, t, 0.07, 0.25); burst(t, 0.03, 3000, 1, 0.12); }
      else if (name === 'taiko') { tone('sine', 150, 55, t, 0.5, 0.9); burst(t, 0.12, 200, 0.8, 0.35, 'lowpass'); }
      else if (name === 'horagai') { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(205, t + 0.6); o.frequency.linearRampToValueAtTime(165, t + 1.8); f.type = 'lowpass'; f.frequency.value = 700; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.25); g.gain.setValueAtTime(0.5, t + 1.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.0); o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + 2.1); }
      else if (name === 'clash') { burst(t, 0.18, 2200, 1.5, 0.5); tone('triangle', 1800, 900, t, 0.12, 0.2); burst(t + 0.09, 0.14, 1400, 1.2, 0.3); }
      else if (name === 'arrow') { burst(t, 0.25, 3500, 2, 0.25, 'highpass'); }
      else if (name === 'shot') { burst(t, 0.3, 700, 0.6, 0.7, 'lowpass'); tone('sine', 120, 40, t, 0.25, 0.6); }
      else if (name === 'hit') { burst(t, 0.1, 400, 1, 0.4, 'lowpass'); tone('sine', 180, 70, t, 0.12, 0.4); }
      else if (name === 'turn') { tone('sine', 150, 55, t, 0.5, 0.9); tone('sine', 150, 55, t + 0.32, 0.6, 0.8); }
    } catch (_) {}
  }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('button, .chip, .tab, .sel-card')) sfx('click'); }, true);
  return { play, setMuted, setVol, sfx, isMuted: () => muted, _dbg: () => ({ ctx, cur, man, n: Object.keys(bufs).length }) };
})();
