# 参考画像（旧国地図）から国境ポリゴンを作る開発用スクリプト。画像そのものはゲームに入れない。
# 使い方: python3 tools/trace_map.py 参考画像.png  → tools/map_raw.json
import sys, json, math
import numpy as np, cv2
src = sys.argv[1]
im = cv2.imread(src); H, W = im.shape[:2]
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); s = hsv[..., 1].astype(int); v = hsv[..., 2].astype(int)
m = ((s > 40) | (v < 215)).astype(np.uint8)
m[:, :14] = 0; m[:, -14:] = 0; m[:14] = 0; m[-14:] = 0; m[40:110, :310] = 0
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
cn, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
mask = np.zeros_like(m)
for c in cn:
    if cv2.contourArea(c) > 250: cv2.drawContours(mask, [c], -1, 1, -1)

# 画像上の国名の位置(px) と 緯度経度（アフィン変換の当てはめ用）
LAB = {'佐渡':(562,184),'能登':(481,228),'加賀':(461,266),'越中':(507,266),'越後':(580,240),'上野':(582,284),'下野':(622,280),'常陸':(648,309),
'下総':(631,339),'上総':(634,361),'武蔵':(595,326),'相模':(581,359),'伊豆':(571,384),'駿河':(547,368),'遠江':(520,379),'三河':(497,361),
'甲斐':(555,336),'信濃':(536,300),'飛騨':(500,293),'美濃':(482,328),'尾張':(470,352),'越前':(447,296),'丹後':(398,299),'丹波':(371,331),
'但馬':(367,313),'因幡':(354,301),'伯耆':(333,301),'出雲':(293,303),'石見':(245,322),'美作':(342,323),'備前':(331,355),'備中':(315,345),
'備後':(293,335),'安芸':(265,350),'周防':(222,371),'長門':(200,347),'播磨':(366,344),'摂津':(391,355),'山城':(413,348),'近江':(428,337),
'河内':(407,370),'大和':(412,393),'伊勢':(442,381),'紀伊':(390,424),'阿波':(341,398),'讃岐':(326,375),'伊予':(260,405),'土佐':(303,413),
'筑前':(148,381),'豊前':(185,391),'筑後':(148,408),'豊後':(198,425),'肥前':(110,407),'肥後':(138,447),'日向':(177,481),'薩摩':(100,498),'大隅':(138,523)}
LL = json.load(open('tools/seeds_ll.json'))  # 名前 -> [lon,lat]
names = list(LL.keys())
A = np.array([[LL[n][0], LL[n][1], 1] for n in LAB]); bx = np.array([LAB[n][0] for n in LAB]); by = np.array([LAB[n][1] for n in LAB])
cx, *_ = np.linalg.lstsq(A, bx, rcond=None); cy, *_ = np.linalg.lstsq(A, by, rcond=None)
def ll2px(lon, lat): return (cx[0]*lon + cx[1]*lat + cx[2], cy[0]*lon + cy[1]*lat + cy[2])
res = {n: math.hypot(ll2px(*LL[n])[0]-LAB[n][0], ll2px(*LL[n])[1]-LAB[n][1]) for n in LAB}
print('affine resid max', max(res.items(), key=lambda t: t[1]), 'mean', np.mean(list(res.values())))

