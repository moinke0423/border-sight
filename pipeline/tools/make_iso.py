# -*- coding: utf-8 -*-
"""导出国别中文名到 ISO3 的对照表，供页面把地图几何与快照数据对上。

对照表来源是 pipeline/import_annual.py 里的 COUNTRY_ISO，不另起一份，避免两处不一致。
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = ROOT / "pipeline" / "import_annual.py"
OUT = ROOT / "data" / "iso_map.json"


def main():
    text = SRC.read_text(encoding="utf-8")
    m = re.search(r"COUNTRY_ISO\s*=\s*\{", text)
    if not m:
        raise SystemExit("找不到 COUNTRY_ISO")
    start = m.end()
    depth = 1
    i = start
    while i < len(text) and depth:
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
        i += 1
    ns = {}
    exec("COUNTRY_ISO = {" + text[start:i - 1] + "}", ns)
    cmap = ns["COUNTRY_ISO"]

    OUT.write_text(json.dumps(cmap, ensure_ascii=False, indent=1), encoding="utf-8")

    cty = json.loads((ROOT / "data" / "countries.json").read_text(encoding="utf-8"))
    need = [x["country"] for t in ("A", "B") for x in cty[t]]
    geo = json.loads((ROOT / "data" / "world_paths.json").read_text(encoding="utf-8"))
    no_code = [n for n in need if n not in cmap]
    no_geo = [n for n in need if cmap.get(n) not in geo]

    print("对照 %d 条，写出 %d 字节" % (len(cmap), OUT.stat().st_size))
    print("关境 %d，缺代码 %d，缺边界 %d" % (len(need), len(no_code), len(no_geo)))
    if no_code:
        print("  缺代码：%s" % "、".join(no_code))
    if no_geo:
        print("  缺边界：%s" % "、".join(no_geo))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
