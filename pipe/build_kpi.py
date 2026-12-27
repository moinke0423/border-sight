# -*- coding: utf-8 -*-
"""把 data/snapshot/*.json 与 data/snapshot.json 里的真实值抽成 KPI 历史序列。

输出 data/kpi_history.json，供首页四张 KPI 卡的「较上周」差值和迷你折线使用。
所有数值只来自当日快照与 rules_meta.json 的 effective_from，不造数。
"""
import glob
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")


def hit_count(snap):
    rows = snap["countries"]
    if isinstance(rows, dict):
        rows = list(rows.values())
    # 母国叠加产生的副本不计入命中条目数，只数各关境自身的规则命中
    return sum(1 for c in rows for h in (c.get("hits") or []) if not h.get("home"))


def point(snap, rules, fr_n, is_today):
    """一条日快照 -> 四个 KPI 的真实值。"""
    idx = snap.get("index") or {}
    rows = snap["countries"]
    if isinstance(rows, dict):
        rows = list(rows.values())
    day = snap["meta"]["snapshot"].replace(".", "-")

    # 覆盖国家：快照里出现过的国家数
    coverage = len(rows)
    # 规则命中：所有国家命中规则条数之和（元规则已按法域展开）
    hits = hit_count(snap)
    # 六维齐全：index 里记的已评分国家数
    complete = idx.get("n_scored") or 0

    # 本周异动：截至当日往前 7 天内生效的法条 + 当日公报线索（仅当日有抓取）
    lo = shift(day, -7)
    fresh = 0
    for r in rules.get("rules", []):
        ef = r.get("effective_from")
        if ef and lo < str(ef) <= day:
            fresh += 1
    moves = fresh + (fr_n if is_today else 0)

    return {
        "date": day,
        "ver": snap["meta"].get("rule_version"),
        "n_total": idx.get("n_total") or len(rows),
        "coverage": coverage,
        "hits": hits,
        "complete": complete,
        "global": idx.get("global"),
        "moves": moves,
    }


def shift(day, n):
    import datetime
    d = datetime.date.fromisoformat(day) + datetime.timedelta(days=n)
    return d.isoformat()


def main():
    rules = json.load(io.open(os.path.join(DATA, "rules_meta.json"), encoding="utf-8"))
    fr = json.load(io.open(os.path.join(DATA, "fr_watch.json"), encoding="utf-8"))
    fr_n = fr.get("count") or 0
    today = fr.get("day") or ""

    pts = {}
    for f in glob.glob(os.path.join(DATA, "snapshot", "*.json")):
        snap = json.load(io.open(f, encoding="utf-8"))
        p = point(snap, rules, fr_n, snap["meta"]["snapshot"].replace(".", "-") == today)
        pts[p["date"]] = p

    cur = json.load(io.open(os.path.join(DATA, "snapshot.json"), encoding="utf-8"))
    p = point(cur, rules, fr_n, True)
    pts[p["date"]] = p

    series = [pts[k] for k in sorted(pts)]
    out = {
        "updated_at": (cur.get("meta") or {}).get("generated_at"),
        "today": p["date"],
        "note": "每条都取自当日快照与法条生效日，没有模拟值",
        "points": series,
    }
    dst = os.path.join(DATA, "kpi_history.json")
    io.open(dst, "w", encoding="utf-8").write(json.dumps(out, ensure_ascii=False, indent=1))
    print("wrote", dst, len(series), "points")
    for s in series:
        print(" ", s)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
