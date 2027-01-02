# -*- coding: utf-8 -*-
"""新闻异动叠加：把已核验的新闻事件按「事件日 + 衰减」叠到六维上。

为什么必须有这一步
  publish.py 每次都按规则库从零重建 snapshot（dims/score 全是法条分），新闻叠加
  只发生在它之后的 news_apply 那一步。于是：
    · 归档到 data/snapshot/<日>.json 的快照永远是"没有新闻"的版本；
    · 首页「综合风险指数 · 按日快照」连着几天一模一样（2027-01-02 用户反馈平线）；
    · 每趟 daily 再跑都把前一天的新闻分冲回 64.5，分数只在基数上打转。
  现在叠加挪进 publish：写快照 / 写归档 / 写 boot 之前先叠新闻，
  新闻分随事件日衰减、每天不同，折线才有起伏；叠加幂等（以 law_dims 为底），
  news_apply 之后再叠一遍结果不变。

两种取数口径
  by_country（authoritative）  news_daily 抓完新闻后算好的国别增量，当日发布用它；
  replay（按事件日回算）       历史归档没有叠加痕迹时，用 data/news_delta.json 的
                              事件表按「该日之前 45 天内的事件 × 衰减」重算，用于修历史。
"""
import glob
import io
import json
import os
import sys
import datetime as dt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
sys.path.insert(0, os.path.join(ROOT, "pipeline"))

DIMS = ["D1", "D2", "D3", "D4", "D5", "D6"]
GLOBAL_DIMS = {"D1", "D2", "D3", "D4"}
GLOBAL_SPILL = 0.3
DEFAULT_W = {"D1": 0.18, "D2": 0.14, "D3": 0.24, "D4": 0.1, "D5": 0.16, "D6": 0.18}


def _load(name, default=None):
    p = os.path.join(DATA, name)
    if not os.path.exists(p):
        return default
    try:
        return json.load(io.open(p, encoding="utf-8"))
    except Exception:
        return default


def _cfg():
    rules = _load("news_rules.json", {}) or {}
    opts = ((rules.get("meta") or {}).get("scoring") or {})
    cfg = _load("scoring_config.json", {}) or {}
    w = cfg.get("weights") or DEFAULT_W
    raw = _load("news_country_names.json", {}) or {}
    names = {}
    for code, v in raw.items():
        if isinstance(v, dict) and v.get("cn"):
            names[code] = v["cn"]
        elif isinstance(v, str):
            names[code] = v
    return opts, w, names


def _parse_day(s):
    s = str(s or "").strip()
    for f in ("%Y.%m.%d", "%Y-%m-%d", "%Y%m%dT%H%M%SZ", "%Y/%m/%d"):
        try:
            return dt.datetime.strptime(s, f)
        except Exception:
            pass
    return None


def _decay(event_type, age, opts):
    """shock 按半衰期衰减；状态型 45 天内不衰减、之后退出窗口（与 news_daily 同口径）。"""
    if event_type == "shock":
        if age > 45:
            return 0.0
        hl = float(opts.get("decay_shock_halflife_days") or 21)
        return 0.5 ** (age / hl)
    return 1.0 if age <= 45 else 0.0


def _clamp(v, lo, hi):
    return max(lo, min(hi, v))


def deltas_replay(events, day, opts=None, names=None):
    """按事件日回算某一天的国别增量：只吃事件日 ≤ 该日、且落在 45 天窗口内的事件。

    不用 first_seen（入库首见日）：回填的旧稿会把几十条历史事件全压到入库当天，
    那一天凭空跳一格、其余天全平。风险指数讲的是"那一天的风险"，按事件发生日算。
    """
    if opts is None or names is None:
        o, _w, n = _cfg()
        opts = opts or o
        names = names or n
    cap = float(opts.get("clamp_dim_country_30d") or 12.0)
    acc = {}
    for e in events:
        if not e.get("verified"):
            continue
        d0 = _parse_day(e.get("day"))
        if not d0 or d0.date() > day.date():
            continue
        dec = _decay(e.get("event_type"), (day.date() - d0.date()).days, opts)
        if dec <= 0:
            continue
        base = float(e.get("points") or 0.0) * dec
        dim = e.get("dim")
        codes = e.get("countries") or []
        per = {}
        for code in codes:
            cn = names.get(code)
            if not cn:
                continue
            per.setdefault(cn, {}).setdefault(dim, 0.0)
            per[cn][dim] += base
        if dim in GLOBAL_DIMS:
            sp = base * GLOBAL_SPILL
            for code, cn in names.items():
                if code in codes:
                    continue
                per.setdefault(cn, {}).setdefault(dim, 0.0)
                per[cn][dim] += sp
        for cn, dd in per.items():
            for k, v in dd.items():
                acc.setdefault(cn, {}).setdefault(k, 0.0)
                acc[cn][k] += v
    for cn in acc:
        for k in acc[cn]:
            acc[cn][k] = _clamp(acc[cn][k], -cap, cap)
    return acc


