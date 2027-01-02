# -*- coding: utf-8 -*-
"""把税号级证据接入元规则：统计每类措施的可引用行数，并给页面留一份索引。

数据来自协作者交付的 941 行措施清单，七字段，每条挂联邦公报或官方页面 URL。
接入只做两件事：给规则挂上证据条数，给页面留少量可展开的样例；
不据此改动国别综合分——这些措施只覆盖特定税号或特定实体，不是对所有商品恒生效，
展开到全品类会系统性高估。
"""

import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = ROOT / "data" / "us_trade_measures.json"
META = ROOT / "data" / "rules_meta.json"
OUT = ROOT / "data" / "measures_index.json"

MAP = {
    "232-STEEL-ALU": ("US-232-STEEL", "税则号"),
    "232-AUTO": ("US-232-AUTO", "整车税则号"),
    "232-AUTO-PARTS": ("US-232-AUTO", "零部件税则号"),
    "232-SEMI": ("US-232-CHIP", "税则号"),
    "301-FORCED-LABOR": ("US-301-FL", "税章"),
    "UFLPA-ENTITY": ("US-UFLPA", "实体"),
    "AD-CVD": ("US-AD-CVD", "案件税率"),
}


def main():
    rows = json.loads(SRC.read_text(encoding="utf-8"))
    meta = json.loads(META.read_text(encoding="utf-8"))
    idx = {r["id"]: r for r in meta["rules"]}

    by_rule = {}
    for r in rows:
        m = MAP.get(r.get("indicator"))
        if not m:
            continue
        rid, unit = m
        g = by_rule.setdefault(rid, {"unit": unit, "n": 0, "rows": [], "urls": Counter()})
        g["n"] += 1
        g["rows"].append(r)
        if r.get("source_url"):
            g["urls"][r["source_url"]] += 1

    index = {}
    for rid, g in by_rule.items():
        years = sorted({r.get("year") for r in g["rows"] if r.get("year")})
        vals = sorted({r.get("value") for r in g["rows"] if isinstance(r.get("value"), (int, float))})
        sample = []
        for r in g["rows"][:6]:
            sample.append({
                "key": (r.get("basis") or "").split("；")[0][:48],
                "value": r.get("value"),
                "basis": (r.get("basis") or "")[:120],
                "url": r.get("source_url") or "",
            })
        index[rid] = {
            "unit": g["unit"],
            "n": g["n"],
            "years": years,
            "values": vals[:6],
            "top_url": g["urls"].most_common(1)[0][0] if g["urls"] else "",
            "sample": sample,
        }
        if rid in idx:
            idx[rid]["evidence"] = {
                "n": g["n"],
                "unit": g["unit"],
                "years": years,
                "values": vals[:6],
                "url": index[rid]["top_url"],
                "note": "逐条可引，覆盖特定税则号或实体，不按全品类展开计分",
            }

    meta["version"] = "1.5"
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    OUT.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")

    total = sum(v["n"] for v in index.values())
    print("证据 %d 行，覆盖 %d 条规则，索引 %d 字节" % (total, len(index), OUT.stat().st_size))
    for rid, v in index.items():
        print("  %-16s %4d %s 年 %s 值 %s" % (rid, v["n"], v["unit"], v["years"], v["values"]))
    un = [r["indicator"] for r in rows if r.get("indicator") not in MAP]
    if un:
        print("未映射的指标：%s" % "、".join(sorted(set(un))))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
