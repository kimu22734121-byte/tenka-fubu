// 天下布武伝 茶器・家宝（数に限りがある。堺の商人で売買、褒美や茶会に使い、合戦で奪うこともある）
// kind=茶器／家宝、value=値打ち（金）、owner=はじめに持っている大名（'market'=堺の商人）
'use strict';
const ITEMS = [
  { id: 'tsukumo',   name: '九十九髪茄子', kind: '茶器', value: 3000, owner: 'matsunaga', desc: '天下に名高い茶入' },
  { id: 'hirakumo',  name: '平蜘蛛',       kind: '茶器', value: 2500, owner: 'matsunaga', desc: '名物の茶釜' },
  { id: 'hatsuhana', name: '初花肩衝',     kind: '茶器', value: 2800, owner: 'market',    desc: '天下三肩衝のひとつ' },
  { id: 'narashiba', name: '楢柴肩衝',     kind: '茶器', value: 2200, owner: 'market',    desc: '天下三肩衝のひとつ' },
  { id: 'nitta',     name: '新田肩衝',     kind: '茶器', value: 2000, owner: 'market',    desc: '天下三肩衝のひとつ' },
  { id: 'matsushima',name: '松島の壺',     kind: '茶器', value: 1500, owner: 'market',    desc: '陸奥の名壺' },
  { id: 'shoo',      name: '紹鷗茄子',     kind: '茶器', value: 1200, owner: 'market',    desc: '武野紹鷗ゆかりの茶入' },
  { id: 'shuko',     name: '珠光茶碗',     kind: '茶器', value: 1000, owner: 'market',    desc: 'わび茶の祖・村田珠光の茶碗' },
  { id: 'ido',       name: '井戸茶碗',     kind: '茶器', value: 800,  owner: 'market',    desc: '朝鮮渡来の名碗' },
  { id: 'doji',      name: '童子切安綱',   kind: '家宝', value: 2500, owner: 'ashikaga',  desc: '天下五剣の太刀' },
  { id: 'mikazuki',  name: '三日月宗近',   kind: '家宝', value: 2600, owner: 'ashikaga',  desc: '天下五剣のひとつ。三日月の刃文' },
  { id: 'onimaru',   name: '鬼丸国綱',     kind: '家宝', value: 2000, owner: 'hojo',      desc: '天下五剣のひとつ' },
  { id: 'samonji',   name: '義元左文字',   kind: '家宝', value: 1800, owner: 'imagawa',   desc: '今川家伝来の名刀' },
  { id: 'honebami',  name: '骨喰藤四郎',   kind: '家宝', value: 1600, owner: 'ashikaga',  desc: '足利将軍家に伝わる薙刀直し' },
  { id: 'hyoe',      name: '兵法七書',     kind: '家宝', value: 900,  owner: 'market',    desc: '武経七書の写本' },
  { id: 'yoroi',     name: '紺糸威の大鎧', kind: '家宝', value: 1100, owner: 'market',    desc: '源氏ゆかりと伝わる鎧' },
];
const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
