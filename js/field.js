// 天下布武伝 戦場の合戦（第4段階）の規則。画面には触らない。
// 12×12のマス。攻める側(A)は下から、守る側(D)は上の城から。1日=Aの手番→Dの手番。最大10日。
'use strict';
const Field = (() => {
  const R = 12, C = 12, MAXDAY = 10;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
  const hash = s => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const COST = { '平': 1, '道': 1, '橋': 1, '城': 1, '森': 2, '山': 3, '川': 3 };
  const DEF = { '平': 1, '道': 1, '橋': 1, '城': 0.6, '森': 0.85, '山': 0.75, '川': 1.15 };
  const protectedBusho = b => b && (b.id === 'oda_nobunaga' || (b.custom && !CFG.customDeath));

  // ---------- 地形 ----------
  function genTerrain(pr) {
    const rng = mulberry(hash(pr.id)), g = Array.from({ length: R }, () => Array(C).fill('平'));
    const cc = 5 + (rng() < 0.5 ? 0 : 1), castle = { r: 1, c: cc };
    let rr = 5 + (rng() < 0.5 ? 0 : 1);
    for (let c = 0; c < C; c++) { g[rr][c] = '川'; if (rng() < 0.28) { const n = clamp(rr + (rng() < 0.5 ? -1 : 1), 4, 7); g[n][c] = '川'; rr = n; } }
    const blob = (type, n, r0, r1) => { for (let i = 0; i < n; i++) { const r = r0 + Math.floor(rng() * (r1 - r0 + 1)), c = Math.floor(rng() * C), rad = rng() < 0.5 ? 1 : 2;
      for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) { if (Math.abs(x) + Math.abs(y) > rad) continue; const a = r + y, b = c + x; if (a >= 3 && a <= 9 && b >= 0 && b < C && g[a][b] === '平' && rng() < 0.85) g[a][b] = type; } } };
    blob('森', 5 + Math.floor(rng() * 3), 3, 9);
    blob('山', (pr.mts ? 5 : 2) + (pr.elev >= 4 ? 2 : 0), 2, 8);
    // 道：下の端から城まで
    let x = 3 + Math.floor(rng() * 6);
    for (let r = 11; r >= 2; r--) { g[r][x] = g[r][x] === '川' ? '橋' : '道'; if (r > 3 && r < 10 && x !== cc && rng() < 0.45) { x += x < cc ? 1 : -1; g[r][x] = g[r][x] === '川' ? '橋' : '道'; } }
    for (let c = Math.min(x, cc); c <= Math.max(x, cc); c++) g[2][c] = '道';
    g[1][cc] = '城';
    const flat = (r, c) => { if (g[r][c] !== '道' && g[r][c] !== '橋' && g[r][c] !== '城') g[r][c] = '平'; };
    for (let y = 0; y <= 3; y++) for (let c = 0; c < C; c++) if (Math.abs(c - cc) <= 3) flat(y, c);
    for (let y = 10; y <= 11; y++) for (let c = 0; c < C; c++) flat(y, c);
    return { grid: g, castle };
  }

  // ---------- 生成 ----------
  // ctx: {pr(国), A:{units,train,morale,did}, D:{...}, wall, coastal, playerSide}
  function create(ctx) {
    const t = genTerrain(ctx.pr), cc = t.castle.c;
    const mk = (side, u, i) => ({ id: side + i, side, b: u.b, type: u.type, n: u.n, n0: u.n, food: u.food, train: ctx[side].train, morale: ctx[side].morale,
      r: 0, c: 0, moved: false, acted: false, confused: 0, hidden: false, alive: u.n > 0, routed: false, fate: null, chief: false });
    const units = [...ctx.A.units.map((u, i) => mk('A', u, i)), ...ctx.D.units.map((u, i) => mk('D', u, i))];
    const place = (list, spots) => list.forEach((u, i) => { u.r = spots[i][0]; u.c = spots[i][1]; });
    place(units.filter(u => u.side === 'A'), [[10, 5], [10, 3], [10, 8], [11, 4], [11, 7]]);
    const ds = units.filter(u => u.side === 'D'); ds.sort((a, b) => (b.b.lead + b.b.bu) - (a.b.lead + a.b.bu));
    ds[0].chief = true; place(ds, [[1, cc], [2, cc - 2], [2, cc + 2], [3, cc - 1], [3, cc + 1]]);
    const as = units.filter(u => u.side === 'A').sort((a, b) => (b.b.lead + b.b.bu) - (a.b.lead + a.b.bu)); if (as[0]) as[0].chief = true;
    return { grid: t.grid, castle: t.castle, wall: ctx.wall, wall0: ctx.wall, units, day: 1, phase: 'A', weather: Math.random() < 0.25 ? '雨' : '晴', coastal: ctx.coastal,
      pr: ctx.pr, ctx, over: false, winner: null, notes: [], tacticUsed: new Set(), duelUsed: new Set(), playerSide: ctx.playerSide || null, retreat: false };
  }

  // ---------- 基本 ----------
  const live = (b, side) => b.units.filter(u => u.alive && (!side || u.side === side));
  const unitAt = (b, r, c) => b.units.find(u => u.alive && u.r === r && u.c === c);
  const terr = (b, r, c) => b.grid[r][c];
  const rangeOf = u => HEISHU_BY_ID[u.type].range;
  const mpOf = u => HEISHU_BY_ID[u.type].move;
  const costOf = (u, t) => { let c = COST[t]; if (u.type === '騎馬' && (t === '森' || t === '山' || t === '川')) c += 1; if (u.type === '水軍' && t === '川') c = 1; return c; };
  const canShoot = (b, u) => !(u.type === '鉄砲' && b.weather === '雨');
  const foes = (b, u) => b.units.filter(x => x.alive && x.side !== u.side);
  const castleOpen = b => b.wall <= 0;

  // 動ける場所 {key→cost}
  function reach(b, u) {
    const best = new Map([[u.r * C + u.c, 0]]), q = [[u.r, u.c, 0]];
    while (q.length) {
      q.sort((a, b2) => a[2] - b2[2]); const [r, c, d] = q.shift(); if (d > best.get(r * C + c)) continue;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
        const nr = r + dr, nc = c + dc; if (nr < 0 || nc < 0 || nr >= R || nc >= C) return;
        const t = terr(b, nr, nc), o = unitAt(b, nr, nc);
        if (o && o.side !== u.side) return;
        if (t === '城' && u.side === 'A' && !castleOpen(b)) return;
        const nd = d + costOf(u, t); if (nd > mpOf(u)) return;
        const k = nr * C + nc; if (!best.has(k) || nd < best.get(k)) { best.set(k, nd); q.push([nr, nc, nd]); }
      });
    }
    // 他の部隊のいるマスには止まれない
    [...best.keys()].forEach(k => { const o = unitAt(b, Math.floor(k / C), k % C); if (o && o !== u) best.delete(k); });
    return best;
  }
  // (r,c)から攻められる敵と城
  function targetsFrom(b, u, r, c) {
    if (!canShoot(b, u)) return { units: [], castle: false };
    const rg = rangeOf(u), pos = { r, c };
    const units = foes(b, u).filter(x => { const d = dist(pos, x); return d >= 1 && d <= rg && !(x.hidden && d > 1); });
    const cs = u.side === 'A' && b.wall > 0 && dist(pos, b.castle) >= 1 && dist(pos, b.castle) <= rg && !unitAt(b, b.castle.r, b.castle.c);
    return { units, castle: cs };
  }

  // ---------- 戦い ----------
  const cf = x => 0.55 + 0.45 * (x.lead * 0.6 + x.bu * 0.4) / 100;
  const rating = (b, u, t) => {
    let r = u.n * matchOf(u.type, t.type) * cf(u.b) * (0.65 + 0.5 * u.train / 100) * (0.6 + 0.5 * Math.max(0, u.morale) / 100);
    const nd = u.n0 * 0.5; if (u.side === 'A' && nd > 0) r *= 0.6 + 0.4 * Math.min(1, u.food / nd);
    if (u.b.heishu === u.type) r *= 1.12;
    if (u.type === '水軍') r *= b.coastal ? 1.3 : 0.9;
    return r;
  };
  const flank = (b, u, t) => 1 + Math.min(0.45, 0.15 * b.units.filter(x => x.alive && x.side === u.side && x !== u && dist(x, t) === 1).length);
  const defMod = (b, t) => DEF[terr(b, t.r, t.c)];
  function rout(b, u, ev) {
    if (!u.alive) return; u.alive = false; if (u.n > 0) { u.routed = true; u.n = Math.round(u.n * 0.5); }
    ev.push({ t: 'rout', unit: u });
    if (u.chief) { live(b, u.side).forEach(x => { x.morale = clamp(x.morale - 25, 0, 100); }); ev.push({ t: 'text', text: `${u.side === 'D' ? '守りの' : '攻めの'}大将${u.b.name}の隊が崩れた！全軍の士気が下がる` }); }
  }
  function hurt(b, u, amt, ev, eff) {
    const loss = Math.min(u.n, Math.max(0, Math.round(amt))); u.n -= loss; u.morale = clamp(u.morale - ((loss / Math.max(1, u.n0)) * 120 + 1.5), 0, 100);
    ev.push({ t: 'dmg', unit: u, amt: loss, eff });
    if (u.n <= 0 || u.morale <= 0) rout(b, u, ev);
    return loss;
  }
  function ambushCheck(b, mover, ev) {
    b.units.filter(h => h.alive && h.hidden && h.side !== mover.side && dist(h, mover) === 1).forEach(h => {
      h.hidden = false; ev.push({ t: 'text', text: `${h.b.name}の伏兵が襲いかかった！` }); ev.push({ t: 'fx', kind: 'slash', unit: mover });
      hurt(b, mover, rating(b, h, mover) * 0.1 * 1.6 * rnd(0.9, 1.1) * defMod(b, mover), ev, 1);
    });
  }
  function move(b, u, r, c) {
    const ev = []; if (u.r === r && u.c === c) { u.moved = true; return ev; }
    ev.push({ t: 'move', unit: u, from: { r: u.r, c: u.c }, to: { r, c } }); u.r = r; u.c = c; u.moved = true; u.hidden = false;
    if (u.side === 'A' && terr(b, r, c) === '城') { /* 城に入った（落城は判定で） */ }
    ambushCheck(b, u, ev); check(b); return ev;
  }
  function attack(b, u, t) { // t=部隊、または 'castle'
    const ev = []; u.acted = true; u.hidden = false;
    ev.push({ t: 'fx', kind: u.type === '鉄砲' ? 'shot' : u.type === '弓足軽' ? 'arrow' : 'slash', unit: u, target: t === 'castle' ? b.castle : t });
    if (t === 'castle') {
      const w = Math.max(1, Math.round(u.n * 0.012 * ({ '鉄砲': 0.7, '弓足軽': 0.5, '騎馬': 0.5, '槍足軽': 0.9 }[u.type] || 1) * cf(u.b) * rnd(0.85, 1.15)));
      b.wall = Math.max(0, b.wall - w); ev.push({ t: 'wall', amt: w }); if (b.wall <= 0) ev.push({ t: 'text', text: '城壁が崩れた！城に踏み込める' });
      check(b); return ev;
    }
    const m = matchOf(u.type, t.type), eff = m >= 1.3 ? 2 : m <= 0.75 ? 0 : 1;
    let dmg = rating(b, u, t) * 0.125 * rnd(0.9, 1.1) * defMod(b, t) * flank(b, u, t);
    if (terr(b, t.r, t.c) === '城' && b.wall > 0) { dmg /= 1 + b.wall / 150; const w = Math.max(1, Math.round(dmg / 25)); b.wall = Math.max(0, b.wall - w); ev.push({ t: 'wall', amt: w }); }
    hurt(b, t, dmg, ev, eff);
    if (t.alive && dist(u, t) <= rangeOf(t) && canShoot(b, t)) hurt(b, u, rating(b, t, u) * 0.125 * 0.5 * rnd(0.9, 1.1) * defMod(b, u), ev, 1); // 反撃
    u.morale = clamp(u.morale + 1, 0, 100); check(b); return ev;
  }

  // ---------- 計略 ----------
  const TACTICS = [
    { id: '火計', range: 2, need: '晴の日。森や城のそばの敵に大ダメージ' },
    { id: '伏兵', range: 0, need: '森の中で隠れ、近づいた敵を襲う' },
    { id: '混乱', range: 3, need: '敵の部隊を1日動けなくする' },
    { id: '鼓舞', range: 0, need: '近くの味方の士気を上げる（魅力）' },
  ];
  const tacticOk = (b, u, id) => {
    if (b.tacticUsed.has(u.b.id || u.id) || !u.b.id) return false;
    if (id === '火計') return b.weather === '晴' && foes(b, u).some(x => dist(u, x) <= 2 && !x.hidden);
    if (id === '伏兵') return terr(b, u.r, u.c) === '森' && !u.hidden;
    if (id === '混乱') return foes(b, u).some(x => dist(u, x) <= 3 && !x.hidden);
    if (id === '鼓舞') return true;
    return false;
  };
  const tTargets = (b, u, id) => foes(b, u).filter(x => !x.hidden && dist(u, x) <= (TACTICS.find(t => t.id === id).range));
  function tactic(b, u, id, t) {
    const ev = []; u.acted = true; b.tacticUsed.add(u.b.id); u.hidden = false;
    const ch = id === '鼓舞' ? clamp(0.5 + u.b.mi / 200, 0.3, 0.95) : id === '伏兵' ? clamp(0.6 + u.b.chi / 250, 0.3, 0.95) : clamp(0.55 + (u.b.chi - (t ? t.b.chi : 50)) / 150, 0.15, 0.95);
    const ok = Math.random() < ch; ev.push({ t: 'tactic', kind: id, ok, unit: u, target: t || null });
    if (ok) {
      if (id === '火計') { const hot = terr(b, t.r, t.c) === '森' || dist(t, b.castle) <= 2; hurt(b, t, t.n * 0.1 * (1 + u.b.chi / 200) * (hot ? 2.2 : 1) * rnd(0.9, 1.1), ev, 1); t.morale = clamp(t.morale - 6, 0, 100); }
      if (id === '混乱') { t.confused = 1; t.morale = clamp(t.morale - 8, 0, 100); }
      if (id === '伏兵') u.hidden = true;
      if (id === '鼓舞') live(b, u.side).filter(x => dist(x, u) <= 3).forEach(x => { x.morale = clamp(x.morale + 15, 0, 100); });
    }
    check(b); return ev;
  }

  // ---------- 一騎討ち ----------
  const PICKS = ['斬る', '受ける', 'かわす'], BEATS = { '斬る': 'かわす', 'かわす': '受ける', '受ける': '斬る' };
  const duelOk = (b, u) => u.alive && u.b.id && !b.duelUsed.has(u.b.id) && foes(b, u).some(x => dist(u, x) === 1 && x.b.id && !b.duelUsed.has(x.b.id) && !x.hidden);
  const duelNew = (u, t) => ({ u, t, hp: { u: 100, t: 100 }, round: 0, rounds: [] });
  function duelRound(d, pu, pt) {
    let w = null; if (pu !== pt) w = BEATS[pu] === pt ? 'u' : 't';
    const gap = d.u.b.bu - d.t.b.bu;
    if (w === 'u') d.hp.t -= clamp(24 + gap * 0.35 + rnd(0, 10), 12, 46); else if (w === 't') d.hp.u -= clamp(24 - gap * 0.35 + rnd(0, 10), 12, 46); else { d.hp.u -= 4; d.hp.t -= 4; }
    d.hp.u = Math.max(0, d.hp.u); d.hp.t = Math.max(0, d.hp.t); d.round++; d.rounds.push({ pu, pt, w });
    return { w, done: d.round >= 3 || d.hp.u <= 0 || d.hp.t <= 0 };
  }
  const duelWinner = d => d.hp.u === d.hp.t ? (d.u.b.bu >= d.t.b.bu ? 'u' : 't') : d.hp.u > d.hp.t ? 'u' : 't';
  function duelFinish(b, d) {
    const ev = [], wk = duelWinner(d), w = wk === 'u' ? d.u : d.t, l = wk === 'u' ? d.t : d.u;
    b.duelUsed.add(d.u.b.id); b.duelUsed.add(d.t.b.id); d.u.acted = true;
    ev.push({ t: 'duel', winner: w, loser: l });
    if (Math.random() < 0.5) { l.fate = protectedBusho(l.b) ? 'captive' : 'dead'; ev.push({ t: 'text', text: `${w.b.name}が${l.b.name}を${l.fate === 'dead' ? '討ち取った！' : '打ち倒し、生け捕りにした！'}` }); l.alive = false; l.routed = true; l.n = Math.round(l.n * 0.5); ev.push({ t: 'rout', unit: l }); if (l.chief) { live(b, l.side).forEach(x => { x.morale = clamp(x.morale - 25, 0, 100); }); } }
    else { l.morale = clamp(l.morale - 35, 0, 100); w.morale = clamp(w.morale + 15, 0, 100); ev.push({ t: 'text', text: `${w.b.name}の勝ち。${l.b.name}の隊は士気が大きく下がった` }); if (l.morale <= 0) rout(b, l, ev); }
    check(b); return ev;
  }
  // 相手の返答（断るか）
  function duelAccept(b, u, t) { return Math.random() < clamp(0.55 + (t.b.bu - u.b.bu) / 80, 0.2, 0.9); }
  function declined(b, t) { t.morale = clamp(t.morale - 15, 0, 100); return [{ t: 'text', text: `${t.b.name}は一騎討ちを断った。隊の士気が下がる` }]; }
  const aiPick = () => PICKS[Math.floor(Math.random() * 3)];
  function duelAuto(b, u, t) { const d = duelNew(u, t); for (;;) { const r = duelRound(d, aiPick(), aiPick()); if (r.done) break; } return { d, ev: duelFinish(b, d) }; }

  // ---------- 判定・手番 ----------
  function check(b) {
    if (b.over) return;
    const A = live(b, 'A'), D = live(b, 'D');
    const chiefD = b.units.find(u => u.side === 'D' && u.chief);
    const onCastle = A.find(u => u.r === b.castle.r && u.c === b.castle.c);
    if (onCastle && castleOpen(b)) { b.over = true; b.winner = 'A'; b.notes.push('城に攻め込み、落城させた'); }
    else if (!D.length) { b.over = true; b.winner = 'A'; b.notes.push('守りの軍は総崩れとなった'); }
    else if (chiefD && !chiefD.alive) { b.over = true; b.winner = 'A'; b.notes.push('守りの大将が崩れ、城は落ちた'); }
    else if (!A.length) { b.over = true; b.winner = 'D'; b.notes.push('攻め手は総崩れとなった'); }
  }
  function endPhase(b) {
    const ev = [];
    if (b.phase === 'A') { b.phase = 'D'; b.units.forEach(u => { if (u.side === 'D') { u.moved = u.acted = false; if (u.confused > 0) { u.confused--; u.moved = u.acted = true; ev.push({ t: 'text', text: `${u.b.name}の隊は混乱して動けない` }); } } }); return ev; }
    b.day++; b.phase = 'A'; b.tacticUsed = new Set();
    live(b, 'A').forEach(u => { u.food = Math.max(0, u.food - Math.round(u.n * 0.06)); u.moved = u.acted = false; if (u.confused > 0) { u.confused--; u.moved = u.acted = true; ev.push({ t: 'text', text: `${u.b.name}の隊は混乱して動けない` }); } });
    live(b, 'D').forEach(u => { u.moved = u.acted = false; });
    if (Math.random() < 0.2) { b.weather = b.weather === '晴' ? '雨' : '晴'; ev.push({ t: 'text', text: b.weather === '雨' ? '雨が降り出した。鉄砲と火計は使えない' : '雨があがった' }); }
    if (b.day > MAXDAY && !b.over) { b.over = true; b.winner = 'D'; b.notes.push('十日たっても城は落ちず、攻め手は引き上げた'); }
    return ev;
  }

  // ---------- 敵（自動）の動き ----------
  // 次に動く部隊を1つ動かす。動かせる部隊がなければ null。duelReq は人が操作する側への申し込み。
  function aiStep(b, side, humanSide) {
    if (b.over) return null;
    const u = b.units.find(x => x.alive && x.side === side && !x.acted);
    if (!u) return null;
    const ev = [], fs = foes(b, u).filter(x => !x.hidden || dist(u, x) <= 1);
    if (!fs.length) { u.acted = u.moved = true; return ev; }
    const isChiefD = u.side === 'D' && u.chief && b.wall > 0;
    const rch = reach(b, u); let best = null;
    rch.forEach((cost, k) => {
      const r = Math.floor(k / C), c = k % C; if (isChiefD && !(r === b.castle.r && c === b.castle.c)) return;
      const tg = targetsFrom(b, u, r, c); const here = { r, c };
      tg.units.forEach(t => { const m = matchOf(u.type, t.type); const sc = rating(b, u, t) * 0.07 * defMod(b, t) * Math.min(1, 1) * (1 + (t.chief ? 0.3 : 0)) * (t.n < rating(b, u, t) * 0.07 ? 1.5 : 1) * (DEF[terr(b, r, c)] < 1 ? 1.15 : 1) - cost * 2 + (m >= 1.3 ? 20 : 0); if (!best || sc > best.sc) best = { sc, r, c, t }; });
      if (tg.castle) { const sc = u.n * 0.1 - cost * 2; if (!best || sc > best.sc) best = { sc, r, c, t: 'castle' }; }
    });
    // 守りの兵は、近くに敵がいなければ城のそばを守る
    if (!best && u.side === 'D') {
      const near = fs.some(x => dist(u, x) <= mpOf(u) + rangeOf(u) + 1);
      if (!near || isChiefD) { u.acted = u.moved = true; if (!isChiefD && dist(u, b.castle) > 3) { let bc = null; rch.forEach((cost, k) => { const r = Math.floor(k / C), c = k % C, d = dist({ r, c }, b.castle); if (!bc || d < bc.d) bc = { r, c, d }; }); if (bc) return move(b, u, bc.r, bc.c).concat([]); } return ev; }
    }
    if (best) {
      ev.push(...move(b, u, best.r, best.c)); if (b.over || !u.alive) { u.acted = true; return ev; }
      // 計略（知略が高い武将は、ときどき使う）
      const tcs = [];
      if (u.b.id && u.b.chi >= 65 && Math.random() < 0.3) {
        if (tacticOk(b, u, '火計')) { const ts = tTargets(b, u, '火計'); const hot = ts.filter(x => terr(b, x.r, x.c) === '森' || dist(x, b.castle) <= 2); if (hot.length) tcs.push(['火計', hot[0]]); }
        if (tacticOk(b, u, '混乱') && best.t !== 'castle' && best.t.n > u.n * 0.8) tcs.push(['混乱', best.t]);
        if (tacticOk(b, u, '鼓舞') && live(b, u.side).some(x => x.morale < 55)) tcs.push(['鼓舞', null]);
      }
      if (tcs.length) { const [id, t] = tcs[0]; ev.push(...tactic(b, u, id, t)); return ev; }
      // 一騎討ち
      if (u.b.id && u.b.bu >= 80 && duelOk(b, u) && Math.random() < 0.25) {
        const t = foes(b, u).find(x => dist(u, x) === 1 && x.b.id && !b.duelUsed.has(x.b.id) && !x.hidden);
        if (t) { if (humanSide && t.side === humanSide) { ev.push({ t: 'duelReq', unit: u, target: t }); return ev; } if (duelAccept(b, u, t)) { ev.push(...duelAuto(b, u, t).ev); return ev; } ev.push(...declined(b, t)); }
      }
      const now = best.t === 'castle' ? best.t : (best.t.alive && dist(u, best.t) <= rangeOf(u) ? best.t : null);
      if (now) ev.push(...attack(b, u, now)); else u.acted = true;
      return ev;
    }
    // 近づく
    let goal = u.side === 'A' ? (b.wall > 0 ? b.castle : b.castle) : fs.slice().sort((x, y) => dist(u, x) - dist(u, y))[0];
    if (u.side === 'A') { const near = fs.slice().sort((x, y) => dist(u, x) - dist(u, y))[0]; if (near && dist(u, near) < dist(u, b.castle) - 1) goal = near; }
    let bc = null; rch.forEach((cost, k) => { const r = Math.floor(k / C), c = k % C, d = dist({ r, c }, goal); if (!bc || d < bc.d || (d === bc.d && cost < bc.cost)) bc = { r, c, d, cost }; });
    if (bc) ev.push(...move(b, u, bc.r, bc.c));
    u.acted = true; return ev;
  }
  // 最後まで自動で進める（すぐ決着）
  function runAll(b) {
    let guard = 0; while (!b.over && guard++ < 400) {
      const side = b.phase; let ev; do { ev = aiStep(b, side, null); } while (ev && !b.over);
      if (b.over) break; endPhase(b);
    }
    return b;
  }

  // ---------- 結果（自動計算と同じ形に） ----------
  function result(b, retreat) {
    const conv = u => ({ b: u.b, type: u.type, n: u.n, n0: u.n0, food: u.food, alive: u.alive, routed: u.routed, fate: u.fate });
    const notes = b.notes.slice(); if (retreat) notes.push('退却した');
    return { win: !retreat && b.winner === 'A', days: Math.min(b.day, MAXDAY), A: b.units.filter(u => u.side === 'A').map(conv), D: b.units.filter(u => u.side === 'D').map(conv), wall: b.wall, notes, retreat: !!retreat };
  }
  return { R, C, MAXDAY, TACTICS, PICKS, create, reach, targetsFrom, move, attack, tactic, tacticOk, tTargets, duelOk, duelNew, duelRound, duelWinner, duelFinish, duelAccept, declined, duelAuto, aiPick, endPhase, aiStep, runAll, result, check, unitAt, terr, live, foes, rating, rangeOf, mpOf, dist, hash };
})();
