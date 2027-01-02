# -*- coding: utf-8 -*-
"""包 H 第四批：奥地利三条（AWG 2002 §13g(5) / EAG-VO §21(1) / Batterienverordnung §22(1)）。

来源为 WorkBuddy 1223 回传，走 OGD 通道绕开 ris.bka.gv.at 的验证码：
data.bka.gv.at/ris/api/v2.6 取 NOR-ID，再读 ogd.ris.bka.gv.at/Dokumente/Bundesnormen/{NOR}/{NOR}.html。
本机三条均已直连 200 并逐字比对：
  - AWG 2002 §13g Abs.5 原文含「…elektronisch über die Internetseite edm.gv.at zu registrieren」，
    Inkrafttretensdatum 01.01.2023；
  - EAG-VO §21 Abs.1 原文「Hersteller, welche die Verpflichtung zur Rücknahme gemäß § 7 Abs. 2 oder 3 Z 2
    oder § 10 erfüllen, haben folgende Daten elektronisch im Register gemäß § 22 Abs. 1 AWG 2002 zu registrieren」；
  - Batterienverordnung §22 Abs.1 原文含「elektronisch über die Internetseite edm.gv.at im Register gemäß
    § 22 Abs. 1 AWG 2002 zu registrieren」，Inkrafttretensdatum 08.07.2021。
分值沿用包 H 统一表：登记许可 45、申报标识 40、年度报告 30。
"""

import json
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent.parent
META = ROOT / "data" / "rules_meta.json"
SRC = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\pack_h_eu11_local_rules.json")

TAKE = {
    "AT-PACK": "（类别：包装 Verpackungen，§13g(1) 界定 Primärverpflichtete）",
    "AT-WEEE": "（类别：电子电气设备 Elektroaltgeräte，§7(2)/§10 回收义务人）",
    "AT-BATT": "（类别：电池与蓄电池 Batterien，6. Abschnitt 登记与申报）",
}

SCOPE = "M1 M2 C1 C2 C3 C4 A1 A2 A3 A4 P1 P2 P3 P4 P5 I1 I2 I3 I4 S1 S2 S3"
CAP = ("分值口径：登记许可类同 EU-RED 计 45，申报标识类同 EU-GPSR 计 40，"
       "年度报告类同 GLOBAL-INCOTERM 计 30；与包 H 瑞典、爱尔兰、芬兰同表")


def main():
    src = {r["id"]: r for r in json.loads(SRC.read_text(encoding="utf-8"))}
    meta = json.loads(META.read_text(encoding="utf-8"))
    have = {r["id"] for r in meta["rules"]}

    added = []
    for rid, tag in TAKE.items():
        if rid in have:
            print("跳过（已存在）", rid)
            continue
        s = src[rid]
        added.append({
            "id": rid,
            "name": s["name"],
            "jur": "AT",
            "dim": "D1",
            "action": "market-access",
            "severity": s["severity"],
            "severity_raw": s["severity"],
            "source_family": "成员国EPR义务",
            "review_days": 60,
            "basis": tag + s["basis"] + "。" + CAP + "；适用中类 " + SCOPE,
            "source": s["source"],
            "effective_from": s.get("effective_from") or "",
            "status": "in-force",
            "scope_note": SCOPE,
            "verified_at": s.get("verified_at") or "2026-12-23",
            "pack": "H",
            "family": rid,
            "note": (s.get("note") or "") + "；MainAgent 2026-12-23 直连 ogd.ris.bka.gv.at 逐字复核后入算分",
        })

    meta["rules"].extend(added)
    ph = meta.setdefault("pack_h", {})
    ph["held"] = [h for h in ph.get("held", []) if h["id"] not in TAKE]
    sup = ph.setdefault("supplement", {})
    sup["batch4"] = {
        "by": "WorkBuddy 1223 回传；OGD 通道 data.bka.gv.at/ris/api/v2.6 → ogd.ris.bka.gv.at 全文；本机逐字复核",
        "count": len(added),
        "ids": [a["id"] for a in added],
    }
    ph["count"] = ph.get("count", 0) + len(added)
    meta["version"] = "1.13"

    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("入库 %d 条，规则总数 %d，held 剩 %d" % (len(added), len(meta["rules"]), len(ph["held"])))
    for a in added:
        print("  ", a["id"], a["severity"], a["effective_from"], a["name"])


if __name__ == "__main__":
    raise SystemExit(main())
