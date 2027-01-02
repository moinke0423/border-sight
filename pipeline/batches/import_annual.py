# -*- coding: utf-8 -*-
"""年度表导入：把 data/annual/ 下的年度数据转成 data/indicators.json。

已接
  世界银行治理指标 WGI 2026   六个维度，估计值带 0-100 分列，189 关境
  世界银行物流绩效 LPI        总分 LP.LPI.OVRL.XQ，最新一轮
落位
  G-04 政治稳定    取 WGI pv 估计值（-2.5~2.5），原生口径
  C-02 民事司法    取 WGI rl 的 0-100 分；WJP 站不可达，先代理，标 proxy
  F-02 腐败感知    取 WGI cc 的 0-100 分；透明国际站不可达，先代理，标 proxy
  X-* 其余四项      存备用，供交叉校验
缺值为空，不填零。脚本可重复跑，按国按指标覆盖写，不动别的源已写入的值。
"""

import csv
import io
import json
import zipfile
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent.parent
ANNUAL = ROOT / "data" / "annual"
OUT = ROOT / "data" / "indicators.json"
CST = timezone(timedelta(hours=8))

COUNTRY_ISO = {
    "中国": "CHN", "印度": "IND", "缅甸": "MMR", "俄罗斯": "RUS", "越南": "VNM", "巴基斯坦": "PAK",
    "阿根廷": "ARG", "尼日利亚": "NGA", "孟加拉国": "BGD", "墨西哥": "MEX", "老挝": "LAO",
    "土耳其": "TUR", "柬埔寨": "KHM", "斯里兰卡": "LKA", "埃及": "EGY", "厄瓜多尔": "ECU",
    "哥伦比亚": "COL", "印度尼西亚": "IDN", "肯尼亚": "KEN", "南非": "ZAF", "美国": "USA",
    "加纳": "GHA", "秘鲁": "PER", "巴西": "BRA", "哈萨克斯坦": "KAZ", "泰国": "THA",
    "摩洛哥": "MAR", "以色列": "ISR", "沙特阿拉伯": "SAU", "阿联酋": "ARE", "卡塔尔": "QAT",
    "智利": "CHL", "匈牙利": "HUN", "马来西亚": "MYS", "韩国": "KOR", "罗马尼亚": "ROU",
    "意大利": "ITA", "乌拉圭": "URY", "波兰": "POL", "希腊": "GRC", "日本": "JPN",
    "捷克": "CZE", "西班牙": "ESP", "葡萄牙": "PRT", "比利时": "BEL", "德国": "DEU",
    "荷兰": "NLD", "英国": "GBR", "奥地利": "AUT", "加拿大": "CAN", "爱尔兰": "IRL",
    "法国": "FRA", "澳大利亚": "AUS", "瑞典": "SWE", "芬兰": "FIN", "瑞士": "CHE",
    "新加坡": "SGP", "丹麦": "DNK", "新西兰": "NZL", "挪威": "NOR", "中国香港": "HKG",
    "乌兹别克斯坦": "UZB", "蒙古": "MNG", "尼泊尔": "NPL", "文莱": "BRN", "约旦": "JOR",
    "阿曼": "OMN", "巴林": "BHR", "伊拉克": "IRQ", "塞尔维亚": "SRB", "保加利亚": "BGR",
    "克罗地亚": "HRV", "立陶宛": "LTU", "爱沙尼亚": "EST", "斯洛文尼亚": "SVN", "埃塞俄比亚": "ETH",
    "坦桑尼亚": "TZA", "安哥拉": "AGO", "科特迪瓦": "CIV", "危地马拉": "GTM", "多米尼加": "DOM",
    "阿富汗": "AFG", "阿尔巴尼亚": "ALB", "阿尔及利亚": "DZA", "安道尔": "AND", "亚美尼亚": "ARM",
    "阿塞拜疆": "AZE", "巴哈马": "BHS", "巴巴多斯": "BRB", "白俄罗斯": "BLR", "伯利兹": "BLZ",
    "贝宁": "BEN", "不丹": "BTN", "玻利维亚": "BOL", "波黑": "BIH", "博茨瓦纳": "BWA",
    "布基纳法索": "BFA", "布隆迪": "BDI", "佛得角": "CPV", "喀麦隆": "CMR", "中非": "CAF",
    "乍得": "TCD", "刚果(布)": "COG", "刚果(金)": "COD", "哥斯达黎加": "CRI", "古巴": "CUB",
    "吉布提": "DJI", "多米尼克": "DMA", "萨尔瓦多": "SLV", "赤道几内亚": "GNQ", "厄立特里亚": "ERI",
    "斐济": "FJI", "加蓬": "GAB", "冈比亚": "GMB", "格鲁吉亚": "GEO", "格林纳达": "GRD",
    "几内亚": "GIN", "几内亚比绍": "GNB", "圭亚那": "GUY", "海地": "HTI", "洪都拉斯": "HND",
    "冰岛": "ISL", "伊朗": "IRN", "牙买加": "JAM", "基里巴斯": "KIR", "科索沃": "XKX",
    "科威特": "KWT", "吉尔吉斯斯坦": "KGZ", "拉脱维亚": "LVA", "黎巴嫩": "LBN", "莱索托": "LSO",
    "利比里亚": "LBR", "利比亚": "LBY", "列支敦士登": "LIE", "卢森堡": "LUX", "马达加斯加": "MDG",
    "马拉维": "MWI", "马尔代夫": "MDV", "马里": "MLI", "马耳他": "MLT", "毛里塔尼亚": "MRT",
    "毛里求斯": "MUS", "密克罗尼西亚": "FSM", "摩尔多瓦": "MDA", "摩纳哥": "MCO", "黑山": "MNE",
    "莫桑比克": "MOZ", "纳米比亚": "NAM", "瑙鲁": "NRU", "尼加拉瓜": "NIC", "尼日尔": "NER",
    "朝鲜": "PRK", "北马其顿": "MKD", "帕劳": "PLW", "巴勒斯坦": "PSE", "巴拿马": "PAN",
    "巴布亚新几内亚": "PNG", "巴拉圭": "PRY", "卢旺达": "RWA", "圣基茨和尼维斯": "KNA", "圣卢西亚": "LCA",
    "圣文森特": "VCT", "萨摩亚": "WSM", "圣马力诺": "SMR", "圣多美和普林西比": "STP", "塞内加尔": "SEN",
    "塞舌尔": "SYC", "塞拉利昂": "SLE", "斯洛伐克": "SVK", "所罗门群岛": "SLB", "索马里": "SOM",
    "南苏丹": "SSD", "苏丹": "SDN", "苏里南": "SUR", "叙利亚": "SYR", "塔吉克斯坦": "TJK",
    "东帝汶": "TLS", "多哥": "TGO", "汤加": "TON", "特立尼达和多巴哥": "TTO", "突尼斯": "TUN",
    "土库曼斯坦": "TKM", "图瓦卢": "TUV", "乌干达": "UGA", "乌克兰": "UKR", "瓦努阿图": "VUT",
    "梵蒂冈": "VAT", "委内瑞拉": "VEN", "也门": "YEM", "赞比亚": "ZMB", "津巴布韦": "ZWE",
}

