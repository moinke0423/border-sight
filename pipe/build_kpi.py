# -*- coding: utf-8 -*-
"""把 data/snapshot/*.json 与 data/snapshot.json 里的真实值抽成 KPI 历史序列。

输出 data/kpi_history.json，供首页四张 KPI 卡的「较上周」差值和迷你折线使用。
所有数值只来自当日快照与 rules_meta.json 的 effective_from，不造数。
"""
import glob
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")


def hit_count(snap):
    # 快照已瘦身：命中明细拆到 snap_hits.json，总条数在 index.hits_total 里
    idx = snap.get("index") or {}
    if idx.get("hits_total") is not None:
        return int(idx["hits_total"])
    rows = snap["countries"]
    if isinstance(rows, dict):
        rows = list(rows.values())
    # 母国叠加产生的副本不计入命中条目数，只数各关境自身的规则命中
    return sum(1 for c in rows for h in (c.get("hits") or []) if not h.get("home"))


def auto_rows():
    """自动累积的规则（ePing 通报、联邦公报、官报引擎），与首页 cntN 同源。"""
    rows = []
    for fn in ("eping_rules.json", "fedreg_rules.json", "auto_rules.json"):
        p = os.path.join(DATA, fn)
        if not os.path.exists(p):
            continue
        j = json.load(io.open(p, encoding="utf-8"))
        rows.extend(j.get("rules") or [] if isinstance(j, dict) else j)
    return rows


def _norm_day(v):
    """首见日/事件日可能是 2027-01-02、2027.01.02、2027/01/02，统一成 YYYY-MM-DD。"""
    s = str(v or "").strip()[:10].replace(".", "-").replace("/", "-")
    if len(s) != 10:
        return ""
    return s


def _load_index():
    """规则与新闻各自的「首见日台账」，用于按日回推累计存量。"""
    rules_uids, news_uids, news_total = {}, {}, 0
    p = os.path.join(DATA, "rules_index.json")
    if os.path.exists(p):
        j = json.load(io.open(p, encoding="utf-8")) or {}
        rules_uids = j.get("uids") or {}
    p = os.path.join(DATA, "news_total.json")
    if os.path.exists(p):
        j = json.load(io.open(p, encoding="utf-8")) or {}
        news_uids = j.get("uids") or {}
        try:
            news_total = int(j.get("total") or 0)
        except (TypeError, ValueError):
            news_total = 0
    return rules_uids, news_uids, news_total


RULES_UIDS, NEWS_UIDS, NEWS_TOTAL = _load_index()


def cum_rules(day):
    return sum(1 for v in RULES_UIDS.values() if _norm_day(v) and _norm_day(v) <= day)


def cum_news(day):
    """累计新闻事件数：按事件首见日回推 + 单调计数器与去重表的差额补在最前面。

    news_total.json 的 total 是单调计数器，uids 只留近 300 条，两者的差额只会来自
    早期已滚出列表的事件，因此把差额整体加在前面，保证最后一天与首页大数字一致。
    """
    n = sum(1 for v in NEWS_UIDS.values() if _norm_day(v) and _norm_day(v) <= day)
    if not n:
        return 0
    today = max((_norm_day(v) for v in NEWS_UIDS.values() if _norm_day(v)), default="")
    gap = max(0, NEWS_TOTAL - sum(1 for v in NEWS_UIDS.values() if _norm_day(v)))
    return n + (gap if today and day >= today else 0)


