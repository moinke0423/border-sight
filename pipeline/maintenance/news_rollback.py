# -*- coding: utf-8 -*-
"""整段回退新闻增量：把快照的六维退回到纯法条分，清掉 news_delta / news_seen。

什么时候用
  · 词库判据改过之后（比如发现某族把商业稿当成管制升级），旧事件还留在 news_delta 里：
    状态型（regime）事件不衰减，会一直给关境加分，必须整段清掉再让新判据重跑。
  · 误判已经叠加到线上快照时，这里能把 dims 从 law_dims 恢复、重算分数与全局指数。

做什么
  1) data/snapshot.json：每关境 dims = law_dims，清掉 news_delta / news_today，
     重算 score_dest / score / index.global，清空 changes.news 与 meta.news。
  2) data/news_delta.json 重置为空壳；data/news_seen.json 删除（下次从零开始判"今日新增"）。
  不碰任何法条数据（law_dims 本身就是法条分，保持原样）。

返回码 0 成功；非零 说明快照缺失。
"""

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "data"
CST = timezone(timedelta(hours=8))
DIMS = ["D1", "D2", "D3", "D4", "D5", "D6"]

EMPTY_DELTA = {
    "meta": {"day": "", "generated_at": "", "mode": "", "rules_version": None,
             "scoring": None, "queries_ok": 0, "queries_fail": 0, "stale": True,
             "note": "空壳：已被 news_rollback 整段回退，等下一趟新闻重跑"},
    "stats": {}, "by_country": {}, "today_by_country": {},
    "events": [], "observe": [], "dropped_sample": [],
}


def main():
    sp = DATA / "snapshot.json"
    if not sp.exists():
        print("没有 data/snapshot.json，无法回退")
        return 1
    snap = json.loads(sp.read_text(encoding="utf-8"))
    cfg = json.loads((DATA / "scoring_config.json").read_text(encoding="utf-8"))
    w = cfg.get("weights") or {"D1": 0.18, "D2": 0.14, "D3": 0.24, "D4": 0.1, "D5": 0.16, "D6": 0.18}
    home_index = (snap.get("index") or {}).get("home_index")
    home_mix = (snap.get("index") or {}).get("home_mix") or 0.15

    restored = 0
    for row in snap.get("countries", []):
        law = row.get("law_dims")
        if not isinstance(law, dict):
            continue
        row["dims"] = {d: law.get(d) for d in DIMS}
        row.pop("news_delta", None)
        row.pop("news_today", None)
        restored += 1
        dims = row["dims"]
        if all(dims.get(d) is not None for d in DIMS):
            dest = round(sum(w[d] * dims[d] for d in DIMS), 1)
            row["score_dest"] = dest
            if row.get("country") == "中国" or home_index is None:
                row["score"] = dest
            else:
                row["score"] = round((1 - home_mix) * dest + home_mix * home_index, 1)

    ch = snap.setdefault("changes", {})
    ch["news"] = []
    ch["news_as_of"] = datetime.now(CST).strftime("%Y-%m-%d")
    snap.setdefault("meta", {})["news"] = {"events_total": 0, "events_today": 0,
                                            "countries_moved": 0, "sources": 0,
                                            "note": "已整段回退，等下一趟新闻重跑"}
    scored = [r["score"] for r in snap.get("countries", []) if r.get("score") is not None]
    if scored:
        snap.setdefault("index", {})["global"] = round(sum(scored) / len(scored), 1)

    sp.write_text(json.dumps(snap, ensure_ascii=False, indent=1), encoding="utf-8")
    (DATA / "news_delta.json").write_text(json.dumps(EMPTY_DELTA, ensure_ascii=False, indent=2), encoding="utf-8")
    seen = DATA / "news_seen.json"
    if seen.exists():
        seen.unlink()
    print("已回退：%d 个关境的 dims 恢复到 law_dims，news_delta 清空，news_seen 删除" % restored)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
