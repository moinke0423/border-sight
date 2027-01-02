# -*- coding: utf-8 -*-
"""入库：第 13 批（三家交付，2027-01-02 本机复测后写入）。

三段各自可单独核：
  1. data/news_sources.json —— 加 6 个官方新闻入口（巴林、马来西亚、丹麦、安哥拉、尼泊尔、克罗地亚）；
  2. data/auto_rules.json   —— 收 DeepSeek 4 条 3C 技术法规与合格评定（白俄罗斯、喀麦隆、塞内加尔、阿塞拜疆）；
  3. data/rules_meta.json   —— 同上 4 条进手册库，供法条库展示与计分同库。

人工批次规则一律落 auto_rules.json（与第 11、12 批同路），from_engine 以 wb_ 开头，
日更滚动裁撤时按此前缀跳过，不会被 730 天窗口清出累积库。规则库版本由 compile.py
按「进分规则集合变化」自动递增，不在此处手写。

复测口径（本机 2027-01-02 直连，UA 走浏览器）：
  交付方给的 http_status 一律不采信，用平台自己的 news_daily.fetch_source 重跑一遍，
  只有真能解析出「带日期的条目」才写入。第 13 批实测：混元 8 国里 6 国成条目，
  墨西哥（Banxico 列表页只有「Texto completo」+ 无日期文本）、波兰（UKE 列表页正文无日期）
  在本机解析为 0 条，不入库；GLM 的冰岛「替换」经复测不成立——它说的旧入口
  api.stjornartidindi.is/rss 与平台现役入口 api.stjornartidindi.is/api/v1/rss/b-deild 不是同一条，
  现役入口本机 200、解析出 80 条（最新 12-31），故保留现役，不换。

语种口径（第 10 批定下）：词库八语（en/zh/es/fr/ar/ru/ja/ko）以外一律 mode=index——
照抓、留档、记健康，不进新闻计分，避免本地语言标题空撞词库。

用法：python pipeline/batches/import_ai_20270106.py [--write]
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "data"

DS = Path(r"C:\Users\Morse\WorkBuddy\2027-01-02-10-00-48\BORDER-SIGHT_补源_20270106\DeepSeek")

NOTE = "2027-01-02 接入：第 13 批补源交付，当日用平台解析器本机复测"

# 混元第 13 批 8 国里实测成条目的 6 条（另 2 国解析为 0，见文件头）
NEWS = [
    {"jur": "BHR", "country": "巴林", "org": "巴林中央银行 / Central Bank of Bahrain（媒体中心）",
     "url": "https://www.cbb.gov.bh/ar/media-center/feed/", "type": "rss", "lang": "ar",
     "mode": "score", "category": "regulator", "items_21d": 8, "selector": "",
     "note": NOTE + "：混元交付；阿拉伯语媒体中心 RSS，直接返回带日期的新闻稿，21 天内 8 条"},
    {"jur": "MYS", "country": "马来西亚", "org": "马来西亚财政部 / Kementerian Kewangan Malaysia（Berita & Media）",
     "url": "https://www.mof.gov.my/portal/berita", "type": "html_list", "lang": "ms",
     "mode": "index", "category": "government", "items_21d": 5,
     "selector": "a[href*=\"/portal/ms/berita/\"]",
     "note": NOTE + "：混元交付；马来语不在词库八语内，mode 写 index。该页日期写「31 Disember 2026」，"
                     "解析器原本只认英文月名，本批已补马来语/印尼语月名（news_daily 的 _MONTHS），"
                     "改后实测解析出 5 条"},
    {"jur": "DNK", "country": "丹麦", "org": "丹麦商业署 / Erhvervsstyrelsen（新闻）",
     "url": "https://erhvervsstyrelsen.dk/nyheder", "type": "html_list", "lang": "da",
     "mode": "index", "category": "government", "items_21d": 4, "selector": "a",
     "note": NOTE + "：混元交付；丹麦语不在词库八语内，mode 写 index；覆盖供应链与强迫劳动新规。"
                     "锚文本含栏目尾词（如「Regler for virksomheder」），标题会带尾巴，属已知缺陷"},
    {"jur": "AGO", "country": "安哥拉", "org": "安哥拉内政部 / Ministério do Interior（新闻）",
     "url": "https://minint.gov.ao/web/noticias", "type": "html_list", "lang": "pt",
     "mode": "index", "category": "government", "items_21d": 4, "selector": "a[href*=\"/noticias/\"]",
     "note": NOTE + "：混元交付；葡萄牙语不在词库八语内，mode 写 index"},
    {"jur": "NPL", "country": "尼泊尔", "org": "尼泊尔国家银行 / नेपाल राष्ट्र बैंक（通函归档）",
     "url": "https://www.nrb.org.np/category/circulars/", "type": "html_list", "lang": "ne",
     "mode": "index", "category": "regulator", "items_21d": 5, "selector": "a[href*=\"/bfr/\"]",
     "note": NOTE + "：混元交付；尼泊尔语不在词库八语内，mode 写 index；通函归档页含发布日期与 PDF 详情页"},
    {"jur": "HRV", "country": "克罗地亚", "org": "克罗地亚网络产业监管局 / HAKOM（新闻）",
     "url": "https://www.hakom.hr/hr/vijesti/24", "type": "html_list", "lang": "hr",
     "mode": "index", "category": "regulator", "items_21d": 9, "selector": "a",
     "note": NOTE + "：混元交付；克罗地亚语不在词库八语内，mode 写 index；覆盖电信与数字服务规则"},
]

# DeepSeek 4 条：一律 D1 贸易合规 / market-access / 40 分（强制准入或型式核准类，与第 12 批同口径）
ENGINE = "wb_ds3c_20270106"
DIM_BASIS = "D1 贸易合规：技术法规、合格评定与市场准入"
NEW_IDS = ("BLR-3C-03", "CMR-3C-01", "SEN-3C-01", "AZE-3C-01")


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def dump(p, obj, indent=None):
    """规则库与累积库一律紧凑写盘，与日更链路同一格式，避免整份重排的假改动。"""
    Path(p).write_text(json.dumps(obj, ensure_ascii=False, indent=indent,
                                 **({} if indent else {"separators": (",", ":")})), encoding="utf-8")


def rule_rec(r):
    action, sev = ("market-access", 40)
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
        add.append({"jur": s["jur"], "country": s["country"], "org": s["org"], "url": s["url"],
                    "type": s["type"], "lang": s["lang"], "mode": s["mode"], "official": True,
                    "weight": 1.2, "category": s["category"], "items_21d": s["items_21d"],
                    "selector": s["selector"], "note": s["note"], "ua": "browser", "timeout": 30})
    print("新闻源：现有 %d 条；新增 %d 条，跳过重复 %d 条" % (len(cfg["sources"]), len(add), len(skip)))
    for s in add:
        print("  %-4s %-9s %-5s %-30s %s" % (s["jur"], s["type"], s["mode"], s["org"][:28], s["url"][:52]))

    ap = DATA / "auto_rules.json"
    ar = load(ap)
    mp = DATA / "rules_meta.json"
    meta = load(mp)
    have_auto = {r["id"] for r in ar["rules"]}
    have_meta = {r["id"] for r in meta["rules"]}
    ds = [r for r in load(DS / "rules.json") if r["rule_id"] in NEW_IDS]
    print("\nDeepSeek 交付里命中本批 4 条：%d 条" % len(ds))
    auto_add, meta_add = [], []
    for r in ds:
        if r["rule_id"] not in have_auto:
            auto_add.append(rule_rec(r))
        if r["rule_id"] not in have_meta:
            rec = rule_rec(r)
            rec["pack"] = "DS-3C-02"
            rec["pack_note"] = ("第 13 批 DeepSeek 交付：3C 技术法规与合格评定，"
                                "原文 PDF/官报页面逐字核证")
            meta_add.append(rec)
    print("规则：累积库 %d 条、手册库 %d 条（版本 %s）；本批入累积库 %d 条、入手册库 %d 条"
          % (len(ar["rules"]), len(meta["rules"]), meta.get("version"),
             len(auto_add), len(meta_add)))
    for r in meta_add:
        print("  %-11s %-4s %-4s %-14s %2d 分  %s" % (r["id"], r["jur"], r["dim"], r["action"],
                                                    r["severity"], r["name"][:40]))

    if not write:
        print("\n[dry-run] 未写入，加 --write 落盘")
        return 0

    shutil.copy2(sp, sp.with_suffix(".json.bak_ai0106"))
    cfg["sources"] = cfg["sources"] + add
    cap = cfg.get("meta") or {}
    cap["source_count"] = len(cfg["sources"])
    cfg["meta"] = cap
    dump(sp, cfg, indent=1)

    if auto_add:
        shutil.copy2(ap, ap.with_suffix(".json.bak_ai0106"))
        ar["rules"] = ar["rules"] + auto_add
        ar["count"] = len(ar["rules"])
        ar["generated_at"] = "2027-01-02T22:40:00+0800"
        dump(ap, ar)
    if meta_add:
        shutil.copy2(mp, mp.with_suffix(".json.bak_ai0106"))
        meta["rules"] = meta["rules"] + meta_add
        dump(mp, meta)
    print("\n已写入：news_sources.json %d 条；auto_rules.json %d 条；rules_meta.json %d 条"
          % (len(cfg["sources"]), len(ar["rules"]), len(meta["rules"])))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
