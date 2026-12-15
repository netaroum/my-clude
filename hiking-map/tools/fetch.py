import json, os, sys, time, subprocess
sys.path.insert(0, os.path.dirname(__file__))
from spec import SPEC
D = sys.argv[1]
mts = json.load(open(D + '/geo/mts.json'))
HW = "path|footway|track|steps|bridleway|pedestrian|living_street|residential|unclassified|service|tertiary|secondary|primary|cycleway|road"
for m in mts:
    out = f"{D}/osm/{m['id']}.json"
    if os.path.exists(out): continue
    sp = SPEC[m['id']]; r = sp.get('r', 0.055)
    lat, lon = m['lat'], m['lon']
    lo = r / max(0.5, __import__('math').cos(__import__('math').radians(lat)))
    bb = f"{lat-r},{lon-lo},{lat+r},{lon+lo}"
    names = sp['start'] + ("|" + sp['end'] if 'end' in sp else "") + "|" + sp['peak']
    q = f'''[out:json][timeout:120];
way["highway"~"^({HW})$"]["foot"!="no"]["access"!="private"]({bb});
out geom;
(node["name"~"{names}"]({bb}); way["name"~"{names}"]({bb}); node["natural"="peak"]({bb}););
out center tags;'''
    for attempt in range(40):
        r_ = subprocess.run(["curl", "-sS", "-m", "180", "-o", out + ".tmp", "--data-urlencode", "data=" + q,
                             "os.environ.get("OVERPASS_URL", "https://overpass-api.de/api/interpreter")"], capture_output=True, text=True)
        ok = os.path.exists(out + ".tmp") and open(out + ".tmp", encoding="utf-8", errors="ignore").read(200).lstrip().startswith("{")
        if ok:
            try:
                n = len(json.load(open(out + ".tmp"))["elements"])
                os.rename(out + ".tmp", out); print(m['id'], n, flush=True); break
            except Exception as e:
                pass
        time.sleep(4)
    else:
        print(m['id'], "FAILED", flush=True)
    time.sleep(3)
