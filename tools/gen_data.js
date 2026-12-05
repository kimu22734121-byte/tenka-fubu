// 天下布武伝 - 国データ生成スクリプト（開発用。ブラウザでは使わない）
// 実行: node tools/gen_data.js  → js/data.js を出力
// 緯度経度で書いた「島の輪郭」と「各国の中心点」から、ボロノイ分割で簡略な国境ポリゴンを作る。
const fs = require('fs');
const KX = 60, KY = 74, OX = 20, OY = 20;
const RAW = JSON.parse(fs.readFileSync(__dirname + '/map_raw.json', 'utf8'));
// 参考画像の座標 → ゲームの座標（拡大して余白を付ける）
let bb = [1e9, 1e9, -1e9, -1e9];
Object.values(RAW.provinces).flat().flat().forEach(([x, y]) => { bb = [Math.min(bb[0], x), Math.min(bb[1], y), Math.max(bb[2], x), Math.max(bb[3], y)]; });
const SC = 1500 / (bb[2] - bb[0]), MG = 30;
const tx = ([x, y]) => [(x - bb[0]) * SC + MG, (y - bb[1]) * SC + MG];
const proj = ([lon, lat]) => tx([RAW.affine[0][0] * lon + RAW.affine[0][1] * lat + RAW.affine[0][2], RAW.affine[1][0] * lon + RAW.affine[1][1] * lat + RAW.affine[1][2]]);
const r1 = v => Math.round(v * 10) / 10;

// ---- 島の輪郭 (lon,lat) ----
const ISLANDS = {
  hokkaido: [[141.6,45.5],[142.4,44.9],[143.5,44.2],[144.8,44.0],[145.3,43.7],[145.8,43.35],[145.2,43.0],[144.3,42.95],[143.4,42.0],[143.2,41.9],[142.5,42.3],[141.6,42.6],[140.9,42.5],[140.5,42.55],[140.3,42.2],[140.7,41.8],[140.1,41.4],[140.0,41.8],[140.3,42.5],[140.4,43.3],[141.1,43.2],[141.3,43.2],[141.7,44.0],[141.7,45.0]],
  honshu: [[141.4,41.4],[141.3,40.5],[141.95,39.6],[141.6,38.9],[141.5,38.3],[141.0,38.2],[141.0,37.8],[141.0,37.0],[140.85,35.72],[140.4,35.3],[140.0,34.9],[139.88,34.9],[139.8,35.2],[139.8,35.6],[139.65,35.3],[139.6,35.13],[139.3,35.3],[139.15,35.25],[139.1,34.9],[138.85,34.6],[138.8,34.95],[138.5,35.05],[138.25,34.7],[138.2,34.6],[137.7,34.65],[137.3,34.65],[137.0,34.6],[136.9,35.0],[136.7,34.8],[136.9,34.25],[136.35,34.3],[136.1,33.7],[135.77,33.43],[135.3,33.7],[135.1,34.1],[135.15,34.3],[135.2,34.6],[135.0,34.65],[134.7,34.65],[134.3,34.75],[133.9,34.55],[133.4,34.4],[133.0,34.35],[132.5,34.25],[132.2,34.0],[131.8,33.95],[131.0,33.95],[130.9,34.2],[130.95,34.35],[131.4,34.4],[132.0,34.65],[132.5,35.0],[132.7,35.4],[133.2,35.55],[133.4,35.5],[133.9,35.55],[134.2,35.55],[134.6,35.65],[135.2,35.75],[135.4,35.65],[135.35,35.5],[135.9,35.6],[136.05,35.8],[136.1,36.0],[136.2,36.2],[136.7,36.4],[136.75,36.6],[136.8,36.9],[137.35,37.5],[137.0,37.45],[136.75,37.25],[137.0,36.9],[137.2,36.75],[137.6,36.9],[138.2,37.15],[138.5,37.4],[139.05,37.9],[139.5,38.3],[139.7,38.7],[139.85,38.9],[139.9,39.2],[140.0,39.7],[139.7,39.95],[140.0,40.2],[140.0,40.5],[140.3,41.0],[140.35,41.25],[140.9,41.15],[140.9,41.5]],
  kyushu: [[130.9,33.95],[131.7,33.6],[131.9,33.3],[131.7,33.25],[132.0,32.9],[131.9,32.8],[131.7,32.2],[131.6,31.9],[131.45,31.4],[131.1,31.1],[130.7,31.0],[130.6,31.3],[130.7,31.6],[130.2,31.25],[130.2,31.6],[130.3,32.0],[130.4,32.5],[130.3,32.7],[130.5,32.75],[130.3,32.95],[129.9,32.8],[129.8,32.6],[129.7,32.8],[129.7,33.3],[129.6,33.4],[129.9,33.5],[130.2,33.6],[130.4,33.65]],
  shikoku: [[134.6,34.2],[134.55,33.85],[134.2,33.6],[134.2,33.25],[133.8,33.4],[133.4,33.45],[133.0,32.72],[132.5,32.9],[132.4,33.3],[132.0,33.4],[132.4,33.6],[132.75,33.95],[133.2,34.05],[133.7,34.1],[134.0,34.35],[134.35,34.3]],
  awaji: [[134.9,34.6],[135.05,34.5],[134.85,34.2],[134.65,34.3],[134.75,34.5]],
  sado: [[138.5,38.3],[138.55,38.0],[138.3,37.8],[138.2,38.05],[138.3,38.3]],
};

