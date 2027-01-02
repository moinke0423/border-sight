# -*- coding: utf-8 -*-
"""年度指标导入：BIS 实体清单条目数（G-02）。

源：美国商务部国际贸易管理局的可下载综合筛查表（Consolidated Screening List），
字段 source 为 Entity List (EL) - Bureau of Industry and Security 的行计为实体清单条目。
国别取自 addresses 各段末尾的两位国家代码；同一实体多地址只计一次。
国别代码不在映射表内的计入未识别，不猜测。
"""

import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
CSV = ROOT / "data" / "annual" / "csl_consolidated.csv"
IND = ROOT / "data" / "indicators.json"

ISO2 = {
    "AF": "AFG", "AL": "ALB", "DZ": "DZA", "AD": "AND", "AO": "AGO", "AR": "ARG", "AM": "ARM",
    "AU": "AUS", "AT": "AUT", "AZ": "AZE", "BS": "BHS", "BH": "BHR", "BD": "BGD", "BB": "BRB",
    "BY": "BLR", "BE": "BEL", "BZ": "BLZ", "BJ": "BEN", "BT": "BTN", "BO": "BOL", "BA": "BIH",
    "BW": "BWA", "BR": "BRA", "BN": "BRN", "BG": "BGR", "BF": "BFA", "BI": "BDI", "KH": "KHM",
    "CM": "CMR", "CA": "CAN", "CV": "CPV", "CF": "CAF", "TD": "TCD", "CL": "CHL", "CN": "CHN",
    "CO": "COL", "CG": "COG", "CD": "COD", "CR": "CRI", "CI": "CIV", "HR": "HRV", "CU": "CUB",
    "CY": "CYP", "CZ": "CZE", "DK": "DNK", "DJ": "DJI", "DO": "DOM", "EC": "ECU", "EG": "EGY",
    "SV": "SLV", "GQ": "GNQ", "ER": "ERI", "EE": "EST", "SZ": "SWZ", "ET": "ETH", "FJ": "FJI",
    "FI": "FIN", "FR": "FRA", "GA": "GAB", "GM": "GMB", "GE": "GEO", "DE": "DEU", "GH": "GHA",
    "GR": "GRC", "GT": "GTM", "GN": "GIN", "GW": "GNB", "GY": "GUY", "HT": "HTI", "HN": "HND",
    "HK": "HKG", "HU": "HUN", "IS": "ISL", "IN": "IND", "ID": "IDN", "IR": "IRN", "IQ": "IRQ",
    "IE": "IRL", "IL": "ISR", "IT": "ITA", "JM": "JAM", "JP": "JPN", "JO": "JOR", "KZ": "KAZ",
    "KE": "KEN", "KP": "PRK", "KR": "KOR", "KW": "KWT", "KG": "KGZ", "LA": "LAO", "LV": "LVA",
    "LB": "LBN", "LS": "LSO", "LR": "LBR", "LY": "LBY", "LI": "LIE", "LT": "LTU", "LU": "LUX",
    "MG": "MDG", "MW": "MWI", "MY": "MYS", "MV": "MDV", "ML": "MLI", "MT": "MLT", "MR": "MRT",
    "MU": "MUS", "MX": "MEX", "MD": "MDA", "MC": "MCO", "MN": "MNG", "ME": "MNE", "MA": "MAR",
    "MZ": "MOZ", "MM": "MMR", "NA": "NAM", "NP": "NPL", "NL": "NLD", "NZ": "NZL", "NI": "NIC",
    "NE": "NER", "NG": "NGA", "MK": "MKD", "NO": "NOR", "OM": "OMN", "PK": "PAK", "PA": "PAN",
    "PG": "PNG", "PY": "PRY", "PE": "PER", "PH": "PHL", "PL": "POL", "PT": "PRT", "QA": "QAT",
    "RO": "ROU", "RU": "RUS", "RW": "RWA", "SA": "SAU", "SN": "SEN", "RS": "SRB", "SC": "SYC",
    "SL": "SLE", "SG": "SGP", "SK": "SVK", "SI": "SVN", "SO": "SOM", "ZA": "ZAF", "SS": "SSD",
    "ES": "ESP", "LK": "LKA", "SD": "SDN", "SR": "SUR", "SE": "SWE", "CH": "CHE", "SY": "SYR",
    "TW": "TWN", "TJ": "TJK", "TZ": "TZA", "TH": "THA", "TL": "TLS", "TG": "TGO", "TT": "TTO",
    "TN": "TUN", "TR": "TUR", "TM": "TKM", "UG": "UGA", "UA": "UKR", "AE": "ARE", "GB": "GBR",
    "US": "USA", "UY": "URY", "UZ": "UZB", "VU": "VUT", "VE": "VEN", "VN": "VNM", "YE": "YEM",
    "ZM": "ZMB", "ZW": "ZWE", "PS": "PSE",
}


def country_map():
    import importlib.util
    spec = importlib.util.spec_from_file_location("ia", ROOT / "pipeline" / "import_annual.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    rev = {}
    for cn, iso in m.COUNTRY_ISO.items():
        rev.setdefault(iso, cn)
    return rev


def main():
    if not CSV.exists():
        raise SystemExit("先下载 consolidate.csv 到 data/annual/")
    rows = [r for r in csv.DictReader(open(CSV, encoding="utf-8-sig", errors="replace"))
            if r["source"].startswith("Entity List")]
    print("实体清单条目 %d" % len(rows))

    cnt, unknown = {}, 0
    for r in rows:
        codes = set()
        for part in (r.get("addresses") or "").split(";"):
            m = re.search(r",\s*([A-Z]{2})\s*$", part.strip())
            if m:
                codes.add(m.group(1))
        isos = {ISO2[c] for c in codes if c in ISO2}
        if not isos:
            unknown += 1
            continue
        for iso in isos:
            cnt[iso] = cnt.get(iso, 0) + 1

    rev = country_map()
    d = json.loads(IND.read_text(encoding="utf-8"))
    vals = d["values"]

    hit = 0
    for iso, n in cnt.items():
        cn = rev.get(iso)
        if cn and cn in vals:
            vals[cn]["G-02"] = n
            hit += 1

    d["indicators"]["G-02"] = {
        "id": "G-02", "dim": "D2", "name": "实体清单条目（条）",
        "unit": "条", "source": "BIS Entity List，经 trade.gov 综合筛查表",
        "raw": "entity_list_count", "year": 2026, "cut": "命中即 100",
        "proxy": False,
        "proxy_note": "国别取实体地址末两位代码；未识别国别 %d 条不计入，不猜测" % unknown,
    }
    d["updated"] = "2026-12-19"
    IND.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")

    print("G-02 写入 %d 个关境，未识别国别 %d 条" % (hit, unknown))
    for cn in ["中国", "俄罗斯", "中国香港", "阿联酋", "巴基斯坦", "伊朗", "土耳其", "美国", "德国"]:
        if cn in vals and "G-02" in vals[cn]:
            print("  %s %d 条" % (cn, vals[cn]["G-02"]))
    top = sorted(cnt.items(), key=lambda x: -x[1])[:8]
    print("  前列：" + "、".join("%s %d" % (rev.get(k, k), v) for k, v in top))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
