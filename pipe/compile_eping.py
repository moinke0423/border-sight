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
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
DATA = ROOT / "data"
CST = timezone(timedelta(hours=8))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402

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


# 原文具体短语 → 中文：优先于 HS/ICS 泛类，因为原文写了什么就译什么，比按编号归类更贴题
PHRASE_ZH = [
    ("safety technical requirements", "安全技术要求"),
    ("household and similar electrical appliances", "家用及类似用途电器"),
    ("particular requirements for", ""),
    ("electric iron", "电熨斗"), ("vacuum cleaner", "真空吸尘器"),
    ("floor treatment", "地板处理机"), ("wet scrubbing", "湿式擦洗机"),
    ("water heater", "电热水器"), ("air conditioner", "空调"),
    ("lighting product", "照明产品"), ("lamp", "灯具"), ("luminaire", "灯具"),
    ("switchgear and controlgear", "开关设备与控制设备"), ("switchgear", "开关设备"),
    ("optical network terminal", "光网络终端"), ("access terminal station", "接入终端站"),
    ("hearing aid", "助听器"), ("mobile phone", "手机"),
    ("electric cable", "电缆"), ("cable", "电缆"), ("cord", "软线"),
    ("electric wiring", "电气布线"), ("wiring", "布线"),
    ("secondary lithium", "二次锂电池"), ("lithium", "锂电池"), ("battery", "电池"),
    ("charger", "充电器"), ("adapter", "适配器"), ("power supply", "电源"),
    ("photovoltaic", "光伏"), ("inverter", "逆变器"),
    ("refrigerator", "冰箱"), ("washing machine", "洗衣机"), ("microwave", "微波炉"),
    ("cooking product", "烹饪器具"), ("television", "电视"), ("monitor", "显示器"),
    ("display", "显示器件"), ("computer", "计算机"), ("laptop", "笔记本"),
    ("router", "路由器"), ("telecommunication", "电信设备"), ("telecom", "电信设备"),
    ("radio", "无线电设备"), ("wireless", "无线设备"),
    ("audio", "音频设备"), ("video", "视频设备"),
    ("semiconductor", "半导体器件"), ("light-emitting diode", "LED"),
    ("energy efficiency", "能效"), ("energy conservation", "节能"),
    ("energy label", "能效标签"), ("labelling", "标签"),
    ("electromagnetic compatibility", "电磁兼容"),
    ("traceability", "追溯"), ("cybersecurity", "网络安全"),
    ("sunlamp", "太阳灯"),
]

STD_RE = re.compile(r"\b(IEC|EN|ISO|SANS|DEAS|EAS|RS|SS|MS|IS|AS|BOS|RSS|GB/T|GB)\s*"
                    r"([0-9]{3,5}(?:[.-][0-9]+)*(?::[0-9]{4})?)", re.I)


def std_tag(title):
    """抽标准号：原文写了 IEC 60335-2-3 这类编号，就把它带进中文标题，便于按号核对。"""
    m = STD_RE.search(clean(title))
    if not m:
        return ""
    pre, num = m.group(1).upper(), m.group(2)
    return ("%s %s" % (pre, num)).strip()


def zh_phrase(title):
    """从原文标题取最具体的那一个品类词，指标词（能效/标签/安全）只在前者缺位时补。
    标题写成「能效、冰箱」读着别扭，写成「冰箱、能效」才是人话。"""
    tl = clean(title).lower()
    prod, meta = [], []
    for k, z in sorted(PHRASE_ZH, key=lambda x: -len(x[0])):
        if not z or k not in tl:
            continue
        (meta if z in META_ZH else prod).append(z)
    out = []
    for z in prod:
        if z not in out:
            out.append(z)
        if len(out) >= 2:
            break
    if not out:
        out = meta[:1]
    elif len(out) == 1 and meta:
        out.append(meta[0])
    return out


