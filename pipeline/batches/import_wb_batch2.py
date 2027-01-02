# -*- coding: utf-8 -*-
"""入库：WorkBuddy v499 第 2 批（2026-12-27）。

口径（库方统一分配，交付方只管原文与字段）
  采用：10 个新法域 78 条 + 补三处维度空缺 3 条（FR-D6 / IN-D4 / TH-D4）= 81 条。
  r3 里其余 27 条与库内同 id，属第 1 批已入库条目，本次不重复写入。
  分值校正（对齐库内同类）：增值税 8 条 30→40、商标 2 条 30→40、集成电路布图 30→40、
  ACFTA 优惠原产地证书 10→20、瑞士/挪威对俄制裁 90→60、新西兰俄产电子产品禁令 90→40。
  action 归一：control→审查、transport→logistics、sanction→sanctions。
  族名合并：阿曼 TRA 批准标签并入型式批准族，避免同一项义务被重复抬高 D1 底分。
  来源级别：日取官方页面日期的记 homepage，可直接落到法条正文的记 direct。

用法：python pipeline/import_wb_batch2.py [--write]
"""
import collections
import json
import sys
from pathlib import Path

SRC = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\v499第2批_按新口径")
ROOT = Path(r"C:\Users\Morse\Desktop\border-sight-git")

JUR10 = {"BH", "BN", "CH", "ET", "LA", "MN", "NO", "NZ", "OM", "UY"}
NEW_ONLY = {"FR-CGI-293A-IMPORT-VAT", "IN-CUSTOMS-S46-ADVANCE-BE", "TH-IMPORT-DECL-DOCS"}

SEV_FIX = {
    # 增值税 / 进口环节税，库内同类一律 40
    "BH-D6-VAT-STANDARD-10": 40, "BN-D6-WHT-PR04-2017": 40, "ET-D6-VAT-15": 40,
    "MN-D6-IMPORT-VAT-10": 40, "NO-D6-IMPORT-VAT-25": 40, "NZ-D6-IMPORT-GST-15": 40,
    "OM-D6-VAT-STANDARD-5": 40, "UY-D6-VAT-22-IMPORT": 40, "CH-D6-IMPORT-VAT-8.1": 40,
    # 商标与知识产权，库内同类一律 40
    "BN-D5-TRADEMARK-REGISTRATION": 40, "OM-D5-TRADEMARK-REGISTRATION": 40,
    "LA-D5-IP-LAW-IC-LAYOUT": 40,
    # 优惠原产地证书属申报义务，与零关税条目同档
    "BN-D1-ACFTA-PREFERENTIAL-CO": 20,
    # 对俄制裁：按“筛查/最终用户”类义务定档，不走禁运级
    "CH-D2-SANCTIONS-RU-BY-2026": 60, "NO-D2-UKRAINE-SANCTIONS-17I": 60,
    "NZ-D2-RUSSIA-SANCTIONS-14A": 40,
}
ACT_FIX = {"control": "审查", "transport": "logistics", "sanction": "sanctions"}
FAM_FIX = {"OM-D1-TRA-LABELLING": "OM_TRA_TYPE_APPROVAL"}


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def main():
    write = "--write" in sys.argv
    meta = load(ROOT / "data" / "rules_meta.json")
    rules = meta["rules"]
    have = {r["id"] for r in rules}
    fams = {r.get("source_family") or r.get("family") for r in rules}

    added, skipped = [], []
    for f in sorted(SRC.glob("rules_*2026*.json")):
        o = load(f)
        rows = o["rules"] if isinstance(o, dict) else o
        for r in rows:
            rid = r["id"]
            if rid in have:
                skipped.append(rid)
                continue
            if r["jur"] not in JUR10 and rid not in NEW_ONLY:
                skipped.append(rid)
                continue
            fam = FAM_FIX.get(rid, r.get("family") or rid)
            if fam in fams and fam not in ("OM_TRA_TYPE_APPROVAL",):
                print("!! 族名与库内重合，需改名：%s -> %s（%s）" % (rid, fam, r["jur"]))
            sev = SEV_FIX.get(rid, r["severity"])
            act = ACT_FIX.get(r.get("action"), r.get("action"))
            rec = {
                "id": rid,
                "name": r["name"],
                "jur": r["jur"],
                "dim": r["dim"],
                "action": act,
                "severity": sev,
                "source_family": fam,
                "family": fam,
                "review_days": r.get("review_days") or 30,
                "basis": r.get("basis", ""),
                "source": r.get("source", ""),
                "effective_from": r.get("effective_from"),
                "effective_to": r.get("effective_to"),
                "status": r.get("status", "in-force"),
                "role": r.get("role") or "dest",
                "source_level": "homepage" if r.get("date_basis") == "official-page" else "direct",
                "pack": "A",
                "date_basis": r.get("date_basis"),
                "pack_note": "v499 第2批（WorkBuddy 交付 2026-12-26，2026-12-27 核验入库，分值由库方校正）",
            }
            added.append(rec)
            have.add(rid)
            fams.add(fam)

    print("新增 %d 条；跳过同 id 或非本次法域 %d 条" % (len(added), len(skipped)))
    print("按法域", dict(sorted(collections.Counter(r["jur"] for r in added).items())))
    print("按维度", dict(sorted(collections.Counter(r["dim"] for r in added).items())))
    print("分值分布", dict(sorted(collections.Counter(r["severity"] for r in added).items())))
    print("action 分布", dict(sorted(collections.Counter(r["action"] for r in added).items())))
    changed = [(r["id"], r["severity"]) for r in added if r["id"] in SEV_FIX]
    print("分值被校正 %d 条" % len(changed))
    for rid, s in changed:
        print("   %-32s -> %s" % (rid, s))

    if not write:
        print("\n[dry-run] 未写入，加 --write 落盘")
        return 0

    meta["rules"] = rules + added
    meta["meta_rule_count"] = len(meta["rules"])
    meta["version"] = "1.23"
    (ROOT / "data" / "rules_meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print("\n已写入 rules_meta.json：库内 %d 条，版本 %s" % (len(meta["rules"]), meta["version"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
