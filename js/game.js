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
    state.owners = {}; state.items = null; state.stats = { battles: 0, wins: 0, taken: 0, merit: {} };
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

  // この季節の各家の動き（ターン報告に出す）
  const logAct = (did, kind, pid, text, rep) => { (state.log = state.log || []).push({ did, kind, pid, text, rep: rep || null }); };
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
        const rr = doCommand(pick.id, prov.id, b.id, true); if (rr && rr.ok) logAct(did, 'domestic', prov.id, rr.msg);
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
  const protectedB = b => b.id === 'oda_nobunaga' || (b.custom && !CFG.customDeath);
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
    [...res.A, ...res.D].forEach(u => addExp(u.b, 3, null));
    if (state.stats && (did === state.player || defDid === state.player)) { const mine = did === state.player, won = mine ? res.win : !res.win; state.stats.battles++; if (won) state.stats.wins++; if (mine && res.win) state.stats.taken++; (mine ? res.A : res.D).forEach(u => { if (u.b.id) state.stats.merit[u.b.id] = (state.stats.merit[u.b.id] || 0) + (won ? 3 : 1); }); }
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
      state.owners[toPid] = did; rep.taken = true; state.prov[toPid].lord = null; spoils(did, defDid, rep);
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
    if (state.owners[toPid] && pactOf(state.owners[toPid], me)) return { ok: false, msg: `${DAIMYO_BY_ID[state.owners[toPid]].name}家とは同盟している。攻めるには、まず外交で同盟を破棄する` };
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
  // 難易度：敵の積極さ・兵の増やし方・攻める条件
  const DIFF = { d1: { att: 0.4, th: 2.0, draft: 0.5, start: 14 }, d2: { att: 0.7, th: 1.7, draft: 0.8, start: 10 }, d3: { att: 1, th: 1.4, draft: 1, start: 8 }, d4: { att: 1.5, th: 1.2, draft: 1.4, start: 6 }, d5: { att: 2.2, th: 1.05, draft: 1.9, start: 4 } };
  const diff = () => DIFF[CFG.get('diff')] || DIFF.d3, diffLv = () => +(CFG.get('diff') || 'd3').slice(1);
  function aiMilitary(did, lines) {
    const own = ownedBy(did), D = diff(); let attacked = false;
    own.forEach(pr => {
      const p = state.prov[pr.id], border = pr.neighbors.some(n => state.owners[n] !== did);
      // 兵を増やす（国境の国は多め、兵種もまぜる）
      if (p.gold > 600 && p.food > p.troops * 1.2 && p.troops < Math.min(troopCap(p), p.koku / 10000 * 60 * (border ? 1.3 : 1) + 500)) {
        const n = Math.round(500 * D.draft * (border ? 1.2 : 0.8)), t = ['足軽', '足軽', '槍足軽', '弓足軽'][Math.floor(Math.random() * 4)];
        p.gold -= Math.round(n * 0.2); p.tb[t] += n; syncTroops(p); p.train = Math.round((p.train * p.troops + 20 * n) / (p.troops + n)); logAct(did, 'draft', pr.id, `${pr.id}で${t}${n}人を新たに集めた`);
      }
      if (p.train < 70 && Math.random() < 0.4 * D.draft) p.train += 3;
      // 内地の余った兵を国境へ送る
      if (!border && p.troops > 900) {
        const to = pr.neighbors.filter(n => state.owners[n] === did && PROVINCE_BY_ID[n].neighbors.some(m => state.owners[m] !== did)).sort((x, y) => state.prov[x].troops - state.prov[y].troops)[0];
        if (to) { const q = state.prov[to]; Object.keys(p.tb).forEach(t => { const m = Math.floor(p.tb[t] * 0.3); p.tb[t] -= m; q.tb[t] += m; }); syncTroops(p); syncTroops(q); logAct(did, 'move', pr.id, `${pr.id}から${to}へ兵を送って守りを固めた`); }
      }
    });
    // 浪人を召し抱える
    if (Math.random() < 0.25) {
      const pr = own[Math.floor(Math.random() * own.length)], p = state.prov[pr.id], ok = new Set([pr.id, ...pr.neighbors]);
      const r = BUSHO.filter(x => x.status === '浪人' && !x.custom && state.year - x.born >= 15 && state.year < x.died && ok.has(x.prov))[0];
      if (r && p.gold > 400) { p.gold -= 100; r.status = '仕官中'; r.daimyo = did; r.prov = pr.id; r.loyalty = 60; logAct(did, 'hire', pr.id, `浪人の${r.name}を召し抱えた`); }
    }
    // ほかの家と同盟を結ぶ（近隣どうし）
    if (Math.random() < 0.04) {
      const nb = [...new Set(own.flatMap(pr => pr.neighbors).map(n => state.owners[n]).filter(x => x && x !== did && x !== state.player && did !== state.player))];
      const o = nb[Math.floor(Math.random() * nb.length)];
      if (o && !pactOf(o, did)) { state.pact.push({ a: did, b: o, until: state.turn + 12, marry: false }); logAct(did, 'diplo', null, `${DAIMYO_BY_ID[o].name}家と同盟を結んだ`); }
    }
    if (state.turn < D.start || Math.random() > 0.2 * D.att) return;
    const cands = [];
    own.forEach(pr => {
      const p = state.prov[pr.id], send = Math.floor(p.troops * 0.75);
      if (p.troops < 1200 || p.food < send * 0.6 + 300) return;
      pr.neighbors.forEach(nb => {
        if (state.owners[nb] === did) return;
        if (state.owners[nb] && pactOf(state.owners[nb], did)) return;
        const q = state.prov[nb], def = q.troops * (1 + q.wall / 400);
        if (send > def * D.th) cands.push({ from: pr.id, to: nb, ratio: send / def * (1 + Math.min(0.3, q.koku / 1000000)) * (state.owners[nb] === state.player && diffLv() >= 4 ? 1.2 : 1) });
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
      lines.push({ kind: 'battle', text: `${DAIMYO_BY_ID[did].name}家が${c.to}に攻め込んできた！` }); logAct(did, 'war', c.to, `${DAIMYO_BY_ID[did].name}家の${units.map(u => u.b.name).join('・')}が${c.from}から${c.to}へ攻め込んできた（兵${fmt(units.reduce((x, u) => x + u.n, 0))}）`); return;
    }
    const rep = launch(did, c.from, c.to, units);
    const me = state.player, a = DAIMYO_BY_ID[did], dn = rep.defender ? DAIMYO_BY_ID[rep.defender].name + '家の' : '', tn = c.to;
    if (rep.attacker === me || rep.defender === me) lines.push({ kind: 'battle', text: `${a.name}家が${dn}${tn}に攻め込んだ。${rep.win ? '国を奪われた！' : '追い返した！'}`, rep });
    else lines.push({ kind: 'news', text: `${a.name}家が${dn}${tn}を攻め、${rep.win ? '奪った' : '退けられた'}` });
    logAct(did, 'war', c.to, `${a.name}家の${rep.a.map(u => u.name).join('・')}が${c.from}から${dn || ''}${c.to}へ出陣（兵${fmt(rep.a.reduce((x, u) => x + u.n0, 0))}）。${rep.win ? c.to + 'を攻め落とした' : '攻めきれず、退けられた'}（攻め手の損害${fmt(rep.aLost)}・守り手の損害${fmt(rep.dLost)}）${rep.captured.length ? '。捕虜：' + rep.captured.join('、') : ''}${rep.dead.length ? '。討死：' + rep.dead.join('、') : ''}`, rep);
    if (rep.fallen) lines.push({ kind: 'news', text: `${rep.fallen}家が滅びた` });
  }


  // ================= 第5段階：人事・忠誠と離反・外交・茶器家宝・堺の商人 =================
  const ST5 = () => {
    if (!state.items) {
      state.items = {}; ITEMS.forEach(i => { state.items[i.id] = { owner: ownedBy(i.owner).length ? i.owner : 'market', holder: null }; });
      state.rel = {}; state.pact = []; state.rice = 60; state.rewarded = new Set(); state.cnt = {}; state.teaDone = new Set();
    }
    return state;
  };
  const pairKey = (a, b) => [a, b].sort().join('|');
  const relOf = (a, b) => (ST5().rel[pairKey(a, b)] || 0);
  const relAdd = (a, b, v) => { const k = pairKey(a, b); state.rel[k] = clamp((state.rel[k] || 0) + v, -100, 100); };
  const pactOf = (a, b) => ST5().pact.find(p => p.until > state.turn && pairKey(p.a, p.b) === pairKey(a, b));
  const free = (b) => b && b.status === '仕官中' && b.daimyo === state.player && canAct(b);
  const bProv = b => state.prov[b.prov];
  const payFrom = (b, gold) => { const p = bProv(b); if (!p || p.gold < gold) return `金が足りない（${fmt(gold)}必要）`; p.gold -= gold; return null; };
  const heldBy = did => ITEMS.filter(i => state.items[i.id].owner === did);
  const joinPlayer = (t, prov, loy) => { t.status = '仕官中'; t.daimyo = state.player; t.prov = prov; t.loyalty = loy; t.orig = null; };
  function s5err(cmd, bid) { const b = BUSHO.find(x => x.id === bid); if (!free(b)) return { e: { ok: false, msg: '命令できない武将' } }; const e = need(bProv(b), b); if (e) return { e: { ok: false, msg: e } }; return { b }; }

  // 登用（浪人を家臣に）：浪人は担当の国か、その隣の国にいる者
  function ronin(bid) {
    ST5(); const me = state.player, near = new Set();
    return BUSHO.filter(r => r.status === '浪人' && state.year - r.born >= 15 && state.year < r.died && PROVINCE_BY_ID[r.prov]);
  }
  function roninNear(b) { const here = PROVINCE_BY_ID[b.prov], ok = new Set([b.prov, ...here.neighbors]); return ronin().filter(r => ok.has(r.prov)); }
  function recruitChanceRonin(b, r) { return clamp(0.35 + (b.mi - 50) / 90 + ({ '高': 0.1, '中': 0.05, '低': 0 }[r.ambition] || 0) - (r.tries || 0) * 0.1, 0.05, 0.92); }
  function recruitRonin(bid, rid) {
    const { b, e } = s5err('登用', bid); if (e) return e; const r = BUSHO.find(x => x.id === rid); if (!r || r.status !== '浪人') return { ok: false, msg: '登用できない' };
    const pe = payFrom(b, 100); if (pe) return { ok: false, msg: pe }; state.acted.add(b.id);
    if (Math.random() < recruitChanceRonin(b, r)) { joinPlayer(r, b.prov, 60); return { ok: true, msg: `${b.name}の説得で、浪人の${r.name}が家臣になった！（金 −100）` }; }
    r.tries = (r.tries || 0) + 1; return { ok: false, msg: `${r.name}は仕官を断った（金 −100）` };
  }
  // 他家の武将：引き抜き・調略の相手（担当の国と隣の国にいる、他の大名の家臣）
  function foesNear(b) { const here = PROVINCE_BY_ID[b.prov], ok = new Set([b.prov, ...here.neighbors]); return BUSHO.filter(t => t.status === '仕官中' && t.daimyo && t.daimyo !== state.player && ok.has(t.prov) && !pactOf(t.daimyo, state.player)); }
  const pullChance = (b, t) => clamp((b.mi - 40) / 120 + (65 - t.loyalty) / 90 + ({ '高': 0.08, '中': 0.03, '低': 0 }[t.ambition] || 0), 0.03, 0.85);
  const plotChance = (b, t) => clamp((b.chi - 50) / 120 + (70 - t.loyalty) / 100 + ({ '高': 0.1, '中': 0.04, '低': 0 }[t.ambition] || 0) - 0.05, 0.03, 0.8);
  function poach(kind, bid, tid) {
    const { b, e } = s5err(kind, bid); if (e) return e; const t = BUSHO.find(x => x.id === tid); if (!t || t.status !== '仕官中' || t.daimyo === state.player) return { ok: false, msg: '相手が違う' };
    if (t.id === 'oda_nobunaga') return { ok: false, msg: `${t.name}は、金や言葉では動かない` };
    const cost = kind === 'pull' ? 300 : 400, ch = kind === 'pull' ? pullChance(b, t) : plotChance(b, t), pe = payFrom(b, cost); if (pe) return { ok: false, msg: pe };
    state.acted.add(b.id); const old = t.daimyo, on = DAIMYO_BY_ID[old].name;
    if (Math.random() < ch) { joinPlayer(t, b.prov, kind === 'pull' ? 60 : 50); relAdd(old, state.player, -10); return { ok: true, msg: `${t.name}が${on}家を去り、わが家臣になった！（金 −${cost}）` }; }
    relAdd(old, state.player, kind === 'pull' ? -5 : -10); return { ok: false, msg: `${t.name}は応じなかった（金 −${cost}）。${on}家との仲が悪くなった` };
  }
  // 褒美：金か茶器・家宝で忠誠を上げる（1人1季節に1回）
  function reward(bid, what) {
    ST5(); const b = BUSHO.find(x => x.id === bid); if (!b || b.status !== '仕官中' || b.daimyo !== state.player) return { ok: false, msg: '与えられない' };
    if (state.rewarded.has(b.id)) return { ok: false, msg: `${b.name}には、この季節すでに褒美を与えた` };
    let up;
    if (what === 'gold') { const p = bProv(b); if (p.gold < 200) return { ok: false, msg: '金が足りない（200必要）' }; p.gold -= 200; up = 8; }
    else { const it = state.items[what], d = ITEM_BY_ID[what]; if (!it || it.owner !== state.player) return { ok: false, msg: 'その品は持っていない' }; it.holder = b.id; up = clamp(Math.round(d.value / 100), 10, 30); }
    b.loyalty = clamp(b.loyalty + up, 0, 100); state.rewarded.add(b.id);
    return { ok: true, msg: `${b.name}に${what === 'gold' ? '金200' : ITEM_BY_ID[what].name}を与えた（忠誠 +${up} → ${b.loyalty}）` };
  }
  // 任命：国の城主
  function appoint(pid, bid) {
    ST5(); const b = BUSHO.find(x => x.id === bid), p = state.prov[pid]; if (!b || b.prov !== pid || b.status !== '仕官中' || b.daimyo !== state.player) return { ok: false, msg: '任命できない' };
    p.lord = b.id; b.loyalty = clamp(b.loyalty + 5, 0, 100); return { ok: true, msg: `${b.name}を${PROVINCE_BY_ID[pid].name}の城主に任命した（忠誠 +5。政治が高いほど収入が増える）` };
  }
  function relocate(bid, pid) { // 自領内の武将の配置換え（1人1季節に1回・金はかからない）
    ST5(); const b = BUSHO.find(x => x.id === bid); if (!b || b.status !== '仕官中' || b.daimyo !== state.player) return { ok: false, msg: '動かせない' };
    if (state.owners[pid] !== state.player) return { ok: false, msg: '自分の国ではない' };
    if (b.prov === pid) return { ok: false, msg: 'すでにそこにいる' };
    if (b.mvTurn === state.turn) return { ok: false, msg: `${b.name}は今季すでに動いた` };
    if (state.acted.has(b.id)) return { ok: false, msg: `${b.name}は今季すでに働いたので動けない` };
    if (vassals(b.prov).length <= 1) return { ok: false, msg: `${PROVINCE_BY_ID[b.prov].name}にだれもいなくなってしまう` };
    const from = b.prov, pf = state.prov[from]; if (pf && pf.lord === b.id) pf.lord = null;
    b.prov = pid; b.mvTurn = state.turn; return { ok: true, msg: `${b.name}を${PROVINCE_BY_ID[from].name}から${PROVINCE_BY_ID[pid].name}へ移した` };
  }
  function dismiss(bid) {
    const b = BUSHO.find(x => x.id === bid); if (!b || b.status !== '仕官中' || b.daimyo !== state.player) return { ok: false, msg: '追放できない' };
    if (b.id === 'oda_nobunaga') return { ok: false, msg: '織田信長を追放することはできない' };
    const p = state.prov[b.prov]; if (p && p.lord === b.id) p.lord = null; b.status = '浪人'; b.daimyo = null; return { ok: true, msg: `${b.name}を追放した` };
  }
  // 外交
  function gift(bid, did) {
    const { b, e } = s5err('親善', bid); if (e) return e; const pe = payFrom(b, 300); if (pe) return { ok: false, msg: pe }; state.acted.add(b.id);
    const v = 12 + Math.round(b.mi / 10); relAdd(state.player, did, v); return { ok: true, msg: `${DAIMYO_BY_ID[did].name}家へ贈り物をした（友好 +${v} → ${relOf(state.player, did)}、金 −300）` };
  }
  const allyChance = (b, did) => clamp(0.25 + relOf(state.player, did) / 140 + (b.mi - 50) / 220, 0.05, 0.9);
  function ally(bid, did) {
    const { b, e } = s5err('同盟', bid); if (e) return e; if (pactOf(did, state.player)) return { ok: false, msg: 'すでに同盟している' };
    if (relOf(state.player, did) < 25) return { ok: false, msg: `友好が足りない（25以上が必要・いま ${relOf(state.player, did)}）。まず親善を` };
    const pe = payFrom(b, 200); if (pe) return { ok: false, msg: pe }; state.acted.add(b.id);
    if (Math.random() < allyChance(b, did)) { state.pact.push({ a: state.player, b: did, until: state.turn + 12, marry: false }); return { ok: true, msg: `${DAIMYO_BY_ID[did].name}家と同盟を結んだ（3年間・金 −200）` }; }
    relAdd(state.player, did, -5); return { ok: false, msg: `${DAIMYO_BY_ID[did].name}家は同盟を断ってきた（金 −200）` };
  }
  function marry(bid, did) {
    const { b, e } = s5err('婚姻', bid); if (e) return e; const pt = pactOf(did, state.player); if (!pt) return { ok: false, msg: '同盟していないと婚姻はできない' }; if (pt.marry) return { ok: false, msg: 'すでに婚姻を結んでいる' };
    const pe = payFrom(b, 500); if (pe) return { ok: false, msg: pe }; state.acted.add(b.id); pt.marry = true; pt.until += 12; relAdd(state.player, did, 30);
    return { ok: true, msg: `${DAIMYO_BY_ID[did].name}家と婚姻を結び、同盟が強まった（さらに3年延長・金 −500）` };
  }
  function breakPact(did) {
    const pt = pactOf(did, state.player); if (!pt) return { ok: false, msg: '同盟していない' }; pt.until = 0; relAdd(state.player, did, -50);
    return { ok: true, msg: `${DAIMYO_BY_ID[did].name}家との同盟を破棄した（友好 −50）` };
  }
  // 降伏勧告：担当の国の兵が、隣の国の兵よりずっと多いと成功しやすい
  function surrenderChance(b, toPid) { const my = bProv(b), q = state.prov[toPid]; const ratio = my.troops / Math.max(1, q.troops * (1 + q.wall / 400)); return clamp((ratio - 1.2) * 0.3 + (b.mi - 50) / 200 - (q.loyalty - 50) / 300, 0.02, 0.75); }
  function surrender(bid, toPid) {
    const { b, e } = s5err('降伏勧告', bid); if (e) return e; const fp = PROVINCE_BY_ID[b.prov]; const od = state.owners[toPid];
    if (!fp.neighbors.includes(toPid) || !od || od === state.player) return { ok: false, msg: '降伏をすすめられない国' };
    if (pactOf(od, state.player)) return { ok: false, msg: '同盟国には勧告できない' };
    const pe = payFrom(b, 100); if (pe) return { ok: false, msg: pe }; state.acted.add(b.id); const q = state.prov[toPid], tn = PROVINCE_BY_ID[toPid].name, dn = DAIMYO_BY_ID[od].name;
    if (Math.random() < surrenderChance(b, toPid)) {
      BUSHO.filter(x => x.status === '仕官中' && x.prov === toPid && x.daimyo === od).forEach(x => { const rep = { fled: [] }; if (Math.random() < 0.5) joinPlayer(x, toPid, 45); else flee(x, od, toPid, rep); });
      state.owners[toPid] = state.player; q.loyalty = 45; q.lord = null; const rep2 = {}; if (!ownedBy(od).length) eliminate(od, toPid, rep2);
      return { ok: true, msg: `${tn}の${dn}家は降伏した！ 戦わずして国を得た（金 −100）`, taken: toPid, fallen: rep2.fallen };
    }
    relAdd(od, state.player, -10); return { ok: false, msg: `${dn}家は降伏をはねつけた（金 −100）` };
  }
  // 堺の商人
  const RICE_MULT = [1.25, 1.15, 0.75, 1.0]; // 春夏秋冬
  function sakaiRice(pid, kind, n) {
    ST5(); const p = state.prov[pid]; n = Math.floor(n); if (!(n > 0)) return { ok: false, msg: '数を入れてください' };
    const cost = Math.ceil(n * state.rice / 100);
    if (kind === 'buy') { if (p.gold < cost) return { ok: false, msg: `金が足りない（${fmt(cost)}必要）` }; p.gold -= cost; p.food += n; return { ok: true, msg: `兵糧${fmt(n)}を買った（金 −${fmt(cost)}）` }; }
    if (p.food < n) return { ok: false, msg: '兵糧が足りない' }; const get = Math.floor(n * state.rice / 100 * 0.8); p.food -= n; p.gold += get; return { ok: true, msg: `兵糧${fmt(n)}を売った（金 +${fmt(get)}）` };
  }
  const itemBuyPrice = id => Math.round(ITEM_BY_ID[id].value * 1.1), itemSellPrice = id => Math.round(ITEM_BY_ID[id].value * 0.7);
  function sakaiItem(pid, kind, id) {
    ST5(); const p = state.prov[pid], it = state.items[id], d = ITEM_BY_ID[id];
    if (kind === 'buy') { if (it.owner !== 'market') return { ok: false, msg: 'もう売り切れた' }; const c = itemBuyPrice(id); if (p.gold < c) return { ok: false, msg: `金が足りない（${fmt(c)}必要）` }; p.gold -= c; it.owner = state.player; it.holder = null; return { ok: true, msg: `${d.name}を買い入れた（金 −${fmt(c)}）` }; }
    if (it.owner !== state.player) return { ok: false, msg: '持っていない' }; const g = itemSellPrice(id); p.gold += g; it.owner = 'market'; it.holder = null; return { ok: true, msg: `${d.name}を売った（金 +${fmt(g)}）` };
  }
  // 茶会：茶器を持っていれば開ける。その国の家臣みなの忠誠が上がり、主催者の魅力もわずかに上がる
  function teaParty(bid) {
    ST5(); const { b, e } = s5err('茶会', bid); if (e) return e; const best = ITEMS.filter(i => i.kind === '茶器' && state.items[i.id].owner === state.player).sort((x, y) => y.value - x.value)[0];
    if (!best) return { ok: false, msg: '茶器がない。堺の商人から買おう' }; const pe = payFrom(b, 100); if (pe) return { ok: false, msg: pe }; state.acted.add(b.id);
    const up = 3 + Math.floor(best.value / 1000), guests = vassals(b.prov).filter(x => x.id !== b.id); guests.forEach(x => { x.loyalty = clamp(x.loyalty + up, 0, 100); });
    let mi = ''; if (!state.teaDone.has(b.id) && b.mi < 97 && !b.custom) { b.mi++; state.teaDone.add(b.id); mi = '、魅力 +1'; }
    return { ok: true, msg: `${b.name}が${best.name}で茶会を開いた。家臣${guests.length}人の忠誠 +${up}${mi}（金 −100）` };
  }
  // 合戦のあと：負けた大名の蔵から茶器・家宝を奪う
  function spoils(did, loser, rep) {
    ST5(); if (!loser) return; const list = heldBy(loser); if (!list.length || Math.random() > 0.5) return;
    const it = list[Math.floor(Math.random() * list.length)]; state.items[it.id].owner = did; state.items[it.id].holder = null; (rep.spoils = rep.spoils || []).push(it.name);
  }
  // 季節ごとの処理：同盟の期限、米価、忠誠と離反
  function s5Tick(lines) {
    ST5(); const me = state.player; state.pact = state.pact.filter(p => { if (p.until <= state.turn) { if (p.a === me || p.b === me) lines.push({ kind: 'news', text: `${DAIMYO_BY_ID[p.a === me ? p.b : p.a].name}家との同盟が期限を迎えた` }); return false; } return true; });
    Object.keys(state.rel).forEach(k => { const v = state.rel[k]; state.rel[k] = v > 0 ? v - 1 : v < 0 ? v + 1 : 0; });
    state.rice = Math.round(60 * RICE_MULT[state.season] * (0.9 + Math.random() * 0.2));
    if (!me) { state.rewarded = new Set(); return; }
    const nowCnt = ownedBy(me).length, lost = (state.cnt.me || nowCnt) > nowCnt; state.cnt.me = nowCnt;
    BUSHO.filter(b => b.status === '仕官中' && b.daimyo === me).forEach(b => {
      if (b.id === 'oda_nobunaga' || b.custom) return;
      const p = state.prov[b.prov]; let d = 0;
      if (p && p.lord === b.id) d += 1; if (lost) d -= 3; if (!state.rewarded.has(b.id) && Math.random() < 0.25) d -= 1; if (p && p.loyalty < 40) d -= 1;
      if (b.loyalty > 85 && d >= 0) d = 0;
      b.loyalty = clamp(b.loyalty + d, 0, 100);
      if (b.loyalty < 40) {
        const k = { '高': 1.6, '中': 1, '低': 0.35 }[b.ambition] || 1;
        if (Math.random() < (40 - b.loyalty) / 100 * k) {
          const hs = PROVINCE_BY_ID[b.prov].neighbors.map(n => state.owners[n]).filter(x => x && x !== me), to = hs.length && Math.random() < 0.6 ? hs[Math.floor(Math.random() * hs.length)] : null;
          if (p && p.lord === b.id) p.lord = null;
          if (to) { const np = nearestOwned(to, b.prov); b.daimyo = to; b.prov = np || b.prov; b.loyalty = 60; lines.push({ kind: 'event', text: `${b.name}が離反し、${DAIMYO_BY_ID[to].name}家に走った！` }); }
          else { b.status = '浪人'; b.daimyo = null; lines.push({ kind: 'event', text: `${b.name}が主家を見限り、浪人となった！` }); }
        } else if (b.loyalty < 45) lines.push({ kind: 'event', text: `${b.name}の忠誠が低い（${b.loyalty}）。褒美を与えないと離反するかもしれない` });
      }
    });
    // 城主の働き
    PROVINCES.forEach(pr => { if (state.owners[pr.id] !== me) return; const q = state.prov[pr.id], l = q.lord && BUSHO.find(x => x.id === q.lord); if (!l || l.status !== '仕官中' || l.prov !== pr.id) { q.lord = null; return; } q.gold += Math.max(0, Math.round(q.koku / 10000 * 4 * (l.sei - 50) / 50)); q.loyalty = clamp(q.loyalty + 1, 0, 100); });
    state.rewarded = new Set();
  }

  // 自作武将の成長：命令を出すと経験、合戦で大きな経験。経験がたまると能力が1上がる（上限100）
  const GROW = [['lead', '統率'], ['bu', '武勇'], ['chi', '知略'], ['sei', '政治'], ['mi', '魅力']];
  function addExp(b, n, lines) {
    if (!b || !b.custom) return; b.exp = (b.exp || 0) + n;
    while (b.exp >= 5) { b.exp -= 5; const opt = GROW.filter(([k]) => b[k] < 100); if (!opt.length) { b.exp = 0; break; } const [k, l] = opt[Math.floor(Math.random() * opt.length)]; b[k]++; if (lines && b.daimyo === state.player) lines.push({ kind: 'event', text: `★${b.name}の${l}が上がった（${b[k]}）` }); }
  }
  // ---------- セーブ・ロード ----------
  function exportState() {
    const st = { ...state, acted: [...state.acted], rewarded: [...(state.rewarded || [])], teaDone: [...(state.teaDone || [])], pending: [] };
    return JSON.parse(JSON.stringify({ v: 1, state: st, busho: BUSHO, cap: Object.fromEntries(DAIMYO.map(d => [d.id, d.capital])), scenarioYear }));
  }
  function importState(d) {
    Object.keys(state).forEach(k => delete state[k]);
    Object.assign(state, d.state, { acted: new Set(d.state.acted), rewarded: new Set(d.state.rewarded), teaDone: new Set(d.state.teaDone), pending: [] });
    const ids = new Set(d.busho.map(b => b.id));
    for (let i = BUSHO.length - 1; i >= 0; i--) if (!ids.has(BUSHO[i].id)) BUSHO.splice(i, 1);
    d.busho.forEach(sb => { const b = BUSHO.find(x => x.id === sb.id); if (b) { Object.keys(b).forEach(k => { if (!(k in sb)) delete b[k]; }); Object.assign(b, sb); } else BUSHO.push(sb); });
    DAIMYO.forEach(x => { if (d.cap[x.id]) x.capital = d.cap[x.id]; }); scenarioYear = d.scenarioYear || 1560;
    return state;
  }
  // ---------- 歴史イベント ----------
  function runEvents() {
    state.evDone = state.evDone || []; const out = [];
    const A = { player: state.player, owner: did => ownedBy(did).length > 0, alive: bid => { const b = BUSHO.find(x => x.id === bid); return !!b && b.status !== '死亡'; },
      kill: bid => { const b = BUSHO.find(x => x.id === bid); if (b && b.status !== '死亡') { b.status = '死亡'; b.daimyo = null; } },
      scale: (did, f) => ownedBy(did).forEach(pr => scaleTb(state.prov[pr.id], f)), money: (did, g) => { const o = ownedBy(did)[0]; if (o) state.prov[o.id].gold += g; },
      gun: (did, n) => { const o = ownedBy(did)[0]; if (o) state.prov[o.id].goods['鉄砲'] += n; } };
    EVENTS.forEach(e => {
      if (state.evDone.includes(e.id) || e.year !== state.year || e.season !== state.season) return;
      state.evDone.push(e.id); const effects = e.apply(A); if (effects) out.push({ id: e.id, title: e.title, text: e.text, effects });
    });
    return out;
  }
  const gameResult = () => { const left = state.player ? ownedBy(state.player).length : 1; return left === 0 ? 'lose' : left === PROVINCES.length ? 'win' : null; };
  // ターン終了。報告 { year, season, lines, delta, newYear } を返す
  function endTurn() {
    const lines = []; state.log = [];
    Object.keys(DAIMYO_BY_ID).forEach(did => { if (did !== state.player && ownedBy(did).length) { aiMilitary(did, lines); aiDomestic(did); } });
    aiCaptives(lines);
    state.acted.forEach(id => addExp(BUSHO.find(b => b.id === id), 1, lines));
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
    const events = runEvents(); const delta = seasonTick(lines); s5Tick(lines); // 新しい季節に入ったときの収入・収穫・災害・寿命
    const result = gameResult();
    return { year: state.year, season: state.season, lines, acts: state.log || [], events, delta, newYear, result, pending: state.pending.splice(0) };
  }

  return { SEASONS, DOMESTIC, CMD_BY_ID, state, init, ownerOf, ownedBy, vassals, canAct, idleCount, totals, affordable, preview, doCommand, exportState, importState, DIFF, transfer, ST5, relOf, pactOf, heldBy, roninNear, recruitChanceRonin, recruitRonin, foesNear, pullChance, plotChance, poach, reward, appoint, relocate, dismiss, gift, allyChance, ally, marry, breakPact, surrenderChance, surrender, sakaiRice, sakaiItem, itemBuyPrice, itemSellPrice, teaParty, captivesOf, recruitChance, recruitCaptive, releaseCaptive, executeCaptive, protectedB, endTurn, aiMilitary, result: gameResult, fmt, draft, train, buy, march, launch, startBattle, finishBattle, SIZES, troopCap, heishuAllowed, sumTb };
})();
