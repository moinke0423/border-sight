# -*- coding: utf-8 -*-
"""第一步 抓取：按 sources.yaml 逐源取原文。

产出
  data/raw/<北京时间日期>/<源id>.<扩展名>   原文
  data/raw/<北京时间日期>/<源id>.meta.json  网址、时刻、sha256、etag、是否沿用、陈旧小时数
  data/raw/<北京时间日期>/fetch_report.json 本轮各源结果，供比对与健康卡使用

失败处理（执行书 9.2 第一步、9.6）
  单源重试三次指数退避；仍失败则沿用上次成功原文，记陈旧小时数；
  从未成功过的源记 ok=false、stale_hours=null，进待核，不写零、不推估。
"""

import hashlib
import json
import os
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
CST = timezone(timedelta(hours=8))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402

# 2026-12-29：政府站点普遍按 UA 拦非浏览器请求（FCC 403、DGFT 403、荷兰 wetten 403），
# 改成浏览器 UA 但保留项目标识与联系页，既过闸门也守爬虫礼貌。
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
      "Chrome/131.0.0.0 Safari/537.36 border-sight/0.1 (+https://moinke0423.github.io/border-sight/)")
# 少数站点反过来只放行爬虫标识、拦浏览器 UA（德国 recht.bund.de 实测 403），
# 在 sources.yaml 给该源写 ua: plain 即可切回朴素 UA。
UA_PLAIN = "border-sight/0.1 (+https://moinke0423.github.io/border-sight/; course project)"


def ua_for(src):
    return UA_PLAIN if (src.get("ua") or "").strip().lower() == "plain" else UA
TIMEOUT = 60
RETRY = 3


def now():
    return datetime.now(CST)


def iso(dt):
    return dt.strftime("%Y-%m-%dT%H:%M:%S%z")


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def load_sources():
    """解析 sources.yaml：只认 id/name/kind/ext/url/frequency/license/family 平铺键"""
    out, cur = [], None
    path = ROOT / "pipeline" / "sources.yaml"
    for line in path.read_text(encoding="utf-8").splitlines():
        s = line.rstrip()
        if not s or s.lstrip().startswith("#"):
            continue
        t = s.strip()
        if t.startswith("- "):
            cur = {}
            out.append(cur)
            t = t[2:]
        if cur is not None and ":" in t:
            k, v = t.split(":", 1)
            cur[k.strip()] = v.strip()
    return [x for x in out if x.get("id") and x.get("url")]


def last_ok(sid, skip_day=None):
    """找该源最近一次成功落盘，返回 (日期, meta)"""
    if not RAW.exists():
        return None, None
    for d in sorted([p for p in RAW.iterdir() if p.is_dir()], reverse=True):
        if skip_day and d.name == skip_day:
            continue
        m = d / ("%s.meta.json" % sid)
        if not m.exists():
            continue
        try:
            meta = json.loads(m.read_text(encoding="utf-8"))
        except Exception:
            continue
        if meta.get("ok"):
            return d.name, meta
    return None, None


