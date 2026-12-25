# -*- coding: utf-8 -*-
"""把世界边界（topojson 50m）转成 SVG 路径表，替代 110m 的低精度版本。

110m 海岸线在放大后是几十公里一段的折线，看上去就是毛刺；换成 50m 并把
坐标写到两位小数（0.01 图幅单位 ≈ 400 m），放大到 4 倍也不再出现阶梯。
跨 180 度经线的多边形在相邻点横向跳变处断笔，避免横贯整幅的直线。
"""

import json
from pathlib import Path

import pycountry

ROOT = Path(__file__).resolve().parent.parent
TOP = ROOT / "data" / "world50m.topo.json"
OUT = ROOT / "data" / "world_paths.json"

W, H = 1000.0, 500.0
NUM2A3 = {}
for c in pycountry.countries:
    n = getattr(c, "numeric", None)
    if n:
        NUM2A3[n] = c.alpha_3


def decode_arcs(topo):
    tr = topo["transform"]
    sx, sy = tr["scale"]
    tx, ty = tr["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0.0
        pts = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    return arcs


def ring_points(arcs, idxs):
    pts = []
    for v in idxs:
        a = arcs[~v][::-1] if v < 0 else arcs[v]
        if pts and pts[-1] == a[0]:
            pts.extend(a[1:])
        else:
            pts.extend(a)
    return pts


def to_path(rings):
    segs = []
    for r in rings:
        if len(r) < 3:
            continue
        cur = []
        prev = None
        last = None
        for lon, lat in r:
            x = round((lon + 180.0) / 360.0 * W, 2)
            y = round((90.0 - lat) / 180.0 * H, 2)
            if prev is not None and abs(x - prev) > W / 2:
                if len(cur) >= 2:
                    segs.append(cur)
                cur = []
                last = None
            if last != (x, y):
                cur.append((x, y))
                last = (x, y)
            prev = x
        if len(cur) >= 2:
            segs.append(cur)

    out = []
    for s in segs:
        out.append("M" + "L".join("%g %g" % p for p in s) + "Z")
    return "".join(out)


def main():
    topo = json.loads(TOP.read_text(encoding="utf-8"))
    arcs = decode_arcs(topo)
    geoms = topo["objects"]["countries"]["geometries"]

    paths, skipped = {}, 0
    for g in geoms:
        num = str(g.get("id", "")).zfill(3)
        a3 = NUM2A3.get(num)
        if not a3 or not g.get("arcs"):
            skipped += 1
            continue
        t = g["type"]
        if t == "Polygon":
            rings = [ring_points(arcs, r) for r in g["arcs"]]
        elif t == "MultiPolygon":
            rings = [ring_points(arcs, r) for poly in g["arcs"] for r in poly]
        else:
            skipped += 1
            continue
        d = to_path(rings)
        if d:
            paths[a3] = d

    OUT.write_text(json.dumps(paths, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("写出 %d 个国别路径，跳过 %d，文件 %.1f KB" % (
        len(paths), skipped, OUT.stat().st_size / 1024))


if __name__ == "__main__":
    raise SystemExit(main())
