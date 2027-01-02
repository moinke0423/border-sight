# -*- coding: utf-8 -*-
"""包 H 第二批：芬兰三条（jätelaki 646/2011 §101 + §48(1) + §15）与希腊包装（Ν.4819/2021 Άρθρο 11§5 / 14）。

来源为 WorkBuddy 1220b 回传的 pack_h_eu11_local_rules.json，芬兰语与希腊语原文由其在
finlex.fi 的 Next.js RSC 数据流与 et.gr 的 ΦΕΚ PDF 中逐字读出，本机已比对条号结构一致：
  - 芬兰 §101 为"申请列入生产者登记册"，§48(1) 分项列举包装 / 电子电气设备 / 电池三类，
    §15 规定未登记不得投放市场 —— 架构与瑞典、爱尔兰的"登记—申报—市场禁入"三段式相同。
  - 希腊 Άρθρο 11§5 设 ΕΜΠΑ 国家生产者登记册、Άρθρο 14 限制仅可流通已登记生产者产品、
    §11 παρ.2γ 为登记证书、παρ.7 要求销售凭证标注登记号。

分值沿用包 H 统一表：登记许可 45、申报标识 40、年度报告 30。
希腊的 WEEE 与电池登记在部级 ΠΔΕΠ，未逐字读到，继续留在 held。
"""

import json
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent.parent
META = ROOT / "data" / "rules_meta.json"
SRC = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\pack_h_eu11_local_rules.json")

TAKE = {
    "FI-PACK": ("（类别：包装 pakkaukset，§48(1) 第 6 项）", "market-access"),
    "FI-WEEE": ("（类别：电子电气设备 sähkö- ja elektroniikkalaitteet，§48(1) 第 3 项）", "market-access"),
    "FI-BATT": ("（类别：电池与蓄电池 paristot ja akut，§48(1) 第 4 项）", "market-access"),
    "GR-PACK": ("（类别：包装 συσκευασία，Άρθρο 11 παρ.1 义务人）", "market-access"),
}

SCOPE = "M1 M2 C1 C2 C3 C4 A1 A2 A3 A4 P1 P2 P3 P4 P5 I1 I2 I3 I4 S1 S2 S3"
CAP = ("分值口径：登记许可类同 EU-RED 计 45，申报标识类同 EU-GPSR 计 40，"
       "年度报告类同 GLOBAL-INCOTERM 计 30；与包 H 瑞典、爱尔兰同表")


def main():
    src = {r["id"]: r for r in json.loads(SRC.read_text(encoding="utf-8"))}
    meta = json.loads(META.read_text(encoding="utf-8"))
    have = {r["id"] for r in meta["rules"]}

    added = []
    for rid, (tag, action) in TAKE.items():
        if rid in have:
            print("跳过（已存在）", rid)
            continue
        s = src[rid]
        added.append({
            "id": rid,
            "name": s["name"],
            "jur": s["jur"],
            "dim": "D1",
            "action": action,
            "severity": s["severity"],
            "severity_raw": s["severity"],
            "source_family": "成员国EPR义务",
            "review_days": 60,
            "basis": tag + s["basis"] + "。" + CAP + "；适用中类 " + SCOPE,
            "source": s["source"],
            "effective_from": s.get("effective_from") or "",
            "status": "in-force",
            "scope_note": SCOPE,
            "verified_at": s.get("verified_at") or "2026-12-20",
            "pack": "H",
            "family": rid,
            "note": (s.get("note") or "") + "；本机复核条号结构一致后入算分",
        })

    meta["rules"].extend(added)
    ph = meta.setdefault("pack_h", {})
    ph["held"] = [h for h in ph.get("held", []) if h["id"] not in TAKE]
    sup = ph.setdefault("supplement", {})
    sup["batch2"] = {
        "by": "WorkBuddy 1220b 回传，finlex.fi RSC 与 et.gr ΦΕΚ Α'129/2021 PDF；本机比对后入库",
        "count": len(added),
        "ids": [a["id"] for a in added],
    }
    ph["count"] = ph.get("count", 0) + len(added)
    meta["version"] = "1.10"

    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("入库 %d 条，规则总数 %d，held 剩 %d" % (len(added), len(meta["rules"]), len(ph["held"])))
    for a in added:
        print("  ", a["id"], a["severity"], a["effective_from"], a["name"])


if __name__ == "__main__":
    raise SystemExit(main())
