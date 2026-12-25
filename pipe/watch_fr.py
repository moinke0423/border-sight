# -*- coding: utf-8 -*-
"""每日法规监控（美国联邦公报）。

只做一件事：把最近几天在《联邦公报》上发布的、落在 3C 出海相关 CFR 篇章的最终规则
（RULE）抓下来，写成 data/fr_watch.json，供总览页「最近生效」卡顶部的今日新增条带用。

刻意不入规则库、不进算分：
  - 这些条目刚发布，是否构成平台口径的「命中规则」需要人工判定，
  - 直接入分会把规则条数和分数一起抬起来（口径变更），不在自动管道里做。
字段只留可核对的部分：标题、机构、CFR 篇章、公布日、生效日、原文链接。
"""

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "fr_watch.json"
CST = timezone(timedelta(hours=8))
API = "https://www.federalregister.gov/api/v1/documents.json"

# 与 3C 出海直接相关的 CFR 篇章：15 商务部/BIS、47 FCC、19 海关、10 能源、49 运输、16 贸易委
TITLES = ["15", "47", "19", "10", "49", "16"]

# 联邦公报里大量程序性文件，跟合规风险无关，按标题前缀剔除
NOISE = ("Airspace", "Safety Zone", "Special Local Regulation", "Drawbridge", "Security Zone",
         "Regulated Navigation Area", "Anchorage", "Air Plan Approval", "Fisheries", "Migratory")


def fetch_title(title, since):
    params = [("per_page", "20"), ("order", "newest"), ("conditions[type][]", "RULE"),
              ("conditions[cfr][title]", title),
              ("conditions[publication_date][gte]", since.isoformat())]
    for f in ["title", "abstract", "agencies", "cfr_references", "publication_date",
              "effective_on", "html_url", "document_number", "type"]:
        params.append(("fields[]", f))
    r = requests.get(API, params=params, timeout=40)
    if r.status_code != 200:
        return []
    return r.json().get("results", [])


def main():
    today = datetime.now(CST).date()
    since = today - timedelta(days=4)
    rows, seen = [], set()
    for t in TITLES:
        for doc in fetch_title(t, since):
            dn = doc.get("document_number")
            if not dn or dn in seen:
                continue
            seen.add(dn)
            title = (doc.get("title") or "").strip()
            if not title or title.startswith(NOISE):
                continue
            pub = doc.get("publication_date") or ""
            if pub > today.isoformat():
                continue  # 联邦公报会预发布未来日期的文件，未到公布日不收
            ag = doc.get("agencies") or [{}]
            rows.append({
                "title": title[:120],
                "agency": (ag[0].get("name") or "")[:46],
                "cfr": ",".join(sorted({str(c.get("title")) + " CFR" for c in (doc.get("cfr_references") or [])})),
                "published": pub,
                "effective_on": doc.get("effective_on"),
                "url": doc.get("html_url"),
            })

    rows.sort(key=lambda x: (x["published"], x["title"]), reverse=True)
    rows = rows[:12]
    payload = {
        "day": today.isoformat(),
        "fetched_at": datetime.now(CST).isoformat(timespec="seconds"),
        "window_from": since.isoformat(),
        "source": "美国联邦公报 Federal Register · 最终规则（RULE）· CFR 15/47/19/10/49/16",
        "note": "仅作当日新增线索展示，未计入规则库与算分",
        "count": len(rows),
        "items": rows,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    json.dump(payload, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("  联邦公报新增候选 %s 条，写 %s" % (len(rows), OUT.name))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as e:  # 单源失败不该拖垮整轮
        print("  联邦公报监控跳过：%s" % e)
        sys.exit(0)
