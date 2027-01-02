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
import sys
from pathlib import Path

from lxml import html

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402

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


def prev_items(src, day, days):
    """源当日原文缺失（抓取失败、或原文未入库）时，沿用最近一次解析出的同源条目。

    抓不到不等于被撤销：条目带上 reused_from 标记，比对层据此不判删除。
    找不到任何历史解析结果时返回 (None, None)。
    """
    for d in reversed(days):
        if d.name == day.name:
            continue
        p = d / "parsed.json"
        if not p.exists():
            continue
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            continue
        got = [x for x in data.get("items", []) if x.get("src") == src]
        if got:
            return got, d.name
    return None, None


def parse_eping(day):
    """WTO ePing 通报 → 统一条目。抓取层已把长正文剪掉，这里只做字段归一。

    uid 用通报号（G/TBT/N/JPN/927），跨天稳定，修正版 Rev.N 视为新条目；
    日期取「拟生效日」，没有就退回「拟通过日」，都没有留空——不猜。
    """
    p = day / "eping.json"
    if not p.exists():
        return [], {}, {"from": "当日无文件"}
    blob = json.loads(p.read_text(encoding="utf-8"))
    members = json.loads((ROOT / "data" / "eping_members.json").read_text(encoding="utf-8"))["members"]
    mmap = {(m.get("code") or "").strip(): m for m in members}
    mmap_en = {(m.get("en") or "").strip().lower(): m for m in members}
    new_ids = set(blob.get("new_ids", []))
    out = []
    for it in blob.get("items", []):
        sym = (it.get("symbol") or "").strip()
        if not sym:
            continue
        m = mmap.get((it.get("member_code") or "").strip()) or mmap_en.get((it.get("member") or "").strip().lower())
        countries = (m or {}).get("countries") or ([(m or {}).get("zh")] if (m or {}).get("zh") else [])
        t = re.sub(r"<[^>]+>", " ", it.get("title") or "")
        t = re.sub(r"\s+", " ", t).strip()
        date = it.get("eif_proposed") or it.get("adopt_proposed") or ""
        out.append({
            "uid": "eping:" + re.sub(r"\s+", "", sym),
            "src": "eping",
            "title": t[:300],
            "url": "https://eping.wto.org/en/Notification/Details/%s" % (it.get("id") or ""),
            "countries": countries,
            "kind": "技术法规通报" if it.get("area") == "TBT" else "卫生与植物卫生通报",
            "date": date,
            "hash": hashlib.sha1(("%s|%s|%s" % (sym, t, date)).encode("utf-8")).hexdigest()[:16],
            "symbol": sym,
            "member": it.get("member"),
            "area": it.get("area"),
            "type": it.get("type"),
            "distributed": it.get("distributed"),
            "comment_deadline": it.get("comment_deadline"),
            "is_new": it.get("id") in new_ids,
            "mapped": bool(countries),
        })
    return out, {}, {"from": "ePing 通报接口", "items": len(out), "new": len(new_ids)}


def main():
    days = [RAW / n for n in pipe_day.days_upto(RAW)]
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
        it, from_day = prev_items("ustr301", day, days)
        if it:
            for x in it:
                x["reused_from"] = from_day
            items += it
            stats["ustr301"] = len(it)
            stats["ustr301_reused_from"] = from_day
            print("  ustr301  原文缺失，沿用 %s 的 %d 条" % (from_day, len(it)))
        else:
            stats["ustr301"] = 0
            print("  ustr301  原文缺失且无历史解析")

    p = day / "ofac_sdn.csv"
    if p.exists():
        it, bad, total = parse_ofac(p)
        items += it
        review += bad
        stats["ofac_sdn_total"] = total
        stats["ofac_sdn"] = len(it)
        print("  ofac_sdn 全量 %d，相关 %d" % (total, len(it)))
    else:
        it, from_day = prev_items("ofac_sdn", day, days)
        if it:
            for x in it:
                x["reused_from"] = from_day
            items += it
            stats["ofac_sdn_total"] = None
            stats["ofac_sdn"] = len(it)
            stats["ofac_sdn_reused_from"] = from_day
            print("  ofac_sdn 原文缺失，沿用 %s 的 %d 条（全量数未知，不写零）" % (from_day, len(it)))
        else:
            stats["ofac_sdn_total"] = None
            stats["ofac_sdn"] = 0
            print("  ofac_sdn 原文缺失且无历史解析")

    it, bad, fcc_note = parse_fcc(day)
    if not it:
        fb, from_day = prev_items("fcc_covered", day, days)
        if fb:
            for x in fb:
                x["reused_from"] = from_day
            it = fb
            fcc_note = {"from": "历史解析沿用", "from_day": from_day, "row_count": len(it)}
    items += it
    review += bad
    stats["fcc_covered"] = len(it)
    stats["fcc_note"] = fcc_note
    if fcc_note.get("from") == "兜底清单":
        print("  fcc      条目 %d（当日页面被拒，用兜底清单，页面末次更新 %s）" % (
            len(it), fcc_note.get("page_last_updated")))
    elif fcc_note.get("from") == "历史解析沿用":
        print("  fcc      条目 %d（兜底清单也缺失，沿用 %s 的解析结果）" % (
            len(it), fcc_note.get("from_day")))
    else:
        print("  fcc      条目 %d（%s）" % (len(it), fcc_note.get("from", "无数据")))

    it, bad, eeping_note = parse_eping(day)
    items += it
    review += bad
    stats["eping"] = len(it)
    stats["eping_note"] = eeping_note
    if it:
        print("  eping    通报 %d 条（今日新增 %d）" % (len(it), eeping_note.get("new", 0)))
    else:
        print("  eping    无条目（%s）" % eeping_note.get("from", "无数据"))

    out = {"day": day.name, "items": items, "review": review, "stats": stats}
    (day / "parsed.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print("合计条目 %d，待复核 %d" % (len(items), len(review)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
