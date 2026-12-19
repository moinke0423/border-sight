# -*- coding: utf-8 -*-
"""第五步 重算：全量重算一百九十关境，不走增量。

聚合（执行书 2.6 与 scoring_config）
  S_d = M + 0.30*(100-M)*(1-∏(1-s_i/100))   i 取该维命中项去掉 M 之后
  E_c = Σ w_d * clip(S_d, 0, 100)           六维齐全才算数
  E   = Σ Ex_c * E_c / Σ Ex_c               出口额加权，等额数据接入后启用

缺维不补零、不推估（执行书 9.6）：该维置空，关境综合置空，进待精算队列。
另给一个 partial_score 仅供页面观察命中维加权结果，正式分仍以 score 为准。
"""

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
CST = timezone(timedelta(hours=8))
DIMS = ["D1", "D2", "D3", "D4", "D5", "D6"]


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def agg(sev):
    """溢出聚合：最高项定底，其余按 1-∏(1-s/100) 抬高"""
    if not sev:
        return None
    v = sorted(sev, reverse=True)
    m = v[0]
    prod = 1.0
    for s in v[1:]:
        prod *= (1 - s / 100.0)
    return round(m + 0.30 * (100 - m) * (1 - prod), 1)


def band_of(score, bands):
    if score is None:
        return None
    for b in bands:
        if b["lo"] <= score <= b["hi"]:
            return {"name": b["name"], "color": b["color"]}
    return None


def main():
    days = sorted([p.name for p in RAW.iterdir() if p.is_dir()])
    if not days:
        return 1
    day = days[-1]
    comp = load(RAW / day / "compiled.json")
    countries = load(ROOT / "data" / "countries.json")
    cfg = load(ROOT / "data" / "scoring_config.json")
    w = cfg["weights"]
    bands = cfg["bands"]

    hit_by_country = {}
    for h in comp["hits"]:
        hit_by_country.setdefault(h["country"], []).append(h)

    rows, pending = [], []
    for tier in ("A", "B"):
        for c in countries[tier]:
            name = c["country"]
            hs = hit_by_country.get(name, [])
            dims, hit_ids = {}, []
            for d in DIMS:
                sev = [h["severity"] for h in hs if h["dim"] == d]
                dims[d] = agg(sev)
                for h in hs:
                    if h["dim"] == d:
                        hit_ids.append({"rule": h["rule"], "name": h["name"], "severity": h["severity"],
                                        "action": h["action"],
                                        "url": (h["evidence"][0]["url"] if h["evidence"] else "")})
            missing = [d for d in DIMS if dims[d] is None]
            if hs and missing:
                for d in missing:
                    pending.append({"country": name, "tier": tier, "dim": d,
                                    "reason": "该维无在效源命中，指标值待补"})
            total = None
            if not missing:
                total = round(sum(w[d] * min(100.0, max(0.0, dims[d])) for d in DIMS), 1)
            got = [d for d in DIMS if dims[d] is not None]
            partial = None
            if got and missing:
                wsum = sum(w[d] for d in got)
                partial = round(sum(w[d] * dims[d] for d in got) / wsum, 1)
            rows.append({
                "country": name,
                "tier": tier,
                "dims": dims,
                "score": total,
                "partial_score": partial,
                "band": band_of(total, bands),
                "hits": hit_ids,
                "coverage": {"target": c.get("coverage_target"), "actual": len(got), "dims_filled": got},
            })

    scored = [r for r in rows if r["score"] is not None]
    out = {
        "day": day,
        "rule_version": comp["rule_version"],
        "generated_at": datetime.now(CST).strftime("%Y-%m-%dT%H:%M:%S%z"),
        "dim_weights": w,
        "global": {
            "score": None if not scored else round(sum(r["score"] for r in scored) / len(scored), 1),
            "method": "等权，出口额权重待导入后替换",
            "n_scored": len(scored),
            "n_total": len(rows),
            "note": "六维齐全的关境才计入；当前接入三源，只有美国在册",
        },
        "countries": rows,
        "pending": pending[:400],
        "pending_total": len(pending),
        "stats": {
            "hits": len(comp["hits"]),
            "countries_with_hits": len(hit_by_country),
            "dim_filled": sum(1 for r in rows for d in DIMS if r["dims"][d] is not None),
        },
    }
    (RAW / day / "scores.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")

    print("重算：%d 关境，命中关境 %d，六维齐全 %d，待精算 %d" % (
        len(rows), len(hit_by_country), len(scored), out["pending_total"]))
    for r in rows:
        if r["hits"]:
            print("  %s  D1=%s D2=%s D3=%s 部分分=%s" % (
                r["country"], r["dims"]["D1"], r["dims"]["D2"], r["dims"]["D3"], r["partial_score"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
