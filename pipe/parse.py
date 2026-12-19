# -*- coding: utf-8 -*-
"""第二步 解析：按类型把原文解析成条目，异常行进待复核队列。

条目统一字段
  uid      稳定标识，跨天不变，比对靠它
  src      源 id
  title    标题
  url      原文地址
  countries 涉及关境（中文名，识别不出留空）
  kind     措施类型
  date     生效或发布日（原文未给出留空，不猜）
  hash     标题与关键字段的指纹，字段改动靠它

产出 data/raw/<日期>/parsed.json
"""

import csv
import hashlib
import io
import json
import re
from pathlib import Path

from lxml import html

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"

# 国别识别表：英文、形容词式、缩写
COUNTRY_WORDS = [
    ("中国", ["china", "chinese", "prc", "people's republic of china"]),
    ("中国台湾", ["taiwan"]),
    ("中国香港", ["hong kong"]),
    ("美国", ["united states", "u.s.", "american"]),
    ("欧盟", ["european union", "eu ", "european commission"]),
    ("越南", ["vietnam", "vietnamese"]),
    ("德国", ["germany", "german"]),
    ("韩国", ["korea", "korean"]),
    ("日本", ["japan", "japanese"]),
    ("印度", ["india", "indian"]),
    ("巴西", ["brazil", "brazilian"]),
    ("墨西哥", ["mexico", "mexican"]),
    ("加拿大", ["canada", "canadian"]),
    ("法国", ["france", "french"]),
    ("英国", ["united kingdom", "britain", "british"]),
    ("尼加拉瓜", ["nicaragua"]),
    ("西班牙", ["spain", "spanish"]),
    ("意大利", ["italy", "italian"]),
    ("印尼", ["indonesia", "indonesian"]),
    ("泰国", ["thailand", "thai"]),
    ("马来西亚", ["malaysia", "malaysian"]),
    ("土耳其", ["turkey", "turkish"]),
    ("俄罗斯", ["russia", "russian"]),
    ("荷兰", ["netherlands", "dutch"]),
    ("瑞士", ["switzerland", "swiss"]),
]

TECH_WORDS = [
    "huawei", "zte", "smic", "hikvision", "dahua", "sensetime",
    "megvii", "ymtc", "yangtze", "changxin", "cambricon",
    "semiconductor", "telecom", "electronics", "technology", "technologies", "chip",
    "microelectronics", "optical", "laser", "drone", "dji", "xiaomi", "oppo", "vivo",
    "fiberhome", "inspur", "sugon", "naura", "amec", "tencent", "alibaba",
]

OFAC_COLS = ["ent_num", "name", "type", "program", "title", "call_sign",
             "vess_type", "tonnage", "grt", "vess_flag", "vess_owner", "remarks"]


def h(s):
    return hashlib.sha1(s.encode("utf-8")).hexdigest()[:12]


def clean(s):
    return " ".join((s or "").split())


def detect_countries(text):
    low = " " + (text or "").lower() + " "
    hit = []
    for cn, words in COUNTRY_WORDS:
        for w in words:
            if w in low:
                hit.append(cn)
                break
    return hit


def parse_ustr301(path, site_root="https://ustr.gov"):
    """USTR 301：抽调查条目链接，标题去掉站名后缀"""
    items, seen = [], set()
    raw = path.read_bytes()
    doc = html.fromstring(raw)
    for a in doc.xpath("//a[@href]"):
        href = a.get("href") or ""
        if "/section-301-investigations/" not in href:
            continue
        title = clean(a.text_content())
        if len(title) < 20:
            continue
        slug = href.rstrip("/").split("/")[-1]
        if not slug or slug in seen:
            continue
        seen.add(slug)
        url = href if href.startswith("http") else site_root + href
        countries = detect_countries(title)
        items.append({
            "uid": "ustr301:" + slug,
            "src": "ustr301",
            "title": title,
            "url": url,
            "countries": countries,
            "kind": "301 调查",
            "date": None,
            "hash": h(title),
        })
    return items, []


def parse_ofac(path, keep_all_limit=0):
    """OFAC SDN：全量计数，按中国项目与中国科技实体筛出相关条目"""
    text = path.read_bytes().decode("utf-8", "replace")
    rows = csv.reader(io.StringIO(text))
    total = 0
    relevant = []
    bad = []
    for row in rows:
        if not row or len(row) < 4:
            if row:
                bad.append({"line": row[:3], "why": "列数不足"})
            continue
        total += 1
        rec = dict(zip(OFAC_COLS, [clean(x) for x in row]))
        prog = (rec.get("program") or "").upper()
        name = (rec.get("name") or "")
        lname = name.lower()
        hit_prog = ("CHINA" in prog) or ("PRC" in prog) or ("HONG KONG" in prog)
        hit_name = any(w.strip() in lname for w in TECH_WORDS)
        if not (hit_prog or hit_name):
            continue
        relevant.append({
            "uid": "ofac_sdn:%s" % (rec.get("ent_num") or h(name)),
            "src": "ofac_sdn",
            "title": name,
            "url": "https://sanctionssearch.ofac.treas.gov/Details.aspx?id=%s" % (rec.get("ent_num") or ""),
            "countries": ["美国"] + (["中国"] if hit_prog or "china" in lname else []),
            "kind": "清单命中",
            "date": None,
            "program": rec.get("program") or "",
            "hash": h(name + "|" + (rec.get("program") or "")),
        })
    return relevant, bad, total


