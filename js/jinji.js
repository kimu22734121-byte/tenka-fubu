// 天下布武伝 人事・外交・堺の商人の画面
'use strict';
const JinjiUI = (function () {
  let ui, G, game, J = { tab: 'rec', bid: null, msg: null, pid: null, gk: 'near' };
  const fmt = n => Math.round(n).toLocaleString('ja-JP'), $q = (r, s) => [...r.querySelectorAll(s)];
  const STATS = [['lead', '統'], ['bu', '武'], ['chi', '知'], ['sei', '政'], ['mi', '魅']];
  const stat = b => `<span class="mini">${STATS.map(([k, l]) => `${l}${b[k]}`).join(' ')}</span>`;
  const mine = () => BUSHO.filter(b => b.status === '仕官中' && b.daimyo === game.player);
  const freeList = () => mine().filter(G.canAct);
  const pn = pid => PROVINCE_BY_ID[pid].name, dn = did => DAIMYO_BY_ID[did].name;
  const msgHtml = () => J.msg ? `<div class="res${J.msg.ok ? '' : ' ng'}">${ui.esc(J.msg.msg)}</div>` : '';
  const who = () => { const f = freeList(); if (!f.some(b => b.id === J.bid)) J.bid = f.length ? f.slice().sort((a, b) => b.mi - a.mi)[0].id : null; return BUSHO.find(b => b.id === J.bid); };
  const whoBar = () => `<div class="sec">担当する武将（1人1季節に1つ）</div><div class="who">${mine().map(b => `<button class="wbtn${b.id === J.bid ? ' sel' : ''}" data-who="${b.id}" ${G.canAct(b) ? '' : 'disabled'}>${ui.esc(b.name)}${G.canAct(b) ? '' : '（済）'}<small>${pn(b.prov)}・知${b.chi} 魅${b.mi}</small></button>`).join('')}</div>`;
  const pc = x => Math.round(x * 100) + '%';
  function act(title, rows, label, run) { ui.confirm(title, rows, label, () => { J.msg = run(); ui.refresh(); render(); }, () => render()); }
  function bind(body) {
    $q(body, '[data-who]').forEach(b => b.onclick = () => { J.bid = b.getAttribute('data-who'); J.msg = null; render(); });
    $q(body, '[data-tab]').forEach(b => b.onclick = () => { J.tab = b.getAttribute('data-tab'); J.msg = null; if (J.tab === 'cap') return ui.openCaptives(); render(); });
  }
  const TABS = [['rec', '登用'], ['pull', '引き抜き'], ['gift', '褒美'], ['appt', '任命'], ['move', '異動'], ['tea', '茶会'], ['fire', '追放'], ['book', '武将帳'], ['cap', '捕虜']];
  const tabBar = () => `<div class="tabs">${TABS.map(([k, l]) => `<button class="tab${J.tab === k ? ' on' : ''}" data-tab="${k}" type="button">${l}</button>`).join('')}</div>`;

  function open(tab) { J.tab = tab || J.tab || 'rec'; J.msg = null; render(); }
  function render() {
    const t = J.tab, w = ['rec', 'pull', 'tea'].includes(t) ? who() : null; let html = tabBar() + msgHtml();
    if (t === 'rec') {
      html += whoBar(); const rs = w ? G.roninNear(w) : [];
      html += `<div class="sec">担当の国と隣の国にいる浪人（金100）</div>` + (rs.length ? rs.map(r => `<div class="prow"><div><b>${ui.esc(r.name)}</b> <small>${pn(r.prov)}・${game.year - r.born}歳・${ui.esc(r.heishu)}</small><br>${stat(r)}</div><div class="pa"><small>見込み ${pc(G.recruitChanceRonin(w, r))}</small><button class="fuda red" data-rec="${r.id}" type="button">登用</button></div></div>`).join('') : '<div class="note">近くに浪人はいない。別の国の武将に担当させてみよう。</div>');
    } else if (t === 'pull') {
      html += whoBar(); const fs = w ? G.foesNear(w) : [];
      html += `<div class="sec">他家の武将（金300・相手の忠誠が低いほど成功しやすい）</div>` + (fs.length ? fs.map(r => `<div class="prow"><div><b>${ui.esc(r.name)}</b> <small>${dn(r.daimyo)}家・${pn(r.prov)}</small><br>${stat(r)}<br><small>忠誠 ${r.loyalty}・野望 ${ui.esc(r.ambition)}</small></div><div class="pa"><small>見込み ${pc(G.pullChance(w, r))}</small><button class="fuda red" data-pull="${r.id}" type="button">引き抜く</button></div></div>`).join('') : '<div class="note">近くに引き抜ける武将はいない。</div>');
    } else if (t === 'gift') {
      const items = ITEMS.filter(i => game.items && game.items[i.id].owner === game.player);
      html += `<div class="sec">家臣に褒美を与える（1人1季節に1回）</div>` + mine().map(b => `<div class="prow"><div><b>${ui.esc(b.name)}</b> <small>${pn(b.prov)}</small><br><small>忠誠 <b class="${b.loyalty < 45 ? 'warn' : ''}">${b.loyalty}</b></small></div><div class="pa"><select class="sel" data-sel="${b.id}"><option value="gold">金200</option>${items.map(i => `<option value="${i.id}">${i.name}（${i.kind}）</option>`).join('')}</select><button class="fuda red" data-gift="${b.id}" type="button">与える</button></div></div>`).join('');
    } else if (t === 'appt') {
      html += `<div class="sec">国の城主を決める（城主は忠誠が上がり、政治が高いほど収入が増える）</div>` + G.ownedBy(game.player).map(pr => { const vs = G.vassals(pr.id), lord = game.prov[pr.id].lord; return `<div class="prow"><div><b>${pr.name}</b><br><small>城主：${lord ? ui.esc(BUSHO.find(b => b.id === lord).name) : 'なし'}</small></div><div class="pa">${vs.length ? `<select class="sel" data-asel="${pr.id}">${vs.map(b => `<option value="${b.id}" ${b.id === lord ? 'selected' : ''}>${ui.esc(b.name)}（政${b.sei}）</option>`).join('')}</select><button class="fuda red" data-appt="${pr.id}" type="button">任命</button>` : '<small>武将がいない</small>'}</div></div>`; }).join('');
    } else if (t === 'move') {
      const own = G.ownedBy(game.player);
      html += `<div class="sec">武将を自分の国へ移す（金はかからない・1人1季節に1回・働いたあとは動けない）</div>` + mine().map(b => { const ok = b.mvTurn !== game.turn && !game.acted.has(b.id) && G.vassals(b.prov).length > 1; return `<div class="prow"><div><b>${ui.esc(b.name)}</b> <small>いま ${pn(b.prov)}</small><br><small>${b.mvTurn === game.turn ? '今季は移動ずみ' : game.acted.has(b.id) ? '今季は働いたので動けない' : G.vassals(b.prov).length <= 1 ? '国に一人だけなので動けない' : ''}</small></div><div class="pa"><select class="sel" data-msel="${b.id}">${own.filter(p => p.id !== b.prov).map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select><button class="fuda" data-mv="${b.id}" type="button" ${ok && own.length > 1 ? '' : 'disabled'}>移す</button></div></div>`; }).join('');
    } else if (t === 'tea') {
      const tea = ITEMS.filter(i => i.kind === '茶器' && game.items && game.items[i.id].owner === game.player);
      html += whoBar() + `<div class="sec">茶会（金100）</div><div class="note">茶器を持っていると開ける。同じ国の家臣みなの忠誠が上がり、主催者の魅力もわずかに上がる。持っている茶器：${tea.length ? tea.map(i => i.name).join('、') : 'なし（堺で買える）'}</div><div class="dlg-btns"><button class="fuda red" id="doTea" type="button" ${w && tea.length ? '' : 'disabled'}>茶会を開く</button></div>`;
    } else if (t === 'book') {
      const bk = Book.load(), mode = CFG.entry === 'direct' ? '自軍にすぐ入る' : '浪人として登場（登用で家臣に）';
      html += `<div class="sec">武将帳の武将を登場させる（いまの設定：${mode}）</div>` + (bk.length ? bk.map(e => `<div class="prow"><div><b><span class="star">★</span>${ui.esc(e.fam + e.given)}</b> <small>${ui.esc(e.heishu)}</small><br><span class="mini">統${e.st.lead} 武${e.st.bu} 知${e.st.chi} 政${e.st.sei} 魅${e.st.mi}</span></div><div class="pa">${Custom.entered(e) ? '<small>登場ずみ</small>' : `<button class="fuda red" data-bk="${e.id}" type="button">登場させる</button>`}</div></div>`).join('') : '<div class="note">武将帳が空です。タイトル画面の「武将帳」から作れます。</div>') + '<div class="note">登場のしかたは、タイトル画面の「武将帳」で変えられます。</div>';
    } else if (t === 'fire') {
      html += `<div class="sec">追放（元にもどせません）</div>` + mine().map(b => `<div class="prow"><div><b>${ui.esc(b.name)}</b> <small>${pn(b.prov)}・忠誠 ${b.loyalty}</small></div><div class="pa"><button class="fuda" data-fire="${b.id}" type="button" ${b.id === 'oda_nobunaga' ? 'disabled' : ''}>追放</button></div></div>`).join('');
    }
    html += '<div class="dlg-btns"><button class="fuda" id="jClose" type="button">とじる</button></div>';
    const body = ui.showSheet('人事', `金 ${fmt(G.totals(game.player).gold)}`, html, true); bind(body); body.querySelector('#jClose').onclick = ui.closeSheet;
    $q(body, '[data-rec]').forEach(b => b.onclick = () => { const r = BUSHO.find(x => x.id === b.getAttribute('data-rec')); act('登用', [['担当', w.name], ['相手', r.name], ['見込み', pc(G.recruitChanceRonin(w, r))], ['金', `−100（残り ${fmt(game.prov[w.prov].gold - 100)}）`, 'minus']], '登用する', () => G.recruitRonin(w.id, r.id)); });
    $q(body, '[data-pull]').forEach(b => b.onclick = () => { const r = BUSHO.find(x => x.id === b.getAttribute('data-pull')); act('引き抜き', [['担当', w.name], ['相手', `${r.name}（${dn(r.daimyo)}家）`], ['見込み', pc(G.pullChance(w, r))], ['金', `−300（残り ${fmt(game.prov[w.prov].gold - 300)}）`, 'minus'], ['失敗すると', `${dn(r.daimyo)}家との仲が悪くなる`]], '引き抜く', () => G.poach('pull', w.id, r.id)); });
    $q(body, '[data-gift]').forEach(b => b.onclick = () => { const id = b.getAttribute('data-gift'), v = body.querySelector(`[data-sel="${id}"]`).value, bs = BUSHO.find(x => x.id === id); act('褒美', [['相手', bs.name], ['与えるもの', v === 'gold' ? '金200' : ITEM_BY_ID[v].name], ['忠誠', `${bs.loyalty} → ${Math.min(100, bs.loyalty + (v === 'gold' ? 8 : Math.max(10, Math.min(30, Math.round(ITEM_BY_ID[v].value / 100)))))}`]], '与える', () => G.reward(id, v)); });
    $q(body, '[data-appt]').forEach(b => b.onclick = () => { const pid = b.getAttribute('data-appt'), id = body.querySelector(`[data-asel="${pid}"]`).value; act('任命', [['国', pn(pid)], ['城主', BUSHO.find(x => x.id === id).name]], '任命する', () => G.appoint(pid, id)); });
    $q(body, '[data-mv]').forEach(b => b.onclick = () => { const id = b.getAttribute('data-mv'), pid = body.querySelector(`[data-msel="${id}"]`).value, bs = BUSHO.find(x => x.id === id); act('異動', [['武将', bs.name], ['移動', `${pn(bs.prov)} → ${pn(pid)}`], ['金', 'かからない']], '移す', () => G.relocate(id, pid)); });
    $q(body, '[data-fire]').forEach(b => b.onclick = () => { const id = b.getAttribute('data-fire'); act('追放', [['武将', BUSHO.find(x => x.id === id).name], ['追放すると', '浪人になる']], '追放する', () => G.dismiss(id)); });
    $q(body, '[data-bk]').forEach(b => b.onclick = () => { const e = Book.load().find(x => x.id === b.getAttribute('data-bk')), direct = CFG.entry === 'direct', pid = game.prov[J.pid] ? J.pid : G.ownedBy(game.player)[0].id;
      act('武将を登場させる', [['武将', e.fam + e.given], ['登場のしかた', direct ? '自軍にすぐ入る' : '浪人として登場（登用で家臣に）'], ['場所', pn(pid)]], '登場させる', () => { const c = Custom.enter(e, direct ? 'direct' : 'ronin', game.player, pid, game.year); return c ? { ok: true, msg: direct ? `${c.name}が家臣に加わった！` : `${c.name}が${pn(pid)}に現れた（人事の「登用」で家臣にできる）` } : { ok: false, msg: 'すでに登場している' }; }); });
    const tb = body.querySelector('#doTea'); if (tb) tb.onclick = () => act('茶会', [['主催', w.name], ['金', `−100（残り ${fmt(game.prov[w.prov].gold - 100)}）`, 'minus']], '開く', () => G.teaParty(w.id));
  }

  // ---------- 外交 ----------
  function gaiko() { J.msg = null; renderG(); }
  function renderG() {
    const me = game.player, w = who(), mp = new Set(G.ownedBy(me).flatMap(p => p.neighbors)), near = [...new Set([...mp].map(p => game.owners[p]).filter(x => x && x !== me))];
    const others = Object.keys(DAIMYO_BY_ID).filter(d => d !== me && G.ownedBy(d).length && !near.includes(d));
    const list = (J.gk === 'near' ? near : others);
    const row = d => { const pt = G.pactOf(d, me), rel = G.relOf(me, d); return `<div class="prow"><div><b>${dn(d)}家</b> <small>${G.ownedBy(d).length}国</small><br><small>友好 ${rel}${pt ? `・<b class="ok">同盟中</b>（あと${Math.ceil((pt.until - game.turn) / 4 * 10) / 10}年${pt.marry ? '・婚姻' : ''}）` : ''}</small></div><div class="pa"><button class="fuda" data-g="gift|${d}" type="button">親善</button>${pt ? `<button class="fuda" data-g="marry|${d}" type="button" ${pt.marry ? 'disabled' : ''}>婚姻</button><button class="fuda" data-g="brk|${d}" type="button">破棄</button>` : `<button class="fuda red" data-g="ally|${d}" type="button">同盟</button>`}</div></div>`; };
    // 降伏勧告・調略
    let sur = '', plot = '';
    if (w) {
      const fp = PROVINCE_BY_ID[w.prov]; sur = fp.neighbors.filter(n => game.owners[n] && game.owners[n] !== me && !G.pactOf(game.owners[n], me)).map(n => `<div class="prow"><div><b>${pn(n)}</b> <small>${dn(game.owners[n])}家・兵${fmt(game.prov[n].troops)}（こちら ${fmt(game.prov[w.prov].troops)}）</small></div><div class="pa"><small>見込み ${pc(G.surrenderChance(w, n))}</small><button class="fuda red" data-g="sur|${n}" type="button">降伏勧告</button></div></div>`).join('');
      plot = G.foesNear(w).map(r => `<div class="prow"><div><b>${ui.esc(r.name)}</b> <small>${dn(r.daimyo)}家・忠誠${r.loyalty}</small></div><div class="pa"><small>見込み ${pc(G.plotChance(w, r))}</small><button class="fuda red" data-g="plot|${r.id}" type="button">調略</button></div></div>`).join('');
    }
    const html = `${msgHtml()}${whoBar()}
      <div class="tabs"><button class="tab${J.gk === 'near' ? ' on' : ''}" data-gk="near" type="button">隣り合う家</button><button class="tab${J.gk === 'far' ? ' on' : ''}" data-gk="far" type="button">遠くの家</button></div>
      ${list.length ? list.map(row).join('') : '<div class="note">該当する家はない。</div>'}
      <div class="sec">降伏勧告（金100・担当の国の兵が多いほど成功しやすい）</div>${sur || '<div class="note">隣に勧告できる国はない。</div>'}
      <div class="sec">調略（金400・知略が高いほど、相手の忠誠が低いほど成功しやすい）</div>${plot || '<div class="note">近くに調略できる武将はいない。</div>'}
      <div class="note">同盟中の家は攻められない（攻める前に破棄が必要）。友好25以上で同盟を申し込める。</div>
      <div class="dlg-btns"><button class="fuda" id="jClose" type="button">とじる</button></div>`;
    const body = ui.showSheet('外交', `担当：${w ? ui.esc(w.name) : 'なし'}`, html, true); bind(body); body.querySelector('#jClose').onclick = ui.closeSheet;
    $q(body, '[data-gk]').forEach(b => b.onclick = () => { J.gk = b.getAttribute('data-gk'); renderG(); });
    $q(body, '[data-g]').forEach(b => b.onclick = () => {
      const [k, v] = b.getAttribute('data-g').split('|'), run = () => { J.msg = k === 'gift' ? G.gift(w.id, v) : k === 'ally' ? G.ally(w.id, v) : k === 'marry' ? G.marry(w.id, v) : k === 'brk' ? G.breakPact(v) : k === 'sur' ? G.surrender(w.id, v) : G.poach('plot', w.id, v); ui.refresh(); if (J.msg.taken && window.TenkaMap) TenkaMap.setOwners(game.owners); renderG(); };
      const lab = { gift: ['親善', '贈る', 300], ally: ['同盟', '申し込む', 200], marry: ['婚姻', '結ぶ', 500], brk: ['同盟の破棄', '破棄する', 0], sur: ['降伏勧告', '勧告する', 100], plot: ['調略', '仕掛ける', 400] }[k];
      const rows = []; if (k !== 'brk') rows.push(['担当', w ? w.name : '']); if (lab[2]) rows.push(['金', `−${lab[2]}`, 'minus']); if (k === 'ally') rows.push(['見込み', pc(G.allyChance(w, v))]); if (k === 'brk') rows.push(['破棄すると', '友好が −50 になる']);
      ui.confirm(lab[0], rows, lab[1], run, () => renderG());
    });
    if (!w) $q(body, '[data-g]').forEach(b => { if (!/brk/.test(b.getAttribute('data-g'))) b.disabled = true; });
  }

  // ---------- 堺の商人 ----------
  function sakai(pid) {
    const owned = G.ownedBy(game.player).map(p => p.id); if (!owned.includes(J.pid)) J.pid = owned.includes(pid) ? pid : owned[0]; J.msg = J.msg && J.msgS ? J.msg : null; renderS();
  }
  function renderS() {
    G.ST5(); const p = game.prov[J.pid], mk = ITEMS.filter(i => game.items[i.id].owner === 'market'), my = ITEMS.filter(i => game.items[i.id].owner === game.player), price = game.rice;
    const html = `${msgHtml()}<div class="sec">取引する国</div><div class="who">${G.ownedBy(game.player).map(x => `<button class="wbtn${x.id === J.pid ? ' sel' : ''}" data-pp="${x.id}" type="button">${x.name}<small>金${fmt(game.prov[x.id].gold)}・米${fmt(game.prov[x.id].food)}</small></button>`).join('')}</div>
      <div class="sec">兵糧（米）　いまの値段：100につき金${price}（${['春','夏','秋','冬'][game.season]}）</div><div class="note">秋は安く、春・夏は高い。売るときは買値の8割。</div>
      <div class="prow"><div><b>兵糧</b><br><small>${pn(J.pid)}：${fmt(p.food)}</small></div><div class="pa"><input type="number" inputmode="numeric" min="1" class="numin" id="riceN" placeholder="数"><button class="fuda red" data-r="buy" type="button">買う</button><button class="fuda" data-r="sell" type="button">売る</button></div></div>
      <div class="sec">茶器・家宝（数に限りがある）</div>
      ${mk.length ? mk.map(i => `<div class="prow"><div><b>${i.name}</b> <small>${i.kind}</small><br><small>${i.desc}</small></div><div class="pa"><small>金${fmt(G.itemBuyPrice(i.id))}</small><button class="fuda red" data-ib="${i.id}" type="button">買う</button></div></div>`).join('') : '<div class="note">堺の店に、いまは品がない。</div>'}
      <div class="sec">蔵にある品</div>
      ${my.length ? my.map(i => { const h = game.items[i.id].holder; return `<div class="prow"><div><b>${i.name}</b> <small>${i.kind}${h ? '・' + ui.esc((BUSHO.find(b => b.id === h) || {}).name || '') + 'に下賜' : ''}</small></div><div class="pa"><small>売値 金${fmt(G.itemSellPrice(i.id))}</small><button class="fuda" data-is="${i.id}" type="button">売る</button></div></div>`; }).join('') : '<div class="note">茶器・家宝は持っていない。</div>'}
      <div class="note">鉄砲と馬は「軍事」の「武器購入」で買います。</div>
      <div class="dlg-btns"><button class="fuda" id="jClose" type="button">とじる</button></div>`;
    const body = ui.showSheet('堺の商人', `${pn(J.pid)}　金 ${fmt(p.gold)}　兵糧 ${fmt(p.food)}`, html, true); body.querySelector('#jClose').onclick = ui.closeSheet;
    const done = r => { J.msg = r; J.msgS = true; ui.refresh(); renderS(); };
    $q(body, '[data-pp]').forEach(b => b.onclick = () => { J.pid = b.getAttribute('data-pp'); J.msg = null; renderS(); });
    $q(body, '[data-r]').forEach(b => b.onclick = () => { const k = b.getAttribute('data-r'), n = Math.floor(+body.querySelector('#riceN').value); if (!(n > 0)) return done({ ok: false, msg: '数を入れてください' }); const c = Math.ceil(n * price / 100);
      ui.confirm(k === 'buy' ? '兵糧を買う' : '兵糧を売る', [['国', pn(J.pid)], ['兵糧', fmt(n)], ['金', k === 'buy' ? `−${fmt(c)}（残り ${fmt(p.gold - c)}）` : `+${fmt(Math.floor(c * 0.8))}`, k === 'buy' ? 'minus' : '']], k === 'buy' ? '買う' : '売る', () => done(G.sakaiRice(J.pid, k, n)), () => renderS()); });
    $q(body, '[data-ib]').forEach(b => b.onclick = () => { const id = b.getAttribute('data-ib'); ui.confirm('茶器・家宝を買う', [['品', ITEM_BY_ID[id].name], ['金', `−${fmt(G.itemBuyPrice(id))}（残り ${fmt(p.gold - G.itemBuyPrice(id))}）`, 'minus']], '買う', () => done(G.sakaiItem(J.pid, 'buy', id)), () => renderS()); });
    $q(body, '[data-is]').forEach(b => b.onclick = () => { const id = b.getAttribute('data-is'); ui.confirm('売る', [['品', ITEM_BY_ID[id].name], ['金', `+${fmt(G.itemSellPrice(id))}`]], '売る', () => done(G.sakaiItem(J.pid, 'sell', id)), () => renderS()); });
  }
  function init(u) { ui = u; G = u.Game; game = u.game; G.ST5(); }
  return { init, open, gaiko, sakai };
})();