def apply(snapshot, by_country, today_by_country=None, events=None, stats=None,
          day=None, write_news_meta=True):
    """把国别增量叠到快照上（幂等：永远以 law_dims 为底重算 dims/score）。

    by_country 传 None（发布、回算的默认路径）时按事件表回算：
    这样封顶值、衰减系数只有 data/news_rules.json 一处口径，
    不会出现「抓新闻那趟按 A 参数算、发布这趟按 B 参数叠」的两套数。
    """
    opts, w, names = _cfg()
    if by_country is None:
        by_country = deltas_replay(events or [], _parse_day(day) or dt.datetime.now(), opts, names)
    today_by_country = today_by_country or {}
    idx = snapshot.setdefault("index", {})
    home_index = idx.get("home_index")
    home_mix = idx.get("home_mix") or 0.15
    changed = 0
    for row in snapshot.get("countries", []):
        name = row.get("country")
        law = dict(row.get("law_dims") or row.get("dims") or {})
        nd = by_country.get(name) or {}
        # 两位小数落盘：国别页的 Δ 与 dims 用同一个数，避免显示 15.969999 这类尾数
        nd = {k: round(float(v), 2) for k, v in nd.items() if abs(float(v)) >= 0.005}
        row["law_dims"] = {k: law.get(k) for k in DIMS}
        row["news_delta"] = nd
        row["news_today"] = today_by_country.get(name) or {}
        if not nd:
            continue
        dims = {}
        for d in DIMS:
            b = law.get(d)
            dims[d] = None if b is None else round(_clamp(b + float(nd.get(d) or 0.0), 0.0, 100.0), 1)
        if any(nd.get(d) for d in DIMS):
            changed += 1
        row["dims"] = dims
        if all(dims.get(d) is not None for d in DIMS):
            dest = round(sum(w[d] * dims[d] for d in DIMS), 1)
            row["score_dest"] = dest
            if name == "中国" or home_index is None:
                row["score"] = dest
            else:
                row["score"] = round((1 - home_mix) * dest + home_mix * home_index, 1)
    scored = [r["score"] for r in snapshot.get("countries", []) if r.get("score") is not None]
    if scored:
        idx["global"] = round(sum(scored) / len(scored), 1)
    if write_news_meta:
        meta = snapshot.setdefault("meta", {})
        nm = meta.setdefault("news", {})
        if events:
            from news_daily import news_total  # 与首页「累计」同源，避免两处口径不一
            nm["events_total"] = news_total(events)
            today = dt.datetime.now()
            nm["events_7d"] = len([e for e in events
                                   if (_parse_day(e.get("day")) or today) and
                                   (today - (_parse_day(e.get("day")) or today)).days <= 7])
        nm["countries_moved"] = changed
        if stats:
            nm["sources"] = stats.get("clusters")
        nm["overlay"] = day or ""
    return changed


def _today_str():
    return dt.datetime.now().strftime("%Y.%m.%d")


def _repair_history():
    """给历史归档补新闻分：当日之前的归档用事件日回算，当日归档直接沿用线上增量。"""
    delta = _load("news_delta.json", {}) or {}
    by_country = delta.get("by_country") or {}
    today_by = delta.get("today_by_country") or {}
    events = delta.get("events") or []
    cur = _load("snapshot.json", {}) or {}
    cur_day = (cur.get("meta") or {}).get("snapshot") or ""
    done = []
    for f in sorted(glob.glob(os.path.join(DATA, "snapshot", "*.json"))):
        snap = json.load(io.open(f, encoding="utf-8"))
        day = (snap.get("meta") or {}).get("snapshot") or ""
        if not day:
            continue
        if day == cur_day and by_country:
            # 当日归档直接就是线上那一份快照（含 news_apply 补的 news_today/changes），
            # 免得归档与线上差 0.1 分，第二天看起来像掉分。
            snap = json.loads(json.dumps(cur))
            changed = len([r for r in (snap.get("countries") or []) if r.get("news_delta")])
        else:
            changed = apply(snap, None, {}, events, day=day, write_news_meta=False)
        snap.setdefault("meta", {}).setdefault("news", {})["overlay"] = day
        io.open(f, "w", encoding="utf-8").write(json.dumps(snap, ensure_ascii=False, indent=1))
        done.append((day, changed, (snap.get("index") or {}).get("global")))
    for day, changed, g in done:
        print("  %s 叠加 %s 个国家，global=%s" % (day, changed, g))
    return 0


def main():
    if "--repair-history" in sys.argv:
        print("回算历史归档快照的新闻分")
        return _repair_history()
    # 自检：打印每个归档的 base 与叠加后的 global，方便确认有没有起伏
    delta = _load("news_delta.json", {}) or {}
    events = delta.get("events") or []
    for f in sorted(glob.glob(os.path.join(DATA, "snapshot", "*.json"))):
        snap = json.load(io.open(f, encoding="utf-8"))
        day = (snap.get("meta") or {}).get("snapshot") or ""
        base = (snap.get("index") or {}).get("global")
        has = ((snap.get("meta") or {}).get("news") or {}).get("overlay")
        print("  %s base=%s overlay=%s" % (day, base, has))
        if not has and events:
            print("    （未叠加，按事件日回算应为 %s）" % apply(json.loads(json.dumps(snap)), None, events=events, day=day))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
