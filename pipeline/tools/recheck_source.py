# -*- coding: utf-8 -*-
"""单源重测：抓指定源并就地更新当日 raw、fetch_report.json 与 health.json。

用途
  改完 sources.yaml 里的 url / url_alt 之后，不必等次日整趟跑批，先对受影响
  的源单独重取一次，把「通/不通」如实写回当日产物。抓取逻辑复用 fetch.fetch_one，
  UA、超时、重试、备用入口、条件请求与主流程完全一致。

用法
  python pipeline/recheck_source.py in_dgft de_recht
  python pipeline/recheck_source.py --all        # 当日全部源重测
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "data"
RAW = DATA / "raw"
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402
import fetch  # noqa: E402


def main(argv):
    sources = fetch.load_sources()
    daily = [s for s in sources if s.get("frequency") != "once"]
    want = argv or []
    if want == ["--all"]:
        picked = daily
    else:
        by_id = {s["id"]: s for s in sources}
        picked = [by_id[i] for i in want if i in by_id]
        missing = [i for i in want if i not in by_id]
        if missing:
            print("未知源 id：%s" % "、".join(missing))
    if not picked:
        print("没有要重测的源")
        return 1

    day = pipe_day.today()
    day_dir = RAW / day
    day_dir.mkdir(parents=True, exist_ok=True)

    items = []
    for src in picked:
        path, meta = fetch.fetch_one(src, day, day_dir)
        (day_dir / ("%s.meta.json" % src["id"])).write_text(
            json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        items.append(meta)
        line = "%d 字节 %s" % (meta["bytes"], meta.get("note") or "")
        print("  [%s] %-10s %s" % ("成功" if meta["ok"] else "失败", src["id"],
                                 line if meta["ok"] else (meta.get("error") or "无")))
    got = {m["id"]: m for m in items}

    rep_p = day_dir / "fetch_report.json"
    if rep_p.exists():
        rep = json.loads(rep_p.read_text(encoding="utf-8"))
        rows = rep.get("items") or []
        for i, row in enumerate(rows):
            if row.get("id") in got:
                rows[i] = got[row["id"]]
                got.pop(row["id"], None)
        rows.extend(got.values())
        rep["items"] = rows
        rep["total"] = len(rows)
        rep["ok"] = sum(1 for x in rows if x.get("ok"))
        rep["fail"] = sum(1 for x in rows if not x.get("ok"))
        rep["fetched_at"] = fetch.iso(fetch.now())
        rep_p.write_text(json.dumps(rep, ensure_ascii=False, indent=2), encoding="utf-8")

    h_p = DATA / "health.json"
    if h_p.exists():
        h = json.loads(h_p.read_text(encoding="utf-8"))
        rows = h.get("items") or []
        for i, row in enumerate(rows):
            m = got.get(row.get("id"))
            if not m:
                continue
            for k in ("ok", "http", "bytes", "sha256", "fetched_at", "stale_hours", "reused", "note", "error"):
                if k in m:
                    row[k] = m[k]
            row["url"] = m.get("url") or row.get("url")
        h["checked_at"] = fetch.iso(fetch.now())
        h["total"] = len(rows)
        h["ok"] = sum(1 for x in rows if x.get("ok"))
        h["fail"] = sum(1 for x in rows if not x.get("ok"))
        h_p.write_text(json.dumps(h, ensure_ascii=False, indent=2), encoding="utf-8")
        print("health：正常 %d / %d" % (h["ok"], h["total"]))

    # 首屏合并包 data/boot.json 里带了 health 副本，页面读的是它，一并同步
    b_p = DATA / "boot.json"
    if h_p.exists() and b_p.exists():
        boot = json.loads(b_p.read_text(encoding="utf-8"))
        boot["health"] = json.loads(h_p.read_text(encoding="utf-8"))
        b_p.write_text(json.dumps(boot, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print("boot.json 的 health 已同步")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
