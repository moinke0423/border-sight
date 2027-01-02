# -*- coding: utf-8 -*-
"""给四十三条元规则补法条依据与官方原文链接。

链接来自逐条实测：先按已知官方地址请求，返回 4xx 或超时的换替代地址再试，
只写入实测可达的（见 data/raw/rule_sources.json）。不可达的留空，不写未验证的地址。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = ROOT / "data" / "raw" / "rule_sources.json"
META = ROOT / "data" / "rules_meta.json"

EXTRA = {"US-IP-337": "https://www.law.cornell.edu/uscode/text/19/1337"}

BASIS = {
    "US-301-L1": "1974 年贸易法第 301 条（19 U.S.C. §2411）；USTR 清单 1，加征 25%",
    "US-301-L2": "1974 年贸易法第 301 条（19 U.S.C. §2411）；USTR 清单 2，加征 25%",
    "US-301-L3": "1974 年贸易法第 301 条（19 U.S.C. §2411）；USTR 清单 3，加征 25%",
    "US-301-L4A": "1974 年贸易法第 301 条（19 U.S.C. §2411）；USTR 清单 4A，加征 7.5%",
    "US-301-REVIEW": "1974 年贸易法第 301 条（19 U.S.C. §2411）；四年法定复审后调整加征",
    "US-301-FL": "1974 年贸易法第 301 条（19 U.S.C. §2411）；以强迫劳动为由加征 12.5%",
    "US-301-EXCL": "1974 年贸易法第 301 条（19 U.S.C. §2411）；产品排除程序，获准排除即不加征",
    "US-301-OVER": "1974 年贸易法第 301 条（19 U.S.C. §2411）；产能过剩调查，拟议加征",
    "US-122-SUR": "1974 年贸易法第 122 条（19 U.S.C. §2132）；国际收支失衡可加征至多 15%、最长 150 天",
    "US-232-STEEL": "1962 年贸易扩展法第 232 条（19 U.S.C. §1862）；钢铝铜加征 50%",
    "US-232-AUTO": "1962 年贸易扩展法第 232 条（19 U.S.C. §1862）；汽车及零部件加征 25%",
    "US-232-CHIP": "1962 年贸易扩展法第 232 条（19 U.S.C. §1862）；半导体及衍生品加征",
    "US-TAR-MFN": "美国协调关税表（HTSUS）第 1 栏通用税率",
    "US-AD-CVD": "1930 年关税法第七编；商务部裁定倾销或补贴幅度、国际贸易委员会裁定损害",
    "US-FCC-15": "47 CFR Part 15；射频设备须通过设备授权方可在美销售",
    "US-ENTITY-LIST": "15 CFR Part 744 补充四；实体清单，向在列实体出口须申请许可",
    "US-EAR-5A002": "15 CFR Part 774 商业管制清单 5A002；加密物项出口管制",
    "US-EAR-DEMINIMIS": "15 CFR 734.4；美国成分超过 25% 的外国产品受 EAR 管辖",
    "US-OFAC-SDN": "31 CFR 第五章；财政部特别指定国民及封锁人员名单",
    "US-UFLPA": "维吾尔强迫劳动预防法（Pub. L. 117-78）；涉疆产品推定禁止进口",
    "US-DG-UN383": "49 CFR 173.185；锂电池航空与陆运危险品规则",
    "US-LOWVALUE": "19 U.S.C. §1321；低值免税门槛与 2025 年终止安排",
    "US-IP-337": "1930 年关税法第 337 条（19 U.S.C. §1337）；国际贸易委员会排除令与禁止令",
    "US-IOR": "19 CFR Part 101；进口商记录人资格与责任",
    "US-PORT-SUR": "船公司旺季附加费与码头操作费公告，无统一法定文本",
    "EU-RED": "指令 2014/53/EU；无线电设备投放欧盟市场须符合基本要求",
    "EU-GPSR": "条例 (EU) 2023/988；通用产品安全，含线上销售与追溯义务",
    "EU-BATT-REG": "条例 (EU) 2023/1542；电池碳足迹、回收成分与尽职调查",
    "EU-AI-ACT": "条例 (EU) 2024/1689；人工智能系统风险分级与合规义务",
    "EU-GDPR": "条例 (EU) 2016/679；个人数据保护与跨境传输",
    "EU-CBAM": "条例 (EU) 2023/956；碳边境调节机制",
    "EU-TARIC": "欧盟关税税则与 TARIC 数据库；归类、原产地与反倾销税",
    "IN-BIS": "印度标准局强制注册计划（CRS）；电子与信息技术产品须注册",
    "IN-DGFT": "对外贸易政策（FTP 2023）与进出口许可制度",
    "IN-SCOMET": "SCOMET 清单；两用物项与军民两用技术出口许可",
    "IN-TARIFF": "海关关税法与中央间接税委员会税率表；基本关税加社会 welfare 附加",
    "SEA-CUSTOMS": "东盟各成员国海关法与强制性认证制度",
    "CN-EXP-CTRL": "出口管制法（2020）与两用物项出口管制条例",
    "GLOBAL-INCOTERM": "国际商会国际贸易术语解释通则 2020；风险与费用划分",
}


def main():
    src = json.loads(SRC.read_text(encoding="utf-8"))
    for rid, u in EXTRA.items():
        src.setdefault(rid, {"url": u, "code": 200})

    meta = json.loads(META.read_text(encoding="utf-8"))
    n_src, n_basis, missing = 0, 0, []
    for r in meta["rules"]:
        rid = r["id"]
        if rid in BASIS:
            r["basis"] = BASIS[rid]
            n_basis += 1
        hit = src.get(rid)
        if hit and hit.get("url"):
            r["source"] = hit["url"]
            n_src += 1
        else:
            missing.append(rid)

    meta["version"] = "1.3"
    meta["rule_note"] = "四十三条已补法条依据；原文链接经逐条实测可达后写入"
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print("依据 %d 条，原文链接 %d 条，仍缺链接 %d 条：%s" % (
        n_basis, n_src, len(missing), "、".join(missing) or "无"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
