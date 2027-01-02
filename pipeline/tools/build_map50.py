# -*- coding: utf-8 -*-
"""把世界边界（topojson 50m）转成 SVG 路径表，替代 110m 的低精度版本。

110m 海岸线在放大后是几十公里一段的折线，看上去就是毛刺；换成 50m 并把
坐标写到两位小数（0.01 图幅单位 ≈ 400 m），放大到 4 倍也不再出现阶梯。
跨 180 度经线的多边形在相邻点横向跳变处断笔，避免横贯整幅的直线。
"""

import json
from pathlib import Path

import pycountry

ROOT = Path(__file__).resolve().parent.parent.parent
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
            x = round((lon + 180.0) / 360.0 * W, 1)
            y = round((90.0 - lat) / 180.0 * H, 1)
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
    EPS = 0.35   # 图幅 1000 宽、屏幕约 900px，0.35 单位 ≈ 0.3px，抽稀后看不出差别
    for sg in segs:
        thin = rdp(sg, EPS)
        # 抽稀不能把小岛抽没了：顶点不够撑一个面的，保留原始点列
        sg = thin if len(thin) >= 3 else sg
        if len(sg) < 3:
            continue
        out.append("M" + "L".join("%g %g" % p for p in sg) + "Z")
    return "".join(out)


def rdp(pts, eps):
    """Douglas-Peucker 抽稀：把偏离弦线不到 eps 的顶点丢掉。"""
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    abx, aby = b[0] - a[0], b[1] - a[1]
    ab2 = abx * abx + aby * aby
    idx, dmax = -1, 0.0
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        if ab2 == 0:
            dx, dy = px - a[0], py - a[1]
        else:
            t = ((px - a[0]) * abx + (py - a[1]) * aby) / ab2
            t = 0.0 if t < 0 else (1.0 if t > 1 else t)
            dx, dy = px - (a[0] + t * abx), py - (a[1] + t * aby)
        d = dx * dx + dy * dy
        if d > dmax:
            dmax, idx = d, i
    if dmax > eps * eps and idx > 0:
        left = rdp(pts[:idx + 1], eps)
        right = rdp(pts[idx:], eps)
        return left[:-1] + right
    return [a, b]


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