// ---- 国 [名,読み,島,経度,緯度,万石,城名,城壁,地方] ----
const P = [
 ['蝦夷','えぞ','hokkaido',142.6,43.4,3,'松前城',30,'北海道'],
 ['陸奥','むつ','honshu',141.0,40.7,15,'三戸城',45,'東北'],
 ['陸中','りくちゅう','honshu',141.3,39.5,30,'高水寺城',40,'東北'],
 ['陸前','りくぜん','honshu',140.8,38.4,30,'寺池城',45,'東北'],
 ['羽後','うご','honshu',140.3,39.6,22,'檜山城',40,'東北'],
 ['羽前','うぜん','honshu',140.1,38.3,30,'米沢城',55,'東北'],
 ['磐城','いわき','honshu',140.8,37.3,20,'三春城',50,'東北'],
 ['岩代','いわしろ','honshu',139.8,37.5,25,'黒川城',65,'東北'],
 ['下野','しもつけ','honshu',139.75,36.6,38,'宇都宮城',55,'関東'],
 ['常陸','ひたち','honshu',140.3,36.3,53,'太田城',55,'関東'],
 ['上野','こうづけ','honshu',138.95,36.5,50,'箕輪城',70,'関東'],
 ['下総','しもうさ','honshu',140.2,35.8,39,'古河城',60,'関東'],
 ['上総','かずさ','honshu',140.15,35.35,38,'久留里城',55,'関東'],
 ['武蔵','むさし','honshu',139.4,35.9,66,'河越城',65,'関東'],
 ['相模','さがみ','honshu',139.3,35.4,19,'小田原城',95,'関東'],
 ['甲斐','かい','honshu',138.6,35.65,22,'躑躅ヶ崎館',50,'中部'],
 ['伊豆','いず','honshu',138.95,34.9,7,'韮山城',60,'中部'],
 ['駿河','するが','honshu',138.3,35.0,15,'駿府城',60,'中部'],
 ['遠江','とおとうみ','honshu',137.8,34.9,25,'掛川城',60,'中部'],
 ['三河','みかわ','honshu',137.3,34.95,29,'岡崎城',55,'中部'],
 ['尾張','おわり','honshu',136.95,35.2,57,'清洲城',45,'中部'],
 ['美濃','みの','honshu',136.8,35.7,54,'稲葉山城',85,'中部'],
 ['飛騨','ひだ','honshu',137.2,36.15,4,'松倉城',60,'中部'],
 ['信濃','しなの','honshu',138.0,36.3,40,'深志城',55,'中部'],
 ['越後','えちご','honshu',138.9,37.4,39,'春日山城',90,'中部'],
 ['佐渡','さど','sado',138.35,38.05,5,'河原田城',35,'中部'],
 ['越中','えっちゅう','honshu',137.1,36.7,38,'富山城',55,'中部'],
 ['能登','のと','honshu',136.85,37.2,21,'七尾城',90,'中部'],
 ['加賀','かが','honshu',136.45,36.4,36,'尾山御坊',60,'中部'],
 ['越前','えちぜん','honshu',136.2,35.9,49,'一乗谷城',75,'中部'],
 ['近江','おうみ','honshu',136.0,35.3,78,'観音寺城',85,'近畿'],
 ['山城','やましろ','honshu',135.75,35.0,22,'二条城',50,'近畿'],
 ['伊勢','いせ','honshu',136.4,34.5,56,'安濃津城',50,'近畿'],
 ['紀伊','きい','honshu',135.6,33.9,38,'雑賀城',55,'近畿'],
 ['大和','やまと','honshu',135.85,34.45,45,'信貴山城',85,'近畿'],
 ['河内','かわち','honshu',135.55,34.6,24,'飯盛山城',80,'近畿'],
 ['摂津','せっつ','honshu',135.3,34.8,35,'石山本願寺',100,'近畿'],
 ['丹波','たんば','honshu',135.3,35.2,26,'八上城',75,'近畿'],
 ['丹後','たんご','honshu',135.2,35.55,11,'建部山城',55,'近畿'],
 ['但馬','たじま','honshu',134.8,35.45,11,'竹田城',70,'近畿'],
 ['播磨','はりま','honshu',134.6,34.95,35,'三木城',70,'近畿'],
 ['淡路','あわじ','awaji',134.85,34.4,6,'洲本城',45,'近畿'],
 ['因幡','いなば','honshu',134.2,35.4,9,'鳥取城',65,'中国'],
 ['伯耆','ほうき','honshu',133.6,35.35,15,'羽衣石城',60,'中国'],
 ['出雲','いずも','honshu',133.0,35.4,18,'月山富田城',95,'中国'],
 ['石見','いわみ','honshu',131.95,34.75,11,'山吹城',70,'中国'],
 ['美作','みまさか','honshu',134.1,35.05,18,'高田城',50,'中国'],
 ['備前','びぜん','honshu',133.95,34.75,25,'天神山城',60,'中国'],
 ['備中','びっちゅう','honshu',133.5,34.8,22,'備中松山城',75,'中国'],
 ['備後','びんご','honshu',133.1,34.65,18,'神辺城',55,'中国'],
 ['安芸','あき','honshu',132.6,34.5,19,'吉田郡山城',80,'中国'],
 ['周防','すおう','honshu',131.8,34.2,17,'高嶺城',65,'中国'],
 ['長門','ながと','honshu',131.2,34.2,13,'且山城',50,'中国'],
 ['阿波','あわ','shikoku',134.25,33.9,18,'勝瑞城',50,'四国'],
 ['讃岐','さぬき','shikoku',133.8,34.15,15,'天霧城',60,'四国'],
 ['伊予','いよ','shikoku',132.7,33.65,36,'湯築城',55,'四国'],
 ['土佐','とさ','shikoku',133.5,33.35,20,'岡豊城',55,'四国'],
 ['筑前','ちくぜん','kyushu',130.6,33.6,33,'立花山城',80,'九州'],
 ['筑後','ちくご','kyushu',130.5,33.2,30,'柳川城',70,'九州'],
 ['豊前','ぶぜん','kyushu',131.1,33.6,20,'馬ヶ岳城',55,'九州'],
 ['豊後','ぶんご','kyushu',131.5,33.15,40,'丹生島城',75,'九州'],
 ['肥前','ひぜん','kyushu',130.0,33.2,36,'村中城',50,'九州'],
 ['肥後','ひご','kyushu',130.8,32.6,54,'隈本城',70,'九州'],
 ['日向','ひゅうが','kyushu',131.3,32.1,29,'佐土原城',55,'九州'],
 ['大隅','おおすみ','kyushu',130.85,31.4,17,'高山城',55,'九州'],
 ['薩摩','さつま','kyushu',130.3,31.7,21,'内城',60,'九州'],
];
// 山の多い国（山の絵を添える）
const MOUNTAINOUS = new Set(['飛騨','信濃','甲斐','美濃','上野','越後','陸中','羽前','羽後','岩代','大和','紀伊','美作','土佐','日向','肥後','伊予','丹波','出雲','石見','但馬','伊豆','駿河','三河','越中','陸奥']);
// 海に面していない国（地図の形の誤差で海沿い判定になるのを防ぐ）
const INLAND = new Set(['信濃','飛騨','甲斐','美濃','近江','大和','山城','美作','上野','下野','岩代','丹波']);
// 標高（3D表示で盛り上げる高さ。1=平地 〜 5=高山）
const ELEV = { 飛騨:5, 信濃:5, 甲斐:4, 美濃:3, 上野:3, 越後:2, 越中:3, 陸中:3, 羽前:3, 羽後:2, 岩代:3, 大和:3, 紀伊:3, 美作:3, 土佐:3, 日向:3, 肥後:2, 伊予:2, 丹波:3, 出雲:2, 石見:2, 但馬:3, 伊豆:3, 駿河:3, 三河:2, 陸奥:2, 下野:2, 加賀:2, 能登:2, 越前:2, 豊後:2, 薩摩:2, 大隅:2, 蝦夷:2, 佐渡:2, 阿波:3, 伊勢:2, 備中:2, 備後:2, 安芸:2, 周防:2, 因幡:2, 伯耆:2, 近江:2, 相模:2, 遠江:2, 陸前:2, 磐城:2 };
// 海をまたぐ隣接
const SEA_LINKS = [['蝦夷','陸奥'],['長門','豊前'],['周防','豊後'],['周防','伊予'],['安芸','伊予'],['備後','伊予'],['備前','讃岐'],['備中','讃岐'],['播磨','淡路'],['摂津','淡路'],['淡路','阿波'],['紀伊','阿波'],['播磨','讃岐'],['越後','佐渡'],['伊予','豊後'],['上総','相模'],['上総','武蔵'],['伊勢','三河'],['紀伊','伊勢']];
const RIVERS = [
 [[139.0,36.7],[139.5,36.2],[140.0,36.0],[140.85,35.75]], [[138.3,36.3],[138.5,37.0],[138.9,37.4],[139.05,37.9]],
 [[137.5,35.8],[137.0,35.5],[136.8,35.2]], [[135.9,35.2],[135.75,34.9],[135.4,34.7]], [[138.0,36.0],[137.8,35.4],[137.75,34.65]],
 [[140.1,38.2],[140.0,38.8],[139.85,38.95]], [[141.3,39.8],[141.2,39.0],[141.35,38.6]], [[131.2,33.2],[130.6,33.3]], [[133.7,33.8],[134.2,34.0]],
];

