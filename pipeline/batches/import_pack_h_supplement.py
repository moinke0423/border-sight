# -*- coding: utf-8 -*-
"""补录包 H 的爱尔兰三条：WorkBuddy 未读到，本轮由本机直连 irishstatutebook.ie 逐条读到。

来源与条号：
  S.I. No. 282 of 2014 reg. 13(1)(a)、13(3)  包装主要生产者向地方当局申请注册并取得注册证书
  S.I. No. 149 of 2014 reg. 10(5)(a)         电子电器生产者向登记机构注册
  S.I. No. 283 of 2014 reg. 17(1)(a)(i)      电池生产者向登记机构注册

分值口径与包 H 瑞典两条一致：登记许可类 45、申报标识类 40、年度报告类 30。
held 中 IE 三条移除，改由本脚本入算分。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
META = ROOT / "data" / "rules_meta.json"

SCOPE = "M1 M2 C1 C2 C3 C4 A1 A2 A3 A4 P1 P2 P3 P4 P5 I1 I2 I3 I4 S1 S2 S3"

ROWS = [
    {
        "id": "IE-PACK",
        "name": "爱尔兰包装生产者登记（reg. 13）",
        "jur": "IE",
        "dim": "D1",
        "severity": 45,
        "basis": ("European Union (Packaging) Regulations 2014（S.I. No. 282 of 2014）reg. 13(1)："
                  "主要生产者须就其各场所向所在地地方当局申请注册，首次不迟于 2008 年 3 月 31 日"
                  "或开业之日；reg. 13(3)：未取得地方当局签发的注册证书（Certificate of Registration）"
                  "不视为已注册"),
        "source": "https://www.irishstatutebook.ie/eli/2014/si/282/made/en/print",
        "effective_from": "2014-06-21",
        "note": "官方法令书全文页逐条读到 reg. 13(1)(a) 与 13(3)；reg. 3 规定公布次日生效，Iris Oifigiúil 公布日 2014-06-20",
    },
    {
        "id": "IE-WEEE",
        "name": "爱尔兰电子电器生产者登记（reg. 10(5)）",
        "jur": "IE",
        "dim": "D1",
        "severity": 40,
        "basis": ("European Union (Waste Electrical and Electronic Equipment) Regulations 2014"
                  "（S.I. No. 149 of 2014）reg. 10(5)：已在爱尔兰市场投放电子电气设备的生产者须"
                  "(a) 向登记机构（registration body）注册、(b) 申报设备已按 reg. 28(1) 标识、"
                  "(c) 在发票与送货单上显示注册号、(d) 缴纳规定费用、(e) 按附表 5 第二部分报送信息"),
        "source": "https://www.irishstatutebook.ie/eli/2014/si/149/made/en/print",
        "effective_from": "",
        "note": "官方法令书全文页逐条读到 reg. 10(5)；reg. 45 规定公布次日生效，公布日未在该页正文显示，故生效日留空",
    },
    {
        "id": "IE-BATT",
        "name": "爱尔兰电池生产者登记（reg. 17）",
        "jur": "IE",
        "dim": "D1",
        "severity": 30,
        "basis": ("European Union (Batteries and Accumulators) Regulations 2014（S.I. No. 283 of 2014）"
                  "reg. 17(1)：每个在市场上投放电池的生产者须向登记机构注册，并就其电池按 reg. 31 标识"
                  "一事作出申报，同时缴纳规定费用"),
        "source": "https://www.irishstatutebook.ie/eli/2014/si/283/made/en/print",
        "effective_from": "",
        "note": "官方法令书全文页逐条读到 reg. 17(1)(a)(i) 与 17(1)(a)(ii)；生效日同 reg. 45 体例，公布日未在正文显示，留空",
    },
]

CAP = ("分值口径：登记许可类同 EU-RED 计 45，申报标识类同 EU-GPSR 计 40，"
       "年度报告类同 GLOBAL-INCOTERM 计 30；与包 H 瑞典两条同一张表")


def main():
    meta = json.loads(META.read_text(encoding="utf-8"))
    have = {r["id"] for r in meta["rules"]}

    added = []
    for r in ROWS:
        if r["id"] in have:
            continue
        added.append({
            "id": r["id"],
            "name": r["name"],
            "jur": r["jur"],
            "dim": r["dim"],
            "action": "market-access",
            "severity": r["severity"],
            "severity_raw": r["severity"],
            "source_family": "成员国EPR义务",
            "review_days": 60,
            "basis": r["basis"] + "。" + CAP + "；适用中类 " + SCOPE,
            "source": r["source"],
            "effective_from": r["effective_from"],
            "status": "in-force",
            "scope_note": SCOPE,
            "verified_at": "2026-12-20",
            "pack": "H",
            "family": r["id"],
            "note": r["note"],
        })

    meta["rules"].extend(added)
    if added:
        meta["version"] = "1.9"

    ph = meta.setdefault("pack_h", {})
    held = ph.get("held", [])
    ph["held"] = [h for h in held if not h["id"].startswith("IE-")]
    ph["supplement"] = {
        "by": "MainAgent 直连 irishstatutebook.ie 采于 2026-12-20",
        "reason": "WorkBuddy 环境命中无关法令，未取到生产者登记条款",
        "count": len(added),
        "ids": [a["id"] for a in added],
    }
    ph["count"] = ph.get("count", 0) + len(added)

    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("补录 %d 条，规则总数 %d，版本 %s，hold 剩 %d 条" % (
        len(added), len(meta["rules"]), meta["version"], len(ph["held"])))
    for a in added:
        print("  ", a["id"], a["severity"], a["name"])


if __name__ == "__main__":
    raise SystemExit(main())
