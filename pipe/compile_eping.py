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

HS_3C = ("85",)                      # 第 85 章：电机、电气、电子、通信、音视频
HS_3C_84 = ("8471", "8473", "8443", "8469")   # 第 84 章只认计算机/部件/打印/打字机，其余机械不算 3C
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

# 英文品类词 → 中文品类：只做词面映射，用于生成中文标题；不改原意，原文另存 title_en 供核对
KW2ZH = {
    "batter": "电池", "charger": "充电器", "charging": "充电", "accumulator": "蓄电池",
    "power supply": "电源", "adapter": "适配器", "radio": "无线电", "wireless": "无线",
    "wi-fi": "无线局域网", "wifi": "无线局域网", "bluetooth": "蓝牙", "telecom": "电信",
    "telecommunication": "电信", "mobile": "移动终端", "phone": "电话", "smartphone": "智能手机",
    "tablet": "平板", "laptop": "笔记本", "computer": "计算机", "server": "服务器",
    "router": "路由器", "switch": "开关", "cable": "线缆", "cord": "软线", "plug": "插头",
    "socket": "插座", "inverter": "逆变器", "photovoltaic": "光伏", "solar": "太阳能",
    "appliance": "家电", "household": "家用电器", "led": "LED 灯具", "lamp": "灯具",
    "display": "显示器件", "monitor": "显示器", "television": "电视", "audio": "音频设备",
    "camera": "摄像设备", "drone": "无人机", "unmanned": "无人", "robot": "机器人",
    "semiconductor": "半导体", "integrated circuit": "集成电路", "chip": "芯片",
    "electronic": "电子", "electrical": "电气", "electric vehicle": "电动汽车",
    "energy efficiency": "能效", "energy label": "能效标识", "electromagnetic": "电磁兼容",
    "emc": "电磁兼容", "cyber": "网络安全", "encryption": "加密", "iot": "物联网", "5g": "5G",
}


# HS 四位 → 中文品类（编号体系比自由文本可靠，优先用它）
HS4ZH = {
    "8506": "电池", "8507": "电池", "8504": "电源与充电器", "8517": "通信设备",
    "8528": "显示器件", "8471": "计算机", "8544": "线缆", "8536": "开关插座",
    "8508": "家电", "8509": "家电", "8516": "电热器具", "8542": "集成电路",
    "8518": "音频设备", "8525": "摄像设备", "8527": "音频设备", "8519": "音频设备",
    "8473": "计算机部件", "8529": "通信设备部件",
}
# ICS 六位 → 中文品类
ICS6ZH = {
    "29.220": "电池", "31.020": "电子元件", "31.060": "电子元件", "33.020": "电信",
    "33.050": "通信设备", "35.020": "信息技术", "35.240": "信息技术",
    "97.030": "家用电器", "97.040": "家用电器", "43.040": "汽车电子",
}

# 强词兜底：专有名词（撞不上别的行业），只在 HS/ICS 都对不上时用
KW_STRONG = [
    ("charger", "充电器"), ("battery", "电池"), ("accumulator", "电池"),
    ("radio", "无线电"), ("wireless", "无线"), ("telecom", "电信"),
    ("computer", "计算机"), ("laptop", "笔记本"), ("router", "路由器"),
    ("smartphone", "智能手机"), ("television", "电视"), ("monitor", "显示器"),
    ("cable", "线缆"), ("led", "LED 灯具"), ("air conditioner", "空调"),
    ("refrigerator", "冰箱"), ("washing machine", "洗衣机"), ("microwave", "微波炉"),
]