def sub_title(title):
    """原文属「成文法/部令/征求意见/草案」这类文件时，按文件类型命名，不硬套产品品类。"""
    t, tl = clean(title), clean(title).lower()
    m = re.search(r"(?:draft )?(?:law|decree|regulation)\s*(?:no\.?)?\s*(\d+)\s*"
                  r"(?:for\s*(?:the\s*)?year\s*)?(?:of\s*)?(\d{4})?", tl)
    if "law" in tl and m and m.group(1):
        tail = "修正" if "amend" in tl else ""
        return "第 %s 号法律%s%s" % (m.group(1), ("（%s 年）" % m.group(2)) if m.group(2) else "", tail)
    m = re.search(r"ordinance\s*(?:no\.?)?\s*(\d+)", tl)
    if m:
        return "第 %s 号部令" % m.group(1)
    m = re.search(r"public consultation\s*(\d+)\s*/\s*(\d{4})", tl)
    if m:
        return "征求意见 %s/%s" % (m.group(1), m.group(2))
    m = re.search(r"draft (?:law|regulation|decree)[^\"“]*[on ]\s*[“\"']?([^”\"']{4,90})", t, re.I)
    if m:
        return "「%s」草案" % clean(m.group(1))[:60]
    m = re.search(r"circular on ([^,.;]{4,90})", t, re.I)
    if m:
        return "%s通告" % clean(m.group(1))[:70]
    return ""


def zh_products(it):
    """中文品类名：原文具体短语 → HS 四位 → ICS 六位 → 专有名词强词。
    编号体系比自由文本可靠，但原文写了什么就译什么更贴题，所以原文短语排第一。"""
    ph = zh_phrase(it.get("title") or "")
    if ph:
        return ph
    hs_codes = code_list(it.get("hs"))
    ics_codes = code_list(it.get("ics"))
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
        if "无线电" in out and "无线" in out:
            out.remove("无线")
        return out
    txt = clean(it.get("products")).lower() + " " + clean(it.get("title")).lower()
    for k, z in KW_STRONG:
        if re.search(r"\b" + re.escape(k) + r"s?\b", txt) and z not in out:
            out.append(z)
        if len(out) >= 2:
            break
    return out


TITLES = {}
try:
    TITLES = json.loads((DATA / "eping_titles.json").read_text(encoding="utf-8")).get("by_uid", {})
except Exception:
    TITLES = {}


def zh_title(member_zh, it):
    """中文标题：成员 + 具体主题。标题不出“（TBT 通报）”这类后缀——栏宽只够一行，
    标题要留给“管什么”，类型（TBT/SPS）与通报号一起放到英文行末的小字里。
    首选人工标题表（逐条核过原文）；否则按原文文件类型/具体短语 + 标准号组装；
    两者都取不到才写「技术法规」，并把该条记进待补清单——不猜。"""
    member = member_zh or it.get("member") or "未知成员"
    uid = norm(it.get("symbol"))
    z = TITLES.get(uid, "")
    if z:
        return "%s · %s" % (member, z)
    sub = sub_title(it.get("title") or "")
    tag = std_tag(it.get("title") or "")
    prod = zh_products(it)
    if sub:
        body = sub + (("（%s）" % tag) if tag else "")
    elif prod:
        body = "、".join(prod) + (("（%s）" % tag) if tag else "")
    else:
        body = "技术法规" + (("（%s）" % tag) if tag else "")
    return "%s · %s" % (member, body)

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


# 明确不属于 3C 出海的：文具、炊具、卫星与航天、5G 核心网网元、工业机器人、电动两轮车、
# 家具、纸制品、农林食品医药。命中即拒，不论 ICS 是否落在电气类——ICS 只说明"这条法规
# 被编在哪个类目"，不说明"管的是不是 3C"。
KW_EXCLUDE = [
    "whiteboard", "slate", "blackboard", "cooking pot", "cookware", "metal pot",
    "satellite", "spacecraft", "earth station", "space stuff", "inter-satellite",
    "5g network", "network slice", "binding support function", "charging function",
    "short message service function", "unified data repository", "unstructured data storage",
    "industrial robot", "electric motorcycle", "electric moped", "e-bike", "electric bicycle",
    "mattress", "wood", "timber", "paper bag", "animal feed", "fertilizer", "pesticide",
    "pharmaceutical", "medical device", "food", "tobacco", "textile", "furniture",
    "fire protection", "fire fighting", "rescue equipment", "fire extinguisher",
    "train control", "railway signalling", "rail signal",
]

META_ZH = ["能效", "节能", "能效标签", "标签", "安全", "电磁兼容", "追溯", "网络安全", "技术要求"]