# sheet, 指标编号, 名称, 维度, 取哪一列, 单位, 切点说明, 是否代理
WGI_MAP = [
    ("pv", "G-04", "政治稳定与无暴力", "D2", "est", "-2.5~2.5", "越低越险，切点 -1.5/-0.8/0/0.8", False),
    ("rl", "C-02", "民事司法与执行", "D5", "score", "0-100", "越低越险，切点 30/45/60/75", True),
    ("cc", "F-02", "腐败感知", "D6", "score", "0-100", "越低越险，切点 30/40/55/70", True),
    ("ge", "X-GE", "政府效能（备用）", "D2", "score", "0-100", "备用", False),
    ("rq", "X-RQ", "监管质量（备用）", "D2", "score", "0-100", "备用", False),
    ("va", "X-VA", "话语权与问责（备用）", "D2", "score", "0-100", "备用", False),
]


def load_json(p, default):
    if Path(p).exists():
        return json.loads(Path(p).read_text(encoding="utf-8"))
    return default


def import_wgi(cur, filled):
    src = ANNUAL / "wgi-2026.xlsx"
    if not src.exists():
        print("缺 data/annual/wgi-2026.xlsx，跳过 WGI")
        return 0
    wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
    est, score = {}, {}
    for dim, code, _, _, col, _, _, _ in WGI_MAP:
        if dim not in wb.sheetnames:
            continue
        for i, row in enumerate(wb[dim].iter_rows(values_only=True)):
            if i == 0:
                continue
            try:
                iso, year = row[2], int(row[5])
                e, s = row[8], row[12]
            except (TypeError, ValueError, IndexError):
                continue
            if not iso:
                continue
            k = (iso, dim)
            if isinstance(e, (int, float)) and (k not in est or year > est[k][0]):
                est[k] = (year, float(e))
            if isinstance(s, (int, float)) and (k not in score or year > score[k][0]):
                score[k] = (year, float(s))
    wb.close()

    year_used = 0
    for dim, code, name, d, col, unit, cut, proxy in WGI_MAP:
        table = est if col == "est" else score
        n = 0
        for cn, iso in COUNTRY_ISO.items():
            got = table.get((iso, dim))
            if not got:
                continue
            cur["values"].setdefault(cn, {})[code] = round(got[1], 3)
            n += 1
            year_used = max(year_used, got[0])
        cur["indicators"][code] = {
            "id": code, "dim": d, "name": name, "unit": unit,
            "source": "World Bank WGI 2026", "raw": dim, "year": year_used if n else None,
            "cut": cut, "proxy": proxy,
            "proxy_note": ("WJP 法治指数站不可达，以 WGI 法治 0-100 分代理" if code == "C-02"
                           else ("透明国际 CPI 站不可达，以 WGI 反腐 0-100 分代理" if code == "F-02" else "")),
        }
        filled[code] = n
    return year_used


