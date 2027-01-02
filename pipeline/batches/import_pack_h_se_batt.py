# -*- coding: utf-8 -*-
"""包 H 第三批：瑞典电池（SE-BATT）。

WorkBuddy 判定"瑞典本地法只把责任指向欧盟 2023/1542，没读到本国登记条款"。
实际 2025-07-17 公布了 SFS 2025:813《欧盟电池条例补充条例》，其中 §9-§11 就是本国登记与
批准条款，自 2025-08-18 起对 §1-10 生效。本条由 data.riksdagen.se 的 SFS 全文逐字读到。
"""

import json
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent.parent
META = ROOT / "data" / "rules_meta.json"
SCOPE = "M1 M2 C1 C2 C3 C4 A1 A2 A3 A4 P1 P2 P3 P4 P5 I1 I2 I3 I4 S1 S2 S3"

BASIS = (
    "（类别：电池与蓄电池 batterier）Förordning (2025:813) med kompletterande bestämmelser till "
    "EU-förordningen om batterier §9：「En producent ska ansöka om registrering enligt artikel 55 i "
    "EU-förordningen om batterier. Ansökan ska lämnas till Naturvårdsverket.」§10：「Naturvårdsverket ska "
    "sammanställa den information som lämnas enligt artikel 55 ... i ett producentregister.」§11：拟在瑞典"
    "市场提供电池的生产者须于提供前获批单独履行延伸生产者责任，或已委托经批准的生产者责任组织；"
    "§8：未在瑞典设立的生产者须指定驻瑞典授权代表并向 Naturvårdsverket 报备。"
    "分值口径：登记许可类同 EU-RED 计 45、申报标识类同 EU-GPSR 计 40、年度报告类同 GLOBAL-INCOTERM 计 30；"
    "本条为登记与投放前批准义务，取登记类最低档 30，与 IE-BATT 同档。适用中类 " + SCOPE
)

ROW = {
    "id": "SE-BATT",
    "name": "瑞典电池生产者登记（SFS 2025:813 §9–§11）",
    "jur": "SE",
    "dim": "D1",
    "action": "market-access",
    "severity": 30,
    "severity_raw": 30,
    "source_family": "成员国EPR义务",
    "review_days": 60,
    "basis": BASIS,
    "source": "https://data.riksdagen.se/dokument/sfs-2025-813",
    "effective_from": "2025-08-18",
    "status": "in-force",
    "scope_note": SCOPE,
    "verified_at": "2026-12-20",
    "pack": "H",
    "family": "SE-BATT",
    "note": ("SFS 全文逐字读到 §9 登记申请、§10 登记册汇总、§11 投放前批准、§8 境外生产者授权代表；"
             "该条例 2025-07-17 公布，§1-10 与 §13-46 自 2025-08-18 生效，其余条款 2026-01-01 生效"),
}


def main():
    meta = json.loads(META.read_text(encoding="utf-8"))
    if any(r["id"] == "SE-BATT" for r in meta["rules"]):
        print("已存在，跳过")
        return 0
    meta["rules"].append(ROW)
    ph = meta.setdefault("pack_h", {})
    ph["held"] = [h for h in ph.get("held", []) if h["id"] != "SE-BATT"]
    sup = ph.setdefault("supplement", {})
    sup["batch3"] = {
        "by": "MainAgent 直连 data.riksdagen.se 读 SFS 2025:813 全文",
        "count": 1,
        "ids": ["SE-BATT"],
        "reason": "WorkBuddy 未覆盖 2025-07-17 新公布的电池补充条例",
    }
    ph["count"] = ph.get("count", 0) + 1
    meta["version"] = "1.11"
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("入库 SE-BATT 30，规则总数 %d，held 剩 %d" % (len(meta["rules"]), len(ph["held"])))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
