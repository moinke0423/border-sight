# -*- coding: utf-8 -*-
"""采集覆盖表：把 191 个关境与「日更源 / 本地法包」对齐，产出 data/coverage.json。

口径
  日更源：sources.yaml 里 frequency=daily 且 jur 命中该国（欧盟成员同时吃 jur=EU 的源）
  法包  ：rules_meta.json 里 jur 命中该国的规则条数（欧盟成员同时吃 EU 规则）
  mode  ：日更+法包 / 仅日更 / 仅法包 / 空缺
GLOBAL 源（WTO、WCO、世界银行）单独计数，不摊到单国。
"""

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
DATA = ROOT / "data"
CST = timezone(timedelta(hours=8))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402

A2 = {
    "USA": "US", "CHN": "CN", "DEU": "DE", "FRA": "FR", "JPN": "JP", "GBR": "GB",
    "KOR": "KR", "VNM": "VN", "POL": "PL", "ITA": "IT", "ESP": "ES", "CAN": "CA",
    "NLD": "NL", "BRA": "BR", "AUS": "AU", "IDN": "ID", "THA": "TH", "SAU": "SA",
    "IND": "IN", "MEX": "MX", "TUR": "TR", "RUS": "RU", "ARE": "AE", "SWE": "SE",
    "IRL": "IE", "FIN": "FI", "AUT": "AT", "GRC": "GR", "BEL": "BE", "DNK": "DK",
    "CZE": "CZ", "PRT": "PT", "HUN": "HU", "ROU": "RO", "BGR": "BG", "HRV": "HR",
    "SVK": "SK", "SVN": "SI", "LTU": "LT", "LVA": "LV", "EST": "EE", "LUX": "LU",
    "CYP": "CY", "MLT": "MT", "NOR": "NO", "CHE": "CH", "ISL": "IS", "LIE": "LI",
    "NZL": "NZ", "SGP": "SG", "MYS": "MY", "PHL": "PH", "PAK": "PK", "BGD": "BD",
    "LKA": "LK", "NPL": "NP", "KHM": "KH", "LAO": "LA", "MMR": "MM", "MNG": "MN",
    "KAZ": "KZ", "UZB": "UZ", "KGZ": "KG", "TJK": "TJ", "TKM": "TM", "AZE": "AZ",
    "ARM": "AM", "GEO": "GE", "UKR": "UA", "BLR": "BY", "MDA": "MD", "SRB": "RS",
    "BIH": "BA", "MKD": "MK", "ALB": "AL", "MNE": "ME", "XKX": "XK", "TWN": "TW",
    "HKG": "HK", "MAC": "MO", "ZAF": "ZA", "EGY": "EG", "NGA": "NG", "KEN": "KE",
    "ETH": "ET", "GHA": "GH", "TZA": "TZ", "UGA": "UG", "MAR": "MA", "DZA": "DZ",
    "TUN": "TN", "LBY": "LY", "SDN": "SD", "SEN": "SN", "CIV": "CI", "CMR": "CM",
    "AGO": "AO", "MOZ": "MZ", "ZMB": "ZM", "ZWE": "ZW", "BWA": "BW", "NAM": "NA",
    "MUS": "MU", "MDG": "MG", "RWA": "RW", "SOM": "SO", "TCD": "TD", "NER": "NE",
    "MLI": "ML", "BFA": "BF", "BEN": "BJ", "TGO": "TG", "GAB": "GA", "COG": "CG",
    "COD": "CD", "GIN": "GN", "SLE": "SL", "LBR": "LR", "MRT": "MR", "GMB": "GM",
    "GNB": "GW", "CPV": "CV", "STP": "ST", "GNQ": "GQ", "ERI": "ER", "DJI": "DJ",
    "SSD": "SS", "BWA_": "BW", "LSO": "LS", "SWZ": "SZ", "MWI": "MW", "BDI": "BI",
    "COM": "KM", "SYC": "SC", "ARG": "AR", "BRA_": "BR", "CHL": "CL", "COL": "CO",
    "PER": "PE", "VEN": "VE", "ECU": "EC", "BOL": "BO", "PRY": "PY", "URY": "UY",
    "GUY": "GY", "SUR": "SR", "TTO": "TT", "JAM": "JM", "DOM": "DO", "HTI": "HT",
    "CUB": "CU", "GTM": "GT", "HND": "HN", "SLV": "SV", "NIC": "NI", "CRI": "CR",
    "PAN": "PA", "BLZ": "BZ", "BRB": "BB", "BHS": "BS", "ATG": "AG", "GRD": "GD",
    "KNA": "KN", "VCT": "VC", "LCA": "LC", "DMA": "DM", "TCA": "TC", "CYM": "KY",
    "BMU": "BM", "VGB": "VG", "MSR": "MS", "AIA": "AI", "ABW": "AW", "CUW": "CW",
    "SXM": "SX", "BES": "BQ", "FJI": "FJ", "PNG": "PG", "WSM": "WS", "TON": "TO",
    "VUT": "VU", "SLB": "SB", "KIR": "KI", "MHL": "MH", "FSM": "FM", "PLW": "PW",
    "NRU": "NR", "TUV": "TV", "COK": "CK", "NIU": "NU", "PYF": "PF", "NCL": "NC",
    "WLF": "WF", "ASM": "AS", "GUM": "GU", "MNP": "MP", "PRI": "PR", "VIR": "VI",
    "ALA": "AX", "FRO": "FO", "GRL": "GL", "SJM": "SJ", "IMN": "IM", "JEY": "JE",
    "GGY": "GG", "GIB": "GI", "BMU_": "BM", "MDV": "MV", "BTN": "BT", "AFG": "AF",
    "IRN": "IR", "IRQ": "IQ", "SYR": "SY", "JOR": "JO", "LBN": "LB", "ISR": "IL",
    "PSE": "PS", "KWT": "KW", "QAT": "QA", "BHR": "BH", "OMN": "OM", "YEM": "YE",
    "ARE_": "AE",
    # 2027-01-02 补：以下 8 国此前缺 ISO2 映射，取值落到 None，数据页编码空白、
    # 且日更源与规则统计都匹配不上（东帝汶已接日更源却显示空缺）。
    "TLS": "TL", "CAF": "CF", "SMR": "SM", "AND": "AD", "MCO": "MC",
    "BRN": "BN", "PRK": "KP", "VAT": "VA",
}

