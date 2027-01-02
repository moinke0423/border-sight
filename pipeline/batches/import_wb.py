# -*- coding: utf-8 -*-
"""导入外部协作方交付的两项指标：T-04 原产地规则严格度、F-03 预提税最不利档。

来源：workbuddy帮做的/indicators.json，2026-12-19 交付，逐条带 basis 与 source_url。
采纳口径：
  F-03 全量采纳（PwC WHT 速查表 Non-resident 三项取最大，口径统一）
  T-04 只采纳三块权重齐全的（RCEP 与 PEM 成员国）；
       USMCA 三国仅核到归类改变一块、价值成分与特定工序为未知而非无要求，
       按权重 0.45 算出的分值与其他国家不可比，故记为缺失不参与算分。
C-03 与 L-04 交付为全 null（三块凑不齐、船司报价页不可公开点开），不导入。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\indicators.json")
IND = ROOT / "data" / "indicators.json"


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
    rows = json.loads(SRC.read_text(encoding="utf-8"))
    rev = country_map()
    d = json.loads(IND.read_text(encoding="utf-8"))
    vals = d["values"]

    t04, t04_skip, f03, unmatched = 0, [], 0, []
    for r in rows:
        iso = (r.get("iso3") or "").upper()
        cn = rev.get(iso) or (r.get("country_zh") if r.get("country_zh") in vals else None)
        if not cn or cn not in vals:
            if r.get("value") is not None:
                unmatched.append("%s/%s" % (r.get("country_zh"), iso))
            continue
        v = r.get("value")
        if r["indicator"] == "T-04":
            if v is None:
                continue
            basis = r.get("basis") or ""
            if "USMCA" in basis and "RCEP" not in basis and "PEM" not in basis:
                t04_skip.append(cn)
                continue
            vals[cn]["T-04"] = round(float(v), 1)
            t04 += 1
        elif r["indicator"] == "F-03":
            if v is None:
                continue
            vals[cn]["F-03"] = round(float(v), 2)
            f03 += 1

    d["indicators"]["T-04"] = {
        "id": "T-04", "dim": "D1", "name": "原产地规则严格度（0–100）",
        "unit": "0-100", "source": "RCEP 附件 3-A、修订版 PEM 公约 Appendix I Annex II",
        "raw": "psr_score", "year": "2022 至 2025", "cut": "越高越险，切点 20/40/60/80",
        "proxy": False,
        "proxy_note": "代表品目 HS 8517.62；只收三块权重齐全的协定，USMCA 三国因价值成分与特定工序未核到原文记为缺失",
    }
    d["indicators"]["F-03"] = {
        "id": "F-03", "dim": "D6", "name": "预提税与转让定价规制（% 最不利档）",
        "unit": "%", "source": "PwC Worldwide Tax Summaries 预提税速查表",
        "raw": "wht_max", "year": 2026, "cut": "越高越险，切点 5/10/15/25",
        "proxy": False,
        "proxy_note": "非协定优惠档，股息、利息、特许权三项取最大值；马耳他 0 为原文数值",
    }
    d["updated"] = "2026-12-19"
    IND.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")

    print("T-04 写入 %d 关境；USMCA 三国记为缺失：%s" % (t04, "、".join(t04_skip) or "无"))
    print("F-03 写入 %d 关境" % f03)
    if unmatched:
        print("无法匹配的关境 %d 条：%s" % (len(unmatched), "、".join(unmatched[:10])))
    for cn in ["美国", "墨西哥", "德国", "缅甸", "日本"]:
        print("  %s T-04=%s" % (cn, vals.get(cn, {}).get("T-04")))
    for cn in ["美国", "印度", "德国", "越南"]:
        print("  %s F-03=%s" % (cn, vals.get(cn, {}).get("F-03")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
