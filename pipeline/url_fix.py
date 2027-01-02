# -*- coding: utf-8 -*-
"""原文链接修复：把打不开的规则原文地址换成「能打开且能看到该条内容」的入口。

背景（2026-12-28）：全站 578 个唯一原文链接里，约 170 个在国内网络打开是 404/403/
SSL/超时。逐条实测后分两类处理：
  ① ePing 详情页路由已下线（所有 /en/Notification/Details/<id> 均 404），其站内搜索页
     /en/Search 是前端渲染，不认任何 URL 检索参数（实测 searchText/symbol/q/freeText
     打开后筛选框为空、列表仍是全部 107810 条）——因此改走 cn.bing.com 检索该通报符号，
     实测 200 且页面含该符号，点开即能找到 ePing/WTO 文档或国内转载。
  ② 站点在境内不可达或被 403（Légifrance、FCC 附件、加拿大司法部、若干小国部门站）——
     同样改用 cn.bing.com 检索该条文号或标题，点开即能看到该条的公开页面或转载。
其余 200/206/202（Cloudflare 挑战但浏览器可过）一律不动，避免把能打开的原文降级成检索页。

用法：
  python pipeline/url_fix.py            # 沿用上次探测结论，只重算映射
  python pipeline/url_fix.py --probe    # 全量重探（约 3 分钟），发现新的坏链
输出 data/url_fix.json：
  {"probed_at": "...", "map": {"https://原链接": {"url": "替换后", "kind": "search"}},
   "stats": {"probed": n, "bad": n, "eping": n, "other": n}}
"""

import io, json, re, sys, time, collections
import concurrent.futures as cf
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = DATA / "url_fix.json"

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8"}

# 这些状态视为「浏览器能打开」：200 正常、206 分段、202 Cloudflare 挑战、307 跳转
OK = {200, 202, 206, 301, 302, 307, 308}
EPING_DETAIL = "https://eping.wto.org/en/Notification/Details/"


def load(p):
    return json.loads(io.open(str(p), encoding="utf-8").read())


def collect():
    """收集全站会出现在前端的所有原文链接，附带该条的 symbol / 文号 / 标题，供检索兜底用"""
    meta = {}
    def feed(rules, src_name):
        for r in rules:
            u = (r.get("source") or "").strip()
            if not u.startswith("http"):
                continue
            if u not in meta:
                meta[u] = {
                    "rule": r.get("id") or r.get("rule"),
                    "symbol": r.get("symbol") or "",
                    "doc_no": r.get("doc_no") or "",
                    "name": r.get("name") or "",
                    "title": r.get("title") or "",
                    "src": src_name,
                }
    feed(load(DATA / "rules_meta.json").get("rules", []), "meta")
    for f in ("eping_rules.json", "fedreg_rules.json", "auto_rules.json"):
        p = DATA / f
        if p.exists():
            feed(load(p).get("rules", []), f)
    return meta


def probe(u):
    """单链探测：超时/连接类失败再试两次，避免把瞬时抖动误判成坏链"""
    import requests
    last = "ERR"
    for i in range(3):
        try:
            r = requests.get(u, headers=UA, timeout=15, stream=True, allow_redirects=True)
            code = r.status_code
            r.close()
            if code in OK or i == 2:
                return code
            last = code
        except Exception as e:
            last = type(e).__name__[:10]
        time.sleep(1.0 + i)
    return last


def symbol_of(url, info):
    """ePing 通报符号：优先规则自带 symbol，否则由内部 id 还原"""
    sym = (info.get("symbol") or "").strip()
    if sym and "等" not in sym and "/" in sym:
        return sym
    m = re.match(r"^G/[A-Z]+/N/[A-Z0-9]+/\d+", sym or "")
    if m:
        return m.group(0)
    rid = str(info.get("rule") or "")
    m = re.match(r"^EPING-(G-[A-Z]+-N-[A-Z0-9]+-\d+(?:-(?:Add|Rev|Corr)-\d+)*)$", rid)
    if m:
        s = m.group(1).replace("-", "/")
        s = re.sub(r"/(Add|Rev|Corr)/(\d+)$", r"/\1.\2", s)
        return s
    return ""


def keyword_of(info):
    for k in ("symbol", "doc_no"):
        v = (info.get(k) or "").strip()
        if v and len(v) <= 60:
            return v
    t = (info.get("title") or info.get("name") or "").strip()
    t = re.sub(r"^[^·]{1,8}·\s*", "", t)          # 去掉「国家 · 」前缀
    t = re.sub(r"[（(].*?[）)]", "", t)            # 去掉括注
    return t[:48]


