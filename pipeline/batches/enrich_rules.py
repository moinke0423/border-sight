# -*- coding: utf-8 -*-
"""规则底稿维护：给四条与 FCC 清单相关的元规则补法律依据、触发谓词与生效日。

这是人工确认后的一次性写入脚本，不是每日管道的一环。
rules_meta.json 平时由人维护、脚本只读，本次改动经执行书 V8.0 附录 B 口径复核后落盘：
  1. US-FCC-COMP 方向正确（FCC 26-50 已堵组件漏洞），补四个必要条件，避免误判
  2. US-NDAA-889 名称与依据有误，Part A/B 是联邦采购禁令，管不到私营企业，
     直接依据是 Secure Networks Act §2(a)，§889(f)(3) 只提供定义
  3. US-FCC-ROUTER-BAN 补 2026-03-23 入列依据与条件批准豁免位
  4. US-FCC-UAS 补 2025-12-22 入列依据、FY25 NDAA §1709 与豁免清单
不改条数，仍是四十三条；不动 severity 与维度。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
P = ROOT / "data" / "rules_meta.json"

PATCH = {
    "US-FCC-COMP": {
        "name": "含清单实体逻辑组件不予授权",
        "source_family": "FCC 26-50（91 FR 57798）",
        "basis": "47 CFR 2.903(a)、2.939(e)；FCC 26-50 第三报告与命令，ET Docket 21-232，2026-07-22 通过，2026-10-13 生效",
        "effective_from": "2026-10-13",
        "predicate": ("点名实体（华为含海思等子公司、中兴、海能达、海康、大华、卡巴斯基）生产的逻辑组件"
                      "AND 该组件属 logic-bearing（数字技术每秒逾 9000 个时序脉冲，或以射频能量做计算、存储、传输；"
                      "机壳、紧固件、电阻、普通导线、裸电芯等无源件除外，软件与固件不在范围内）"
                      "AND 整机类比成立（若该实体自己生产这台整机也会被禁）"
                      "AND 申请日不早于 2026-10-13"
                      "AND 未取得 DoW 或 DHS 条件批准"),
        "scope_note": "只管新申请与组件变更，存量授权不追溯；按产地整类入列的路由器、无人机、逆变器、机器人不走本条",
        "source": "https://www.federalregister.gov/documents/2026/09/11/2026-18535/",
    },
    "US-NDAA-889": {
        "name": "视频监控与电信设备清单禁令（NDAA §889(f)(3) 定义）",
        "source_family": "Secure Networks Act §2(a)",
        "basis": ("Secure and Trusted Communications Networks Act of 2019 §2(a)，47 U.S.C. §1601；"
                  "定义源 NDAA FY2019 §889(f)(3)(B)；设备授权禁令依 Secure Equipment Act of 2021，"
                  "实施于 47 CFR 2.939(e)。§889(a)(b) 的 Part A/B 是联邦采购禁令，不适用于私营企业"),
        "effective_from": "2021-03-12",
        "predicate": ("厂商属海能达、海康、大华及其子公司与关联方"
                      "AND 设备属视频监控设备或电信设备"
                      "AND 该设备需取得 FCC 设备授权（美国市场销售即需）"
                      "AND 未取得 DoW 或 DHS 条件批准"),
        "scope_note": "清单原文对 §889(f)(3)(B) 类条目列明国家安全用途，2022 年 Secure Equipment Act 实施后扩展至全部设备授权申请",
        "source": "https://docs.fcc.gov/public/attachments/DA-21-309A1.pdf",
    },
    "US-FCC-ROUTER-BAN": {
        "name": "外国产消费级路由器类别禁令",
        "source_family": "FCC Covered List 2026-03-23（DA 26-278）",
        "basis": "Secure Networks Act §2(a)；2026-03-20 国家安全认定；47 CFR 1.50002(a)、1.50003",
        "effective_from": "2026-03-23",
        "predicate": ("路由器产地为外国（含制造、组装、设计、开发在境外）"
                      "AND 属消费级路由（NIST IR 8425A：主要供住宅使用、用户可自行安装）"
                      "AND 未取得 DoW 或 DHS 条件批准"),
        "scope_note": "按产地整类入列，不触发针对点名实体的组件规则；条件批准可撤销并附持续披露义务",
        "source": "https://docs.fcc.gov/public/attachments/DA-26-278A1_Rcd.pdf",
    },
    "US-FCC-UAS": {
        "name": "外国产无人机及关键部件类别禁令",
        "source_family": "FCC Covered List 2025-12-22（DA 25-1086）",
        "basis": "Secure Networks Act §2(a)；FY2025 NDAA §1709(a)(1)，Pub. L. 118-159",
        "effective_from": "2025-12-22",
        "predicate": ("无人机整机或关键部件产地为外国"
                      "AND 未列入 DCMA Blue UAS 清单或不符合 Buy American 国内最终产品（豁免期至 2028-01-01）"
                      "AND 非玩具无人机及其含外国产部件的型号（2026-06-15 起豁免）"
                      "AND 未取得 DoW 或 DHS 条件批准"),
        "scope_note": "§1709(a)(1) 点名大疆、道通，并延伸至其子公司、关联方、合资方与技术授权对象",
        "source": "https://docs.fcc.gov/public/attachments/DA-25-1086A1.pdf",
    },
}


def main():
    meta = json.loads(P.read_text(encoding="utf-8"))
    n = 0
    for r in meta["rules"]:
        patch = PATCH.get(r["id"])
        if not patch:
            continue
        r.update(patch)
        n += 1
    meta["version"] = "1.1"
    meta["rule_note"] = "四条 FCC 相关规则已补依据与谓词；条数仍为四十三"
    P.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("已更新 %d 条规则，版本 %s，总条数 %d" % (n, meta["version"], len(meta["rules"])))
    for r in meta["rules"]:
        if r["id"] in PATCH:
            print("  %s  %s  生效 %s" % (r["id"], r["name"], r.get("effective_from")))


if __name__ == "__main__":
    raise SystemExit(main())
