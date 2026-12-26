# -*- coding: utf-8 -*-
"""入库：WorkBuddy v499 第 1 批余下 12 国。

口径（2026-12-26 已向用户披露并确认）
  采用 95 条；剔除 9 条题材与 3C 出海无对应关系的；挂起 1 条发布日晚于交付日的。
  补 role / cond / source_level / pack 四个库内必填字段；us 单国法域随 pack A 展开。
  族名对齐库内：232 派生品归 Procl. 232，实体清单归 EAR Supp.4 Part744。
  分值校正：印度 45/2025 第 1 号 5% 优惠 BCD 从 45 改 20（减免类按 0-20 档）。
"""
import json, glob
from pathlib import Path

SRC = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\v499第1批_余下12国")
ROOT = Path(r"C:\Users\Morse\Desktop\border-sight-git")

DROP = {
    "SA-AD-CANLID-CHN", "NL-STATIEGELD", "BR-RFB-BAG-DECL", "IN-BAGGAGE-2026",
    "MX-SEDENA-ARMS-PERM", "MX-BANXICO-3-2012-111", "FR-IDE-DECL-BDF",
    "TH-LAND-EXPORT-CTRL-FORM", "ID-PMK-84-2026-ICACEPA",
}
HOLD = {"US-FCC-TCB-RECIP-2027"}
FAM_FIX = {
    "US-232-DERIV-407": "Procl. 232",
    "US-BIS-ENTITY-202612": "EAR Supp.4 Part744",
}
SEV_FIX = {"IN-CBIC-45-2025-BCD": 20}
PACK_OF = {"DE": "E", "FR": "E", "NL": "E"}  # 其余单国法域走 A

def load(p): return json.loads(Path(p).read_text(encoding="utf-8"))

meta = load(ROOT / "data" / "rules_meta.json")
rules = meta["rules"]
have = {r["id"] for r in rules}

added, dup = [], []
for f in sorted(SRC.glob("rules_*_2026-12-26.json")):
    rows = load(f); rows = rows["rules"] if isinstance(rows, dict) else rows
    for r in rows:
        rid = r["id"]
        if rid in DROP or rid in HOLD:
            continue
        if rid in have:
            dup.append(rid); continue
        rec = {
            "id": rid, "name": r["name"], "jur": r["jur"], "dim": r["dim"],
            "action": r["action"], "severity": SEV_FIX.get(rid, r["severity"]),
            "source_family": FAM_FIX.get(rid, r.get("family") or rid),
            "review_days": r.get("review_days") or 30,
            "basis": r.get("basis", ""), "source": r.get("source", ""),
            "effective_from": r.get("effective_from"),
            "status": r.get("status", "in-force"),
            "role": "dest", "cond": False, "source_level": "direct",
            "pack": PACK_OF.get(r["jur"], "A"),
            "date_basis": r.get("date_basis"),
            "pack_note": "v499 第1批余下12国（WorkBuddy 交付 2026-12-26，已逐条核验）",
        }
        added.append(rec); have.add(rid)

meta["rules"] = rules + added
meta["meta_rule_count"] = len(meta["rules"])
dump = json.dumps(meta, ensure_ascii=False, indent=1)
(ROOT / "data" / "rules_meta.json").write_text(dump, encoding="utf-8")

import collections
print("新增 %d 条；剔除 %d；挂起 %d；重复跳过 %d" % (len(added), len(DROP), len(HOLD), len(dup)))
print("库内合计 %d 条" % meta["meta_rule_count"])
print("按法域：", dict(collections.Counter(r["jur"] for r in added)))
print("按维度：", dict(sorted(collections.Counter(r["dim"] for r in added).items())))

