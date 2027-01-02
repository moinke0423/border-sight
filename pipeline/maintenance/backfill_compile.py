# -*- coding: utf-8 -*-
"""回溯入库：把 eping_backfill.json 里的 3C 相关通报折成规则并入累积库。

口径与每日 compile_eping 完全一致（同一套 relevance / severity_of），只在两处不同：
  1. 标题改成「中文摘要」——成员中文名 + 品类中文词 + 文书类型，英文原题另存 title_en，
     通报号只存 symbol，前端放在偏后位置；中外双语都在，但标题不再是一串编号。
  2. 无拟生效日的条目不再叫「通报期」：分数照计，status 记「已生效」，由前端按
     「有日期就标、没日期不标」展示；有日期且未到的仍是「待生效」。
     —— 这是用户明确指定的展示规则，数据层同时保留 eif_proposed 原值以便复核。

用法：python -u pipeline/backfill_compile.py [--write]
"""
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "data"
CST = timezone(timedelta(hours=8))
sys.path.insert(0, str(ROOT / "pipeline"))
from compile_eping import relevance, severity_of, norm, clean, zh_title, dim_of  # noqa: E402


def main():
    write = "--write" in sys.argv
    today = datetime.now(CST).strftime("%Y-%m-%d")
    blob = json.loads((DATA / "eping_backfill.json").read_text(encoding="utf-8"))
    items = blob["items"]
    members = json.loads((DATA / "eping_members.json").read_text(encoding="utf-8"))
    members = members["members"] if isinstance(members, dict) else members
    mcode = {str(m.get("code") or ""): m for m in members}
    men = {str(m.get("en") or "").lower(): m for m in members}
    ctry = json.loads((DATA / "countries.json").read_text(encoding="utf-8"))
    known_zh = {c.get("country") for t in ("A", "B") for c in ctry.get(t, []) if c.get("country")}
    # 平台的关境码统一从 coverage 的 191 行取（country → jur），不再依赖成员表里的手填 jur
    cov = json.loads((DATA / "coverage.json").read_text(encoding="utf-8"))
    zh2jur = {r["country"]: r.get("jur") or "" for r in cov.get("rows", [])}
    fixed = 0
    for mb in members:
        if not mb.get("jur"):
            zs = mb.get("countries") or ([mb.get("zh")] if mb.get("zh") else [])
            for z in zs:
                if zh2jur.get(z):
                    mb["jur"] = zh2jur[z]
                    fixed += 1
                    break
    if fixed:
        (DATA / "eping_members.json").write_text(
            json.dumps({"members": members} if isinstance(
                json.loads((DATA / "eping_members.json").read_text(encoding="utf-8")), dict) else members,
                ensure_ascii=False, indent=1), encoding="utf-8")
        print("顺手补齐成员表法域码 %d 条" % fixed)

    rules, held, stats = [], {}, {"items": len(items), "relevant": 0, "scored": 0, "pending": 0,
                                 "held": 0, "no_eif": 0, "eif": 0, "merged_files": 0}
    for it in items:
        if not relevance(it)[3]:
            continue
        stats["relevant"] += 1
        sym = (it.get("symbol") or "").strip()
        if not sym:
            continue
        m = mcode.get(str(it.get("member_code") or "").strip()) or men.get(str(it.get("member") or "").lower())
        countries = [c for c in ((m or {}).get("countries") or [(m or {}).get("zh")]) if c]
        if not any(c in known_zh for c in countries):
            stats["held"] += 1
            held[norm(sym)] = {"symbol": sym, "member": it.get("member"),
                               "distributed": it.get("distributed"), "title": it.get("title")}
            continue
        jur = ((m or {}).get("jur") or ""
               or next((zh2jur[c] for c in countries if zh2jur.get(c)), ""))
        eif = it.get("eif_proposed") or ""
        full = clean(it.get("title"))
        title = full[:160]
        txt = (title + " " + (it.get("products") or "")).lower()
        sev, _why = severity_of(txt, bool(eif))
        area = it.get("area") or "TBT"
        name = zh_title((m or {}).get("zh"), dict(it, title=full[:400]))
        if eif:
            stats["eif"] += 1
        else:
            stats["no_eif"] += 1
        dim, dim_hit = dim_of(txt)
        if dim_hit:
            _why += "；维度分流 %s（原文含 %s）" % (dim, dim_hit)
        rules.append({
            "name": name, "title_en": title, "symbol": sym, "jur": jur, "dim": dim,
            "action": "tech_reg", "severity": sev, "family": "EPING-%s-%s" % (jur or "XX", dim),
            "basis": "%s｜%s｜%s｜折分依据：%s" % (sym, area, title[:120], _why),
            "source": "https://eping.wto.org/en/Notification/Details/%s" % (it.get("id") or ""),
            "effective_from": eif, "distributed": it.get("distributed"),
            "role": "dest", "source_level": "direct", "scope_countries": countries,
            "uid": norm(sym), "area": area, "auto": True,
        })

    # 同一份文件被拆成多个通报号时归并成一条（口径与 compile_eping 相同）
    merged, seen = [], {}
    for r in rules:
        k = (r["jur"], r["title_en"][:60].lower(), r["distributed"], r["area"])
        if k in seen:
            keep = seen[k]
            keep["n_pieces"] = keep.get("n_pieces", 1) + 1
            if r["severity"] > keep["severity"]:
                keep["severity"] = r["severity"]
            keep.setdefault("more_symbols", []).append(r["symbol"])
            if r["effective_from"] and (not keep["effective_from"] or r["effective_from"] < keep["effective_from"]):
                keep["effective_from"] = r["effective_from"]
            stats["merged_files"] += 1
            continue
        seen[k] = r
        merged.append(r)
    rules = []
    for r in merged:
        n = r.pop("n_pieces", 1)
        more = r.pop("more_symbols", [])
        if n > 1:
            r["symbol"] = "%s 等 %d 件" % (r["symbol"], n)
            r["basis"] = "%s｜同文件另有 %d 件：%s" % (r.get("basis", ""), n - 1, "、".join(more))
        r["id"] = "EPING-%s" % re.sub(r"[^A-Za-z0-9]", "-", r["uid"].split(":", 1)[-1]).strip("-")
        r["status"] = "待生效" if (r.get("effective_from") and r["effective_from"] > today) else "已生效"
        stats["pending" if r["status"] == "待生效" else "scored"] += 1
        rules.append(r)
    print(json.dumps(stats, ensure_ascii=False))
    # 法域分布
    from collections import Counter
    rv = rules
    print("法域覆盖 %d 个：" % len({r["jur"] for r in rv}), Counter(r["jur"] for r in rv).most_common(12))
    print("分发日 %d 个：" % len({r["distributed"] for r in rv}),
          sorted({r["distributed"] for r in rv}))
    print("无拟生效日 %d 条（按用户口径写 N 分 + 生效日待公布）" % stats["no_eif"])
    if not write:
        print("（dry run，未写盘）")
        return
    store_p = DATA / "eping_rules.json"
    # 重建而不是合并：与 3C 无关的旧条目必须清掉，不能因为历史上入过库就永久留在表里
    store_p.write_text(json.dumps({"rule_version": "1.22", "built_at": datetime.now(CST).isoformat(timespec="seconds"),
                                   "count": len(rules), "rules": rules},
                                  ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA / "eping_held.json").write_text(json.dumps({"count": len(held), "items": list(held.values())},
                                                     ensure_ascii=False, indent=2), encoding="utf-8")
    print("已重建 eping_rules.json count=%d（非 3C 旧条目已清出）" % len(rules))


if __name__ == "__main__":
    main()
