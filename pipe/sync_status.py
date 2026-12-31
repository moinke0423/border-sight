# -*- coding: utf-8 -*-
"""施行状态同步：按「施行日 vs 跑批日」重判三路外部规则库的 status。

以前 status 由各抓取器在入库当天各写一套（联邦公报写 not-yet、日本官报写 in-force、
通报库写中文「已生效」），过了施行日也不翻转，库里长期留着「已到施行日却标待生效」的条目；
反过来也有还没到施行日就标 in-force 的。这里每天按日期重判一次，只改 status 与 status_basis，
不动分值、维度、依据与原文链接。
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402

FILES = (("auto_rules.json", "官报自动条目化"),
         ("eping_rules.json", "WTO 通报"),
         ("fedreg_rules.json", "联邦公报"))


def main():
    days = pipe_day.days_upto(DATA / "raw")
    if not days:
        print("施行状态同步：没有 raw 目录")
        return 1
    day = days[-1]
    n_force = n_future = 0
    flips = []
    for fn, label in FILES:
        p = DATA / fn
        if not p.exists():
            continue
        doc = json.loads(p.read_text(encoding="utf-8"))
        rows = doc.get("rules") if isinstance(doc, dict) else doc
        if not isinstance(rows, list):
            continue
        for r in rows:
            ef = str(r.get("effective_from") or "")[:10]
            if len(ef) != 10 or ef[4] != "-":
                continue
            want = "in-force" if ef <= day else "not-yet"
            if want == "in-force":
                n_force += 1
            else:
                n_future += 1
            cur = str(r.get("status") or "").strip()
            low = cur.lower()
            if low in ("expired", "已期满"):
                continue
            if low != want:
                r["status"] = want
                r["status_basis"] = "effective_date"
                flips.append((r.get("id"), cur or "-", want, ef))
        p.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print("施行状态同步 %s：已生效 %d 条，待生效 %d 条，本次翻转 %d 条" % (day, n_force, n_future, len(flips)))
    # 留档当日翻转，供入库登记把「当日转入生效」计入当日新增（页面本身不展示单日数）。
    (DATA / "raw" / day / "status_sync.json").write_text(json.dumps(
        {"day": day, "flips": [{"id": a, "from": b, "to": c, "effective_from": d} for a, b, c, d in flips]},
        ensure_ascii=False, indent=1), encoding="utf-8")
    for f in flips[:20]:
        print("  %-30s %-8s -> %-8s 施行 %s" % f)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
