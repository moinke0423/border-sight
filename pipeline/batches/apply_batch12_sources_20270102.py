# -*- coding: utf-8 -*-
"""第12批补源：把四家 AI 交付里实测通过的官方源并入 data/news_sources.json。

口径：
- 只用「平台自己的抓取器实测 21 天窗口有条目」的源（probe_n>0），不自报、不猜；
- 法域统一 ISO3（混元台账用 ISO2，这里按映射表转换）；
- 同一法域最多 2 条，feed 类优先于 html_list；已在该法域的源不重复加同 URL；
- 带 {TODAY}/{TODAY-21D} 的滚动地址保留占位符（管道 fetch_source 每天展开）。
用法：python pipeline/apply_batch12_sources_20270102.py [--write]
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "data"
PROBE = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\_src_probe.json")

ISO2 = {"US": "USA", "ES": "ESP", "CH": "CHE", "GR": "GRC", "PT": "PRT",
        "IL": "ISR", "GH": "GHA", "CL": "CHL", "KE": "KEN"}
CAT = [("gazette", ("公报", "gazette", "boe.es", "elperuano", "公报")),
       ("customs", ("海关", "customs", "douane", "aduana")),
       ("energy", ("能源", "energy", "energia", "electric")),
       ("standards", ("标准", "standard", "nca", "cnca", "bis.gov")),
       ("regulator", ("监管", "regulat", "commission", "authority", "fccpc", "traficom", "kkv", "bipt"))]


def cat_of(org, url):
    s = (org + " " + url).lower()
    for k, ws in CAT:
        if any(w in s for w in ws):
            return k
    return "government"


def score(c):
    t = (c.get("type") or "").lower()
    base = {"rss": 3, "atom": 3, "xml": 3, "json": 2, "html_list": 1}.get(t, 1)
    return (base, min(c["probe_n"], 20))


def mode_of(c):
    lang = (c.get("lang") or "en").lower()
    if c.get("prov") == "HY":          # 混元台账没有 mode 列，按语言判：英/中进计分，其余登记备查
        return "score" if lang in ("en", "zh") else "index"
    m = (c.get("mode") or "").strip()
    return m if m in ("score", "index") else ("score" if lang in ("en", "zh") else "index")


def norm_type(t, url):
    t = (t or "").lower()
    if t in ("xml", "feed", "rdf"):
        return "rss"
    if t:
        return t
    return "rss" if ("rss" in url or "feed" in url or url.endswith(".xml")) else "html_list"


def key_url(u):
    return re.sub(r"^https?://(www\.)?", "", u.rstrip("/").lower())


def main():
    write = "--write" in sys.argv
    probe = json.loads(PROBE.read_text(encoding="utf-8"))
    names = json.loads((DATA / "news_country_names.json").read_text(encoding="utf-8"))
    cfg = json.loads((DATA / "news_sources.json").read_text(encoding="utf-8"))
    srcs = cfg["sources"]
    have_url = {s["url"].rstrip("/") for s in srcs}
    per_jur = {}
    for s in srcs:
        per_jur[s["jur"]] = per_jur.get(s["jur"], 0) + 1

    ok = [c for c in probe if c["probe_n"] > 0]
    for c in ok:
        c["jur3"] = ISO2.get(c["jur"], c["jur"])
    ok.sort(key=score, reverse=True)

    add = []
    seen_key = set()
    for c in ok:
        j = c["jur3"]
        if j not in names:
            print("跳过（不认识的法域）", j, c["url"][:60])
            continue
        if per_jur.get(j, 0) >= 2:
            continue
        k = key_url(c["url"])
        if k in seen_key or c["url"].rstrip("/") in have_url:
            continue
        url = c["url"]
        if "publication_date%5D%5Bgte%5D=" in url or "publication_date%5Bgte%5D=" in url:
            url = re.sub(r"(publication_date(?:%5D%5B|\[)gte(?:\]%5D|%5D\])=)[0-9-]{8,10}",
                         lambda m: m.group(1) + "{TODAY-21D}", url)
        typ = norm_type(c.get("type"), url)
        s = {
            "jur": j,
            "country": names[j]["cn"],
            "org": c["org"],
            "url": url,
            "type": typ,
            "lang": (c.get("lang") or "en").lower(),
            "mode": mode_of(c),
            "official": True,
            "weight": 1.2,
            "category": cat_of(c["org"], url),
            "items_21d": c["probe_n"],
            "note": "2027-01-02 第12批补源（%s 交付）实测 21 天窗口 %d 条" % (c["prov"], c["probe_n"]),
            "timeout": 30,
        }
        if c.get("selector"):
            s["selector"] = c["selector"]
        if c.get("href_re"):
            s["href_re"] = c["href_re"]
        if typ == "html_list":
            s["ua"] = "browser"
        add.append(s)
        seen_key.add(k)
        have_url.add(url.rstrip("/"))
        per_jur[j] = per_jur.get(j, 0) + 1

    add.sort(key=lambda s: (s["jur"]))
    old_jurs = {s["jur"] for s in srcs}
    new_jurs = sorted({s["jur"] for s in add} - old_jurs)
    print("将新增 %d 条源，覆盖 %d 个法域（其中 %d 个此前没有官方源：%s）"
          % (len(add), len({s["jur"] for s in add}), len(new_jurs), " ".join(new_jurs)))
    for s in add:
        print("  %-4s %-8s %-8s %2d  %s" % (s["jur"], s["country"], s["type"], s["items_21d"], s["url"][:78]))
    if not write:
        print("\n[dry-run] 加 --write 落盘")
        return 0

    cfg["sources"] = srcs + add
    cfg["sources"].sort(key=lambda s: s["jur"])
    m = cfg.setdefault("meta", {})
    m["version"] = "1.1"
    m["verified_at"] = "2027-01-02"
    m["count"] = len(cfg["sources"])
    m["note"] = (m.get("note") or "") + (
        "｜2027-01-02 并入第12批补源：48 国 A 档经平台抓取器实测通过的 %d 条入库，新增 %d 个法域；"
        "其中滚动检索接口保留 {TODAY-21D} 占位符，由 pipeline/news_daily.py 每日展开。" % (len(add), len(new_jurs)))
    (DATA / "news_sources.json").write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
    print("\n已写入 data/news_sources.json：%d 条 / %d 法域" % (len(cfg["sources"]), len({s["jur"] for s in cfg["sources"]})))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