def zh_products(it):
    """中文品类名：先看 HS 四位、再看 ICS 六位，最后才用产品文本里的词。
    HS/ICS 是编号体系，落到品类最稳；文本词只作兜底，且要求词边界——不猜、不越界。"""
    hs_codes = uniq([c.strip() for c in str(it.get("hs") or "").split(";") if c.strip()])
    ics_codes = uniq([c.strip() for c in str(it.get("ics") or "").split(";") if c.strip()])
    out = []
    for c in hs_codes:
        z = HS4ZH.get(c[:4])
        if z and z not in out:
            out.append(z)
        if len(out) >= 2:
            return out
    for c in ics_codes:
        z = ICS6ZH.get(c[:6])
        if z and z not in out:
            out.append(z)
        if len(out) >= 2:
            return out
    if out:
        # 无线电/无线 同义，只留一个，避免标题出现「无线电、无线」
        if "无线电" in out and "无线" in out:
            out.remove("无线")
        return out
    # 编号体系都对不上时，只允许「强词」兜底：专有名词不会撞到别的行业；弱词一律不用
    txt = clean(it.get("products")).lower() + " " + clean(it.get("title")).lower()
    for k, z in KW_STRONG:
        if re.search(r"\b" + re.escape(k) + r"s?\b", txt) and z not in out:
            out.append(z)
        if len(out) >= 2:
            break
    return out


def zh_title(member_zh, it):
    """中文标题：成员 + 品类 + 文书类型。品类取不到时退回「技术法规」，不编造具体品类。"""
    area = "TBT" if (it.get("area") or "TBT") == "TBT" else "SPS"
    prod = zh_products(it)
    return "%s · %s（%s 通报）" % (member_zh or it.get("member") or "未知成员",
                                  "、".join(prod) or "技术法规", area)

RUBRIC_TEXT = ("通报期 30；已给拟生效日基数 40；合格评定 +10；"
               "涉无线电/电池/能效/EMC/网络安全 +10；含禁止或限值 +10；封顶 70")


def norm(sym):
    return "eping:" + re.sub(r"\s+", "", sym or "")


def clean(t):
    t = re.sub(r"<[^>]+>", " ", t or "")
    t = re.sub(r"&nbsp;|&amp;|&lt;|&gt;", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def uniq(seq):
    out, seen = [], set()
    for x in seq:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out


def hits_of(text, words):
    return [w for w in words if w in text]


def ics_3c(c):
    """ICS 大类是 31 电子 / 33 电信 / 35 信息技术；家电视为 97.03、97.04 两小类。
    不能把 "97" 整体当家电——97.140 是家具、97.130 是商用制冷，床垫就被误算进来了。"""
    c = c.strip()
    if not c:
        return False
    return c[:2] in ("31", "33", "35") or c[:5] in ("97.03", "97.04")


def relevance(it):
    """3C 判定：HS 章码 / ICS 小类 / 产品文本关键词，三者任一命中。
    代码串先按分号切开、去重，再逐段比前两位，不再对整串正则——否则 "721049" 这类长码会误命中；
    自由文本关键词加词边界并容忍复数，避免 "chip" 命中 "chipped"、把木材当成芯片。"""
    hs_codes = uniq([c.strip() for c in str(it.get("hs") or "").split(";") if c.strip()])
    hs_hit = [c for c in hs_codes if c[:2] in HS_3C or c[:4] in HS_3C_84]
    ics_codes = uniq([c.strip() for c in str(it.get("ics") or "").split(";") if c.strip()])
    ics_hit = [c for c in ics_codes if ics_3c(c)]
    txt = (clean(it.get("title")) + " " + clean(it.get("products"))).lower()
    # 文本只认强词：energy / electronic / appliance 这类宽词会把食品、医疗器械条带进来
    kw_hit = [k for k, _ in KW_STRONG if re.search(r"\b" + re.escape(k) + r"s?\b", txt)]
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
        # 中文标题只做「成员 + 品类 + 文书类型」的词面组合，英文原题进 title_en，
        # 通报号单列 symbol —— 中外双语都在，标题不再是看不懂的一串编号。
        rules.append({
            "id": rid, "name": zh_title((m or {}).get("zh"), it),
            "title_en": title, "symbol": sym,
            "jur": jur or "", "dim": "D1", "action": "tech_reg", "severity": sev,
            "family": fam, "basis": "%s｜%s｜%s｜折分依据：%s" % (
                sym, it.get("area") or "", title[:120], why),
            "source": url, "effective_from": eif or "", "distributed": it.get("distributed"),
            # 只有「有拟生效日且未到」才叫待生效；其余按已计入当期处理，不再有第三种状态
            "status": ("待生效" if (eif and eif > day_name) else "已生效"),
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
