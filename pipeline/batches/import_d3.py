# -*- coding: utf-8 -*-
"""年度指标导入：出口管制适用强度（E-02）。

口径：EAR 对全部目的地都适用，区分度来自国别分组与额外管制。
分组依据 15 CFR Part 740 Supplement No. 1（eCFR 版，截至 2026-12-10）：
  Country Group E:1 恐怖主义支持国、E:2 单边禁运
  Country Group D:1 国家安全、D:2 核、D:3 化生、D:4 导弹、D:5 武器禁运
  不在 A 组也不在 B 组者，按 §746 额外管制处理
分值即风险分（0-100），60 为 A/B 组基准，命中 D 组或 E 组逐级抬高。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
IND = ROOT / "data" / "indicators.json"

# 依据 Supplement No. 1 to Part 740 的分组状态给出强度分
TIER = {
    # E 组：恐怖主义支持国与单边禁运
    "IRN": 100, "PRK": 100, "CUB": 100,
    # D:1 且 D:5（国家安全与武器禁运同时命中）
    "CHN": 90, "MMR": 88, "IRQ": 88,
    # 仅 D:5 武器禁运
    "AFG": 82, "CAF": 82, "COD": 82, "HTI": 82,
    # 仅 D:1 国家安全
    "KHM": 80, "VNM": 80,
    # D:2 至 D:4 核与导弹相关
    "PAK": 80, "BHR": 68, "TWN": 68,
    # 已被移出 B 组，适用 §746 额外管制
    "RUS": 85, "BLR": 85, "SYR": 80, "VEN": 80,
}
BASE = 60


def country_map():
    import importlib.util
    spec = importlib.util.spec_from_file_location("ia", ROOT / "pipeline" / "import_annual.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m.COUNTRY_ISO


def main():
    cn2iso = country_map()
    d = json.loads(IND.read_text(encoding="utf-8"))
    vals = d["values"]

    hit = 0
    for cn in vals:
        iso = cn2iso.get(cn)
        v = TIER.get(iso, BASE) if iso else BASE
        vals[cn]["E-02"] = v
        hit += 1

    d["indicators"]["E-02"] = {
        "id": "E-02", "dim": "D3", "name": "EAR 分类是否适用（是/否）",
        "unit": "0-100", "source": "15 CFR Part 740 Supplement No. 1（eCFR，2026-12-10 版）",
        "raw": "country_group", "year": 2026,
        "cut": "是则 ≥60", "proxy": False,
        "proxy_note": "EAR 对全部目的地适用，故全部记是；分值按国别分组抬升，A/B 组 60，D 组 68 至 90，E 组 100",
    }
    d["updated"] = "2026-12-19"
    IND.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")

    print("E-02 写入 %d 个关境" % hit)
    for cn in ["美国", "中国", "伊朗", "朝鲜", "古巴", "俄罗斯", "越南", "德国", "印度"]:
        if cn in vals:
            print("  %s %d" % (cn, vals[cn]["E-02"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
