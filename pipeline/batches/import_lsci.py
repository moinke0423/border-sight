# -*- coding: utf-8 -*-
"""年度指标导入：班轮连通性指数（L-02）。

源：World Bank WDI 指标 IS.SHP.GCNW.XQ（Liner shipping connectivity index，2004 年最高值记为 100）。
UNCTADstat 的 bulk 端点对文件名校验严格且其官网表格为脚本渲染，取不到批量文件，
WDI 为其同源汇总口径，故走 WDI 批量通道。每国取最新非空年份。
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
CODE = "IS.SHP.GCNW.XQ"


def country_map():
    import importlib.util
    spec = importlib.util.spec_from_file_location("ia", ROOT / "pipeline" / "import_annual.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    rev = {}
    for cn, iso in m.COUNTRY_ISO.items():
        rev.setdefault(iso, cn)
    return rev


def fetch():
    ANN.mkdir(parents=True, exist_ok=True)
    p = ANN / "wdi_lsci.zip"
    if not p.exists():
        r = requests.get("https://api.worldbank.org/v2/en/indicator/%s?downloadformat=csv" % CODE,
                         timeout=180, headers={"User-Agent": "Mozilla/5.0"})
        r.raise_for_status()
        p.write_bytes(r.content)
        print("下载 %d 字节" % len(r.content))
    with zipfile.ZipFile(p) as z:
        name = [n for n in z.namelist() if n.startswith("API_")][0]
        return z.read(name).decode("utf-8-sig", errors="replace").splitlines()


def parse(lines):
    rows = list(csv.reader(lines))
    head = next(i for i, r in enumerate(rows) if r and r[0] == "Country Name")
    years = [(j, y.strip()) for j, y in enumerate(rows[head][4:], start=4) if y.strip().isdigit()]
    years.sort(key=lambda x: -int(x[1]))
    out = {}
    for r in rows[head + 1:]:
        if len(r) < 5 or len(r[1]) != 3:
            continue
        for col, y in years:
            if col < len(r) and r[col].strip():
                try:
                    out[r[1]] = (round(float(r[col]), 2), int(y))
                except ValueError:
                    pass
                break
    return out


def main():
    data = parse(fetch())
    rev = country_map()
    d = json.loads(IND.read_text(encoding="utf-8"))
    vals = d["values"]
    hit = 0
    for iso, (v, y) in data.items():
        cn = rev.get(iso)
        if cn and cn in vals:
            vals[cn]["L-02"] = v
            hit += 1
    d["indicators"]["L-02"] = {
        "id": "L-02", "dim": "D4", "name": "班轮连通性指数（0–120）",
        "unit": "指数", "source": "World Bank WDI %s，UNCTAD 同源" % CODE,
        "raw": CODE, "year": "各国最新可得（多为 2021 至 2025）",
        "cut": "越低越险，切点 10/25/45/70", "proxy": False,
        "proxy_note": "UNCTADstat 批量端点文件名校验不通过，改用 WDI 汇总口径；实际取值范围 0.6 至 171.2，超出书写的 0 至 120",
    }
    d["updated"] = "2026-12-19"
    IND.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    print("L-02 写入 %d 个关境（原始 %d 个经济体）" % (hit, len(data)))
    for cn in ["美国", "印度", "越南", "德国", "新加坡", "墨西哥", "巴西", "埃塞俄比亚"]:
        if cn in vals and "L-02" in vals[cn]:
            print("  %s %.2f" % (cn, vals[cn]["L-02"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
