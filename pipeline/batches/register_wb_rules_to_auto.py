# -*- coding: utf-8 -*-
"""把 9 条官报规则同时登记进「自动规则累积库」，让它们每天参与命中与计分。

理由：score.py 只对 auto_rules.json / fedreg_rules.json / eping_rules.json 的规则做
「累积库全量展开命中」，静态 rules_meta.json 的规则要靠 raw 源匹配才会进 hits。
这 9 条来自日韩官报与联邦公报，没有对应 raw 源，只放 rules_meta 会「录进库但不入分」。
两处同 id 同内容，rules_meta 供法条库展示，auto_rules 供每日命中。

用法：python pipeline/register_wb_rules_to_auto.py [--write]
"""
import json, shutil, sys
from pathlib import Path

ROOT = Path(r"C:\Users\Morse\Desktop\border-sight-git")
DATA = ROOT / "data"
IDS = ["JP-DENPA-ORD-2026-138", "JP-TELECOM-ORD-2026-137", "JP-TERMINAL-ID-2026-445",
       "JP-SAR-2026-444", "KR-RRA-NOTICE-2026-39", "KR-EVCHARGER-TS-2026-159",
       "KR-EPR-RULE-2026-74", "KR-TERMINAL-TS-2026-10", "US-HTS-CLARIFY-2026-24712"]
CN = {"JP": "日本", "KR": "韩国", "US": "美国"}
OBL = {
    "JP": "中国 3C 企业向日本出口无线/通信类产品时，须按修订后的电波法、电信事业法与终端设备规则重做技适确认与识别符号标注。",
    "KR": "中国 3C 企业向韩国出口相关产品时，须按修订后的认证、技术基准与回收义务办理合规。",
    "US": "中国 3C 企业向美国出口相关产品时，须按澄清后的 HTS 归类与公告项下征税范围申报。",
}


def main():
    write = "--write" in sys.argv
    meta = json.loads((DATA / "rules_meta.json").read_text(encoding="utf-8"))
    byid = {r["id"]: r for r in meta["rules"]}
    acc = json.loads((DATA / "auto_rules.json").read_text(encoding="utf-8"))
    have = {r["id"] for r in acc["rules"]}

    add = []
    for i in IDS:
        r = byid.get(i)
        if not r or i in have:
            continue
        add.append({
            "id": i, "name": r["name"], "jur": r["jur"], "country": CN[r["jur"]],
            "dim": r["dim"], "action": r["action"], "severity": r["severity"],
            "family": r.get("family"), "basis": r.get("basis", ""),
            "obligation": OBL[r["jur"]], "source": r.get("source", ""),
            "published": r.get("published"), "effective_from": r.get("effective_from") or "",
            "status": r.get("status", "in-force"), "role": "dest",
            "source_level": r.get("source_level", "direct"),
            "date_basis": r.get("date_basis"), "review_days": 30,
            "auto": True, "from_engine": "wb_rules_20261230",
            "hit_3c": True, "hit_duty": True,
            "symbol": r["name"][:40],
            "title_orig": "",
            "severity_rubric": "认证准入 40 / 回收 30 / 关税表澄清 20（v5.02 锚点，库方分配）",
            "dim_basis": "D1 通关与市场准入：产品强制准入、技术基准、回收与税则适用",
        })

    print("将登记 %d 条到 auto_rules.json（已在库 %d 条）" % (len(add), len(have)))
    for r in add:
        print("  %-28s %-3s %-8s %s" % (r["id"], r["jur"], r["country"], r["name"][:34]))
    if not write:
        print("\n[dry-run] 加 --write 落盘")
        return 0

    shutil.copy2(DATA / "auto_rules.json", DATA / "auto_rules.json.bak_wb20261230")
    acc["rules"] = acc["rules"] + add
    acc["count"] = len(acc["rules"])
    (DATA / "auto_rules.json").write_text(json.dumps(acc, ensure_ascii=False, indent=1), encoding="utf-8")
    print("\n已写入 auto_rules.json：累计 %d 条" % acc["count"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
