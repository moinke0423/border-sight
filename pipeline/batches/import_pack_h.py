# -*- coding: utf-8 -*-
"""接入包 H：欧盟其余 11 国本地法 33 条，其中 2 条入算分，31 条只留档。

来源 WorkBuddy 采集 2026-12-20，字段与包 E 完全一致（12 字段）。

三处口径处理：
1. 分值直接用采集值 45/40/30，不再过 SEV_MAP。平台的 SEV_MAP 是
   90/78→45、60→40、40→30、20→20 的归一表，45/40/30 正是归一后的目标域，
   EU-RED 45、EU-GPSR 40、GLOBAL-INCOTERM 30 都在该域内，前端按连续阈值上色，无档位枚举。
2. 只收 source 非空的条目。31 条官方库 403 或只命中栏目页，source/basis 全空，
   进 rules 会凭空给十国加 D1 命中，因此整条写入 pack_h.held 只做留档，不入算分。
3. 包装与电子电器是两套独立登记制度，不合并同族；瑞典电池法只把责任指向欧盟
   2023/1542，本国登记条款未逐字读到，留空说明。

版本由 1.7 提到 1.8，随后 compile 自增到 1.9。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\pack_h_eu11_local_rules.json")
META = ROOT / "data" / "rules_meta.json"

CAP_NOTE = ("分值与平台既有标定同域：登记许可类同 EU-RED 计 45，申报标识类同 EU-GPSR 计 40，"
            "年度报告类同 GLOBAL-INCOTERM 计 30；采集值与归一后档位一致，未二次换算")

# 采集值 45/40/30 已是归一后档位，直接入库，不再过 SEV_MAP。
# 注意：若误用 SEV_MAP，40 会被二次降到 30（该表里 40→30 是原始标尺的年度报告档），
# 包 H 的 40 对应 EU-GPSR 申报标识档，必须保持 40。
SEV_MAP = {90: 45, 78: 45, 60: 40, 40: 30, 20: 20}
ALLOWED = {45, 40, 30, 20}


def main():
    meta = json.loads(META.read_text(encoding="utf-8"))
    have = {r["id"] for r in meta["rules"]}
    rows = json.loads(SRC.read_text(encoding="utf-8"))

    added, held, skipped = [], [], []
    for r in rows:
        # 无官方逐条来源：只留档，不入算分
        if not r.get("source") or not r.get("basis"):
            held.append({
                "id": r["id"],
                "jur": r["jur"],
                "name": r["name"],
                "dim": r.get("dim"),
                "severity_if_verified": r.get("severity"),
                "reason": r.get("note") or "未逐条读到官方法条",
            })
            continue
        if r["id"] in have:
            skipped.append((r["id"], "已存在"))
            continue
        raw = r.get("severity")
        if raw is None:
            skipped.append((r["id"], "无分值"))
            continue
        sev = raw
        if sev not in ALLOWED:
            skipped.append((r["id"], "分值 %s 不在归一域" % sev))
            continue
        notes = []
        if r.get("note"):
            notes.append(r["note"])
        if r.get("severity_reason"):
            notes.append("分值口径：" + r["severity_reason"])
        if r.get("applies_to"):
            notes.append("适用中类 " + r["applies_to"])

        added.append({
            "id": r["id"],
            "name": r["name"],
            "jur": r["jur"],
            "dim": r.get("dim", "D1"),
            "action": "market-access",
            "severity": sev,
            "severity_raw": raw,
            "source_family": "成员国EPR义务",
            "review_days": 60,
            "basis": r["basis"] + "。" + "；".join(notes),
            "source": r["source"],
            "effective_from": r.get("effective_from") or "",
            "status": "in-force",
            "scope_note": r.get("applies_to") or "",
            "verified_at": r.get("verified_at") or "2026-12-20",
            "pack": "H",
            "family": r["id"],
        })

    meta["rules"].extend(added)
    meta["version"] = "1.8"
    meta["pack_h"] = {
        "source": "WorkBuddy 采集 2026-12-20，33 条，2 条入算分",
        "jurisdictions": sorted({r["jur"] for r in added}),
        "count": len(added),
        "held": held,
        "skipped": [{"id": i, "why": w} for i, w in skipped],
        "note": ("全部 D1，均为包装与电子电器生产者登记义务；分值 45/40 与 EU-RED、EU-GPSR 同域。"
                 "held 中 31 条为官方库 403 或只命中栏目页，source 为空故不入算分，"
                 "待人工在各国官方公报逐条复核后再定档"),
    }
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    print("新增 %d 条，留档 %d 条，跳过 %d 条，规则总数 %d，版本 %s" % (
        len(added), len(held), len(skipped), len(meta["rules"]), meta["version"]))
    for a in added:
        print("  入库 %-12s %s 分 %s" % (a["id"], a["jur"], a["severity"]))
    for h in held[:3]:
        print("  留档", h["id"], h["reason"][:40])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
