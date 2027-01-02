# -*- coding: utf-8 -*-
"""收尾自检：外部源规则库里的「当期有效规则」必须都出现在当日命中表里。

只查外部源三类（WTO 通报 / 美国联邦公报 / 官报自动条目化），静态手写库每天全量重算不在此列。
判定口径与 score.py 的三档门控一致：
  ① 有施行日且晚于今天 → 待生效，不计；
  ② 无施行日且 status 为 not-yet / proposed → 不计；
  ③ 其余 → 当期有效，必须至少在一个关境的命中里出现，否则判流失。

流失会静默地把某国分数改掉（2026-12-28 欧盟反倾销 29 国命中丢失就是这样发生的），
所以这里一旦发现缺失就返回非零，让 run_all 整轮失败、不提交线上。

用法：python pipeline/assert_rules_present.py   （run_all 末尾会自动调用）
"""

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
sys.path.insert(0, str(ROOT / "pipeline"))
CST = timezone(timedelta(hours=8))


def load(p, default=None):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception:
        return default


def _auto_scope(rule, all_countries):
    """自动入库规则的关境展开；优先复用 score.py 的实现，取不到时用内置同口径兜底"""
    try:
        from score import auto_scope
        return auto_scope(rule, all_countries)
    except Exception:
        eu = ["匈牙利", "罗马尼亚", "意大利", "波兰", "希腊", "捷克", "西班牙", "葡萄牙",
              "比利时", "德国", "荷兰", "奥地利", "爱尔兰", "法国", "瑞典", "芬兰",
              "丹麦", "保加利亚", "克罗地亚", "立陶宛", "爱沙尼亚", "斯洛文尼亚",
              "拉脱维亚", "卢森堡", "马耳他", "斯洛伐克",
              "挪威", "冰岛", "列支敦士登"]
        if (rule.get("jur") or "") == "EU":
            return [c for c in eu if c in all_countries]
        cn = rule.get("country")
        return [cn] if cn and cn in all_countries else []


def scope_of(kind, rule, all_countries):
    sc = rule.get("scope_countries")
    if sc:
        return [c for c in sc if c in all_countries]
    if kind == "auto":
        return _auto_scope(rule, all_countries)
    cn = rule.get("country") or {"US": "美国", "EU": "欧盟"}.get(rule.get("jur"))
    return [cn] if cn and cn in all_countries else []


def active(rule, day):
    """当期有效：与 score.py 的生效日门控保持一致"""
    ef = str(rule.get("effective_from") or "")[:10]
    st = str(rule.get("status") or "").strip().lower()
    if ef and ef > day:
        return False
    if not ef and st in ("not-yet", "proposed"):
        return False
    return True


def main():
    snap = load(DATA / "snapshot.json")
    if not snap:
        print("自检失败：没有 data/snapshot.json")
        return 1
    day = (snap.get("meta") or {}).get("snapshot", "").replace(".", "-")
    hits_doc = load(DATA / "snap_hits.json", {}) or {}
    hit_rules = set()
    for cn, rows in (hits_doc.get("byName") or {}).items():
        for h in rows:
            if h.get("rule"):
                hit_rules.add(h["rule"])
    if not hit_rules:
        print("自检失败：data/snap_hits.json 里没有任何命中，发布段没跑通")
        return 1

    countries = load(DATA / "countries.json", {}) or {}
    all_c = [x["country"] for t in ("A", "B") for x in countries.get(t, [])]

    # 跨源去重会让位：公报条目 supersedes 指向同一条法规的通报条目时，
    # 通报那条不进命中是设计（同一部法规只留一条），只要顶替它的公报条目在命中里就不算流失。
    replaced = {}
    for r in (load(DATA / "fedreg_rules.json", {}) or {}).get("rules") or []:
        s = r.get("supersedes")
        if s and r.get("id"):
            replaced[s] = r["id"]

    missing = []
    checked = 0
    for kind, fname in (("eping", "eping_rules.json"), ("fedreg", "fedreg_rules.json"),
                        ("auto", "auto_rules.json")):
        rules = (load(DATA / fname, {}) or {}).get("rules") or []
        for r in rules:
            if not r.get("id") or not active(r, day):
                continue
            sc = scope_of(kind, r, all_c)
            if not sc:
                continue
            checked += 1
            rid = r["id"]
            if rid in hit_rules:
                continue
            alt = replaced.get(rid)
            if alt and alt in hit_rules:
                continue
            missing.append((kind, rid, (r.get("name") or "")[:70], len(sc)))

    if missing:
        print("自检失败：%d 条当期有效规则没进当日命中（共查 %d 条）" % (len(missing), checked))
        for k, rid, nm, n in missing[:20]:
            print("   流失 | %s | %s | 适用 %d 国 | %s" % (k, rid, n, nm))
        return 1
    print("自检通过：外部源当期有效规则 %d 条全部在命中表内" % checked)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
