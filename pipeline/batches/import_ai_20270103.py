# -*- coding: utf-8 -*-
"""入库：2027-01-03 补源批次（混元 / GLM / DeepSeek 三家交付，2027-01-02 复测入库）。

三段各自可单独核：
  1. data/news_sources.json —— 加 9 个官方新闻入口，替换 1 个已失效入口（挪威 lovdata 405）；
  2. data/auto_rules.json   —— 收 DeepSeek 20 条 3C 技术法规与合格评定（11 个法域）；
  3. 规则库版本由 compile.py 按「进分规则集合变化」自动递增，不在此处手写。

人工批次规则一律落 auto_rules.json（与第 11、12 批同路），from_engine 以 wb_ 开头，
日更滚动裁撤时按此前缀跳过，不会被 730 天窗口清出累积库。

复测口径（本机 2027-01-02 直连，UA 走浏览器）：
  交付方给的 http_status 一律重测；只有重测 200、且原文或列表可解析的才写入。
  语种不在词库八语（en/zh/es/fr/ar/ru/ja/ko）内的源，mode 一律写 index：照抓、留档、
  记健康，不进新闻计分，避免本地语言标题空撞词库（第 10 批定下的口径）。

评分映射（DeepSeek 只给了文号、原文与生效日，维度与分值按本平台规则库定）：
  强制准入／型式核准／合格评定 → D1 贸易合规，market-access，40 分；
  能效标识类 → D1，obligation，35 分；
  尚未生效的通报草案（萨尔瓦多三条）→ status=not-yet，30 分，不计入当期。

用法：python pipeline/batches/import_ai_20270103.py [--write]
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "data"

HY = Path(r"C:\Users\Morse\WorkBuddy\2026-12-19-12-41-50\BORDER-SIGHT_补源_20270103\混元")
GLM = Path(r"C:\Users\Morse\WorkBuddy\2027-01-02-10-00-09\BORDER-SIGHT_补源_20270103\GLM")
DS = Path(r"C:\Users\Morse\WorkBuddy\2027-01-02-10-00-48\BORDER-SIGHT_补源_20270103\DeepSeek")

NOTE = "2027-01-03 接入：混元/GLM 20270103 补源批次交付，2027-01-02 本机复测"

# 混元 7 条 + GLM 新增 2 条（伊拉克央行、罗马尼亚政府门户）
NEWS = [
    {"jur": "ARG", "country": "阿根廷", "org": "阿根廷政府新闻门户 argentina.gob.ar（总统府）",
     "url": "https://www.argentina.gob.ar/noticias", "type": "html_list", "lang": "es",
     "mode": "score", "category": "government", "items_21d": 16,
     "selector": "a[href*=\"/noticias/\"]",
     "note": NOTE + "：混元交付；政府新闻列表，静态含发布日期与详情页，21 天内 16 条"},
    {"jur": "ARG", "country": "阿根廷", "org": "阿根廷能源国务秘书处（economia/energia）",
     "url": "https://www.argentina.gob.ar/economia/energia", "type": "html_list", "lang": "es",
     "mode": "score", "category": "regulator", "items_21d": 3,
     "selector": "a[href*=\"/noticias/\"]",
     "note": NOTE + "：混元交付；能源与储能、能效发布，命中电池与能效题材"},
    {"jur": "DOM", "country": "多米尼加", "org": "多米尼加总统府（Presidencia de la República）",
     "url": "https://www.presidencia.gob.do/noticias", "type": "html_list", "lang": "es",
     "mode": "score", "category": "government", "items_21d": 18,
     "selector": "a[href*=\"/noticias/\"]",
     "note": NOTE + "：混元与 GLM 分别交付同一入口，合并为一条；"
                     "该法域监管机构（DGII、海关、BCRD 等）全站 403 或拒连，总统府为唯一可达且带日期的官方动态"},
    {"jur": "PER", "country": "秘鲁", "org": "秘鲁电信监管局 OSIPTEL（gob.pe 官方 RSS）",
     "url": "https://www.gob.pe/busquedas.rss?institucion%5B%5D=osiptel&contenido%5B%5D=noticias",
     "type": "rss", "lang": "es", "mode": "score", "category": "regulator", "items_21d": 8,
     "selector": "",
     "note": NOTE + "：混元交付；移动通信、资费与电信处罚口径"},
    {"jur": "PER", "country": "秘鲁", "org": "秘鲁交通通信部 MTC（gob.pe 官方 RSS）",
     "url": "https://www.gob.pe/busquedas.rss?institucion%5B%5D=mtc&contenido%5B%5D=noticias",
     "type": "rss", "lang": "es", "mode": "score", "category": "government", "items_21d": 25,
     "selector": "",
     "note": NOTE + "：混元交付；通信基础设施与运输政策"},
    {"jur": "MAR", "country": "摩洛哥", "org": "摩洛哥海关与间接税局 ADII（Actualités）",
     "url": "https://www.douane.gov.ma/web/adii/actualites", "type": "html_list", "lang": "fr",
     "mode": "score", "category": "customs", "items_21d": 9,
     "selector": "a[href*=\"/web/adii/w/\"]",
     "note": NOTE + "：混元交付；关税、消费税与海关监管细则原文直链"},
    {"jur": "LTU", "country": "立陶宛", "org": "立陶宛国家税务监察局 VMI（税务新闻）",
     "url": "https://www.vmi.lt/evmi/mokesciu-naujienos", "type": "html_list", "lang": "lt",
     "mode": "index", "category": "government", "items_21d": 10,
     "selector": "a[href*=\"/content/\"]",
     "note": NOTE + "：混元交付；立陶宛语不在词库八语内，按第 10 批口径由 score 降为 index，"
                     "照抓留档计入健康度，不进新闻计分"},
    {"jur": "IRQ", "country": "伊拉克", "org": "伊拉克中央银行（Central Bank of Iraq）",
     "url": "https://cbi.iq/news", "type": "html_list", "lang": "ar",
     "mode": "score", "category": "regulator", "items_21d": 21,
     "selector": "a[href*=\"/news/view/\"]",
     "note": NOTE + "：GLM 交付；旧入口 ina.iq 系列返回 403 或无更新，保留其联通性但以央行新闻为主入口，"
                     "外汇与金融监管口径"},
    {"jur": "ROU", "country": "罗马尼亚", "org": "罗马尼亚政府门户（Guvernul României 新闻）",
     "url": "https://gov.ro/ro/stiri", "type": "html_list", "lang": "ro",
     "mode": "index", "category": "government", "items_21d": 5,
     "selector": "a[href*=\"/ro/stiri/\"]",
     "note": NOTE + "：GLM 交付；罗马尼亚语不在词库八语内，mode 写 index。"
                     "经济部 economie.gov.ro 本机复测仍 200，故保留原源，本入口作政府口径的第二源"},
]

# 挪威：lovdata 判决 feed 本机复测 405，换成 GLM 交付的央行新闻（口径为监管机构，非财政部）
NOR_FIX = {
    "old_url": "https://lovdata.no/feed?data=newJudgements&type=RSS",
    "url": "https://www.norges-bank.no/en/news-events/news/",
    "org": "挪威央行 Norges Bank（新闻与通告）",
    "lang": "en", "mode": "index", "items_21d": 5,
    "selector": "a[href*=\"/news-events/news/\"]",
    "note": NOTE + "：GLM 交付；原 lovdata 判决 feed 复测 405 且内容为法院判决而非法规，"
                   "regjeringen.no 403、toll.no 列表无日期，改挂央行新闻与通告（含 Circulars）。"
                   "口径为监管机构而非财政部／贸工部，属已知缺陷，待有可达入口再换",
}

# DeepSeek 20 条：维度与分值按本平台规则定，其余字段照交付
DIM_BY_ID = {
    "MUS-3C-02": ("obligation", 35),   # 能效标识
    "SLV-3C-01": ("market-access", 30),  # 未生效草案
    "SLV-3C-02": ("market-access", 30),
    "SLV-3C-03": ("market-access", 30),
}
ENGINE = "wb_ds3c_20270103"
DIM_BASIS = "D1 贸易合规：技术法规、合格评定与市场准入"


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def dump(p, obj, indent=None):
    """规则库与累积库一律紧凑写盘，与日更链路同一格式，避免整份重排的假改动。"""
    Path(p).write_text(json.dumps(obj, ensure_ascii=False, indent=indent,
                                 **({} if indent else {"separators": (",", ":")})), encoding="utf-8")


def rule_rec(r):
    action, sev = DIM_BY_ID.get(r["rule_id"], ("market-access", 40))
    lang = r.get("evidence_lang") or "en"
    cn = r.get("country", "")
    oblig = ("中国 3C 企业向%s出口该法规覆盖的产品时，须满足%s的准入要求，"
             "并按当地合格评定程序办理型式核准、登记或声明。" % (cn, r["name"]))
    basis = oblig
    if r.get("doc_no"):
        basis += "｜文号：%s" % r["doc_no"]
    if r.get("issuer"):
        basis += "｜发布机构：%s" % r["issuer"]
    if r.get("published"):
        basis += "｜发布日：%s" % r["published"]
    if r.get("effective_from"):
        basis += "｜施行日：%s" % r["effective_from"]
    if r.get("hit_products"):
        basis += "｜适用产品：%s" % "、".join(r["hit_products"])
    quote = (r.get("evidence_quote") or "").strip()
    if quote:
        basis += "｜原文证据（%s）：%s" % (lang, quote)
    if r.get("note"):
        basis += "｜说明：%s" % r["note"].strip()
    return {
        "id": r["rule_id"],
        "name": r["name"],
        "jur": r["jur"],
        "dim": "D1",
        "action": action,
        "severity": sev,
        "family": r["rule_id"],
        "basis": basis,
        "obligation": oblig,
        "source": r["official_url"],
        "status": r.get("status") or "in-force",
        "role": "dest",
        "source_level": "direct",
        "review_days": 30,
        "symbol": r.get("doc_no", ""),
        "date_basis": ("notification" if r["doc_type"] == "notification"
                       or "eping.wto.org" in r["official_url"] else "official-page"),
        "distributed": r.get("published") or "",
        "country": cn,
        "effective_from": r.get("effective_from") or "",
        "published": r.get("published") or "",
        "auto": True,
        "from_engine": ENGINE,
        "hit_3c": True,
        "title_orig": r["name"],
        "dim_basis": DIM_BASIS,
    }


def main():
    write = "--write" in sys.argv
    sp = DATA / "news_sources.json"
    cfg = load(sp)
    have_url = {s.get("url") for s in cfg["sources"]}
    add, skip = [], []
    for s in NEWS:
        if s["url"] in have_url:
            skip.append((s["jur"], s["url"]))
            continue
        rec = {"jur": s["jur"], "country": s["country"], "org": s["org"], "url": s["url"],
               "type": s["type"], "lang": s["lang"], "mode": s["mode"], "official": True,
               "weight": 1.2, "category": s["category"], "items_21d": s["items_21d"],
               "selector": s["selector"], "note": s["note"], "ua": "browser", "timeout": 30}
        add.append(rec)
    nor = [s for s in cfg["sources"] if s.get("url") == NOR_FIX["old_url"]]
    print("新闻源：现有 %d 条；新增 %d 条，跳过重复 %d 条；挪威待替换 %d 条"
          % (len(cfg["sources"]), len(add), len(skip), len(nor)))
    for s in add:
        print("  %-4s %-6s %-6s %-28s %s" % (s["jur"], s["type"], s["mode"], s["org"][:26], s["url"][:58]))

    ap = DATA / "auto_rules.json"
    ar = load(ap)
    mp = DATA / "rules_meta.json"
    meta = load(mp)
    have_auto = {r["id"] for r in ar["rules"]}
    have_meta = {r["id"] for r in meta["rules"]}
    ds = load(DS / "rules.json")
    auto_add, meta_add = [], []
    for r in ds:
        if r["rule_id"] not in have_auto:
            auto_add.append(rule_rec(r))
        if r["rule_id"] not in have_meta:
            rec = rule_rec(r)
            rec["pack"] = "DS-3C-01"
            rec["pack_note"] = ("DeepSeek 2027-01-02 交付：3C 技术法规与合格评定，"
                                "原文 PDF 或官报页面逐字核证")
            meta_add.append(rec)
    print("\n规则：累积库 %d 条、手册库 %d 条（版本 %s）；本批入累积库 %d 条、入手册库 %d 条"
          % (len(ar["rules"]), len(meta["rules"]), meta.get("version"),
             len(auto_add), len(meta_add)))
    for r in meta_add:
        print("  %-11s %-4s %-4s %-14s %2d 分  %s" % (r["id"], r["jur"], r["dim"], r["action"],
                                                    r["severity"], r["name"][:40]))

    if not write:
        print("\n[dry-run] 未写入，加 --write 落盘")
        return 0

    shutil.copy2(sp, sp.with_suffix(".json.bak_ai0103"))
    cfg["sources"] = cfg["sources"] + add
    for s in cfg["sources"]:
        if s.get("url") == NOR_FIX["old_url"]:
            s.update({"url": NOR_FIX["url"], "org": NOR_FIX["org"], "lang": NOR_FIX["lang"],
                      "mode": NOR_FIX["mode"], "items_21d": NOR_FIX["items_21d"],
                      "selector": NOR_FIX["selector"], "category": "regulator",
                      "type": "html_list", "note": NOR_FIX["note"]})
    cap = cfg.get("meta") or {}
    cap["source_count"] = len(cfg["sources"])
    cfg["meta"] = cap
    dump(sp, cfg, indent=1)

    if auto_add:
        shutil.copy2(ap, ap.with_suffix(".json.bak_ai0103"))
        ar["rules"] = ar["rules"] + auto_add
        ar["count"] = len(ar["rules"])
        ar["generated_at"] = "2027-01-03T00:30:00+0800"
        dump(ap, ar)
    if meta_add:
        shutil.copy2(mp, mp.with_suffix(".json.bak_ai0103"))
        meta["rules"] = meta["rules"] + meta_add
        dump(mp, meta)
    print("\n已写入：news_sources.json %d 条；auto_rules.json %d 条；rules_meta.json %d 条"
          % (len(cfg["sources"]), len(ar["rules"]), len(meta["rules"])))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
