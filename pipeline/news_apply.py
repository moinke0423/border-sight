# -*- coding: utf-8 -*-
"""新闻增量叠加（不抓网）：把 data/news_delta.json 里已存的新闻增量贴回新快照。

为什么要把"抓"和"叠"拆开
  · 抓新闻要访问 GDELT，是全链路最慢、最受外部限流的一段；法条主链路必须每天跑完。
    所以抓取与打分放进独立 workflow（news-daily.yml），主日更只做这一步"叠加"。
  · 主日更的 build 会重写 snapshot.json（丢掉 news_delta / law_dims），
    这里把上一次抓到的新闻增量重新贴回去，保证当日分数里新闻分不丢。
  · 幂等：只读文件、只按固定公式叠加，跑几趟结果都一样。

返回码
  0  叠加完成，或没有新闻增量可叠（首次接入）
  非零 不该出现；出现说明 snapshot 或 news_delta 被破坏
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "pipeline"))
DATA = ROOT / "data"


def main():
    from news_daily import apply_to_snapshot

    p = DATA / "news_delta.json"
    if not p.exists():
        print("没有 data/news_delta.json，新闻叠加跳过（新闻段尚未跑过）")
        return 0
    d = json.loads(p.read_text(encoding="utf-8"))
    by_country = d.get("by_country") or {}
    today_by_country = d.get("today_by_country") or {}
    events = d.get("events") or []
    stats = d.get("stats") or {}
    if not by_country and not events:
        print("news_delta 为空，新闻叠加跳过")
        return 0
    got = apply_to_snapshot(by_country, today_by_country, events, stats)
    print("新闻叠加：影响 %s 个关境，今日新事件 %s 条（news_delta day=%s）" % (
        got.get("applied"), got.get("news_today"), (d.get("meta") or {}).get("day")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