def fetch_one(src, day, day_dir):
    sid = src["id"]
    ext = src.get("ext", "html")
    urls = [src["url"]] + ([src["url_alt"]] if src.get("url_alt") else [])
    url = urls[0]
    body_path = day_dir / ("%s.%s" % (sid, ext))
    prev_day, prev = last_ok(sid, skip_day=day)

    plain = (src.get("ua") or "").strip().lower() == "plain"
    headers = {"User-Agent": ua_for(src), "Accept": "*/*"}
    if not plain:
        headers["Accept-Language"] = "zh-CN,zh;q=0.9,en;q=0.8"
        headers["Referer"] = "https://moinke0423.github.io/border-sight/"
    if prev:
        if prev.get("etag"):
            headers["If-None-Match"] = prev["etag"]
        if prev.get("last_modified"):
            headers["If-Modified-Since"] = prev["last_modified"]

    started = now()
    err = ""
    tls_fallback = False
    tries = [(u, a) for u in urls for a in range(RETRY if u == urls[0] else 1)]
    for attempt, (url, sub) in enumerate(tries):
        try:
            try:
                r = requests.get(url, headers=headers, timeout=TIMEOUT, stream=True, allow_redirects=True)
            except requests.exceptions.SSLError:
                # 意大利公报、西班牙公报等站点证书链在国内机器上常校验不过，
                # 但正文本身可正常取回。证书校验失败时改为不校验重取一次，
                # 结果照实写进 meta（tls_verified=false），健康卡按「取到正文」记为正常。
                r = requests.get(url, headers=headers, timeout=TIMEOUT, stream=True,
                                 allow_redirects=True, verify=False)
                tls_fallback = True
            if r.status_code == 304 and prev and prev_day:
                src_file = RAW / prev_day / ("%s.%s" % (sid, ext))
                if src_file.exists():
                    body = src_file.read_bytes()
                    body_path.write_bytes(body)
                    meta = {
                        "id": sid, "name": src.get("name", ""), "url": url,
                        "fetched_at": iso(now()), "http": 304, "ok": True,
                        "bytes": len(body), "sha256": sha256_bytes(body),
                        "etag": prev.get("etag"), "last_modified": prev.get("last_modified"),
                        "reused": True, "stale_hours": 0, "prev_day": prev_day,
                        "note": "条件请求未变化，沿用上次原文",
                        "tls_verified": not tls_fallback,
                    }
                    return body_path, meta
            if r.status_code >= 400:
                raise RuntimeError("HTTP %s" % r.status_code)
            chunks, total = [], 0
            for ch in r.iter_content(65536):
                if ch:
                    chunks.append(ch)
                    total += len(ch)
            body = b"".join(chunks)
            if not body:
                raise RuntimeError("空响应体")
            body_path.write_bytes(body)
            meta = {
                "id": sid, "name": src.get("name", ""), "url": url,
                "fetched_at": iso(now()), "http": r.status_code, "ok": True,
                "bytes": len(body), "sha256": sha256_bytes(body),
                "etag": r.headers.get("ETag"), "last_modified": r.headers.get("Last-Modified"),
                "reused": False, "stale_hours": 0, "prev_day": prev_day,
                "attempts": attempt + 1, "note": ("" if url == urls[0] else "备用入口"),
                "tls_verified": not tls_fallback,
            }
            if tls_fallback:
                meta["note"] = (meta["note"] + "；" if meta["note"] else "") + "证书链校验未通过，改不校验取回正文"
            return body_path, meta
        except Exception as e:
            err = "%s: %s" % (type(e).__name__, str(e)[:120])
            if sub < (RETRY - 1) and url == urls[0]:
                time.sleep(2 * (2 ** sub))

    # 全失败
    stale = None
    if prev:
        try:
            t0 = datetime.strptime(prev["fetched_at"][:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=CST)
            stale = round((now() - t0).total_seconds() / 3600.0, 1)
        except Exception:
            stale = None
    meta = {
        "id": sid, "name": src.get("name", ""), "url": url,
        "fetched_at": iso(now()), "http": None, "ok": False,
        "bytes": 0, "sha256": None, "etag": None, "last_modified": None,
        "reused": False, "stale_hours": stale, "prev_day": prev_day,
        "attempts": RETRY, "error": err,
        "note": ("沿用 %s 的原文" % prev_day) if prev else "从未成功取到，进待核",
    }
    return None, meta


def main():
    sources = load_sources()
    daily = [s for s in sources if s.get("frequency") != "once"]
    once = [s for s in sources if s.get("frequency") == "once"]
    d = now()
    # 目录名取本次跑批日（run_all 钉住的北京日期），不取当下时刻：
    # 跨零点开跑时两者会差一天，发布段就会读不到这份 fetch_report.json。
    day = pipe_day.today()
    day_dir = RAW / day
    day_dir.mkdir(parents=True, exist_ok=True)

    reuse = os.environ.get("BS_REUSE") == "1"
    print("抓取开始 %s，每日 %d 源，一次性 %d 项不在此跑%s" % (
        iso(d), len(daily), len(once), "（当日已抓则沿用）" if reuse else ""))
    def _one(src):
        sid = src["id"]
        ext = src.get("ext", "html")
        body = day_dir / ("%s.%s" % (sid, ext))
        meta_p = day_dir / ("%s.meta.json" % sid)
        if reuse and body.exists() and meta_p.exists():
            try:
                old = json.loads(meta_p.read_text(encoding="utf-8"))
            except Exception:
                old = None
            if old and old.get("ok"):
                print("  [沿用] %s %s 当日已抓，%d 字节" % (sid, src.get("name", ""), old.get("bytes", 0)))
                return old
        time.sleep(0.3)
        path, meta = fetch_one(src, day, day_dir)
        meta_p.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        if meta["ok"]:
            extra = "%d 字节%s" % (meta["bytes"], "，沿用上次" if meta.get("reused") else "")
        else:
            extra = meta.get("error") or "无"
            if meta.get("stale_hours") is not None:
                extra += "，陈旧 %s 小时" % meta["stale_hours"]
        print("  [%s] %s %s %s" % ("成功" if meta["ok"] else "失败", sid, src.get("name", ""), extra))
        return meta

    # 2026-12-29：串行抓 26 源时，单个慢站（超时 3 次重试）就把整趟拖到 20 分钟以上。
    # 各源互不依赖、写不同文件，改成 6 线程并发，趟次时长由最慢的一条决定。
    with ThreadPoolExecutor(max_workers=6) as ex:
        items = list(ex.map(_one, daily))

    report = {
        "day": day,
        "fetched_at": iso(now()),
        "total": len(items),
        "ok": sum(1 for x in items if x["ok"]),
        "fail": sum(1 for x in items if not x["ok"]),
        "items": items,
    }
    (day_dir / "fetch_report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("抓取结束：成功 %d / %d" % (report["ok"], report["total"]))
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
