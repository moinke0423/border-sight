# -*- coding: utf-8 -*-
"""WTO ePing 抓取：成员 TBT/SPS 通报，按分发日期窗口翻页取全。

为什么用它
  ePing 是 WTO 官方的 SPS/TBT 通报平台，覆盖全体成员、逐日更新，
  每条通报带「拟通过日 / 拟生效日 / 评议截止日 / 目标产品」，
  是唯一一个能对每个关境都做到「每天有没有新动静」可核查的公开源。

产出
  data/raw/<北京时间日期>/eping.json   精简后的通报条目（去掉长正文，只留判定与展示必需字段）
  data/raw/<日期>/eping.meta.json      请求窗口、翻页次数、成员数、去重计数

失败处理
  接口本身失败 → 返回非零，工作流停在抓取这步（线上继续用上一版快照）。
  单个字段缺失 → 留 null，不猜。
"""

import json
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
CST = timezone(timedelta(hours=8))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402

API = "https://eping.wto.org/api/v1/azureSearch/getAll"
UA = "border-sight/0.1 (+https://moinke0423.github.io/border-sight/; course project)"
TIMEOUT = 90
PAGE_SIZE = 100
MAX_PAGES = 40          # 兜底，正常一天十几页内
WINDOW_DAYS = 10        # 回溯窗口：覆盖漏跑、跨时区分发；ePing 分发日晚于发布日，需留余量
RECENT_KEEP_DAYS = 120  # 滚动库存多少天，供「新增」判定与日历复用


def now():
    return datetime.now(CST)


def codes(v):
    """ICS/HS 在接口里是 [{code,name}] 列表，必须抽成代码串；直接 str(dict) 会让后面对不上。"""
    if isinstance(v, (list, tuple)):
        out = []
        for x in v:
            out.append((x.get("code") if isinstance(x, dict) else str(x)) or "")
        return ";".join([c for c in out if c])
    return (v or "").strip() if isinstance(v, str) else ("" if v is None else str(v))


def slim(it):
    """只留判定与展示需要的字段；长正文（description）丢弃，避免每天几 MB 入库。"""
    def s(v):
        if isinstance(v, (list, tuple)):
            v = ";".join(str(x) for x in v if x)
        return (v or "").strip() if isinstance(v, str) else ("" if v is None else str(v))

    return {
        "id": str(it.get("id") or ""),
        "area": s(it.get("area")),                       # TBT / SPS
        "type": s(it.get("notificationType")),
        "symbol": s(it.get("documentSymbol")),
        "member": s(it.get("notifyingMember")),
        "member_code": s(it.get("notifyingMemberCode")),
        "distributed": (s(it.get("distributionDate")) or "")[:10] or None,
        "adopt_proposed": (s(it.get("proposedAdoptionDate")) or "")[:10] or None,
        "eif_proposed": (s(it.get("proposedEntryIntoForceDate")) or "")[:10] or None,
        "comment_deadline": (s(it.get("commentDeadlineDate")) or "")[:10] or None,
        "title": s(it.get("title"))[:400],
        "products": s(it.get("productsFreeText"))[:300],
        "ics": codes(it.get("icsCodes") or it.get("ics"))[:200] or None,
        "hs": codes(it.get("hsCodes") or it.get("hs"))[:200] or None,
    }


def fetch_window(day_from, day_to, log):
    out, seen, pages = [], set(), 0
    frm = day_from.strftime("%Y-%m-%dT00:00:00")
    to = day_to.strftime("%Y-%m-%dT23:59:59")
    for page in range(1, MAX_PAGES + 1):
        params = {
            "DistributionDateFrom": frm, "DistributionDateTo": to,
            "Page": page, "PageSize": PAGE_SIZE, "ForPublic": "true", "Language": 1,
        }
        for attempt in range(3):
            try:
                r = requests.get(API, params=params, headers={"User-Agent": UA}, timeout=TIMEOUT)
                r.raise_for_status()
                data = r.json()
                break
            except Exception as e:
                log.append("第 %d 页第 %d 次失败：%s" % (page, attempt + 1, str(e)[:80]))
                time.sleep(2 * (2 ** attempt))
                data = None
        if not data:
            return None, out, seen, pages, log
        items = data.get("items") or []
        pages = page
        for it in items:
            k = it.get("id") or it.get("documentSymbol")
            if k in seen:
                continue
            seen.add(k)
            out.append(slim(it))
        total = data.get("totalCount") or data.get("count")
        if not items or (isinstance(total, int) and len(seen) >= total):
            break
        time.sleep(0.6)
    return True, out, seen, pages, log


