// 天下布武伝 武将帳と作成画面の見た目
'use strict';
const CustomUI = (function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ST = [['lead', '統率'], ['bu', '武勇'], ['chi', '知略'], ['sei', '政治'], ['mi', '魅力']];
  let root = null, onClose = null, ed = null, notice = '';
  function ensure() { if (!root) { root = document.createElement('section'); root.id = 'bookScreen'; document.body.appendChild(root); } root.classList.remove('hidden'); return root; }
  function open(cb) { onClose = cb || null; ed = null; notice = ''; list(); }
  function close() { if (root) root.classList.add('hidden'); if (onClose) onClose(); }
  function list() {
    const r = ensure(), bk = Book.load();
    r.innerHTML = `<div class="bk-in"><div class="bk-head"><b>武将帳</b><small>自分で作った武将（最大${Book.MAX}人）。新しいゲームで家臣にしたり、途中から登場させたりできる。</small></div>
      ${notice ? `<div class="res">${esc(notice)}</div>` : ''}
      <div class="bk-grid">${bk.map(e => `<div class="bk-card"><div class="bk-face">${Face.svg(e.face, { size: 84, gold: true })}</div><div class="bk-body"><b><span class="star">★</span>${esc(e.fam + e.given)}</b><small>${esc(e.yomi)}・${esc(e.home)}・${esc(e.heishu)}</small>${radarSvg(e.st, 96)}</div>
        <div class="bk-btn"><button class="fuda" data-e="${e.id}" type="button">作り直す</button><button class="fuda" data-d="${e.id}" type="button">消す</button></div></div>`).join('') || '<div class="note">まだ武将がいない。「新しく作る」から作ろう。</div>'}</div>
      <div class="bk-set"><label><input type="checkbox" id="cfgDeath" ${CFG.customDeath ? 'checked' : ''}> 自作武将も討死することがある（オフ：負けたら捕虜になる）</label>
      <label>ゲーム途中の追加：<select id="cfgEntry"><option value="ronin" ${CFG.entry === 'ronin' ? 'selected' : ''}>浪人として登場（人事の登用で家臣に）</option><option value="direct" ${CFG.entry === 'direct' ? 'selected' : ''}>そのまま自軍に入れる</option></select></label></div>
      <div class="bk-btns"><button class="fuda" id="bkClose" type="button">もどる</button><button class="fuda red" id="bkNew" type="button" ${bk.length >= Book.MAX ? 'disabled' : ''}>新しく作る</button></div></div>`;
    r.querySelector('#bkClose').onclick = close;
    r.querySelector('#bkNew').onclick = () => { ed = Book.blank(); editor(); };
    r.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { ed = JSON.parse(JSON.stringify(bk.find(x => x.id === b.getAttribute('data-e')))); editor(); });
    r.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { if (confirm('この武将を消しますか？')) { Book.remove(b.getAttribute('data-d')); notice = '消しました'; list(); } });
    r.querySelector('#cfgDeath').onchange = e => CFG.set('customDeath', e.target.checked);
    r.querySelector('#cfgEntry').onchange = e => CFG.set('entry', e.target.value);
  }
  function editor() {
    const r = ensure(), e = ed, parts = ['shape', 'hair', 'helm', 'beard', 'eye'], PL = { shape: '輪郭', hair: '髪', helm: 'かぶりもの', beard: 'ひげ', eye: '目' };
    r.innerHTML = `<div class="bk-in"><div class="bk-head"><b>武将をつくる</b></div>
      <div class="ed-top"><div class="ed-prev"><div id="edFace"></div><div id="edRadar"></div></div>
        <div class="ed-form">
          <div class="ed-row"><label>姓<input id="edFam" maxlength="4" value="${esc(e.fam)}" placeholder="例：織田"></label><label>名<input id="edGiven" maxlength="5" value="${esc(e.given)}" placeholder="例：信長"></label></div>
          <div class="ed-row"><label>読み<input id="edYomi" maxlength="20" value="${esc(e.yomi)}" placeholder="おだ のぶなが"></label></div>
          <div class="ed-row"><label>生まれた国<select id="edHome">${PROVINCES.map(p => `<option ${p.id === e.home ? 'selected' : ''}>${p.id}</option>`).join('')}</select></label>
          <label>得意な兵種<select id="edHei">${HEISHU.map(h => `<option ${h.id === e.heishu ? 'selected' : ''}>${h.id}</option>`).join('')}</select></label></div></div></div>
      <div class="sec">顔のパーツ</div><div class="ed-parts">${parts.map(k => `<div class="pt"><small>${PL[k]}</small><button data-pt="${k}|-1" type="button">◀</button><b id="pn_${k}"></b><button data-pt="${k}|1" type="button">▶</button></div>`).join('')}</div>
      <div class="sec">能力値（1〜100・合計の制限なし）</div>
      ${ST.map(([k, l]) => `<div class="ed-st"><span>${l}</span><input type="range" min="1" max="100" value="${e.st[k]}" data-r="${k}"><input type="number" min="1" max="100" value="${e.st[k]}" data-n="${k}"></div>`).join('')}
      <div class="ed-q"><button class="fuda" data-all="50" type="button">すべて50</button><button class="fuda" data-all="100" type="button">すべて100（最強）</button></div>
      <div class="bk-btns"><button class="fuda" id="edBack" type="button">やめる</button><button class="fuda red" id="edSave" type="button">保存する</button></div></div>`;
    const upd = () => { r.querySelector('#edFace').innerHTML = Face.svg(e.face, { size: 130, gold: true }); r.querySelector('#edRadar').innerHTML = radarSvg(e.st, 130); parts.forEach(k => r.querySelector('#pn_' + k).textContent = Face.NAMES[k][e.face[k]]); };
    const setSt = (k, v) => { v = Math.max(1, Math.min(100, Math.round(+v) || 1)); e.st[k] = v; r.querySelector(`[data-r="${k}"]`).value = v; r.querySelector(`[data-n="${k}"]`).value = v; upd(); };
    upd();
    r.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { const [k, d] = b.getAttribute('data-pt').split('|'); e.face[k] = (e.face[k] + +d + Face.COUNT[k]) % Face.COUNT[k]; upd(); });
    r.querySelectorAll('[data-r]').forEach(i => i.oninput = () => setSt(i.getAttribute('data-r'), i.value));
    r.querySelectorAll('[data-n]').forEach(i => i.onchange = () => setSt(i.getAttribute('data-n'), i.value));
    r.querySelectorAll('[data-all]').forEach(b => b.onclick = () => ST.forEach(([k]) => setSt(k, +b.getAttribute('data-all'))));
    r.querySelector('#edBack').onclick = list;
    r.querySelector('#edSave').onclick = () => {
      e.fam = r.querySelector('#edFam').value.trim(); e.given = r.querySelector('#edGiven').value.trim(); e.yomi = r.querySelector('#edYomi').value.trim(); e.home = r.querySelector('#edHome').value; e.heishu = r.querySelector('#edHei').value;
      if (!e.fam || !e.given) { alert('姓と名を入れてください'); return; }
      if (!Book.upsert(e)) { alert('武将帳がいっぱいです'); return; } notice = `${e.fam}${e.given}を武将帳に保存しました`; list();
    };
  }
  return { open, close, esc };
})();