// ---- ポリゴン処理 ----
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
function clipHalf(poly, a, b, c) { // keep a*x+b*y<=c
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const fp = a * p[0] + b * p[1] - c, fq = a * q[0] + b * q[1] - c;
    if (fp <= 0) out.push(p);
    if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}
const polysAll = {}; // 国名 -> 多角形の配列（飛び地があれば複数）
for (const n in RAW.provinces) polysAll[n] = RAW.provinces[n].map(p => p.map(tx));
const islandPolys = RAW.islands.map(p => p.map(tx));
const polys = {}; for (const n in polysAll) polys[n] = polysAll[n].slice().sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0]; // 最大の部分
const centroid = poly => { let cx = 0, cy = 0, a = 0; for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; const f = x1 * y2 - x2 * y1; a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f; } a /= 2; return [cx / (6 * a), cy / (6 * a)]; };
const inPoly = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const distToPoly = (p, poly) => Math.min(...poly.map((a, i) => segDist(p, a, poly[(i + 1) % poly.length])));

const adj = {}; P.forEach(p => adj[p[0]] = new Set());
const names = P.map(p => p[0]);
RAW.adj.forEach(([a, b]) => { adj[a].add(b); adj[b].add(a); });
SEA_LINKS.forEach(([a, b]) => { adj[a].add(b); adj[b].add(a); });

