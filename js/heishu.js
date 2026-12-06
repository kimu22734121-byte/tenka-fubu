// 天下布武伝 兵種・武器データ（あとから種類を増やせる形）
// gold/food=1人あたりの徴兵費用、needs=必要な武器（1人につき1つ）、since=使えるようになる年、coastal=海沿いの国のみ
'use strict';
const HEISHU = [
  { id: '足軽', mark: '足', gold: 0.2, food: 0.2, move: 4, range: 1, desc: 'バランス型。安くてたくさん集められる。', adv: '' },
  { id: '槍足軽', mark: '槍', gold: 0.3, food: 0.2, move: 4, range: 1, desc: '長い槍で騎馬を迎え撃つ。', adv: '騎馬に強い' },
  { id: '弓足軽', mark: '弓', gold: 0.3, food: 0.2, move: 3, range: 2, desc: '遠くから射かける。槍の隊に強い。', adv: '槍に強い' },
  { id: '騎馬', mark: '騎', gold: 0.6, food: 0.3, move: 7, range: 1, needs: '馬', desc: '足の速い突撃隊。馬が必要。', adv: '弓・足軽に強い' },
  { id: '鉄砲', mark: '砲', gold: 0.8, food: 0.25, move: 3, range: 3, needs: '鉄砲', since: 1543, desc: '火縄銃の隊。鉄砲伝来（1543年）から。', adv: '騎馬に強い' },
  { id: '水軍', mark: '船', gold: 0.5, food: 0.25, move: 5, range: 1, coastal: true, desc: '海の戦いに強い。海沿いの国だけで集められる。', adv: '海沿いの国との戦いで強い' },
];
const HEISHU_BY_ID = Object.fromEntries(HEISHU.map(h => [h.id, h]));
// 武器・馬（購入できる品。price=1つあたりの金）
const GOODS = [
  { id: '馬', name: '馬', price: 3, unit: '頭', for: '騎馬' },
  { id: '鉄砲', name: '鉄砲', price: 5, unit: '挺', for: '鉄砲', since: 1543 },
];
// 相性（攻める側の兵種 → 受ける側の兵種の倍率）。書いていない組み合わせは1.0
const HEISHU_MATCH = {
  '槍足軽': { '騎馬': 1.5, '足軽': 1.1, '鉄砲': 0.8 },
  '弓足軽': { '槍足軽': 1.4, '足軽': 1.1, '騎馬': 0.8, '鉄砲': 0.9 },
  '騎馬': { '弓足軽': 1.5, '足軽': 1.3, '槍足軽': 0.6, '鉄砲': 0.7 },
  '鉄砲': { '騎馬': 1.6, '足軽': 1.2, '槍足軽': 1.1, '弓足軽': 1.2 },
};
const matchOf = (a, b) => (HEISHU_MATCH[a] && HEISHU_MATCH[a][b]) || 1;
// 兵種を使えるか（年・海沿い）
const heishuOk = (h, year, coastal) => (!h.since || year >= h.since) && (!h.coastal || coastal);
