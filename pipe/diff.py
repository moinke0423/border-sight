# -*- coding: utf-8 -*-
"""第三步 比对：与上一份解析结果逐条比，新增、删除、改动写进 changelog。

比对键是 uid，改动看 hash。首跑没有上一份，全部记新增并标 first_run。
无变化也写时间戳，保证每天有提交（执行书 9.2 第三步）。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"


def load_parsed(day):
    p = RAW / day / "parsed.json"
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def brief(it):
    return {"uid": it["uid"], "title": it["title"], "src": it["src"], "url": it.get("url", "")}


def main():
    days = sorted([p.name for p in RAW.iterdir() if p.is_dir()])
    if not days:
        print("没有 raw 目录")
        return 1
    day = days[-1]
    prev_day = days[-2] if len(days) > 1 else None

    today = load_parsed(day)
    if today is None:
        print("今日没有 parsed.json，先跑 parse.py")
        return 1
    prev = load_parsed(prev_day) if prev_day else None

    cur = {x["uid"]: x for x in today["items"]}
    old = {x["uid"]: x for x in prev["items"]} if prev else {}

    # 取不到 ≠ 被撤销：当日该源是“沿用上次解析”或抓取失败，就不许把它的条目记成删除。
    # （执行书口径：撤销须连续多日稳定取到、且条目确实不在列表里才成立）
    stale_src = {x.get("src") for x in today["items"] if x.get("reused_from")}
    stale_src |= {k[:-len("_reused_from")] for k in today.get("stats", {}) if k.endswith("_reused_from")}
    note = today.get("stats", {}).get("fcc_note", {}) or {}
    if note.get("from") == "历史解析沿用":
        stale_src.add("fcc_covered")

    added = [cur[u] for u in cur.keys() - old.keys()]
    removed_all = [old[u] for u in old.keys() - cur.keys()]
    removed = [x for x in removed_all if x["src"] not in stale_src]
    stale_kept = [x for x in removed_all if x["src"] in stale_src]
    changed = [cur[u] for u in cur.keys() & old.keys() if cur[u]["hash"] != old[u]["hash"]]

    log = {
        "day": day,
        "prev_day": prev_day,
        "first_run": prev is None,
        "counts": {
            "today": len(cur),
            "prev": len(old),
            "added": len(added),
            "removed": len(removed),
            "changed": len(changed),
            "stale": len(stale_kept),
        },
        "stale_src": sorted(stale_src),
        "added": [brief(x) for x in sorted(added, key=lambda y: y["uid"])],
        "removed": [brief(x) for x in sorted(removed, key=lambda y: y["uid"])],
        "stale": [brief(x) for x in sorted(stale_kept, key=lambda y: y["uid"])],
        "changed": [brief(x) for x in sorted(changed, key=lambda y: y["uid"])],
    }
    (RAW / day / "diff.json").write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding="utf-8")

    c = log["counts"]
    print("比对 %s 对 %s：今日 %d，新增 %d，删除 %d，改动 %d，未取到暂存 %d" % (
        day, prev_day or "（无上一份，首跑）", c["today"], c["added"], c["removed"], c["changed"], c["stale"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
