# -*- coding: utf-8 -*-
"""第五步 重算：全量重算一百九十关境，不走增量。

聚合（执行书 2.6 与 scoring_config）
  S_d = M + 0.30*(100-M)*(1-∏(1-s_i/100))   i 取该维全部信号
  E_c = Σ w_d * clip(S_d, 0, 100)           六维齐全才算数
  E   = Σ Ex_c * E_c / Σ Ex_c               出口额加权，等额数据接入后启用

信号有两路，同一维内一起聚合：
  规则命中分（来自 compiled.json，按条目判规则）
  指标折算分（来自 indicators.json，观测值按切点落五档锚点）
指标折算用五档锚点 20/40/60/78/90，与五档风险带一致；切点取自 scoring_config 的 cut 字段。
缺维不补零、不推估（执行书 9.6）：该维置空，关境综合置空，进待精算队列。
"""

import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
CST = timezone(timedelta(hours=8))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402
DIMS = ["D1", "D2", "D3", "D4", "D5", "D6"]

# 指标切点与方向。higher 为真表示值越高越险，为假表示越低越险。
IND_SPEC = {
    "T-01": {"higher": True, "cuts": [3, 6, 10, 15]},
    "G-04": {"higher": False, "cuts": [-1.5, -0.8, 0, 0.8]},
    "C-02": {"higher": False, "cuts": [30, 45, 60, 75]},
    "F-02": {"higher": False, "cuts": [30, 40, 55, 70]},
    # L-01 切点必须与 data/scoring_config.json 的 L-01 cut 一字不差（2.2/2.6/3.0/3.5）。
    # 原代码写的是 2/2.6/3.2/3.8，与配置和执行书不一致：3.6-3.8 区间凭空记 40 分、
    # 3.0-3.2 区间记 60 分，D4（物流）整体被顶高。docs 改了这里不跟着改就会重现。
    "L-01": {"higher": False, "cuts": [2.2, 2.6, 3.0, 3.5]},
    "L-02": {"higher": False, "cuts": [10, 25, 45, 70]},
    "T-04": {"higher": True, "cuts": [20, 40, 60, 80]},
    # F-03 暂不列入：预提税率是成本项不是障碍项，全球集中在 15 至 30，
    # 按书里 5/10/15/25 的切点，德国 25 记 78 分、美国 30 记 90 分，
    # 叠上最高项定底的聚合规则会把发达国家 D6 整体顶高，与直觉相反。
    # 数据已入库备查，等口径明确后再定是否以税负成本口径单列。
}
# 直接取值型：观测值本身已是 0-100 风险分
IND_RAW = {"E-02"}
# 命中即满分型：观测值为计数，大于零记一百，为零记零
# G-02 暂不列入：实体清单条目数衡量的是该国被美国制裁的实体数量，属对美摩擦度，
# 不等于进入该国市场的管制风险。德国 27 条、阿联酋 209 条同样记满分会失真。
# 数据已入库备查，等 D2 有第三项指标后再定是否以摩擦度口径单列。
IND_HIT = set()
ANCH = [20, 40, 60, 78, 90]

# ── 口径 v5.02（2026-12-25 修正） ──
# 1) 母国出口义务不再逐维计入目的地：中国出口侧九维规则只构成「母国指数」，
#    在综合分上按 15% 混合，六维永远只显示目的地口径。
#    依据：出口管制法、两用物项条例、数据出境、反外国制裁法等义务对注册在中国的
#    出口主体恒成立，但它们不是目的国市场准入条件，不能把中国 44 条法规复制到 191 关境。
# 2) 点名实体与品类禁令（OFAC SDN、BIS 实体清单、FCC 路由器/无人机禁令、NDAA §889）
#    属个案触发项，未指定企业时按「机制存在」封顶 70 计，企业页命中后顶格。
HOME_IDS = {
    "CN-EXP-CTRL", "CN-EXP-LAW", "CN-DUAL-REG", "CN-DUAL-LIST", "CN-TECH-IMP",
    "CN-CRYPTO", "CN-DATA-SEC", "CN-DATA-EXP", "CN-DATA-FLOW",
    "CN-ANTI-SANCTION", "CN-UNRELIABLE", "CN-BLOCKING", "CN-FOREIGN-REL",
}
COND_CAP = 70
HOME_MIX = 0.15



