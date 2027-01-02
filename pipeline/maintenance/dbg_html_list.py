# -*- coding: utf-8 -*-
"""单页诊断：给 URL 与选择器，打印命中锚点、日期、标题，用来校对列表源。

用法：python pipeline/dbg_html_list.py <url> <selector> [lang]
"""
import re
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import news_daily as nd  # noqa: E402


def main(argv=None):
    argv = argv or sys.argv[1:]
    url, sel = argv[0], argv[1]
    lang = argv[2] if len(argv) > 2 else ""
    r = requests.get(url, headers={"User-Agent": nd.FEED_UA, "Accept": nd.FEED_ACCEPT}, timeout=25)
    print("HTTP", r.status_code, len(r.content), "字节", r.headers.get("content-type"))
    txt = nd._decode_body(r)
    scan = nd._LinkScan()
    scan.feed(txt)
    rules = nd._sel_to_rules(sel)
    print("规则", rules)
    n = 0
    for a in scan.links:
        href = (a["href"] or "").strip()
        title = re.sub(r"\s+", " ", "".join(a["text"] or [])).strip()
        if not any(tag == "a" and (not attr or (tok and tok in (a["attrs"].get(attr) or ""))) for tag, attr, tok in rules):
            continue
        n += 1
        if n > 12:
            break
        ctx = scan.context(a)
        print("-", len(title), repr(title[:70]))
        print("  href", href[:90])
        print("  ctx", repr(ctx[:200]))
    print("命中锚点", n)
    for kw in ("<time", "datetime=", "date"):
        print(kw, "出现", txt.lower().count(kw))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
