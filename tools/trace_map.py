# 参考の旧国地図（白地に灰色の国境線）から国境ポリゴンを作る開発用スクリプト。画像そのものはゲームに入れない。
# 使い方: python3 tools/trace_map.py 参考画像.webp  → tools/map_raw.json
import sys, json, math
import numpy as np, cv2
from PIL import Image
a = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(int); H, W = a.shape[:2]
r, g, b = a[..., 0], a[..., 1], a[..., 2]
S = 1.02  # 表示座標 → 元画像
# 国名の位置（表示座標）。画像に無い小さな国は隣へ合流させる
D = {'蝦夷':(1550,278),'陸奥':(1437,782),'佐渡':(1140,953),'越後':(1207,1036),'上野':(1217,1160),'下野':(1305,1135),'常陸':(1363,1179),
'下総':(1339,1256),'上総':(1341,1304),'武蔵':(1261,1237),'相模':(1250,1303),'伊豆':(1216,1368),'駿河':(1169,1348),'遠江':(1108,1376),
'三河':(1047,1352),'尾張':(1004,1329),'甲斐':(1181,1267),'信濃':(1120,1198),'飛騨':(1035,1207),'越中':(1043,1148),'能登':(989,1057),
'加賀':(966,1165),'越前':(937,1226),'丹後':(823,1261),'但馬':(772,1286),'因幡':(724,1291),'伯耆':(662,1283),'出雲':(586,1306),
'石見':(510,1349),'美作':(691,1329),'備後':(607,1373),'備中':(656,1368),'備前':(705,1380),'安芸':(541,1397),'周防':(471,1441),
'長門':(404,1426),'播磨':(771,1353),'丹波':(839,1322),'摂津':(839,1367),'山城':(880,1347),'近江':(928,1345),'河内':(869,1389),
'大和':(896,1434),'伊勢':(962,1401),'紀伊':(847,1491),'美濃':(1007,1275),'淡路':(777,1421),'讃岐':(692,1437),'阿波':(727,1482),
'伊予':(570,1508),'土佐':(628,1517),'筑前':(329,1497),'豊前':(388,1504),'筑後':(340,1552),'肥前':(267,1547),'豊後':(431,1571),
'肥後':(351,1626),'日向':(406,1675),'薩摩':(289,1722),'大隅':(338,1790)}
LAB = {n: (int(x * S), int(y * S)) for n, (x, y) in D.items()}
# 東北は画像では「陸奥」「出羽」の2国。ゲームでは7国に分けるので、元画像の座標で種点を置く
LAB.update({'陸奥': (1430, 710), '陸中': (1465, 850), '陸前': (1425, 975), '磐城': (1420, 1085), '岩代': (1330, 1070), '羽後': (1350, 750), '羽前': (1340, 930)})
SPLIT = {'陸奥': ['陸奥', '陸中', '陸前', '磐城', '岩代'], '出羽': ['羽後', '羽前']}  # 画像の国 → ゲームの国

