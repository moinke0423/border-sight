# -*- coding: utf-8 -*-
"""总调度：抓取、解析、比对、编译、重算、发布、公报、KPI 历史、覆盖表，依次跑九步。

返回码
  0  六步全过，可以提交
  非零 停在失败那一步，workflow 不提交，线上继续用上一版（执行书 9.4）

单源抓取失败不算整轮失败：fetch 已按 9.6 沿用上次成功值并记陈旧小时数，
只有全部源都取不到、或解析与发布本身出错，才判整轮失败。
"""

import importlib
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "pipe"))

CST = timezone(timedelta(hours=8))
STEPS = [
    ("fetch", "抓取"),
    ("fetch_eping", "通报抓取"),
    ("parse", "解析"),
    ("diff", "比对"),
    ("compile", "编译"),
    ("compile_eping", "通报编译"),
    ("fedreg_daily", "联邦公报多维日更"),
    ("score", "重算"),
    ("publish", "发布"),
    ("watch_fr", "联邦公报"),
    ("build_kpi", "KPI 历史"),
    ("coverage", "覆盖表"),
]


def main():
    started = time.time()
    print("=" * 46)
    print("管道开跑 %s" % datetime.now(CST).strftime("%Y-%m-%d %H:%M:%S"))
    for mod, name in STEPS:
        t0 = time.time()
        m = importlib.import_module(mod)
        rc = m.main()
        used = round(time.time() - t0, 1)
        if rc != 0:
            print("停在【%s】第 %s 步，返回码 %s，不提交" % (name, mod, rc))
            return rc
        print("  第 %s 步 %s 完成，%ss" % (STEPS.index((mod, name)) + 1, name, used))
    print("%s 步全过，用时 %ss" % (len(STEPS), round(time.time() - started, 1)))
    print("=" * 46)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
