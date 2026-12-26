# -*- coding: utf-8 -*-
"""第四步半 编译 WTO 通报：把 ePing 的 TBT/SPS 通报编译成规则、命中与证据。

为什么要有这一步
  每个关境每天的新增，最可持续、最官方、也最全的来源就是 WTO 通报。
  通报不是"新闻"，它准确告诉我们：某成员今天动了哪条技术法规、管到什么产品、
  什么时候拟生效。平台据此三档落地，绝不混成一锅：

  一档 入分
      与 3C 有关的通报折算成一条 D1（技术性贸易壁垒与准入）规则，进入累积规则库，
      每天重算都带上它。已给拟生效日且尚未到日的记「待生效」，由 score.py 的
      生效日门控挡在当期之外，到日自动转正——这就是"每天自动更新且意义可见"。
  二档 证据留档
      与 3C 无关的通报只作该关境的合规动态，不改分。
  三档 待建池
      通报所属成员不在平台 191 个关境内（如中国台北、中国澳门、菲律宾），
      无法挂到任何关境，进 data/eping_held.json 逐条留档，等关境表补齐再转一档。

判分表（本平台自建，非通报原文口径，方法页同步披露）
  通报期 30          已通报、未给拟生效安排：属"监管在动"，不属"已在执行"
  基数 40            已给拟生效日：强制适用的技术法规
  +10  合格评定       含 certification / conformity assessment / registration / approval / labelling
  +10  3C 强制项      涉无线电频谱、电池、能效、EMC、网络安全
  +10  禁止或限值     含 prohibit / ban / limit / phase-out / restriction
  封顶 70
  同族去重：family = EPING-<法域>-<TBT|SPS>，同一关境同类通报只取最高一条计分，
  条数不叠乘——避免"通报越多分越高"的机械抬升。

产出
  data/raw/<日期>/eping_compiled.json  当日 {rules, hits, held, evidence, stats}
  data/eping_rules.json                累积规则库（跨日保留 730 天）
  data/eping_held.json                 未映射成员的待建池（保留 120 天）
"""

import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
DATA = ROOT / "data"
CST = timezone(timedelta(hours=8))

HS_3C = ("84", "85")
ICS_3C = ("31", "33", "35", "97")
KW_3C = [
    "batter", "charger", "charging", "accumulator", "power supply", "adapter",
    "radio", "wireless", "wi-fi", "wifi", "bluetooth", "telecom", "telecommunication",
    "mobile", "phone", "smartphone", "tablet", "laptop", "computer", "server", "router",
    "switch", "cable", "cord", "plug", "socket", "inverter", "photovoltaic", "solar",
    "appliance", "household", "led", "lamp", "display", "monitor", "television", "audio",
    "camera", "drone", "unmanned", "robot", "semiconductor", "integrated circuit", "chip",
    "electronic", "electrical", "electric vehicle", "energy efficiency",
    "energy label", "electromagnetic", "emc", "cyber", "encryption", "iot", "5g",
]
KW_CA = ["certification", "conformity assessment", "registration", "approval", "labelling",
         "labeling", "accreditation", "inspection"]
KW_HARD = ["prohibit", "prohibition", "ban ", "banned", "phase-out", "phase out",
           "maximum limit", "limit value", "restriction", "restrict", "not permitted"]
KW_STRICT = ["radio", "battery", "batter", "energy", "emc", "electromagnetic", "cyber", "wireless"]

RUBRIC_TEXT = ("通报期 30；已给拟生效日基数 40；合格评定 +10；"
               "涉无线电/电池/能效/EMC/网络安全 +10；含禁止或限值 +10；封顶 70")


def norm(sym):
    return "eping:" + re.sub(r"\s+", "", sym or "")


