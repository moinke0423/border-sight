# -*- coding: utf-8 -*-
"""每日产品安全召回监控（美国 CPSC）。

只做一件事：把 CPSC 公开召回接口里近 30 天、与 3C 出海直接相关的召回，
写成 data/recall_watch.json，供总览页「最新异动」卡下方条带展示。

刻意不入规则库、不进算分（与 watch_fr.py 同一口径）：
  - 召回是对既有标准的执法结果，另立规则会与《联邦公报》已入库的 CPSC 义务重复计分；
  - 入分等于把「执法事件」当「新义务」，会让国家分失去可比性。
字段只留可核对的部分：召回日、厂商与产品、危害、原文链接、召回编号。
"""

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "recall_watch.json"
SEEN = ROOT / "data" / "recall_watch_seen.json"
CST = timezone(timedelta(hours=8))
API = "https://www.saferproducts.gov/RestWebServices/Recall?format=json"
# 浏览器 UA 会被 cpsc.gov 反拦（403），项目 UA 实测 200
UA = "BorderSight/1.0 (+compliance research; 15547318461@163.com)"
HEAD = {"User-Agent": UA, "Accept": "application/json,*/*"}
WINDOW = 30

# 3C 相关词：电池、充电、消费电子整机与配件
KW_3C = ("battery", "batteries", "button cell", "coin cell", "lithium", "li-ion",
         "rechargeable", "charger", "charging", "power bank", "powerbank", "adapter",
         "usb", "cable", "headphone", "earbud", "earphone", "speaker", "smartphone",
         "cell phone", "mobile phone", "laptop", "notebook computer", "tablet",
         "drone", "hoverboard", "smart watch", "smartwatch", "led", "wireless",
         "bluetooth", "electronic", "electronics", "camera", "router", "keyboard", "mouse")
# 与 3C 无关但标题里常带 adapter/electronic 的品类，直接剔除
NOISE = ("toilet", "swim jet", "pool", "drowning", "entrapment", "mattress", "stove",
         "heater", "gazebo", "umbrella", "chair", "stroller", "crib")

# 危害类型的中文说法，用于标题前缀；对不上就写「安全风险」，不臆造
HAZ_CN = [
    ("battery ingestion", "电池误吞"),
    ("fire and burn", "起火与烧伤"),
    ("burn", "烧伤"),
    ("fire", "起火"),
    ("electric shock", "触电"),
    ("shock", "触电"),
    ("choking", "窒息"),
    ("laceration", "割伤"),
    ("injury", "人身伤害"),
    ("overheat", "过热"),
    ("explosion", "爆炸"),
]


def now_cst():
    return datetime.now(CST)


def load(p, default=None):
    p = Path(p)
    if not p.exists():
        return default
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return default


def dump(p, obj):
    Path(p).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def haz_cn(text):
    low = (text or "").lower()
    for k, cn in HAZ_CN:
        if k in low:
            return cn
    return "安全风险"


def is_3c(rec):
    """只看标题与产品名，避免描述里的泛词（adapter kit、electronic）把泳池喷嘴之类拉进来。"""
    blob = " ".join(str(rec.get(k) or "") for k in ("Title", "ProductNames", "ProductName")).lower()
    if any(k in blob for k in NOISE):
        return False
    return any(k in blob for k in KW_3C)


def main():
    day = now_cst().strftime("%Y-%m-%d")
    since = (now_cst() - timedelta(days=WINDOW)).strftime("%Y-%m-%d")
    try:
        r = requests.get(API, headers=HEAD, timeout=120)
        r.raise_for_status()
        rows = r.json()
    except Exception as e:
        print("CPSC 召回抓取失败：%s（保留上一份 %s）" % (type(e).__name__, OUT.name))
        return 1
    if not isinstance(rows, list):
        print("CPSC 召回返回结构异常，保留上一份")
        return 1

    items = []
    for rec in rows:
        date = str(rec.get("RecallDate") or "")[:10]
        if not date or date < since or date > day:
            continue
        if not is_3c(rec):
            continue
        url = rec.get("URL") or ""
        if not url.startswith("https://www.cpsc.gov/"):
            continue
        names = [str(x).strip() for x in (rec.get("ProductNames") or []) if str(x).strip()]
        mfr = " ".join(str(x).strip() for x in (rec.get("Manufacturers") or []) if str(x).strip())
        hazard = str(rec.get("Hazard") or "").strip()
        items.append({
            "rid": str(rec.get("RecallID") or ""),
            "date": date,
            "manufacturer": mfr[:80],
            "product": (names[0] if names else "")[:90],
            "hazard": hazard[:120],
            "hazard_cn": haz_cn(hazard + " " + str(rec.get("Title") or "")),
            "title": str(rec.get("Title") or "")[:160],
            "url": url,
        })
    items.sort(key=lambda x: x["date"], reverse=True)

    seen = load(SEEN, {}) or {}
    new = [x for x in items if x["rid"] not in seen]
    for x in items:
        seen.setdefault(x["rid"], x["date"])

    dump(OUT, {
        "day": day,
        "fetched_at": now_cst().strftime("%Y-%m-%dT%H:%M:%S+0800"),
        "window_from": since,
        "source": "美国消费品安全委员会（CPSC）召回接口",
        "note": "近 30 天、与 3C 相关的召回；未计入算分",
        "count": len(items),
        "new_today": len(new),
        "items": items[:12],
    })
    dump(SEEN, seen)
    print("CPSC 召回：近 %d 天 3C 相关 %d 条（今日首见 %d 条）" % (WINDOW, len(items), len(new)))
    for x in items[:5]:
        print("  %s %s %s" % (x["date"], x["hazard_cn"], x["title"][:60]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
