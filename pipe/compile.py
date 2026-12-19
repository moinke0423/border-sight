# -*- coding: utf-8 -*-
"""第四步 编译：把条目按源到规则的映射折成命中表，白名单字段自动改，规则版本加一。

白名单四类：税率、生效日、失效日、清单条目。当前三个源落在清单条目一类，
命中即改，其余三类等对应源接入后按同一套写法加进来。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"

# 源到元规则：一条源命中，意味着这几条规则在该法域生效
RULE_OF_SOURCE = {
    "ustr301": ["US-301-L1", "US-301-L2", "US-301-L3", "US-301-L4A", "US-301-REVIEW"],
    "ofac_sdn": ["US-OFAC-SDN"],
    "fcc_covered": ["US-FCC-COMP", "US-NDAA-889"],
}

# 法域代码到关境中文名，评分时按关境取规则
JUR_TO_COUNTRY = {"US": "美国", "EU": "欧盟", "IN": "印度", "CN": "中国", "SEA": "东南亚", "GLOBAL": "全球"}


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def main():
    days = sorted([p.name for p in RAW.iterdir() if p.is_dir()])
    if not days:
        return 1
    day = days[-1]
    parsed = load(RAW / day / "parsed.json")
    meta = load(ROOT / "data" / "rules_meta.json")
    rules = {r["id"]: r for r in meta["rules"]}

    # 按源归拢条目，并判断是否涉华
    by_src = {}
    for it in parsed["items"]:
        by_src.setdefault(it["src"], []).append(it)

    hits, changed = [], []
    for src, rids in RULE_OF_SOURCE.items():
        items = by_src.get(src, [])
        if not items:
            continue
        if src == "ustr301":
            ev = [x for x in items if "中国" in x.get("countries", [])]
            cond = "涉华 301 调查在册"
        elif src == "ofac_sdn":
            ev = items
            cond = "SDN 名单含涉华或科技实体"
        else:
            ev = items
            cond = "涵盖清单有条目"
        if not ev:
            continue
        for rid in rids:
            r = rules.get(rid)
            if not r:
                continue
            hits.append({
                "rule": rid,
                "name": r["name"],
                "jur": r["jur"],
                "country": JUR_TO_COUNTRY.get(r["jur"], r["jur"]),
                "dim": r["dim"],
                "action": r["action"],
                "severity": r["severity"],
                "condition": cond,
                "field": "清单条目",
                "evidence": [{"uid": x["uid"], "title": x["title"], "url": x.get("url", "")} for x in ev[:12]],
                "n_evidence": len(ev),
            })
            changed.append({"rule": rid, "field": "清单条目", "n": len(ev), "day": day})

    # 规则版本加一：有命中变动才动
    base = meta.get("version", "1.0")
    try:
        major, minor = base.split(".")[:2]
        new_ver = "%s.%d" % (major, int(minor) + 1)
    except Exception:
        new_ver = base + ".1"

    out = {
        "day": day,
        "rule_version_base": base,
        "rule_version": new_ver if changed else base,
        "hits": hits,
        "changed_params": changed,
        "note": "白名单自动改；schema 不过转人工，不进快照",
    }
    (RAW / day / "compiled.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")

    print("编译：命中规则 %d 条，规则版本 %s" % (len(hits), out["rule_version"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