// 乱数（再現性のため固定シード）
let seed = 20240607; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

const pathOf = poly => 'M' + poly.map(p => r1(p[0]) + ',' + r1(p[1])).join('L') + 'Z';
const provinces = P.map(p => {
  const poly = polys[p[0]];
  let c = centroid(poly); if (!inPoly(c, poly)) c = RAW.seeds[p[0]] ? tx(RAW.seeds[p[0]]) : poly[0];
  // 海に面しているか
  let coast = 0; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (Math.min(...islandPolys.map(q => distToPoly(m, q))) < 1.2) coast += Math.hypot(a[0] - b[0], a[1] - b[1]); });
  const mv = p[5], h = hash(p[0]);
  const mts = [];
  if (MOUNTAINOUS.has(p[0])) {
    const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]);
    const want = Math.min(5, Math.max(2, Math.round(Math.sqrt(Math.abs(area(poly))) / 8)));
    for (let t = 0; t < 200 && mts.length < want; t++) {
      const pt = [Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), Math.min(...ys) + rnd() * (Math.max(...ys) - Math.min(...ys))];
      if (!inPoly(pt, poly) || distToPoly(pt, poly) < 6 || Math.hypot(pt[0] - c[0], pt[1] - c[1]) < 15) continue;
      if (mts.some(m => Math.hypot(m.x - pt[0], m.y - pt[1]) < 11)) continue;
      mts.push({ x: r1(pt[0]), y: r1(pt[1]), s: r1(0.8 + rnd() * 0.6) });
    }
  }
  return {
    id: p[0], name: p[0], kana: p[1], region: p[8],
    d: polysAll[p[0]].map(pathOf).join(''), cx: r1(c[0]), cy: r1(c[1]), area: Math.round(Math.abs(area(poly))),
    neighbors: [...adj[p[0]]].sort(), coastal: coast > 10 && !INLAND.has(p[0]),
    koku: mv * 10000, gold: mv * 30 + (h % 40), food: mv * 100 + (h % 300), troops: Math.round(mv * 6) * 10 + (h % 5) * 10, loyalty: 55 + (h % 30),
    castle: { name: p[6], wall: p[7] }, elev: ELEV[p[0]] || 1, mts,
  };
});
const fuji = proj([138.73, 35.36]);
const rivers = RIVERS.map(r => { const q = r.map(proj); let d = 'M' + r1(q[0][0]) + ',' + r1(q[0][1]); for (let i = 1; i < q.length; i++) { const m = [(q[i-1][0] + q[i][0]) / 2, (q[i-1][1] + q[i][1]) / 2]; d += 'Q' + r1(q[i-1][0] + (q[i][0]-q[i-1][0])*0.2 + 4) + ',' + r1(m[1]) + ' ' + r1(q[i][0]) + ',' + r1(q[i][1]); } return d; });
const W = Math.ceil((bb[2] - bb[0]) * SC + MG * 2), H = Math.ceil((bb[3] - bb[1]) * SC + MG * 2); // viewBox

