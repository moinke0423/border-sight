# -*- coding: utf-8 -*-
"""补一条欧盟层面遗漏的新法：包装与包装废弃物法规 PPWR。

包 E 的六国包装法全部建立在 PPWR 之上（德国 VerpackDG 就是其实施法），
但欧盟层面只有 RED、GPSR、电池、AI 法案、GDPR、CBAM、TARIC 七条，缺包装法本体。
不补这条，六国的包装义务在规则库里没有上位依据。

Regulation (EU) 2025/40，2025-02-11 生效，主要义务 2026-08-12 起适用，
同日 Directive 94/62/EC 在主要部分被废止。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
META = ROOT / "data" / "rules_meta.json"

RULE = {
    "id": "EU-PPWR",
    "name": "包装与包装废弃物法规 PPWR",
    "jur": "EU",
    "dim": "D1",
    "action": "market-access",
    "severity": 50,
    "source_family": "欧盟法规",
    "review_days": 90,
    "basis": ("Regulation (EU) 2025/40，2025-02-11 生效，主要义务 2026-08-12 起适用，"
              "同日 Directive 94/62/EC 在主要部分废止。对投放欧盟市场的全部包装设定可回收性、"
              "包装最小化、空域比率上限与统一标签要求，成员国以本国实施法落地，"
              "德国对应 VerpackDG，法国对应包装 EPR 与 Triman 标识"),
    "source": "https://eur-lex.europa.eu/eli/reg/2025/40/oj",
    "effective_from": "2026-08-12",
    "status": "in-force",
    "scope_note": "全部品类，凡带包装投放即适用",
    "verified_at": "2026-12-20",
    "pack": "manual",
    "family": "EU-PPWR",
}


def main():
    meta = json.loads(META.read_text(encoding="utf-8"))
    if any(r["id"] == "EU-PPWR" for r in meta["rules"]):
        print("已存在，跳过")
        return 0
    meta["rules"].append(RULE)
    meta.setdefault("manual_additions", []).append({
        "id": "EU-PPWR",
        "why": "包 E 六国包装法的上位法，原规则库遗漏",
        "date": "2026-12-20",
    })
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("新增 EU-PPWR，规则总数 %d" % len(meta["rules"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
