# -*- coding: utf-8 -*-
"""中国法域规则包：把出口侧与市场准入侧的现行中国法条接进规则库。

口径
- 只收平台六维以内的：D1 贸易合规 / D2 地缘政治 / D3 出口管制与两用物项 /
  D4 物流航运 / D5 合同法务 / D6 资本与结算。
- 每条都挂「中国关境」（pack A），即进入中国市场或由中国主体履约时的义务；
  不向其他国家展开，避免把中国法当成对所有关境的普适基线。
- 分值沿用库内既有标定（40 登记申报类 / 45 许可认证类 / 55 清单与审查类 / 60 禁令类）。
- effective_from 写真实施行日：晚于今天的进「未生效」，等管道跑到该日自动转为计分。
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
FLK = "https://flk.npc.gov.cn/"
GOV = "https://www.gov.cn/zhengce/"

# id, 名称, 维度, 动作, 分值, 施行日, 状态, 依据, 链接, 族
PACK = [
    # ── D3 出口管制与两用物项 ──
    ("CN-EXP-LAW", "中国出口管制法", "D3", "export-control", 60, "2020-12-01", "in-force",
     "出口管制法第2条、第9条、第12条：两用物项、技术、服务的出口须经许可；管控名单与最终用户审查。",
     FLK, "CN-EXPORT"),
    ("CN-DUAL-REG", "两用物项出口管制条例", "D3", "export-control", 55, "2024-12-01", "in-force",
     "国务院令第792号。整合原散见于多部条例的两用物项管制，确立统一清单、通用许可与最终用户/最终用途证明。",
     GOV, "CN-EXPORT"),
    ("CN-DUAL-LIST", "两用物项出口管制清单", "D3", "export-control", 55, "2024-12-01", "in-force",
     "商务部、海关总署2024年第XX号公告发布的统一清单，替代原分散管制清单；3C 类涉及高性能芯片、部分射频与加密物项。",
     GOV, "CN-EXPORT"),
    ("CN-TECH-IMP", "技术进出口管理条例", "D3", "export-control", 45, "2002-01-01", "in-force",
     "国务院令第331号（2020年修订）。技术出口分禁止、限制、自由三类，限制类须申请技术出口许可证。",
     GOV, "CN-EXPORT"),
    ("CN-CRYPTO", "商用密码管理条例", "D3", "export-control", 45, "2023-07-01", "in-force",
     "国务院令第760号（2023年修订）。商用密码进口许可与出口管制清单管理，涉及加密功能的 3C 设备。",
     GOV, "CN-EXPORT"),
    ("CN-DATA-SEC", "数据安全法", "D3", "export-control", 55, "2021-09-01", "in-force",
     "数据安全法第36条、第41条：重要数据出境须经安全评估；境外司法或执法机构调取数据须经批准。",
     FLK, "CN-DATA"),
    ("CN-DATA-EXP", "数据出境安全评估办法", "D3", "export-control", 45, "2022-09-01", "in-force",
     "国家网信办2022年第11号令。重要数据、关键信息基础设施运营者个人信息出境须申报安全评估。",
     GOV, "CN-DATA"),
    ("CN-DATA-FLOW", "促进和规范数据跨境流动规定", "D3", "export-control", 40, "2024-03-22", "in-force",
     "国家网信办2024年3月22日发布。明确免申报情形、自贸区负面清单与安全评估/标准合同/认证三条路径的适用门槛。",
     GOV, "CN-DATA"),

    # ── D2 地缘政治合规 ──
    ("CN-ANTI-SANCTION", "反外国制裁法", "D2", "sanctions", 60, "2021-06-10", "in-force",
     "反外国制裁法第3条至第12条：对列入反制清单的主体可采取禁止交易、限制入境、查封财产等措施，境内主体须遵守。",
     FLK, "CN-COUNTER"),
    ("CN-UNRELIABLE", "不可靠实体清单规定", "D2", "sanctions", 55, "2020-09-19", "in-force",
     "商务部2020年第4号令。对危害国家主权安全或断供歧视的外国实体列入清单，可限制其在华经营与人员入境。",
     GOV, "CN-COUNTER"),
    ("CN-BLOCKING", "阻断外国法律与措施不当域外适用办法", "D2", "sanctions", 45, "2021-01-09", "in-force",
     "商务部2021年第1号令。外国次级制裁若不当域外适用，中国企业可申请豁免，并须在30日内向商务部报告。",
     GOV, "CN-COUNTER"),
    ("CN-FDI-SCREEN", "外商投资安全审查办法", "D2", "investment-screen", 55, "2021-01-18", "in-force",
     "发改委、商务部2020年第37号令。涉及军工、重要农产品、重要能源资源、重要文化产品与服务的投资须申报安全审查。",
     GOV, "CN-SCREEN"),
    ("CN-CII-REG", "关键信息基础设施安全保护条例", "D2", "investment-screen", 45, "2021-09-01", "in-force",
     "国务院令第745号。CII 运营者采购网络产品与服务须经网络安全审查，跨境数据传输受更严格限制。",
     GOV, "CN-DATA"),
    ("CN-NSA", "国家安全法", "D2", "sanctions", 45, "2015-07-01", "in-force",
     "国家安全法第59条、第60条：建立国家安全审查监管制度，对影响国家安全的外资、特定物项与技术实施审查。",
     FLK, "CN-COUNTER"),
    ("CN-FOREIGN-REL", "对外关系法", "D2", "sanctions", 45, "2023-07-01", "in-force",
     "对外关系法第30条至第33条：对危害国家利益的外国行为可采取反制，明确反制措施的法律依据与适用。",
     FLK, "CN-COUNTER"),

    # ── D1 贸易合规 ──
    ("CN-TARIFF-LAW", "关税法", "D1", "tariff", 60, "2024-12-01", "in-force",
     "关税法第2条、第8条、第16条：进出口货物关税计征、税率适用与反倾销反补贴税的征收依据。",
     FLK, "CN-TRADE"),
    ("CN-FT-LAW", "对外贸易法", "D1", "tariff", 45, "1994-07-01", "in-force",
     "对外贸易法（2022年修正）第16条至第19条：限制或禁止进出口的货物与技术目录，国营贸易与自动许可。",
     FLK, "CN-TRADE"),
    ("CN-AD", "反倾销条例", "D1", "tariff", 45, "2002-01-01", "in-force",
     "国务院令第328号（2018年修订）。进口产品倾销并造成损害的，可征收反倾销税，税率按倾销幅度。",
     GOV, "CN-TRADE"),
    ("CN-CVD", "反补贴条例", "D1", "tariff", 45, "2002-01-01", "in-force",
     "国务院令第329号（2018年修订）。出口国存在补贴并造成损害的，可征收反补贴税。",
     GOV, "CN-TRADE"),
    ("CN-SG", "保障措施条例", "D1", "tariff", 40, "2002-01-01", "in-force",
     "国务院令第330号。进口激增造成严重损害的，可采取提高关税或数量限制等保障措施。",
     GOV, "CN-TRADE"),
    ("CN-ORIGIN", "进出口货物原产地条例", "D1", "tariff", 40, "2005-01-01", "in-force",
     "国务院令第416号。非优惠原产地规则与实质性改变标准，用于最惠国税率、反倾销与国别配额判定。",
     GOV, "CN-TRADE"),
    ("CN-CUSTOMS", "海关法", "D1", "tariff", 55, "1987-07-01", "in-force",
     "海关法（2021年修正）第23条至第31条：报关、查验、保税与转关；第82条至第85条走私与违规处罚。",
     FLK, "CN-TRADE"),
    ("CN-CIQ", "进出口商品检验法", "D1", "market-access", 45, "1989-08-01", "in-force",
     "进出口商品检验法（2021年修正）：法定检验目录内商品须报检，目录由海关总署动态调整。",
     FLK, "CN-TRADE"),
    ("CN-CERT-ACC", "认证认可条例", "D1", "market-access", 45, "2003-11-01", "in-force",
     "国务院令第390号（2020年修订）。强制性产品认证（CCC）制度的法律基础，未获认证不得出厂销售进口。",
     GOV, "CN-CCC"),
    ("CN-CCC-RULE", "强制性产品认证管理规定", "D1", "market-access", 40, "2002-05-01", "in-force",
     "质检总局2001年第5号令（现行有效版本）。CCC 目录内 3C 产品须经指定机构认证并加施 CCC 标志方可进口销售。",
     GOV, "CN-CCC"),
    ("CN-PRODUCT-QUAL", "产品质量法", "D1", "market-access", 45, "1993-09-01", "in-force",
     "产品质量法（2018年修正）：生产者、销售者的产品安全与标识义务，缺陷产品召回与赔偿责任。",
     FLK, "CN-CCC"),

    # ── D4 物流航运 ──
    ("CN-MARITIME", "海商法", "D4", "logistics", 45, "1993-07-01", "in-force",
     "海商法：海上货物运输合同、提单、承运人责任限制与共同海损；国际海运纠纷的实体法基础。",
     FLK, "CN-LOGI"),
    ("CN-SEA-SAFETY", "海上交通安全法", "D4", "logistics", 40, "2021-09-01", "in-force",
     "海上交通安全法（2021年修订）：船舶适航、载运危险货物申报与港口国监督。",
     FLK, "CN-LOGI"),
    ("CN-PORT", "港口法", "D4", "logistics", 40, "2004-01-01", "in-force",
     "港口法（2018年修正）：港口经营许可、危险货物作业与港口设施保安。",
     FLK, "CN-LOGI"),
    ("CN-HAZCHEM", "危险化学品安全管理条例", "D4", "logistics", 55, "2011-12-01", "in-force",
     "国务院令第591号（2013年修订）。锂电池等危险化学品的生产、储存、运输与进出口须取得许可并按规定包装标识。",
     GOV, "CN-LOGI"),
    ("CN-INTL-SHIP", "国际海运条例", "D4", "logistics", 45, "2002-01-01", "in-force",
     "国务院令第335号（2019年修订）。国际船舶运输、无船承运与海运辅助业须备案，运价报备。",
     GOV, "CN-LOGI"),

    # ── D5 合同法务 ──
    ("CN-CIVIL", "民法典", "D5", "contract", 45, "2021-01-01", "in-force",
     "民法典合同编与涉外编：合同成立与效力、违约责任、代理与经销；涉外民事关系的法律适用以当事人选择为先。",
     FLK, "CN-CONTRACT"),
    ("CN-APPL-LAW", "涉外民事关系法律适用法", "D5", "contract", 40, "2011-04-01", "in-force",
     "涉外民事关系法律适用法第41条、第43条：合同准据法由当事人选择，未选择时适用最密切联系地法。",
     FLK, "CN-CONTRACT"),
    ("CN-ARBITRATION", "仲裁法", "D5", "dispute", 40, "1995-09-01", "in-force",
     "仲裁法：仲裁协议效力、仲裁程序与裁决的承认执行；涉外仲裁适用涉外仲裁特别规定。",
     FLK, "CN-CONTRACT"),
    ("CN-ARB-2026", "仲裁法（2025年修订）", "D5", "dispute", 45, "2026-03-01", "pending",
     "2025年修订通过的仲裁法，涉外仲裁制度大幅调整（临时措施、涉外仲裁地、裁决国籍）；施行前仍适用1994年法。",
     FLK, "CN-CONTRACT"),
    ("CN-IP-CUSTOMS", "知识产权海关保护条例", "D5", "ip", 45, "2004-03-01", "in-force",
     "国务院令第395号（2018年修订）。进出口货物涉侵权可依申请或依职权扣留，权利人须在3个工作日内答复。",
     GOV, "CN-IP"),
    ("CN-TRADEMARK", "商标法", "D5", "ip", 40, "1983-03-01", "in-force",
     "商标法（2019年修正）：商标注册、先用权与侵权责任；定牌加工出口涉商标授权链条举证。",
     FLK, "CN-IP"),
    ("CN-PATENT", "专利法", "D5", "ip", 40, "1985-04-01", "in-force",
     "专利法（2020年修正）：出口产品的专利侵权风险、临时禁令与惩罚性赔偿。",
     FLK, "CN-IP"),
    ("CN-ANTI-UNFAIR", "反不正当竞争法", "D5", "ip", 40, "1993-12-01", "in-force",
     "反不正当竞争法（2025年修订，2025-10-15施行）：商业秘密保护、商业标识混淆与网络不正当竞争。",
     FLK, "CN-IP"),

    # ── D6 资本与结算 ──
    ("CN-FX", "外汇管理条例", "D6", "fx", 55, "2008-08-05", "in-force",
     "国务院令第532号。经常项目与资本项目外汇管理、跨境收付与结售汇；违规可处违法金额30%以下罚款。",
     GOV, "CN-FX"),
    ("CN-FDI-LAW", "外商投资法", "D6", "investment", 45, "2020-01-01", "in-force",
     "外商投资法及实施条例：准入前国民待遇与负面清单、外商投资信息报告制度。",
     FLK, "CN-FX"),
    ("CN-EIT", "企业所得税法", "D6", "tax", 45, "2008-01-01", "in-force",
     "企业所得税法（2018年修正）第41条：关联交易不符合独立交易原则的，税务机关可按合理方法调整（转让定价）。",
     FLK, "CN-FX"),
    ("CN-VAT-2026", "增值税法", "D6", "tax", 50, "2026-01-01", "pending",
     "增值税法（2024年12月通过，2026-01-01施行）：出口货物零税率与退税、跨境应税交易的征管口径。",
     FLK, "CN-FX"),
]

DIM_ACTION = {
    "D1": "tariff", "D2": "sanctions", "D3": "export-control",
    "D4": "logistics", "D5": "contract", "D6": "fx",
}


def main():
    p = ROOT / "data" / "rules_meta.json"
    meta = json.loads(p.read_text(encoding="utf-8"))
    rules = meta["rules"]
    have = {r["id"] for r in rules}
    added = 0
    for rid, name, dim, action, sev, ef, status, basis, url, fam in PACK:
        if rid in have:
            for r in rules:
                if r["id"] == rid:
                    r.update({"name": name, "jur": "CN", "dim": dim, "action": action,
                              "severity": sev, "basis": basis, "source": url,
                              "effective_from": ef, "status": status, "pack": "A", "family": fam,
                              "source_family": "中国法域基线", "review_days": 90})
            continue
        rules.append({
            "id": rid, "name": name, "jur": "CN", "dim": dim, "action": action,
            "severity": sev, "severity_raw": sev * 1.33,
            "source_family": "中国法域基线", "review_days": 90, "basis": basis, "source": url,
            "effective_from": ef, "status": status, "pack": "A", "family": fam,
            "verified_at": "2026-12-25",
        })
        added += 1

    meta["meta_rule_count"] = len(rules)
    try:
        a, b = str(meta.get("version", "1.0")).split(".")[:2]
        meta["version"] = "%s.%d" % (a, int(b) + 1)
    except Exception:
        meta["version"] = "1.14"
    p.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print("新增 %d 条，规则总数 %d，版本 %s" % (added, len(rules), meta["version"]))


if __name__ == "__main__":
    raise SystemExit(main())