// ---- 大名 ----
// [id, 名, 色, 家紋, 本拠, 家紋の表示名]
const DAIMYO = [
 ['oda','織田','#b8432f','oda','尾張'], ['takeda','武田','#a8323a','takeda','甲斐'], ['uesugi','上杉','#3d5a80','uesugi','越後'],
 ['mori','毛利','#6c8a3a','mori','安芸'], ['hojo','北条','#7d6aa8','uroko','相模'], ['imagawa','今川','#cf7f3a','hiki2','駿河'],
 ['shimazu','島津','#4d6e72','cross','薩摩'], ['date','伊達','#b89a3c','takesuzume','羽前'],
 ['saito','斎藤','#8a6a4a','nami','美濃'], ['asakura','朝倉','#5a7f6a','mitsumori','越前'], ['miyoshi','三好','#7a8f9c','sangai','摂津'],
 ['azai','浅井','#9a7a8c','hishi','近江'], ['matsunaga','松永','#6a5d73','kuyo','大和'], ['chosokabe','長宗我部','#4f8a8a','katabami7','土佐'],
 ['amago','尼子','#8f6a3a','yotsume','出雲'], ['otomo','大友','#5b6fa0','gyoyo','豊後'], ['ryuzoji','龍造寺','#8c4f4f','nichiashi','肥前'],
 ['satake','佐竹','#9c8f55','ogi','常陸'], ['satomi','里見','#4a7a5a','hiki2','上総'], ['ashikaga','足利','#a89a78','hiki2','山城'],
 ['nanbu','南部','#7a6a50','tsuru','陸奥'], ['andou','安東','#6a8090','higi','羽後'], ['ashina','蘆名','#8a7a9a','hiki3','岩代'],
 ['utsunomiya','宇都宮','#a07a50','tomoe','下野'], ['nagano','長野','#7a9a7a','wachigai','上野'], ['honma','本間','#90805a','ume','佐渡'],
 ['jinbo','神保','#7a7a98','kiri','越中'], ['hatakeyama','畠山','#a8705a','hiki2','能登'], ['ikko','一向一揆','#c9b04a','fuji','加賀'],
 ['rokkaku','六角','#6a8aa0','yotsume45','近江'], ['kitabatake','北畠','#7a9a90','rindo','伊勢'], ['saika','雑賀衆','#5a6a80','sun','紀伊'],
 ['hatano','波多野','#9a8060','kikyo','丹波'], ['isshiki','一色','#8a5a6a','hiki3','丹後'], ['yamana','山名','#6a8f78','hiki2','但馬'],
 ['bessho','別所','#a0905a','kuyo','播磨'], ['urakami','浦上','#7a6a90','tomoe','備前'], ['mimura','三村','#8f7050','ume','備中'],
 ['ogasawara','小笠原','#5f8a9a','sangai','石見'], ['sogo','十河','#98708a','kikyo','讃岐'], ['kono','河野','#6a9070','oshiki','伊予'],
 ['chikushi','筑紫','#8a7a60','kiri','筑前'], ['kamachi','蒲池','#7a8aa8','tomoe','筑後'], ['sagara','相良','#9a6a50','kiri','肥後'],
 ['ito','伊東','#6a8a68','oda','日向'], ['kimotsuki','肝付','#80706a','ume','大隅'], ['kakizaki','蠣崎','#7a8a9a','warihishi','蝦夷'],
 ['shiba','斯波','#8a9a6a','hiki2','陸中'], ['kasai','葛西','#9a7a70','kikyo','陸前'], ['iwaki','岩城','#7a9aa8','tomoe','磐城'],
 ['chiba','千葉','#a88a5a','tsukihoshi','下総'], ['kitsuki','松浦','#6a7a90','kikyo','豊前'], ['sugihara','杉原','#907a60','ume','備後'], ['miura','三浦','#8a6a7a','hiki3','美作'],
];
// 1560年（永禄3年）の領国配置
const OWNERS_1560 = {
  oda:['尾張'], takeda:['甲斐','信濃'], uesugi:['越後'], mori:['安芸','周防','長門'], hojo:['相模','武蔵','伊豆'], imagawa:['駿河','遠江','三河'],
  shimazu:['薩摩','大隅'], date:['羽前'], saito:['美濃'], asakura:['越前'], miyoshi:['摂津','河内','阿波','淡路'], azai:[], matsunaga:['大和'],
  chosokabe:['土佐'], amago:['出雲','伯耆'], otomo:['豊後','豊前'], ryuzoji:['肥前'], satake:['常陸'], satomi:['上総'], ashikaga:['山城'],
  nanbu:['陸奥'], andou:['羽後'], ashina:['岩代'], utsunomiya:['下野'], nagano:['上野'], honma:['佐渡'], jinbo:['越中'], hatakeyama:['能登'],
  ikko:['加賀'], rokkaku:['近江'], kitabatake:['伊勢'], saika:['紀伊'], hatano:['丹波'], isshiki:['丹後'], yamana:['但馬','因幡'], bessho:['播磨'],
  urakami:['備前'], mimura:['備中'], ogasawara:['石見'], sogo:['讃岐'], kono:['伊予'], chikushi:['筑前'], kamachi:['筑後'], sagara:['肥後'],
  ito:['日向'], kimotsuki:[], kakizaki:['蝦夷'], shiba:['陸中'], kasai:['陸前'], iwaki:['磐城'], chiba:['下総'], kitsuki:[], sugihara:['備後'], miura:['美作'],
};
// 空き国（持ち主なし）= OWNERS に出てこない国
const used = new Set(Object.values(OWNERS_1560).flat());
const missing = P.map(p => p[0]).filter(n => !used.has(n));
const dup = [...used].length !== Object.values(OWNERS_1560).flat().length;
const daimyo = DAIMYO.filter(d => OWNERS_1560[d[0]].length).map(d => ({ id: d[0], name: d[1], color: d[2], mon: d[3], capital: OWNERS_1560[d[0]].includes(d[4]) ? d[4] : OWNERS_1560[d[0]][0], player: ['oda','takeda','uesugi','mori','hojo','imagawa','shimazu','date'].includes(d[0]) }));
// 本拠の国を先頭に
const scenOwners = {}; daimyo.forEach(d => scenOwners[d.id] = [d.capital, ...OWNERS_1560[d.id].filter(n => n !== d.capital)]);

