// 天下布武伝 画面の制御（第1段階：タイトル→日本地図→国の選択・情報表示・勢力一覧）
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const scenario = SCENARIOS[0];
  const SEASONS = ['春', '夏', '秋', '冬'];
  const ERAS = [[1596, '慶長'], [1593, '文禄'], [1573, '天正'], [1570, '元亀'], [1558, '永禄'], [1555, '弘治'], [1532, '天文']];
  const KANJI = '〇一二三四五六七八九';
  const kanjiNum = n => n === 1 ? '元' : n < 10 ? KANJI[n] : n < 20 ? '十' + (n % 10 ? KANJI[n % 10] : '') : KANJI[Math.floor(n / 10)] + '十' + (n % 10 ? KANJI[n % 10] : '');
  const wareki = y => { const e = ERAS.find(e => y >= e[0]); return e ? e[1] + kanjiNum(y - e[0] + 1) + '年' : y + '年'; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // 地図の持ち主（開始年代の配置）
  const owners = {};
  Object.entries(scenario.owners).forEach(([did, provs]) => provs.forEach(p => owners[p] = did));
  const game = { year: scenario.year, season: 0, owners };

  const valClass = v => v >= 90 ? 'top' : v >= 80 ? 'hi' : '';
  const bushoIn = pid => BUSHO.filter(b => b.prov === pid && b.status !== '死亡')
    .sort((a, b) => (b.id === 'oda_nobunaga') - (a.id === 'oda_nobunaga') || (a.status === '浪人') - (b.status === '浪人') || (b.lead + b.bu + b.chi + b.sei + b.mi) - (a.lead + a.bu + a.chi + a.sei + a.mi));
  const ownedBy = did => PROVINCES.filter(p => game.owners[p.id] === did);

  function renderTop(did) {
    $('tbDate').textContent = `${wareki(game.year)}（${game.year}） ${SEASONS[game.season]}`;
    if (!did) { ['tbDaimyo', 'tbCount', 'tbGold', 'tbFood'].forEach(i => $(i).textContent = '—'); $('tbDaimyo').textContent = '観覧中'; return; }
    const d = DAIMYO_BY_ID[did], ps = ownedBy(did);
    $('tbDaimyo').textContent = d.name; $('tbCount').textContent = ps.length + '国';
    $('tbGold').textContent = ps.reduce((s, p) => s + p.gold, 0).toLocaleString();
    $('tbFood').textContent = ps.reduce((s, p) => s + p.food, 0).toLocaleString();
  }

  function renderPanel(pid) {
    const body = $('panelBody');
    if (!pid) { body.innerHTML = '<div class="empty">地図の国をタップしてください</div>'; renderTop(null); return; }
    const p = PROVINCE_BY_ID[pid], did = game.owners[pid], d = did ? DAIMYO_BY_ID[did] : null;
    const bs = bushoIn(pid);
    body.innerHTML = `
      <div class="ph"><span class="pname">${p.name}</span><span class="pkana">${p.kana}</span><span class="region">${p.region}</span>${p.coastal ? '<span class="region" style="background:#2f5578">海沿い</span>' : ''}
        <span class="owner-chip">${monSvg(d, 26)}${d ? esc(d.name) + (d.capital === pid ? '<span class="tag">本拠</span>' : '') : '空き国'}</span></div>
      <div class="stats">
        <div class="stat"><small>石高</small><b>${(p.koku / 10000).toLocaleString()}万石</b></div>
        <div class="stat"><small>金</small><b>${p.gold.toLocaleString()}</b></div>
        <div class="stat"><small>兵糧</small><b>${p.food.toLocaleString()}</b></div>
        <div class="stat"><small>兵数</small><b>${p.troops.toLocaleString()}</b></div>
        <div class="stat"><small>民忠 ${p.loyalty}</small><div class="bar"><i style="width:${p.loyalty}%"></i></div></div>
      </div>
      <div class="castle"><span>🏯</span><b>${p.castle.name}</b><small>城壁 ${p.castle.wall}</small><div class="bar wall"><i style="width:${p.castle.wall}%"></i></div></div>
      <div class="sec">いる武将</div>
      <div class="bl">${bs.length ? bs.map(b => bushoRow(b)).join('') : '<div class="empty" style="padding:6px">武将はいません</div>'}</div>
      <div class="sec">隣接する国</div>
      <div class="chips">${p.neighbors.map(n => { const nd = game.owners[n] ? DAIMYO_BY_ID[game.owners[n]] : null; return `<button class="chip" data-go="${n}"><i style="background:${nd ? nd.color : '#b9ae95'}"></i>${n}</button>`; }).join('')}</div>`;
    body.scrollTop = 0;
    body.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
      const to = b.getAttribute('data-go'); TenkaMap.showArrow(pid, to, 1500);
      setTimeout(() => { TenkaMap.focusOn(to); TenkaMap.select(to); }, 650);
    });
    renderTop(did);
  }
  function bushoRow(b) {
    const age = game.year - b.born, nobu = b.id === 'oda_nobunaga';
    return `<div class="bsh${nobu ? ' nobu' : ''}${b.status === '浪人' ? ' ronin' : ''}">
      <div class="nm">${b.custom ? '<span class="star">★</span>' : ''}${esc(b.name)}${nobu ? '<span class="tag" style="background:#8a5a00">別格</span>' : ''}${b.status === '浪人' ? '<span class="tag ronin">浪人</span>' : ''}</div>
      <div class="sub">${age}歳・${esc(b.heishu)}${b.daimyo ? '' : ''}</div>
      <div class="abl">${BUSHO_STATS.map(([k, l]) => `<div>${l}<b class="${valClass(b[k])}">${b[k]}</b></div>`).join('')}</div></div>`;
  }

  // 勢力一覧
  function openDaimyoList() {
    const list = DAIMYO.map(d => ({ d, n: ownedBy(d.id).length })).sort((a, b) => b.n - a.n);
    $('daimyoList').innerHTML = list.map(({ d, n }) => `<button class="dm" data-d="${d.id}">${monSvg(d, 28)}<b>${esc(d.name)}</b><small>${n}国</small></button>`).join('');
    $('daimyoList').querySelectorAll('.dm').forEach(b => b.onclick = () => {
      const did = b.getAttribute('data-d'), on = TenkaMap.state.focusDaimyo === did;
      TenkaMap.focusDaimyo(on ? null : did);
      if (!on) { const d = DAIMYO_BY_ID[did]; closeSheet(); TenkaMap.focusOn(d.capital, 1.6); TenkaMap.select(d.capital); }
      else closeSheet();
    });
    $('overlay').classList.remove('hidden');
  }
  const closeSheet = () => $('overlay').classList.add('hidden');

  function start() {
    $('title').classList.add('out'); $('app').classList.remove('hidden');
    setTimeout(() => $('title').classList.add('hidden'), 700);
    requestAnimationFrame(() => { TenkaMap.fit(); renderPanel(null); renderTop(null); });
  }

  TenkaMap.init(pid => renderPanel(pid));
  TenkaMap.setOwners(game.owners);
  // 2D／3D切り替え（設定は保存）
  const btn3d = $('z3d'), set3d = on => { TenkaMap.set3D(on); btn3d.textContent = on ? '2D' : '3D'; try { localStorage.setItem('tenka_map3d', on ? '1' : '0'); } catch (_) {} };
  btn3d.onclick = () => set3d(!TenkaMap.state.mode3d);
  let want3d = false; try { want3d = localStorage.getItem('tenka_map3d') === '1'; } catch (_) {}
  if (want3d) { TenkaMap.state.mode3d = false; setTimeout(() => set3d(true), 0); }
  $('btnStart').onclick = start;
  $('btnDaimyo').onclick = openDaimyoList;
  $('btnCloseSheet').onclick = closeSheet;
  $('overlay').onclick = e => { if (e.target === $('overlay')) closeSheet(); };
  document.addEventListener('contextmenu', e => e.preventDefault());
  // 地図が表示されてからサイズを確定させる
  $('app').classList.remove('hidden'); TenkaMap.fit(); $('app').classList.add('hidden');
  window.__tenka = { game, TenkaMap };
})();
