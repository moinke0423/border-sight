# -*- coding: utf-8 -*-
"""把世界边界（topojson 110m）转成可直接放进页面的 SVG 路径表。

投影用等距圆柱（经度线性映射横轴、纬度线性映射纵轴），不引入投影库。
跨 180 度经线的多边形在相邻点横向跳变处断笔，避免出现横贯整幅的直线。
"""

import json
from pathlib import Path

import pycountry

ROOT = Path(__file__).resolve().parent.parent.parent
TOP = ROOT / "data" / "world110m.topo.json"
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
        for lon, lat in r:
            x = (lon + 180.0) / 360.0 * W
            y = (90.0 - lat) / 180.0 * H
            if prev is not None and abs(x - prev) > W / 2:
                if len(cur) >= 2:
                    segs.append(cur)
                cur = []
            cur.append((x, y))
            prev = x
        if len(cur) >= 2:
            segs.append(cur)

    out = []
    for s in segs:
        out.append("M" + "L".join("%.1f %.1f" % p for p in s) + "Z")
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
    print("写出 %d 个国别路径，跳过 %d，文件 %d 字节" % (
        len(paths), skipped, OUT.stat().st_size))

    # 110m 尺度画不出的城市国家与小岛，用经纬度点标记位置
    DOTS = {
        "SGP": [103.8, 1.4], "HKG": [114.2, 22.3], "BHR": [50.6, 26.1], "AND": [1.6, 42.5],
        "BRB": [-59.6, 13.1], "CPV": [-23.6, 15.1], "DMA": [-61.4, 15.4], "GRD": [-61.7, 12.1],
        "KIR": [173.0, 1.4], "XKX": [21.0, 42.6], "LIE": [9.6, 47.2], "MDV": [73.5, 4.2],
        "MLT": [14.4, 35.9], "MUS": [57.6, -20.2], "FSM": [158.2, 6.9], "MCO": [7.4, 43.7],
        "NRU": [166.9, -0.5], "PLW": [134.6, 7.5], "KNA": [-62.8, 17.3], "LCA": [-61.0, 13.9],
        "VCT": [-61.2, 13.2], "WSM": [-172.1, -13.8], "SMR": [12.5, 43.9], "STP": [6.7, 0.3],
        "SYC": [55.5, -4.6], "TON": [-175.2, -21.2], "TUV": [179.2, -8.5], "VAT": [12.5, 41.9],
    }
    dots = {}
    for a3, (lon, lat) in DOTS.items():
        dots[a3] = [round((lon + 180.0) / 360.0 * W, 1), round((90.0 - lat) / 180.0 * H, 1)]
    dot_file = ROOT / "data" / "world_dots.json"
    dot_file.write_text(json.dumps(dots, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("点标记 %d 个，文件 %d 字节" % (len(dots), dot_file.stat().st_size))

    # 与 190 关境对表，看哪些关境没有边界可画
    cty = json.loads((ROOT / "data" / "countries.json").read_text(encoding="utf-8"))
    need = [x["country"] for t in ("A", "B") for x in cty[t]]
    snap = json.loads((ROOT / "data" / "snapshot.json").read_text(encoding="utf-8"))
    have = {c["country"] for c in snap["countries"]}
    miss = [n for n in need if n not in have]
    print("关境 %d，有几何 %d" % (len(need), len(need) - len(miss)))
    if miss:
        print("缺几何的关境：%s" % "、".join(miss))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
