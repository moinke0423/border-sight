# -*- coding: utf-8 -*-
"""年度指标导入：最惠国平均税率（T-01）。

数据源 World Bank WDI 指标 TM.TAX.MRCH.SM.AR.ZS（所有产品简单平均最惠国税率，%）。
World Bank 的 JSON API 对本机一律 502，但批量下载通道可用，故走 downloadformat=csv 取 zip。
每国取最新非空年份，ISO3 反查中文关境名，写入 data/indicators.json。
"""

import csv
import io
import json
import zipfile
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent.parent
ANN = ROOT / "data" / "annual"
IND = ROOT / "data" / "indicators.json"
INDICATOR = "TM.TAX.MRCH.SM.AR.ZS"


def country_map():
    import importlib.util
    spec = importlib.util.spec_from_file_location("ia", ROOT / "pipeline" / "import_annual.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    rev = {}
    for cn, iso in m.COUNTRY_ISO.items():
        rev.setdefault(iso, cn)
    return rev


def download():
    ANN.mkdir(parents=True, exist_ok=True)
    p = ANN / "wdi_tariff_mfn.zip"
    if not p.exists():
        u = "https://api.worldbank.org/v2/en/indicator/%s?downloadformat=csv" % INDICATOR
        r = requests.get(u, timeout=180, headers={"User-Agent": "Mozilla/5.0"})
        r.raise_for_status()
        p.write_bytes(r.content)
        print("下载 %d 字节" % len(r.content))
    return p


def read_zip(p):
    out = {}
    with zipfile.ZipFile(p) as z:
        name = [n for n in z.namelist() if n.startswith("API_") and n.endswith(".csv")]
        if not name:
            raise SystemExit("zip 里没有 API_ 数据文件：%s" % z.namelist())
        raw = z.read(name[0]).decode("utf-8-sig")
    rows = list(csv.reader(io.StringIO(raw)))
    head = None
    for i, r in enumerate(rows):
        if r and r[0].strip().lower() == "country name":
            head = i
            break
    if head is None:
        raise SystemExit("找不到表头")
    years = rows[head][4:]
    yidx = [(j + 4, y.strip()) for j, y in enumerate(years) if y.strip().isdigit()]
    yidx.sort(key=lambda x: int(x[1]), reverse=True)
    for r in rows[head + 1:]:
        if len(r) < 5:
            continue
        iso = r[1].strip()
        if not iso or len(iso) != 3:
            continue
        for col, y in yidx:
            if col < len(r) and r[col].strip():
                try:
                    out[iso] = (float(r[col]), int(y))
                except ValueError:
                    continue
                break
    return out


def main():
    p = download()
    data = read_zip(p)
    print("原始覆盖 %d 个经济体" % len(data))

    rev = country_map()
    d = json.loads(IND.read_text(encoding="utf-8"))
    vals = d["values"]

    hit, miss = 0, []
    for iso, (v, y) in data.items():
        cn = rev.get(iso)
        if not cn or cn not in vals:
            continue
        vals[cn]["T-01"] = round(v, 2)
        d.setdefault("_year", {}).setdefault("T-01", {})[cn] = y
        hit += 1
    for cn in vals:
        if "T-01" not in vals[cn]:
            miss.append(cn)

    d["indicators"]["T-01"] = {
        "id": "T-01", "dim": "D1", "name": "平均最惠国税率（%，简单平均）",
        "unit": "%", "source": "World Bank WDI %s" % INDICATOR,
        "raw": "TM.TAX.MRCH.SM.AR.ZS", "year": "各国最新可得",
        "cut": "越高越险，切点 3/6/10/15", "proxy": False,
        "proxy_note": "WITS TRAINS 同源，WDI 为其汇总口径",
    }
    d["updated"] = "2026-12-19"
    d["note"] = ("二十四项指标的观测值，脚本只读不改四份底稿；缺值为空，不填零；"
                 "proxy 为真表示替代源。T-01 各国年份不一，见 _year 字段")
    IND.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")

    print("T-01 写入 %d 个关境，缺 %d 个" % (hit, len(miss)))
    if miss:
        print("缺：" + "、".join(miss[:20]) + (" 等" if len(miss) > 20 else ""))
    for cn in ["美国", "中国", "德国", "印度", "越南", "墨西哥"]:
        if cn in vals and "T-01" in vals[cn]:
            print("  %s %.2f%%（%s）" % (cn, vals[cn]["T-01"], d["_year"]["T-01"].get(cn)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