# 维度分流：WTO 通报按定义属「技术法规与合格评定程序」，绝大多数落 D1 贸易合规。
# 但有些通报管的是出口管制、地缘政治、结算方式、物流追溯，硬塞进 D1 会把风险读到偏的维度上。
# 只按原文出现的确切词分流，词边界匹配、不猜；命不中就是 D1。
DIM_RULES = [
    ("D3", ["export control", "dual-use", "dual use", "export licence", "export license",
            "export authorisation", "export authorization", "export restriction", "re-export",
            "reexport", "encryption", "cryptograph", "strategic goods", "end-user", "end user",
            "catch-all", "wassenaar", "military equipment"]),
    ("D2", ["sanction", "sanctions", "embargo", "national security", "foreign investment",
            "supply chain", "geopolitical", "reciprocity"]),
    ("D6", ["payment method", "payment", "settlement", "currency", "capital requirement"]),
    ("D4", ["logistics", "shipping", "freight", "customs", "packaging", "traceability"]),
]


def dim_of(txt):
    """先在原文里找出口管制/地缘政治/结算/物流的确切词，命中哪个挂哪个；都不中就是 D1。
    返回 (维度码, 命中词)；命中词进 basis，便于逐条复核为什么挂这个维度。"""
    t = (txt or "").lower()
    for d, kws in DIM_RULES:
        for k in kws:
            if re.search(r"\b" + re.escape(k) + r"\b", t):
                return d, k
    return "D1", ""


def ics_3c(c):
    """ICS 小类收窄：31 电子、33 电信（且必须是五位数小类，裸 "33" 是 5G 网元这类泛标）、
    35 只认信息技术 35.020/35.240（35.260 是办公机械，白板就从这儿混进来）、
    97 只认家电 97.03/97.06/97.08（97.040.60 是炊具，金属锅靠它混进来）。"""
    c = c.strip()
    if not c:
        return False
    if c[:2] == "31":
        return True
    if c[:2] == "33":
        return len(c) >= 5
    if c[:6] in ("35.020", "35.240"):
        return True
    return c[:5] in ("97.03", "97.06", "97.08")


def code_list(v):
    """HS / ICS 代码串归一：接口原值是 [{id,code,name},…]，旧版抓取会把它 str() 成一串
    "{'id': …,'code': '854449'}；新版抓取已抽成 "854449;854460"。两种都吃，
    否则前两位比较会对上 "{'" 这种噪声，全部判定失效。"""
    s_ = "" if v is None else str(v)
    hit = re.findall(r"['\"]?code['\"]?\s*[:=]\s*['\"]([^'\"]+)['\"]", s_)
    if not hit:
        hit = [c.strip() for c in s_.split(";")]
    return uniq([c.strip() for c in hit if c and c.strip()])


def relevance(it):
    """3C 判定，顺序是硬的：
    ① 文本命中排除词 → 直接不算（这条最优先，防止 ICS 把无关条目救回来）；
    ② HS 有值 → 只看 HS。白名单命中才算，非白名单一律不算——工业机器人 847950、
       电动摩托车 871410、金属锅 7323、白板 9610 都是在这一步被挡掉的；
    ③ HS 为空 → 才看 ICS 小类与专有名词强词。
    代码串先按分号切开去重，自由文本加词边界并容忍复数。"""
    hs_codes = code_list(it.get("hs"))
    hs_hit = [c for c in hs_codes if c[:2] in HS_3C or c[:4] in HS_3C_84]
    ics_codes = code_list(it.get("ics"))
    ics_hit = [c for c in ics_codes if ics_3c(c)]
    txt = (clean(it.get("title")) + " " + clean(it.get("products"))).lower()
    if any(re.search(r"\b" + re.escape(k) + r"s?\b", txt) for k in KW_EXCLUDE):
        return hs_hit, ics_hit, [], False
    if hs_codes:
        return hs_hit, ics_hit, [], bool(hs_hit)
    kw_hit = [k for k, _ in KW_STRONG if re.search(r"\b" + re.escape(k) + r"s?\b", txt)]
    return [], ics_hit, kw_hit, bool(ics_hit or kw_hit)