const out = `// 天下布武伝 国と城のデータ（tools/gen_data.js で生成）
// 国: 石高(koku)・金・兵糧・兵数・民忠・城(名前と城壁)・隣接。大名と開始年代の領国配置も持つ。
'use strict';
const MAP_SIZE = ${JSON.stringify({ w: W, h: H })};
const ISLAND_PATHS = ${JSON.stringify(islandPolys.map(pathOf))};
const FUJI = ${JSON.stringify({ x: r1(fuji[0]), y: r1(fuji[1]) })};
const RIVER_PATHS = ${JSON.stringify(rivers)};
const PROVINCES = ${JSON.stringify(provinces)};
const DAIMYO = ${JSON.stringify(daimyo)};
// 開始年代。owners = 大名ID -> 領国（先頭が本拠）。載っていない国は空き国。
const SCENARIOS = [
  { id: 's1560', year: 1560, name: '桶狭間のころ', desc: '永禄三年。今川義元が西上を始め、天下は戦乱のただなかにある。', owners: ${JSON.stringify(scenOwners)} },
];
const PROVINCE_BY_ID = Object.fromEntries(PROVINCES.map(p => [p.id, p]));
const DAIMYO_BY_ID = Object.fromEntries(DAIMYO.map(d => [d.id, d]));
`;
fs.writeFileSync(__dirname + '/../js/data.js', out);
console.log('provinces', provinces.length, 'unowned', missing.join(','), dup ? 'DUP!' : '');
const lone = provinces.filter(p => !p.neighbors.length); console.log('isolated', lone.map(p => p.name));
console.log(provinces.map(p => p.name + ':' + p.neighbors.length + (p.coastal ? '' : '*')).join(' '));
console.log('small', provinces.filter(p => p.area < 300).map(p => p.name + p.area));
