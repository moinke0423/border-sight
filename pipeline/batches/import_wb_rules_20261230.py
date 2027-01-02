# -*- coding: utf-8 -*-
"""入库：WorkBuddy「官方立法源与人工标注条目 2026-12-28」任务B/C 中与 3C 出海有对应关系的条目。

口径（库方统一分配）
  采用 9 条：JP 4（电波/电信规则修订、终端识别符号、SAR 容许值）、
             KR 4（RRA 认证公告、电动车充电器技术基准、EPR 施行规则、终端设备技术基准）、
             US 1（HTS 关税适用澄清）。
  其余 11 条（电话号码计划、对外广播无线台、传播障碍区域指定、消防设施类 NFPC/NFTC、
  国防半导体产业法）与「3C 产品出海义务」无对应关系，进 held 留痕，不入库。
  分值：遵五档锚点；认证/准入类 40（与库内 JP-DENPA、KR-EMC 同类）；回收 30（与 KR-RECYCLE 同类）；
        关税表澄清 20（属解释性文件，不改税率）。
  同族：电波/电信规则修订四条归一族（同一部法规的修订簇，不逐条抬高）；
        RRA 认证公告与终端设备技术基准、EPR 修订归「本国强制准入」既有族；
        电动车充电器技术基准、HTS 澄清各自独立族。

用法：python pipeline/import_wb_rules_20261230.py [--write]
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(r"C:\Users\Morse\Desktop\border-sight-git")
DATA = ROOT / "data"
NOTE = "WorkBuddy 官方立法源与人工标注条目（2026-12-28 交付，2026-12-30 核验入库）"

NEW = [
    {
        "id": "JP-DENPA-ORD-2026-138", "jur": "JP", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "JP_DENPA_RULE_2026", "review_days": 30,
        "name": "日本《电波法施行规则》修订省令（2026 年第 138 号）",
        "orig": ("ja", "電波法施行規則の一部を改正する省令（同一三八）"),
        "basis": "総務省令第 138 号（2026-12-25 官报公布），修订《电波法施行规则》。"
                 "无线设备取得技适证明所依据的规则条款随之变更，已在售与拟进口的无线产品须按新规则复核。",
        "source": "https://www.kanpo.go.jp/20261225/20261225g00280/20261225g002800159f.html",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "2026-12-25",
    },
    {
        "id": "JP-TELECOM-ORD-2026-137", "jur": "JP", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "JP_DENPA_RULE_2026", "review_days": 30,
        "name": "日本《电气通信事业法施行规则》修订省令（2026 年第 137 号）",
        "orig": ("ja", "電気通信事業法施行規則等の一部を改正する省令（同一三七）"),
        "basis": "総務省令第 137 号（2026-12-25 官报公布），修订《电气通信事业法施行规则》等。"
                 "接入公共电信网络的终端设备须符合修订后的技术条件。",
        "source": "https://www.kanpo.go.jp/20261225/20261225g00280/20261225g002800108f.html",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "2026-12-25",
    },
    {
        "id": "JP-TERMINAL-ID-2026-445", "jur": "JP", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "JP_DENPA_RULE_2026", "review_days": 30,
        "name": "日本终端设备识别符号条件告示修订（2026 年第 445 号）",
        "orig": ("ja", "端末設備等規則第九条の規定に基づく識別符号の条件等及び同令第三十六条において"
                         "準用する同令第九条に基づく自営電気通信設備に係る識別符号の条件等を定める件の一部を改正する件（同四四五）"),
        "basis": "総務省告示第 445 号（2026-12-25 官报公布），修订《终端设备等规则》第九条项下识别符号条件。"
                 "接入电信网络的终端须按新条件标注与申请识别符号。",
        "source": "https://www.kanpo.go.jp/20261225/20261225g00280/20261225g002800159f.html",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "2026-12-25",
    },
    {
        "id": "JP-SAR-2026-444", "jur": "JP", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "JP_DENPA_RULE_2026", "review_days": 30,
        "name": "日本无线设备人体电波暴露容许值告示修订（2026 年第 444 号）",
        "orig": ("ja", "無線設備規則で規定する人体にばく露される電波の許容値に係る総務大臣が別に告示する"
                         "無線設備を定める件の一部を改正する件（同四四四）"),
        "basis": "総務省告示第 444 号（2026-12-25 官报公布），修订《无线设备规则》项下人体电波暴露容许值适用范围。"
                 "手机、平板、无线耳机等贴近人体使用的设备须按修订后的适用设备范围做 SAR 评估。",
        "source": "https://www.kanpo.go.jp/20261225/20261225g00280/20261225g002800159f.html",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "2026-12-25",
    },
    {
        "id": "KR-RRA-NOTICE-2026-39", "jur": "KR", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "本国强制准入", "review_days": 30,
        "name": "韩国电波试验认证中心适合认证·适合登记公告（2026-39 号）",
        "orig": ("ko", "전파시험인증센터공고제2026-39호(방송통신기자재등의 적합인증, 적합등록, 해지)"),
        "basis": "국립전파연구원 전파시험인증센터 공고 제2026-39호（2026-12-28 官报公布），"
                 "就广播通信器材的适合认证、适合登记与解除作出规定。无线与通信类 3C 产品进入韩国市场须按此办理认证。",
        "source": "https://www.gwanbo.go.kr/",
        "effective_from": "", "status": "in-force", "source_level": "homepage",
        "date_basis": "official-page", "published": "2026-12-28",
    },
    {
        "id": "KR-EVCHARGER-TS-2026-159", "jur": "KR", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "KR_EVCHARGER_TS", "review_days": 30,
        "name": "韩国电动汽车充电器技术基准修订告示（2026-159 号）",
        "orig": ("ko", "산업통상부고시제2026-159호(전기자동차 충전기 기술기준 일부개정 고시)"),
        "basis": "산업통상부 고시 제2026-159호（2026-12-24 官报公布），修订电动汽车充电器技术基准。"
                 "充电器与充电模块属 3C 强相关品类，出口韩国须按修订后的技术基准做型式确认。",
        "source": "https://www.gwanbo.go.kr/",
        "effective_from": "", "status": "in-force", "source_level": "homepage",
        "date_basis": "official-page", "published": "2026-12-24",
    },
    {
        "id": "KR-EPR-RULE-2026-74", "jur": "KR", "dim": "D1", "action": "market-access",
        "severity": 30, "family": "本国强制准入", "review_days": 30,
        "name": "韩国《电气电子产品及汽车资源循环法》施行规则修订（2026 年第 74 号）",
        "orig": ("ko", "기후에너지환경부령제74호(전기·전자제품 및 자동차의 자원순환에 관한 법률 시행규칙 일부 개정령)"),
        "basis": "기후에너지환경부령 제74호（2026-12-10 官报公布），修订《电气·电子产品及汽车资源循环法》施行规则，"
                 "涉及生产者责任回收（EPR）义务的申报与履行程序。电子产品出口韩国并投放市场者须履行回收登记。",
        "source": "https://www.gwanbo.go.kr/",
        "effective_from": "", "status": "in-force", "source_level": "homepage",
        "date_basis": "official-page", "published": "2026-12-10",
    },
    {
        "id": "KR-TERMINAL-TS-2026-10", "jur": "KR", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "本国强制准入", "review_days": 30,
        "name": "韩国终端设备技术基准修订告示（2026-10 号）",
        "orig": ("ko", "국립전파연구원고시제2026-10호(단말장치 기술기준 일부개정)"),
        "basis": "국립전파연구원 고시 제2026-10호（2026-12-07 官报公布），修订终端设备技术基准。"
                 "接入韩国通信网的手机、平板、路由器等终端须符合修订后的技术基准。",
        "source": "https://www.gwanbo.go.kr/",
        "effective_from": "", "status": "in-force", "source_level": "homepage",
        "date_basis": "official-page", "published": "2026-12-07",
    },
    {
        "id": "US-HTS-CLARIFY-2026-24712", "jur": "US", "dim": "D1", "action": "tariff",
        "severity": 20, "family": "USTR_PROC_11052", "review_days": 30,
        "name": "美国 HTS 第 11052 号公告项下关税适用澄清公告（2026-24712）",
        "orig": ("en", "Notice of Clarifications to the Harmonized Tariff Schedule of the United States "
                        "for Duties Imposed by Presidential Proclamation 11052"),
        "basis": "美国联邦公报 2026-24712（2026-12-07 发布），就第 11052 号公告项下关税的适用口径作出澄清，"
                 "涉及 8541.42、8541.43 等税号半导体器件与 9903.45.52/53 项下征税范围。属解释性文件，不新增税率。",
        "source": "https://www.federalregister.gov/documents/2026/12/07/2026-24712/notice-of-clarifications-to-the-harmonized-tariff-schedule-of-the-united-states-for-duties-imposed",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "2026-12-07",
    },
]

HELD = [
    ("JP-TELEPHONE-NUMBER-PLAN-2026-440", "JP", "电气通信番号计划一部变更（総務四四〇）", "号码资源规划，非产品义务"),
    ("JP-OVERSEAS-BROADCAST-2026-429", "JP", "对海外日籍居民广播无线电台运用（総務四二九）", "广播业务运用，非产品义务"),
    ("JP-PROPAGATION-ZONE-2026-424", "JP", "电波传播障碍防止区域指定（総務四二四）", "区域规划，非产品义务"),
    ("JP-PROPAGATION-ZONE-2026-425", "JP", "电波传播障碍防止区域指定等一部改正（同四二五）", "区域规划，非产品义务"),
    ("KR-NFPC-607-2026-36", "KR", "电气储存设施消防安全性能基准（NFPC 607）修订", "建筑消防设施标准，非消费电子义务"),
    ("KR-NFPC-505-2026-35", "KR", "无线通信辅助设备消防安全性能基准（NFPC 505）修订", "消防无线辅助设备，非消费电子义务"),
    ("KR-NFTC-505-2026-68", "KR", "无线通信辅助设备消防安全技术基准（NFTC 505）修订公告", "同上"),
    ("KR-NFTC-607-2026-66", "KR", "电气储存设施消防安全技术基准（NFTC 607）修订公告", "同上"),
    ("KR-DEFENSE-SEMI-DECREE-36908", "KR", "国防半导体培育及支援法施行令", "军民产业促进政策，非民用 3C 出口义务"),
    ("KR-DEFENSE-SEMI-RULE-1241", "KR", "国防半导体培育及支援法施行规则制定令", "同上"),
    ("KR-NFTC-505-2026-60", "KR", "无线通信辅助设备消防安全技术基准（NFTC 505）修订公告", "同上"),
]


def dump(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def main():
    write = "--write" in sys.argv
    meta_p = DATA / "rules_meta.json"
    orig_p = DATA / "rules_orig.json"
    meta = json.loads(meta_p.read_text(encoding="utf-8"))
    orig = json.loads(orig_p.read_text(encoding="utf-8"))
    have = {r["id"] for r in meta["rules"]}

    added, skip = [], []
    for r in NEW:
        if r["id"] in have:
            skip.append(r["id"])
            continue
        rec = {k: v for k, v in r.items() if k not in ("orig", "published")}
        rec["pack"] = "WB-RULES"
        rec["pack_note"] = NOTE
        rec["published"] = r["published"]
        added.append(rec)

    print("新增 %d 条，跳过已存在 %d 条" % (len(added), len(skip)))
    for r in added:
        print("  %-28s %-3s %-3s %-3s %s  族=%s" % (r["id"], r["jur"], r["dim"], r["severity"],
                                                    r["name"][:30], r.get("family")))
    print("held（与 3C 出海无对应，仅留痕）%d 条" % len(HELD))

    if not write:
        print("\n[dry-run] 未写入，加 --write 落盘")
        return 0

    for p in (meta_p, orig_p):
        shutil.copy2(p, p.with_suffix(p.suffix + ".bak_wb20261230"))

    meta["rules"] = meta["rules"] + added
    meta["meta_rule_count"] = len(meta["rules"])
    dump(meta_p, meta)
    for r in NEW:
        lang, o = r["orig"]
        orig[r["id"]] = {"l": lang, "o": o}
    dump(orig_p, orig)

    held_p = DATA / "wb_held_20261230.json"
    dump(held_p, {"generated": "2026-12-30", "reason": "与 3C 产品出海义务无对应关系，按项目口径不入库",
                  "items": [{"id": i, "jur": j, "title_cn": t, "why": w} for i, j, t, w in HELD]})
    print("\n已写入 rules_meta.json：库内 %d 条；rules_orig.json 增 %d 条；held 见 %s"
          % (len(meta["rules"]), len(NEW), held_p.name))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
