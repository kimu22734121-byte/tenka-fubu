// 天下布武伝 歴史イベント（年・季節で起きる出来事。あとから足しやすいデータ形式）
// season: 0=春 1=夏 2=秋 3=冬。apply(A) は、効果を説明する文の配列を返す
// A = { player, alive(bid), kill(bid), scale(did, 倍率), owner(did), money(did, 金) , note }
'use strict';
const EVENTS = [
  { id: 'okehazama', year: 1560, season: 1, title: '桶狭間の戦い', text: '梅雨の豪雨のなか、織田信長の奇襲が今川義元の本陣を突いた。',
    apply(A) {
      const out = [];
      if (!A.owner('imagawa') || !A.owner('oda')) return null;
      if (A.player === 'imagawa') { A.scale('imagawa', 0.8); out.push('義元は辛くも逃れたが、今川家の兵が2割減った'); }
      else { if (A.alive('imagawa')) { A.kill('imagawa'); out.push('今川義元が討ち死にした'); } A.scale('imagawa', 0.6); out.push('今川家の兵が4割減った'); if (A.player === 'oda') { A.money('oda', 800); out.push('織田家に恩賞の金800が入った'); } }
      return out;
    } },
  { id: 'kawanakajima', year: 1561, season: 2, title: '川中島の戦い', text: '武田信玄と上杉謙信が、川中島で激しくぶつかった。両軍に大きな犠牲が出た。',
    apply(A) { if (!A.owner('takeda') || !A.owner('uesugi')) return null; A.scale('takeda', 0.85); A.scale('uesugi', 0.85); return ['武田家・上杉家の兵がそれぞれ1割5分減った']; } },
  { id: 'eiroku', year: 1565, season: 1, title: '永禄の変', text: '将軍・足利義輝が、三好・松永の軍に襲われて討たれた。',
    apply(A) { if (!A.owner('ashikaga')) return null; const o = []; if (A.alive('ashikaga') && A.player !== 'ashikaga') { A.kill('ashikaga'); o.push('足利義輝が討たれた'); } A.scale('ashikaga', 0.7); o.push('足利家の兵が3割減った'); return o; } },
  { id: 'anegawa', year: 1570, season: 1, title: '姉川の戦い', text: '織田・徳川の連合軍が、浅井・朝倉の軍を姉川で破った。',
    apply(A) { if (!A.owner('oda') || !A.owner('asakura')) return null; A.scale('asakura', 0.75); A.scale('oda', 0.92); return ['朝倉家の兵が2割5分減った']; } },
  { id: 'hieizan', year: 1571, season: 2, title: '比叡山焼き討ち', text: '織田信長は、敵に味方した比叡山の寺院を焼き払った。世に衝撃が走った。',
    apply(A) { if (!A.owner('oda')) return null; A.money('oda', 1000); return ['織田家は寺の財を得て、金1000を手に入れた']; } },
  { id: 'shingen', year: 1573, season: 0, title: '武田信玄、陣中に没す', text: '西上の途中で、甲斐の虎・武田信玄が病にたおれた。',
    apply(A) { if (!A.owner('takeda')) return null; A.scale('takeda', 0.92); return ['武田家の兵が少し減った（信玄の最期は史実の寿命に従う）']; } },
  { id: 'muromachi', year: 1573, season: 2, title: '室町幕府の滅亡', text: '織田信長が将軍・足利義昭を京から追放した。',
    apply(A) { if (!A.owner('ashikaga')) return null; A.scale('ashikaga', 0.5); return ['足利家の兵が半分になった']; } },
  { id: 'nagashino', year: 1575, season: 1, title: '長篠の戦い', text: '織田・徳川の鉄砲隊が、武田の騎馬隊を打ち破った。鉄砲の時代が来た。',
    apply(A) { if (!A.owner('oda') || !A.owner('takeda')) return null; A.scale('takeda', A.player === 'takeda' ? 0.8 : 0.6); const o = ['武田家の兵が大きく減った']; if (A.player === 'oda') { A.gun('oda', 300); o.push('織田家は鉄砲300挺を得た'); } return o; } },
  { id: 'tedori', year: 1577, season: 2, title: '手取川の戦い', text: '上杉謙信が、織田軍を手取川で破った。', apply(A) { if (!A.owner('uesugi') || !A.owner('oda')) return null; A.scale('oda', 0.95); return ['織田家の兵がわずかに減った']; } },
  { id: 'ishiyama', year: 1580, season: 0, title: '石山本願寺の開城', text: '十年にわたる石山合戦が終わり、本願寺が織田家に降った。',
    apply(A) { if (!A.owner('ikko')) return null; A.scale('ikko', 0.5); return ['一向一揆の兵が半分になった']; } },
  { id: 'honnoji', year: 1582, season: 1, title: '本能寺の変', text: '明智光秀が謀反を起こし、京の本能寺を囲んだ。織田信長は炎のなかに消えた。',
    apply(A) { if (A.player === 'oda' || !A.owner('oda')) return null; const o = []; if (A.alive('oda_nobunaga')) { A.kill('oda_nobunaga'); o.push('織田信長が本能寺で倒れた'); } A.scale('oda', 0.7); o.push('織田家の兵が3割減った'); return o; } },
  { id: 'sekigahara', year: 1600, season: 2, title: '関ヶ原の戦い', text: '天下分け目の大合戦。東西の大名が美濃の関ヶ原に集った。', apply() { return ['世は、ひとつの転換点を迎えた']; } },
];
