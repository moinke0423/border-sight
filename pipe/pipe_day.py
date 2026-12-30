# -*- coding: utf-8 -*-
"""管道统一「今天」：一次跑批只认一个北京日期。

2026-12-30 夜间那轮跑批跨了北京时间零点：抓取在 23:59 落下 12-30 的目录，
联邦公报与官报条目化在 00:00 之后又建了 12-31 的目录，发布段按「最新目录」
取到 12-31，回头读 fetch_report.json 直接 FileNotFound，整轮判失败、当天不提交。
以后 run_all 开跑即把北京日期钉进环境变量 BS_PIPE_DAY，子模块一律读它：
抓取写哪个目录、发布读哪个目录，始终是同一个日期。
"""

import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

CST = timezone(timedelta(hours=8))
ENV = "BS_PIPE_DAY"


def today():
    """本次跑批的日期（YYYY-MM-DD）。没有钉住时才退回北京当下。"""
    v = (os.environ.get(ENV) or "").strip()
    if v:
        return v
    return datetime.now(CST).strftime("%Y-%m-%d")


def pin(day=None):
    """钉住日期，返回钉住的字符串。run_all 开跑时调用一次。"""
    d = (day or "").strip() or datetime.now(CST).strftime("%Y-%m-%d")
    os.environ[ENV] = d
    return d


def days_upto(raw):
    """raw 下不晚于本次跑批日期的目录，按日期升序。

    跨零点时可能已经出现「明天的空目录」，它不属于本次跑批，必须排除，
    否则 diff/compile/score/publish 都会指到一个没写完的目录。
    """
    cap = today()
    return sorted([p.name for p in Path(raw).iterdir() if p.is_dir() and p.name <= cap])
