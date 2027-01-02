# -*- coding: utf-8 -*-
"""接入包 E：欧盟六成员国本地法 54 条，53 条入算分。

来源 WorkBuddy 采集 2026-12-20，字段与包 A 完全一致（12 字段）。

三处口径处理：
1. 分值沿用包 A 的 SEV_MAP 归一，六国之间不另立标准。原表 78 档一条是德国电池法
   「投放禁令」罚则条款，与包 A 日本 PSE 罚则同等处理，归一到 45 并保留 severity_raw。
2. 同一部法规拆出的登记、标识、申报、罚则合并为一族，算分只取族内最高一条。
   跨国不合并：德国 LUCID 号在法国无效，包装 EPR 是各国独立登记。
3. NL-STATIEGELD 是塑料瓶与金属罐押金（饮料包装），3C 品类无对应物，不入算分，
   记在 skipped，理由写明。

版本由 1.6 提到 1.7，随后 compile 自增到 1.8。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\pack_e_eu_member_rules.json")
META = ROOT / "data" / "rules_meta.json"

CAP_NOTE = ("分值与平台既有标定对齐：登记许可类同 EU-RED 计 45，申报与标识类同 EU-GPSR 计 40，"
            "年度报告类同 GLOBAL-INCOTERM 计 30；原值见 severity_raw")

# 与包 A 同一张表，六国不另立标准
SEV_MAP = {90: 45, 78: 45, 60: 40, 40: 30, 20: 20}

# 只做国内合族，不做跨国合族
FAMILY = {
    # 德国
    "DE-VERPACKDG-REG": "DE-VERPACKDG",
    "DE-VERPACKDG-SYSTEM": "DE-VERPACKDG",
    "DE-VERPACKDG-DATA": "DE-VERPACKDG",
    "DE-VERPACKDG-VOLL": "DE-VERPACKDG",
    "DE-VERPACKDG-MARK": "DE-VERPACKDG",
    "DE-BATTDG-REG": "DE-BATTDG",
    "DE-BATTDG-VERKEHR": "DE-BATTDG",
    "DE-BATTDG-OFH": "DE-BATTDG",
    "DE-ELEKTROG-REG": "DE-ELEKTROG",
    "DE-ELEKTROG-MARK": "DE-ELEKTROG",
    "DE-ELEKTROG-MELD": "DE-ELEKTROG",
    # 法国
    "FR-IDU": "FR-IDU",
    "FR-IDU-DISPLAY": "FR-IDU",
    "FR-IDU-BUYER": "FR-IDU",
    "FR-TRIMAN": "FR-TRIMAN",
    "FR-TRIMAN-DECRET": "FR-TRIMAN",
    "FR-EMBALLAGE-EPR": "FR-EMBALLAGE",
    "FR-DEEE-EPR": "FR-DEEE",
    "FR-BATTERIE-EPR": "FR-BATTERIE",
    "FR-EPR-TRANSFER": "FR-EPR-TRANSFER",
    "FR-PLATEFORME": "FR-PLATEFORME",
    "FR-REP-MANDA": "FR-REP-MANDA",
    # 荷兰
    "NL-WEEE-REG": "NL-WEEE",
    "NL-WEEE-RAPPORT": "NL-WEEE",
    "NL-VERPAKKING-MELD": "NL-VERPAKKING",
    "NL-VERPAKKING-RAPPORT": "NL-VERPAKKING",
    "NL-UPV-MELD": "NL-UPV",
    "NL-UPV-INNAME": "NL-UPV",
    "NL-BATTERIJ-REG": "NL-BATTERIJ",
    "NL-STATIEGELD": "NL-STATIEGELD",
    # 波兰
    "PL-BDO": "PL-BDO",
    "PL-BDO-ZMIANA": "PL-BDO",
    "PL-BDO-SPRAWOZDANIE": "PL-BDO",
    "PL-BDO-NR": "PL-BDO",
    "PL-PAKOWANIE-BDO": "PL-PAKOWANIE",
    "PL-ZSEE-BDO": "PL-ZSEE",
    "PL-ZSEE-FIN": "PL-ZSEE",
    "PL-BATERIE-BDO": "PL-BATERIE",
    # 意大利
    "IT-RAEE-REG": "IT-RAEE",
    "IT-RAEE-DIST": "IT-RAEE",
    "IT-RAEE-INFO": "IT-RAEE",
    "IT-BATTERIE-REG": "IT-BATTERIE",
    "IT-BATTERIE-OLD": "IT-BATTERIE",
    "IT-CONAI": "IT-CONAI",
    "IT-CONAI-CAC": "IT-CONAI",
    "IT-RENAP": "IT-RENAP",
    # 西班牙
    "ES-RAEE-RII": "ES-RAEE",
    "ES-RAEE-NUM": "ES-RAEE",
    "ES-RAEE-RAPP": "ES-RAEE",
    "ES-BATERIA-RII": "ES-BATERIA",
    "ES-ENVASE-RPP": "ES-ENVASE",
    "ES-ENVASE-DECL": "ES-ENVASE",
    "ES-ENVASE-COMERCIAL": "ES-ENVASE",
    "ES-REP-REPRESENTANTE": "ES-REP",
}

# 3C 品类无对应物的条目，只留档不入算分
EXCLUDE = {
    "NL-STATIEGELD": "塑料瓶与金属罐押金属饮料包装，3C 消费电子无对应物，不入算分",
}


def main():
    meta = json.loads(META.read_text(encoding="utf-8"))
    have = {r["id"] for r in meta["rules"]}
    rows = json.loads(SRC.read_text(encoding="utf-8"))

    added, skipped = [], []
    for r in rows:
        if r["id"] in have:
            skipped.append((r["id"], "已存在"))
            continue
        if r["id"] in EXCLUDE:
            skipped.append((r["id"], EXCLUDE[r["id"]]))
            continue
        raw = r.get("severity")
        if raw is None:
            skipped.append((r["id"], "无分值"))
            continue
        sev = SEV_MAP.get(raw, raw)
        notes = []
        if r.get("note"):
            notes.append(r["note"])
        if sev != raw:
            notes.append(CAP_NOTE)
        if r.get("severity_reason"):
            notes.append("分值口径：" + r["severity_reason"])
        if r.get("applies_to"):
            notes.append("适用中类 " + r["applies_to"])

        item = {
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
            "source": r.get("source") or "",
            "effective_from": r.get("effective_from") or "",
            "status": "in-force",
            "scope_note": r.get("applies_to") or "",
            "verified_at": r.get("verified_at") or "2026-12-20",
            "pack": "E",
            "family": FAMILY.get(r["id"], r["id"]),
        }
        added.append(item)

    meta["rules"].extend(added)
    meta["version"] = "1.7"
    meta["pack_e"] = {
        "source": "WorkBuddy 采集 2026-12-20，54 条，53 条入算分",
        "jurisdictions": sorted({r["jur"] for r in added}),
        "count": len(added),
        "skipped": [{"id": i, "why": w} for i, w in skipped],
        "note": "全部 D1，均为 EPR 登记、标识与申报义务；分值与包 A 同一张 SEV_MAP 归一",
    }
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    print("新增 %d 条，跳过 %d 条，规则总数 %d，版本 %s" % (len(added), len(skipped), len(meta["rules"]), meta["version"]))
    for i, w in skipped:
        print("  跳过", i, w)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
