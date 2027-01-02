# -*- coding: utf-8 -*-
"""第六步 发布：写快照，留六份历史，写异动与采集健康。

snapshot.json 六组字段（执行书 9.3，定稿不再增删）
  meta      快照号、生成时刻、规则版本
  index     综合指数与口径
  countries 一百九十条关境记录，六维分、综合分、档位、命中规则清单
  enterprise 企业算例
  changes   今日异动
  pending   待精算队列

另写 data/health.json 供采集健康卡，不入六组字段，只说源的状态。
"""

import json
import shutil
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
DATA = ROOT / "data"
HIST = DATA / "snapshot"
CST = timezone(timedelta(hours=8))
KEEP = 6
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def dump(p, obj):
    # 不缩进：快照 2.3MB 里原来有 0.6MB 是缩进空白，首页第一次打开要整份下载，必须省掉
    Path(p).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def _iso_dt(s):
    """'2026-12-31T21:20:14+0800' → datetime；不合格式按 UTC 兜。"""
    s = (s or "").strip()
    for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d"):
        try:
            dt = datetime.strptime(s, fmt)
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except Exception:
            continue
    return datetime.now(timezone.utc)


def health_item(x, prev_health):
    """单个源的健康条目。失败且没有当日原文时，回退到上一版已发布记录并标出陈旧小时数。"""
    it = {
        "id": x["id"],
        "name": x["name"],
        "url": x["url"],
        "ok": x["ok"],
        "http": x.get("http"),
        "bytes": x["bytes"],
        "sha256": x["sha256"],
        "fetched_at": x["fetched_at"],
        "stale_hours": x.get("stale_hours"),
        "reused": x.get("reused"),
        "note": x.get("note", ""),
        "error": x.get("error", ""),
    }
    if not it["ok"] and it["stale_hours"] is None:
        old = (prev_health or {}).get(x["id"])
        if old and old.get("fetched_at"):
            it["reused"] = True
            it["bytes"] = old.get("bytes")
            it["sha256"] = old.get("sha256")
            it["fetched_at"] = old.get("fetched_at")
            it["stale_hours"] = round((datetime.now(CST) - _iso_dt(old["fetched_at"])).total_seconds() / 3600.0, 1)
            it["note"] = "沿用上次成功原文"
    return it


def hit_dim_map():
    """rule id -> 维度。命中明细里不存维度，首页的维度命中数在这里一次算好。"""
    m = {}
    for fn in ("rules_meta.json", "eping_rules.json", "fedreg_rules.json", "auto_rules.json"):
        p = DATA / fn
        if not p.exists():
            continue
        j = load(p)
        rows = j.get("rules", []) if isinstance(j, dict) else j
        for r in rows:
            d = r.get("dim")
            if d and r.get("id"):
                m[r["id"]] = d
    return m


def split_hits(snapshot):
    """把每国的命中明细从 snapshot.json 里拆出来，单独写 data/snap_hits.json。

    首页只需要分数、六维、命中总数与维度分布；每条命中的法条名、依据、链接
    只有国别页 / 企业页 / 报告才用得上。拆开后首屏从 2.3MB 降到 0.2MB，
    明细在后台并行取，用户点进详情页时已经就位。
    """
    dimOf = hit_dim_map()
    by_name = {}
    hits_total = 0
    dim_hits = {}
    for c in snapshot["countries"]:
        hs = c.pop("hits", []) or []
        by_name[c["country"]] = hs
        for h in hs:
            if h.get("home"):
                continue
            hits_total += 1
            d = dimOf.get(h.get("rule"))
            if d:
                dim_hits[d] = dim_hits.get(d, 0) + 1
    snapshot["index"]["hits_total"] = hits_total
    snapshot["index"]["dim_hits"] = dim_hits
    return {
        "day": snapshot["meta"]["snapshot"],
        "generated_at": snapshot["meta"]["generated_at"],
        "byName": by_name,
    }


NEED = ("scores.json", "diff.json", "compiled.json", "fetch_report.json", "parsed.json")


def pick_day(days):
    """从升序目录里挑出可发布的那一天：当日五件产物必须齐备。

    跨零点跑批会在新日期建出空目录、上一步中途失败也会留下半套文件，
    这里统一拦住：整套不齐就不发，绝不把半成品当快照发出去。
    返回 None 表示没有可用的一天。
    """
    newest = days[-1]
    if all((RAW / newest / fn).exists() for fn in NEED):
        return newest
    missing = [fn for fn in NEED if not (RAW / newest / fn).exists()]
    for d in reversed(days[:-1]):
        if all((RAW / d / fn).exists() for fn in NEED):
            print("发布回退：%s 缺 %s，改发 %s" % (newest, "、".join(missing), d))
            return d
    print("发布失败：%s 缺 %s，且往前没有一整套齐全的日期" % (newest, "、".join(missing)))
    return None