EU27 = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU",
        "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def main():
    import sys
    sys.path.insert(0, str(ROOT / "pipeline"))
    import fetch as F

    countries = load(DATA / "countries.json")
    iso = load(DATA / "iso_map.json")
    meta = load(DATA / "rules_meta.json")
    srcs = F.load_sources()

    days = pipe_day.days_upto(RAW)
    day = days[-1] if days else None

    def last_fetch(sid):
        if not day:
            return None
        m = RAW / day / ("%s.meta.json" % sid)
        if not m.exists():
            return None
        try:
            return json.loads(m.read_text(encoding="utf-8")).get("fetched_at")
        except Exception:
            return None

    daily = [s for s in srcs if s.get("frequency") == "daily" and s.get("jur") not in ("GLOBAL", None)]
    glob = [s for s in srcs if s.get("jur") == "GLOBAL"]

    by_name = {}
    for tier in ("A", "B"):
        for c in countries[tier]:
            by_name[c["country"]] = {
                "country": c["country"],
                "tier": tier,
                "iso3": iso.get(c["country"]),
                "coverage_target": c.get("coverage_target"),
            }

    rule_n = {}
    for r in meta["rules"]:
        rule_n[r.get("jur")] = rule_n.get(r.get("jur"), 0) + 1

    # 联邦公报（BIS/FCC/CPSC/CBP/USTR/DOE）先读：它取代的 ePing 条目要从 ePing 计数里扣掉，
    # 口径与首页 rules_index()（= boot["n_rules"]）保持一致，否则两个页面的总数会差几条。
    fr_rules_n = 0
    fr_r = []
    fr_p = DATA / "fedreg_rules.json"
    if fr_p.exists():
        try:
            fr_r = json.loads(fr_p.read_text(encoding="utf-8")).get("rules", [])
        except Exception:
            fr_r = []
    sup = {x.get("supersedes") for x in fr_r if x.get("supersedes")}

    # ePing 通报规则同样是规则、同样按关境计分。数据页若只数手写规则，
    # 「规则 404 条」就会和首页「最近生效」列表里的条数对不上，所以一并计入。
    ep_rules_n = 0
    ep_r = []
    ep_p = DATA / "eping_rules.json"
    if ep_p.exists():
        try:
            ep_r = json.loads(ep_p.read_text(encoding="utf-8")).get("rules", [])
        except Exception:
            ep_r = []
        ep_r = [x for x in ep_r if x.get("id") not in sup]
        ep_rules_n = len(ep_r)
        for r in ep_r:
            j = r.get("jur")
            if j:
                rule_n[j] = rule_n.get(j, 0) + 1

    # 美国联邦公报多维日更（BIS/FCC/CPSC/CBP/USTR/DOE）：同样是规则、同样计分，一并计入
    fr_rules_n = len(fr_r)
    for r in fr_r:
        j = r.get("jur")
        if j:
            rule_n[j] = rule_n.get(j, 0) + 1

    # WTO 通报（ePing）：这是唯一覆盖全体成员的日更源，单独统计，
    # 用于回答「每个关境每天到底有没有被检查、当天有没有新通报」。
    ep_items, ep_new, ep_meta = [], set(), {}
    if day:
        p = RAW / day / "eping.json"
        if p.exists():
            b = json.loads(p.read_text(encoding="utf-8"))
            ep_items, ep_new = b.get("items", []), set(b.get("new_ids", []))
        m = RAW / day / "eping.meta.json"
        if m.exists():
            try:
                ep_meta = json.loads(m.read_text(encoding="utf-8"))
            except Exception:
                ep_meta = {}
    # 上游最近分发日距今天几天：用来区分「今天真没发」和「上游断档」
    ep_gap = (ep_meta or {}).get("gap_days")
    members = load(DATA / "eping_members.json")["members"]
    ep_by_country = {}
    # 先把「有这个源」按成员名单铺满：没通报不等于没检查，只等于今天没新增
    for m in members:
        for cn in (m.get("countries") or ([m.get("zh")] if m.get("zh") else [])):
            ep_by_country[cn] = {"member": m.get("en"), "code": m.get("code"),
                                 "recent": 0, "today": 0, "last": None}
    for it in ep_items:
        row = next((m for m in members if (m.get("code") or "") == (it.get("member_code") or "")), None)
        if not row:
            continue
        for cn in (row.get("countries") or ([row.get("zh")] if row.get("zh") else [])):
            d = ep_by_country[cn]
            d["recent"] += 1
            if it.get("id") in ep_new:
                d["today"] += 1
            if (it.get("distributed") or "") > (d["last"] or ""):
                d["last"] = it.get("distributed")

    rows = []
    for name, base in by_name.items():
        NAME_FIX = {"中国": "CN", "中国香港": "HK", "中国澳门": "MO", "中国台湾": "TW"}
        a2 = NAME_FIX.get(name) or A2.get(base["iso3"] or "", None)
        jur_set = {a2} if a2 else set()
        if a2 in EU27:
            jur_set.add("EU")
        dsrc = [s["id"] for s in daily if s.get("jur") in jur_set]
        rnum = sum(rule_n.get(j, 0) for j in jur_set)
        newest = max([last_fetch(i) or "" for i in dsrc] or [""]) or None
        mode = ("日更+法包" if dsrc and rnum else
                "仅日更" if dsrc else
                "仅法包" if rnum else "空缺")
        ep = ep_by_country.get(name)
        rows.append({
            "country": name,
            "tier": base["tier"],
            "jur": a2 or "",
            "daily": dsrc,
            "daily_last": newest,
            "rules": rnum,
            "mode": mode,
            "eping_member": (ep or {}).get("member") or "",
            "eping_code": (ep or {}).get("code") or "",
            "eping_today": (ep or {}).get("today", 0),
            "eping_recent": (ep or {}).get("recent", 0),
            "eping_last": (ep or {}).get("last"),
            "eping_state": ("今日有新增" if (ep or {}).get("today") else
                            "上游断档 %s 天·无新通报" % ep_gap if (ep and ep_gap and ep_gap >= 3) else
                            "已检查·无新增" if ep else
                            "ePing 名单外·无此源"),
        })

    # 新通报计数：上游按批次分发（一批可空十几天），单日「今日新增」常为 0，
    # 页面改按近 30 日口径展示，取通报库全量按分发日统计，不再受 10 天回看窗限制。
    ep_new_7d = 0
    ep_new_30d = 0
    if day:
        from datetime import date, timedelta
        d0 = date(*[int(x) for x in day.split("-")])
        cut7 = (d0 - timedelta(days=6)).isoformat()
        cut30 = (d0 - timedelta(days=29)).isoformat()
        ep_new_7d = sum(1 for it in ep_items if str(it.get("distributed") or "")[:10] >= cut7)
        ep_new_30d = sum(1 for r in ep_r if str(r.get("distributed") or "")[:10] >= cut30)

    ep_stats = {}
    if day and (RAW / day / "eping_compiled.json").exists():
        try:
            ep_stats = json.loads((RAW / day / "eping_compiled.json").read_text(encoding="utf-8")).get("stats", {})
        except Exception:
            ep_stats = {}

    rows.sort(key=lambda r: ({"日更+法包": 0, "仅法包": 1, "仅日更": 2, "空缺": 3}[r["mode"]], -r["rules"], r["country"]))
    tot = {
        "countries": len(rows),
        "daily_and_pack": sum(1 for r in rows if r["mode"] == "日更+法包"),
        "pack_only": sum(1 for r in rows if r["mode"] == "仅法包"),
        "daily_only": sum(1 for r in rows if r["mode"] == "仅日更"),
        "none": sum(1 for r in rows if r["mode"] == "空缺"),
        "daily_sources": len(daily),
        "global_sources": len(glob),
        "rules": len(meta["rules"]) + ep_rules_n + fr_rules_n,
        "jurisdictions_with_rules": len(rule_n),
        "eping_members": len(ep_by_country),
        "eping_new_today": len(ep_new),
        "eping_new_7d": ep_new_7d,
        "eping_new_30d": ep_new_30d,
        "eping_items_window": len(ep_items),
        "eping_latest_distributed": ep_meta.get("latest_distributed"),
        "eping_gap_days": ep_meta.get("gap_days"),
        "eping_checked_at": ep_meta.get("fetched_at"),
        "eping_relevant": ep_stats.get("relevant", 0),
        "eping_scored": ep_stats.get("scored", 0),
        "eping_pending": ep_stats.get("pending", 0),
        "eping_evidence": ep_stats.get("evidence", 0),
        "eping_held": ep_stats.get("held", 0),
        "eping_rules_store": ep_stats.get("store_rules", 0),
    }
    out = {
        "generated_at": datetime.now(CST).strftime("%Y-%m-%dT%H:%M:%S%z"),
        "day": day,
        "sources": [{"id": s["id"], "name": s["name"], "jur": s.get("jur"),
                     "url": s["url"], "last": last_fetch(s["id"]),
                     "daily": s.get("frequency") == "daily"} for s in srcs],
        "totals": tot,
        "rows": rows,
    }
    (DATA / "coverage.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print("覆盖表：%d 个国家或地区｜日更+法包 %d｜仅法包 %d｜仅日更 %d｜空缺 %d｜日更源 %d｜规则 %d 条 / %d 法域" % (
        tot["countries"], tot["daily_and_pack"], tot["pack_only"], tot["daily_only"], tot["none"],
        tot["daily_sources"], tot["rules"], tot["jurisdictions_with_rules"]))
    print("空缺样例：", [r["country"] for r in rows if r["mode"] == "空缺"][:12])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
