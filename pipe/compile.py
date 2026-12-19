# -*- coding: utf-8 -*-
"""第四步 编译：把条目按源到规则的映射折成命中表，白名单字段自动改，规则版本加一。

白名单四类：税率、生效日、失效日、清单条目。当前三个源落在清单条目一类。

FCC 清单分两种绑定，不能混：
  点名实体（华为、中兴、海能达、海康、大华、卡巴斯基）→ 组件规则与视频监控禁令
  按产地整类（路由器、无人机及关键部件）→ 类别禁令，不走组件规则
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"

RULE_OF_SOURCE = {
    "ustr301": ["US-301-L1", "US-301-L2", "US-301-L3", "US-301-L4A", "US-301-REVIEW"],
    "ofac_sdn": ["US-OFAC-SDN"],
}

# 点名实体：其生产的逻辑组件进组件规则
FCC_NAMED = ["huawei", "华为", "hisilicon", "海思", "zte", "中兴", "hytera", "海能达",
             "hikvision", "海康", "dahua", "大华", "kaspersky", "卡巴斯基"]
# 视频监控三家：进 §889(f)(3)(B) 定义的清单禁令
FCC_VIDEO = ["hytera", "海能达", "hikvision", "海康", "dahua", "大华"]

JUR_TO_COUNTRY = {"US": "美国", "EU": "欧盟", "IN": "印度", "CN": "中国", "SEA": "东南亚", "GLOBAL": "全球"}


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def fcc_rules(it):
    t = (it.get("title", "") + " " + it.get("equipment_class", "")).lower()
    out = []
    if "路由器" in t or "router" in t:
        out.append("US-FCC-ROUTER-BAN")
    if "无人机" in t or "无人航空" in t or "uas" in t:
        out.append("US-FCC-UAS")
    if any(k in t for k in FCC_NAMED):
        out.append("US-FCC-COMP")
    if any(k in t for k in FCC_VIDEO):
        out.append("US-NDAA-889")
    return out


def main():
    days = sorted([p.name for p in RAW.iterdir() if p.is_dir()])
    if not days:
        return 1
    day = days[-1]
    parsed = load(RAW / day / "parsed.json")
    meta = load(ROOT / "data" / "rules_meta.json")
    rules = {r["id"]: r for r in meta["rules"]}

    by_src = {}
    for it in parsed["items"]:
        by_src.setdefault(it["src"], []).append(it)

    hits, changed = [], []

    def add(rid, ev, cond, kind=""):
        r = rules.get(rid)
        if not r or not ev:
            return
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
            "kind": kind,
            "evidence": [{"uid": x["uid"], "title": x["title"], "url": x.get("url", "")} for x in ev[:12]],
            "n_evidence": len(ev),
        })
        changed.append({"rule": rid, "field": "清单条目", "n": len(ev), "day": day})

    # 官方公告与制裁名单
    for src, rids in RULE_OF_SOURCE.items():
        items = by_src.get(src, [])
        if not items:
            continue
        if src == "ustr301":
            ev, cond = [x for x in items if "中国" in x.get("countries", [])], "涉华 301 调查在册"
        else:
            ev, cond = items, "SDN 名单含涉华或科技实体"
        for rid in rids:
            add(rid, ev, cond)

    # FCC 涵盖清单：按条目判规则，同规则合并证据
    fcc_items = by_src.get("fcc_covered", [])
    if fcc_items:
        bucket = {}
        for it in fcc_items:
            for rid in fcc_rules(it):
                bucket.setdefault(rid, []).append(it)
        for rid, ev in bucket.items():
            kinds = sorted({x.get("kind", "") for x in ev})
            add(rid, ev, "涵盖清单在册条目：" + "、".join(kinds), "、".join(kinds))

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
    for h in hits:
        print("  %-20s %s%s 分 %s  证据 %d 条" % (h["rule"], h["country"], h["dim"], h["severity"], h["n_evidence"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
