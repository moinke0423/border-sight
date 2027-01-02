# -*- coding: utf-8 -*-
"""总调度：抓取、解析、比对、编译、重算、发布、公报、KPI 历史、覆盖表，依次跑九步。

返回码
  0  六步全过，可以提交
  非零 停在失败那一步，workflow 不提交，线上继续用上一版（执行书 9.4）

单源抓取失败不算整轮失败：fetch 已按 9.6 沿用上次成功值并记陈旧小时数，
只有全部源都取不到、或解析与发布本身出错，才判整轮失败。
"""

import importlib
import json
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "pipeline"))

CST = timezone(timedelta(hours=8))

import pipe_day  # noqa: E402  （放在 sys.path 之后）
STEPS = [
    ("fetch", "抓取"),
    ("fetch_eping", "通报抓取"),
    ("parse", "解析"),
    ("diff", "比对"),
    ("compile", "编译"),
    ("compile_eping", "通报编译"),
    ("fedreg_daily", "联邦公报多维日更"),
    ("auto_ingest", "官报自动条目化"),
    ("sync_status", "施行状态同步"),
    ("intake_registry", "入库登记"),
    ("score", "重算"),
    ("url_fix", "原文链接修复"),
    ("publish", "发布"),
    ("watch_fr", "联邦公报"),
    ("watch_recall", "CPSC 召回"),
    # 新闻抓取已拆到独立 workflow（news-daily.yml），这里只把已存的新闻增量贴回新快照，
    # 抓网失败不会拖累法条主链路的 40 分钟预算。
    ("news_apply", "新闻异动叠加"),
    ("build_kpi", "KPI 历史"),
    ("coverage", "覆盖表"),
]


def main():
    started = time.time()
    # 一次跑批钉一个北京日期，跨零点也不许中途换日（见 pipe_day 注释）
    day = pipe_day.pin()
    print("=" * 46)
    print("管道开跑 %s（本次跑批日 %s）" % (datetime.now(CST).strftime("%Y-%m-%d %H:%M:%S"), day))
    for mod, name in STEPS:
        t0 = time.time()
        m = importlib.import_module(mod)
        rc = m.main()
        # 模块必须显式 return 0。拿到 None 说明 main() 漏写返回，按失败处理：
        # 以前把 None 当成功，等于把「模块自己没跑完」当成跑通，
        # 抓了不写、算半截也能让工作流提交（2026-12-27 事故的根因）。
        if rc is None:
            print("停在【%s】%s 的 main() 没有显式 return 0，按失败处理，不提交" % (name, mod))
            return 1
        used = round(time.time() - t0, 1)
        if rc != 0:
            print("停在【%s】第 %s 步，返回码 %s，不提交" % (name, mod, rc))
            return 1
        print("  第 %s 步 %s 完成，%ss" % (STEPS.index((mod, name)) + 1, name, used))
    print("%s 步全过，用时 %ss" % (len(STEPS), round(time.time() - started, 1)))
    print("=" * 46)

    # 收尾自检：快照必须落到今天（北京）。不是今天，说明抓取虽过、发布段没真正跑通，
    # 整轮算失败，绝不把「抓了但没入分」的半成品当成跑通。
    snap_p = ROOT / "data" / "snapshot.json"
    if not snap_p.exists():
        print("自检失败：没有 data/snapshot.json")
        return 1
    snap = json.loads(snap_p.read_text(encoding="utf-8"))
    snap_no = (snap.get("meta") or {}).get("snapshot", "")
    today = pipe_day.today().replace("-", ".")
    if snap_no != today:
        print("自检失败：快照 %s ≠ 今天 %s，发布段没跑通" % (snap_no, today))
        return 1
    print("自检通过：快照 %s" % snap_no)

    # 第二层自检：外部源（通报 / 联邦公报 / 官报自动条目化）里当期有效的规则，
    # 必须全部出现在当日命中表里。任一条流失就让整轮失败，不许静默改变关境分数。
    from assert_rules_present import main as check_rules_present
    rc = check_rules_present()
    if rc is None or rc != 0:
        print("自检失败：有当期有效规则没进当日命中，按失败处理，不提交")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
