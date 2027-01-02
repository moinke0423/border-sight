# -*- coding: utf-8 -*-
"""接入包 A：14 国本国强制准入规则（84 条，其中 82 条带分值）。

来源 WorkBuddy 采集，字段 id/jur/name/dim/severity/severity_reason/basis/effective_from/
applies_to/source/verified_at/note，已逐条挂官方域名 URL。

两处口径处理，均在 basis 写明：
1. 原表 90 分两条（日本、韩国「无标志不得销售」）是同一部认证法的罚则条款，
   同族已有 78 分的检验与许可条款，属同一义务的执法后果，不单独抬高维度底分，按 78 计。
   原值保留在 severity_raw。
2. severity 为 null 的两条是药机法与医疗器械法，本平台品类树无对应中类，不入算分。

版本由 1.5 提到 1.6，随后 compile 会自增到 1.7。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\pack_a_domestic_rules.json")
META = ROOT / "data" / "rules_meta.json"

CAP_NOTE = "分值与平台既有标定对齐：准入许可类同 EU-RED、US-FCC-15 计 45，标准符合性类同 EU-GPSR 计 40，回收能效登记类同 GLOBAL-INCOTERM 计 30；原值见 severity_raw"

# 分值与已有 44 条对齐。原表以「准入难度」自定 78/60/40，但平台既有锚点里
# 无线电指令 EU-RED 与设备授权 US-FCC-15 同为 45，强制注册 IN-BIS 为 65，
# 通用产品安全 EU-GPSR 为 40。同性质措施不能一国一价，故按性质归一到既有锚点。
SEV_MAP = {90: 45, 78: 45, 60: 40, 40: 30, 20: 20}

# 同一部法规拆出来的多条（标志、检验、登记、罚则）合并为一族，算分时只取族内最高一条，
# 避免同一项义务被重复抬高维度底分。规则库仍逐条展示，不影响可引用性。
FAMILY = {
    "JP-PSE": "JP-PSE", "JP-PSE-SALE": "JP-PSE", "JP-PSE-INSPECT": "JP-PSE",
    "JP-DENPA": "JP-RADIO", "JP-DENPA-MARK": "JP-RADIO", "JP-HOMELAND": "JP-RADIO", "JP-RADIO-LIC": "JP-RADIO",
    "JP-RECYCLE": "JP-RECYCLE", "JP-ENERGY": "JP-ENERGY",
    "KR-KC-MARK": "KR-KC", "KR-KC-CERT": "KR-KC", "KR-KC-SAFETY": "KR-KC", "KR-KC-SDOC": "KR-KC",
    "KR-RRA": "KR-RRA", "KR-RRA-REG": "KR-RRA", "KR-EMC": "KR-RRA",
    "KR-RECYCLE": "KR-RECYCLE",
    "GB-UKCA-RED": "GB-UKCA", "GB-UKCA-EE": "GB-UKCA", "GB-UKCA-EMC": "GB-UKCA", "GB-CE-RECOG": "GB-UKCA",
    "GB-REACH": "GB-REACH", "GB-BATT": "GB-BATT", "GB-BATT-WASTE": "GB-BATT",
    "GB-WEEE": "GB-WEEE", "GB-PRMA": "GB-PRMA",
    "CA-ISED": "CA-ISED", "CA-ISED-TECH": "CA-ISED", "CA-HEALTH-EE": "CA-ISED",
    "CA-EE-ON": "CA-EE", "CA-EE-BC": "CA-EE",
    "CA-BATT-ON": "CA-BATT", "CA-BATT-NB": "CA-BATT",
    "AU-ACMA": "AU-ACMA", "AU-EMC": "AU-ACMA", "AU-RCM-MARK": "AU-ACMA",
    "AU-EESS-QLD": "AU-EE", "AU-ACL-STD": "AU-ACL",
    "BR-ANATEL": "BR-ANATEL", "BR-ANATEL-RF": "BR-ANATEL", "BR-ANATEL-5G": "BR-ANATEL",
    "BR-INMETRO": "BR-INMETRO", "BR-INMETRO-AV": "BR-INMETRO",
    "BR-ROHS": "BR-ROHS",
    "MX-NOM001": "MX-NOM", "MX-NOM-CELL": "MX-NOM", "MX-NOM024": "MX-NOM",
    "MX-IMPORT-REG": "MX-IOR",
    "VN-MIC-TAC": "VN-MIC", "VN-MIC-SDOC": "VN-MIC", "VN-QCVN18": "VN-MIC", "VN-QCVN132": "VN-MIC",
    "VN-QCVN127": "VN-MIC", "VN-QCVN117": "VN-MIC",
    "VN-QCVN101": "VN-BATT", "VN-ENERGY": "VN-ENERGY",
    "ID-SNI-AV": "ID-SNI", "ID-SNI-ESDM": "ID-SNI", "ID-SNI-BATT": "ID-SNI",
    "ID-SDPPI": "ID-SDPPI", "ID-SDPPI-RLAN": "ID-SDPPI",
    "TH-TISI-LAW": "TH-TISI", "TH-TIS-60335": "TH-TISI", "TH-TIS-1529": "TH-TISI", "TH-TIS-1195": "TH-TISI",
    "TH-TIS-ENERGY": "TH-ENERGY",
    "SA-SABER": "SA-SABER", "SA-LVE": "SA-SABER",
    "SA-TELECOM": "SA-TELECOM", "SA-BATT": "SA-BATT", "SA-ROHS": "SA-ROHS",
    "AE-TDRA": "AE-TDRA", "AE-TDRA-TS": "AE-TDRA", "AE-TDRA-REG": "AE-TDRA",
    "TR-TAREKS-RED": "TR-TAREKS", "TR-TAREKS-LVD": "TR-TAREKS", "TR-TAREKS-BATT": "TR-TAREKS", "TR-CE": "TR-TAREKS",
    "RU-EAC-LVD": "RU-EAC", "RU-EAC-EMC": "RU-EAC", "RU-EAC-ROHS": "RU-EAC", "RU-EAC-MARK": "RU-EAC",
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
        raw = r.get("severity")
        if raw is None:
            skipped.append((r["id"], "无分值，品类树无对应中类"))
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
        else:
            notes.append("适用中类未标，按该法域全品类义务处理")

        item = {
            "id": r["id"],
            "name": r["name"],
            "jur": r["jur"],
            "dim": r.get("dim", "D1"),
            "action": "market-access",
            "severity": sev,
            "severity_raw": raw,
            "source_family": "本国强制准入",
            "review_days": 90,
            "basis": r["basis"] + "。" + "；".join(notes),
            "source": r.get("source") or "",
            "effective_from": r.get("effective_from") or "",
            "status": "in-force",
            "scope_note": r.get("applies_to") or "",
            "verified_at": r.get("verified_at") or "2026-12-20",
            "pack": "A",
            "family": FAMILY.get(r["id"], r["id"]),
        }
        added.append(item)

    meta["rules"].extend(added)
    meta["version"] = "1.6"
    meta["pack_a"] = {
        "source": "WorkBuddy 采集 2026-12-20，84 条，82 条入算分",
        "jurisdictions": sorted({r["jur"] for r in added}),
        "count": len(added),
        "skipped": [{"id": i, "why": w} for i, w in skipped],
        "note": "全部 D1；分值原表 90 分的罚则条款按 78 归一，原值存在 severity_raw",
    }
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    print("新增 %d 条，跳过 %d 条，规则总数 %d，版本 %s" % (len(added), len(skipped), len(meta["rules"]), meta["version"]))
    for i, w in skipped:
        print("  跳过", i, w)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