# 種点（ラベルがあればそれ、無ければ緯度経度から）。マスク外なら最も近い陸地へ
dist_in, lab_in = cv2.distanceTransformWithLabels(1 - mask, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
ys, xs = np.nonzero(mask)
def snap(x, y):
    x, y = int(round(x)), int(round(y))
    if 0 <= y < H and 0 <= x < W and mask[y, x]: return x, y
    i = np.argmin((xs - x) ** 2 + (ys - y) ** 2); return int(xs[i]), int(ys[i])
EXTRA = {'蝦夷', '淡路'}  # 画像に無い（または別描き）の国
seeds = {}
for n in names:
    if n in EXTRA: continue
    p = LAB.get(n) or ll2px(*LL[n]); seeds[n] = snap(*p)
# 微調整（画像と合わない種点）
# 島ごとに「いちばん近い種点」の国に塗り分ける（画像の国境線は薄くて使えないため）
ncomp, cc = cv2.connectedComponents(mask)
idx = {n: i + 2 for i, n in enumerate(seeds)}
ws = np.ones((H, W), np.int32)
areas = {c: int((cc == c).sum()) for c in range(1, ncomp)}
for c in range(1, ncomp):
    ss = [(n, p) for n, p in seeds.items() if cc[p[1], p[0]] == c]
    if not ss: continue
    py, px_ = np.nonzero(cc == c)
    d = np.stack([(px_ - p[0]) ** 2 + (py - p[1]) ** 2 for n, p in ss])
    k = d.argmin(0)
    ws[py, px_] = np.array([idx[n] for n, p in ss])[k]
print('component areas', sorted(areas.values(), reverse=True)[:8])
# 3倍に拡大してなめらかな境界を作る
K = 3; HH, WW = H * K, W * K
best = np.full((HH, WW), -1.0, np.float32); arg = np.zeros((HH, WW), np.int32)
for n, i in idx.items():
    ind = (ws == i).astype(np.float32)
    big = cv2.GaussianBlur(cv2.resize(ind, (WW, HH), interpolation=cv2.INTER_LINEAR), (0, 0), 3.0)
    upd = big > best; best[upd] = big[upd]; arg[upd] = i
smask = cv2.GaussianBlur(cv2.resize(mask.astype(np.float32), (WW, HH), interpolation=cv2.INTER_LINEAR), (0, 0), 3.0) > 0.5
lab = np.where(smask & (arg > 1), arg, 0).astype(np.int32)

# 淡路・蝦夷は緯度経度のポリゴンをそのまま使う
ISL = json.load(open('tools/extra_islands.json'))
extra_polys = {}
for n, pts in ISL.items():
    px = [ll2px(*p) for p in pts]; extra_polys[n] = px
if '淡路' in extra_polys:
    idx['淡路'] = max(idx.values()) + 1
    cv2.fillPoly(lab, [np.array([[x*K, y*K] for x, y in extra_polys['淡路']], np.int32)], idx['淡路'])

def contours(maskimg, eps):
    cs, _ = cv2.findContours(maskimg.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        if cv2.contourArea(c) < 40 * K * K * 0.3: continue
        a = cv2.approxPolyDP(c, eps, True)[:, 0, :] / K
        out.append([[round(float(x), 1), round(float(y), 1)] for x, y in a])
    return out
prov = {n: contours(lab == i, 2.0) for n, i in idx.items()}
# 隣接
pairs = {}
for a, b in ((lab[:, :-1], lab[:, 1:]), (lab[:-1, :], lab[1:, :])):
    d = (a != b) & (a > 0) & (b > 0)
    for x, y in zip(a[d], b[d]):
        k = (min(x, y), max(x, y)); pairs[k] = pairs.get(k, 0) + 1
inv = {i: n for n, i in idx.items()}
adj = sorted([inv[a], inv[b]] for (a, b), c in pairs.items() if c >= 15)
# 島の輪郭（陸地全体）
land = (lab > 0).astype(np.uint8)
islands = contours(land, 2.0)
# 蝦夷
out = {'provinces': prov, 'adj': adj, 'islands': islands, 'seeds': {n: [x, y] for n, (x, y) in seeds.items()}, 'extra': {}, 'W': W, 'H': H, 'affine': [list(map(float, cx)), list(map(float, cy))]}
hk = ISL.get('蝦夷')
if hk:
    px = [[round(x, 1), round(y, 1)] for x, y in extra_polys['蝦夷']]; out['provinces']['蝦夷'] = [px]; out['islands'].append(px)
json.dump(out, open('tools/map_raw.json', 'w'), ensure_ascii=False)
# デバッグ画像
dbg = im.copy()
rng = np.random.RandomState(3)
for n, polys in prov.items():
    col = tuple(int(v) for v in rng.randint(80, 255, 3))
    for p in polys:
        cv2.fillPoly(dbg, [np.array(p, np.float32).round().astype(np.int32)], col)
for n, polys in prov.items():
    for p in polys: cv2.polylines(dbg, [np.array(p, np.float32).round().astype(np.int32)], True, (0, 0, 0), 1)
cv2.imwrite('/tmp/claude-0/s/891617213510/scratchpad/trace_dbg.png', dbg)
print('regions', len(prov), 'adj', len(adj))
