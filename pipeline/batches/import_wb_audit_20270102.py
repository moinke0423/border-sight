# -*- coding: utf-8 -*-
"""2027-01-02 审计后补录：WorkBuddy 交付里判定可用、平台尚未接入的源。

本次补 3 条、修 1 条：
  1. HKG 香港政府新闻公报 RSS（繁体，先登记备查）
  2. HKG 香港生产力促进局 RSS（英文，可计分）
  3. GBR 英国产品安全与标准办公室 OPSS Atom（第 8 批 G4b 实测入口）
  4. ZAF 把 https://gov.za/rss.xml 修正为带 www 的地址（原址连续超时，实测 200）

用法：python pipeline/import_wb_audit_20270102.py [--write]
"""
import json
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent.parent / "data"
P = DATA / "news_sources.json"

NEW = [
    {
        "jur": "HKG",
        "country": "中国香港",
        "org": "香港特区政府新闻公报（政府新闻网 RSS）",
        "url": "https://www.info.gov.hk/gia/rss/general_zh.xml",
        "type": "rss",
        "lang": "zh",
        "mode": "index",
        "official": True,
        "weight": 1.2,
        "category": "government",
        "items_21d": 80,
        "note": "2027-01-02 接入：WorkBuddy 第10批给的 hkpc.org 入口被 WAF 间歇 403，改用政府新闻公报总表 RSS；"
                "正文为繁体中文、站内词库为简体，先按 mode=index 只登记备查，不计分；单次上限 80 条截断。",
        "ua": "browser",
        "timeout": 30,
    },
    {
        "jur": "HKG",
        "country": "中国香港",
        "org": "香港生产力促进局 HKPC 新闻",
        "url": "https://www.hkpc.org/en/rss.xml",
        "type": "rss",
        "lang": "en",
        "mode": "score",
        "official": True,
        "weight": 1.2,
        "category": "government",
        "items_21d": 7,
        "note": "2027-01-02 接入：WorkBuddy 第10批 G1 给的同国备用入口，实测 10 条、21 天 7 条，英文正文型；"
                "同站 /zh-HK/rss.xml 会间歇 403，固定走英文频道。",
        "ua": "browser",
        "timeout": 30,
    },
    {
        "jur": "GBR",
        "country": "英国",
        "org": "英国产品安全与标准办公室 OPSS 公告",
        "url": "https://www.gov.uk/government/organisations/office-for-product-safety-and-standards.atom",
        "type": "atom",
        "lang": "en",
        "mode": "score",
        "official": True,
        "weight": 1.2,
        "category": "regulator",
        "items_21d": 14,
        "note": "2027-01-02 接入：WorkBuddy 第8批 G4b 实测入口；产品安全监管机构的法规指引与召回口径，"
                "与 GOV.UK 总源互补，专盯 3C 产品安全。",
        "ua": "browser",
        "timeout": 30,
    },
]

FIX = {
    "jur": "ZAF",
    "old_url": "https://gov.za/rss.xml",
    "url": "https://www.gov.za/rss.xml",
    "items_21d": 10,
    "note": "2027-01-01 接入：第10批 A 档源；2027-01-02 复核发现不带 www 的地址连续超时（CI 与本机同），"
            "改 www.gov.za 实测 200、10 条、21 天 10 条，旧地址保留在 url_alt。",
}


def main(argv):
    write = "--write" in argv
    d = json.loads(P.read_text(encoding="utf-8"))
    srcs = d["sources"]

    added, fixed = [], []
    for item in NEW:
        if any(s.get("url") == item["url"] for s in srcs):
            print("已存在，跳过", item["jur"], item["url"])
            continue
        srcs.append(item)
        added.append(item)

    for s in srcs:
        if s.get("jur") == FIX["jur"] and s.get("url") == FIX["old_url"]:
            s["url"] = FIX["url"]
            s["url_alt"] = FIX["old_url"]
            s["items_21d"] = FIX["items_21d"]
            s["note"] = FIX["note"]
            fixed.append(s)
            break

    d["meta"]["count"] = len(srcs)
    d["meta"]["html_list"] = sum(1 for s in srcs if s.get("type") == "html_list")
    d["meta"]["updated"] = "2027-01-02"
    d["meta"]["note"] = (d["meta"]["note"].rstrip() +
                         "｜2027-01-02 审计补录：新增 3 条（HKG 2 条、GBR 产品安全 1 条），修正 ZAF 超时地址。")

    print("新增 %d 条，修正 %d 条，合计 %d 条源" % (len(added), len(fixed), len(srcs)))
    for s in added:
        print("  + %-4s %-30s %s" % (s["jur"], s["org"][:30], s["url"][:70]))
    for s in fixed:
        print("  ~ %-4s %s -> %s" % (s["jur"], FIX["old_url"], s["url"]))
    if write:
        P.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print("已写入", P)
    else:
        print("（演练，不写文件；加 --write 才落盘）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