def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def agg(sev):
    """溢出聚合：最高项定底，其余按 1-∏(1-s/100) 抬高"""
    if not sev:
        return None
    v = sorted(sev, reverse=True)
    m = v[0]
    prod = 1.0
    for s in v[1:]:
        prod *= (1 - s / 100.0)
    return round(m + 0.30 * (100 - m) * (1 - prod), 1)


def ind_score(iid, v):
    if v is None:
        return None
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    if iid in IND_RAW:
        return round(v, 1)
    if iid in IND_HIT:
        return 100.0 if v > 0 else 0.0
    s = IND_SPEC.get(iid)
    if not s:
        return None
    idx = 0
    for c in s["cuts"]:
        if (v > c) if s["higher"] else (v < c):
            idx += 1
    return float(ANCH[min(idx, len(ANCH) - 1)])


EU_MEMBERS = ["匈牙利", "罗马尼亚", "意大利", "波兰", "希腊", "捷克", "西班牙", "葡萄牙",
              "比利时", "德国", "荷兰", "奥地利", "爱尔兰", "法国", "瑞典", "芬兰",
              "丹麦", "保加利亚", "克罗地亚", "立陶宛", "爱沙尼亚", "斯洛文尼亚",
              "拉脱维亚", "卢森堡", "马耳他", "斯洛伐克"]
EEA_EXTRA = ["挪威", "冰岛", "列支敦士登"]


def auto_scope(rule, all_countries):
    """自动入库规则适用的关境：欧盟法挂全部成员国与 EEA，其余挂本国。

    与 pipeline/auto_ingest.py 的 scope_of 同一口径，两处必须同步改。
    """
    if (rule.get("jur") or "") == "EU":
        return [c for c in EU_MEMBERS + EEA_EXTRA if c in all_countries]
    cn = rule.get("country")
    return [cn] if cn and cn in all_countries else []


def band_of(score, bands):
    if score is None:
        return None
    for b in bands:
        if b["lo"] <= score <= b["hi"]:
            return {"name": b["name"], "color": b["color"]}
    return None


