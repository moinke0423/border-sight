# -*- coding: utf-8 -*-
"""把 WorkBuddy 的包 B、包 F、包 G 折成一张数据页可查的证据表。

三包都不进算分，理由各自的适用面不同：
  包 B 反倾销反补贴是特定案件对特定税号征税，不是全品类门槛
  包 F 双用途清单是对特定物项的出口许可，3C 消费品绝大多数不触发
  包 G 关税税率是逐号事实，缺值保持 null，不用区域均值顶替

输出 data/evidence.json，字段压到页面够用为止。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的")
OUT = ROOT / "data" / "evidence.json"

KEEP_AD = ["国家", "案件号", "涉案产品", "对应HS码", "反倾销税率", "反补贴税率", "状态", "生效日", "官方URL"]
KEEP_DU = ["法域", "清单名称", "条目描述", "管制编码", "severity", "severity_reason", "官方URL"]
KEEP_TF = ["市场", "八位税号", "商品名", "税率类型", "税率", "官方URL", "basis"]


def load(n):
    return json.loads((SRC / n).read_text(encoding="utf-8"))


def pick(rows, keep, extra=None):
    out = []
    for r in rows:
        d = {k: r.get(k) for k in keep}
        if extra:
            d.update({k: r.get(k) for k in extra})
        out.append(d)
    return out


def main():
    ad = load("pack_b_adcvd_3c_tagged.json")
    # 包F 有两版：初版 32 行，续做版新增欧盟 2021/821 附件一 5 行（3A001/3A002/5A002/5D002/5E002）
    du_name = "pack_f_dualuse_scored_plus_eu.json"
    if not (SRC / du_name).exists():
        du_name = "pack_f_dualuse_scored.json"
    du = load(du_name)
    # 包G 有三版：初版 10 行有值，补数版新增韩国 5 行（8% MFN），换源重试版更新四国 basis 仍为 null
    tf_name = "pack_g_tariffs_4mk_retry.json"
    if not (SRC / tf_name).exists():
        tf_name = "pack_g_tariffs_5hs_filled.json"
    if not (SRC / tf_name).exists():
        tf_name = "pack_g_tariffs_5hs.json"
    tf = load(tf_name)

    ad_rows = sorted(pick(ad, KEEP_AD, ["is_3c_related", "is_3c_reason"]),
                     key=lambda x: (not x.get("is_3c_related"), x.get("国家") or ""))
    du_rows = sorted(pick(du, KEEP_DU), key=lambda x: (-(x.get("severity") or 0), x.get("法域") or ""))
    tf_rows = sorted(pick(tf, KEEP_TF), key=lambda x: (x.get("税率") is None, x.get("市场") or "", x.get("八位税号") or ""))
    # 三国来源标注不同（对华同等 / General / 基本税率A），归一成同一口径，避免被读成三种税率制度
    for r in tf_rows:
        if r.get("税率类型"):
            r["税率类型"] = "MFN"

    out = {
        "generated_at": "2026-12-20",
        "source": "WorkBuddy 采集，逐条挂官方域名",
        "adcvd": {
            "n": len(ad_rows),
            "n_3c": sum(1 for r in ad_rows if r.get("is_3c_related")),
            "rows": ad_rows,
            "note": "按涉案产品是否属于 3C 结构件或电池标注；标为是的案件里只有部分有对华现行征税令，引用时看状态列",
        },
        "dualuse": {
            "n": len(du_rows),
            "by_jur": {j: sum(1 for r in du_rows if r["法域"] == j) for j in sorted({r["法域"] for r in du_rows})},
            "by_sev": {str(s): sum(1 for r in du_rows if r.get("severity") == s)
                       for s in sorted({r.get("severity") for r in du_rows}, reverse=True)},
            "rows": du_rows,
            "note": "双用途清单是对特定物项与最终用途的出口许可，不对全部 3C 品类恒生效，停在证据层不进算分",
        },
        "tariff": {
            "n": len(tf_rows),
            "n_valued": sum(1 for r in tf_rows if r.get("税率") is not None),
            "by_market": {m: sum(1 for r in tf_rows if r["市场"] == m and r.get("税率") is not None)
                          for m in sorted({r["市场"] for r in tf_rows})},
            "rows": tf_rows,
            "note": "只填从官方成表逐号读到的值，动态查询器读不到的保持 null，不采二手转述；三国对华均无单独协定优惠，故 MFN 即对华适用税率",
        },
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print("证据表：AD/CVD %d 条（3C %d），双用途 %d 条，关税 %d 行（有值 %d），文件 %d B" % (
        out["adcvd"]["n"], out["adcvd"]["n_3c"], out["dualuse"]["n"], out["tariff"]["n"],
        out["tariff"]["n_valued"], OUT.stat().st_size))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