def rules_index():
    """规则库累计收录条数与近 7 日新收录条数（按规则 id 记首见日，只增不减）。

    条数口径必须与 boot["n_rules"] 一致：手册规则 rules_meta + 世贸通报 eping
    （扣掉被联邦公报取代的）+ 联邦公报 fedreg，去重后即为页面上的「751 条」。
    auto_rules.json 是上面这批的镜像副本，算进去会重复。

    为什么不用「近 7 日新施行」：法条施行日往往落在几周甚至几年之后，按施行日筛
    近 7 日窗口，首页「本周新增」常年是 0，看上去像管道没跑。首页说的是「库里这周
    多了多少条」，就按入库首见日算，与日更同一趟。
    """
    p = DATA / "rules_index.json"
    idx = load(p) if p.exists() else {}
    seen = idx.get("uids") if isinstance(idx, dict) and isinstance(idx.get("uids"), dict) else {}
    now = datetime.now(CST)
    today = now.strftime("%Y-%m-%d")

    def rows_of(fn):
        fp = DATA / fn
        if not fp.exists():
            return []
        j = load(fp) or {}
        return j.get("rules", []) if isinstance(j, dict) else (j or [])

    base = rows_of("rules_meta.json")
    ep = rows_of("eping_rules.json")
    fd = rows_of("fedreg_rules.json")
    sup = set(x.get("supersedes") for x in fd if x.get("supersedes"))
    rows = base + [x for x in ep if x.get("id") not in sup] + fd
    for r in rows:
        rid = r.get("id")
        if rid and rid not in seen:
            seen[rid] = today
    total = len(seen)
    dump(p, {"total": total, "uids": seen, "updated": today})
    added = 0
    for d in seen.values():
        try:
            dd = datetime.strptime(str(d), "%Y-%m-%d").replace(tzinfo=CST)
        except ValueError:
            continue
        gap = (now - dd).days
        if 0 <= gap <= 7:
            added += 1
    return {"total": total, "added_7d": added, "updated": today}


