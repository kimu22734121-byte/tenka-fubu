// 天下布武伝 画面の制御（第2段階：大名選択→地図→内政の命令→ターン進行）
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const scenario = SCENARIOS[0];
  const SEASONS = Game.SEASONS;
  const ERAS = [[1596, '慶長'], [1593, '文禄'], [1573, '天正'], [1570, '元亀'], [1558, '永禄'], [1555, '弘治'], [1532, '天文']];
  const KANJI = '〇一二三四五六七八九';
  const kanjiNum = n => n === 1 ? '元' : n < 10 ? KANJI[n] : n < 20 ? '十' + (n % 10 ? KANJI[n % 10] : '') : KANJI[Math.floor(n / 10)] + '十' + (n % 10 ? KANJI[n % 10] : '');
  const wareki = y => { const e = ERAS.find(e => y >= e[0]); return e ? e[1] + kanjiNum(y - e[0] + 1) + '年' : y + '年'; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = Game.fmt;

  Game.init(scenario, null);
  const game = Game.state;
  let curPid = null, busy = false;

  const valClass = v => v >= 90 ? 'top' : v >= 80 ? 'hi' : '';
  const power = b => b.lead + b.bu + b.chi + b.sei + b.mi;
  const bushoIn = pid => BUSHO.filter(b => b.prov === pid && b.status !== '死亡')
    .sort((a, b) => (b.id === 'oda_nobunaga') - (a.id === 'oda_nobunaga') || (a.status === '浪人') - (b.status === '浪人') || power(b) - power(a));

  // ---------- 上部・下部の表示 ----------
  function renderTop() {
    $('tbDate').textContent = `${wareki(game.year)}（${game.year}） ${SEASONS[game.season]}`;
    const did = game.player;
    if (!did) { ['tbDaimyo', 'tbCount', 'tbGold', 'tbFood', 'tbIdle'].forEach(i => $(i).textContent = '—'); return; }
    const t = Game.totals(did);
    $('tbDaimyo').textContent = DAIMYO_BY_ID[did].name; $('tbCount').textContent = t.n + '国';
    $('tbGold').textContent = fmt(t.gold); $('tbFood').textContent = fmt(t.food);
    const idle = Game.idleCount(did); $('tbIdle').textContent = idle + '人';
  }
  function updateCmds() {
    const mine = curPid && game.owners[curPid] === game.player && game.player;
    $('cmdNaisei').disabled = $('cmdMil').disabled = !(mine && Game.vassals(curPid).length);
    $('cmdEnd').disabled = !game.player || busy;
  }

  function renderPanel(pid) {
    curPid = pid; const body = $('panelBody');
    if (!pid) { body.innerHTML = '<div class="empty">地図の国をタップしてください</div>'; renderTop(); updateCmds(); return; }
    const p = PROVINCE_BY_ID[pid], st = game.prov[pid], did = game.owners[pid], d = did ? DAIMYO_BY_ID[did] : null;
    const bs = bushoIn(pid), mine = did && did === game.player; if (mine) setTimeout(() => tut('panel'), 400);
    body.innerHTML = `
      <div class="ph"><span class="pname">${p.name}</span><span class="pkana">${p.kana}</span><span class="region">${p.region}</span>${p.coastal ? '<span class="region" style="background:#2f5578">海沿い</span>' : ''}
        <span class="owner-chip">${monSvg(d, 42)}${d ? esc(d.name) + (d.capital === pid ? '<span class="tag">本拠</span>' : '') : '空き国'}${mine ? '<span class="tag" style="background:#b3341f">自領</span>' : ''}</span></div>
      <div class="stats">
        <div class="stat"><small>石高</small><b>${(st.koku / 10000).toFixed(st.koku % 10000 ? 1 : 0)}万石</b></div>
        <div class="stat"><small>金</small><b>${fmt(st.gold)}</b></div>
        <div class="stat"><small>兵糧</small><b>${fmt(st.food)}</b></div>
        <div class="stat"><small>兵数</small><b>${fmt(st.troops)}</b></div>
        <div class="stat"><small>民忠 ${st.loyalty}</small><div class="bar"><i style="width:${st.loyalty}%"></i></div></div>
        <div class="stat"><small>商業 ${st.comm}</small><div class="bar"><i style="width:${st.comm}%;background:linear-gradient(90deg,#c9a24a,#e6c76e)"></i></div></div>
        <div class="stat"><small>治水 ${st.flood}</small><div class="bar"><i style="width:${st.flood}%;background:linear-gradient(90deg,#3f6f9f,#6aa0c8)"></i></div></div>
        <div class="stat"><small>訓練 ${st.train}</small><div class="bar"><i style="width:${st.train}%;background:linear-gradient(90deg,#a0281a,#d8683a)"></i></div></div>
        <div class="stat"><small>士気 ${st.morale}</small><div class="bar"><i style="width:${st.morale}%;background:linear-gradient(90deg,#6a4a9a,#a88ad0)"></i></div></div>
      </div>
      <div class="tbline">${Object.entries(st.tb).filter(([, n]) => n > 0).map(([t, n]) => `<span class="tbchip"><b>${HEISHU_BY_ID[t].mark}</b>${t} ${fmt(n)}</span>`).join('')}</div>
      <div class="castle"><span>🏯</span><b>${p.castle.name}</b><small>城壁 ${st.wall}</small><div class="bar wall"><i style="width:${st.wall}%"></i></div></div>
      <div class="sec">いる武将${mine ? `（命令できる武将 ${Game.vassals(pid).filter(Game.canAct).length}人）` : ''}</div>
      <div class="bl">${bs.length ? bs.map(b => bushoRow(b, mine)).join('') : '<div class="empty" style="padding:6px">武将はいません</div>'}</div>
      <div class="sec">隣接する国</div>
      <div class="chips">${p.neighbors.map(n => { const nd = game.owners[n] ? DAIMYO_BY_ID[game.owners[n]] : null; return `<button class="chip" data-go="${n}"><i style="background:${nd ? nd.color : '#b9ae95'}"></i>${n}</button>`; }).join('')}</div>`;
    body.scrollTop = 0;
    body.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
      const to = b.getAttribute('data-go'); TenkaMap.showArrow(pid, to, 1500);
      setTimeout(() => { TenkaMap.focusOn(to); TenkaMap.select(to); }, 650);
    });
    renderTop(); updateCmds();
  }
  function bushoRow(b, mine) {
    const age = game.year - b.born, nobu = b.id === 'oda_nobunaga';
    const done = mine && b.status === '仕官中' && b.daimyo === game.player && !Game.canAct(b);
    return `<div class="bsh2${nobu ? ' nobu' : ''}${b.status === '浪人' ? ' ronin' : ''}">
      <div class="bf">${Face.svg(Face.forBusho(b), { size: 64, gold: nobu || b.custom, cloth: b.daimyo && DAIMYO_BY_ID[b.daimyo] ? DAIMYO_BY_ID[b.daimyo].color : '#6a5a40' })}</div>
      <div class="bi"><div class="nm">${b.custom ? '<span class="star">★</span>' : ''}${esc(b.name)}${nobu ? '<span class="tag" style="background:#8a5a00">別格</span>' : ''}${b.status === '浪人' ? '<span class="tag ronin">浪人</span>' : ''}${b.status === '捕虜' ? '<span class="tag" style="background:#7a3a2a">捕虜</span>' : ''}${done ? '<span class="tag" style="background:#6a5a40">済</span>' : ''}</div>
        <div class="sub">${age}歳・${esc(b.heishu)}・忠誠 ${b.loyalty}</div>
        <div class="abl">${BUSHO_STATS.map(([k, l]) => `<div>${l}<b class="${valClass(b[k])}">${b[k]}</b></div>`).join('')}</div></div>
      <div class="br">${radarSvg(b, 92)}</div></div>`;
  }
  const refresh = () => renderPanel(curPid);

  // ---------- ダイアログ（下から出る札） ----------
  function showSheet(title, note, html, flow) {
    $('sheetTitle').textContent = title; $('sheetNote').textContent = note || '';
    const body = $('sheetBody'); body.className = 'sheet-body' + (flow ? ' flow' : ''); body.innerHTML = html; body.scrollTop = 0; requestAnimationFrame(() => { body.scrollTop = 0; });
    $('overlay').classList.remove('hidden'); return body;
  }
  const closeSheet = () => $('overlay').classList.add('hidden');

  // 勢力一覧
  function openDaimyoList() {
    const list = DAIMYO.map(d => ({ d, n: Game.ownedBy(d.id).length })).sort((a, b) => b.n - a.n);
    const body = showSheet('勢力一覧', 'タップで領国を強調', list.map(({ d, n }) => `<button class="dm" data-d="${d.id}">${monSvg(d, 36)}<b>${esc(d.name)}${d.id === game.player ? ' <span class="tag" style="background:#b3341f">自</span>' : ''}</b><small>${n}国</small></button>`).join(''));
    body.querySelectorAll('.dm').forEach(b => b.onclick = () => {
      const did = b.getAttribute('data-d'), on = TenkaMap.state.focusDaimyo === did;
      TenkaMap.focusDaimyo(on ? null : did);
      if (!on) { const d = DAIMYO_BY_ID[did]; closeSheet(); TenkaMap.focusOn(d.capital, 1.6); TenkaMap.select(d.capital); }
      else closeSheet();
    });
  }

  // ---------- 人事（捕虜の登用・解放・処断） ----------
  let jMsg = null;
  function openCaptives(msg) {
    if (msg !== undefined) jMsg = msg;
    const caps = Game.captivesOf(game.player), mineLost = BUSHO.filter(b => b.status === '捕虜' && b.orig === game.player);
    const html = `${jMsg ? `<div class="res${jMsg.ok ? '' : ' ng'}">${esc(jMsg.msg)}</div>` : ''}
      <div class="sec">とらえている武将（${caps.length}人）</div>
      ${caps.length ? caps.map(b => { const pc = Math.round(Game.recruitChance(b, game.player) * 100), prot = Game.protectedB(b); return `<div class="cap"><div class="nm"><b>${esc(b.name)}</b><small>${esc(b.orig ? (DAIMYO_BY_ID[b.orig] || {}).name + '家' : '浪人')}・${game.year - b.born}歳・${esc(b.heishu)}</small></div>
        <div class="abl">${BUSHO_STATS.map(([k, l]) => `<div>${l}<b class="${valClass(b[k])}">${b[k]}</b></div>`).join('')}</div>
        <div class="cap-i">忠誠 ${b.loyalty}・野望 ${esc(b.ambition)}・登用に応じる見込み <b>${pc}%</b>${b.tries ? `（断られた ${b.tries}回）` : ''}</div>
        <div class="cap-b"><button class="fuda red" data-j="rec|${b.id}" type="button">登用</button><button class="fuda" data-j="rel|${b.id}" type="button">解放</button><button class="fuda" data-j="exe|${b.id}" type="button" ${prot ? 'disabled' : ''}>処断</button></div></div>`; }).join('') : '<div class="note">いまは、とらえている武将はいない。合戦で敵将を生け捕りにすると、ここで登用・解放・処断を選べる。</div>'}
      ${mineLost.length ? `<div class="sec">敵にとらわれた味方</div><div class="note">${mineLost.map(b => esc(b.name) + '（' + esc(DAIMYO_BY_ID[b.daimyo].name) + '家）').join('、')}<br>あとの段階で身代金・交換ができるようになります。敵の判断で、解放・登用・処刑のどれかになります。</div>` : ''}
      <div class="dlg-btns"><button class="fuda" id="jBack" type="button">人事にもどる</button><button class="fuda" id="jClose" type="button">とじる</button></div>`;
    const body = showSheet('人事', '捕虜の扱い', html, true);
    body.querySelector('#jClose').onclick = closeSheet; body.querySelector('#jBack').onclick = () => JinjiUI.open();
    body.querySelectorAll('[data-j]').forEach(b => b.onclick = () => {
      const [k, id] = b.getAttribute('data-j').split('|'), bs = BUSHO.find(x => x.id === id), pc = Math.round(Game.recruitChance(bs, game.player) * 100);
      const rows = { rec: [['武将', bs.name], ['登用に応じる見込み', pc + '%'], ['失敗すると', '次はさらに応じにくくなる']], rel: [['武将', bs.name], ['解放すると', `${bs.orig && DAIMYO_BY_ID[bs.orig] ? DAIMYO_BY_ID[bs.orig].name + '家へ帰る' : '浪人になる'}`]], exe: [['武将', bs.name], ['処断すると', 'この世を去る（元にもどせない）']] }[k];
      confirmSheet({ rec: '登用', rel: '解放', exe: '処断' }[k], rows, { rec: '登用する', rel: '解放する', exe: '処断する' }[k], () => { const r = k === 'rec' ? Game.recruitCaptive(id) : k === 'rel' ? Game.releaseCaptive(id) : Game.executeCaptive(id); refresh(); openCaptives(r); }, () => openCaptives());
    });
  }
  // ---------- 確認ダイアログ（費用を見せてから実行） ----------
  // rows=[[ラベル, 値, 'minus'?]], ok=ボタンの文字, onOk/onBack=押したあとの動き
  function confirmSheet(title, rows, ok, onOk, onBack) {
    const html = `<div class="cfm">${rows.map(([k, v, c]) => `<div class="cfm-r${c ? ' ' + c : ''}"><span>${esc(k)}</span><b>${esc(String(v))}</b></div>`).join('')}</div>
      <div class="dlg-btns"><button class="fuda" id="cfBack" type="button">やめる</button><button class="fuda red" id="cfOk" type="button">${esc(ok)}</button></div>`;
    const body = showSheet(title, '費用の確認', html, true);
    body.querySelector('#cfBack').onclick = onBack; body.querySelector('#cfOk').onclick = onOk;
  }
  // ---------- 内政 ----------
  let nai = null;
  function openNaisei() {
    if (!curPid) return; tut('naisei');
    nai = { pid: curPid, bid: null, msg: null, ok: true }; renderNaisei();
  }
  function renderNaisei() {
    const { pid } = nai, p = PROVINCE_BY_ID[pid], st = game.prov[pid];
    const vs = Game.vassals(pid), free = vs.filter(Game.canAct);
    if (!free.some(b => b.id === nai.bid)) nai.bid = free.length ? free.slice().sort((a, b) => b.sei - a.sei)[0].id : null;
    const who = BUSHO.find(b => b.id === nai.bid);
    const html = `
      <div class="sec">担当する武将（1人1季節に1つ）</div>
      <div class="who">${vs.map(b => `<button class="wbtn${b.id === nai.bid ? ' sel' : ''}" data-b="${b.id}" ${Game.canAct(b) ? '' : 'disabled'}>${esc(b.name)}${Game.canAct(b) ? '' : '（済）'}<small>統${b.lead} 政${b.sei} 魅${b.mi}</small></button>`).join('')}</div>
      ${nai.msg ? `<div class="res${nai.ok ? '' : ' ng'}">${esc(nai.msg)}</div>` : ''}
      <div class="sec">命令</div>
      <div class="cmdlist">${Game.DOMESTIC.map(c => {
        const cost = Object.entries(c.cost).map(([k, v]) => (k === 'gold' ? '金' : '兵糧') + ' ' + v).join('・');
        const ok = who && Game.affordable(c, st);
        const pv = who ? Game.preview(c.id, pid, who).text : '';
        return `<button class="cmdbtn" data-c="${c.id}" ${ok ? '' : 'disabled'}><span class="ic">${c.icon}</span><b>${c.name}</b><span class="cost">${cost}</span><span class="ds">${c.desc}（${c.stat}）${who ? `<em>予想：${pv}</em>` : ''}</span></button>`;
      }).join('')}</div>
      <div class="sec">隣国から送ってもらう（命令は使わない）</div>
      ${(() => { const ns = PROVINCE_BY_ID[pid].neighbors.filter(n => game.owners[n] === game.player); return ns.length ? ns.map(n => `<div class="xfer"><b>${esc(PROVINCE_BY_ID[n].name)}</b><small>金 ${fmt(game.prov[n].gold)}・兵糧 ${fmt(game.prov[n].food)}</small>${[['gold','金'],['food','兵糧']].map(([k, l]) => [1000, 5000, 'all'].map(a => `<button class="xbtn" data-x="${n}|${k}|${a}">${l}${a === 'all' ? '全部' : fmt(a)}</button>`).join('') + `<input type="number" inputmode="numeric" min="1" class="numin" data-xin="${n}|${k}" placeholder="${l}の数"><button class="xbtn" data-xgo="${n}|${k}">送る</button>`).join('')}</div>`).join('') : '<div class="note">隣り合う自国がない。</div>'; })()}
      ${free.length ? '' : '<div class="note">この国の武将は、みな命令を出し終えた。ターンを終えるとまた命令できる。</div>'}`;
    const body = showSheet(`内政　${p.name}`, `金 ${fmt(st.gold)}　兵糧 ${fmt(st.food)}`, html, true);
    body.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { nai.bid = b.getAttribute('data-b'); nai.msg = null; renderNaisei(); });
    body.querySelectorAll('[data-x]').forEach(b => b.onclick = () => {
      const [n, k, a] = b.getAttribute('data-x').split('|');
      const r = Game.transfer(n, pid, k, a === 'all' ? Infinity : +a);
      nai.msg = r.msg; nai.ok = r.ok; renderNaisei(); refresh();
    });
    body.querySelectorAll('[data-xgo]').forEach(b => b.onclick = () => {
      const key = b.getAttribute('data-xgo'), [n, k] = key.split('|'), v = Math.floor(+body.querySelector(`[data-xin="${key}"]`).value);
      const r = v > 0 ? Game.transfer(n, pid, k, v) : { ok: false, msg: '数を入れてください' };
      nai.msg = r.msg; nai.ok = r.ok; renderNaisei(); refresh();
    });
    body.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const c = Game.CMD_BY_ID[b.getAttribute('data-c')], g = c.cost.gold || 0, f = c.cost.food || 0;
      confirmSheet(`${c.name}　${p.name}`, [['担当', who.name], ['内容', `${c.desc}（${c.stat}）`], ['予想', Game.preview(c.id, pid, who).text], ['金', `−${fmt(g)}（残り ${fmt(st.gold - g)}）`, 'minus'], ['兵糧', `−${fmt(f)}（残り ${fmt(st.food - f)}）`, 'minus']].filter(r => !(r[0] === '金' && !g) && !(r[0] === '兵糧' && !f)), '実行する',
        () => { const r = Game.doCommand(c.id, pid, nai.bid); nai.msg = r.msg; nai.ok = r.ok; nai.bid = null; renderNaisei(); refresh(); }, () => renderNaisei());
    });
  }

  // ---------- ターン終了と季節の演出 ----------
  function endTurnFlow() {
    if (busy || !game.player) return;
    const idle = Game.idleCount(game.player);
    if (idle > 0) {
      const body = showSheet('ターン終了', '', `<p style="margin:6px 0">まだ命令を出していない武将が <b>${idle}人</b> います。<br>このままターンを終えますか？</p>
        <div class="dlg-btns"><button class="fuda" id="dlgBack" type="button">もどる</button><button class="fuda red" id="dlgOk" type="button">終える</button></div>`, true);
      body.querySelector('#dlgBack').onclick = closeSheet;
      body.querySelector('#dlgOk').onclick = () => { closeSheet(); runTurn(); };
    } else runTurn();
  }
  function runTurn() {
    busy = true; updateCmds(); Sound.sfx('turn');
    const rep = Game.endTurn();
    TenkaMap.setOwners(game.owners);
    playSeason(rep).then(() => rep.pending.length ? defendBattles(rep.pending, rep) : null).then(() => { busy = false; TenkaMap.setOwners(game.owners); renderPanel(curPid); if (!rep.result) writeSlot('tenka_save_auto'); showEvents(rep.events, () => { showReport(rep); tut('report'); }); });
  }
  function playSeason(rep) {
    return new Promise(res => {
      if (CFG.get('anim') === false) return res();
      const el = $('seasonBanner'), fall = $('sbFall');
      el.className = 's' + rep.season; $('sbEra').textContent = rep.newYear ? '新年' : '季節はめぐる';
      $('sbText').textContent = `${wareki(rep.year)} ${SEASONS[rep.season]}`;
      fall.innerHTML = Array.from({ length: 22 }, () => `<i style="left:${Math.random() * 100}%;--dx:${(Math.random() * 120 - 60).toFixed(0)}px;--rot:${(Math.random() * 540).toFixed(0)}deg;animation-duration:${(1.4 + Math.random() * 1.0).toFixed(2)}s;animation-delay:${(Math.random() * 0.6).toFixed(2)}s"></i>`).join('');
      void el.offsetWidth; el.classList.remove('hidden');
      setTimeout(() => { el.classList.add('hidden'); res(); }, 2100);
    });
  }
  let repTab = 'ev', repFilter = 'me';
  function showReport(rep) {
    const items = [], d = rep.delta, acts = rep.acts || [], me = game.player;
    if (d) { const sg = n => `<b class="${n >= 0 ? 'up' : 'dn'}">${n >= 0 ? '+' : '−'}${fmt(Math.abs(n))}</b>`; items.push(`<li>金の増減 ${sg(d.gold)}　兵糧の増減 ${sg(d.food)}</li>`); }
    rep.lines.forEach((l, i) => items.push(`<li class="${l.kind}">${esc(l.text)}${l.rep ? ` <button class="chip" data-rep="${i}">戦いの様子</button>` : ''}</li>`));
    if (rep.newYear) items.push(`<li>${wareki(rep.year)}（${rep.year}年）を迎えた。</li>`);
    const wars = acts.map((a, i) => ({ a, i })).filter(x => x.a.kind === 'war');
    // 各家の動き：近い家・大きな家から
    const near = new Set(Game.ownedBy(me).flatMap(p => p.neighbors).map(n => game.owners[n]).filter(Boolean));
    const dids = [...new Set(acts.filter(a => a.kind !== 'war').map(a => a.did))].filter(x => repFilter === 'all' || near.has(x)).sort((a, b) => Game.ownedBy(b).length - Game.ownedBy(a).length);
    const groups = dids.map(did => { const list = acts.filter(a => a.did === did && a.kind !== 'war'); return `<details class="rg"><summary><b>${esc(DAIMYO_BY_ID[did].name)}家</b><small>${list.length}件</small></summary><ul class="rep">${list.map(a => `<li>${esc(a.text)}</li>`).join('')}</ul></details>`; }).join('');
    const tab = (k, l) => `<button class="tab${repTab === k ? ' on' : ''}" data-rt="${k}" type="button">${l}</button>`;
    const bodyHtml = repTab === 'ev' ? `<ul class="rep">${items.join('') || '<li>大きな出来事はなく、静かに季節が過ぎた。</li>'}</ul>`
      : repTab === 'war' ? `<ul class="rep">${wars.map(({ a, i }) => `<li class="${a.did === me || (a.rep && a.rep.defender === me) ? 'battle' : 'news'}">${esc(a.text)}${a.rep ? ` <button class="chip" data-wr="${i}">戦いの様子</button>` : ''}</li>`).join('') || '<li>この季節、各地で大きな合戦はなかった。</li>'}</ul>`
      : `<div class="tabs"><button class="tab${repFilter === 'me' ? ' on' : ''}" data-rf="me" type="button">隣り合う家</button><button class="tab${repFilter === 'all' ? ' on' : ''}" data-rf="all" type="button">すべての家</button></div>${groups || '<div class="note">動きはなかった。</div>'}`;
    const t = Game.totals(game.player);
    const body = showSheet(`${wareki(rep.year)} ${SEASONS[rep.season]}の報せ`, `国 ${t.n}　金 ${fmt(t.gold)}　兵糧 ${fmt(t.food)}`,
      `<div class="tabs">${tab('ev', '出来事')}${tab('war', `合戦（${wars.length}）`)}${tab('act', '各家の動き')}</div>${bodyHtml}
       <div class="note">${rep.season === 1 || rep.season === 3 ? '金の収入があった季節。' : rep.season === 2 ? '秋は米の収穫で兵糧が増える。' : '収入は夏・冬に金、秋に兵糧。'}</div>
       <div class="dlg-btns"><button class="fuda" id="dlgOk" type="button">よし</button></div>`, true);
    body.querySelector('#dlgOk').onclick = () => { closeSheet(); repTab = 'ev'; checkEnd(rep.result); };
    body.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => showBattle(rep.lines[+b.getAttribute('data-rep')].rep, () => showReport(rep)));
    body.querySelectorAll('[data-wr]').forEach(b => b.onclick = () => showBattle(acts[+b.getAttribute('data-wr')].rep, () => showReport(rep)));
    body.querySelectorAll('[data-rt]').forEach(b => b.onclick = () => { repTab = b.getAttribute('data-rt'); showReport(rep); });
    body.querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { repFilter = b.getAttribute('data-rf'); showReport(rep); });
  }

  // ---------- 合戦の結果 ----------
  const unitLine = u => `<tr><td>${esc(u.name)}</td><td>${u.type}</td><td>${fmt(u.n0)}</td><td>${fmt(u.n)}</td></tr>`;
  function showBattle(r, back) {
    const me = game.player, mineAtk = r.attacker === me, mineSide = mineAtk || r.defender === me;
    const win = mineAtk ? r.win : !r.win, aN = DAIMYO_BY_ID[r.attacker].name, dN = r.defender ? DAIMYO_BY_ID[r.defender].name : '空き国';
    const body = showSheet(`${r.to}の合戦`, `${aN}家 → ${dN}　${r.days}日間`,
      `${mineSide ? `<div class="vic ${win ? 'win' : 'lose'}">${win ? '勝利' : '敗北'}</div>` : ''}
       <div class="res${r.win ? '' : ' ng'}">${r.taken ? `${r.to}は${aN}家のものとなった。` : `${r.to}は守りきった。`}${esc(r.notes.join('。'))}</div>
       <div class="sec">攻め手（${esc(aN)}）　失った兵 ${fmt(r.aLost)}</div><table class="btab"><tr><th>大将</th><th>兵種</th><th>出陣</th><th>残り</th></tr>${r.a.map(unitLine).join('')}</table>
       <div class="sec">守り手（${esc(dN)}）　失った兵 ${fmt(r.dLost)}</div><table class="btab"><tr><th>大将</th><th>兵種</th><th>出陣</th><th>残り</th></tr>${r.d.map(unitLine).join('')}</table>
       ${r.dead.length ? `<div class="note">討死：${esc(r.dead.join('、'))}</div>` : ''}${r.captured.length ? `<div class="note">捕虜になった：${esc(r.captured.join('、'))}<br><button class="fuda" id="dlgJinji" type="button" style="margin-top:6px">人事で登用・解放・処断を選ぶ</button></div>` : ''}${r.fled.length ? `<div class="note">落ちのびた：${esc(r.fled.join('、'))}</div>` : ''}
       ${r.spoils && r.spoils.length ? `<div class="res">戦利品：${esc(r.spoils.join('、'))}を手に入れた</div>` : ''}
       ${r.fallen ? `<div class="res ng">${esc(r.fallen)}家は滅びた。</div>` : ''}
       <div class="dlg-btns"><button class="fuda" id="dlgOk" type="button">${back ? 'もどる' : 'よし'}</button></div>`, true);
    body.querySelector('#dlgOk').onclick = back || (() => { closeSheet(); checkEnd(Game.result()); });
    const dj = body.querySelector('#dlgJinji'); if (dj) dj.onclick = () => { jMsg = null; openCaptives(null); };
  }
  // 出兵：矢印を出してから結果を見せる
  function battleDone(from, to, rep) {
    TenkaMap.showArrow(from, to, 1400);
    setTimeout(() => { TenkaMap.setOwners(game.owners); refresh(); if (rep.taken) { TenkaMap.focusOn(to); TenkaMap.select(to); } showBattle(rep); }, 1500);
  }
  // 戦場で指揮する（攻め）
  function fieldBattle(from, to, ctx) {
    TenkaMap.showArrow(from, to, 1200);
    setTimeout(() => runField(ctx).then(rep => { TenkaMap.setOwners(game.owners); refresh(); if (rep.taken) { TenkaMap.focusOn(to); TenkaMap.select(to); } showBattle(rep); }), 1300);
  }
  const runField = ctx => FieldUI.open(ctx).then(res => Game.finishBattle(ctx, res));
  // 攻め込まれた（守り）。順に処理して、報告を返す
  async function defendBattles(list, rep) {
    for (const ctx of list) {
      let r;
      if (game.owners[ctx.toPid] !== game.player) { r = Game.finishBattle(ctx, Battle.simulate({ units: ctx.A.units, train: ctx.A.train, morale: ctx.A.morale }, ctx.D, { wall: ctx.wall, coastal: ctx.coastal })); }
      else {
        const a = DAIMYO_BY_ID[ctx.did];
        const choice = await new Promise(res => { const body = showSheet('敵襲！', `${ctx.toPid}`, `<div class="vic lose" style="font-size:clamp(40px,12vw,64px)">敵襲</div><p style="text-align:center">${esc(a.name)}家の軍勢が、${ctx.toPid}に攻め寄せてきた！<br>兵 ${fmt(ctx.A.units.reduce((s, u) => s + u.n, 0))}人・大将 ${ctx.A.units.map(u => esc(u.b.name)).join('・')}</p>
          <div class="dlg-btns"><button class="fuda red" id="dBattle" type="button">迎え撃つ（戦場で指揮）</button><button class="fuda" id="dQuick" type="button">すばやく決着</button></div>`, true);
          body.querySelector('#dBattle').onclick = () => { closeSheet(); res('field'); }; body.querySelector('#dQuick').onclick = () => { closeSheet(); res('quick'); }; });
        if (choice === 'field') r = await runField(ctx);
        else r = Game.finishBattle(ctx, Battle.simulate({ units: ctx.A.units, train: ctx.A.train, morale: ctx.A.morale }, ctx.D, { wall: ctx.wall, coastal: ctx.coastal }));
      }
      TenkaMap.setOwners(game.owners);
      const me = game.player, held = !r.win;
      rep.lines.push({ kind: 'battle', text: `${DAIMYO_BY_ID[ctx.did].name}家との${ctx.toPid}の戦い：${r.defender === me ? (held ? '守りきった！' : '国を奪われた…') : ''}`, rep: r });
      if (r.fallen && r.defender === me) rep.result = 'lose';
    }
    rep.result = Game.result();
  }
  function checkEnd(res) {
    if (!res) return;
    const st = game.stats || { battles: 0, wins: 0, taken: 0, merit: {} }, win = res === 'win', t = Game.totals(game.player), turns = game.turn, yrs = (turns / 4).toFixed(1);
    const top = Object.entries(st.merit).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, m]) => [BUSHO.find(x => x.id === id), m]).filter(x => x[0]);
    const recs = JSON.parse(localStorage.getItem('tenka_records') || '[]'); recs.unshift({ ts: Date.now(), daimyo: DAIMYO_BY_ID[game.player].name, win, year: game.year, season: game.season, turns, n: t.n, battles: st.battles, wins: st.wins, top: top.map(x => x[0].name) }); try { localStorage.setItem('tenka_records', JSON.stringify(recs.slice(0, 30))); } catch (_) {}
    Sound.play(win ? 'win' : 'lose');
    const body = showSheet(win ? '天下統一' : '滅亡', `${DAIMYO_BY_ID[game.player].name}家`, `<div class="vic ${win ? 'win' : 'lose'}">${win ? '天下統一' : '滅亡'}</div>
      <p style="text-align:center">${win ? 'ついに六十余州を治めた。' : '領国をすべて失った。'}（${wareki(game.year)}）</p>
      <div class="cfm"><div class="cfm-r"><span>かかった期間</span><b>${yrs}年（${turns}ターン）</b></div><div class="cfm-r"><span>治めた国</span><b>${t.n}国</b></div><div class="cfm-r"><span>合戦</span><b>${st.battles}回（勝ち ${st.wins}回）</b></div><div class="cfm-r"><span>奪った国</span><b>${st.taken}国</b></div></div>
      ${top.length ? `<div class="sec">活躍した武将</div>${top.map(([b, m], i) => `<div class="prow"><div style="display:flex;gap:8px;align-items:center"><span class="avatar" style="width:44px;height:44px">${Face.svg(Face.forBusho(b), { size: 44, gold: b.custom })}</span><div><b>${i + 1}. ${b.custom ? '★' : ''}${esc(b.name)}</b><br><small>戦功 ${m}</small></div></div></div>`).join('')}` : ''}
      <div class="dlg-btns"><button class="fuda" id="dlgRec" type="button">記録を見る</button><button class="fuda red" id="dlgOk" type="button">最初から</button></div>`, true);
    body.querySelector('#dlgOk').onclick = () => location.reload();
    body.querySelector('#dlgRec').onclick = () => openRecords(() => checkEnd(res));
  }
  function openRecords(back) {
    const recs = JSON.parse(localStorage.getItem('tenka_records') || '[]');
    const body = showSheet('記録', '過去の結果', `${recs.length ? recs.map(r => `<div class="prow"><div><b>${esc(r.daimyo)}家　${r.win ? '天下統一' : '滅亡'}</b><br><small>${wareki(r.year)}・${(r.turns / 4).toFixed(1)}年・${r.n}国・合戦${r.battles}回（勝${r.wins}）<br>${r.top && r.top.length ? '活躍：' + esc(r.top.slice(0, 3).join('、')) : ''}　${new Date(r.ts).toLocaleDateString('ja-JP')}</small></div></div>`).join('') : '<div class="note">まだ記録はありません。</div>'}<div class="dlg-btns"><button class="fuda" id="rcBack" type="button">${back ? 'もどる' : 'とじる'}</button></div>`, true);
    body.querySelector('#rcBack').onclick = back || closeSheet;
  }

  const DIFFS = [['d1', '入門'], ['d2', '易しい'], ['d3', '普通'], ['d4', '難しい'], ['d5', '修羅']];
  // ---------- セーブ・ロード・メニュー ----------
  const SLOTS = [...Array(10).keys()].map(i => 'tenka_save_' + i).concat('tenka_save_auto');
  const readSlot = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } };
  function writeSlot(k) {
    try { const d = Game.exportState(), t = Game.totals(game.player); localStorage.setItem(k, JSON.stringify({ meta: { daimyo: DAIMYO_BY_ID[game.player].name, year: game.year, season: game.season, n: t.n, ts: Date.now() }, data: d })); return true; } catch (e) { return false; }
  }
  function afterLoad() { applyCfg();
    closeSheet(); $('select').classList.add('hidden'); $('title').classList.add('hidden'); $('battle').classList.add('hidden'); $('app').classList.remove('hidden');
    TenkaMap.setPlayer(game.player); TenkaMap.setOwners(game.owners); Sound.play('map'); curPid = null; busy = false;
    requestAnimationFrame(() => { TenkaMap.fit(); renderPanel(null); renderTop(); const d = DAIMYO_BY_ID[game.player]; setTimeout(() => { TenkaMap.focusOn(d.capital, 1.6); TenkaMap.select(d.capital); }, 80); });
  }
  function openSaves(inGame, msg, back) {
    const rows = SLOTS.map((k, i) => { const s = readSlot(k), auto = k === 'tenka_save_auto', label = auto ? 'オートセーブ' : `枠 ${i + 1}`;
      return `<div class="prow"><div><b>${label}</b><br><small>${s ? `${esc(s.meta.daimyo)}家・${wareki(s.meta.year)} ${SEASONS[s.meta.season]}・${s.meta.n}国<br>${new Date(s.meta.ts).toLocaleString('ja-JP')}` : '（空）'}</small></div>
      <div class="pa">${inGame && !auto ? `<button class="fuda red" data-sv="${k}" type="button">セーブ</button>` : ''}<button class="fuda" data-ld="${k}" type="button" ${s ? '' : 'disabled'}>ロード</button>${s && !auto ? `<button class="fuda" data-dl="${k}" type="button">消す</button>` : ''}</div></div>`; }).join('');
    const body = showSheet(inGame ? 'セーブ・ロード' : 'ロード', '10枠＋オートセーブ', `${msg ? `<div class="res">${esc(msg)}</div>` : ''}${rows}<div class="dlg-btns"><button class="fuda" id="svBack" type="button">${back ? 'もどる' : 'とじる'}</button></div>`, true);
    body.querySelector('#svBack').onclick = back || closeSheet;
    body.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => { const k = b.getAttribute('data-sv'); const go = () => openSaves(inGame, writeSlot(k) ? 'セーブしました' : 'セーブできませんでした（保存容量がいっぱいかもしれません）', back); if (readSlot(k)) { if (confirm('この枠に上書きしますか？')) go(); } else go(); });
    body.querySelectorAll('[data-ld]').forEach(b => b.onclick = () => { const s = readSlot(b.getAttribute('data-ld')); if (!s) return; if (inGame && !confirm('いまの状態は消えます。ロードしますか？')) return; Game.importState(s.data); afterLoad(); });
    body.querySelectorAll('[data-dl]').forEach(b => b.onclick = () => { if (confirm('この枠を消しますか？')) { localStorage.removeItem(b.getAttribute('data-dl')); openSaves(inGame, '消しました', back); } });
  }
  function openMenu() {
    const body = showSheet('メニュー', DAIMYO_BY_ID[game.player].name + '家', `<div class="who" style="flex-direction:column">
      <button class="fuda" id="mSave" type="button">セーブ・ロード</button><button class="fuda" id="mSet" type="button">設定</button><button class="fuda" id="mRec" type="button">記録</button><button class="fuda" id="mBook" type="button">武将帳（自作武将）</button><button class="fuda" id="mTitle" type="button">タイトルへ戻る</button></div>
      <div class="dlg-btns"><button class="fuda" id="mClose" type="button">とじる</button></div>`, true);
    body.querySelector('#mClose').onclick = closeSheet; body.querySelector('#mSave').onclick = () => openSaves(true, null, openMenu); body.querySelector('#mRec').onclick = () => openRecords(openMenu); body.querySelector('#mSet').onclick = () => openSettings(openMenu);
    body.querySelector('#mBook').onclick = () => { closeSheet(); CustomUI.open(); }; body.querySelector('#mTitle').onclick = () => { if (confirm('保存していない内容は消えます。タイトルへ戻りますか？')) location.reload(); };
  }
  // ---------- 設定 ----------
  function applyCfg() { document.body.classList.toggle('no-anim', CFG.get('anim') === false); }
  function openSettings(back) {
    const on = (k, v) => CFG.get(k) === v ? ' on' : '', tg = (k, items) => `<div class="tabs">${items.map(([v, l]) => `<button class="tab${on(k, v)}" data-cf="${k}|${v}" type="button">${l}</button>`).join('')}</div>`;
    const body = showSheet('設定', '遊び方の調整', `
      <div class="sec">BGM</div>${tg('bgm', [[true, 'オン'], [false, 'オフ']])}<div class="ed-st"><span>音量</span><input type="range" id="stVol" min="0" max="100" value="${Math.round(CFG.get('vol') * 100)}"></div>
      <div class="sec">効果音（太鼓・法螺貝・ボタンの音）</div>${tg('sfx', [[true, 'オン'], [false, 'オフ']])}
      <div class="sec">演出（アニメーション・合戦の場面）</div>${tg('anim', [[true, 'あり'], [false, 'なし（速い）']])}
      <div class="sec">チュートリアル（案内）</div>${tg('tut', [[true, 'オン'], [false, 'オフ']])}<button class="fuda" id="stTut" type="button" style="margin-top:6px">案内をもう一度見る</button>
      <div class="sec">一騎討ち</div>${tg('duel', [['manual', '手動'], ['auto', '自動']])}
      <div class="sec">自作武将が合戦で討死</div>${tg('customDeath', [[true, 'する'], [false, 'しない（捕虜になる）']])}
      <div class="sec">ゲーム途中の自作武将の加わり方</div>${tg('entry', [['ronin', '浪人として登場（登用）'], ['direct', 'そのまま自軍へ']])}
      <div class="sec">難しさ（敵の攻めやすさ・兵の増やし方）</div>${tg('diff', DIFFS)}
      <div class="dlg-btns"><button class="fuda" id="stBack" type="button">${back ? 'もどる' : 'とじる'}</button></div>`, true);
    body.querySelector('#stBack').onclick = back || closeSheet;
    body.querySelector('#stVol').oninput = e => Sound.setVol(e.target.value / 100);
    body.querySelector('#stTut').onclick = () => { localStorage.removeItem('tenka_tut'); CFG.set('tut', true); openSettings(back); };
    body.querySelectorAll('[data-cf]').forEach(b => b.onclick = () => { const [k, v] = b.getAttribute('data-cf').split('|'); const val = v === 'true' ? true : v === 'false' ? false : v; CFG.set(k, val); if (k === 'bgm') Sound.setMuted(!val); applyCfg(); openSettings(back); });
  }
  // ---------- チュートリアル ----------
  const TUT = {
    start: ['国をえらぼう', '地図の国をタップすると、その国の様子と武将が見られます。下の「内政」「軍事」などのボタンで命令を出し、終わったら「ターン終了」。1ターンが1季節です。'],
    panel: ['命令のしかた', '国の武将1人につき、1季節に命令を1つ出せます。「未命令」の数が上のバーに出ます。内政で石高や金を増やし、軍事で兵を集めましょう。'],
    naisei: ['内政', '開墾は石高、商業は金の収入、施しは民忠が上がります。命令を押すと、費用を確認する画面が出ます。'],
    mil: ['軍事', '徴兵で兵を集め、訓練で鍛え、出兵で隣の国に攻め込みます。鉄砲と馬は「武器購入」で買います。兵が足りないうちは攻めず、国力を育てましょう。'],
    report: ['季節の報せ', '季節が変わると、収入・出来事・各家の合戦が報せに出ます。「合戦」「各家の動き」の見出しで、ほかの家の様子もわかります。'],
    battle: ['合戦', '駒を選んで、青いマスへ移動→攻撃・計略・待機。兵種の相性は「相性表」で確認できます。10日で決まらなければ守り手の勝ち。「おまかせ」で自動にもできます。'],
    jinji: ['人事・外交', '人事で浪人の登用や褒美、外交で同盟や降伏勧告ができます。忠誠が低い武将には褒美を。堺では兵糧や茶器を売り買いできます。'],
  };
  function tut(id) {
    if (CFG.get('tut') === false) return; let done = []; try { done = JSON.parse(localStorage.getItem('tenka_tut') || '[]'); } catch (_) {} if (done.includes(id) || !TUT[id]) return;
    done.push(id); try { localStorage.setItem('tenka_tut', JSON.stringify(done)); } catch (_) {}
    let c = document.getElementById('tutCard'); if (c) c.remove(); c = document.createElement('div'); c.id = 'tutCard';
    c.innerHTML = `<b>${TUT[id][0]}</b><p>${TUT[id][1]}</p><div><button class="fuda small" id="tutOk" type="button">わかった</button><button class="fuda small" id="tutOff" type="button">案内をやめる</button></div>`; document.body.appendChild(c);
    c.querySelector('#tutOk').onclick = () => c.remove(); c.querySelector('#tutOff').onclick = () => { CFG.set('tut', false); c.remove(); };
  }
  // ---------- 歴史イベント ----------
  function showEvents(list, done) {
    if (!list || !list.length) return done();
    const e = list[0]; Sound.sfx('taiko');
    const body = showSheet('歴史の出来事', wareki(game.year), `<div class="ev-big">${esc(e.title)}</div><p class="ev-t">${esc(e.text)}</p>${e.effects.length ? `<ul class="rep">${e.effects.map(x => `<li class="event">${esc(x)}</li>`).join('')}</ul>` : ''}<div class="dlg-btns"><button class="fuda red" id="evOk" type="button">${list.length > 1 ? '次へ' : '歴史を進める'}</button></div>`, true);
    body.querySelector('#evOk').onclick = () => { closeSheet(); showEvents(list.slice(1), done); };
  }

  // ---------- 大名選択 ----------
  let pick = null;
  const stars = n => '★'.repeat(n) + `<i>${'★'.repeat(5 - n)}</i>`;
  const kokuOf = did => (scenario.owners[did] || []).reduce((s, id) => s + PROVINCE_BY_ID[id].koku, 0) / 10000;
  // 紹介文がない小勢力は、国力から難しさと文を作る
  function infoOf(d) {
    if (DAIMYO_INTRO[d.id]) return DAIMYO_INTRO[d.id];
    const k = kokuOf(d.id), n = scenario.owners[d.id].length, cap = PROVINCE_BY_ID[d.capital];
    return { level: k >= 100 ? 2 : k >= 50 ? 3 : k >= 25 ? 4 : 5, title: `${d.capital}の${n > 1 ? '勢力' : '小勢力'}`,
      text: `${scenario.owners[d.id].join('・')}を治める${k < 25 ? '小さな' : ''}勢力。${cap.coastal ? '海に面した本拠から' : '内陸の本拠から'}、国を育てて天下をうかがう。` };
  }
  function buildSelect() {
    const all = DAIMYO.filter(d => (scenario.owners[d.id] || []).length);
    const big = all.filter(d => d.player), small = all.filter(d => !d.player).sort((a, b) => kokuOf(b.id) - kokuOf(a.id));
    const card = d => { const n = scenario.owners[d.id].length, info = infoOf(d);
      return `<button class="sel-card" data-d="${d.id}">${monSvg(d, 64)}<b>${esc(d.name)}</b><small>${esc(info.title)}</small><span class="stars">${stars(info.level)}</span><small>${n}国・${kokuOf(d.id).toFixed(0)}万石</small></button>`; };
    $('selGrid').innerHTML = big.map(card).join('') + '<div class="sel-sep">小さな勢力（むずかしいが、育てがいがある）</div>' + small.map(card).join('');
    $('selGrid').querySelectorAll('.sel-card').forEach(c => c.onclick = () => selectDaimyo(c.getAttribute('data-d')));
    $('selDetail').innerHTML = '<div class="sel-empty">大名をタップして、くわしく見る</div>';
  }
  function selectDaimyo(did) {
    pick = did;
    $('selGrid').querySelectorAll('.sel-card').forEach(c => c.classList.toggle('on', c.getAttribute('data-d') === did));
    const d = DAIMYO_BY_ID[did], info = infoOf(d), ps = scenario.owners[did];
    const bs = BUSHO.filter(b => b.daimyo === did).sort((a, b) => power(b) - power(a));
    const koku = ps.reduce((s, id) => s + PROVINCE_BY_ID[id].koku, 0) / 10000;
    $('selDetail').innerHTML = `<div class="sd-main"><div class="sd-name">${esc(d.name)}家　<span class="stars" style="font-size:14px">難しさ ${stars(info.level)}</span></div>
      <p>${esc(info.text)}</p><div class="meta">領国：${ps.join('・')}（${koku.toFixed(0)}万石）／本拠：${esc(d.capital)}／武将 ${bs.length}人（${bs.slice(0, 3).map(b => esc(b.name)).join('・')}ほか）</div></div>
      ${(() => { const bk = Book.load(); return bk.length ? `<div class="pickbk"><b>武将帳から家臣に加える（最大3人・忠誠は高め）</b><br>${bk.map(e => `<label><input type="checkbox" class="pkb" value="${e.id}"> <span class="star">★</span>${esc(e.fam + e.given)}（統${e.st.lead} 武${e.st.bu} 知${e.st.chi} 政${e.st.sei} 魅${e.st.mi}）</label>`).join('')}</div>` : ''; })()}
      <div class="pickbk"><b>難しさ：</b>${DIFFS.map(([k, l]) => `<label><input type="radio" name="diff" value="${k}" ${CFG.get('diff') === k ? 'checked' : ''}> ${l}</label>`).join('')}<small>（敵の攻めやすさ・兵の増やし方が変わる）</small></div>
      <div class="sd-btns"><button class="fuda" id="selBack" type="button">もどる</button><button class="fuda red" id="selGo" type="button">この家で始める</button></div>`;
    $('selBack').onclick = () => { $('select').classList.add('hidden'); $('title').classList.remove('hidden', 'out'); };
    document.querySelectorAll('.pkb').forEach(c => c.onchange = () => { if (document.querySelectorAll('.pkb:checked').length > 3) { c.checked = false; } });
    document.querySelectorAll('[name=diff]').forEach(r => r.onchange = () => CFG.set('diff', r.value));
    $('selGo').onclick = () => startGame(pick, [...document.querySelectorAll('.pkb:checked')].map(c => c.value));
  }
  function startGame(did, bookIds) {
    Sound.play('map');
    (bookIds || []).forEach(id => { const e = Book.load().find(x => x.id === id); if (e) Custom.enter(e, 'direct', did, DAIMYO_BY_ID[did].capital, game.year); });
    game.player = did; TenkaMap.setPlayer(did);
    $('select').classList.add('hidden'); $('title').classList.add('hidden');
    $('app').classList.remove('hidden');
    applyCfg(); setTimeout(() => tut('start'), 900);
    requestAnimationFrame(() => {
      TenkaMap.fit(); renderPanel(null);
      const d = DAIMYO_BY_ID[did];
      setTimeout(() => { TenkaMap.focusOn(d.capital, 1.6); TenkaMap.select(d.capital); }, 80);
    });
  }
  function toSelect() {
    $('title').classList.add('out'); setTimeout(() => $('title').classList.add('hidden'), 700);
    $('select').classList.remove('hidden');
  }

  JinjiUI.init({ Game, game, esc, showSheet, closeSheet, refresh, confirm: confirmSheet, openCaptives });
  const mil = MilitaryUI.init({ Game, game, esc, confirm: confirmSheet, showSheet, closeSheet, refresh, battleDone, fieldBattle });
  window.TutHook = tut; FieldUI.init();
  TenkaMap.init(pid => renderPanel(pid));
  TenkaMap.setOwners(game.owners);
  // 2D／3D切り替え（設定は保存）
  const btn3d = $('z3d'), set3d = on => { TenkaMap.set3D(on); btn3d.textContent = on ? '2D' : '3D'; try { localStorage.setItem('tenka_map3d', on ? '1' : '0'); } catch (_) {} };
  btn3d.onclick = () => set3d(!TenkaMap.state.mode3d);
  let want3d = false; try { want3d = localStorage.getItem('tenka_map3d') === '1'; } catch (_) {}
  if (want3d) { TenkaMap.state.mode3d = false; setTimeout(() => set3d(true), 0); }
  buildSelect();
  $('btnMenu').onclick = openMenu; $('btnLoad').onclick = () => openSaves(false); $('btnRec').onclick = () => openRecords();
  $('btnStart').onclick = toSelect; $('btnBook').onclick = () => { $('title').classList.add('hidden'); CustomUI.open(() => $('title').classList.remove('hidden')); }; Sound.play('title');
  $('btnDaimyo').onclick = openDaimyoList;
  $('btnCloseSheet').onclick = closeSheet;
  $('cmdNaisei').onclick = openNaisei; $('cmdJinji').onclick = () => { JinjiUI.open(); tut('jinji'); }; $('cmdGaiko').onclick = () => JinjiUI.gaiko(); $('cmdSakai').onclick = () => JinjiUI.sakai(curPid);
  $('cmdMil').onclick = () => { if (curPid) { mil.open(curPid); tut('mil'); } };
  $('cmdEnd').onclick = endTurnFlow;
  $('overlay').onclick = e => { if (e.target === $('overlay')) closeSheet(); };
  document.addEventListener('contextmenu', e => e.preventDefault());
  // 地図が表示されてからサイズを確定させる
  $('app').classList.remove('hidden'); TenkaMap.fit(); $('app').classList.add('hidden');
  window.__tenka = { game, Game, TenkaMap };
})();
