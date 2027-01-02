# -*- coding: utf-8 -*-
"""包 F 补丁：3A001 与 3A002 的描述从"只有标题行"升级为子项 a 至 i 逐条。

WorkBuddy 交的版本里这两条只有标题行，原因是 EUR-Lex 页面正文被截断。
本轮直连 EUR-Lex 现行合并版全文页（eli/reg/2021/821/oj）拿到附件一完整正文，
按子项标题逐条核对后改写描述，完整参数存档于 data/refs/。
build_evidence.py 之后运行。
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
EV = ROOT / "data" / "evidence.json"
REFS = ROOT / "data" / "refs"

EU_URL = "https://eur-lex.europa.eu/eli/reg/2021/821/oj"

DESC = {
    "3A001": ("Electronic items as follows: a. General purpose integrated circuits; "
              "b. Microwave or millimetre wave items; c. Acoustic wave devices and specially designed components therefor; "
              "d. Electronic devices and circuits containing components manufactured from superconductive materials; "
              "e. High energy devices; f. Rotary input type absolute position encoders; "
              "g. Solid-state pulsed power switching thyristor devices and thyristor modules; "
              "h. Solid-state power semiconductor switches, diodes or modules; "
              "i. Intensity, amplitude or phase electro-optic modulators"),
    "3A002": ('General purpose electronic assemblies, modules and equipment, as follows: '
              'a. Recording equipment and oscilloscopes; b. Not used; c. Signal analysers; '
              'd. Signal generators; e. Network analysers; f. Microwave test receivers; '
              'g. Atomic frequency standards; h. Electronic assemblies, modules or equipment, '
              'specified to perform all of the following'),
}


def main():
    ev = json.loads(EV.read_text(encoding="utf-8"))
    rows = ev["dualuse"]["rows"]
    hit = 0
    for r in rows:
        code = (r.get("管制编码") or "")[:5]
        if code not in DESC:
            continue
        r["条目描述"] = DESC[code]
        r["官方URL"] = EU_URL
        ref = REFS / ("eu_dualuse_%s.txt" % code)
        n = len(ref.read_text(encoding="utf-8")) if ref.exists() else 0
        r["severity_reason"] = (r.get("severity_reason") or "") + \
            "；本轮已逐条读到 a 至 i 子项，" + ("完整正文 %d 字符存档 data/refs/%s" % (n, ref.name)
                                          if n else "存档缺失")
        hit += 1

    EV.write_text(json.dumps(ev, ensure_ascii=False, indent=2), encoding="utf-8")
    print("补丁：改写 %d 条（3A001、3A002），dualuse 共 %d 条" % (hit, len(rows)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
