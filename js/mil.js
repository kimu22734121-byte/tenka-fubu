// 天下布武伝 軍事の画面（徴兵・訓練・武器購入・出兵）
'use strict';
const MilitaryUI = (() => {
  let ui, st;
  const $q = (el, s) => el.querySelectorAll(s);
  const init = u => { ui = u; return { open }; };
  const open = pid => { st = { pid, view: 'menu', bid: null, msg: null, ok: true, to: null, units: [] }; render(); };
  const G = () => ui.Game, fmt = n => ui.Game.fmt(n);
  const prov = () => ui.game.prov[st.pid];
  const free = () => G().vassals(st.pid).filter(G().canAct);

  function whoBar() {
    const vs = G().vassals(st.pid), fr = free();
    if (!fr.some(b => b.id === st.bid)) st.bid = fr.length ? fr.slice().sort((a, b) => b.lead - a.lead)[0].id : null;
    return `<div class="sec">担当する武将（1人1季節に1つ）</div><div class="who">${vs.map(b => `<button class="wbtn${b.id === st.bid ? ' sel' : ''}" data-b="${b.id}" ${G().canAct(b) ? '' : 'disabled'}>${ui.esc(b.name)}${G().canAct(b) ? '' : '（済）'}<small>統${b.lead} 武${b.bu} 魅${b.mi}</small></button>`).join('')}</div>
      ${st.msg ? `<div class="res${st.ok ? '' : ' ng'}">${ui.esc(st.msg)}</div>` : ''}`;
  }
  const summary = () => {
    const p = prov(), tb = Object.entries(p.tb).filter(([, n]) => n > 0);
    return `<div class="tbline">${tb.map(([t, n]) => `<span class="tbchip"><b>${HEISHU_BY_ID[t].mark}</b>${t} ${fmt(n)}</span>`).join('') || '<span class="note">兵はいない</span>'}</div>
      <div class="stats"><div class="stat"><small>兵数</small><b>${fmt(p.troops)}</b></div><div class="stat"><small>訓練 ${p.train}</small><div class="bar"><i style="width:${p.train}%;background:linear-gradient(90deg,#a0281a,#d8683a)"></i></div></div>
      <div class="stat"><small>士気 ${p.morale}</small><div class="bar"><i style="width:${p.morale}%;background:linear-gradient(90deg,#6a4a9a,#a88ad0)"></i></div></div>
      <div class="stat sm"><small>馬</small><b>${fmt(p.goods['馬'])}</b></div><div class="stat sm"><small>鉄砲</small><b>${fmt(p.goods['鉄砲'])}</b></div></div>`;
  };
  const sheet = (title, html) => {
    const p = prov(), pr = PROVINCE_BY_ID[st.pid];
    const body = ui.showSheet(`${title}　${pr.name}`, `金 ${fmt(p.gold)}　兵糧 ${fmt(p.food)}`, (st.view !== 'menu' ? '<button class="chip" id="mBack">← 軍事にもどる</button>' : '') + html, true);
    const back = body.querySelector('#mBack'); if (back) back.onclick = () => { st.view = 'menu'; st.msg = null; render(); };
    $q(body, '[data-b]').forEach(b => b.onclick = () => { st.bid = b.getAttribute('data-b'); st.msg = null; render(); });
    return body;
  };
  // 費用を見せて、確認ボタンを押したら実行する
  function ask(title, rows, label, run) { ui.confirm(title, rows, label, () => did(run()), () => render()); }
  const did = r => { st.msg = r.msg; st.ok = r.ok; st.bid = null; render(); ui.refresh(); };

  function render() { ({ menu, draft, train, buy, march })[st.view](); }

  function menu() {
    const body = sheet('軍事', `${summary()}<div class="sec">命令</div><div class="cmdlist">
      ${[['draft', '徴', '徴兵', '兵種を選んで兵を集める。金と兵糧を使い、民忠が下がる。'], ['train', '練', '訓練', '兵を鍛えて訓練度と士気を上げる。（統率）'], ['buy', '買', '武器購入', '馬と鉄砲を買い入れる。騎馬・鉄砲の徴兵に必要。'], ['march', '陣', '出兵', '隣の国へ攻め込む。武将を大将にして最大5部隊。']]
        .map(([v, ic, nm, ds]) => `<button class="cmdbtn" data-v="${v}"><span class="ic">${ic}</span><b>${nm}</b><span class="cost"></span><span class="ds">${ds}</span></button>`).join('')}</div>
      ${free().length ? '' : '<div class="note">この国の武将は、みな命令を出し終えた。</div>'}`);
    $q(body, '[data-v]').forEach(b => b.onclick = () => { st.view = b.getAttribute('data-v'); st.msg = null; render(); });
  }

  function askDraft(type, n) {
    const p = prov(), h = HEISHU_BY_ID[type], pid = st.pid, who = BUSHO.find(x => x.id === st.bid);
    let m = Math.min(n, G().troopCap(p) - p.troops); if (h.needs) m = Math.min(m, p.goods[h.needs]); m = Math.max(0, m);
    const gold = Math.ceil(m * h.gold), food = Math.ceil(m * h.food), unrest = Math.max(1, Math.round(m / (p.koku / 10000 * 35)));
    const rows = [['担当', who ? who.name : ''], ['兵種', `${type} ${fmt(m)}人${m < n ? `（上限・在庫のため ${fmt(n)}→${fmt(m)}）` : ''}`], ['金', `−${fmt(gold)}（残り ${fmt(p.gold - gold)}）`, 'minus'], ['兵糧', `−${fmt(food)}（残り ${fmt(p.food - food)}）`, 'minus']];
    if (h.needs) rows.push([h.needs, `−${fmt(m)}（残り ${fmt(p.goods[h.needs] - m)}）`, 'minus']);
    rows.push(['民忠', `−${unrest}`, 'minus']);
    ask(`徴兵　${PROVINCE_BY_ID[pid].name}`, rows, '徴兵する', () => G().draft(pid, st.bid, type, n));
  }
  function draft() {
    const p = prov(), pid = st.pid, pr = PROVINCE_BY_ID[pid], wb = whoBar(), who = !!st.bid;
    const rows = HEISHU.map(h => {
      const ok = ui.Game.heishuAllowed(h, pid);
      const why = !ok ? (h.since && ui.game.year < h.since ? `${h.since}年（鉄砲伝来）から` : '海沿いの国だけ') : '';
      const stock = h.needs ? `<small>${h.needs} 在庫 ${fmt(p.goods[h.needs])}</small>` : '';
      return `<div class="drow${ok ? '' : ' off'}"><span class="ic sm">${h.mark}</span><div class="dn"><b>${h.id}</b><small>${h.desc}${h.adv ? '【' + h.adv + '】' : ''}</small><small>100人：金${Math.round(h.gold * 100)}・兵糧${Math.round(h.food * 100)} ${stock}</small></div>
        <div class="sz">${ok ? G().SIZES.map(n => `<button class="szbtn" data-t="${h.id}" data-n="${n}" ${who ? '' : 'disabled'}>${n}</button>`).join('') + `<span class="numgo"><input type="number" inputmode="numeric" min="1" class="numin" data-in="${h.id}" placeholder="人数"><button class="szbtn" data-go="${h.id}" ${who ? '' : 'disabled'}>徴兵</button></span>` : `<small class="why">${why}</small>`}</div></div>`;
    }).join('');
    const body = sheet('徴兵', `${wb}<div class="note">この国が集められる兵の上限は ${fmt(G().troopCap(p))}人（いま ${fmt(p.troops)}人）</div><div class="dlist">${rows}</div>`);
    $q(body, '[data-t]').forEach(b => b.onclick = () => askDraft(b.getAttribute('data-t'), +b.getAttribute('data-n')));
    $q(body, '[data-go]').forEach(b => b.onclick = () => { const t = b.getAttribute('data-go'), n = Math.floor(+body.querySelector(`[data-in="${t}"]`).value); if (n > 0) askDraft(t, n); else did({ ok: false, msg: '人数を数字で入れてください' }); });
  }
  function train() {
    const p = prov(), wb = whoBar(), who = !!st.bid;
    const body = sheet('訓練', `${wb}${summary()}<div class="cmdlist"><button class="cmdbtn" id="doTrain" ${who && p.train < 100 ? '' : 'disabled'}><span class="ic">練</span><b>訓練する</b><span class="cost">金 80・兵糧 150</span><span class="ds">訓練度が上がる（統率が高いほど効く）。士気も少し上がる。</span></button></div>`);
    body.querySelector('#doTrain').onclick = () => { const who = BUSHO.find(x => x.id === st.bid); ask(`訓練　${PROVINCE_BY_ID[st.pid].name}`, [['担当', who ? who.name : ''], ['内容', `訓練度 ${p.train} が上がる（統率しだい）`], ['金', `−80（残り ${fmt(p.gold - 80)}）`, 'minus'], ['兵糧', `−150（残り ${fmt(p.food - 150)}）`, 'minus']], '訓練する', () => G().train(st.pid, st.bid)); };
  }
  function askBuy(id, n) {
    const p = prov(), g = GOODS.find(x => x.id === id), who = BUSHO.find(x => x.id === st.bid), gold = g.price * n;
    ask(`武器購入　${PROVINCE_BY_ID[st.pid].name}`, [['担当', who ? who.name : ''], ['品', `${g.name} ${fmt(n)}${g.unit}（1${g.unit} 金${g.price}）`], ['金', `−${fmt(gold)}（残り ${fmt(p.gold - gold)}）`, 'minus']], '購入する', () => G().buy(st.pid, st.bid, id, n));
  }
  function buy() {
    const p = prov(), wb = whoBar(), who = !!st.bid;
    const rows = GOODS.map(g => {
      const ok = !g.since || ui.game.year >= g.since;
      return `<div class="drow${ok ? '' : ' off'}"><span class="ic sm">${g.name[0]}</span><div class="dn"><b>${g.name}</b><small>1${g.unit} 金${g.price}　在庫 ${fmt(p.goods[g.id])}　（${g.for}の徴兵に必要）</small></div>
        <div class="sz">${ok ? [100, 300, 500].map(n => `<button class="szbtn" data-g="${g.id}" data-n="${n}" ${who && p.gold >= g.price * n ? '' : 'disabled'}>${n}</button>`).join('') + `<span class="numgo"><input type="number" inputmode="numeric" min="1" class="numin" data-bin="${g.id}" placeholder="数"><button class="szbtn" data-bgo="${g.id}" ${who ? '' : 'disabled'}>購入</button></span>` : `<small class="why">${g.since}年（鉄砲伝来）から</small>`}</div></div>`;
    }).join('');
    const body = sheet('武器購入', `${wb}<div class="note">堺の商人との取引は、あとの段階でくわしくなります。いまは国から直接買い入れます。</div><div class="dlist">${rows}</div>`);
    $q(body, '[data-bgo]').forEach(b => b.onclick = () => { const t = b.getAttribute('data-bgo'), n = Math.floor(+body.querySelector(`[data-bin="${t}"]`).value); if (n > 0) askBuy(t, n); else did({ ok: false, msg: '数を入れてください' }); });
    $q(body, '[data-g]').forEach(b => b.onclick = () => askBuy(b.getAttribute('data-g'), +b.getAttribute('data-n')));
  }

  // ---- 出兵 ----
  const usedOf = (idx, type) => st.units.reduce((s, u, i) => s + (i !== idx && u.type === type ? u.n : 0), 0);
  const remain = (idx, type) => Math.max(0, prov().tb[type] - usedOf(idx, type));
  function fixUnits() {
    const p = prov(), fr = free(), taken = new Set();
    st.units = st.units.filter(u => fr.some(b => b.id === u.bid) && !taken.has(u.bid) && taken.add(u.bid));
    st.units.forEach((u, i) => { if (!(p.tb[u.type] > 0)) { const t = Object.keys(p.tb).find(t => p.tb[t] > 0); u.type = t || u.type; } u.n = Math.max(0, Math.min(u.n, remain(i, u.type))); });
  }
  function addUnit() {
    const fr = free().filter(b => !st.units.some(u => u.bid === b.id)); if (!fr.length || st.units.length >= 5) return;
    const b = fr.sort((a, c) => (c.lead + c.bu) - (a.lead + a.bu))[0], p = prov();
    const t = (p.tb[b.heishu] > 0 && ui.Game.heishuAllowed(HEISHU_BY_ID[b.heishu], st.pid) ? b.heishu : null) || Object.keys(p.tb).sort((a, c) => p.tb[c] - p.tb[a])[0];
    st.units.push({ bid: b.id, type: t, n: 0 }); const i = st.units.length - 1; st.units[i].n = Math.min(remain(i, t), 1000);
  }
  function autoUnits() {
    const p = prov(), fr = free().sort((a, c) => (c.lead + c.bu) - (a.lead + a.bu)).slice(0, 5), types = Object.keys(p.tb).filter(t => p.tb[t] > 0).sort((a, c) => p.tb[c] - p.tb[a]);
    st.units = []; if (!types.length) return;
    fr.slice(0, Math.min(fr.length, types.length, 5)).forEach((b, i) => { const t = types[i]; st.units.push({ bid: b.id, type: t, n: Math.floor(p.tb[t] * 0.7 / 100) * 100 }); });
    st.units = st.units.filter(u => u.n > 0);
  }
  function march() {
    const me = ui.game.player, pr = PROVINCE_BY_ID[st.pid], p = prov();
    const targets = pr.neighbors.filter(n => ui.game.owners[n] !== me);
    if (!targets.some(n => n === st.to)) st.to = null;
    fixUnits();
    const sel = st.to && ui.game.prov[st.to], selOwner = st.to && ui.game.owners[st.to];
    const dv = st.to ? (selOwner ? G().vassals(st.to).length : 0) : 0;
    const sendN = st.units.reduce((s, u) => s + u.n, 0), food = Math.round(sendN * 0.6), fr = free();
    const ratio = sel ? sendN / Math.max(1, sel.troops * (1 + sel.wall / 300)) : 0;
    const rate = !sel || !sendN ? '' : ratio > 1.8 ? '圧倒的に有利' : ratio > 1.3 ? '有利' : ratio > 0.9 ? '五分五分' : ratio > 0.6 ? '不利' : '無謀';
    const optN = (u, i) => { const max = Math.floor(remain(i, u.type) / 100) * 100, a = []; for (let n = 0; n <= max; n += 100) a.push(n); if (u.n && !a.includes(u.n)) a.push(u.n); return a.sort((x, y) => x - y).map(n => `<option value="${n}" ${n === u.n ? 'selected' : ''}>${fmt(n)}人</option>`).join(''); };
    const rows = st.units.map((u, i) => `<div class="urow" data-i="${i}">
      <select data-f="bid">${G().vassals(st.pid).filter(b => G().canAct(b) && (b.id === u.bid || !st.units.some(x => x.bid === b.id))).map(b => `<option value="${b.id}" ${b.id === u.bid ? 'selected' : ''}>${ui.esc(b.name)}（統${b.lead} 武${b.bu}）</option>`).join('')}</select>
      <select data-f="type">${Object.keys(p.tb).filter(t => p.tb[t] > 0 || t === u.type).map(t => `<option value="${t}" ${t === u.type ? 'selected' : ''}>${t}（${fmt(remain(i, t))}）</option>`).join('')}</select>
      <select data-f="n">${optN(u, i)}</select><button class="chip" data-del="${i}">外す</button></div>`).join('');
    const body = sheet('出兵', `${st.msg ? `<div class="res ng">${ui.esc(st.msg)}</div>` : ''}
      <div class="sec">攻める国</div>
      <div class="chips">${targets.map(n => { const o = ui.game.owners[n], d = o ? DAIMYO_BY_ID[o] : null; return `<button class="chip${st.to === n ? ' on' : ''}" data-to="${n}"><i style="background:${d ? d.color : '#b9ae95'}"></i>${n}</button>`; }).join('') || '<span class="note">攻められる隣国がない</span>'}</div>
      ${sel ? `<div class="note">${ui.esc(selOwner ? DAIMYO_BY_ID[selOwner].name + '家' : '空き国')}の${st.to}：兵 ${fmt(sel.troops)}・城壁 ${sel.wall}・士気 ${sel.morale}・守りの武将 ${dv}人</div>` : ''}
      <div class="sec">部隊（最大5・大将ごとに兵種と兵数）</div>
      ${rows || '<div class="note">部隊がありません。「おまかせ編成」か「部隊を追加」を押してください。</div>'}
      <div class="dlg-btns" style="margin-top:8px"><button class="fuda small" id="uAdd" type="button" ${fr.length > st.units.length && st.units.length < 5 ? '' : 'disabled'}>部隊を追加</button><button class="fuda small" id="uAuto" type="button" ${fr.length ? '' : 'disabled'}>おまかせ編成</button></div>
      <div class="res" style="margin-top:10px">出兵 ${fmt(sendN)}人・兵糧 ${fmt(food)}（残り ${fmt(p.food)}）${rate ? `　戦力の目安：<b>${rate}</b>` : ''}</div>
      <div class="dlg-btns"><button class="fuda red" id="uGo" type="button" ${st.to && sendN > 0 && food <= p.food ? '' : 'disabled'}>出陣！（戦場で指揮）</button><button class="fuda" id="uQuick" type="button" ${st.to && sendN > 0 && food <= p.food ? '' : 'disabled'}>すばやく決着</button></div>`);
    $q(body, '[data-to]').forEach(b => b.onclick = () => { st.to = b.getAttribute('data-to'); st.msg = null; march(); });
    $q(body, '.urow').forEach(r => { const i = +r.getAttribute('data-i'); $q(r, 'select').forEach(s => s.onchange = () => {
      const f = s.getAttribute('data-f'), u = st.units[i]; if (f === 'n') u.n = +s.value; else { u[f] = s.value; if (f === 'type') u.n = Math.min(u.n, remain(i, u.type)); }
      march(); }); });
    $q(body, '[data-del]').forEach(b => b.onclick = () => { st.units.splice(+b.getAttribute('data-del'), 1); march(); });
    body.querySelector('#uAdd').onclick = () => { addUnit(); march(); };
    body.querySelector('#uAuto').onclick = () => { autoUnits(); march(); };
    const go = manual => {
      const r = G().march(st.pid, st.to, st.units.filter(u => u.n > 0).map(u => ({ bid: u.bid, type: u.type, n: u.n })), manual);
      if (!r.ok) { st.msg = r.msg; march(); return; }
      const to = st.to, from = st.pid; ui.closeSheet();
      if (manual) { r.ctx.playerSide = 'A'; ui.fieldBattle(from, to, r.ctx); } else ui.battleDone(from, to, r.rep);
    };
    body.querySelector('#uGo').onclick = () => go(true);
    body.querySelector('#uQuick').onclick = () => go(false);
  }
  return { init };
})();