def clean(t):
    t = re.sub(r"<[^>]+>", " ", t or "")
    t = re.sub(r"&nbsp;|&amp;|&lt;|&gt;", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def hits_of(text, words):
    return [w for w in words if w in text]


def relevance(it):
    hs = it.get("hs") or ""
    ics = it.get("ics") or ""
    txt = ((it.get("title") or "") + " " + (it.get("products") or "")).lower()
    hs_hit = [h for h in HS_3C if re.search(r"(?<!\d)" + h, hs)]
    ics_hit = [i for i in ICS_3C if re.search(r"(?<!\d)" + i + r"\.[0-9]", ics)]
    kw_hit = hits_of(txt, KW_3C)
    return hs_hit, ics_hit, kw_hit, bool(hs_hit or ics_hit or kw_hit)


def severity_of(text, has_eif):
    s = 40 if has_eif else 30
    reasons = ["%s %d（%s）" % ("基数" if has_eif else "通报期", s,
                              "已给拟生效日的技术法规通报" if has_eif else "已通报、未给生效安排")]
    ca, hard = hits_of(text, KW_CA), hits_of(text, KW_HARD)
    if ca:
        s += 10
        reasons.append("合格评定 +10（%s）" % ca[0])
    if hits_of(text, KW_STRICT):
        s += 10
        reasons.append("涉 3C 强制项 +10")
    if hard:
        s += 10
        reasons.append("禁止或限值 +10（%s）" % hard[0])
    return min(s, 70), "；".join(reasons)


def main():
    days = sorted([p for p in RAW.iterdir() if p.is_dir()])
    if not days:
        print("没有 raw 目录，先跑 fetch.py")
        return 0
    day = days[-1]
    day_name = day.name
    today = datetime.strptime(day_name, "%Y-%m-%d").date()
    src = day / "eping.json"
    members = json.loads((DATA / "eping_members.json").read_text(encoding="utf-8"))["members"]
    mmap = {(m.get("code") or "").strip(): m for m in members}
    mmap_en = {(m.get("en") or "").strip().lower(): m for m in members}

    held_all = {}
    if (DATA / "eping_held.json").exists():
        try:
            held_all = {x["uid"]: x for x in json.loads((DATA / "eping_held.json").read_text(encoding="utf-8")).get("items", [])}
        except Exception:
            held_all = {}

    rules, hits, held, evidence, stats = [], [], [], [], {}
    if not src.exists():
        print("  eping    当日无通报文件，跳过（不影响其他源）")
        out = {"day": day_name, "rules": [], "hits": [], "held": [], "evidence": [],
               "stats": {"items": 0, "note": "no eping.json"}}
        (day / "eping_compiled.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
        return 0

    blob = json.loads(src.read_text(encoding="utf-8"))
    items, new_ids = blob.get("items", []), set(blob.get("new_ids", []))
    stats.update({"items": len(items), "new": len(new_ids), "relevant": 0, "scored": 0,
                  "pending": 0, "held": 0, "evidence": 0, "unmapped": 0})

    for it in items:
        sym = (it.get("symbol") or "").strip()
        if not sym:
            continue
        uid = norm(sym)
        m = mmap.get((it.get("member_code") or "").strip()) or mmap_en.get((it.get("member") or "").strip().lower())
        countries = (m or {}).get("countries") or ([(m or {}).get("zh")] if (m or {}).get("zh") else [])
        jur = (m or {}).get("jur")
        hs_hit, ics_hit, kw_hit, rel = relevance(it)
        title = clean(it.get("title"))[:160]
        txt = (title + " " + (it.get("products") or "")).lower()
        eif = it.get("eif_proposed")
        url = "https://eping.wto.org/en/Notification/Details/%s" % (it.get("id") or "")
        base = {"uid": uid, "symbol": sym, "area": it.get("area"), "member": it.get("member"),
                "member_code": it.get("member_code"), "countries": countries, "jur": jur,
                "title": title, "distributed": it.get("distributed"), "eif": eif,
                "comment_deadline": it.get("comment_deadline"), "url": url,
                "is_new": it.get("id") in new_ids, "relevant_3c": rel,
                "evidence_keys": {"hs": hs_hit, "ics": ics_hit, "kw": kw_hit[:6]}}

        if not rel:
            stats["evidence"] += 1
            evidence.append(dict(base, kind="与非 3C 无关，仅作合规动态"))
            continue
        stats["relevant"] += 1
        if not countries:
            stats["unmapped"] += 1
            stats["held"] += 1
            h = dict(base, reason="成员不在平台 191 关境内，无法挂账")
            held.append(h)
            held_all[uid] = dict(h, first_seen=held_all.get(uid, {}).get("first_seen") or day_name, last_seen=day_name)
            continue

        sev, why = severity_of(txt, bool(eif))
        rid = "EPING-%s" % re.sub(r"[^A-Za-z0-9]", "-", sym).strip("-")
        fam = "EPING-%s-%s" % (jur or "XX", it.get("area") or "")
        rules.append({
            "id": rid, "name": "WTO 通报：%s（%s）" % (title[:80], sym),
            "jur": jur or "", "dim": "D1", "action": "tech_reg", "severity": sev,
            "family": fam, "basis": "%s｜%s｜%s｜折分依据：%s" % (
                sym, it.get("area") or "", title[:120], why),
            "source": url, "effective_from": eif or "", "distributed": it.get("distributed"),
            "status": ("待生效" if eif and eif > day_name else "已生效" if eif else "通报期"),
            "role": "dest", "source_level": "direct", "severity_rubric": RUBRIC_TEXT,
            "scope_countries": countries, "uid": uid, "area": it.get("area"),
        })
        if eif and eif > day_name:
            stats["pending"] += 1
        else:
            stats["scored"] += 1
        held_all.pop(uid, None)

    # 通报规则跨日累积：抓取窗口只保留最近十天，若只按当日窗口出规则，
    # 十天后分数会自己掉回来。因此规则进累积库，命中由累积库统一生成。
    store_p = DATA / "eping_rules.json"
    store = {}
    if store_p.exists():
        try:
            store = {r["id"]: r for r in json.loads(store_p.read_text(encoding="utf-8")).get("rules", [])}
        except Exception:
            store = {}
    for r in rules:
        store[r["id"]] = r
    cutoff = (today - timedelta(days=730)).isoformat()
    store = {k: v for k, v in store.items()
             if (v.get("effective_from") or v.get("distributed") or "0000") >= cutoff}

    for r in store.values():
        countries = r.get("scope_countries") or []
        hits.append({
            "rule": r["id"], "name": r["name"], "dim": r.get("dim", "D1"),
            "severity": r["severity"], "action": r.get("action", "tech_reg"),
            "kind": "trade_notice", "family": r.get("family"), "basis": r.get("basis", ""),
            "scope_countries": countries, "n_scope": len(countries), "jur": r.get("jur"),
            "country": countries[0] if len(countries) == 1 else None,
            "evidence": [{"url": r.get("source", "")}],
        })

    for uid in list(held_all.keys()):
        if (held_all[uid].get("distributed") or "") < (today - timedelta(days=120)).isoformat():
            held_all.pop(uid, None)

    stats["store_rules"] = len(store)
    out = {"day": day_name, "rules": rules, "hits": hits, "held": held,
           "evidence": evidence, "stats": stats, "rubric": RUBRIC_TEXT}
    (day / "eping_compiled.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    store_p.write_text(json.dumps({"day": day_name, "rubric": RUBRIC_TEXT,
                                   "count": len(store), "rules": list(store.values())},
                                  ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA / "eping_held.json").write_text(json.dumps(
        {"updated_at": day_name, "count": len(held_all), "items": list(held_all.values())},
        ensure_ascii=False, indent=2), encoding="utf-8")

    print("  eping    通报 %d 条（新增 %d），3C 相关 %d；入分 %d、待生效 %d、未映射待建 %d、非3C证据 %d；规则库 %d 条" % (
        stats["items"], stats["new"], stats["relevant"], stats["scored"], stats["pending"],
        stats["held"], stats["evidence"], stats["store_rules"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
