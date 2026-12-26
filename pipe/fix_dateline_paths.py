# -*- coding: utf-8 -*-
"""把跨 180° 经线被切开的俄罗斯拼回完整一块，消除右缘那条假直线。

问题：world_paths.json 里俄罗斯被切成四段——
  seg17 主体，从西边绕到楚科奇东端 (1000,58)
  seg18 越过 180° 的那一小截，落在左缘 x=0..29
  seg19 回到 (1000,69)，再往西到 (863,132)
  seg30/31 弗兰格尔岛那一小截，同样左右各一半
每段各自闭合，于是 (1000,58) 到 (863,132) 之间被拉出一条横穿勘察加与日本北方的直线，
左缘还多出一块红色的俄罗斯残段。

做法：把左缘那一截的 x 加 1000 接到右缘，三段拼成一条连续闭环，
超出画布的部分由 .map-wrap 的 overflow:hidden 裁掉（右缘直接延伸到卡边，不再有假线）。
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, "data", "world_paths.json")


def segs(d):
    out = []
    for s in re.split(r"(?=M)", d):
        if not s.strip():
            continue
        v = [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", s)]
        q = [(v[i], v[i + 1]) for i in range(0, len(v) - 1, 2)]
        out.append(q)
    return out


def fmt(q):
    s = "M%g %g" % (q[0][0], q[0][1])
    for p in q[1:]:
        s += "L%g %g" % (p[0], p[1])
    return s + "Z"


def find(sp, first, last, tol=2):
    for i, q in enumerate(sp):
        if not q:
            continue
        if abs(q[0][0] - first[0]) <= tol and abs(q[0][1] - first[1]) <= tol \
           and abs(q[-1][0] - last[0]) <= tol and abs(q[-1][1] - last[1]) <= tol:
            return i
    return -1


def main():
    data = json.load(open(P, encoding="utf-8"))
    d = data.get("RUS")
    if not d:
        print("没有 RUS，跳过")
        return 0
    sp = segs(d)
    i17 = find(sp, (863, 132), (1000, 58))
    i18 = find(sp, (0, 58), (0, 69))
    i19 = find(sp, (1000, 69), (863, 132))
    i30 = find(sp, (0, 51), (0, 53))
    i31 = find(sp, (1000, 53), (1000, 51))
    print("命中段：", i17, i18, i19, i30, i31)
    if min(i17, i18, i19) < 0:
        print("坐标没对上，未改动")
        return 1

    big = sp[i17] + [(x + 1000, y) for x, y in sp[i18]] + sp[i19]
    seg_new = [fmt(big)]
    # 弗兰格尔岛那一小截：左右两半拼成一条竖条
    if i30 >= 0 and i31 >= 0:
        sl = [(x + 1000, y) for x, y in sp[i30]] + sp[i31]
        seg_new.append(fmt(sl))

    drop = {i17, i18, i19, i30, i31}
    rest = [fmt(q) for i, q in enumerate(sp) if i not in drop and len(q) >= 2]
    out_d = "".join(seg_new + rest)

    # 自检：不再有首尾相距很远又落在右缘的假弦
    chk = [q for q in segs(out_d)
           if ((q[0][0] - q[-1][0]) ** 2 + (q[0][1] - q[-1][1]) ** 2) ** .5 > 120]
    print("修复后剩余长弦：", [(round(q[0][0]), round(q[0][1]), round(q[-1][0]), round(q[-1][1])) for q in chk])
    data["RUS"] = out_d
    json.dump(data, open(P, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("已写回，段数 %d -> %d，文件 %d 字节" % (len(sp), len(segs(out_d)), os.path.getsize(P)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