def main():
    days = pipe_day.days_upto(RAW)
    if not days:
        return 1
    day = pick_day(days)
    if not day:
        return 1

    print("发布 %s" % day)
    scores = load(RAW / day / "scores.json")
    diff = load(RAW / day / "diff.json")
    comp = load(RAW / day / "compiled.json")
    fetch = load(RAW / day / "fetch_report.json")
    parsed = load(RAW / day / "parsed.json")

    snap_no = day.replace("-", ".")
    now = datetime.now(CST).strftime("%Y-%m-%dT%H:%M:%S%z")

    snapshot = {
        "meta": {
            "snapshot": snap_no,
            "generated_at": now,
            "rule_version": scores["rule_version"],
            "days_of_pipeline": len(days),
            "auto_rule_count": scores.get("auto_rule_count", 0),
            "auto_rule_breakdown": scores.get("auto_rule_breakdown", {}),
            "rules": rules_index(),
        },
        "index": {
            "global": scores["global"]["score"],
            "n_scored": scores["global"]["n_scored"],
            "n_total": scores["global"]["n_total"],
            "method": scores["global"]["method"],
            "note": scores["global"]["note"],
            "home_index": scores.get("home_index"),
            "home_mix": scores.get("home_mix"),
            "home_dims": scores.get("home_dims"),
            "cond_cap": scores.get("cond_cap"),
        },
        "countries": [
            {
                "country": r["country"],
                "tier": r["tier"],
                "dims": r["dims"],
                "score": r["score"],
                "score_dest": r.get("score_dest"),
                "home_index": r.get("home_index"),
                "home_mix": r.get("home_mix"),
                "partial_score": r["partial_score"],
                "band": r["band"],
                "hits": r["hits"],
                "rules_used": r.get("rules_used", {}),
                "indicators_used": r.get("indicators_used", {}),
                "basis_scope": r.get("basis_scope"),
                "local_rules": r.get("local_rules"),
                "coverage": r["coverage"],
            }
            for r in scores["countries"]
        ],
        "enterprise": {
            "case": "安克创新 140W 氮化镓充电底座",
            "snapshot_baseline": None,
            "switch_p22_wifi": None,
            "note": "企业档案与差异矩阵待确认后填，此处不预填数字",
        },
        "changes": {
            "day": day,
            "first_run": diff["first_run"],
            "counts": diff["counts"],
            "added": diff["added"][:60],
            "removed": diff["removed"][:60],
            "changed": diff["changed"][:60],
        },
        "pending": {
            "total": scores["pending_total"],
            "sample": scores["pending"][:40],
            "note": "缺维不补零、不推估，补齐后再进正式分",
        },
    }

    # 新闻分是当日快照的一部分：必须在写盘、写归档、写 boot 之前叠进去。
    # 以前只在 publish 之后的 news_apply 里叠，归档到 data/snapshot/ 的历史点全是
    # "没有新闻"的版本，首页「综合风险指数 · 按日快照」连日一条平线（2027-01-02 反馈）。
    # 叠加幂等（以 law_dims 为底重算），news_apply 之后再叠一遍结果不变。
    delta_p = DATA / "news_delta.json"
    if delta_p.exists():
        import news_overlay
        delta = load(delta_p) or {}
        moved = news_overlay.apply(snapshot,
                                   None,
                                   delta.get("today_by_country") or {},
                                   delta.get("events") or [],
                                   delta.get("stats") or {},
                                   day=snap_no)
        print("新闻叠加（发布前）：影响 %s 个关境，index.global=%s" % (moved, snapshot["index"]["global"]))
        # 「最新异动」的新闻行也属于快照的一部分：这份列表原先只由 news_daily / news_apply 写，
        # 日更的发布段重建 changes 时把它整段丢掉，页面就变成「卡头写着新闻 N 条、列表只剩法条」。
        # 这里与 news_daily 同一口径补回来（近 7 日、按事件日倒序、最多 40 条）。
        try:
            from news_daily import build_news_today
            _ev = delta.get("events") or []
            _nw = build_news_today(_ev) if _ev else []
            snapshot["changes"]["news"] = _nw
            snapshot["changes"]["news_as_of"] = day
            print("新闻列表（发布前）：%d 条" % len(_nw))
        except Exception as _e:
            print("新闻列表回写失败，保留 news_delta 原状：%s" % _e)

    # 命中明细拆出去：snapshot.json 只留首屏与统计需要的字段
    hits_doc = split_hits(snapshot)

    # 旧快照留 .bak
    cur = DATA / "snapshot.json"
    if cur.exists():
        shutil.copyfile(cur, DATA / "snapshot.json.bak")
    dump(cur, snapshot)
    dump(DATA / "snap_hits.json", hits_doc)

    # 历史快照留六份，按日排队
    HIST.mkdir(parents=True, exist_ok=True)
    dump(HIST / ("%s.json" % snap_no), snapshot)
    olds = sorted(HIST.glob("*.json"))
    for p in olds[:-KEEP]:
        p.unlink()

    # 今日异动单独一份，workflow 按此提交
    dump(DATA / "changelog.json", {
        "day": day,
        "updated_at": now,
        "first_run": diff["first_run"],
        "counts": diff["counts"],
        "by_src": diff.get("by_src", {}),
        "added": diff["added"][:200],
        "added_ext": diff.get("added_ext", [])[:120],
        "removed": diff["removed"][:200],
        "changed": diff["changed"][:200],
        "rule_version": comp["rule_version"],
    })

    # 采集健康
    # 云端新检出没有 raw 原文可回退，一个源 403 就会让页面出现「22 / 23 正常」。
    # 这里用上一版已发布的 health.json 兜底：该源上一次成功的时间与字节照抄，
    # stale_hours 按时差算出来，前端即按「沿用上次成功原文 · 陈旧 N 小时」的灰字口径显示。
    prev_health = {}
    try:
        _old = load(DATA / "health.json") or {}
        for _it in (_old.get("items") or []):
            if _it.get("id") and (_it.get("ok") or _it.get("stale_hours") is not None):
                prev_health[_it["id"]] = _it
    except Exception:
        prev_health = {}
    # 已发布的 health.json 也可能已被前一轮失败覆盖过，再从入库的逐日 fetch_report 里补：
    # 取最近一天的成功记录，保证「沿用上次成功原文」有据可依。
    if RAW.exists():
        for _d in sorted([p for p in RAW.iterdir() if p.is_dir()], reverse=True)[:30]:
            _fr = _d / "fetch_report.json"
            if not _fr.exists():
                continue
            try:
                for _it in ((load(_fr) or {}).get("items") or []):
                    if _it.get("id") and _it.get("ok") and _it["id"] not in prev_health:
                        prev_health[_it["id"]] = _it
            except Exception:
                pass

    def _item(x):
        return health_item(x, prev_health)

    dump(DATA / "health.json", {
        "day": day,
        "checked_at": now,
        "total": fetch["total"],
        "ok": fetch["ok"],
        "fail": fetch["fail"],
        "items": [_item(x) for x in fetch["items"]],
    })

    # 首屏合并包：把首屏要用的几个小组件并成一个请求（前端取不到时仍可退回逐文件读取）
    boot = {"snap": snapshot}
    # 首屏「最新异动」的新闻行直接读 boot.nw，不能等 news 那一趟再补
    boot["nw"] = (snapshot.get("changes") or {}).get("news") or []

    # ePing 上游口径：最近分发日与断档天数。上游真没发就在页面说明，不能让人误判平台故障
    epm_p = RAW / day / "eping.meta.json"
    if epm_p.exists():
        m = load(epm_p)
        boot["eping"] = {
            "latest_distributed": m.get("latest_distributed"),
            "gap_days": m.get("gap_days"),
            "window_items": m.get("items"),
            "new_ids": m.get("new_ids"),
            "members": m.get("members"),
        }

    # 首屏时间线种子与前 30 条：左列口径与页面一致（已生效取生效日、未生效取发布日），
    # 倒序后取前 30 条，字段只留时间线用得到的，避免把 basis 长文本又塞回首屏。
    day_iso = (snapshot.get("meta", {}).get("snapshot") or "").replace(".", "-")
    base_rules = json.loads((DATA / "rules_meta.json").read_text(encoding="utf-8")).get("rules", [])
    ep_file, fd_file = DATA / "eping_rules.json", DATA / "fedreg_rules.json"
    ep_rules = json.loads(ep_file.read_text(encoding="utf-8")).get("rules", []) if ep_file.exists() else []
    fd_rules = json.loads(fd_file.read_text(encoding="utf-8")).get("rules", []) if fd_file.exists() else []
    sup = set(x.get("supersedes") for x in fd_rules if x.get("supersedes"))
    boot["n_rules"] = len(base_rules) + len([x for x in ep_rules if x.get("id") not in sup]) + len(fd_rules)

    # 顶栏「新闻源 N 个」的存量口径：与 health.json 的 23 个日更源分开显示，
    # 免得 23 被读成平台全部数据源。新闻源只报登记数量，个别站点抖动不改变这个数。
    ns_file = DATA / "news_sources.json"
    if ns_file.exists():
        boot["news_src"] = len(json.loads(ns_file.read_text(encoding="utf-8")).get("sources", []))

    def _sk(x):
        eif = (x.get("effective_from") or "")[:10]
        pub = (x.get("distributed") or x.get("published_at") or "")[:10]
        return eif if (eif and eif <= day_iso) else pub

    keep = ("id", "name", "jur", "dim", "severity", "effective_from", "distributed", "published_at",
            "status", "source", "title_en", "symbol", "area", "uid")
    boot["tl"] = [{k: r.get(k) for k in keep if r.get(k) is not None}
                  for r in sorted(base_rules, key=_sk, reverse=True)[:30]]
    for fname, key in [("iso_map.json", "iso"), ("world_dots.json", "dots"), ("products.json", "prod"),
                       ("scoring_config.json", "cfg"), ("kpi_history.json", "hist")]:
        fp = DATA / fname
        boot[key] = json.loads(fp.read_text(encoding="utf-8")) if fp.exists() else None
    for fname, key in [("changelog.json", "chg"), ("health.json", "health"),
                       ("flag_map.json", "flags")]:
        fp = DATA / fname
        if fp.exists():
            boot[key] = json.loads(fp.read_text(encoding="utf-8"))
    # 原文链接修复映射：首屏「最近生效」的原文角标要用它，不能等懒加载
    fp = DATA / "url_fix.json"
    if fp.exists():
        boot["urlfix"] = (json.loads(fp.read_text(encoding="utf-8")) or {}).get("map") or {}
    dump(DATA / "boot.json", boot)

    print("发布：快照 %s，关境 %d，条目 %d，历史留 %d 份" % (
        snap_no, len(snapshot["countries"]), len(parsed["items"]), len(list(HIST.glob('*.json')))))
    print("  综合指数 %s（%d/%d 关境六维齐全）" % (
        snapshot["index"]["global"], snapshot["index"]["n_scored"], snapshot["index"]["n_total"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
