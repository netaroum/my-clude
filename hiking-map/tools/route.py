import json, math, os, re, sys, heapq, subprocess
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from spec import SPEC
D = sys.argv[1]
mts = {m['id']: m for m in json.load(open(D + '/geo/mts.json'))}
R = 6371000.0
def hav(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2-la1)/2)**2 + math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2
    return 2*R*math.asin(math.sqrt(h))
PEN = {"path":1,"footway":1,"track":1.05,"steps":1,"bridleway":1,"pedestrian":1,"cycleway":1.1,"living_street":1.1,
       "residential":1.15,"unclassified":1.15,"service":1.2,"road":1.2,"tertiary":1.35,"secondary":1.7,"primary":2.0}
# 標高: Terrarium z14
Z = 14; cache = {}
def tile(x, y):
    if (x, y) in cache: return cache[(x, y)]
    f = f"{D}/tiles14/{x}_{y}.png"
    if not os.path.exists(f):
        subprocess.run(["curl","-sS","-o",f,f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png"], check=True)
    a = np.asarray(Image.open(f).convert("RGB")).astype(np.float64)
    cache[(x, y)] = a[:,:,0]*256 + a[:,:,1] + a[:,:,2]/256 - 32768
    return cache[(x, y)]
def elev(lat, lon):
    n = 2**Z
    fx = (lon+180)/360*n*256 - 0.5
    fy = (1-math.log(math.tan(math.radians(lat))+1/math.cos(math.radians(lat)))/math.pi)/2*n*256 - 0.5
    x0, y0 = int(math.floor(fx)), int(math.floor(fy)); dx, dy = fx-x0, fy-y0
    v = lambda x, y: tile(x//256, y//256)[y%256, x%256]
    return max(0.0, v(x0,y0)*(1-dx)*(1-dy)+v(x0+1,y0)*dx*(1-dy)+v(x0,y0+1)*(1-dx)*dy+v(x0+1,y0+1)*dx*dy)
def pick(els, rx, near, maxd, prefer=None):
    best = None
    for e in els:
        nm = e.get('tags', {}).get('name', '')
        if not nm or not re.search(rx, nm): continue
        p = (e['lat'], e['lon']) if 'lat' in e else ((e['center']['lat'], e['center']['lon']) if 'center' in e else None)
        if not p: continue
        d = hav(p, near)
        if prefer and prefer(e): d *= 0.5
        if d <= maxd and (best is None or d < best[0]): best = (d, p, nm)
    return best
def dijkstra(adj, s, t):
    dist = {s: 0}; prev = {}; pq = [(0, s)]
    while pq:
        d, u = heapq.heappop(pq)
        if u == t: break
        if d > dist[u]: continue
        for v, w in adj.get(u, ()):
            nd = d + w
            if nd < dist.get(v, 1e18): dist[v] = nd; prev[v] = u; heapq.heappush(pq, (nd, v))
    if t not in dist: return None
    path = [t]
    while path[-1] != s: path.append(prev[path[-1]])
    return path[::-1]
def simplify(pts, tol):
    if len(pts) < 3: return pts
    def perp(p, a, b):
        ax, ay = 0, 0
        bx = (b[1]-a[1])*111320*math.cos(math.radians(a[0])); by = (b[0]-a[0])*110540
        px = (p[1]-a[1])*111320*math.cos(math.radians(a[0])); py = (p[0]-a[0])*110540
        L = math.hypot(bx, by) or 1e-9
        return abs(bx*py - by*px)/L
    keep = [0, len(pts)-1]; stack = [(0, len(pts)-1)]
    while stack:
        i, j = stack.pop(); dm, k = 0, -1
        for q in range(i+1, j):
            d = perp(pts[q], pts[i], pts[j])
            if d > dm: dm, k = d, q
        if dm > tol: keep.append(k); stack += [(i, k), (k, j)]
    return [pts[i] for i in sorted(keep)]
def resample(pts, step):
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        d = hav(a, b); n = int(d // step)
        for k in range(1, n+1):
            t = k*step/d
            if t < 1: out.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))
        out.append(b)
    return out
res = {}; report = []
only = sys.argv[2:] 
for mid, m in mts.items():
    if only and mid not in only: continue
    f = f"{D}/osm/{mid}.json"
    if not os.path.exists(f): report.append((mid, "no data")); continue
    els = json.load(open(f))['elements']; sp = SPEC[mid]
    ways = [e for e in els if e['type'] == 'way' and 'geometry' in e and 'highway' in e.get('tags', {})]
    pois = [e for e in els if not (e['type'] == 'way' and 'geometry' in e and 'highway' in e.get('tags', {}))]
    coord = {}; adj = {}
    for w in ways:
        pen = PEN.get(w['tags']['highway'], 1.5)
        for (a, b), (ga, gb) in zip(zip(w['nodes'], w['nodes'][1:]), zip(w['geometry'], w['geometry'][1:])):
            pa, pb = (ga['lat'], ga['lon']), (gb['lat'], gb['lon'])
            coord[a] = pa; coord[b] = pb
            d = hav(pa, pb) * pen
            adj.setdefault(a, []).append((b, d)); adj.setdefault(b, []).append((a, d))
    summit0 = (m['lat'], m['lon'])
    pk = pick([e for e in pois if e.get('tags', {}).get('natural') == 'peak'], sp['peak'], summit0, 1500)
    summit = pk[1] if pk else summit0
    st = pick(pois, sp['start'], summit, 9000, prefer=lambda e: e.get('tags', {}).get('railway') == 'station' or e.get('tags',{}).get('highway') == 'bus_stop')
    if not st: report.append((mid, "start not found")); continue
    legs = [(st[1], summit)]
    en = None
    if 'end' in sp:
        en = pick(pois, sp['end'], summit, 12000, prefer=lambda e: e.get('tags', {}).get('railway') == 'station')
        if en: legs.append((summit, en[1]))
    nodes = list(coord.keys()); arr = np.array([coord[n] for n in nodes])
    def snap(p):
        dl = (arr[:,0]-p[0])*110540; do = (arr[:,1]-p[1])*111320*math.cos(math.radians(p[0]))
        i = int(np.argmin(dl*dl+do*do)); return nodes[i], math.sqrt(float(dl[i]**2+do[i]**2))
    full = []; ok = True; snaps = []
    for a, b in legs:
        sa, da = snap(a); sb, db = snap(b); snaps += [round(da), round(db)]
        path = dijkstra(adj, sa, sb)
        if not path: ok = False; break
        seg = [coord[n] for n in path]
        full += seg if not full else seg[1:]
        if a == legs[0][0]: summit_pt = seg[-1]
    if not ok: report.append((mid, "no path")); continue
    pts = resample(simplify(full, 4), 30)
    # 山頂のインデックス
    si = min(range(len(pts)), key=lambda i: hav(pts[i], summit_pt))
    if not en: pts = pts[:si+1]
    el = [elev(*p) for p in pts]
    # ノイズを抑えるため移動平均して累積標高差
    sm = np.convolve(np.pad(el, 2, mode='edge'), np.ones(5)/5, mode='valid')
    up = sum(max(0, b-a) for a, b in zip(sm[:si+1], sm[1:si+1]))
    dn = sum(max(0, a-b) for a, b in zip(sm[si:], sm[si+1:])) if en else up
    dist_up = sum(hav(a, b) for a, b in zip(pts[:si+1], pts[1:si+1]))
    dist_dn = sum(hav(a, b) for a, b in zip(pts[si:], pts[si+1:])) if en else dist_up
    res[mid] = {"s": st[2], "e": en[2] if en else None, "si": si,
                "p": [[round(p[0], 5), round(p[1], 5), round(v)] for p, v in zip(pts, el)],
                "du": round(dist_up), "dd": round(dist_dn), "up": round(up),
                "dn": round(dn if en else up)}
    report.append((mid, f"start={st[2]}({round(st[0])}m from summit) peak={'OSM:'+pk[2] if pk else 'ours'} snap={snaps} dist={dist_up/1000:.1f}km up={up:.0f}m pts={len(pts)} maxel={max(el):.0f}/{m['e']}"))
for r in report: print(*r)
json.dump(res, open(D + '/geo/routes' + ('_part' if only else '') + '.json', 'w'), ensure_ascii=False, separators=(',', ':'))
