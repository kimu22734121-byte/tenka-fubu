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

  const state = { year: 0, season: 0, player: null, owners: {}, prov: {}, acted: new Set(), turn: 0, pending: [] };

  const sumTb = tb => Object.values(tb).reduce((s, n) => s + n, 0);
  const syncTroops = p => { p.troops = sumTb(p.tb); };
  const scaleTb = (p, f) => { Object.keys(p.tb).forEach(t => p.tb[t] = Math.round(p.tb[t] * f)); syncTroops(p); };
  const troopCap = p => Math.round(p.koku / 10000 * 120) + 500;
  // はじめの兵の内訳（いる武将の得意な兵種に寄せる）
  function initTb(pr, owners) {
    const w = { '足軽': .45, '槍足軽': .2, '弓足軽': .12, '騎馬': .1, '鉄砲': 0, '水軍': 0 };
    if (scenarioYear >= 1543) w['鉄砲'] = .08; if (pr.coastal) w['水軍'] = .06;
    BUSHO.filter(b => b.prov === pr.id && b.daimyo && (w[b.heishu] > 0 || w[b.heishu] === 0)).forEach(b => { if (b.heishu !== '水軍' || pr.coastal) w[b.heishu] += .12; });
    const tot = Object.values(w).reduce((s, v) => s + v, 0), tb = {};
    Object.keys(w).forEach(t => tb[t] = Math.round(pr.troops * w[t] / tot / 10) * 10);
    return tb;
  }
  let scenarioYear = 1560;

  function init(scenario, player) {
    scenarioYear = scenario.year;
    state.year = scenario.year; state.season = 0; state.player = player || null; state.turn = 0; state.acted = new Set(); state.pending = [];
    state.owners = {};
    Object.entries(scenario.owners).forEach(([did, provs]) => provs.forEach(pid => state.owners[pid] = did));
    state.prov = {};
    PROVINCES.forEach(p => {
      state.prov[p.id] = {
        koku: p.koku, kokuMax: Math.round(p.koku * 1.8), gold: p.gold, food: p.food, troops: p.troops, loyalty: p.loyalty,
        wall: p.castle.wall, comm: clamp(20 + Math.round(p.gold / 40), 20, 80), flood: 15 + (p.elev || 1) * 4,
        tb: initTb(p, scenario.owners), train: 40 + (p.id.charCodeAt(0) + p.id.charCodeAt(1)) % 15, goods: { '馬': 0, '鉄砲': 0 },
      };
      const q = state.prov[p.id]; q.troops = sumTb(q.tb); q.morale = clamp(Math.round(55 + (p.loyalty - 60) / 4), 40, 75);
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
      const upkeep = Math.round(p.troops * 0.3);
      p.food -= upkeep;
      if (p.food < 0) { p.food = 0; scaleTb(p, 0.96); p.loyalty = clamp(p.loyalty - 3, 0, 100); p.morale = clamp(p.morale - 10, 0, 100); note(pr.id, `${pr.name}：兵糧が尽き、兵が逃げ出した`); }
      // 収入
      const mood = p.loyalty < 30 ? 0.7 : p.loyalty < 50 ? 0.9 : 1;
      if (s === 1 || s === 3) p.gold += Math.round((p.koku / 10000 * (5 + p.comm / 5) + 150) * mood);
      if (s === 2) p.food += Math.round(p.koku * 0.012 * mood);
      // 兵と民
      scaleTb(p, 1 + 0.012 * p.loyalty / 100);
      p.loyalty = clamp(p.loyalty - 1, 10, 100);
      p.morale = clamp(Math.round(p.morale + (60 - p.morale) * 0.15), 0, 100); p.train = Math.max(20, p.train - 1);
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


  // ================= 軍事（第3段階） =================
  const SIZES = [500, 1000, 2000];
  const cmdUsed = (bid) => state.acted.has(bid);
  const need = (p, b) => { if (!p || !b) return '命令できません'; if (cmdUsed(b.id)) return `${b.name}は、すでに命令を出している`; return null; };
  const heishuAllowed = (h, pid) => heishuOk(h, state.year, PROVINCE_BY_ID[pid].coastal);

  // 徴兵：兵種と人数（500・1000・2000）
  // 隣り合う自国どうしで金・兵糧を送る（命令は消費しない）
  function transfer(from, to, kind, n) {
    const a = state.prov[from], b = state.prov[to];
    if (!a || !b || from === to) return { ok: false, msg: '送れない' };
    if (state.owners[from] !== state.player || state.owners[to] !== state.player) return { ok: false, msg: '自国どうしでないと送れない' };
    if (!PROVINCE_BY_ID[from].neighbors.includes(to)) return { ok: false, msg: '隣り合う国でないと送れない' };
    n = Math.min(n, Math.floor(a[kind])); if (n <= 0) return { ok: false, msg: `${PROVINCE_BY_ID[from].name}に送れる${kind === 'gold' ? '金' : '兵糧'}がない` };
    a[kind] -= n; b[kind] += n;
    return { ok: true, msg: `${PROVINCE_BY_ID[from].name}から${PROVINCE_BY_ID[to].name}へ、${kind === 'gold' ? '金' : '兵糧'}${fmt(n)}を送った` };
  }
  function draft(pid, bid, type, n) {
    const p = state.prov[pid], b = BUSHO.find(x => x.id === bid), h = HEISHU_BY_ID[type], e = need(p, b); if (e) return { ok: false, msg: e };
    if (!h || !heishuAllowed(h, pid)) return { ok: false, msg: `${type}は、この国では集められない` };
    const room = troopCap(p) - p.troops; if (room <= 0) return { ok: false, msg: 'この国の民には、これ以上の兵を出す余裕がない' };
    n = Math.min(n, room);
    if (h.needs) { const have = p.goods[h.needs]; if (have <= 0) return { ok: false, msg: `${h.needs}がない。買い入れが要る（武器購入）` }; n = Math.min(n, have); }
    const gold = Math.ceil(n * h.gold), food = Math.ceil(n * h.food);
    if (p.gold < gold) return { ok: false, msg: `金が足りない（${fmt(gold)}必要）` };
    if (p.food < food) return { ok: false, msg: `兵糧が足りない（${fmt(food)}必要）` };
    p.gold -= gold; p.food -= food; if (h.needs) p.goods[h.needs] -= n;
    p.train = Math.round((p.train * p.troops + 20 * n) / (p.troops + n)); // 新兵は未熟
    p.tb[type] += n; syncTroops(p);
    const unrest = Math.max(1, Math.round(n / (p.koku / 10000 * 35))); p.loyalty = clamp(p.loyalty - unrest, 0, 100);
    state.acted.add(bid);
    return { ok: true, msg: `${b.name}が${type}${fmt(n)}人を集めた（金 −${fmt(gold)}、兵糧 −${fmt(food)}、民忠 −${unrest}）` };
  }
  // 訓練
  function train(pid, bid) {
    const p = state.prov[pid], b = BUSHO.find(x => x.id === bid), e = need(p, b); if (e) return { ok: false, msg: e };
    if (p.train >= 100) return { ok: false, msg: '訓練は十分に行き届いている' };
    if (p.gold < 80 || p.food < 150) return { ok: false, msg: '金80・兵糧150が必要' };
    const v = Math.min(100 - p.train, Math.round((4 + b.lead * 0.08) * rnd(0.9, 1.15)));
    p.gold -= 80; p.food -= 150; p.train += v; p.morale = clamp(p.morale + 3, 0, 100); state.acted.add(bid);
    return { ok: true, msg: `${b.name}が兵を鍛えた（訓練度 +${v}、士気 +3）` };
  }
  // 武器購入（馬・鉄砲）
  function buy(pid, bid, goodId, n) {
    const p = state.prov[pid], b = BUSHO.find(x => x.id === bid), g = GOODS.find(x => x.id === goodId), e = need(p, b); if (e) return { ok: false, msg: e };
    if (!g) return { ok: false, msg: '買えない品' };
    if (g.since && state.year < g.since) return { ok: false, msg: `${g.name}は、まだ日本に伝わっていない（${g.since}年から）` };
    const gold = g.price * n; if (p.gold < gold) return { ok: false, msg: `金が足りない（${fmt(gold)}必要）` };
    p.gold -= gold; p.goods[g.id] += n; state.acted.add(bid);
    return { ok: true, msg: `${b.name}が${g.name}を${fmt(n)}${g.unit}買い入れた（金 −${fmt(gold)}）` };
  }

  // 武将の運命を反映
  const nearestOwned = (did, from) => { const p = PROVINCE_BY_ID[from]; return p.neighbors.find(n => state.owners[n] === did) || (PROVINCES.find(x => state.owners[x.id] === did && x.id !== from) || {}).id || null; };
  function applyFate(b, f, captor, from, rep) {
    const name = b.name;
    if (f === 'dead') { b.status = '死亡'; b.daimyo = null; rep.dead.push(name); }
    else if (f === 'captive') { if (captor) { b.orig = b.daimyo; b.status = '捕虜'; b.daimyo = captor; b.prov = holdPid || b.prov; b.tries = 0; rep.captured.push(name); if (rep.capIds) rep.capIds.push(b.id); } else { b.status = '浪人'; b.daimyo = null; } }
  }
  let holdPid = null;
  // ---------- 捕虜 ----------
  const protectedB = b => b.id === 'oda_nobunaga' || b.custom;
  const captivesOf = did => BUSHO.filter(b => b.status === '捕虜' && b.daimyo === did);
  const leaderMi = did => Math.max(40, ...BUSHO.filter(b => b.status === '仕官中' && b.daimyo === did).map(b => b.mi));
  // 登用に応じる確率（忠誠が高い武将ほど応じにくい。魅力の高い主君、野心のある武将、主家が滅びた武将は応じやすい）
  function recruitChance(b, did) {
    const homeAlive = b.orig && ownedBy(b.orig).length > 0;
    let c = 0.88 - (b.loyalty || 70) / 115 + (leaderMi(did) - 55) / 160 + ({ '高': 0.15, '中': 0.05, '低': 0 }[b.ambition] || 0) + (homeAlive ? 0 : 0.35) - (b.tries || 0) * 0.1;
    return clamp(c, 0.03, 0.95);
  }
  function backHome(b, did, held) { const to = did && nearestOwned(did, held || b.prov); if (to) { b.status = '仕官中'; b.daimyo = did; b.prov = to; } else { b.status = '浪人'; b.daimyo = null; } }
  function recruitCaptive(bid) {
    const me = state.player, b = BUSHO.find(x => x.id === bid); if (!b || b.status !== '捕虜' || b.daimyo !== me) return { ok: false, msg: '登用できない' };
    const c = recruitChance(b, me);
    if (Math.random() < c) { const orig = b.orig; backHome(b, me, b.prov); b.loyalty = clamp(55 + Math.round((leaderMi(me) - 60) / 4), 40, 80); b.orig = null; return { ok: true, msg: `${b.name}が登用に応じた！ 家臣に加わった（${PROVINCE_BY_ID[b.prov].name}）` }; }
    b.tries = (b.tries || 0) + 1; return { ok: false, msg: `${b.name}は「たとえ首を刎ねられようとも、二君にはつかえぬ」と断った（次は応じにくくなる）` };
  }
  function releaseCaptive(bid) {
    const me = state.player, b = BUSHO.find(x => x.id === bid); if (!b || b.status !== '捕虜' || b.daimyo !== me) return { ok: false, msg: '解放できない' };
    const o = b.orig; backHome(b, o, b.prov); b.orig = null; return { ok: true, msg: `${b.name}を解放した。${b.status === '仕官中' ? DAIMYO_BY_ID[b.daimyo].name + '家へ帰っていった' : '浪人となって去った'}` };
  }
  function executeCaptive(bid) {
    const me = state.player, b = BUSHO.find(x => x.id === bid); if (!b || b.status !== '捕虜' || b.daimyo !== me) return { ok: false, msg: '処断できない' };
    if (protectedB(b)) return { ok: false, msg: `${b.name}は、天下に名の知れた者。討つことはできない` };
    b.status = '死亡'; b.daimyo = null; b.orig = null; return { ok: true, msg: `${b.name}を処断した` };
  }
  // 敵の大名が持つ捕虜は、毎季節に自動で片づける
  function aiCaptives(lines) {
    const me = state.player;
    BUSHO.filter(b => b.status === '捕虜' && b.daimyo && b.daimyo !== me).forEach(b => {
      const did = b.daimyo, mine = b.orig === me, dn = DAIMYO_BY_ID[did].name;
      if (!ownedBy(did).length) { backHome(b, b.orig, b.prov); b.orig = null; return; }
      if (Math.random() < recruitChance(b, did) * 0.6) { backHome(b, did, b.prov); b.orig = null; b.loyalty = 55; if (mine) lines.push({ kind: 'news', text: `捕らわれていた${b.name}が${dn}家に仕えた` }); return; }
      const r = Math.random();
      if (r < 0.5 || protectedB(b)) { const o = b.orig; backHome(b, o, b.prov); b.orig = null; if (mine) lines.push({ kind: 'news', text: b.status === '仕官中' ? `${b.name}が${dn}家から解放され、戻ってきた！` : `${b.name}が解放されたが、行方知れずとなった` }); }
      else { b.status = '死亡'; b.daimyo = null; b.orig = null; if (mine) lines.push({ kind: 'death', text: `${b.name}が${dn}家に処刑された` }); }
    });
  }
  function flee(b, did, from, rep) {
    const to = did && nearestOwned(did, from);
    if (to) { b.prov = to; rep.fled.push(b.name); } else { b.status = '浪人'; b.daimyo = null; }
  }

  // 出兵の準備：兵と兵糧を国から出し、合戦の情報(ctx)を作る
  function startBattle(did, fromPid, toPid, units) {
    const from = state.prov[fromPid], to = state.prov[toPid];
    const defDid = state.owners[toPid] || null;
    units.forEach(u => { u.food = Math.round(u.n * 0.6); from.tb[u.type] -= u.n; from.food -= u.food; state.acted.add(u.b.id); });
    syncTroops(from);
    const dVass = defDid ? vassals(toPid) : [];
    const D = { units: Battle.formDefenders(to.tb, dVass), train: to.train, morale: to.morale };
    return { did, fromPid, toPid, defDid, dVass, units, A: { units, train: from.train, morale: from.morale, did }, D: Object.assign(D, { did: defDid }),
      wall: to.wall, coastal: PROVINCE_BY_ID[toPid].coastal, pr: PROVINCE_BY_ID[toPid] };
  }
  // 合戦の結果を反映して報告を作る
  function finishBattle(ctx, res) {
    const { did, fromPid, toPid, defDid, dVass } = ctx;
    holdPid = toPid; const from = state.prov[fromPid], to = state.prov[toPid];
    const rep = { capIds: [], win: res.win, days: res.days, from: fromPid, to: toPid, attacker: did, defender: defDid, notes: res.notes.slice(), dead: [], captured: [], fled: [], taken: false, retreat: !!res.retreat,
      a: res.A.map(u => ({ name: u.b.name, type: u.type, n0: u.n0, n: u.n })), d: res.D.map(u => ({ name: u.b.name, type: u.type, n0: u.n0, n: u.n })) };
    rep.aLost = res.A.reduce((s, u) => s + u.n0 - u.n, 0); rep.dLost = res.D.reduce((s, u) => s + u.n0 - u.n, 0);
    // 攻め手の武将
    res.A.forEach(u => { if (!u.b.id) return; applyFate(u.b, res.retreat ? 'ok' : (u.fate || Battle.fate(u.b, !res.win)), defDid, fromPid, rep); });
    if (res.win) {
      const inBattle = new Set(res.D.map(u => u.b.id));
      res.D.forEach(u => { if (u.b.id) { const f = u.fate || Battle.fate(u.b, true); if (f === 'ok') flee(u.b, defDid, toPid, rep); else applyFate(u.b, f, did, toPid, rep); } });
      dVass.filter(b => !inBattle.has(b.id) && b.status === '仕官中').forEach(b => { if (Math.random() < 0.3) applyFate(b, 'captive', did, toPid, rep); else flee(b, defDid, toPid, rep); });
      to.koku = Math.round(to.koku * 0.9); to.gold = Math.round(to.gold * 0.5); to.food = Math.round(to.food * 0.5);
      to.comm = Math.round(to.comm * 0.7); to.loyalty = 35; to.wall = Math.max(10, Math.round(res.wall * 0.5)); to.train = from.train; to.morale = 50;
      to.tb = { '足軽': 0, '槍足軽': 0, '弓足軽': 0, '騎馬': 0, '鉄砲': 0, '水軍': 0 };
      res.A.forEach(u => { to.tb[u.type] += u.n; to.food += Math.round(u.food * (u.n / Math.max(1, u.n0))); });
      syncTroops(to); to.goods = { '馬': 0, '鉄砲': 0 };
      res.A.forEach(u => { if (u.b.id && u.b.status === '仕官中') u.b.prov = toPid; });
      state.owners[toPid] = did; rep.taken = true;
      from.morale = clamp(from.morale + 3, 0, 100);
      if (defDid) eliminate(defDid, toPid, rep);
    } else {
      const k = res.retreat ? 0.92 : 1; // 退却のときは追撃で少し減る
      res.A.forEach(u => { const n = Math.round(u.n * k); rep.aLost += u.n - n; from.tb[u.type] += n; from.food += Math.round(u.food * (u.n / Math.max(1, u.n0))); });
      syncTroops(from); from.morale = clamp(from.morale - 8, 0, 100);
      const t0 = res.D.reduce((s, u) => s + u.n0, 0), t1 = res.D.reduce((s, u) => s + u.n, 0);
      scaleTb(to, t0 ? t1 / t0 : 1); to.morale = clamp(to.morale + 5, 0, 100); to.wall = Math.max(5, res.wall);
    }
    return rep;
  }
  // 自動計算で決着（すばやく）
  function launch(did, fromPid, toPid, units) {
    const ctx = startBattle(did, fromPid, toPid, units);
    const res = Battle.simulate({ units: ctx.A.units, train: ctx.A.train, morale: ctx.A.morale }, ctx.D, { wall: ctx.wall, coastal: ctx.coastal });
    return finishBattle(ctx, res);
  }
  // 領国を失った大名の後始末
  function eliminate(did, lostPid, rep) {
    const d = DAIMYO_BY_ID[did], left = ownedBy(did);
    if (left.length) { if (d.capital === lostPid) d.capital = left[0].id; return; }
    rep.fallen = d.name; captivesOf(did).forEach(b => { backHome(b, b.orig, lostPid); b.orig = null; });
    BUSHO.forEach(b => { if (b.daimyo === did && b.status === '仕官中') { b.status = '浪人'; b.daimyo = null; } });
  }
  // プレイヤー用の出兵。list=[{bid,type,n}]
  function march(fromPid, toPid, list, manual) {
    const me = state.player, from = state.prov[fromPid], fp = PROVINCE_BY_ID[fromPid];
    if (state.owners[fromPid] !== me) return { ok: false, msg: '自分の国ではない' };
    if (!fp.neighbors.includes(toPid) || state.owners[toPid] === me) return { ok: false, msg: 'そこへは出兵できない' };
    if (!list.length || list.length > 5) return { ok: false, msg: '部隊は1〜5つ' };
    const used = {}, ids = new Set(), units = []; let food = 0;
    for (const u of list) {
      const b = BUSHO.find(x => x.id === u.bid); if (!b || b.prov !== fromPid || b.daimyo !== me || b.status !== '仕官中' || !canAct(b) || ids.has(b.id)) return { ok: false, msg: '大将にできない武将がいる' };
      ids.add(b.id); if (!(u.n > 0)) return { ok: false, msg: '兵数を決めてください' };
      used[u.type] = (used[u.type] || 0) + u.n; if (used[u.type] > from.tb[u.type]) return { ok: false, msg: `${u.type}が足りない` };
      food += Math.round(u.n * 0.6); units.push({ b, type: u.type, n: u.n });
    }
    if (food > from.food) return { ok: false, msg: `兵糧が足りない（${fmt(food)}必要）` };
    if (manual) return { ok: true, ctx: startBattle(me, fromPid, toPid, units) };
    return { ok: true, rep: launch(me, fromPid, toPid, units) };
  }

  // 敵の大名の軍事：兵を集め、弱い隣国を攻める
  function aiMilitary(did, lines) {
    const own = ownedBy(did); let attacked = false;
    own.forEach(pr => {
      const p = state.prov[pr.id];
      if (p.gold > 700 && p.food > p.troops * 1.2 && p.troops < Math.min(troopCap(p), p.koku / 10000 * 60 + 500)) { const n = 500; p.gold -= Math.round(n * 0.2); p.tb['足軽'] += n; syncTroops(p); p.train = Math.round((p.train * p.troops + 20 * n) / (p.troops + n)); }
      if (p.train < 60 && Math.random() < 0.4) p.train += 3;
    });
    if (state.turn < 8 || Math.random() > 0.1) return;
    const cands = [];
    own.forEach(pr => {
      const p = state.prov[pr.id], send = Math.floor(p.troops * 0.75);
      if (p.troops < 1500 || p.food < send * 0.6 + 300) return;
      pr.neighbors.forEach(nb => {
        if (state.owners[nb] === did) return;
        const q = state.prov[nb], def = q.troops * (1 + q.wall / 400);
        if (send > def * 1.4) cands.push({ from: pr.id, to: nb, ratio: send / def });
      });
    });
    if (!cands.length) return;
    cands.sort((a, b) => b.ratio - a.ratio); const c = cands[Math.floor(Math.random() * Math.min(3, cands.length))];
    const p = state.prov[c.from], cmds = vassals(c.from).filter(canAct).sort((a, b) => (b.lead + b.bu) - (a.lead + a.bu)).slice(0, 4);
    if (!cmds.length) return;
    const types = Object.entries(p.tb).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    const k = Math.min(cmds.length, types.length), units = types.slice(0, k).map(([t, n], i) => ({ b: cmds[i], type: t, n: Math.floor(n * 0.75) })).filter(u => u.n > 0);
    types.slice(k).forEach(([t, n]) => { if (units[0]) units[0].n += 0; }); // 余りの兵種は国に残す
    if (!units.length) return;
    if (state.owners[c.to] && state.owners[c.to] === state.player) { // 攻められたのがプレイヤー：戦場で迎え撃つ
      const ctx = startBattle(did, c.from, c.to, units); ctx.playerSide = 'D'; state.pending.push(ctx);
      lines.push({ kind: 'battle', text: `${DAIMYO_BY_ID[did].name}家が${c.to}に攻め込んできた！` }); return;
    }
    const rep = launch(did, c.from, c.to, units);
    const me = state.player, a = DAIMYO_BY_ID[did], dn = rep.defender ? DAIMYO_BY_ID[rep.defender].name + '家の' : '', tn = c.to;
    if (rep.attacker === me || rep.defender === me) lines.push({ kind: 'battle', text: `${a.name}家が${dn}${tn}に攻め込んだ。${rep.win ? '国を奪われた！' : '追い返した！'}`, rep });
    else lines.push({ kind: 'news', text: `${a.name}家が${dn}${tn}を攻め、${rep.win ? '奪った' : '退けられた'}` });
    if (rep.fallen) lines.push({ kind: 'news', text: `${rep.fallen}家が滅びた` });
  }

  const gameResult = () => { const left = state.player ? ownedBy(state.player).length : 1; return left === 0 ? 'lose' : left === PROVINCES.length ? 'win' : null; };
  // ターン終了。報告 { year, season, lines, delta, newYear } を返す
  function endTurn() {
    const lines = [];
    Object.keys(DAIMYO_BY_ID).forEach(did => { if (did !== state.player && ownedBy(did).length) { aiMilitary(did, lines); aiDomestic(did); } });
    aiCaptives(lines);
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
    const result = gameResult();
    return { year: state.year, season: state.season, lines, delta, newYear, result, pending: state.pending.splice(0) };
  }

  return { SEASONS, DOMESTIC, CMD_BY_ID, state, init, ownerOf, ownedBy, vassals, canAct, idleCount, totals, affordable, preview, doCommand, transfer, captivesOf, recruitChance, recruitCaptive, releaseCaptive, executeCaptive, protectedB, endTurn, aiMilitary, result: gameResult, fmt, draft, train, buy, march, launch, startBattle, finishBattle, SIZES, troopCap, heishuAllowed, sumTb };
})();