def import_lpi(cur, filled):
    z = ANNUAL / "LPI_CSV.zip"
    if not z.exists():
        print("缺 data/annual/LPI_CSV.zip，跳过 LPI")
        return None
    zf = zipfile.ZipFile(z)
    raw = zf.read("LPICSV.csv").decode("utf-8-sig", "replace")
    rows = list(csv.reader(io.StringIO(raw)))
    head = rows[0]
    years = [(j, int(y)) for j, y in enumerate(head) if y.strip().isdigit()]
    years.sort(key=lambda x: x[1], reverse=True)
    best = {}
    for r in rows[1:]:
        if len(r) < 5 or r[3] != "LP.LPI.OVRL.XQ":
            continue
        iso = r[1]
        for j, y in years:
            if j < len(r) and r[j].strip():
                try:
                    best[iso] = (y, float(r[j]))
                except ValueError:
                    pass
                break
    n = 0
    yr = None
    for cn, iso in COUNTRY_ISO.items():
        got = best.get(iso)
        if not got:
            continue
        cur["values"].setdefault(cn, {})["L-01"] = round(got[1], 2)
        n += 1
        yr = got[0] if yr is None else max(yr, got[0])
    cur["indicators"]["L-01"] = {
        "id": "L-01", "dim": "D4", "name": "物流绩效指数", "unit": "1-5",
        "source": "World Bank LPI", "raw": "LP.LPI.OVRL.XQ", "year": yr,
        "cut": "越低越险，切点 2.2/2.6/3.0/3.5", "proxy": False, "proxy_note": "",
    }
    filled["L-01"] = n
    return yr


def main():
    cur = load_json(OUT, {"version": "1.0", "indicators": {}, "values": {}})
    cur.setdefault("indicators", {})
    cur.setdefault("values", {})
    filled = defaultdict(int)

    y1 = import_wgi(cur, filled)
    y2 = import_lpi(cur, filled)

    cur["updated"] = datetime.now(CST).strftime("%Y-%m-%d")
    cur["note"] = "二十四项指标的观测值，脚本只读不改四份底稿；缺值为空，不填零；proxy 为真表示替代源"
    OUT.write_text(json.dumps(cur, ensure_ascii=False, indent=2), encoding="utf-8")

    print("导入完成，WGI 年份至 %s，LPI 年份 %s" % (y1, y2))
    for code, n in sorted(filled.items()):
        print("  %s 填入 %d 个关境" % (code, n))
    miss = [cn for cn, v in cur["values"].items() if "G-04" not in v]
    print("G-04 仍缺 %d 个：%s" % (len(miss), "、".join(miss[:12])))
    print("样本 美国 G-04=%s C-02=%s F-02=%s L-01=%s" % tuple(
        cur["values"].get("美国", {}).get(k) for k in ("G-04", "C-02", "F-02", "L-01")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