def severity_of(text, has_eif):
    s = 40 if has_eif else 30
    reasons = ["%s %d（%s）" % ("基数" if has_eif else "未给生效日", s,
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
    days = [p for p in RAW.iterdir() if p.is_dir() and p.name <= pipe_day.today()]
    if not days:
        print("没有 raw 目录，先跑 fetch.py")
        return 0
    days.sort()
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
        dim, dim_hit = dim_of(txt)
        fam = "EPING-%s-%s" % (jur or "XX", dim)
        if dim_hit:
            why += "；维度分流 %s（原文含 %s）" % (dim, dim_hit)
        # 中文标题只做「成员 + 品类 + 文书类型」的词面组合，英文原题进 title_en，
        # 通报号单列 symbol —— 中外双语都在，标题不再是看不懂的一串编号。
        cond = any(w in txt for w in ("dual-use", "military", "nuclear", "threshold",
                                      "specific use", "by product parameters"))
        obligation_zh = ("中国3C企业向%s出口相关产品时，须满足该通报对应的技术法规、合格评定、"
                         "标签或产品安全要求并完成相应申报。" % ((m or {}).get("zh") or jur or "目标关境"))
        rules.append({
            "id": rid, "name": zh_title((m or {}).get("zh"), it),
            "title_en": title, "symbol": sym,
            "jur": jur or "", "dim": dim, "action": "tech_reg", "severity": sev,
            "family": fam, "obligation": obligation_zh,
            "basis": "%s｜%s｜%s｜%s｜折分依据：%s" % (
                obligation_zh, sym, it.get("area") or "", title[:120], why),
            "source": url, "effective_from": eif or "",
            "date_basis": "legal" if eif else "official-page",
            "distributed": it.get("distributed"),
            # 只有「有拟生效日且未到」才叫待生效；其余按已计入当期处理，不再有第三种状态
            "status": ("待生效" if (eif and eif > day_name) else "已生效"),
            "role": "dest", "cond": cond,
            "source_level": "direct", "severity_rubric": RUBRIC_TEXT,
            "scope_countries": countries, "uid": uid, "area": it.get("area"),
        })
        if eif and eif > day_name:
            stats["pending"] += 1
        else:
            stats["scored"] += 1
        held_all.pop(uid, None)

    # 同一份文件的多条补遗（例如巴西第 715 号部令一次修订好几条既有法规）会被 WTO 拆成
    # 多个通报号。逐号列示时标题一模一样、看着像重复，条数也虚高。按「法域 + 原文标题 +
    # 分发日 + 类型」归并成一条：取最高分，通报号写首个并注明件数，id 仍由 uid 生成、跨日稳定。
    merged, seen_map = [], {}
    for r in rules:
        k = (r["jur"], r["title_en"][:60].lower(), r["distributed"], r["area"])
        if k in seen_map:
            keep = seen_map[k]
            keep["n_pieces"] = keep.get("n_pieces", 1) + 1
            if r["severity"] > keep["severity"]:
                keep["severity"] = r["severity"]
            keep.setdefault("more_symbols", []).append(r["symbol"])
            if r["effective_from"] and (not keep["effective_from"] or r["effective_from"] < keep["effective_from"]):
                keep["effective_from"] = r["effective_from"]
            continue
        seen_map[k] = r
        merged.append(r)
    rules = []
    for r in merged:
        n = r.pop("n_pieces", 1)
        more = r.pop("more_symbols", [])
        if n > 1:
            r["symbol"] = "%s 等 %d 件" % (r["symbol"], n)
            r["basis"] = "%s｜同文件另有 %d 件：%s" % (r.get("basis", ""), n - 1, "、".join(more))
        r["id"] = "EPING-%s" % re.sub(r"[^A-Za-z0-9]", "-", r["uid"].split(":", 1)[-1]).strip("-")
        r["status"] = ("待生效" if (r.get("effective_from") and r["effective_from"] > day_name) else "已生效")
        rules.append(r)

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
    # 同一 uid 只留一条：合并口径调整后 id 形式可能变，按 uid 去重防同一条占两行
    by_uid = {}
    for v in store.values():
        u = v.get("uid") or v["id"]
        prev = by_uid.get(u)
        if prev is None or (v.get("distributed") or "") >= (prev.get("distributed") or ""):
            by_uid[u] = v
    store = {v["id"]: v for v in by_uid.values()}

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