def official_map():
    """外部核验过的「官方原文可直开页」，优先于站内检索。

    WorkBuddy 第 3 批 145 条实测「境内 GET 200 且正文 ≥200 字」的官方直链，
    落在 data/url_official.json。用户点「原文」时要看到该条内容本身，
    检索页只能兜底，不能占位。
    """
    p = DATA / "url_official.json"
    if not p.exists():
        return {}
    try:
        return load(p).get("map", {}) or {}
    except Exception:
        return {}


def build_fix(bad, meta):
    fix = {}
    ep = other = off_hit = 0
    offm = official_map()
    for u, info in bad.items():
        off = offm.get(u)
        if off and off.get("url"):
            fix[u] = {"url": off["url"], "kind": off.get("kind") or "official",
                      "why": "改用该条官方原文可直开页（外部逐条实测 200 且正文≥200 字）",
                      "dom": re.sub(r"^https?://([^/]+).*", r"\1", u)}
            other += 1
            off_hit += 1
            continue
        if u.startswith(EPING_DETAIL):
            sym = symbol_of(u, info)
            if sym:
                fix[u] = {"url": "https://cn.bing.com/search?q=" + quote('"%s"' % sym, safe=""),
                          "kind": "search",
                          "why": "ePing 详情路由下线且站内搜索不认 URL 参数，改检索该通报号",
                          "dom": "eping.wto.org"}
                ep += 1
                continue
        kw = keyword_of(info)
        dom = re.sub(r"^https?://([^/]+).*", r"\1", u)
        q = kw or dom
        fix[u] = {"url": "https://cn.bing.com/search?q=" + quote(q, safe=""),
                  "kind": "search", "why": "站点境内不可达或 403，改检索该条文号/标题",
                  "dom": dom}
        other += 1
    return fix, ep, other, off_hit


def main():
    do_probe = "--probe" in sys.argv or not OUT.exists()
    meta = collect()
    print("收集原文链接 %d 个" % len(meta))
    old = load(OUT) if OUT.exists() else {"map": {}}

    if do_probe:
        bad = {}
        with cf.ThreadPoolExecutor(max_workers=24) as ex:
            res = dict(zip(meta, ex.map(probe, list(meta))))
        for u, c in res.items():
            if c not in OK:
                bad[u] = meta[u]
        print("探测完成：异常 %d / %d" % (len(bad), len(meta)))
        cnt = collections.Counter(str(v) for v in res.values())
        print("状态分布:", dict(cnt))
        fix, ep, other, off_hit = build_fix(bad, meta)
        # 探明可打开的老映射要撤掉，避免把已恢复的原文继续指到检索页
        for u in list(old.get("map", {})):
            if u not in bad:
                fix.pop(u, None)
    else:
        fix = dict(old.get("map", {}))
        # 每天只探「还没进过映射」的新链接：ePing 新通报、自动入库新法条。
        # 已映射的不重探，避免每日管道为几百条历史链接耗掉几分钟。
        fresh = [u for u in meta if u not in fix]
        newbad = {}
        if fresh:
            with cf.ThreadPoolExecutor(max_workers=16) as ex:
                for u, c in zip(fresh, ex.map(probe, fresh)):
                    if c not in OK:
                        newbad[u] = meta[u]
        if newbad:
            f2, e2, o2, off_hit = build_fix(newbad, meta)
            fix.update(f2)
            print("新增坏链 %d 条已补映射" % len(f2))
        # 已映射但源头已恢复的不动（下一轮 --probe 统一校正）
        ep = sum(1 for v in fix.values() if "eping.wto.org" in v.get("url", ""))
        other = len(fix) - ep
        print("沿用上次结论：替换 %d 条（新探 %d 条）" % (len(fix), len(fresh)))

    out = {
        "probed_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "map": fix,
        "stats": {"total_urls": len(meta), "bad": len(fix), "eping": ep, "other": other,
                  "official": off_hit if do_probe or newbad else sum(
                      1 for v in fix.values() if v.get("kind") in ("official", "doc", "mirror"))},
        "note": "只在原文确实打不开时替换为站内检索/官方检索入口，可打开的一律保留原文直链",
    }
    io.open(str(OUT), "w", encoding="utf-8", newline="").write(
        json.dumps(out, ensure_ascii=False, indent=1).replace("\n", "\r\n"))
    print("写入 url_fix.json：替换 %d 条（ePing %d、其他 %d）" % (len(fix), ep, other))
    for u in list(fix)[:6]:
        print("  %-70s -> %s" % (u[:70], fix[u]["url"][:80]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
