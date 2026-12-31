# -*- coding: utf-8 -*-
"""入库登记：给每条规则记 first_seen，让「今日新增」覆盖全部渠道、不静默归零。

问题来源：以前「今日新增」只比当天四源解析产物，再加 ePing／官报／公报的当日中间文件。
条目先入库、隔一天才进分的那类（2026-12-31 加拿大两条就是），当天中间文件里没有它，
面板于是显示「新增 0」，而库里其实多了条目——口径缺口，不是抓取失败。

做法：在发布之前给四个规则库（静态库、通报库、联邦公报、官报自动）里的每个 id 打一次
首次出现日，之后每天只登记当日新出现的 id，并直接补进当日 diff.json 的「今日新增」。
同时算出近 7 日新增条数，供页面按周口径展示，避免单日为 0 时被误读成没更新。
"""

import json
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW = DATA / "raw"
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402

STORES = (("rules_meta.json", "规则库新增"), ("eping_rules.json", "WTO 通报"),
          ("fedreg_rules.json", "联邦公报"), ("auto_rules.json", "官报自动条目化"))


def load(p, default=None):
    p = Path(p)
    if not p.exists():
        return default
    return json.loads(p.read_text(encoding="utf-8"))


def dump(p, obj):
    Path(p).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def best_date(r, day):
    """一条规则能拿到的最靠前日期：分发／发布／施行日。

    三样都没有就返回空串——空串不进近 7 日窗口，避免把「无日期条目」按跑批日
    全塞进本周新增（首跑回填时会把 279 条堆成一周增量，2026-12-31 修正）。
    """
    for fld in ("distributed", "published", "published_at", "effective_from"):
        v = str(r.get(fld) or "")[:10]
        if len(v) == 10 and v[4] == "-" and v <= day:
            return v
    return ""


def main():
    days = pipe_day.days_upto(RAW)
    if not days:
        print("入库登记：没有 raw 目录")
        return 1
    day = days[-1]
    dp = RAW / day / "diff.json"
    diff = load(dp)
    if diff is None:
        print("入库登记：还没有 %s 的 diff.json，先跑 diff.py" % day)
        return 1

    cur = {}
    for fn, label in STORES:
        doc = load(DATA / fn, {})
        rows = doc.get("rules") if isinstance(doc, dict) else doc
        if not isinstance(rows, list):
            continue
        for r in rows:
            rid = r.get("id")
            if not rid or rid in cur:
                continue
            cur[rid] = {"src": label, "title": (r.get("name") or r.get("title") or "")[:90],
                        "url": r.get("source") or r.get("url") or "",
                        "date": best_date(r, day)}

    reg_p = DATA / "rules_seen.json"
    reg = load(reg_p)
    first_run = reg is None
    seen = (reg or {}).get("ids") or {}

    if first_run:
        # 首次建档：按各自发布／施行日回填，历史不计入今日新增
        for rid, v in cur.items():
            seen[rid] = {"first_seen": v["date"], "src": v["src"]}
        added = []
        print("入库登记：首次建档 %d 条（不回填今日新增）" % len(seen))
    else:
        for rid, v in cur.items():
            if rid not in seen:
                seen[rid] = {"first_seen": day, "src": v["src"]}
        # 当日新增按「首次出现日等于跑批日」取，而不是「本次跑批比上次多了什么」：
        # 同一天补跑第二次时前者仍有值，后者必然归零，面板会被误读成停更。
        added = [dict(v, uid="reg:" + rid) for rid, v in cur.items()
                 if (seen.get(rid) or {}).get("first_seen") == day]
        print("入库登记：当日新入库 %d 条（当日累计）" % len(added))

    # 当日转入生效：施行日到当日到期的条目，同样属于「今天库里多了一条可用的规则」，
    # 与首次入库不重复计，页面照旧用周口径展示。
    sp = RAW / day / "status_sync.json"
    if sp.exists():
        try:
            flips = json.loads(sp.read_text(encoding="utf-8")).get("flips") or []
        except Exception:
            flips = []
        n_eff = 0
        for f in flips:
            rid = str(f.get("id") or "")
            if not rid or f.get("to") != "in-force" or f.get("from") == "in-force":
                continue
            v = cur.get(rid) or {}
            added.append({"uid": "eff:" + rid, "title": str(v.get("title") or "")[:90],
                          "url": v.get("url") or "", "src": "当日生效"})
            n_eff += 1
        if n_eff:
            print("入库登记：当日转入生效 %d 条" % n_eff)

    # 近 7 日（含当日）新出现条数：页面按周口径展示的兜底数
    since = (date(*[int(x) for x in day.split("-")]) - timedelta(days=6)).isoformat()
    week = [rid for rid, v in seen.items() if (v.get("first_seen") or "") >= since]

    # 补进当日 diff：已有 uid（如 auto:xxx、eping:xxx）覆盖到的条目不再重复计
    have = " | ".join(str(x.get("uid") or "") for x in (diff.get("added") or []))
    fresh = [x for x in added if x["uid"][4:] not in have]
    if fresh:
        diff["added"] = list(diff.get("added") or []) + [
            {"uid": x["uid"], "title": x["title"], "src": x["src"], "url": x["url"]} for x in fresh]
        diff["added_ext"] = list(diff.get("added_ext") or []) + [
            {"uid": x["uid"], "title": x["title"], "src": x["src"], "url": x["url"]} for x in fresh]
        diff["by_src"] = dict(diff.get("by_src") or {})
        for x in fresh:
            diff["by_src"][x["src"]] = diff["by_src"].get(x["src"], 0) + 1
    counts = diff.setdefault("counts", {})
    counts["added"] = len(diff.get("added") or [])
    counts["added_store"] = len(fresh)
    counts["added_7d"] = max(len(week) + len([x for x in fresh if x["uid"][4:] not in week]),
                             counts["added"])
    dump(dp, diff)
    dump(reg_p, {"version": 1, "updated": day, "count": len(seen), "ids": seen})

    print("入库登记完成：库内 %d 条，今日补登 %d 条，近 7 日新增 %d 条" % (
        len(seen), len(fresh), counts["added_7d"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
