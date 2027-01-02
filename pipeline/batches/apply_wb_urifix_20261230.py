# -*- coding: utf-8 -*-
"""原文直链替换：只换「条目级」URL，首页/栏目页/整期目录一律不换。

来源
  第3批 url_fix_batch3.csv（190 条，145 条 has_text=yes）→ 按 03 的 seq→rule_id 关联；
      其中 ePing 89 条为 WTO 官方附件（members.wto.org PDF / docs.wto directdoc），
      规则库 12 条为条目级（7 条实际变更、5 条与现行一致）。
  第4批 B_45条none收口.csv 13 条 official 中，仅 AU-EMC 为规则自身正文页可换；
      其余 11 条是机构首页/整年索引，按红线不改。

用法：python pipeline/apply_wb_urifix_20261230.py [--write]
"""
import csv, json, shutil, sys
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(r"C:\Users\Morse\Desktop\border-sight-git")
DATA = ROOT / "data"
WB3 = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\第3批_源补齐与原文直链_2026-12-28")
WB4 = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\第4批_源补齐与直链收口_2026-12-29")

MAP = json.loads(Path(r"C:\Users\Morse\AppData\Local\Temp\bs\wb_intake_map.json").read_text(encoding="utf-8"))


def main():
    write = "--write" in sys.argv
    meta = json.loads((DATA / "rules_meta.json").read_text(encoding="utf-8"))
    ep = json.loads((DATA / "eping_rules.json").read_text(encoding="utf-8"))
    rm = {r["id"]: r for r in meta["rules"]}
    em = {r["id"]: r for r in ep["rules"]}

    plan_r, plan_e = [], []
    for x in MAP["rules"]:
        rid, new = x["id"], x["url"]
        # AU-EMC 来自第4批；其余来自第3批
        if rid in ("BR-INMETRO",):          # 栏目页，红线不改
            continue
        if rid not in rm:
            continue
        old = (rm[rid].get("source") or "").strip()
        if old == new:
            continue
        plan_r.append((rid, old, new, x["kind"]))
    for x in MAP["eping"]:
        rid, new = x["id"], x["url"]
        if rid not in em:
            continue
        old = (em[rid].get("source") or "").strip()
        if old == new:
            continue
        plan_e.append((rid, old, new, x["kind"]))

    print("规则库可换 %d 条；ePing 可换 %d 条" % (len(plan_r), len(plan_e)))
    for rid, old, new, k in plan_r:
        print("  %-24s %-9s %s" % (rid, k, new[:90]))
    types = {}
    for _, _, _, k in plan_e:
        types[k] = types.get(k, 0) + 1
    print("  ePing 按类型：", types)

    if not write:
        print("\n[dry-run] 未写入，加 --write 落盘")
        return 0

    for p in (DATA / "rules_meta.json", DATA / "eping_rules.json"):
        shutil.copy2(p, p.with_suffix(p.suffix + ".bak_wb20261230"))

    log = {"generated": "2026-12-30",
           "policy": "只换条目级正文（PDF/文档/条文页）；首页、栏目页、整期索引页一律不换，保留原链接",
           "rules": [], "eping": []}
    for rid, old, new, k in plan_r:
        rm[rid]["source"] = new
        rm[rid]["source_level"] = "direct"
        log["rules"].append({"id": rid, "old": old, "new": new, "kind": k})
    for rid, old, new, k in plan_e:
        em[rid]["source"] = new
        em[rid]["source_level"] = "direct"
        log["eping"].append({"id": rid, "old": old, "new": new, "kind": k})

    (DATA / "rules_meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    ep["rules"] = sorted((em[i] for i in em), key=lambda r: (r.get("distributed") or "", r["id"]), reverse=True)
    (DATA / "eping_rules.json").write_text(json.dumps(ep, ensure_ascii=False, indent=1), encoding="utf-8")
    (DATA / "wb_urifix_20261230.json").write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf-8")
    print("\n已写入：规则 %d 条、ePing %d 条；变更留痕 wb_urifix_20261230.json" % (len(plan_r), len(plan_e)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
