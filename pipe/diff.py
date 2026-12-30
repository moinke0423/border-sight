# -*- coding: utf-8 -*-
"""第三步 比对：与上一份解析结果逐条比，新增、删除、改动写进 changelog。

比对键是 uid，改动看 hash。首跑没有上一份，全部记新增并标 first_run。
无变化也写时间戳，保证每天有提交（执行书 9.2 第三步）。
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
DATA = ROOT / "data"
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402


def load_parsed(day):
    p = RAW / day / "parsed.json"
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def brief(it):
    return {"uid": it["uid"], "title": it["title"], "src": it["src"], "url": it.get("url", "")}


def external_added(day, day_dir):
    """当日「解析四源之外」的新增：ePing 新通报、官报自动条目化当日接受、联邦公报新发现。

    2026-12-29 起把这三路并进「今日新增」。以前只比 ustr301/ofac/fcc/eping 四源，
    中国政策、联邦公报、土耳其意大利等官报抓到了也永远显示「新增 0」，
    数据在库里增加、面板却看不出来，属于口径缺口而不是抓取失败。
    """
    out = []

    # 1) ePing 当日新通报（按滚动库存 id 差集判定，见 fetch_eping）
    pe = day_dir / "eping.json"
    if pe.exists():
        try:
            ep = json.loads(pe.read_text(encoding="utf-8"))
            ids = set(ep.get("new_ids") or [])
            for it in ep.get("items", []):
                if it.get("id") in ids:
                    sym = (it.get("symbol") or "").replace(" ", "")
                    out.append({"uid": "eping:" + sym,
                                "title": (it.get("title") or "")[:80],
                                "src": "ePing 新通报",
                                "url": "https://epingalert.org/en/Notification/Details/%s" % it.get("id")})
        except Exception:
            pass

    # 2) 官报自动条目化当日通过闸门的规则
    pa = day_dir / "auto_compiled.json"
    if pa.exists():
        try:
            ac = json.loads(pa.read_text(encoding="utf-8"))
            for r in ac.get("rules", []):
                out.append({"uid": "auto:" + (r.get("id") or ""),
                            "title": (r.get("name") or "")[:80],
                            "src": "官报自动条目化",
                            "url": r.get("source") or ""})
        except Exception:
            pass

    # 3) 联邦公报当日新发现（watch 里已按 3C/机构筛过，但尚未全部入规则库）
    fw = DATA / "fr_watch.json"
    if fw.exists():
        try:
            w = json.loads(fw.read_text(encoding="utf-8"))
            if (w.get("day") or "") == day:
                for it in w.get("items", []):
                    # 跨日去重：watch 抓的是近 5 天滚动窗口，同一条会连续多天出现。
                    # 只在「首次见到」当天算今日新增，其余日子不再重复计入（2026-12-30 修正）。
                    if (it.get("first_seen") or day) != day:
                        continue
                    key = it.get("url") or it.get("title") or ""
                    out.append({"uid": "fr:" + key[:80],
                                "title": (it.get("title_cn") or it.get("title") or "")[:80],
                                "src": "联邦公报新发现",
                                "url": it.get("url") or ""})
        except Exception:
            pass

    return out


def prev_day_added_uids(day):
    """前一日快照里「今日新增」已计入的 uid，用于跨日去重（取不到就返回空集）。"""
    try:
        from datetime import date, timedelta
        y, m, d = [int(x) for x in day.split("-")]
        prev = (date(y, m, d) - timedelta(days=1)).isoformat().replace("-", ".")
        p = DATA / "snapshot" / (prev + ".json")
        if not p.exists():
            return set()
        ch = json.loads(p.read_text(encoding="utf-8")).get("changes", {}) or {}
        return {x.get("uid") for x in (ch.get("added") or [])}
    except Exception:
        return set()


def main():
    days = pipe_day.days_upto(RAW)
    if not days:
        print("没有 raw 目录")
        return 1
    day = days[-1]
    day_dir = RAW / day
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

    # 四源之外的三路新增并进来，让「今日新增」能反映全渠道真实增量
    ext = external_added(day, day_dir)
    seen = {x["uid"] for x in added} | {x["uid"] for x in removed_all}
    # 兜底：前一天快照已计入过的新增，今天不再算（watch 滚窗 + 当日多次运行都靠这一层挡）
    prev_uids = prev_day_added_uids(day)
    ext = [x for x in ext if x["uid"] and x["uid"] not in seen and x["uid"] not in prev_uids]
    added_all = [brief(x) for x in added] + ext
    by_src = {}
    for x in added_all:
        by_src[x["src"]] = by_src.get(x["src"], 0) + 1

    log = {
        "day": day,
        "prev_day": prev_day,
        "first_run": prev is None,
        "counts": {
            "today": len(cur),
            "prev": len(old),
            "added": len(added_all),
            "added_parsed": len(added),
            "added_ext": len(ext),
            "removed": len(removed),
            "changed": len(changed),
            "stale": len(stale_kept),
        },
        "by_src": by_src,
        "stale_src": sorted(stale_src),
        "added": [brief(x) for x in sorted(added, key=lambda y: y["uid"])] + ext,
        "added_ext": ext,
        "removed": [brief(x) for x in sorted(removed, key=lambda y: y["uid"])],
        "stale": [brief(x) for x in sorted(stale_kept, key=lambda y: y["uid"])],
        "changed": [brief(x) for x in sorted(changed, key=lambda y: y["uid"])],
    }
    (RAW / day / "diff.json").write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding="utf-8")

    c = log["counts"]
    print("比对 %s 对 %s：今日 %d，新增 %d（四源 %d + 渠道 %d），删除 %d，改动 %d，未取到暂存 %d" % (
        day, prev_day or "（无上一份，首跑）", c["today"], c["added"], c["added_parsed"],
        c["added_ext"], c["removed"], c["changed"], c["stale"]))
    if log["by_src"]:
        print("  新增分源：%s" % "、".join("%s %d" % (k, v) for k, v in sorted(
            log["by_src"].items(), key=lambda x: -x[1])))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
