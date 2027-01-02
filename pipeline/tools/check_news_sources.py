# -*- coding: utf-8 -*-
"""官方源体检：逐源抓一次，报可解析条数、日期范围、失败原因。

用途：新接源后先跑这个，确认选择器还能对上、日期能解析，再交给日更。
只读 data/news_sources.json，不写任何数据；联网，耗时约 1 分钟。
用法：python pipeline/check_news_sources.py [法域码,法域码]
"""
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))

import news_daily as nd  # noqa: E402

DATA = Path(__file__).resolve().parent.parent.parent / "data"


def check(src):
    t0 = time.time()
    arts, err = nd.fetch_source(requests.Session(), src, tries=1)
    days = sorted(a["seendate"][:8] for a in arts)
    return {
        "jur": src.get("jur"), "org": src.get("org"), "mode": src.get("mode"),
        "type": src.get("type"), "n": len(arts), "err": err,
        "first": days[0] if days else "", "last": days[-1] if days else "",
        "secs": round(time.time() - t0, 1),
        "sample": arts[0]["title"][:60] if arts else "",
    }


def main(argv=None):
    argv = argv or sys.argv[1:]
    d = json.loads((DATA / "news_sources.json").read_text(encoding="utf-8"))
    srcs = d.get("sources") or []
    if argv:
        want = {x.strip().upper() for x in argv[0].split(",") if x.strip()}
        srcs = [s for s in srcs if (s.get("jur") or "").upper() in want]
    rows = []
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(check, s): s for s in srcs}
        for f in as_completed(futs):
            rows.append(f.result())
    rows.sort(key=lambda r: (r["jur"] or "", -r["n"]))
    bad = [r for r in rows if r["n"] == 0]
    for r in rows:
        print("%-4s %-30s %-6s %-9s n=%-3d %s~%s %5ss %s %s" % (
            r["jur"], (r["org"] or "")[:30], r["mode"], r["type"], r["n"],
            r["first"], r["last"], r["secs"], r["err"][:26], r["sample"]))
    print("\n合计 %d 源，0 条 %d 源，%d 条以上 %d 源" % (
        len(rows), len(bad), 3, sum(1 for r in rows if r["n"] >= 3)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
