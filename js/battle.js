// 天下布武伝 合戦の自動計算（第3段階）。戦場のマス目での合戦は第4段階で作る。
'use strict';
const Battle = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const NOBU = 'oda_nobunaga';
  const mkCommander = b => b || { id: null, name: '守将なし', lead: 40, bu: 40, chi: 40, heishu: null };

  // 兵種ごとの兵数を、武将の数に合わせて最大5部隊にまとめる
  function formDefenders(tb, vassals) {
    const types = Object.entries(tb).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    const cmds = vassals.slice().sort((a, b) => (b.lead + b.bu) - (a.lead + a.bu)).slice(0, 5);
    const slots = Math.max(1, Math.min(cmds.length || 1, 5, types.length || 1));
    const units = types.slice(0, slots).map(([type, n]) => ({ type, n }));
    types.slice(slots).forEach(([, n]) => { units[0].n += n; }); // 余りは最大の隊にまとめる
    if (!units.length) units.push({ type: '足軽', n: 0 });
    return units.map((u, i) => ({ b: mkCommander(cmds[i]), type: u.type, n: u.n, food: 99999 }));
  }

  function prep(u, train, morale) {
    return { b: u.b, type: u.type, n: u.n, n0: u.n, food: u.food, train, morale: morale, alive: true, routed: false, dead: false };
  }
  const commFactor = b => 0.55 + 0.45 * (b.lead * 0.6 + b.bu * 0.4) / 100;
  const moraleFactor = m => 0.6 + 0.5 * Math.max(0, m) / 100;
  const trainFactor = t => 0.65 + 0.5 * t / 100;

  // 攻撃側 a、守備側 d（各 {units:[{b,type,n,food}], train, morale}）、環境 env {wall, coastal}
  function simulate(a, d, env) {
    const A = a.units.map(u => prep(u, a.train, a.morale)), D = d.units.map(u => prep(u, d.train, d.morale));
    const notes = []; let wall = env.wall, days = 0;
    const need = u => u.n0 * 0.5;
    const foodF = u => { const nd = need(u); return nd <= 0 ? 1 : 0.6 + 0.4 * Math.min(1, u.food / nd); };
    const rating = (u, vs) => {
      let r = u.n * matchOf(u.type, vs.type) * commFactor(u.b) * trainFactor(u.train) * moraleFactor(u.morale) * foodF(u);
      if (u.b.heishu === u.type) r *= 1.12;                         // 得意な兵種
      if (u.type === '水軍') r *= env.coastal ? 1.3 : 0.9;
      return r;
    };
    const pick = list => { const al = list.filter(u => u.alive); if (!al.length) return null; const t = al.reduce((s, u) => s + u.n, 0); let r = Math.random() * t; for (const u of al) { r -= u.n; if (r <= 0) return u; } return al[al.length - 1]; };
    const down = (u, side, who) => { u.alive = false; u.routed = true; };
    while (days < 10) {
      days++;
      const hits = [];
      A.filter(u => u.alive).forEach(u => { const t = pick(D); if (t) hits.push([t, rating(u, t) * 0.05 * rnd(0.9, 1.1) / (1 + wall / 200), 'A']); }); // 城の守りで、守る側の受ける被害が減る
      D.filter(u => u.alive).forEach(u => { const t = pick(A); if (t) hits.push([t, rating(u, t) * 0.05 * rnd(0.9, 1.1), 'D']); });
      const wallHit = A.filter(u => u.alive).reduce((s, u) => s + u.n, 0);
      wall = Math.max(0, wall - Math.round(wallHit / 600));
      hits.forEach(([t, dmg]) => {
        const loss = Math.min(t.n, Math.round(dmg));
        t.n -= loss; t.morale -= (loss / Math.max(1, t.n0)) * 120 + 1.5;
      });
      [A, D].forEach(side => side.forEach(u => { if (u.alive && (u.n <= 0 || u.morale <= 0)) down(u); }));
      if (!A.some(u => u.alive) || !D.some(u => u.alive) || !D[0].alive) break; // 全滅、または守りの大将が崩れた
    }
    const aAlive = A.some(u => u.alive), dChief = D[0].alive, dAlive = D.some(u => u.alive);
    const win = aAlive && (!dAlive || !dChief);
    if (win && !dAlive) notes.push('守りの軍は総崩れとなった');
    else if (win) notes.push('守りの大将が崩れ、城は落ちた');
    else if (!aAlive) notes.push('攻め手は総崩れとなった');
    else notes.push('十日たっても城は落ちず、攻め手は引き上げた');
    // 敗走した隊の生き残りは、半分が散る
    [A, D].forEach(side => side.forEach(u => { if (u.routed) u.n = Math.round(u.n * 0.5); }));
    return { win, days, A, D, wall, notes };
  }

  // 武将の運命（討死・捕虜・無事）。信長は討死しない
  function fate(b, lostSide) {
    if (!b || !b.id) return 'ok';
    const r = Math.random();
    if (lostSide) {
      if (b.id === NOBU) return r < 0.2 ? 'captive' : 'ok';
      if (b.custom && !CFG.customDeath) return r < 0.3 ? 'captive' : 'ok'; // 自作武将の討死設定は第6・8段階で扱う
      return r < 0.18 ? 'dead' : r < 0.45 ? 'captive' : 'ok';
    }
    return 'ok';
  }
  return { simulate, formDefenders, fate };
})();