def main():
    d = now()
    # 同 fetch：目录名跟本次跑批日走，避免跨零点时写到另一个日期目录
    day_dir = RAW / pipe_day.today()
    day_dir.mkdir(parents=True, exist_ok=True)
    day_from = (d - timedelta(days=WINDOW_DAYS)).date()
    log = []
    ok, items, seen, pages, log = fetch_window(datetime.combine(day_from, datetime.min.time()).replace(tzinfo=CST),
                                               d, log)
    if not ok:
        meta = {"ok": False, "url": API, "fetched_at": d.strftime("%Y-%m-%dT%H:%M:%S%z"),
                "window": [str(day_from), str(d.date())], "error": log[-1:] or "未知", "pages": pages}
        (day_dir / "eping.meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        print("ePing 抓取失败：%s" % (log[-1:] or ""))
        return 1

    # 滚动库存：按 id 合并，保留最近 RECENT_KEEP_DAYS 天，用于判定「今日新增」
    store_p = ROOT / "data" / "eping_recent.json"
    old = []
    if store_p.exists():
        try:
            old = json.loads(store_p.read_text(encoding="utf-8")).get("items", [])
        except Exception:
            old = []
    known = {x["id"] for x in old if x.get("id")}
    merged = {x["id"]: x for x in old if x.get("id")}
    new_ids = []
    for it in items:
        if it["id"] and it["id"] not in known:
            new_ids.append(it["id"])
        if it["id"]:
            merged[it["id"]] = it
    cutoff = (d - timedelta(days=RECENT_KEEP_DAYS)).strftime("%Y-%m-%d")
    keep = [v for v in merged.values() if (v.get("distributed") or "9999") >= cutoff]
    keep.sort(key=lambda x: (x.get("distributed") or "", x.get("symbol") or ""), reverse=True)
    store_p.write_text(json.dumps({"updated_at": d.strftime("%Y-%m-%dT%H:%M:%S%z"),
                                   "kept_days": RECENT_KEEP_DAYS, "items": keep},
                                  ensure_ascii=False), encoding="utf-8")

    # 按分发日期分组，便于覆盖表「今天有没有新通报」
    by_day, by_member = {}, {}
    for it in items:
        by_day[it["distributed"]] = by_day.get(it["distributed"], 0) + 1
        if it["member"]:
            by_member[it["member"]] = by_member.get(it["member"], 0) + 1

    latest = max(by_day) if by_day else None
    # 上游断档要显式记账：最近分发日离今天几天。上游真的没发，页面就该说明白，
    # 而不是让「新增 0」看起来像平台坏了（2026-12-29 起）。
    gap = None
    if latest:
        try:
            gap = (d.date() - datetime.strptime(latest, "%Y-%m-%d").date()).days
        except Exception:
            gap = None
    meta = {
        "ok": True, "url": API, "fetched_at": d.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "window": [str(day_from), str(d.date())],
        "items": len(items), "pages": pages,
        "new_ids": len(new_ids), "store_items": len(keep), "store_total": len(merged),
        "members": len(by_member), "by_day": by_day,
        "latest_distributed": latest,
        "gap_days": gap,
        "error_log": log[:10],
        "note": "TBT/SPS 通报，按分发日回溯 %d 天抓全；拟生效日用于「待生效」门控；新增按 id 与滚动库存差集判定" % WINDOW_DAYS,
    }
    (day_dir / "eping.json").write_text(json.dumps({"day": str(d.date()), "items": items, "new_ids": new_ids},
                                                   ensure_ascii=False), encoding="utf-8")
    (day_dir / "eping.meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("ePing 抓取：窗口内 %d 条，成员 %d 个，%d 页；今日新增 %d 条；库存 %d 条（最近分发日 %s，距今天 %s 天）" % (
        len(items), len(by_member), pages, len(new_ids), len(keep), meta["latest_distributed"],
        gap if gap is not None else "—"))
    if gap is not None and gap >= 3:
        print("ePing 上游提醒：最近分发日 %s，已 %d 天没有新通报（上游断档，非本轮抓取失败）" % (latest, gap))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
