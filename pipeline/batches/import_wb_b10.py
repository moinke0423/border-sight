# -*- coding: utf-8 -*-
"""入库：WorkBuddy 第 10 批「字段级源台账与坏源替换」。

分三段落盘，逐段都可单独核：
  1. data/news_sources.json —— 加 11 个实测可达的官方源，另修正纳米比亚那条失效地址；
  2. data/rules_meta.json   —— 收 9 条 B 档 3C 国内法（黑山 3、冰岛 3、格鲁吉亚 3）；
  3. data/wb_b10_gaps.json  —— 124 行缺口与已试 URL 留档，只作证据，不上页面。

口径：
  语言不在词库八语（en/zh/es/fr/ar/ru/ja/ko）内、或条目只是条文改动的源，mode 写 index：
  照样拉一次并记状态，不进新闻计分，避免用本地语言标题空撞词库。
  间歇性拒连或证书链不完整的源带 soft / tls: insecure 标记，失败不计入「源正常」分母。
  ready=false 的 23 国（A 档 19 国 + B 档 4 国 feed 可达但窗口 0 条）不进配置，只在缺口表留痕。

用法：python pipeline/import_wb_b10.py [--write]
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(r"C:\Users\Morse\Desktop\border-sight-git")
DATA = ROOT / "data"
WB = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的"
          r"\第10批_字段级源台账与坏源替换_2027-01-01")
NOTE = "WorkBuddy 第 10 批字段级源台账（2027-01-01 交付，2027-01-02 复测入库）"

NEWS = [
    {
        "jur": "AUT", "country": "奥地利",
        "org": "奥地利联邦总理府 RIS 开放数据（Bundesrecht 检索）",
        "url": "https://data.bka.gv.at/ris/api/v2.6/Bundesrecht?Applikation=BrKons&Suchworte=Batterienverordnung",
        "type": "json", "lang": "de", "mode": "index", "category": "gazette",
        "items_21d": 18,
        "note": "2027-01-02 接入：第10批 G1 实测入口；RIS 开放数据按 Batterienverordnung 检索，"
                "条目为现行条文与修订（最近变更 2026-12-28），作索引留档，不进新闻计分",
        "ua": "browser", "timeout": 40,
    },
    {
        "jur": "CAN", "country": "加拿大",
        "org": "加拿大边境服务署 CBSA 新闻（官方 Atom API）",
        "url": "https://api.io.canada.ca/io-server/gc/news/en/v2?dept=canadaborderservicesagency"
               "&sort=publishedDate&orderBy=desc&publishedDate%3E=2021-07-23&pick=50&format=atom"
               "&atomtitle=Canada%20Border%20Services%20Agency",
        "type": "atom", "lang": "en", "mode": "score", "category": "regulator",
        "items_21d": 5,
        "note": "2027-01-02 接入：第10批 G1 实测入口；CBSA 查缉与口岸执法通报，英文正文型",
        "ua": "browser", "timeout": 40,
    },
    {
        "jur": "EST", "country": "爱沙尼亚",
        "org": "爱沙尼亚经济与通信部 新闻 RSS",
        "url": "https://www.mkm.ee/rss-feeds/rss.xml",
        "type": "rss", "lang": "et", "mode": "index", "category": "government",
        "items_21d": 6,
        "note": "2027-01-02 接入：第10批 G1 实测入口；爱沙尼亚语正文，词库无该语种，作索引留档",
        "ua": "browser", "timeout": 30,
    },
    {
        "jur": "IDN", "country": "印度尼西亚",
        "org": "印度尼西亚贸易部 新闻 RSS",
        "url": "https://www.kemendag.go.id/rss.xml",
        "type": "rss", "lang": "id", "mode": "index", "category": "government",
        "items_21d": 20,
        "note": "2027-01-02 接入：第10批 G1 实测入口；印尼语正文，词库无该语种，作索引留档",
        "ua": "browser", "timeout": 30,
    },
    {
        "jur": "LKA", "country": "斯里兰卡",
        "org": "斯里兰卡海关 通告 RSS",
        "url": "https://www.customs.gov.lk/feed/",
        "type": "rss", "lang": "en", "mode": "score", "category": "regulator",
        "items_21d": 3,
        "note": "2027-01-02 接入：第10批 G1 实测入口；海关程序与系统通告，英文正文型",
        "ua": "browser", "timeout": 30,
    },
    {
        "jur": "PAK", "country": "巴基斯坦",
        "org": "巴基斯坦联合通讯社 APP 新闻 RSS",
        "url": "https://www.app.com.pk/feed/",
        "type": "rss", "lang": "en", "mode": "score", "category": "government",
        "items_21d": 10,
        "note": "2027-01-02 接入：第10批 G1 实测入口；国家通讯社英文稿，"
                "本机间歇被重置，列为备用源，失败不计入健康度",
        "ua": "browser", "timeout": 30, "soft": True,
    },
    {
        "jur": "ROU", "country": "罗马尼亚",
        "org": "罗马尼亚经济部 新闻 RSS",
        "url": "https://economie.gov.ro/feed/",
        "type": "rss", "lang": "ro", "mode": "index", "category": "government",
        "items_21d": 10,
        "note": "2027-01-02 接入：第10批 G1 实测入口；罗马尼亚语正文，词库无该语种，作索引留档",
        "ua": "browser", "timeout": 30,
    },
    {
        "jur": "LVA", "country": "拉脱维亚",
        "org": "拉脱维亚立法数据库 likumi.lv 法规 RSS",
        "url": "https://likumi.lv/rss/sst.xml",
        "type": "rss", "lang": "lv", "mode": "index", "category": "gazette",
        "items_21d": 39,
        "note": "2027-01-02 接入：第10批 G2 实测入口；拉脱维亚语法规标题，作索引留档",
        "ua": "browser", "timeout": 30,
    },
    {
        "jur": "TLS", "country": "东帝汶",
        "org": "东帝汶司法部 新闻 RSS",
        "url": "https://www.mj.gov.tl/rss.xml",
        "type": "rss", "lang": "pt", "mode": "index", "category": "government",
        "items_21d": 1,
        "note": "2027-01-02 接入：第10批 G2 实测入口；德顿语与葡萄牙语正文，作索引留档",
        "ua": "browser", "timeout": 30,
    },
    {
        "jur": "COG", "country": "刚果(布)",
        "org": "刚果共和国政府 新闻 RSS",
        "url": "https://www.gouvernement.cg/feed",
        "type": "rss", "lang": "fr", "mode": "score", "category": "government",
        "items_21d": 3,
        "note": "2027-01-02 接入：第10批 G2 实测入口；法语正文型",
        "ua": "browser", "timeout": 30,
    },
    {
        "jur": "LSO", "country": "莱索托",
        "org": "莱索托政府 新闻 RSS",
        "url": "https://www.gov.ls/feed",
        "type": "rss", "lang": "en", "mode": "score", "category": "government",
        "items_21d": 10,
        "note": "2027-01-02 接入：第10批 G2 实测入口；英文正文型，"
                "该站证书链不完整（浏览器可开、requests 报证书错），单源放宽校验",
        "ua": "browser", "timeout": 30, "tls": "insecure", "soft": True,
    },
]

# 纳米比亚原条目指向 parliament.na/feed，实测 0 条；同一站点的 /rss 实测 8 条，直接改地址
NAM_FIX = {"jur": "NAM", "url": "https://www.parliament.na/rss", "items_21d": 8,
           "note": "2027-01-02 修正：原 /feed 实测 0 条，改同站 /rss（第10批 G2 复测入口）"}

RULES = [
    {
        "id": "ME-BATT-MARK-187-2026", "jur": "ME", "dim": "D1", "action": "obligation",
        "severity": 30, "family": "ME_BATTERY_EPR", "review_days": 30,
        "name": "黑山《电池回收标识与回收信息提供方式规则》（第 187/2026 号公报）",
        "orig": ("sr", "Pravilnik o označavanju i načinu pružanja informacija o recikliranju baterija"),
        "basis": "Službeni list Crne Gore br. 187/2026（环境保护部制定，登记号 3071）。"
                 "在售电池与含电池产品须按本规则标识回收方式并提供回收信息，包装与说明须作相应调整。",
        "source": "https://www.sluzbenilist.me/propisi/401170",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "",
    },
    {
        "id": "ME-BATT-PLACE-15-2010", "jur": "ME", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "本国强制准入", "review_days": 30,
        "name": "黑山《电池与蓄电池市场投放申报、回收处理体系设立与运行条例》（第 15/2010 号公报）",
        "orig": ("sr", "Uredba o načinu i postupku prijave stavljanja baterija i akumulatora na tržište, "
                       "osnivanja sistema preuzimanja, sakupljanja i obrade istrošenih baterija i akumulatora"),
        "basis": "Službeni list Crne Gore br. 15/2010。电池与蓄电池投放黑山市场前须向主管机关申报，"
                 "并设立或加入回收、收集与处理体系；未申报不得上市。",
        "source": "https://www.sluzbenilist.me/propisi/303553",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "",
    },
    {
        "id": "ME-EEE-PLACE-2026", "jur": "ME", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "本国强制准入", "review_days": 30,
        "name": "黑山《电气电子设备市场投放申报、废弃物回收处理体系设立与运行条例》",
        "orig": ("sr", "Uredba o načinu i postupku prijave stavljanja električnih i elektronskih proizvoda "
                       "na tržište, osnivanja sistema preuzimanja, sakupljanja i obrade otpada od električnih "
                       "i elektronskih proizvoda"),
        "basis": "Službeni list Crne Gore（登记号 339067）。电气电子设备投放黑山市场须申报并履行"
                 "废弃物（WEEE）回收处理体系义务，含生产者责任与回收费用。",
        "source": "https://www.sluzbenilist.me/propisi/339067",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "",
    },
    {
        "id": "IS-WASTE-63-2014", "jur": "IS", "dim": "D1", "action": "obligation",
        "severity": 30, "family": "IS_WEEE_BATT", "review_days": 30,
        "name": "冰岛《废物处理法修订》（第 63/2014 号，转化 2008/98/EB、电池与电气电子设备）",
        "orig": ("is", "LÖG nr. 63/2014 um breytingu á lögum nr. 55/2003, um meðhöndlun úrgangs "
                       "(innleiðing tilskipunar 2008/98/EB, rafhlöður og rafgeymar, raf- og rafeindatæki)"),
        "basis": "Stjórnartíðindi nr. 63/2014，修订《废物处理法》第 55/2003 号，落实欧盟 2008/98/EB 废弃物框架，"
                 "并把电池、蓄电池与电气电子设备（raf- og rafeindatæki）纳入回收与处理义务。",
        "source": "https://www.island.is/stjornartidindi/nr/d79c31fb-eb48-41a5-ae10-f3b9f19271cb",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "",
    },
    {
        "id": "IS-TELECOM-70-2022", "jur": "IS", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "本国强制准入", "review_days": 30,
        "name": "冰岛《电信法》（第 70/2022 号）",
        "orig": ("is", "LÖG nr. 70/2022 um fjarskipti"),
        "basis": "Stjórnartíðindi nr. 70/2022。接入冰岛公共电信网的终端与无线电设备须符合该法及配套技术条件，"
                 "投放市场前须满足设备注册与电磁兼容要求。",
        "source": "https://www.island.is/stjornartidindi/nr/071f9e66-7028-4720-85c3-9e6293658c98",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "",
    },
    {
        "id": "IS-TELECOM-39-2007", "jur": "IS", "dim": "D1", "action": "market-access",
        "severity": 40, "family": "本国强制准入", "review_days": 30,
        "name": "冰岛《电信法修订》（第 39/2007 号）",
        "orig": ("is", "LÖG nr. 39/2007 um breytingu á lögum um fjarskipti, nr. 81/2003"),
        "basis": "Stjórnartíðindi nr. 39/2007，修订《电信法》第 81/2003 号，调整电信终端设备与网络接入的技术条件。",
        "source": "https://www.island.is/stjornartidindi/nr/6c09ef78-bce7-43b2-8cda-fcccb1003a22",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "",
    },
    {
        "id": "GE-CUSTOMS-BATT", "jur": "GE", "dim": "D1", "action": "tariff",
        "severity": 20, "family": "GE_CUSTOMS_BATTERY", "review_days": 30,
        "name": "格鲁吉亚《海关法典修订法》（含电池与蓄电池条款）",
        "orig": ("ka", "საქართველოს საბაჟო კოდექსში დამატებებისა და ცვლილებების შესახებ"),
        "basis": "საქართველოს საკანონმდებლო მაცნე 第 17464 号文件，修订《海关法典》，"
                 "正文含电池（ბატარეა）相关归类与申报条款，涉含电池 3C 产品的报关口径。",
        "source": "https://www.matsne.gov.ge/ka/document/view/17464",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "",
    },
    {
        "id": "GE-EEE-WASTE-326-2020", "jur": "GE", "dim": "D1", "action": "obligation",
        "severity": 30, "family": "GE_EEE_WASTE", "review_days": 30,
        "name": "格鲁吉亚《电气电子设备废弃物管理技术法规修订》（2020 年 5 月 25 日第 326 号政府决议修订）",
        "orig": ("ka", "„ელექტრო და ელექტრონული მოწყობილობების ნარჩენების მართვის შესახებ ტექნიკური "
                       "რეგლამენტის დამტკიცების თაობაზე“ საქართველოს მთავრობის 2020 წლის 25 მაისის "
                       "№326 დადგენილებაში ცვლილების შეტანის შესახებ"),
        "basis": "საქართველოს საკანონმდებლო მაცნე 第 7022386 号文件，修订第 326 号政府决议批准的"
                 "《电气电子设备废弃物管理技术法规》，调整生产者回收义务与申报口径。",
        "source": "https://www.matsne.gov.ge/ka/document/view/7022386",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "",
    },
    {
        "id": "GE-ENERGY-LABEL-6497245", "jur": "GE", "dim": "D1", "action": "market-access",
        "severity": 30, "family": "GE_ENERGY_LABEL", "review_days": 30,
        "name": "格鲁吉亚《热水器、热水储罐与太阳能板成套设备能效标识技术法规》",
        "orig": ("ka", "„ტექნიკური რეგლამენტის – წყლის გამათბობლის, ცხელი წყლის შემნახველი ავზის და "
                       "წყლის გამათბობლისა და მზის პანელის კომპლექტების ენერგოეტიკეტირების წესის "
                       "დამტკიცების შესახებ“"),
        "basis": "საქართველოს საკანონმდებლო მაცნე 第 6497245 号文件，规定热水器、热水储罐与"
                 "太阳能板成套设备的能效标识规则，投放格鲁吉亚市场须按规则加贴能效标签。",
        "source": "https://www.matsne.gov.ge/ka/document/view/6497245",
        "effective_from": "", "status": "in-force", "source_level": "direct",
        "date_basis": "official-page", "published": "",
    },
]


def dump(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")


def main():
    write = "--write" in sys.argv
    src_p = DATA / "news_sources.json"
    cfg = json.loads(src_p.read_text(encoding="utf-8"))
    have_url = {s.get("url") for s in cfg["sources"]}
    have_jur_org = {(s.get("jur"), s.get("org")) for s in cfg["sources"]}

    add, skip = [], []
    for s in NEWS:
        if s["url"] in have_url or (s["jur"], s["org"]) in have_jur_org:
            skip.append(s["jur"])
            continue
        rec = {"jur": s["jur"], "country": s["country"], "org": s["org"], "url": s["url"],
               "type": s["type"], "lang": s["lang"], "mode": s["mode"], "official": True,
               "weight": 1.2, "category": s["category"], "items_21d": s["items_21d"],
               "note": s["note"], "ua": s["ua"], "timeout": s["timeout"]}
        for k in ("soft", "tls"):
            if s.get(k):
                rec[k] = s[k]
        add.append(rec)

    nam = [s for s in cfg["sources"] if s.get("jur") == "NAM"]
    print("新闻源：新增 %d 条，跳过重复 %d 条；纳米比亚现有 %d 条" % (len(add), len(skip), len(nam)))
    for s in add:
        print("  %-4s %-12s %-5s %-5s %2d 条/21d  %s" % (s["jur"], s["org"][:12], s["type"],
                                                          s["mode"], s["items_21d"], s["note"][:28]))

    meta_p = DATA / "rules_meta.json"
    orig_p = DATA / "rules_orig.json"
    meta = json.loads(meta_p.read_text(encoding="utf-8"))
    orig = json.loads(orig_p.read_text(encoding="utf-8"))
    have_id = {r["id"] for r in meta["rules"]}
    r_add, r_skip = [], []
    for r in RULES:
        if r["id"] in have_id or any(x.get("source") == r["source"] for x in meta["rules"]):
            r_skip.append(r["id"])
            continue
        rec = {k: v for k, v in r.items() if k not in ("orig", "published")}
        rec["pack"] = "WB-B10"
        rec["pack_note"] = NOTE
        rec["published"] = r["published"]
        r_add.append(rec)
    print("\n规则：新增 %d 条，跳过 %d 条" % (len(r_add), len(r_skip)))
    for r in r_add:
        print("  %-26s %-3s %-3s 分 %-2d 族 %-16s %s" % (r["id"], r["jur"], r["dim"], r["severity"],
                                                        r["family"], r["name"][:32]))

    if not write:
        print("\n[dry-run] 未写入，加 --write 落盘")
        return 0

    shutil.copy2(src_p, src_p.with_suffix(".json.bak_wb_b10"))
    cfg["sources"] = [s for s in cfg["sources"] if s.get("url") != NAM_FIX["url"]] + add
    for s in cfg["sources"]:
        if s.get("jur") == "NAM":
            s["url"] = NAM_FIX["url"]
            s["items_21d"] = NAM_FIX["items_21d"]
            s["note"] = NAM_FIX["note"]
    cfg["meta"]["count"] = len(cfg["sources"])
    cfg["meta"]["updated"] = "2027-01-02"
    cfg["meta"]["note"] = cfg["meta"]["note"] + \
        "｜2027-01-02 并入第10批 11 个源（其中 6 个 mode=index：本地语言或条文索引，只登记不计分）。"
    dump(src_p, cfg)

    for p in (meta_p, orig_p):
        shutil.copy2(p, p.with_suffix(p.suffix + ".bak_wb_b10"))
    meta["rules"] = meta["rules"] + r_add
    meta["meta_rule_count"] = len(meta["rules"])
    dump(meta_p, meta)
    for r in RULES:
        lang, o = r["orig"]
        orig[r["id"]] = {"l": lang, "o": o}
    dump(orig_p, orig)

    # 缺口与已试 URL：124 行逐国留档（A 档 23 + B 档 101），只作证据，不进页面
    import csv
    gaps = []
    with (WB / "缺口与已试URL.csv").open(encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            gaps.append({k: (v or "").strip() for k, v in row.items()})
    dump(DATA / "wb_b10_gaps.json", {
        "generated": "2027-01-01",
        "source": "WorkBuddy 第 10 批 · 缺口与已试URL.csv",
        "note": "逐国列出已试官方入口、状态码与备用路线；ready=false 的法域据此留痕，不写入 news_sources.json。",
        "count": len(gaps),
        "rows": gaps,
    })

    print("\n已写入 news_sources.json：%d 个源（+%d）；rules_meta 库内 %d 条；缺口留档 %d 行"
          % (len(cfg["sources"]), len(add), len(meta["rules"]), len(gaps)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
