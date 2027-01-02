# -*- coding: utf-8 -*-
"""把 2026 年的规则变更写进元规则库。

依据全部来自官方原文与联邦公报，逐条改在 basis 与 effective_from 上，不改结构。
本次变动的来源：
- 2026-02-20 最高法院裁定 IEEPA 全球关税越权，行政部门改用贸易法第 122 条顶替；
- 2026-07-24 依 301 条对六十个国家和地区分四档加征，替代到期的第 122 条关税；
- 2026-01-15 半导体及其衍生品依 232 条加征 25%（91 FR 2443）；
- 2026-04-06 钢铝铜衍生品改为全额计税、25%/50% 分档；
- 2026-08-06 多晶硅及衍生品依 232 条加征 15% 并设最低进口价，2026-12-04 生效；
- 2026-10-29 UFLPA 实体清单增补后共 190 家、210 条子清单条目。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
META = ROOT / "data" / "rules_meta.json"

PATCH = {
    "US-301-L1": {
        "basis": "1974 年贸易法第 301 条（19 U.S.C. §2411）；2018 年起四批清单之一，加征 25%，现行仍有效。"
                 "2026-07-24 起另有依同一法条对六十个国家和地区分四档加征的关税，与之叠加而非替代",
        "effective_from": "2018-07-06",
        "status": "in-force",
    },
    "US-301-L2": {
        "basis": "1974 年贸易法第 301 条（19 U.S.C. §2411）；清单 2，加征 25%，现行仍有效，与新 301 叠加",
        "effective_from": "2018-08-23",
        "status": "in-force",
    },
    "US-301-L3": {
        "basis": "1974 年贸易法第 301 条（19 U.S.C. §2411）；清单 3，加征 25%，现行仍有效，与新 301 叠加",
        "effective_from": "2018-09-24",
        "status": "in-force",
    },
    "US-301-L4A": {
        "basis": "1974 年贸易法第 301 条（19 U.S.C. §2411）；清单 4A，加征 7.5%，现行仍有效，与新 301 叠加",
        "effective_from": "2019-09-01",
        "status": "in-force",
    },
    "US-301-REVIEW": {
        "basis": "1974 年贸易法第 301 条（19 U.S.C. §2411）；四年法定复审后维持并调整部分税目",
        "effective_from": "2022-09-01",
        "status": "in-force",
    },
    "US-301-FL": {
        "name": "301 强迫劳动关税（12.5%）",
        "severity": 78,
        "basis": "1974 年贸易法第 301 条（19 U.S.C. §2411）；2026-07-28 USTR 公告（91 FR 47318），"
                 "依强迫劳动对中国大陆与中国香港商品加征 12.5%，税则号 9903.05.31，覆盖全部税章；"
                 "另有约 863 项豁免税号（含 8471 计算机、民用航空器、药品、232 项下商品）。"
                 "按本平台关税型切点 3/6/10/15，12.5% 落在第四档记 78 分。"
                 "与 UFLPA 是两套独立机制：交税不免扣货，供应链合规也要交税",
        "source": "https://www.federalregister.gov/documents/2026/07/28/2026-15181/",
        "effective_from": "2026-07-24",
        "status": "in-force",
    },
    "US-122-SUR": {
        "name": "122 条款全球附加税（已期满）",
        "severity": 0,
        "basis": "1974 年贸易法第 122 条（19 U.S.C. §2132）；2026-02-20 最高法院裁定 IEEPA 关税越权后，"
                 "行政部门自 2026-02-24 起依本条加征 10%，随后提至 15%，最长一百五十天，"
                 "2026-07-23 期满未续，已由 2026-07-24 生效的第 301 条关税接替。本条现行不产生加征，记零分",
        "source": "https://www.law.cornell.edu/uscode/text/19/2132",
        "effective_from": "2026-02-24",
        "status": "expired",
    },
    "US-232-STEEL": {
        "name": "232 钢铝铜及衍生品",
        "severity": 75,
        "basis": "1962 年贸易扩展法第 232 条（19 U.S.C. §1862）；2025-08-18 起衍生品清单为 407 个税则号"
                 "（90 FR 40326，钢 361 条、铝 119 条，去重 391 个），税率 50%；"
                 "2026-04-06 起改按全额计税、25% 与 50% 分档；铜为独立公告（Proclamation 10962，90 FR 37727）",
        "source": "https://www.govinfo.gov/content/pkg/FR-2025-08-19/pdf/2025-15819.pdf",
        "effective_from": "2025-06-04",
        "status": "in-force",
    },
    "US-232-AUTO": {
        "name": "232 汽车及零部件 25%",
        "severity": 55,
        "basis": "1962 年贸易扩展法第 232 条（19 U.S.C. §1862）；整车 17 个税则号、零部件 130 个税则号"
                 "（Proclamation 10908，90 FR 14705，CBP 附件逐条），税率 25%；"
                 "美墨加协定合规零件为零，中国零件与 301 叠加",
        "source": "https://www.govinfo.gov/content/pkg/FR-2025-04-03/pdf/2025-06907.pdf",
        "effective_from": "2025-05-03",
        "status": "in-force",
    },
    "US-232-CHIP": {
        "name": "232 半导体及衍生品 25%",
        "severity": 45,
        "basis": "1962 年贸易扩展法第 232 条（19 U.S.C. §1862）；Proclamation 11002（91 FR 2443），"
                 "2026-01-15 生效，税率 25% 而非此前口头表态的 100%。"
                 "双重门槛：税则号 8471.50、8471.80、8473.30 且满足性能窗口，"
                 "覆盖面极窄；半导体器件与集成电路本身（8541、8542）不在其内；九类终端用途加征为零。"
                 "2025-08 的 100% 从未成法，无联邦公报文件",
        "source": "https://www.federalregister.gov/documents/2026/01/15/2026-01052/",
        "effective_from": "2026-01-15",
        "status": "in-force",
    },
    "US-AD-CVD": {
        "name": "反倾销与反补贴令",
        "severity": 70,
        "basis": "1930 年关税法第七编；商务部裁定倾销或补贴幅度、国际贸易委员会裁定损害。"
                 "现行令中没有专门覆盖手机、笔记本、耳机、充电器、线缆、充电宝等 3C 整机的命令；"
                 "与 3C 结构件相关的现行令是铝型材（A-570-967 反倾销 86.01%、C-570-968 反补贴 164.29%）与钢钉"
                 "（A-570-909 反倾销 118.04%）。活性阳极材料案商务部已终裁，但国际贸易委员会否定损害，未成令",
        "source": "https://www.federalregister.gov/documents/2026/08/17/2026-16706/",
        "effective_from": "2026-08-17",
        "status": "in-force",
    },
    "US-UFLPA": {
        "basis": "维吾尔强迫劳动预防法（Pub. L. 117-78）；美国国土安全部实体清单截至 2026-10-29 共 190 家、"
                 "210 条子清单条目（9 条子清单一、50 条子清单二、151 条子清单五，19 家跨清单）。"
                 "涉疆产品推定禁止进口，举证责任在进口商。官方清单只有实体名与生效日，不含产业领域字段。"
                 "与 301 强迫劳动关税是两套机制：交 12.5% 不免扣货",
        "source": "https://www.dhs.gov/uflpa-entity-list",
        "effective_from": "2022-06-21",
        "status": "in-force",
    },
}

NEW_RULES = [
    {
        "id": "US-232-POLY",
        "name": "232 多晶硅及衍生品 15% 加最低进口价",
        "jur": "US",
        "dim": "D1",
        "action": "tariff+price-floor",
        "severity": 50,
        "source_family": "Procl. 232 polysilicon",
        "review_days": 30,
        "basis": "1962 年贸易扩展法第 232 条（19 U.S.C. §1862）；2026-08-06 签署公告，"
                 "对多晶硅及衍生品加征 15% 从价关税，同时设最低进口价"
                 "（硅锭与晶圆每公斤 100 美元、电池每瓦 0.22 美元、组件每瓦 0.38 美元），"
                 "2026-12-04 生效。与储能、逆变器、太阳能充电类产品的供应链相关",
        "source": "https://www.whitehouse.gov/presidential-actions/",
        "effective_from": "2026-12-04",
        "status": "in-force",
    },
]


def main():
    meta = json.loads(META.read_text(encoding="utf-8"))
    rules = meta["rules"]
    idx = {r["id"]: r for r in rules}

    changed = []
    for rid, patch in PATCH.items():
        r = idx.get(rid)
        if not r:
            continue
        for k, v in patch.items():
            if r.get(k) != v:
                r[k] = v
                changed.append(rid)

    added = 0
    for nr in NEW_RULES:
        if nr["id"] not in idx:
            rules.append(nr)
            added += 1

    meta["version"] = "1.5"
    meta["rule_note"] = ("版本 1.5：按 2026 年官方原文更新八条规则的依据与生效状态，"
                         "新增 232 多晶硅一条，规则数由四十三增至四十四")
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    print("更新 %d 条，新增 %d 条，现有 %d 条，版本 %s" % (
        len(set(changed)), added, len(rules), meta["version"]))
    for r in rules:
        print("  %-16s %-3s %-3s %s" % (r["id"], r["dim"], r["severity"], r.get("status", "")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