tohoku_seed = {n: LAB[n] for n in ['陸奥', '陸中', '陸前', '磐城', '岩代', '羽後', '羽前']}
land = ((b - r) <= 3)                     # 海は青み、陸は白〜灰色
land[1700:, 600:1000] = False            # 琉球の枠
land = land.astype(np.uint8)
land = cv2.morphologyEx(land, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
nc, cc, st, _ = cv2.connectedComponentsWithStats(land, connectivity=8)
keep = np.zeros_like(land)
for c in range(1, nc):
    has_seed = any(cc[min(H-1,y+dy), min(W-1,x+dx)] == c for (x, y) in LAB.values() for dx in (-12, 0, 12) for dy in (-12, 0, 12))
    if st[c, cv2.CC_STAT_AREA] >= 1800 or has_seed: keep[cc == c] = 1
# 文字などで空いた穴を埋める
cn, _ = cv2.findContours(keep, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
mask = np.zeros_like(keep)
for c in cn: cv2.drawContours(mask, [c], -1, 1, -1)
white = (mask == 1) & (np.minimum(np.minimum(r, g), b) >= 248)  # 国境線・文字以外の白い面
white = cv2.erode(white.astype(np.uint8), np.ones((3, 3), np.uint8))
nw, wl = cv2.connectedComponents(white, connectivity=4)

# 国境線を壁にしたウォーターシェッド：線が途切れている所は、2つの種点のあいだで自然に分かれる
names = list(LAB.keys()); idx = {n: i + 1 for i, n in enumerate(names)}
SEA = len(names) + 2
markers = np.zeros((H, W), np.int32)
markers[cv2.erode(mask, np.ones((5, 5), np.uint8)) == 0] = SEA
for n, (x, y) in LAB.items(): cv2.circle(markers, (x, y), 16, idx[n], -1)
dark = np.clip((255 - np.minimum(np.minimum(r, g), b)) * 9, 0, 255).astype(np.uint8)  # 薄い灰色の国境線を強調
txt = cv2.dilate((np.minimum(np.minimum(r, g), b) < 175).astype(np.uint8), np.ones((7, 7), np.uint8))  # 文字は消す（国境線より濃い）
dark[txt > 0] = 0
dark = cv2.GaussianBlur(dark, (0, 0), 0.8)
img = cv2.merge([dark, dark, dark])
ws = cv2.watershed(img, markers)
lab = np.where((ws > 0) & (ws < SEA) & (mask == 1), ws, 0).astype(np.int32)
# 渡島半島は蝦夷（津軽海峡のにじみで陸奥側に取られるのを防ぐ）
yy, xx = np.mgrid[0:H, 0:W]
lab[(lab > 0) & ((yy < 525) | ((yy < 545) & (xx < 1345)))] = idx['蝦夷']
# 離れた島の国が別の島へはみ出さないように、島ごとに許される国を限定
ncm, ccm = cv2.connectedComponents(mask)
for c in range(1, ncm):
    inc = ccm == c
    ok = {idx[n] for n, (x, y) in LAB.items() if inc[y, x] or inc[max(0, y-15):y+15, max(0, x-15):x+15].any()}
    bad = inc & ~np.isin(lab, list(ok) + [0])
    lab[bad] = 0
# 国境線・文字・海岸のにじみなど：近い国へ
unl = ((lab == 0) & (mask == 1)).astype(np.uint8)
dist, near = cv2.distanceTransformWithLabels(unl, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
ly, lx = np.nonzero(unl == 0)
# 最近傍のラベル付き画素へ
from scipy.ndimage import distance_transform_edt
_, (iy, ix) = distance_transform_edt(lab == 0, return_indices=True)
filled = lab[iy, ix]
lab = np.where(mask == 1, filled, 0)
# なめらかにする
best = np.full((H, W), -1.0, np.float32); arg = np.zeros((H, W), np.int32)
for n, i in idx.items():
    ind = (lab == i).astype(np.float32)
    if not ind.any(): print('EMPTY', n); continue
    bl = cv2.GaussianBlur(ind, (0, 0), 2.0); u = bl > best; best[u] = bl[u]; arg[u] = i
lab = np.where(mask == 1, arg, 0).astype(np.int32)

def contours(m, eps):
    cs, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); out = []
    for c in cs:
        if cv2.contourArea(c) < 120: continue
        p = cv2.approxPolyDP(c, eps, True)[:, 0, :]
        out.append([[int(x), int(y)] for x, y in p])
    return out
prov = {n: contours(lab == i, 1.6) for n, i in idx.items()}
pairs = {}
for x, y in ((lab[:, :-5], lab[:, 5:]), (lab[:-5, :], lab[5:, :])):
    d = (x != y) & (x > 0) & (y > 0)
    for p, q in zip(x[d], y[d]):
        k = (min(p, q), max(p, q)); pairs[k] = pairs.get(k, 0) + 1
inv = {i: n for n, i in idx.items()}
adj = sorted([inv[p], inv[q]] for (p, q), c in pairs.items() if c >= 14)
islands = contours(lab > 0, 1.6)
# 経緯度→画像座標（川や富士山の位置用）
LL = json.load(open('tools/seeds_ll.json'))
ns = [n for n in LAB if n in LL and n not in tohoku_seed and n != '蝦夷']
A = np.array([[LL[n][0], LL[n][1], 1] for n in ns]); bx = np.array([LAB[n][0] for n in ns]); by = np.array([LAB[n][1] for n in ns])
cx, *_ = np.linalg.lstsq(A, bx, rcond=None); cy, *_ = np.linalg.lstsq(A, by, rcond=None)
print('affine mean err', np.mean(np.hypot(A @ cx - bx, A @ cy - by)))
json.dump({'provinces': prov, 'adj': adj, 'islands': islands, 'seeds': {n: list(p) for n, p in LAB.items()}, 'W': W, 'H': H,
           'affine': [list(map(float, cx)), list(map(float, cy))]}, open('tools/map_raw.json', 'w'), ensure_ascii=False)
rng = np.random.RandomState(5); dbg = (np.array(Image.open(sys.argv[1]).convert('RGB'))[..., ::-1]).copy()
for n, ps in prov.items():
    col = tuple(int(v) for v in rng.randint(90, 255, 3))
    for p in ps: cv2.fillPoly(dbg, [np.array(p, np.int32)], col)
for n, ps in prov.items():
    for p in ps: cv2.polylines(dbg, [np.array(p, np.int32)], True, (0, 0, 0), 1)
    x, y = LAB[n]; cv2.circle(dbg, (x, y), 4, (0, 0, 255), -1)
cv2.imwrite('/tmp/claude-0/s/891617213510/scratchpad/trace_dbg2.png', dbg)
print('regions', len([n for n in prov if prov[n]]), 'adj', len(adj), 'missing', [n for n in names if not prov[n]])
