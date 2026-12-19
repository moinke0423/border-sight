# 关境之间 · BORDER SIGHT

3C 消费电子企业出海法律合规风险平台。覆盖 190 个关境，43 条元规则，六维评分。

- 平台网址：[moinke0423.github.io/border-sight](https://moinke0423.github.io/border-sight/)
- 当前快照：2026.12.16（设计值，首爬后按实测回填）
- 依据：《项目四_执行书_照着做_V8.0》

## 目录

| 目录 | 内容 |
|---|---|
| data/ | 四份人工维护的 json、每日快照、历史快照、原文（不进仓库） |
| pipe/ | 抓取、解析、比对、编译、算分、发布六个脚本 |
| .github/workflows/ | 每日定时任务 |

## 每日更新

GitHub Actions 按 `.github/workflows/daily.yml` 在 UTC 18:00（北京时间次日 02:00）起一台临时机器，依次跑抓取、解析、比对、编译、算分、发布六段，把结果提交回仓库。页面不抓数，只读同源的 `data/snapshot.json`，因此老师打开的永远是当天数据。

原文不进仓库：`data/raw/` 写进 `.gitignore`，每次运行打成产物包上传，保留九十天，回放时按日期取包里的原文、按哈希核对。
