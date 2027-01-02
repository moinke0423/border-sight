# -*- coding: utf-8 -*-
"""第12批：BLR / TUR 坏源替换（实测通过才换）。

实测（2027-01-02，本机）：pravo.by/feed ConnectTimeout、ticaret.gov.tr/haberler ConnectionError，
两家四家 AI 的判定一致；替换为 belta.by/rss（国家通讯社，30 条）、nalog.gov.by/news（税务与征收部）、
www.aa.com.tr/tr/rss/default?cat=ekonomi（阿纳多卢通讯社，30 条）。
GT/DO 的日更入口官网（dca/sat/mem/proconsumidor/indotel/indocal）本机一律 403 或连接失败，不入库。
用法：python pipeline/apply_batch12_replace_20270102.py [--write]
"""
import json, sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent.parent / "data"

REPLACE = {
    ("BLR", "https://pravo.by/feed"): [
        {"jur": "BLR", "country": "白俄罗斯", "org": "BELTA 白俄罗斯国家通讯社",
         "url": "https://belta.by/rss/", "type": "rss", "lang": "ru", "mode": "index",
         "official": True, "weight": 1.2, "category": "government", "items_21d": 30,
         "note": "2027-01-02 第12批替换：原 pravo.by/feed 本机与云端均 ConnectTimeout，按国家通讯社替代", "timeout": 30},
        {"jur": "BLR", "country": "白俄罗斯", "org": "白俄罗斯税务与征收部新闻",
         "url": "https://www.nalog.gov.by/news/", "type": "html_list", "lang": "ru", "mode": "index",
         "official": True, "weight": 1.2, "category": "government", "items_21d": 2,
         "selector": "a", "ua": "browser",
         "note": "2027-01-02 第12批替换：税政与进口环节变动栏目，实测 21 天 2 条", "timeout": 30},
    ],
    ("TUR", "https://www.ticaret.gov.tr/haberler"): [
        {"jur": "TUR", "country": "土耳其", "org": "Anadolu Agency 阿纳多卢通讯社（经济频道）",
         "url": "https://www.aa.com.tr/tr/rss/default?cat=ekonomi", "type": "rss", "lang": "tr",
         "mode": "index", "official": True, "weight": 1.2, "category": "government", "items_21d": 30,
         "note": "2027-01-02 第12批替换：原 ticaret.gov.tr/haberler 连接失败（本机与云端一致），按国家通讯社经济频道替代", "timeout": 30},
    ],
}


def main():
    write = "--write" in sys.argv
    cfg = json.loads((DATA / "news_sources.json").read_text(encoding="utf-8"))
    srcs = cfg["sources"]
    out, hit = [], 0
    for s in srcs:
        key = (s.get("jur"), s.get("url"))
        if key in REPLACE:
            hit += 1
            print("替换 %-4s %s" % (key[0], key[1]))
            out.extend(REPLACE[key])
        else:
            out.append(s)
    print("命中替换 %d 条，替换后源数 %d（原 %d）" % (hit, len(out), len(srcs)))
    if not write:
        print("[dry-run] 加 --write 落盘")
        return 0
    cfg["sources"] = out
    cfg["sources"].sort(key=lambda s: s["jur"])
    cfg["meta"]["count"] = len(out)
    cfg["meta"]["note"] = (cfg["meta"].get("note") or "") + \
        "｜2027-01-02 BLR/TUR 坏源替换：pravo.by、ticaret.gov.tr 实测超时，改为 BELTA／白俄税务部／阿纳多卢。"
    (DATA / "news_sources.json").write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
    print("已写入 %d 条 / %d 法域" % (len(out), len({s["jur"] for s in out})))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
