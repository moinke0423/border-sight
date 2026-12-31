# -*- coding: utf-8 -*-
"""第四步 编译：把条目按源到规则的映射折成命中表，白名单字段自动改，规则版本加一。

白名单四类：税率、生效日、失效日、清单条目。当前三个源落在清单条目一类。

FCC 清单分两种绑定，不能混：
  点名实体（华为、中兴、海能达、海康、大华、卡巴斯基）→ 组件规则与视频监控禁令
  按产地整类（路由器、无人机及关键部件）→ 类别禁令，不走组件规则
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402

RULE_OF_SOURCE = {
    "ustr301": ["US-301-L1", "US-301-L2", "US-301-L3", "US-301-L4A", "US-301-REVIEW"],
    "ofac_sdn": ["US-OFAC-SDN"],
}

# 点名实体：其生产的逻辑组件进组件规则
FCC_NAMED = ["huawei", "华为", "hisilicon", "海思", "zte", "中兴", "hytera", "海能达",
             "hikvision", "海康", "dahua", "大华", "kaspersky", "卡巴斯基"]
# 视频监控三家：进 §889(f)(3)(B) 定义的清单禁令
FCC_VIDEO = ["hytera", "海能达", "hikvision", "海康", "dahua", "大华"]

JUR_TO_COUNTRY = {"US": "美国", "EU": "欧盟", "IN": "印度", "CN": "中国", "SEA": "东南亚", "GLOBAL": "全球",
                  "JP": "日本", "KR": "韩国", "GB": "英国", "CA": "加拿大", "AU": "澳大利亚",
                  "BR": "巴西", "MX": "墨西哥", "VN": "越南", "ID": "印度尼西亚", "TH": "泰国",
                  "SA": "沙特阿拉伯", "AE": "阿联酋", "TR": "土耳其", "RU": "俄罗斯",
                  "DE": "德国", "FR": "法国", "NL": "荷兰", "PL": "波兰", "IT": "意大利", "ES": "西班牙",
                  "SE": "瑞典", "IE": "爱尔兰", "FI": "芬兰", "GR": "希腊", "AT": "奥地利",
                  "SG": "新加坡", "MY": "马来西亚", "ZA": "南非", "IL": "以色列", "EG": "埃及",
                  "NG": "尼日利亚", "KE": "肯尼亚", "CL": "智利", "PE": "秘鲁", "CO": "哥伦比亚",
                  "UA": "乌克兰", "KZ": "哈萨克斯坦", "PK": "巴基斯坦", "BD": "孟加拉国",
                  "KH": "柬埔寨", "MM": "缅甸", "QA": "卡塔尔", "MA": "摩洛哥",
                  "TZ": "坦桑尼亚", "GH": "加纳", "LK": "斯里兰卡", "HK": "中国香港",
                  "UZ": "乌兹别克斯坦", "RS": "塞尔维亚",
                  # WorkBuddy v499 第2批（2026-12-27 入库）
                  "NO": "挪威", "CH": "瑞士", "NZ": "新西兰", "BN": "文莱",
                  "MN": "蒙古", "LA": "老挝", "BH": "巴林", "OM": "阿曼",
                  "ET": "埃塞俄比亚", "UY": "乌拉圭",
                  # 包 WB3 存量法（2026-12-28 入库）
                  "AR": "阿根廷", "AO": "安哥拉", "JO": "约旦", "NP": "尼泊尔",
                  "IQ": "伊拉克", "CI": "科特迪瓦", "GT": "危地马拉", "DO": "多米尼加"}

# 包 A：单国法域，规则挂在各国本国强制准入上，恒对该国生效
PACK_A_SINGLE = ["US", "IN", "CN", "JP", "KR", "GB", "CA", "AU", "BR", "MX", "VN", "ID", "TH", "SA", "AE", "TR", "RU",
                   # 包 W：2026-12-25 补的 24 个关境最小法包
                   "SG", "MY", "ZA", "IL", "EG", "NG", "KE", "CL", "PE", "CO", "UA", "KZ",
                   "PK", "BD", "KH", "MM", "QA", "MA", "TZ", "GH", "LK", "HK", "UZ", "RS",
                   # WorkBuddy v499 第2批（2026-12-27 入库）
                   "NO", "CH", "NZ", "BN", "MN", "LA", "BH", "OM", "ET", "UY",
                   # 包 WB3 存量法（2026-12-28 入库）
                   "AR", "AO", "JO", "NP", "IQ", "CI", "GT", "DO"]

# 包 E：欧盟六成员国本地法，在欧盟层面规则之上叠加本国 EPR 义务，只对该国生效。
# 六国不在 EU 基线之外另设关境，欧盟层面规则仍按 EU_MEMBERS 展开。
PACK_E_SINGLE = ["DE", "FR", "NL", "PL", "IT", "ES"]

# 包 H：欧盟其余 11 国本地法，口径同包 E，只对本国关境叠加。首批仅瑞典两条有官方逐条来源。
PACK_H_SINGLE = ["SE", "IE", "FI", "GR", "AT"]

# 法规存在性规则：只要该法域有这部法规，对进入该法域的全部商品恒生效，不依赖条目源命中。
# 清单型规则（301 各项、232、SDN、FCC 清单、Entity List、UFLPA、AD/CVD）仍走条目源。
EU_MEMBERS = ["匈牙利", "罗马尼亚", "意大利", "波兰", "希腊", "捷克", "西班牙", "葡萄牙",
              "比利时", "德国", "荷兰", "奥地利", "爱尔兰", "法国", "瑞典", "芬兰",
              "丹麦", "保加利亚", "克罗地亚", "立陶宛", "爱沙尼亚", "斯洛文尼亚",
              "拉脱维亚", "卢森堡", "马耳他", "斯洛伐克"]
EEA_EXTRA = ["挪威", "冰岛", "列支敦士登"]
SEA_MEMBERS = ["文莱", "柬埔寨", "印度尼西亚", "老挝", "马来西亚", "缅甸",
               "新加坡", "泰国", "越南"]
BASELINE = {
    "US": ["US-FCC-15", "US-DG-UN383", "US-LOWVALUE", "US-IOR", "US-IP-337", "US-TAR-MFN"],
    "EU": ["EU-RED", "EU-PPWR", "EU-GPSR", "EU-BATT-REG", "EU-AI-ACT", "EU-GDPR", "EU-CBAM", "EU-TARIC"],
    "IN": ["IN-BIS", "IN-DGFT", "IN-SCOMET", "IN-TARIFF"],
    "SEA": ["SEA-CUSTOMS"],
    "GLOBAL": ["GLOBAL-INCOTERM"],
    "CN": ["CN-EXP-CTRL"],
}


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
    days = pipe_day.days_upto(RAW)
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
            "basis": r.get("basis", ""),
            "source": r.get("source", ""),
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

    # 法规存在性规则：按法域展开到关境，不受条目源命中限制
    all_countries = [x["country"] for t in ("A", "B") for x in load(ROOT / "data" / "countries.json")[t]]
    scope = {
        "US": ["美国"],
        "EU": EU_MEMBERS + EEA_EXTRA,
        "IN": ["印度"],
        "SEA": SEA_MEMBERS,
        "GLOBAL": all_countries,
        "CN": all_countries,
    }
    base_n = 0
    for jur, rids in BASELINE.items():
        targets = [n for n in scope[jur] if n in set(all_countries)]
        for rid in rids:
            r = rules.get(rid)
            if not r or not targets:
                continue
            hits.append({
                "rule": rid,
                "name": r["name"],
                "jur": r["jur"],
                "country": JUR_TO_COUNTRY.get(r["jur"], r["jur"]),
                "dim": r["dim"],
                "action": r["action"],
                "severity": r["severity"],
                "condition": "法域法规恒生效",
                "field": "法规基线",
                "kind": "法规存在性",
                "basis": r.get("basis", ""),
                "source": r.get("source", ""),
                "scope_countries": targets,
                "n_scope": len(targets),
                "evidence": [],
                "n_evidence": 0,
            })
            base_n += 1

    # 包 A 与包 E：单国法域规则，法规存在性展开到该国单一关境
    allset = set(all_countries)
    cond_of = {"A": "本国强制准入恒生效", "E": "成员国 EPR 义务恒生效", "H": "成员国 EPR 义务恒生效"}
    for jur in PACK_A_SINGLE + PACK_E_SINGLE + PACK_H_SINGLE:
        cn = JUR_TO_COUNTRY[jur]
        if cn not in allset:
            continue
        for rid, r in rules.items():
            if r.get("jur") != jur or r.get("pack") not in ("A", "E", "H") or not r.get("severity"):
                continue
            hits.append({
                "rule": rid,
                "name": r["name"],
                "jur": r["jur"],
                "country": cn,
                "dim": r["dim"],
                "action": r["action"],
                "severity": r["severity"],
                "condition": cond_of[r["pack"]],
                "field": "法规基线",
                "kind": "法规存在性",
                "basis": r.get("basis", ""),
                "source": r.get("source", ""),
                "scope_countries": [cn],
                "n_scope": 1,
                "family": r.get("family", ""),
                "evidence": [],
                "n_evidence": 0,
            })
            base_n += 1

    # 版本号只在「进分的规则集合变了」时才递增：证据每天在变，按证据数递增会让版本
    # 同日补跑一次涨一位（2026-12-31 一天从 1.23 涨到 1.27），版本号随之失去意义。
    prev_ids = set()
    for d in days[:-1][::-1]:
        p = RAW / d / "compiled.json"
        if p.exists():
            try:
                prev_ids = {h.get("rule") for h in json.loads(p.read_text(encoding="utf-8")).get("hits", [])}
            except Exception:
                prev_ids = set()
            break
    cur_ids = {h.get("rule") for h in hits}
    # 同一天已经因集合变化递增过一次，就不再重复递增，否则补跑几次涨几位。
    already = meta.get("version_day") == day
    set_changed = bool(prev_ids) and cur_ids != prev_ids and not already
    out = {
        "day": day,
        "rule_version_base": base,
        "rule_version": new_ver if set_changed else base,
        "hits": hits,
        "baseline_rules": base_n,
        "changed_params": changed,
        "rules_entering": sorted(cur_ids - prev_ids)[:40],
        "rules_leaving": sorted(prev_ids - cur_ids)[:40],
        "note": "白名单自动改；schema 不过转人工，不进快照",
    }
    (RAW / day / "compiled.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")

    # 版本号单一来源：参数真改了就写回规则库版本，否则 changelog 升到 1.24、
    # rules_meta 仍停在 1.23，快照与库对不上（2026-12-31 修正）。
    if out["rule_version"] != base:
        meta["version"] = out["rule_version"]
        meta["version_day"] = day
        meta["version_note"] = "由 compile.py 于 %s 按参数改动递增，本文件为唯一版本来源" % day
        raw = (ROOT / "data" / "rules_meta.json").read_text(encoding="utf-8")
        ind = 2 if "\n  " in raw[:200] else None
        (ROOT / "data" / "rules_meta.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=ind,
                       **({} if ind else {"separators": (",", ":")})), encoding="utf-8")
        print("规则库版本写回 %s" % meta["version"])

    print("编译：命中规则 %d 条，规则版本 %s" % (len(hits), out["rule_version"]))
    for h in hits:
        print("  %-20s %s%s 分 %s  证据 %d 条" % (h["rule"], h["country"], h["dim"], h["severity"], h["n_evidence"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())