def point(snap, rules, autos, is_today):
    """一条日快照 -> 四个 KPI 的真实值。"""
    idx = snap.get("index") or {}
    rows = snap["countries"]
    if isinstance(rows, dict):
        rows = list(rows.values())
    day = snap["meta"]["snapshot"].replace(".", "-")

    # 覆盖国家：快照里出现过的国家数
    coverage = len(rows)
    # 规则命中：所有国家命中规则条数之和（元规则已按法域展开）
    hits = hit_count(snap)
    # 六维齐全：index 里记的已评分国家数
    complete = idx.get("n_scored") or 0

    # 本周异动：近 7 日窗口内「新生效的规则 + 新分发的通报」，与首页同一口径。
    # 以前这里只数手写规则的生效日、还额外把当日联邦公报候选加进来，
    # 与首页算出来的 10 条对不上，才会出现「本周异动 10 / 本周新增 +0」。
    lo = shift(day, -7)
    fresh = 0
    for r in rules.get("rules", []):
        ef = r.get("effective_from")
        if ef and not r.get("auto") and lo < str(ef) <= day:
            fresh += 1
    auto_fresh = 0
    for r in autos:
        dt = r.get("distributed") or r.get("published_at") or ""
        if dt and lo < str(dt)[:10] <= day:
            auto_fresh += 1
    moves = fresh + auto_fresh

    # 累计存量两条线（v5.207 起供紫色卡「法条收录」与黄色卡「新闻采集」的迷你折线）：
    # 优先用当日快照 meta 里已经算好的同一个数（与首页大数字同源），
    # 老快照没有这两个字段时，按 rules_index / news_total 的首见日台账回推。
    r_meta = (snap.get("meta") or {}).get("rules") or {}
    n_meta = (snap.get("meta") or {}).get("news") or {}
    try:
        rules_total = int(r_meta.get("total"))
    except (TypeError, ValueError):
        rules_total = cum_rules(day)
    try:
        news_total = int(n_meta.get("events_total"))
    except (TypeError, ValueError):
        news_total = cum_news(day)

    return {
        "date": day,
        "ver": snap["meta"].get("rule_version"),
        "n_total": idx.get("n_total") or len(rows),
        "coverage": coverage,
        "hits": hits,
        "complete": complete,
        "global": idx.get("global"),
        "moves": moves,
        "rules_total": rules_total,
        "news_total": news_total,
    }


def shift(day, n):
    import datetime
    d = datetime.date.fromisoformat(day) + datetime.timedelta(days=n)
    return d.isoformat()


def main():
    rules = json.load(io.open(os.path.join(DATA, "rules_meta.json"), encoding="utf-8"))
    autos = auto_rows()
    fr = json.load(io.open(os.path.join(DATA, "fr_watch.json"), encoding="utf-8"))
    today = fr.get("day") or ""

    pts = {}
    for f in glob.glob(os.path.join(DATA, "snapshot", "*.json")):
        snap = json.load(io.open(f, encoding="utf-8"))
        p = point(snap, rules, autos, snap["meta"]["snapshot"].replace(".", "-") == today)
        pts[p["date"]] = p

    cur = json.load(io.open(os.path.join(DATA, "snapshot.json"), encoding="utf-8"))
    p = point(cur, rules, autos, True)
    pts[p["date"]] = p

    series = [pts[k] for k in sorted(pts)]
    out = {
        "updated_at": (cur.get("meta") or {}).get("generated_at"),
        "today": p["date"],
        "note": "每条都取自当日快照与法条生效日，没有模拟值",
        "points": series,
    }
    dst = os.path.join(DATA, "kpi_history.json")
    io.open(dst, "w", encoding="utf-8").write(json.dumps(out, ensure_ascii=False, indent=1))
    # 首页首屏读的是 data/boot.json 里的 hist，不读这份 kpi_history.json。
    # 只写这里不同步 boot，首页折线就要等下一趟 news-daily 才动，看着像"指数一天没变"。
    bp = os.path.join(DATA, "boot.json")
    if os.path.exists(bp):
        try:
            boot = json.load(io.open(bp, encoding="utf-8"))
            boot["hist"] = out
            io.open(bp, "w", encoding="utf-8").write(
                json.dumps(boot, ensure_ascii=False, separators=(",", ":")))
        except Exception as e:
            print("boot.hist 同步失败：%s" % e)
    print("wrote", dst, len(series), "points")
    for s in series:
        print(" ", s)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