def main():
    # BS_NOIND=1 只跑规则层，用于对照指标层的抬升幅度，不写正式快照
    noind = os.environ.get("BS_NOIND") == "1"
    if noind:
        IND_SPEC.clear()
        IND_RAW.clear()
        IND_HIT.clear()
    days = pipe_day.days_upto(RAW)
    if not days:
        return 1
    day = days[-1]
    comp = load(RAW / day / "compiled.json")
    countries = load(ROOT / "data" / "countries.json")
    cfg = load(ROOT / "data" / "scoring_config.json")
    ind = load(ROOT / "data" / "indicators.json")
    w = cfg["weights"]
    bands = cfg["bands"]

    ind_meta = ind.get("indicators", {})
    ind_vals = ind.get("values", {})

    # 生效日门控（执行书口径补丁）：未到施行日的规则记「待生效」，不进当期计分，
    # 管道每天跑，一到施行日自动转为有效并开始计分。
    meta = load(ROOT / "data" / "rules_meta.json")
    rules_meta = {r["id"]: r for r in meta["rules"]}
    # WTO 通报规则（compile_eping 产出）并入手工规则库：命中、生效日门控、待生效展示走同一套逻辑。
    # 通报不是平台手写的规则，规则对象带 severity_rubric 与 from_rule，逐条可回溯到通报原文。
    ep_store_p = ROOT / "data" / "eping_rules.json"
    ep_store_count = len(load(ep_store_p).get("rules", [])) if ep_store_p.exists() else 0
    ep = RAW / day / "eping_compiled.json"
    ep_data = load(ep) if ep.exists() else {"rules": [], "hits": []}
    if ep.exists():
        for r in ep_data.get("rules", []):
            rules_meta[r["id"]] = r
        comp["hits"] = list(comp.get("hits", [])) + list(ep_data.get("hits", []))
    # 美国联邦公报多维日更（BIS/FCC/CPSC/CBP/USTR/DOE）：同构规则，同样进分。
    # 只挂美国目的地——这些是美国国内法，只约束进入美国的产品，不往别国叠。
    fr = ROOT / "data" / "fedreg_rules.json"
    fr_data = load(fr) if fr.exists() else {"rules": []}
    if fr.exists():
        sup = {r["supersedes"] for r in fr_data.get("rules", []) if r.get("supersedes")}
        if sup:
            comp["hits"] = [h for h in comp["hits"] if h["rule"] not in sup]
        for r in fr_data.get("rules", []):
            rules_meta[r["id"]] = r
            comp["hits"].append({
                "rule": r["id"], "name": r.get("name", ""), "dim": r.get("dim", "D1"),
                "severity": r.get("severity") or 0,
                "action": r.get("action", "tech_reg"),
                "kind": "fedreg", "family": r.get("family"),
                "basis": r.get("basis", ""),
                "scope_countries": r.get("scope_countries") or ["美国"],
                "n_scope": 1, "jur": r.get("jur", "US"), "country": "美国",
            "source": r.get("source"), "evidence": [],
        })
    # 通用官报自动条目化（auto_ingest.py）：跨日累积规则库 + 当日命中，
    # 与静态 rules_meta 同构，施行日门控与同族去重走同一套逻辑。
    # 这样各官报新法无需人工成批补录即可自动进入评分数据库。
    au = ROOT / "data" / "auto_rules.json"
    auto_rules = []
    if au.exists():
        a = load(au)
        auto_rules = a.get("rules", [])
        for r in auto_rules:
            rules_meta[r["id"]] = r
    ac = RAW / day / "auto_compiled.json"
    if ac.exists():
        comp["hits"] = list(comp.get("hits", [])) + list(load(ac).get("hits", []))
    # 累积库里的自动规则必须天天参与命中，不能只在入库当天算一次。
    # 原实现只吃当日 auto_compiled.json，而那份文件的 hits 只由「当天新抓到的规则」生成，
    # 于是同一条官报法规第二天起命中归零、关境分数隔日回跳（2026-12-28 欧盟反倾销 29 国命中丢失即此）。
    # 这里按累积库全量展开，与 fedreg 同口径；生效日门控仍统一走下面的三档判定。
    all_c = [x["country"] for t in ("A", "B") for x in countries.get(t, [])]
    seen_hit = {(h.get("rule"), c) for h in comp["hits"] for c in (h.get("scope_countries") or [h.get("country")])}
    for r in auto_rules:
        sc = auto_scope(r, all_c)
        if not sc:
            continue
        rid = r.get("id")
        if any((rid, c) in seen_hit for c in sc):
            continue
        comp["hits"].append({
            "rule": rid, "name": r.get("name", ""), "jur": r.get("jur"),
            "country": r.get("country"), "dim": r.get("dim", "D1"),
            "action": r.get("action", "tech_reg"), "severity": r.get("severity") or 0,
            "family": r.get("family"), "basis": r.get("basis", ""),
            "source": r.get("source"), "scope_countries": sc, "n_scope": len(sc),
            "kind": "auto-ingest", "evidence": [],
        })
        for c in sc:
            seen_hit.add((rid, c))
    hits_active, hits_future = [], []
    for h in comp["hits"]:
        r = rules_meta.get(h["rule"]) or {}
        ef = str(r.get("effective_from") or "")[:10]
        st = (r.get("status") or "").strip().lower()
        # 门控三档：
        #   ① 有明确施行日且未到 → 待生效，不计分；
        #   ② 没有施行日、但官方文件本身是征求意见稿/拟议规则（status=not-yet）→ 不计分；
        #   ③ 已公布最终规则、官方页未载施行日 → 照旧计分，展示标「生效日待公布」。
        if ef and ef > day:
            hits_future.append(h)
        elif not ef and st in ("not-yet", "proposed"):
            hits_future.append(h)
        else:
            hits_active.append(h)

    # 母国口径（v5.02）：中国出口侧规则不再逐维挂到每个关境，改为独立指数，
    # 只在综合分上按 HOME_MIX 混合。BS_NO_HOME=1 可关掉看纯目的地口径。
    home_stack = os.environ.get("BS_NO_HOME") != "1"
    HOME_JUR = "CN"
    home_hits = []
    home_dims = {}
    if home_stack:
        fam_sev = {}
        for r in meta["rules"]:
            if r.get("jur") != HOME_JUR or r.get("id") not in HOME_IDS:
                continue
            ef = str(r.get("effective_from") or "")[:10]
            if ef and ef > day:
                continue
            home_hits.append({
                "rule": r["id"], "name": r["name"], "dim": r["dim"],
                "severity": r["severity"], "action": r.get("action", ""),
                "kind": r.get("action", ""), "family": r.get("family"),
                "basis": r.get("basis", ""), "jur": HOME_JUR,
                "country": r.get("country", "中国"), "home": True,
                "scope_countries": None, "n_scope": 1,
                "evidence": [{"url": r.get("source", "")}] if r.get("source") else [],
            })
            f = r.get("family") or r["id"]
            fam_sev[f] = max(fam_sev.get(f, 0), r["severity"])
        by_dim = {}
        for r in meta["rules"]:
            if r.get("jur") != HOME_JUR or r.get("id") not in HOME_IDS:
                continue
            ef = str(r.get("effective_from") or "")[:10]
            if ef and ef > day:
                continue
            f = r.get("family") or r["id"]
            by_dim.setdefault(r["dim"], {})[f] = max(
                by_dim.setdefault(r["dim"], {}).get(f, 0), r["severity"])
        for d, fam in by_dim.items():
            home_dims[d] = agg(list(fam.values()))
    wsum_home = sum(w[d] for d in home_dims) or 1
    home_index = round(sum(w[d] * home_dims[d] for d in home_dims) / wsum_home, 1) if home_dims else None

    hit_by_country = {}
    for h in hits_active:
        rid = h["rule"]
        if rid in HOME_IDS and h.get("country") != "中国":
            continue
        r = rules_meta.get(rid) or {}
        cond = r.get("action") in ("ban", "sanctions") and (r.get("severity") or 0) >= 85
        if cond:
            h = dict(h)
            h["severity_full"] = h["severity"]
            h["severity"] = min(h["severity"], COND_CAP)
            h["cond"] = True
        targets = h.get("scope_countries") or [h.get("country")]
        for c in targets:
            if not c:
                continue
            # 中国出口侧规则只在中国本国口径里作为目的地规则出现，
            # 对其他关境只通过母国指数混合，不能再当成目的国义务挂一遍
            if rid in HOME_IDS and c != "中国":
                continue
            bucket = hit_by_country.setdefault(c, [])
            if any(x["rule"] == h["rule"] for x in bucket):
                continue
            bucket.append(h)

    rows, pending = [], []
    for tier in ("A", "B"):
        for c in countries[tier]:
            name = c["country"]
            hs = list(hit_by_country.get(name, []))
            if home_stack and name != "中国":
                hs = hs + home_hits
            cv = ind_vals.get(name, {})
            dims, hit_ids = {}, []
            rules_used, inds_used = {}, {}

            for d in DIMS:
                # 同族规则（同一部法规拆出的标志、检验、登记、罚则）只取族内最高一条计分，
                # 其余仍进 hits 供逐条展示，避免同一项义务被重复抬高维度底分。无 family 的按单条计。
                fam_best = {}
                for h in hs:
                    if h["dim"] != d:
                        continue
                    if h.get("home") and name != "中国":
                        continue
                    f = h.get("family") or h["rule"]
                    if f not in fam_best or h["severity"] > fam_best[f]:
                        fam_best[f] = h["severity"]
                signals = list(fam_best.values())
                rules_used[d] = [h["rule"] for h in hs if h["dim"] == d and not h.get("home")]
                inds_used[d] = []
                for iid, iv in cv.items():
                    m = ind_meta.get(iid)
                    if not m or m.get("dim") != d:
                        continue
                    s = ind_score(iid, iv)
                    if s is None:
                        continue
                    signals.append(s)
                    inds_used[d].append({"id": iid, "raw": iv, "score": s,
                                         "proxy": bool(m.get("proxy"))})
                dims[d] = agg(signals)

            for h in hs:
                hit_ids.append({"rule": h["rule"], "name": h["name"], "severity": h["severity"],
                                "action": h["action"],
                                "kind": h.get("kind", ""),
                                "basis": h.get("basis", ""),
                                "n_scope": h.get("n_scope", 1),
                                "home": bool(h.get("home")),
                                "cond": bool(h.get("cond")),
                                "severity_full": h.get("severity_full"),
                                "url": h.get("source") or (h["evidence"][0]["url"] if h["evidence"] else "")})

            missing = [d for d in DIMS if dims[d] is None]
            if missing:
                pending.append({"country": name, "tier": tier, "dims": missing,
                                "reason": "该维既无规则命中也无指标观测值"})
            dest = None
            if not missing:
                dest = round(sum(w[d] * min(100.0, max(0.0, dims[d])) for d in DIMS), 1)
            total = dest
            if dest is not None and name != "中国" and home_index is not None and home_stack:
                total = round((1 - HOME_MIX) * dest + HOME_MIX * home_index, 1)
            got = [d for d in DIMS if dims[d] is not None]
            partial = None
            if got and missing:
                wsum = sum(w[d] for d in got)
                partial = round(sum(w[d] * dims[d] for d in got) / wsum, 1)
            local_n = len({h["rule"] for h in hs if not h.get("home") and h.get("country") == name})
            rows.append({
                "country": name,
                "tier": tier,
                "dims": dims,
                "score": total,
                "score_dest": dest,
                "home_index": None if name == "中国" else home_index,
                "home_mix": 0 if name == "中国" else HOME_MIX,
                "partial_score": partial,
                "band": band_of(total, bands),
                "hits": hit_ids,
                "rules_used": rules_used,
                "indicators_used": inds_used,
                "basis_scope": "local" if local_n else "reference",
                "local_rules": local_n,
                "coverage": {"target": c.get("coverage_target"), "actual": len(got), "dims_filled": got},
            })

    scored = [r for r in rows if r["score"] is not None]
    g = None if not scored else round(sum(r["score"] for r in scored) / len(scored), 1)
    future_rules = {}
    for h in hits_future:
        r = rules_meta.get(h["rule"]) or {}
        future_rules.setdefault(h["rule"], {
            "rule": h["rule"], "name": h.get("name"), "jur": h.get("jur"),
            "dim": h.get("dim"), "severity": h.get("severity"),
            "effective_from": r.get("effective_from"),
            "scope": h.get("scope_countries") or [h.get("country")],
        })

    out = {
        "day": day,
        "future_rules": sorted(future_rules.values(), key=lambda x: x["effective_from"] or ""),
        "rule_version": meta.get("version") or comp["rule_version"],
        "generated_at": datetime.now(CST).strftime("%Y-%m-%dT%H:%M:%S%z"),
        "dim_weights": w,
        "home_index": home_index,
        "home_dims": home_dims,
        "home_mix": HOME_MIX,
        "home_rule_count": len(home_hits),
        "cond_cap": COND_CAP,
        "auto_rule_count": len(auto_rules) + len(fr_data.get("rules", [])) + ep_store_count,
        "auto_rule_breakdown": {
            "auto_ingest": len(auto_rules),
            "fedreg_daily": len(fr_data.get("rules", [])),
            "eping_daily": ep_store_count,
        },
        "global": {
            "score": g,
            "method": "等权，出口额权重待导入后替换",
            "n_scored": len(scored),
            "n_total": len(rows),
            "note": "六维齐全的国家或地区才计入",
        },
        "countries": rows,
        "pending": pending[:400],
        "pending_total": len(pending),
        "stats": {
            "hits": len(hits_active),
            "hits_future": len(hits_future),
            "countries_with_hits": len(hit_by_country),
            "dim_filled": sum(1 for r in rows for d in DIMS if r["dims"][d] is not None),
        },
    }
    (RAW / day / "scores.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")

    print("重算：%d 关境，规则命中 %d 国，六维齐全 %d，待精算 %d，全球综合 %s" % (
        len(rows), len(hit_by_country), len(scored), out["pending_total"], g))
    for nm in ["美国", "中国", "印度", "越南", "德国", "墨西哥"]:
        r = next((x for x in rows if x["country"] == nm), None)
        if r:
            print("  %s  D1=%s D2=%s D3=%s D4=%s D5=%s D6=%s 综合=%s" % (
                nm, r["dims"]["D1"], r["dims"]["D2"], r["dims"]["D3"],
                r["dims"]["D4"], r["dims"]["D5"], r["dims"]["D6"], r["score"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
