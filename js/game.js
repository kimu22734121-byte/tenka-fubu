// 天下布武伝 ゲームの進行（国の状態・内政の命令・ターン進行）
// 画面には触らない。main.js が呼び出して結果を表示する。
'use strict';
const Game = (() => {
  const SEASONS = ['春', '夏', '秋', '冬'];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const fmt = n => Math.round(n).toLocaleString();

  // 内政の命令。power=担当武将の能力から決まる値(0〜100)、cost=その国から引かれる
  const DOMESTIC = [
    { id: 'kaikon', name: '開墾', icon: '耕', cost: { gold: 200 }, stat: '政治', power: b => b.sei,
      desc: '田畑を切り開き、石高を増やす。' },
    { id: 'shogyo', name: '商業', icon: '商', cost: { gold: 200 }, stat: '政治・魅力', power: b => (b.sei + b.mi) / 2,
      desc: '町と市を栄えさせ、金の収入を増やす。' },
    { id: 'chisui', name: '治水', icon: '水', cost: { gold: 150 }, stat: '政治', power: b => b.sei,
      desc: '堤を築き、嵐や洪水の被害を減らす。' },
    { id: 'hodokoshi', name: '施し', icon: '恵', cost: { food: 600 }, stat: '魅力', power: b => b.mi,
      desc: '兵糧を配って、民の心（民忠）を上げる。' },
    { id: 'chikujo', name: '築城', icon: '城', cost: { gold: 300 }, stat: '政治・統率', power: b => (b.sei + b.lead) / 2,
      desc: '石垣と櫓を整え、城壁を強くする。' },
  ];
  const CMD_BY_ID = Object.fromEntries(DOMESTIC.map(c => [c.id, c]));

  // 命令の効果（r=乱数の掛け率。予想のときは1）
  const EFFECT = {
    kaikon: (p, pw, r) => { const room = p.kokuMax - p.koku; const v = Math.min(room, Math.round(p.koku * (0.006 + pw / 100 * 0.012) * r)); return { key: 'koku', v, text: v > 0 ? `石高 +${fmt(v)}` : '石高は限界まで開けている' }; },
    shogyo: (p, pw, r) => { const v = Math.min(100 - p.comm, Math.round((2 + pw / 100 * 5) * r)); return { key: 'comm', v, text: v > 0 ? `商業 +${v}` : '商業は最高まで栄えている' }; },
    chisui: (p, pw, r) => { const v = Math.min(100 - p.flood, Math.round((3 + pw / 100 * 8) * r)); return { key: 'flood', v, text: v > 0 ? `治水 +${v}` : '治水は万全' }; },
    hodokoshi: (p, pw, r) => { const v = Math.min(100 - p.loyalty, Math.round((3 + pw / 100 * 8) * r)); return { key: 'loyalty', v, text: v > 0 ? `民忠 +${v}` : '民忠は最高' }; },
    chikujo: (p, pw, r) => { const v = Math.min(100 - p.wall, Math.round((3 + pw / 100 * 8) * r)); return { key: 'wall', v, text: v > 0 ? `城壁 +${v}` : '城壁は最高' }; },
  };

  const state = { year: 0, season: 0, player: null, owners: {}, prov: {}, acted: new Set(), turn: 0 };

  function init(scenario, player) {
    state.year = scenario.year; state.season = 0; state.player = player || null; state.turn = 0; state.acted = new Set();
    state.owners = {};
    Object.entries(scenario.owners).forEach(([did, provs]) => provs.forEach(pid => state.owners[pid] = did));
    state.prov = {};
    PROVINCES.forEach(p => {
      state.prov[p.id] = {
        koku: p.koku, kokuMax: Math.round(p.koku * 1.8), gold: p.gold, food: p.food, troops: p.troops, loyalty: p.loyalty,
        wall: p.castle.wall, comm: clamp(20 + Math.round(p.gold / 40), 20, 80), flood: 15 + (p.elev || 1) * 4,
      };
    });
    return state;
  }

  const ownerOf = pid => state.owners[pid] || null;
  const ownedBy = did => PROVINCES.filter(p => state.owners[p.id] === did);
  // その国で、命令を出せる家臣（その国の持ち主に仕える武将）
  const vassals = pid => BUSHO.filter(b => b.status === '仕官中' && b.prov === pid && b.daimyo && b.daimyo === state.owners[pid]);
  const canAct = b => !state.acted.has(b.id);
  const idleCount = did => ownedBy(did).reduce((n, p) => n + vassals(p.id).filter(canAct).length, 0);
  const totals = did => {
    const ps = ownedBy(did).map(p => state.prov[p.id]);
    return { n: ps.length, gold: ps.reduce((s, p) => s + p.gold, 0), food: ps.reduce((s, p) => s + p.food, 0), troops: ps.reduce((s, p) => s + p.troops, 0) };
  };

  const affordable = (c, p) => Object.entries(c.cost).every(([k, v]) => p[k] >= v);
  function preview(cmdId, pid, b) { const c = CMD_BY_ID[cmdId]; return EFFECT[cmdId](state.prov[pid], c.power(b), 1); }

  // 命令を実行。結果 { ok, msg }
  function doCommand(cmdId, pid, bid, quiet) {
    const c = CMD_BY_ID[cmdId], p = state.prov[pid], b = BUSHO.find(x => x.id === bid);
    if (!c || !p || !b) return { ok: false, msg: '命令できません' };
    if (state.acted.has(bid)) return { ok: false, msg: `${b.name}は、すでに命令を出している` };
    if (!affordable(c, p)) return { ok: false, msg: `${Object.keys(c.cost)[0] === 'gold' ? '金' : '兵糧'}が足りない` };
    const e = EFFECT[cmdId](p, c.power(b), rnd(0.85, 1.2));
    Object.entries(c.cost).forEach(([k, v]) => p[k] -= v);
    p[e.key] += e.v;
    state.acted.add(bid);
    return { ok: true, msg: `${b.name}が${c.name}をおこなった。${e.text}` };
  }

  // 敵の大名の内政（簡単な自動）
  function aiDomestic(did) {
    ownedBy(did).forEach(prov => {
      const p = state.prov[prov.id];
      vassals(prov.id).forEach(b => {
        if (!canAct(b)) return;
        const opts = DOMESTIC.filter(c => affordable(c, p)).map(c => {
          let w = 1;
          if (c.id === 'hodokoshi') w = p.loyalty < 50 ? 6 : p.loyalty < 70 ? 1.5 : 0.2;
          if (c.id === 'kaikon') w = 2.5; if (c.id === 'shogyo') w = 2;
          if (c.id === 'chikujo') w = p.wall < 60 ? 1.2 : 0.3;
          if (p.gold < 500 && c.cost.gold) w *= 0.3; // 蓄えを残す
          return { c, w };
        });
        const total = opts.reduce((s, o) => s + o.w, 0); if (!total) return;
        let r = Math.random() * total, pick = opts[0].c;
        for (const o of opts) { r -= o.w; if (r <= 0) { pick = o.c; break; } }
        doCommand(pick.id, prov.id, b.id, true);
      });
    });
  }

  // 季節の処理。プレイヤーに関する出来事の文を返す
  function seasonTick(lines) {
    const s = state.season, me = state.player;
    const mine = pid => state.owners[pid] === me;
    const before = me ? totals(me) : null;
    const note = (pid, text) => { if (mine(pid)) lines.push({ kind: 'event', text }); };
    PROVINCES.forEach(pr => {
      const o = state.owners[pr.id]; if (!o) return;
      const p = state.prov[pr.id];
      // 兵の維持（兵糧）
      const upkeep = Math.round(p.troops * 0.45);
      p.food -= upkeep;
      if (p.food < 0) { p.food = 0; p.troops = Math.round(p.troops * 0.96); p.loyalty = clamp(p.loyalty - 3, 0, 100); note(pr.id, `${pr.name}：兵糧が尽き、兵が逃げ出した`); }
      // 収入
      const mood = p.loyalty < 30 ? 0.7 : p.loyalty < 50 ? 0.9 : 1;
      if (s === 1 || s === 3) p.gold += Math.round((p.koku / 10000 * (5 + p.comm / 5) + 150) * mood);
      if (s === 2) p.food += Math.round(p.koku * 0.012 * mood);
      // 兵と民
      p.troops += Math.round(p.troops * 0.01 * (p.loyalty / 100));
      p.loyalty = clamp(p.loyalty - 1, 10, 100);
      // 災害（夏・秋の嵐）
      if ((s === 1 || s === 2) && Math.random() < 0.12) {
        const dmg = clamp(1 - p.flood / 110, 0.15, 1);
        const lostFood = Math.round(p.food * 0.18 * dmg), lostKoku = Math.round(p.koku * 0.02 * dmg);
        p.food -= lostFood; p.koku -= lostKoku; p.loyalty = clamp(p.loyalty - Math.round(5 * dmg), 0, 100);
        note(pr.id, `${pr.name}：嵐で田畑が荒れた（兵糧 −${fmt(lostFood)}、石高 −${fmt(lostKoku)}${p.flood >= 60 ? '。治水のおかげで被害は軽かった' : ''}）`);
      }
    });
    // 武将の寿命
    BUSHO.forEach(b => {
      if (b.status === '死亡' || b.id === 'oda_nobunaga') return; // 信長の最期は歴史イベントで扱う（第8段階）
      if (state.year >= b.died && Math.random() < (state.year > b.died + 2 ? 1 : 0.3)) {
        b.status = '死亡';
        const o = b.daimyo && DAIMYO_BY_ID[b.daimyo];
        if (me && b.daimyo === me) lines.push({ kind: 'death', text: `${b.name}が世を去った（${state.year - b.born}歳）` });
        else if (o && b.daimyo !== me && (b.lead + b.bu + b.chi + b.sei + b.mi) >= 400) lines.push({ kind: 'news', text: `${o.name}家の${b.name}が世を去った` });
        b.daimyo = null;
      }
    });
    const after = me ? totals(me) : null;
    return before && after ? { gold: after.gold - before.gold, food: after.food - before.food } : null;
  }

  // ターン終了。報告 { year, season, lines, delta, newYear } を返す
  function endTurn() {
    const lines = [];
    Object.keys(DAIMYO_BY_ID).forEach(did => { if (did !== state.player) aiDomestic(did); });
    state.acted = new Set();
    state.turn++;
    state.season = (state.season + 1) % 4;
    let newYear = false;
    if (state.season === 0) {
      state.year++; newYear = true;
      BUSHO.forEach(b => { // 年を取ると、統率・武勇がわずかに落ちる
        if (b.status === '死亡' || b.custom) return;
        if (state.year - b.born >= 55 && Math.random() < 0.5) { b.lead = Math.max(1, b.lead - 1); if (Math.random() < 0.6) b.bu = Math.max(1, b.bu - 1); }
      });
    }
    const delta = seasonTick(lines); // 新しい季節に入ったときの収入・収穫・災害・寿命
    const left = state.player ? ownedBy(state.player).length : 1;
    const result = left === 0 ? 'lose' : left === PROVINCES.length ? 'win' : null;
    return { year: state.year, season: state.season, lines, delta, newYear, result };
  }

  return { SEASONS, DOMESTIC, CMD_BY_ID, state, init, ownerOf, ownedBy, vassals, canAct, idleCount, totals, affordable, preview, doCommand, endTurn, fmt };
})();