def parse_fcc(day_dir):
    """FCC 涵盖清单：当日页面抓不到时，读 data/annual 下的清单 JSON 兜底，并记数据日期。

    兜底文件由人工核对后落盘，字段含厂商、类别、入列日、法条依据、公告号与三 C 覆盖判定。
    """
    p = day_dir / "fcc_covered.html"
    if p.exists():
        doc = html.fromstring(p.read_bytes())
        items = []
        for tr in doc.xpath("//table//tr"):
            cells = [clean(c.text_content()) for c in tr.xpath("./td|./th")]
            if len(cells) < 2:
                continue
            name = cells[0]
            if not name or len(name) < 3:
                continue
            items.append({
                "uid": "fcc_covered:" + h(name),
                "src": "fcc_covered",
                "title": name,
                "url": "https://www.fcc.gov/supplychain/coveredlist",
                "countries": ["美国"],
                "kind": "涵盖清单",
                "date": None,
                "hash": h("|".join(cells)),
            })
        return items, [], {"from": "当日页面", "row_count": len(items)}

    j = ROOT / "data" / "annual" / "fcc_covered_list.json"
    if not j.exists():
        return [], [{"why": "原文与兜底清单都缺失"}], {}

    d = json.loads(j.read_text(encoding="utf-8"))
    items = []
    for r in d.get("rows", []):
        cls = r.get("equipment_class", "")
        kind = "整类入列" if ("整类" in cls or "按产地" in cls) else "点名实体"
        items.append({
            "uid": "fcc_covered:" + r["id"],
            "src": "fcc_covered",
            "title": "%s（%s）" % (r.get("vendor_zh", ""), r.get("vendor_en", "")),
            "url": r.get("source", ""),
            "countries": ["美国"],
            "kind": kind,
            "date": r.get("listed_date") or None,
            "equipment_class": cls,
            "covers_3c": r.get("covers_consumer_3c", ""),
            "basis": r.get("legal_basis", ""),
            "doc_no": r.get("fcc_doc_no", ""),
            "hash": h("%s|%s|%s" % (r.get("id"), r.get("listed_date"), cls)),
        })
    note = {
        "from": "兜底清单", "file": "data/annual/fcc_covered_list.json",
        "page_last_updated": d.get("meta", {}).get("page_last_updated"),
        "row_count": len(items),
    }
    return items, [], note


def main():
    days = sorted([p for p in RAW.iterdir() if p.is_dir()])
    if not days:
        print("没有 raw 目录，先跑 fetch.py")
        return 1
    day = days[-1]
    print("解析 %s" % day.name)

    items, review, stats = [], [], {}

    p = day / "ustr301.html"
    if p.exists():
        it, bad = parse_ustr301(p)
        items += it
        review += bad
        stats["ustr301"] = len(it)
        print("  ustr301  条目 %d" % len(it))
    else:
        stats["ustr301"] = 0
        print("  ustr301  原文缺失")

    p = day / "ofac_sdn.csv"
    if p.exists():
        it, bad, total = parse_ofac(p)
        items += it
        review += bad
        stats["ofac_sdn_total"] = total
        stats["ofac_sdn"] = len(it)
        print("  ofac_sdn 全量 %d，相关 %d" % (total, len(it)))
    else:
        stats["ofac_sdn_total"] = 0
        stats["ofac_sdn"] = 0
        print("  ofac_sdn 原文缺失")

    it, bad, fcc_note = parse_fcc(day)
    items += it
    review += bad
    stats["fcc_covered"] = len(it)
    stats["fcc_note"] = fcc_note
    if fcc_note.get("from") == "兜底清单":
        print("  fcc      条目 %d（当日页面被拒，用兜底清单，页面末次更新 %s）" % (
            len(it), fcc_note.get("page_last_updated")))
    else:
        print("  fcc      条目 %d（%s）" % (len(it), fcc_note.get("from", "无数据")))

    out = {"day": day.name, "items": items, "review": review, "stats": stats}
    (day / "parsed.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print("合计条目 %d，待复核 %d" % (len(items), len(review)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
