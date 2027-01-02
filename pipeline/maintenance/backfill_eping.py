# -*- coding: utf-8 -*-
"""WTO 通报回溯补库：把回溯窗口内全部分发批次的通报一次取全并落盘。

只做三件事：按分发日窗口翻页取全 → 精简 → 统计 3C 相关条数。
不直接改 rules，不直接改分数；先看量，再决定怎么入。
产出 data/eping_backfill.json（含 items / 分发日分布 / 与现有滚动库的差集）
"""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "data"
CST = timezone(timedelta(hours=8))
API = "https://eping.wto.org/api/v1/azureSearch/getAll"
UA = "border-sight/0.1 (+https://moinke0423.github.io/border-sight/; course project)"
PAGE_SIZE = 100
MAX_PAGES = 130

import sys
sys.path.insert(0, str(ROOT / "pipeline"))
from compile_eping import relevance  # noqa: E402  复用同一套 3C 判定，口径不另立


def fetch(from_s, to_s):
    items, pages = [], 0
    frm = from_s + "T00:00:00"
    to = to_s + "T23:59:59"
    for page in range(1, MAX_PAGES + 1):
        params = {"DistributionDateFrom": frm, "DistributionDateTo": to, "Page": page,
                  "PageSize": PAGE_SIZE, "ForPublic": "true", "Language": 1}
        for _ in range(3):
            try:
                r = requests.get(API, params=params, headers={"User-Agent": UA}, timeout=90)
                r.raise_for_status()
                d = r.json()
                break
            except Exception as e:
                print("  retry", page, e)
                d = None
        if not d:
            raise SystemExit("接口失败，page=%d" % page)
        batch = d.get("items") or []
        items.extend(batch)
        pages += 1
        print("  page %d +%d -> %d / %s" % (page, len(batch), len(items), d.get("totalCount")))
        if not batch or len(items) >= int(d.get("totalCount") or 0):
            break
    return items, pages


def slim(it):
    def s(v):
        if isinstance(v, (list, tuple)):
            v = ";".join(str(x) for x in v if x)
        return (v or "").strip() if isinstance(v, str) else ("" if v is None else str(v))

    def codes(v):
        if isinstance(v, (list, tuple)):
            return ";".join([(x.get("code") if isinstance(x, dict) else str(x)) or "" for x in v])
        return s(v)

    return {
        "id": str(it.get("id") or ""), "area": s(it.get("area")), "type": s(it.get("notificationType")),
        "symbol": s(it.get("documentSymbol")), "member": s(it.get("notifyingMember")),
        "member_code": s(it.get("notifyingMemberCode")),
        "distributed": (s(it.get("distributionDate")) or "")[:10] or None,
        "adopt_proposed": (s(it.get("proposedAdoptionDate")) or "")[:10] or None,
        "eif_proposed": (s(it.get("proposedEntryIntoForceDate")) or "")[:10] or None,
        "comment_deadline": (s(it.get("commentDeadlineDate")) or "")[:10] or None,
        "title": s(it.get("title"))[:400], "products": s(it.get("productsFreeText"))[:300],
        "ics": codes(it.get("icsCodes") or it.get("ics"))[:200] or None,
        "hs": codes(it.get("hsCodes") or it.get("hs"))[:200] or None,
    }


def main():
    to_s = datetime.now(CST).strftime("%Y-%m-%d")
    from_s = "2026-09-01"
    print("回溯窗口 %s ~ %s" % (from_s, to_s))
    raw, pages = fetch(from_s, to_s)
    items = [slim(x) for x in raw]
    seen, uniq = set(), []
    for it in items:
        if it["id"] in seen:
            continue
        seen.add(it["id"]); uniq.append(it)
    rel = [it for it in uniq if relevance(it)[3]]
    dist = {}
    for it in uniq:
        dist[it["distributed"]] = dist.get(it["distributed"], 0) + 1
    have = set()
    p = DATA / "eping_recent.json"
    if p.exists():
        blob = json.loads(p.read_text(encoding="utf-8"))
        for it in (blob.get("items") if isinstance(blob, dict) else blob):
            have.add(str(it.get("id")))
    new = [it for it in uniq if it["id"] not in have]
    out = {"from": from_s, "to": to_s, "built_at": datetime.now(CST).isoformat(timespec="seconds"),
           "pages": pages, "items": uniq, "counts": {"total": len(uniq), "relevant_3c": len(rel),
           "already": len(uniq) - len(new), "new": len(new)}, "distributed": dist,
           "eif_given": sum(1 for it in uniq if it["eif_proposed"])}
    (DATA / "eping_backfill.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({k: out[k] for k in ("counts", "distributed", "eif_given")}, ensure_ascii=False, indent=1))
    print("窗口内 3C 相关成员分布：")
    from collections import Counter
    print(Counter(it["member"] for it in rel).most_common(12))


if __name__ == "__main__":
    main()
