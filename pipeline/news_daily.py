# -*- coding: utf-8 -*-
"""新闻事件日更：GDELT 宽抓 → 归一 → 四道闸门 → 事件簇 → 六维打分 → 叠加快照。

为什么这样设计（写给后来改代码的人）
  · 抓：GDELT DOC 2.0 artlist，14 条宽查询分头覆盖六维事件词，全球不限国家。
        宽抓 + 严筛：查询只负责把"可能相关"的稿子捞回来，判定交给本地词库，
        这样词库可以写到 1300 多个词，不受接口 query 长度限制。
  · 筛：G1 产业共现（文章级四包任一 + 族级 require_pack）、
        G2 多源交叉（≥2 个国家独立根域，或 1 个官方源背书），
        G3 情绪（artlist 不返回 tone 字段，改用情绪词表减权，不靠主观判断），
        G4 排除（战争隐喻、体育娱乐、假设语气、历史回顾）。
  · 算：事件簇 = 族 + 日 + 涉及国集合。一个簇只计一次族强度，
        不按报道篇数累加，否则一场战事 30 篇稿子会被算成 30 倍风险。
  · 衰：脉冲型（shock）半衰期 21 天、超过 45 天归零；
        状态型（regime，如关税税率、管制清单）不衰减，45 天后退出窗口。
  · 叠：每个关境 dims = law_dims + news_delta，两段都留痕，可以单独回退新闻。
  · 败：新闻源是外部依赖，限流或断网都不许拖垮法条主链路。
        抓不到就沿用上次 news_delta、记 stale 小时数，仍然 return 0。
"""

import email.utils
import hashlib
import html
import json
import math
import re
import sys
import time
import traceback
from concurrent.futures import ThreadPoolExecutor, as_completed
from html.parser import HTMLParser
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote, urljoin, urlparse

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
CST = timezone(timedelta(hours=8))
DIMS = ["D1", "D2", "D3", "D4", "D5", "D6"]
# 体系性冲击向全部关境外溢的维度：地缘、贸易合规、出口管制、物流航运
# 合同与法务、资本与结算属于"本国境内制度"，只落在事件涉及国
GLOBAL_DIMS = {"D1", "D2", "D3", "D4"}
GLOBAL_SPILL = 0.3
LOCAL_ONLY = 0.0

GDELT = "https://api.gdeltproject.org/api/v2/doc/doc"
UA = "Mozilla/5.0 (compatible; BorderSight-News/1.0)"

# 14 条宽查询：每条想问接口"最近有没有这类事"，判不判由词库决定。
# OR 必须大写、短语用双引号，这是 GDELT 的语法要求。
QUERIES = [
    ("trade", '(tariff OR "import duty" OR "customs duty" OR "anti-dumping" OR "countervailing duty")'),
    ("trade", '("free trade" OR "tariff cut" OR "trade deal" OR "customs union")'),
    ("export", '("export control" OR "export ban" OR "entity list" OR "dual-use" OR "export restriction" OR "licensing requirement")'),
    ("critical", '(gallium OR germanium OR "rare earth" OR graphite OR antimony OR "critical minerals")'),
    ("geo", '(airstrike OR "military strike" OR invasion OR "airspace closed" OR "no-fly zone")'),
    ("geo", '(sanctions OR "asset freeze" OR OFAC OR embargo OR coup OR "martial law" OR nationalization)'),
    ("logistics", '("Red Sea" OR "Suez Canal" OR "port congestion" OR "freight rate" OR "shipping disruption" OR "port strike")'),
    ("legal", '("product recall" OR "product liability" OR "class action" OR "contract dispute" OR "type approval" OR "conformity assessment")'),
    ("finance", '("capital control" OR "foreign exchange" OR "currency crisis" OR "payment blocked" OR "bank sanctions")'),
    ("industry", '(semiconductor OR "chip shortage" OR "supply chain" OR smartphone OR battery)'),
]

OFFICIAL_HINT = (".gov", "gov.", "government", "ministry", "customs", "europa.eu", "wto.org",
                 "oecd.org", "un.org", "imf.org", "bis.org", "federalregister.gov", "eur-lex",
                 "official gazette", "official journal", "federal register", "european commission",
                 "trade commission", "regulatory commission", "customs administration",
                 "官方", "公报", "海关总署", "商务部", "委员会", "管理局", "税务总局")

# 主通道：Google News RSS。2026-12-30 在 Actions 出口实测：6 条查询全部 200、每次约 100 条，
# 中文查询与小国（斐济、纳米比亚）查询都有真实条目；同一时刻 GDELT 连单条都返回 429。
# 所以 GDELT 只保留函数、默认关闭（USE_GDELT=False），需要交叉核对时再打开。
GOOGLE_NEWS = "https://news.google.com/rss/search"
USE_GDELT = False

# 主题宽查询：每条只负责"把可能相关的稿子捞回来"，判不判由本地词库决定（宽抓严筛）。
RSS_TOPIC_QUERIES = [
    ("trade", '(tariff OR "import duty" OR "customs duty" OR "anti-dumping" OR "countervailing duty")'),
    ("trade2", '("free trade" OR "tariff cut" OR "trade deal" OR "customs union")'),
    ("export", '("export control" OR "export ban" OR "entity list" OR "dual-use" OR "export restriction" OR "licensing requirement")'),
    ("critical", '(gallium OR germanium OR "rare earth" OR graphite OR antimony OR "critical minerals")'),
    ("geo", '(airstrike OR "military strike" OR invasion OR "airspace closed" OR "no-fly zone")'),
    ("geo2", '(sanctions OR "asset freeze" OR OFAC OR embargo OR coup OR "martial law" OR nationalization)'),
    ("logistics", '("Red Sea" OR "Suez Canal" OR "port congestion" OR "freight rate" OR "shipping disruption" OR "port strike")'),
    ("legal", '("product recall" OR "product liability" OR "class action" OR "contract dispute" OR "type approval" OR "conformity assessment")'),
    ("finance", '("capital control" OR "foreign exchange" OR "currency crisis" OR "payment blocked" OR "bank sanctions")'),
    ("industry", '(semiconductor OR "chip shortage" OR "supply chain" OR smartphone OR battery)'),
]

# 逐国查询：国名 + 六维关键词。每趟抽 60 个关境轮转，四趟一天覆盖 190 关境一遍，
# 这样"小国也有新闻"不靠运气，而是排队轮到。
COUNTRY_Q = ('"{name}" (tariff OR "export control" OR "export ban" OR sanctions OR "import ban" '
             'OR "customs duty" OR "type approval" OR certification OR shipping OR freight OR electronics)')
COUNTRIES_PER_ROUND = 60

# 只问"今天"的补充查询：主题宽查询带 when:7d 时按相关度排，当天的稿子容易被更早的旧稿挤掉，
# 再补几条 when:1d，把今天发生的 3C 合规事件专门抓一遍（2027-01-01 加）。
TODAY_QUERIES = [
    ("trade", '(tariff OR "import duty" OR "customs duty" OR "anti-dumping" OR "countervailing duty")'),
    ("export", '("export control" OR "export ban" OR "entity list" OR "dual-use" OR "licensing requirement")'),
    ("critical", '(gallium OR germanium OR "rare earth" OR graphite OR antimony OR "critical minerals")'),
    ("legal", '("product recall" OR "product liability" OR "type approval" OR "conformity assessment" OR certification)'),
    ("geo", '(sanctions OR embargo OR "export restriction" OR "import ban")'),
]

# 主流媒体白名单（按"媒体标识"而不是域名）：Google News RSS 的 <source> 只有媒体名、
# 没有 url 属性，域名只能兜底成 news.google.com，按域名判会让多源与白名单全部失效。
# 这类机构有编辑部与事实核查，单条报道可信度高于普通站点，给 0.8 权重
# （低于"2 家以上独立媒体"的 1.0、官方源的 1.2），用来兜住"当天只有一家权威媒体先报"。
TRUSTED_SOURCES = {
    "reuters", "路透", "路透社", "associated press", "ap news", "bbc", "cnbc",
    "new york times", "nytimes", "纽约时报", "wall street journal", "wsj", "华尔街日报",
    "financial times", "金融时报", "bloomberg", "彭博", "south china morning post", "scmp", "南华早报",
    "al jazeera", "guardian", "cnn", "deutsche welle", "dw", "france 24", "france24",
    "nikkei", "asia nikkei", "日经", "japan times", "korea herald", "yonhap", "韩联社",
    "straits times", "channel newsasia", "cna", "economic times", "the hindu",
    "zaobao", "联合早报", "yicai", "第一财经", "caixin", "财新", "thepaper", "澎湃",
    "gulf news", "khaleej times", "arab news", "haaretz", "el pais", "le monde",
    "spiegel", "frankfurter allgemeine", "batimes", "el universal",
}
TRUSTED_WEIGHT = 0.8

EMOTION_WORDS = ["slams", "blasts", "fury", "outrage", "propaganda", "regime", "tyranny",
                 "shocking", "bombshell", "hails", "triumph", "humiliated", "crushing",
                 "怒斥", "炮轰", "震惊", "强烈谴责", "傲慢", "霸凌", "别有用心"]

STOPWORDS_CN = ["的", "了", "和", "与", "在", "是", "为", "对", "将", "已", "并"]


def now_cst():
    return datetime.now(CST)


def day_str(dt):
    return dt.strftime("%Y.%m.%d")


def load_json(p, default=None):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception:
        return default


def write_json(p, obj):
    Path(p).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def clamp(x, lo, hi):
    return max(lo, min(hi, x))


# ---------------------------------------------------------------- L1 归一

def parse_seendate(s):
    """GDELT 的 seendate 形如 20231215T123000Z。"""
    s = (s or "").strip()
    for fmt in ("%Y%m%dT%H%M%SZ", "%Y%m%d%H%M%S"):
        try:
            return datetime.strptime(s, fmt).replace(tzinfo=timezone.utc).astimezone(CST)
        except ValueError:
            continue
    return None


def norm_source(name):
    """把 RSS 的 <source> 媒体名归一成稳定的源标识（小写、去站点后缀、去 the）。"""
    n = (name or "").strip().lower()
    n = re.sub(r"\.(com|co\.uk|com\.sg|com\.au|co\.jp|co\.kr|net|org|news|cn)(\..*)?$", "", n)
    n = re.sub(r"^\s*the\s+", "", n)
    return n.strip()


def root_domain(url):
    try:
        host = urlparse(url).netloc.lower()
    except Exception:
        return ""
    host = host.split(":")[0]
    for pre in ("www.", "m.", "amp."):
        if host.startswith(pre):
            host = host[len(pre):]
    return host


def norm_article(a):
    url = (a.get("url") or "").strip()
    if not url:
        return None
    dt = parse_seendate(a.get("seendate"))
    if dt is None:
        return None
    title = re.sub(r"<[^>]+>", "", a.get("title") or "").strip()
    if len(title) < 8:
        return None
    # 信源标识优先用上游给的（RSS 的媒体名），没有再退回链接域。
    # 早先这里无条件用链接重新算域，把 RSS 解析出的媒体名冲掉、
    # 全部变成 news.google.com，导致多源交叉与白名单永远判不中（2026-12-30 实测 350 簇 0 过闸）。
    dom = (a.get("domain") or "").strip() or root_domain(url)
    return {
        "url": url,
        "title": title,
        "domain": dom,
        "lang": (a.get("language") or "").strip(),
        "source_country": (a.get("sourcecountry") or "").strip(),
        "dt": dt,
        "day": day_str(dt),
        "uid": hashlib.sha1((url + "|" + title).encode("utf-8")).hexdigest()[:16],
    }


# ---------------------------------------------------------------- 国名识别

def build_country_index(names):
    """names: {ISO3: {"cn": 中文名, "en": [英文别名...]}}"""
    idx = []
    for code, v in names.items():
        cn = v.get("cn") or ""
        if cn:
            idx.append((code, cn.lower(), True))
        for e in (v.get("en") or []):
            e = e.strip().lower()
            if len(e) >= 4:          # 太短的别名（如 "US"）单独处理，避免误配
                idx.append((code, e, False))
    # 长名优先，避免 "Guinea" 抢在 "Guinea-Bissau" 前面
    idx.sort(key=lambda x: -len(x[1]))
    short = {c: [e.lower() for e in (v.get("en") or []) if len(e.strip()) < 4]
             for c, v in names.items()}
    return idx, short


def find_code_by_name(name, names):
    n = (name or "").strip().lower()
    if not n:
        return None
    for code, v in names.items():
        if n == (v.get("cn") or "").lower():
            return code
        for e in (v.get("en") or []):
            if n == e.lower():
                return code
    return None


def detect_countries(text, idx, short):
    t = text.lower()
    found = set()
    for code, alias, is_cn in idx:
        if is_cn:
            if alias in t:
                found.add(code)
        else:
            if re.search(r"(?<![a-z])" + re.escape(alias) + r"(?![a-z])", t):
                found.add(code)
    for code, al in short.items():
        for a in al:
            if re.search(r"(?<![a-z])" + re.escape(a) + r"(?![a-z])", t):
                found.add(code)
    return found


# ---------------------------------------------------------------- L2 闸门

def industry_any(text_low, packs):
    for pk in packs.values():
        for w in pk.get("terms", []):
            if w.lower() in text_low:
                return True
    return False


def pack_hit(text_low, packs, require):
    names = [require] if isinstance(require, str) else list(require or [])
    for n in names:
        pk = packs.get(n)
        if not pk:
            continue
        for w in pk.get("terms", []):
            if w.lower() in text_low:
                return True
    return False


def word_hit(wl, text_low):
    """短词（≤4 个字母，如 UVL、EDA、tariff 缩写）必须按词边界匹配。

    Google News 的链接是 /rss/articles/CBMi... 这种长编码串，三四个字母的子串
    在里面几乎必然出现，按"包含"判会把毫不相关的稿子命中成管制事件
    （2026-12-30 实测：一条智能戒指新品稿被 "UVL" 命成实体清单新增）。
    """
    if len(wl) <= 4 and wl.isascii():
        return re.search(r"(?<![a-z])" + re.escape(wl) + r"(?![a-z])", text_low) is not None
    return wl in text_low


def match_families(text_low, rules):
    """返回 [(family, note)]。note 记录被哪一条排除掉，便于追溯。"""
    packs = rules["industry_packs"]
    out = []
    # 题材硬排除：体育赛事的 pitch invasion、减肥药、荐股、司法考试这类稿子
    # 字面上会撞到 invasion / import ban / semiconductor equipment，
    # 但它们根本不描述贸易政策事件，必须在族匹配之前整条剔掉。
    for w in rules.get("off_topic_title", []):
        if word_hit(w.lower(), text_low):
            return []
    for f in rules["families"]:
        trig = None
        for w in f.get("trigger_any", []):
            if word_hit(w.lower(), text_low):
                trig = w
                break
        if trig is None:
            continue
        if not pack_hit(text_low, packs, f.get("require_pack")):
            continue
        # 只靠"品类名"就能命中的族（稀土、关键矿产、半导体设备…）必须再同现一个
        # "动作"词（管制、禁运、配额、收紧…）才算真事件。否则任何稀土商业稿、
        # 任何芯片设备新品稿都会被判成管制升级——2026-12-30 日更实测踩到过。
        req_any = f.get("require_any") or []
        if req_any and not any(word_hit(w.lower(), text_low) for w in req_any):
            continue
        ex = None
        for w in f.get("exclude_if", []) or []:
            if word_hit(w.lower(), text_low):
                ex = w
                break
        if ex is not None:
            continue
        out.append((f, trig))
    return out


def g4_reason(text_low, rules):
    """命中题材黑名单直接剔除；隐喻只用来压制 D2，不整体剔除。"""
    ex = rules.get("global_excludes", {})
    for w in ex.get("topics_off", []):
        if w.lower() in text_low:
            return "题材黑名单:%s" % w
    # 评论/分析稿不是"发生了什么"。这类标题多以设问起句（Can the West…、What if…），
    # 感情色彩最重，也最容易被外媒的设问句式带偏，整条剔除。
    for w in ex.get("opinion_pieces", []) or []:
        if w.lower() in text_low:
            return "评论分析稿:%s" % w
    return None


def tone_weight(text_low):
    hits = sum(1 for w in EMOTION_WORDS if w in text_low)
    if hits >= 2:
        return 0.4, "情绪词 %d 个，减权 0.4" % hits
    return 1.0, ""


def hedge_weight(text_low, rules):
    ex = rules.get("global_excludes", {})
    w = 1.0
    notes = []
    for word in ex.get("hedge_words", []):
        if re.search(r"(?<![a-z])" + re.escape(word.lower()) + r"(?![a-z])", text_low):
            w *= 0.5
            notes.append("假设语气:%s" % word)
            break
    for word in ex.get("history_recap", []):
        if word.lower() in text_low:
            w *= 0.3
            notes.append("历史回顾:%s" % word)
            break
    return w, notes


def is_official(dom, source_country):
    d = dom.lower()
    if any(h in d for h in OFFICIAL_HINT):
        return True
    return False


# ---------------------------------------------------------------- L3 事件簇

def cluster_key(family_id, day, codes):
    return "%s|%s|%s" % (family_id, day, ",".join(sorted(codes)) or "GLOBAL")


def score_family(fam, weight, tone_w, hedge_w, opts):
    pts = opts["strength_to_points"].get(str(fam["strength"]), 1.0)
    signed = pts * (1 if fam["direction"] > 0 else -1)
    return round(signed * weight * tone_w * hedge_w, 3)


def decay_factor(event_type, age_days, opts):
    if event_type == "shock":
        if age_days > 45:
            return 0.0
        return 0.5 ** (age_days / float(opts["decay_shock_halflife_days"]))
    # 状态型不衰减，但 45 天后退出窗口，避免老政策一直压着
    return 1.0 if age_days <= 45 else 0.0


# ---------------------------------------------------------------- L0 抓取

def fetch_query(sess, q, timespan="2d", maxrecords=250, tries=2, verbose=False):
    params = {"query": q, "mode": "artlist", "maxrecords": str(maxrecords),
              "format": "json", "timespan": timespan, "sort": "datedesc"}
    last = ""
    for i in range(tries):
        try:
            r = sess.get(GDELT, params=params, timeout=50, headers={"User-Agent": UA})
        except Exception as e:
            last = "异常 %s" % e
            time.sleep(5)
            continue
        if r.status_code == 429:
            last = "429 限流"
            # Actions 出口实测：连续请求会被挡，前几条 429、退避后同一出口能拿到 200。
            # 所以退避要够长（55s 起），不要用短退避连环撞墙。
            time.sleep(55 + 30 * i)
            continue
        if r.status_code != 200:
            last = "HTTP %d" % r.status_code
            time.sleep(8)
            continue
        body = r.text.strip()
        if not body or body[0] != "{":
            # 无结果时 GDELT 返回空串或纯文本提示，按 0 条处理，不算失败
            return [], "空返回"
        try:
            data = json.loads(body)
        except Exception:
            last = "JSON 解析失败"
            time.sleep(8)
            continue
        arts = data.get("articles") or []
        if verbose:
            print("  查询 %s… → %d 条" % (q[:40], len(arts)))
        return arts, ""
    return [], last


def parse_rss(text, gl="US"):
    """把 Google News RSS 的 <item> 拆成统一文章字段，交给 norm_article。

    用标准库 XML 解析而不是正则：RSS 里 <source url> 的属性顺序、空格、CDATA 都不固定，
    正则漏匹配时域会兜底成 news.google.com —— 那样多源交叉与白名单会全部失效
    （2026-12-30 实测：350 簇域全是 news.google.com，0 过闸）。
    """
    out = []
    try:
        root = ET.fromstring(text)
    except Exception:
        return out
    for item in root.iter("item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        pub = (item.findtext("pubDate") or "").strip()
        src = item.find("source")
        src_url = (src.get("url") if src is not None else "") or ""
        src_name = (src.text or "") if src is not None else ""
        dt = None
        try:
            dt = email.utils.parsedate_to_datetime(pub)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
        except Exception:
            dt = None
        if not title or not link or dt is None:
            continue
        # 标题结尾常带" - 媒体名"，去掉后只留事实本身（也避免媒体名里的词误触发词库）
        tail = re.search(r"\s+-\s+([^-]{2,45})$", title)
        if tail:
            title = title[:tail.start()]
        out.append({
            "url": link,
            "title": title,
            "seendate": dt.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ"),
            "language": "zh" if gl == "CN" else "en",
            "sourcecountry": gl,
            "domain": norm_source(src_name) or root_domain(src_url) or "unknown",
        })
    return out


def fetch_rss(sess, q, hl="en-US", gl="US", ceid=None, tries=2, verbose=False):
    """单条 Google News RSS 查询。返回 (articles, err)。"""
    ceid = ceid or ("%s:%s" % (gl, "zh-Hans" if gl == "CN" else "en"))
    url = "%s?q=%s&hl=%s&gl=%s&ceid=%s" % (GOOGLE_NEWS, quote(q), hl, gl, ceid)
    last = None
    for i in range(tries):
        try:
            r = sess.get(url, headers={"User-Agent": UA}, timeout=30)
            if r.status_code == 200:
                return parse_rss(r.text, gl), None
            last = "HTTP %s" % r.status_code
            if r.status_code in (429, 500, 502, 503, 504):
                time.sleep(20 + 15 * i)
                continue
            return [], last
        except Exception as e:
            last = "%s: %s" % (type(e).__name__, e)
            time.sleep(5 + 5 * i)
    return [], last or "失败"


# ---------------------------------------------------------------- L0b 官方源
# 官方公报 / 监管机构 / 政府部门的 RSS、Atom、RDF 三种写法混在一起，
# 标签前缀（rss、atom、dc、content）也各家不同，所以按"本地名"匹配，
# 不认命名空间前缀。条目缺日期的一律丢——没有日期就落不了"哪一天的新增"。
FEED_UA = "BorderSight/1.0 (+compliance research; 15547318461@163.com)"
FEED_ACCEPT = "application/rss+xml, application/atom+xml, application/rdf+xml, application/xml, text/xml, */*"
OFFICIAL_WINDOW_DAYS = 21     # 公报更新慢，21 天内的条目都算"最近"
NEWS_MAX_AGE_DAYS = 7         # 新闻时效闸：发布超过 7 天的旧稿不进库（2027-01-01 加）
# 缩写型关键词：必须原样大写出现才算命中。REACH 是欧盟化学品法规，但 reach 也是英文常用动词，
# 2027-01-01 实测把 "fear Nicaragua's reach" 判成了化学品合规处罚并顶上首页。
ACRONYM_TRIGGERS = {"reach", "rohs", "weee"}


def _lname(tag):
    return tag.rsplit("}", 1)[-1].lower()


def _child(el, names):
    for ch in list(el):
        if _lname(ch.tag) in names:
            return ch
    return None


def _flat(el):
    if el is None:
        return ""
    return re.sub(r"\s+", " ", (el.text or "")).strip()


def feed_date(s):
    """RSS 的 RFC822、Atom 的 ISO8601、部分站点的 YYYY-MM-DD，全部收下。"""
    s = (s or "").strip()
    if not s:
        return None
    try:
        dt = email.utils.parsedate_to_datetime(s)
        if dt is not None:
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        pass
    for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%dT%H:%M:%S",
                "%Y-%m-%d", "%Y/%m/%d", "%d.%m.%Y",
                # 越南 baochinhphu.vn 这类：1/1/2027 4:15:00 PM
                "%m/%d/%Y %I:%M:%S %p", "%m/%d/%Y %H:%M:%S", "%m/%d/%Y",
                "%d/%m/%Y %H:%M:%S", "%d/%m/%Y"):
        try:
            dt = datetime.strptime(s.replace("Z", "+0000") if fmt.endswith("%z") else s, fmt)
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except Exception:
            continue
    return None


def parse_feed_generic(content, jur="", lang="", limit=80):
    """解析官方源 feed，字段与 parse_rss 保持一致，额外带 description 摘要。

    摘要是给词库匹配用的（很多公报标题只有一个法令编号，正文说明里才有
    「battery」「customs」「recall」这些词），不进前端标题。
    """
    out = []
    if not content:
        return out
    try:
        root = ET.fromstring(content)
    except Exception:
        return out
    for it in root.iter():
        if _lname(it.tag) not in ("item", "entry"):
            continue
        title = _flat(_child(it, ("title",)))
        link = ""
        lk = _child(it, ("link",))
        if lk is not None:
            link = (lk.text or "").strip() or (lk.get("href") or "")
        if not link:
            for ch in list(it):
                if _lname(ch.tag) == "link" and (ch.get("rel") or "alternate") == "alternate":
                    link = (ch.get("href") or "") or (ch.text or "").strip()
                    if link:
                        break
        dt = None
        for n in ("pubdate", "published", "updated", "date", "created", "issued", "lastmod"):
            e = _child(it, (n,))
            if e is not None:
                dt = feed_date(_flat(e))
                if dt:
                    break
        desc = ""
        for n in ("description", "summary", "content", "encoded"):
            e = _child(it, (n,))
            if e is not None:
                desc = _flat(e)
                if desc:
                    break
        if not title or not link or dt is None:
            continue
        out.append({
            "url": link,
            "title": html.unescape(re.sub(r"<[^>]+>", "", title))[:300],
            "seendate": dt.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ"),
            "language": lang,
            "sourcecountry": jur,
            "domain": root_domain(link) or (jur or "").lower(),
            "extra": html.unescape(re.sub(r"<[^>]+>", " ", desc))[:400],
        })
        if len(out) >= limit:
            break
    return out


# ---------------------------------------------------------------- JSON 接口源
# 奥地利 RIS 开放数据、加拿大政府 io.canada.ca 这类站给的是 JSON 或 Atom，
# 没有 RSS 的 item；JSON 的字段层级各家不同，这里只认一种通用骨架：
# OgdSearchResult.OgdDocumentResults.OgdDocumentReference[]（RIS 检索口径），
# 以及顶层就是数组、元素带 title/link/date 的简单写法。
# 取不到标题、链接或日期的条目一律丢——没有日期就落不了「哪一天的新增」。
def parse_ogd_json(payload, jur="", lang="", limit=80):
    out = []
    if not payload:
        return out
    try:
        j = json.loads(payload.decode("utf-8", "ignore"))
    except Exception:
        return out
    refs = []
    if isinstance(j, dict):
        ogd = j.get("OgdSearchResult") or {}
        res = ogd.get("OgdDocumentResults") or {}
        refs = res.get("OgdDocumentReference") or []
        # 检索型 JSON 接口（联邦公报 documents.json 的 results、通用 data/items/documents 数组）
        if not refs:
            for key in ("results", "data", "items", "documents", "records"):
                v = j.get(key)
                if isinstance(v, list) and v and isinstance(v[0], dict):
                    refs = v
                    break
    elif isinstance(j, list):
        refs = j
    for ref in refs:
        if not isinstance(ref, dict):
            continue
        title = link = ""
        dt = None
        if ref.get("Data"):
            md = (ref.get("Data") or {}).get("Metadaten") or {}
            tech = md.get("Technisch") or {}
            allg = md.get("Allgemein") or {}
            br = md.get("Bundesrecht") or {}
            kons = br.get("BrKons") or {}
            title = (br.get("Kurztitel") or "").strip()
            if not title:
                title = " ".join(x for x in (kons.get("Dokumenttyp") or "",
                                            kons.get("ArtikelParagraphAnlage") or "") if x).strip()
            link = (allg.get("DokumentUrl") or br.get("Eli") or "").strip()
            if not link and tech.get("ID"):
                link = "https://www.ris.bka.gv.at/Dokument.wxe?Abfrage=BrKons&Dokumentnummer=" + tech["ID"]
            # RIS 的 Geaendert 是「最近一次变更日」，比 Veroeffentlicht（原始公布日）更适合当日更锚定
            dt = feed_date(allg.get("Geaendert") or "") or feed_date(allg.get("Veroeffentlicht") or "")
            if not dt:
                dt = feed_date(kons.get("Inkrafttretensdatum") or "")
        else:
            title = (ref.get("title") or ref.get("name") or "").strip()
            link = (ref.get("link") or ref.get("url") or ref.get("html_url") or "").strip()
            dt = feed_date(ref.get("date") or ref.get("published") or ref.get("updated") or "") or feed_date(
                ref.get("publication_date") or ref.get("published_at") or ref.get("date_issued") or "")
        if not title or not link or dt is None:
            continue
        out.append({
            "url": link,
            "title": html.unescape(re.sub(r"<[^>]+>", "", title))[:300],
            "seendate": dt.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ"),
            "language": lang,
            "sourcecountry": jur,
            "domain": root_domain(link) or (jur or "").lower(),
            "extra": "",
        })
        if len(out) >= limit:
            break
    return out


# ---------------------------------------------------------------- HTML 列表源
# 官方站大多是静态列表页、没有 feed，交付清单给的是「列表里详情页链接的选择器」，
# 形如 a[href*="/bg/prestsentar/novini/"]。这里用标准库把列表解析成与 feed 同构的记录。
# 日期只在锚文本前后一小段内容里找；找不到就不收——宁可少一条，
# 也不拿抓取日冒充发布日，否则时间轴会把旧闻排到当天。
_MONTHS = {
    "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6,
    "july": 7, "august": 8, "september": 9, "october": 10, "november": 11, "december": 12,
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "jun": 6, "jul": 7, "aug": 8,
    "sep": 9, "sept": 9, "oct": 10, "nov": 11, "dec": 12,
    # 马来语（马来西亚官方站写「31 Disember 2026」）。印尼语同月名基本通用，
    # 只有 mac/maret 与 des/disember 两处差异，两个都收。
    "januari": 1, "februari": 2, "mac": 3, "maret": 3, "april": 4, "mei": 5,
    "julai": 7, "juli": 7, "ogos": 8, "agustus": 8,
    "oktober": 10, "november": 11, "disember": 12, "desember": 12,
}
_MON_ALT = ("january|february|march|april|may|june|july|august|september|october|november|december|"
            "januari|februari|mac|maret|mei|julai|juli|ogos|agustus|oktober|disember|desember|"
            "jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec")
_RE_CJK = re.compile(r"(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日")
_RE_YMD = re.compile(r"(?<!\d)(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)")
_RE_DMY = re.compile(r"(?<!\d)(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})")
# 月名只认表里的名字：用 [A-Za-z]{3,9} 会把「...feedDecember 18, 2026」的 d 吃进月份，
# 拼出 dDecember 这种不存在的月，整条日期就丢了。
_RE_EN_DM = re.compile(r"(?<![A-Za-z])(\d{1,2})\s*\.?\s+(" + _MON_ALT + r")\.?,?\s+(\d{4})", re.I)
_RE_EN_MD = re.compile(r"(?<![A-Za-z])(" + _MON_ALT + r")\.?\s+(\d{1,2}),?\s+(\d{4})", re.I)


def _decode_body(r):
    """按响应头 charset 解码；头里没写就交给 requests 猜，避免西欧/西里尔站乱码。"""
    ct = (r.headers.get("content-type") or "").lower()
    enc = None
    if "charset=" in ct:
        enc = ct.split("charset=")[-1].split(";")[0].strip().strip('"')
    if not enc:
        enc = r.apparent_encoding or "utf-8"
    try:
        return r.content.decode(enc, "ignore")
    except Exception:
        return r.content.decode("utf-8", "ignore")


def _sel_to_rules(sel):
    """`a[href*="/x/"], a[href*="/y/"]` → [(tag, attr, token)]；只支持属性子串匹配。"""
    rules = []
    for part in (sel or "").split(","):
        part = part.strip()
        if not part:
            continue
        m = re.match(r'^([a-zA-Z0-9]*)\[([a-zA-Z\-]+)\s*(\*?=)\s*["\']?([^"\'\]]+)["\']?\]$', part)
        if m:
            rules.append((m.group(1).lower() or "a", m.group(2).lower(), m.group(4)))
            continue
        m2 = re.match(r"^([a-zA-Z0-9]+)$", part)
        if m2:
            rules.append((m2.group(1).lower(), "", ""))
    return rules


class _LinkScan(HTMLParser):
    """收集锚点：href、锚文本、在全文缓冲里的起止位置（用来取日期上下文）。"""

    def __init__(self):
        HTMLParser.__init__(self, convert_charrefs=True)
        self.buf = []
        self.pos = 0
        self.links = []
        self._cur = None
        self._skip = 0

    def handle_starttag(self, tag, attrs):
        t = tag.lower()
        if t in ("script", "style"):
            self._skip += 1
        if t == "a" and not self._skip:
            d = dict((k.lower(), v or "") for k, v in attrs)
            self._cur = {"href": d.get("href", ""), "text": [], "start": self.pos, "attrs": d}

    def handle_endtag(self, tag):
        t = tag.lower()
        if t in ("script", "style") and self._skip:
            self._skip -= 1
        if t == "a" and self._cur is not None:
            self._cur["end"] = self.pos
            self.links.append(self._cur)
            self._cur = None

    def handle_data(self, data):
        if self._skip:
            return
        if self._cur is not None:
            self._cur["text"].append(data)
        self.buf.append(data)
        self.pos += len(data)

    def context(self, a, back=110, fwd=240):
        full = "".join(self.buf)
        return full[max(0, a["start"] - back): a["end"] + fwd]


_TITLE_DATE_EDGE = re.compile(
    r"^\s*(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[./]\d{1,2}[./]\d{4}|\d{4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日|"
    r"\d{1,2}\s*\.?\s+[A-Za-z]{3,9}\.?,?\s+\d{4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})\s*[-–—|::]?\s*")


def clean_title(t):
    """列表页常把日期和标题挤在同一个锚里，去掉首尾的日期片段，免得标题带着日期跑进时间轴。

    另有一类站把「标题 + 摘要」接在一个锚里（rijksoverheid：标题后紧接同一句摘要），
    标题前 40 字在文内再次出现即在第二处截断。
    """
    out = t
    for _ in range(2):
        out = _TITLE_DATE_EDGE.sub("", out).strip()
    out = re.sub(r"\s+", " ", out).strip()
    key = out[:20].lower()
    if len(out) > 40 and key:
        second = out.lower().find(key, 20)
        # 只有第二处与前文紧贴（没有空格隔开）才算重复，避免误伤「标题：副标题」这种真重复
        if second > 20 and out[second - 1] not in " -–—|:：,，":
            out = out[:second].strip()
    # 另一类粘连：标题写完后摘要直接接上，中间没有空格（loonkostensubsidieMinister ...），
    # 小写字母紧贴大写字母处即标题边界，取前半句。
    if len(out) > 40:
        m = re.search(r"[a-zà-ÿ][A-ZÀ-Ý]", out[15:])
        if m:
            cut = 15 + m.start()
            head = out[:cut].strip()
            if len(head) >= 15:
                out = head
    return out


# 列表页链接里常自带日期（/2026/12/28/、/english/press/2026/12/20261225001.html），
# 比锚前后的上下文更可靠——上下文里的日期常属于隔壁那条。
_RE_URL_YMD = re.compile(r"/(\d{4})[/-](\d{1,2})(?:[/-](\d{1,2}))?/")
_RE_URL_NAME = re.compile(r"/(\d{4})(\d{2})(\d{2})\d{0,6}\.(?:html?|php|aspx?)$")


def _date_from_url(u):
    u = (u or "").split("?")[0].split("#")[0]
    for rx, order in ((_RE_URL_NAME, None), (_RE_URL_YMD, None)):
        for m in rx.finditer(u):
            g = m.groups()
            if len(g) == 3 and g[2]:
                dt = _mk(g[0], g[1], g[2])
            else:
                dt = None
            if dt:
                return dt
    return None


def _mk(y, m, d):
    try:
        dt = datetime(int(y), int(m), int(d), tzinfo=timezone.utc)
    except Exception:
        return None
    return dt if 2015 <= dt.year <= 2035 else None


def find_date(text):
    """从一段文本里取第一个合法日期；中文年月日、ISO、欧陆日月年、英文月名都认。"""
    if not text:
        return None
    for m in _RE_CJK.finditer(text):
        dt = _mk(m.group(1), m.group(2), m.group(3))
        if dt:
            return dt
    for m in _RE_YMD.finditer(text):
        dt = _mk(m.group(1), m.group(2), m.group(3))
        if dt:
            return dt
    for m in _RE_DMY.finditer(text):
        dt = _mk(m.group(3), m.group(2), m.group(1))
        if dt:
            return dt
    for m in _RE_EN_DM.finditer(text):
        mon = _MONTHS.get(m.group(2).lower().strip("."))
        if mon:
            dt = _mk(m.group(3), mon, m.group(1))
            if dt:
                return dt
    for m in _RE_EN_MD.finditer(text):
        mon = _MONTHS.get(m.group(1).lower().strip("."))
        if mon:
            dt = _mk(m.group(3), mon, m.group(2))
            if dt:
                return dt
    return None


def parse_html_list(text, sel, base_url, jur="", lang="", limit=80, href_re=None):
    """静态列表页 → 与 feed 同构的记录。锚文本太短、取不到日期的一律不收。

    href_re：可选的正则，命中才收。属性子串过滤挡不住同一目录下的分类页
    （meti 的 /english/press/ 下既有新闻也有 category_01.html），用正则可精确到日期型文件名。
    """
    out = []
    if not text:
        return out
    rules = _sel_to_rules(sel)
    if not rules:
        return out
    rx = None
    if href_re:
        try:
            rx = re.compile(href_re)
        except Exception:
            rx = None
    scan = _LinkScan()
    try:
        scan.feed(text)
    except Exception:
        return out
    seen = set()
    for a in scan.links:
        href = (a["href"] or "").strip()
        title = re.sub(r"\s+", " ", "".join(a["text"] or [])).strip()
        if not href or href.startswith(("#", "javascript:", "mailto:", "tel:")):
            continue
        if len(title) < 12:
            continue
        hit = False
        for tag, attr, token in rules:
            if tag != "a":
                continue
            if not attr or (token and token in (a["attrs"].get(attr) or "")):
                hit = True
                break
        if not hit:
            continue
        link = urljoin(base_url, href)
        if link.rstrip("/") == (base_url or "").rstrip("/") or link in seen:
            continue
        if rx is not None and not rx.search(link):
            continue
        dt = _date_from_url(link) or find_date(title) or find_date(scan.context(a))
        if dt is None:
            # 日期常写在标题外侧的另一列（右对齐日期栏），近处找不到就放宽一次
            dt = find_date(scan.context(a, back=260, fwd=600))
        if dt is None:
            continue
        if (dt - now_cst()).days > 2:
            continue   # 列表里出现未来日期，说明抓到的是别的东西，宁可跳过
        seen.add(link)
        out.append({
            "url": link,
            "title": html.unescape(clean_title(title))[:300],
            "seendate": dt.strftime("%Y%m%dT%H%M%SZ"),
            "language": lang,
            "sourcecountry": jur,
            "domain": root_domain(link) or (jur or "").lower(),
            "extra": "",
        })
        if len(out) >= limit:
            break
    return out


def _headers_for(src):
    """个别政府站只放行浏览器 UA；源里写 ua: browser 时换掉研究用 UA。

    Accept-Language 必须写成合法语言列表（en-US,en;q=0.9,*;q=0.5），
    写成「en;q=0.9,*;q=0.5」会被部分 WAF 判成畸形请求直接 403（冰岛公报即此类）。
    """
    ua = FEED_UA
    if (src.get("ua") or "").lower() == "browser":
        ua = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
    accept = FEED_ACCEPT
    if (src.get("type") or "") == "html_list":
        accept = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    elif (src.get("type") or "") == "json":
        accept = "application/json, application/xml;q=0.6, */*;q=0.4"
    return {"User-Agent": ua, "Accept": accept, "Accept-Language": "en-US,en;q=0.9,*;q=0.5"}


_URL_TOK = re.compile(r"\{(TODAY)(?:([+-])(\d{1,3})D)?\}")


def _expand_url(u):
    """把源 URL 里的 {TODAY}、{TODAY-21D} 换成当天日期（北京时区）。

    很多政府检索接口（联邦公报 documents.json、部分公报 search 页）只能给时间段，
    写死日期两三天后就开始漏当期条目，务必在源里写占位符、由这里按天展开。
    """
    if not u or "{" not in u:
        return u
    today = now_cst().date()

    def rep(m):
        d = today
        if m.group(2):
            k = int(m.group(3))
            d = today - timedelta(days=k) if m.group(2) == "-" else today + timedelta(days=k)
        return d.strftime("%Y-%m-%d")

    return _URL_TOK.sub(rep, u)


def fetch_source(sess, src, tries=2, verbose=False):
    """单个官方源。返回 (articles, err)。"""
    last = ""
    timeout = int(src.get("timeout") or 20)
    # 少数政府站证书链不完整（莱索托 gov.ls 实测缺中间证书，浏览器能开、requests 报 SSLCertVerificationError）。
    # 这类源在台账里写 tls: insecure，只放宽这一条对公开信息的校验，别的源仍走严格校验。
    verify_tls = (src.get("tls") or "") != "insecure"
    url = _expand_url(src["url"])
    for i in range(tries):
        try:
            r = sess.get(url, headers=_headers_for(src), timeout=timeout, verify=verify_tls)
            if r.status_code == 200:
                if src.get("selector"):
                    txt = _decode_body(r)
                    arts = parse_html_list(txt, src["selector"], url,
                                           src.get("jur") or "", src.get("lang") or "",
                                           href_re=src.get("href_re"))
                    if not arts and not last:
                        last = "选择器无命中"
                    return arts, ""
                if (src.get("type") or "") == "json":
                    return parse_ogd_json(r.content, src.get("jur") or "", src.get("lang") or ""), ""
                return parse_feed_generic(r.content, src.get("jur") or "", src.get("lang") or ""), ""
            last = "HTTP %d" % r.status_code
            if r.status_code >= 500:
                time.sleep(6 + 6 * i)
                continue
            return [], last
        except Exception as e:
            last = "%s: %s" % (type(e).__name__, e)
            time.sleep(4 + 4 * i)
    return [], last or "失败"


def collect(rules, names, sample_dir=None, verbose=True):
    """返回 (articles, report)。sample_dir 非空时走离线样本，不联网。"""
    arts = []
    report = {"queries": [], "ok": 0, "fail": 0, "mode": "offline" if sample_dir else "gdelt"}
    if sample_dir:
        for p in sorted(Path(sample_dir).glob("*.json")):
            d = load_json(p, {}) or {}
            for a in (d.get("articles") or []):
                arts.append(a)
            report["queries"].append({"file": p.name, "n": len(d.get("articles") or [])})
            report["ok"] += 1
        return arts, report

    import requests
    sess = requests.Session()
    report["mode"] = "google_rss"
    t0 = time.time()
    # 全段最多 10 分钟：源是外部依赖，宁可本轮少拿几条，也不把日更预算吃光。
    # 上一趟跑到 19 分 06 秒才结束、逼近 25 分钟的任务上限，必须给提交与收尾留足余量。
    budget = 600
    per_req = 2

    # 第一段：10 条主题宽查询。Google News RSS 实测不 429，全部问一遍。
    for label, q in RSS_TOPIC_QUERIES:
        if time.time() - t0 > budget:
            report["queries"].append({"label": label, "q": q, "n": 0, "err": "时间预算耗尽"})
            report["fail"] += 1
            continue
        # 加 when:7d 时间算子：不加时 Google News 会按"最相关"翻出几年前的同题旧稿，
        # 页面就会出现「今天是 0 条、库里全是 2024 年的稿子」。
        got, err = fetch_rss(sess, q + " when:7d", verbose=verbose)
        report["queries"].append({"label": label, "q": q, "n": len(got), "err": err})
        if got:
            arts.extend(got)
            report["ok"] += 1
        else:
            report["fail"] += 1
        time.sleep(per_req)

    # 第一段补：专问"今天"。带 when:7d 的宽查询按相关度排，当天稿子会被更早的旧稿挤下去，
    # 这里再补几条 when:1d，确保"今天发生的 3C 合规事"有机会进库（而不是只能看到上周的稿子）。
    for label, q in TODAY_QUERIES:
        if time.time() - t0 > budget:
            report["queries"].append({"label": "today:" + label, "q": q, "n": 0, "err": "时间预算耗尽"})
            continue
        got, err = fetch_rss(sess, q + " when:1d", verbose=verbose)
        report["queries"].append({"label": "today:" + label, "q": q, "n": len(got), "err": err})
        if got:
            arts.extend(got)
            report["ok"] += 1
        else:
            report["fail"] += 1
        time.sleep(per_req)

    # 第二段：逐国轮转。每趟 60 个关境，一天四趟正好覆盖 190 关境一遍，
    # 小国的新闻不是"碰运气"，而是排到它就一定问一次。
    codes = sorted(names.keys())
    if codes:
        start = ((now_cst().hour // 3) * COUNTRIES_PER_ROUND) % len(codes)
        picked = [codes[(start + i) % len(codes)] for i in range(min(COUNTRIES_PER_ROUND, len(codes)))]
        if verbose:
            print("逐国轮转：本轮 %d 个关境，从 %s 起" % (len(picked), picked[0]))
        for c in picked:
            if time.time() - t0 > budget:
                report["queries"].append({"label": "country:%s" % c, "n": 0, "err": "时间预算耗尽"})
                report["fail"] += 1
                continue
            info = names.get(c) or {}
            en = (info.get("en") or [""])[0] or info.get("cn") or ""
            if not en:
                continue
            gl = "CN" if c == "CHN" else "US"
            hl = "zh-CN" if gl == "CN" else "en-US"
            got, err = fetch_rss(sess, COUNTRY_Q.format(name=en) + " when:7d",
                                 hl=hl, gl=gl, verbose=verbose)
            report["queries"].append({"label": "country:%s" % c, "q": en, "n": len(got), "err": err})
            if got:
                arts.extend(got)
                report["ok"] += 1
            else:
                report["fail"] += 1
            time.sleep(per_req)

    # 第三段：官方源台账（data/news_sources.json）。
    # 只把 mode=score 的条目送进计分；mode=index 的照样拉一次并记状态，但不进 build ——
    # 公报期号索引（volume 160, number 52）与外文本地语言标题里没有可匹配的内容，
    # 硬塞进来只会占满"无事件族命中"的丢弃日志，还容易用编号误撞词库。
    srcs = load_json(DATA / "news_sources.json", {}) or {}
    srcs = (srcs.get("sources") if isinstance(srcs, dict) else srcs) or []
    # 官方源彼此独立，并发拉：串行时只要两三个超时（各 20s×2 次）就要多等两三分钟。
    # 2027-01-02 源台账从 52 条扩到 95 条，并发从 4 提到 6，避免这一段吃掉整轮预算。
    def _fetch_one(src):
        if time.time() - t0 > budget + 180:
            return [], "时间预算耗尽"
        return fetch_source(requests.Session(), src, verbose=verbose)

    _res = {}
    with ThreadPoolExecutor(max_workers=6) as _ex:
        _futs = {_ex.submit(_fetch_one, s): s for s in srcs}
        for _f in as_completed(_futs):
            _s = _futs[_f]
            try:
                _res[id(_s)] = _f.result()
            except Exception as _e:      # 线程内异常只算该源失败，不许让整轮挂掉
                _res[id(_s)] = ([], "%s: %s" % (type(_e).__name__, _e))
    status = []
    for src in srcs:
        got, err_i = _res.get(id(src), ([], "未取到"))
        keep = []
        win = now_cst()
        for a in got:
            dt = parse_seendate(a.get("seendate"))
            if dt is None or (win - dt).days > OFFICIAL_WINDOW_DAYS:
                continue
            # 官方源自报法域：公报写的法规就是该法域的事，标题里不一定会再写国名
            a["official_hint"] = True
            a["hint_codes"] = [src["jur"]] if src.get("jur") else []
            a["source_org"] = src.get("org") or ""
            keep.append(a)
        status.append({"jur": src.get("jur"), "org": src.get("org"), "url": src.get("url"),
                       "mode": src.get("mode"), "n": len(got), "n_window": len(keep), "err": err_i})
        if src.get("mode") == "score" and keep:
            arts.extend(keep)
            report["ok"] += 1
        elif err_i and not src.get("soft"):
            report["fail"] += 1
        elif err_i:
            # 备用源（soft）：拉不到只记状态，不计入失败，免得「源正常 N/M」被一条外网墙拉下来
            report.setdefault("soft_fail", []).append(src.get("jur"))
        time.sleep(1)
    report["official"] = status

    # 同一条稿子会被多条查询同时捞到，按 url 去重再进筛。
    # 官方源与 Google News 撞同一条时保留官方那条——它带 official_hint，
    # 过闸时会拿到 1.2 的官方背书权重，扔掉就白丢了。
    seen, order, uniq = set(), {}, []
    for a in arts:
        u = a.get("url") or ""
        if not u:
            continue
        if u in seen:
            if a.get("official_hint"):
                uniq[order[u]] = a
            continue
        seen.add(u)
        order[u] = len(uniq)
        uniq.append(a)
    if verbose:
        print("抓取去重：%d → %d 篇（含官方源 %d 篇）" % (
            len(arts), len(uniq), sum(1 for a in uniq if a.get("official_hint"))))
    return uniq, report


# ---------------------------------------------------------------- 主流程

def build(rules, names, raw_arts, today):
    """把抓回来的稿子筛成事件簇，再算成每个关境的六维增量。"""
    opts = rules["meta"]["scoring"]
    packs = rules["industry_packs"]
    idx, short = build_country_index(names)
    name_of = {c: v.get("cn") for c, v in names.items()}

    seen = load_json(DATA / "news_seen.json", {}) or {}
    seen_urls = seen.get("urls") or {}
    seen_events = seen.get("events") or {}
    kept, dropped = [], []

    for a in raw_arts:
        art = norm_article(a)
        if art is None:
            continue
        # 时效闸：发布超过 NEWS_MAX_AGE_DAYS 天的稿子不进库。
        # 不设这道闸，「今天的新闻」里会挂着 2024 年的旧稿，而当天的稿子一条都不见（实测）。
        if (now_cst() - art["dt"]).days > NEWS_MAX_AGE_DAYS:
            dropped.append({"uid": art["uid"],
                            "why": "超过 %d 天的旧稿(%s)" % (NEWS_MAX_AGE_DAYS, art["day"]),
                            "title": art["title"][:60]})
            continue
        # 官方源自带的两个字段：法域提示（公报即该法域的事）与摘要正文
        # （公报标题常只有一个法令编号，真正能匹配的词在摘要里）
        art["hint_codes"] = a.get("hint_codes") or []
        art["official_hint"] = bool(a.get("official_hint"))
        art["extra"] = a.get("extra") or ""
        if art["uid"] in seen_urls:
            dropped.append({"uid": art["uid"], "why": "已收录过", "title": art["title"][:60]})
            continue
        # Google News 的链接是加密串，路径里全是随机字母，拿去跟词库匹配会撞出假命中；
        # 只有真实媒体域名才把路径当正文参匹配。
        path_txt = ""
        if "news.google.com" not in (art["domain"] or ""):
            path_txt = urlparse(art["url"]).path.replace("/", " ").replace("-", " ")
        low = (art["title"] + " " + path_txt + " " + art["extra"]).lower()
        if not industry_any(low, packs):
            dropped.append({"uid": art["uid"], "why": "G1 无产业共现", "title": art["title"][:60]})
            continue
        bad = g4_reason(low, rules)
        if bad:
            dropped.append({"uid": art["uid"], "why": "G4 " + bad, "title": art["title"][:60]})
            continue
        fams = match_families(low, rules)
        # 缩写型关键词的大小写闸：标题/摘要里必须出现全大写写法，避免 reach→REACH 之类的词义误判。
        if fams:
            _raw_txt = art["title"] + " " + art["extra"]
            fams = [(f, tg) for f, tg in fams
                    if tg.lower() not in ACRONYM_TRIGGERS or tg.upper() in _raw_txt]
        if not fams:
            dropped.append({"uid": art["uid"], "why": "无事件族命中", "title": art["title"][:60]})
            continue
        tone_w, tone_note = tone_weight(low)
        hg_w, hg_notes = hedge_weight(low, rules)
        codes = set(detect_countries(art["title"], idx, short) or [])
        # 官方源补上自报法域：一份阿曼苏丹谕令不必在标题里再写"阿曼"才算阿曼的事
        for c in art["hint_codes"]:
            if c in names:
                codes.add(c)
        # 报道国不等于事件发生国：只用来判"有没有跨国交叉"，不并进事件涉及国，
        # 否则同一事件会因为两国媒体各报一遍而被拆成两个单源簇、永远过不了闸
        sc_code = find_code_by_name(art["source_country"], names)
        if sc_code is None and art["hint_codes"]:
            sc_code = art["hint_codes"][0]
        art.update({
            "families": [{"id": f["id"], "dim": f["dim"], "direction": f["direction"],
                          "strength": f["strength"], "type": f["event_type"], "name": f["name_cn"],
                          # 命中词：前端把这条当成"关键词标签"展示，用户据此一眼看出是
                          # 哪个词把这条新闻判成本族事件（可追溯，不写推断出来的结论）
                          "kw": [trig]}
                         for f, trig in fams],
            "codes": codes,
            "source_code": sc_code,
            "tone_w": tone_w, "tone_note": tone_note,
            "hedge_w": hg_w, "hedge_note": ";".join(hg_notes),
            "official": is_official(art["domain"], art["source_country"]) or art["official_hint"],
        })
        kept.append(art)

    # 事件簇：族 + 日 + 涉及国集合
    clusters = {}
    for art in kept:
        for fam in art["families"]:
            k = cluster_key(fam["id"], art["day"], art["codes"])
            cl = clusters.setdefault(k, {
                "key": k, "family": fam, "day": art["day"],
                "codes": set(art["codes"]), "domains": set(), "source_countries": set(),
                "arts": [], "tone_w": 0.0, "hedge_w": 0.0, "official": False,
                "kws": set(),
            })
            cl["domains"].add(art["domain"])
            for fd in art["families"]:
                if fd["id"] == fam["id"]:
                    cl["kws"].update(fd.get("kw") or [])
            if art["source_country"]:
                cl["source_countries"].add(art["source_country"])
            cl["arts"].append(art)
            cl["tone_w"] = max(cl["tone_w"], art["tone_w"])
            cl["hedge_w"] = max(cl["hedge_w"], art["hedge_w"])
            cl["official"] = cl["official"] or art["official"]

    events, observe = [], []
    for k, cl in clusters.items():
        # 多源计数要把"这个事件此前各趟已经收录过的域"一起算进来：
        # 第一趟只抓到 A 家（单源），第二趟抓到 B 家时，若只看本趟域集合永远是单源，
        # 两家媒体合报同一事件却永远过不了交叉闸。
        hist = seen_events.get(k) or {}
        if isinstance(hist, str):
            hist = {}
        doms = set(cl["domains"]) | set(hist.get("domains") or [])
        n_dom = len(doms)
        n_cty = len(cl["source_countries"])
        if cl["official"]:
            weight, gate = opts["weights"]["official_source"], "官方源背书"
        # 多源交叉以"独立根域"为准：Google News RSS 不返回媒体所属国家，
        # 同一事件被路透、CNBC、第一财经各报一遍时国码都是查询国，按国家判会全部沦成单源。
        # 两家以上独立媒体同报一个事件，本身就是新闻学的交叉验证标准。
        elif n_dom >= 2:
            weight, gate = opts["weights"]["multi_country"], "%d 源交叉（%d 国）" % (n_dom, n_cty)
        elif any(any(t in d for t in TRUSTED_SOURCES) for d in doms):
            hit = sorted(d for d in doms if any(t in d for t in TRUSTED_SOURCES))
            weight, gate = TRUSTED_WEIGHT, "主流媒体单源 %s" % (hit[0] if hit else "")
        else:
            weight, gate = opts["weights"]["single_source"], "单源，仅入观察池"
        # 单源簇也先把"见过哪些域"记下来，但不写 last（不能启动冷却）。
        # 下一趟第二家独立媒体进来时，域集合累加到 2 就能过交叉闸；
        # 若这里不记，同一事件永远停在单源，观察池只进不出。
        if weight <= 0:
            rec0 = seen_events.get(k) or {}
            if isinstance(rec0, str):
                rec0 = {}
            seen_events[k] = {"first": rec0.get("first") or day_str(today),
                              "domains": sorted(doms)[:25]}

        first = cl["arts"][0]
        fam = cl["family"]
        age = (today - datetime.strptime(cl["day"], "%Y.%m.%d").replace(tzinfo=CST)).days
        dec = decay_factor(fam["type"], max(0, age), opts)
        pts = score_family(fam, weight, cl["tone_w"], cl["hedge_w"], opts)
        ev = {
            "day": cl["day"],
            "family": fam["id"],
            "family_name": fam["name"],
            "dim": fam["dim"],
            "direction": fam["direction"],
            "strength": fam["strength"],
            "event_type": fam["type"],
            "points": pts,
            "decay": round(dec, 3),
            "weight": weight,
            # 语调与措辞减权也落盘：前端要把「+7 分」拆成算式给用户看，
            # 只写一个结果分，读者没法判断这 7 分是怎么来的。
            "tone_w": round(cl["tone_w"], 3),
            "hedge_w": round(cl["hedge_w"], 3),
            "gate": gate,
            "verified": weight > 0,
            "n_domains": n_dom,
            "n_countries": n_cty,
            "domains": sorted(doms)[:25],
            "source_countries": sorted(cl["source_countries"]),
            "countries": sorted(cl["codes"]),
            "title": first["title"][:160],
            "url": first["url"],
            "domain": first["domain"],
            "lang": first["lang"],
            "n_articles": len(cl["arts"]),
            "links": [{"title": a["title"][:120], "url": a["url"], "domain": a["domain"]}
                      for a in cl["arts"][:5]],
            "tags": [fam["name"], fam["dim"]],
            "kw": sorted(cl.get("kws") or [])[:4],
            "note": "; ".join([x for x in (first["tone_note"], first["hedge_note"]) if x]),
        }
        (events if ev["verified"] else observe).append(ev)

    # 冷却：同族同国 7 天内只计一次。
    # 同时记 first（首次进库日）与 last（最近一次计入的事件日）：
    # 同一天跑四趟，第一趟把事件收进库里，后面几趟不能重复算"今日新增"。
    ordered = sorted(events, key=lambda e: e["day"])
    cooled = []
    for e in ordered:
        k = "%s|%s" % (e["family"], ",".join(e["countries"]) or "GLOBAL")
        rec = seen_events.get(k)
        if isinstance(rec, str):
            rec = {"first": rec, "last": rec}
        last = (rec or {}).get("last")
        if last:
            gap = (datetime.strptime(e["day"], "%Y.%m.%d") -
                   datetime.strptime(last, "%Y.%m.%d")).days
            if gap < opts["cooldown_same_event_days"]:
                e["verified"] = False
                e["gate"] = "同事件冷却（%d 天内已计过）" % gap
                observe.append(e)
                continue
        e["first_seen"] = (rec or {}).get("first") or day_str(today)
        seen_events[k] = {"first": e["first_seen"], "last": e["day"],
                          "domains": e.get("domains") or []}
        cooled.append(e)

    # 合并上次已入库事件。
    # 每天跑四趟，第一趟把这批稿子收进 seen 之后，后面几趟抓到的还是同一批稿子、
    # 全部被判"已收录过"丢掉，如果只看本次抓取，分数会被清零。
    # 所以新闻增量按 45 天窗口累积：上次的事件 + 本次新过闸的事件，一起重新衰减、重新封顶。
    prev = load_json(DATA / "news_delta.json", {}) or {}
    prev_ev = {}
    for e0 in (prev.get("events") or []):
        if not e0.get("verified"):
            continue
        # 词库收紧后回扫历史事件：缩写型关键词（REACH/RoHS/WEEE）必须原样大写出现在标题里，
        # 否则就是旧误判（"fear Nicaragua's reach"），直接清掉，别让它再挂 45 天参与打分。
        _kws = [k for k in (e0.get("kw") or []) if str(k).lower() in ACRONYM_TRIGGERS]
        if _kws and not any(str(k).upper() in (e0.get("title") or "") for k in _kws):
            continue
        prev_ev["%s|%s|%s" % (e0["family"], ",".join(e0.get("countries") or []) or "GLOBAL", e0["day"])] = e0
    merged = list(prev_ev.values())
    for e in cooled:
        k2 = "%s|%s|%s" % (e["family"], ",".join(e.get("countries") or []) or "GLOBAL", e["day"])
        if k2 in prev_ev:
            continue
        merged.append(e)

    # 打分：按国家 × 维度
    # 每个事件先算它对每个关境的原始贡献（points × 国家系数 × 衰减）；
    # 当天新进库的事件若让某国某维合计超过 ±5，就按比例缩到 ±5，
    # 把缩放后的每国每维值写回事件的 credit，之后每天按"今日衰减 / 入账日衰减"回落。
    # 这样首日封顶 5 分、之后单调下降，不会出现"当天没新闻分数反而比昨天高"。
    cap5 = opts["clamp_dim_country_day"]
    cap12 = opts["clamp_dim_country_30d"]
    day_t = day_str(today)

    def contributions(ev):
        """一个事件对各关境的贡献：涉及国 1.0；体系性维度再按 0.3 外溢到其余关境。"""
        age = max(0, (today - datetime.strptime(ev["day"], "%Y.%m.%d").replace(tzinfo=CST)).days)
        dec = decay_factor(ev["event_type"], age, opts)
        if dec <= 0:
            return {}, 0.0
        base = ev["points"] * dec
        codes = ev.get("countries") or []
        per = {}
        for code in codes:
            cn = name_of.get(code)
            if cn:
                per.setdefault(cn, {}).setdefault(ev["dim"], 0.0)
                per[cn][ev["dim"]] += base
        if ev["dim"] in GLOBAL_DIMS:
            sp = base * GLOBAL_SPILL
            for code, cn in name_of.items():
                if not cn or code in codes:
                    continue
                per.setdefault(cn, {}).setdefault(ev["dim"], 0.0)
                per[cn][ev["dim"]] += sp
        return per, dec

    fresh = [e for e in merged if (e.get("first_seen") or e["day"]) == day_t]
    raw_tmp, hold = {}, {}
    for e in fresh:
        per, dec = contributions(e)
        hold[id(e)] = (per, dec)
        for cn, dd in per.items():
            for d, v in dd.items():
                raw_tmp.setdefault(cn, {}).setdefault(d, 0.0)
                raw_tmp[cn][d] += v

    scale = {}
    for cn, dd in raw_tmp.items():
        for d, v in dd.items():
            scale[(cn, d)] = (cap5 / abs(v)) if abs(v) > cap5 else 1.0

    for e in fresh:
        per, dec = hold.get(id(e), ({}, 0.0))
        credit = {}
        for cn, dd in per.items():
            for d, v in dd.items():
                credit.setdefault(cn, {})[d] = round(v * scale[(cn, d)], 4)
        e["credit"] = credit
        e["credit_day"] = day_t
        e["credit_decay"] = round(dec, 6)
        e["capped"] = bool(per) and any(scale[(cn, d)] < 1.0 for cn, dd in per.items() for d in dd)

    acc, today_acc = {}, {}
    for e in merged:
        age = max(0, (today - datetime.strptime(e["day"], "%Y.%m.%d").replace(tzinfo=CST)).days)
        dec_now = decay_factor(e["event_type"], age, opts)
        if dec_now <= 0:
            continue
        credit = e.get("credit")
        if credit:
            cd = e.get("credit_decay") or dec_now
            ratio = dec_now / cd
            per = {cn: {d: v * ratio for d, v in dd.items()} for cn, dd in credit.items()}
        else:
            per, _ = contributions(e)
        for cn, dd in per.items():
            for d, v in dd.items():
                acc.setdefault(cn, {}).setdefault(d, 0.0)
                acc[cn][d] += v
                if (e.get("first_seen") or e["day"]) == day_t:
                    today_acc.setdefault(cn, {}).setdefault(d, 0.0)
                    today_acc[cn][d] += v

    by_country, today_by_country = {}, {}
    for cn, dims in acc.items():
        r = {d: round(clamp(v, -cap12, cap12), 2) for d, v in dims.items() if round(v, 2) != 0}
        if r:
            by_country[cn] = r
    for cn, dims in today_acc.items():
        r = {d: round(clamp(v, -cap5, cap5), 2) for d, v in dims.items() if round(v, 2) != 0}
        if r:
            today_by_country[cn] = r

    # 裁掉过期的已收录记录，避免文件无限长
    cutoff = day_str(today - timedelta(days=45))
    seen_urls = {k: v for k, v in seen_urls.items() if v >= cutoff}
    for art in kept:
        seen_urls[art["uid"]] = art["day"]
    seen_events = {k: v for k, v in seen_events.items()
                   if not isinstance(v, str) and (v.get("last") or v.get("first") or "") >= cutoff}
    if len(seen_urls) > 8000:
        seen_urls = dict(sorted(seen_urls.items(), key=lambda kv: kv[1])[-8000:])
    write_json(DATA / "news_seen.json", {"urls": seen_urls, "events": seen_events, "updated": day_str(today)})

    return {
        "by_country": by_country,
        "today_by_country": today_by_country,
        "events": sorted(merged, key=lambda e: (e["day"], -e["strength"]), reverse=True),
        "observe": sorted(observe, key=lambda e: e["day"], reverse=True)[:120],
        "stats": {
            "raw": len(raw_arts), "kept": len(kept), "dropped": len(dropped),
            "clusters": len(clusters), "verified": len(merged), "observe": len(observe),
            "countries": len(by_country),
            "new_verified": len(cooled),
        },
        "dropped_sample": dropped[:30],
    }


def parse_day(s):
    """事件日解析：库里的事件日用 2027.01.01 这种写法，GDELT 原始是 20231215T123000Z。

    之前只认 GDELT 格式，2027.01.01 一律解析成 None，导致「近 7 日窗口」永远是 0 条，
    首页本周新增显示 0、新闻列表退回「最近 10 条」。两种写法都要认。
    """
    s = (s or "").strip()
    for fmt in ("%Y.%m.%d", "%Y-%m-%d", "%Y/%m/%d"):
        try:
            return datetime.strptime(s[:10], fmt).replace(tzinfo=CST)
        except ValueError:
            continue
    return parse_seendate(s)


def news_total(events):
    """自建库起累计入库条数（单调递增，只增不减）。

    为什么不直接用 len(events)：news_delta.json 为了不让仓库每天多几百 KB，
    只留最近 300 条事件，累积到 300 以后 len(events) 就冻住了，首页「累计」
    会停在 300 不动。所以另存一份 data/news_total.json，按事件 uid 去重计数，
    同一条稿子跨天重复入库也不会被重复计入。
    """
    p = DATA / "news_total.json"
    st = load_json(p, {}) or {}
    counted = st.get("uids") if isinstance(st.get("uids"), dict) else {}
    add = 0
    for e in events:
        u = str(e.get("uid") or "") or str(e.get("url") or "")[:160]
        if not u or u in counted:
            continue
        counted[u] = str(e.get("first_seen") or e.get("day") or "")
        add += 1
    total = int(st.get("total") or 0) + add
    write_json(p, {"total": total, "uids": counted, "updated": day_str(now_cst())})
    return total


def build_news_today(events, cap=40):
    """从事件表里挑出「近 7 日发布的已核实事件」，供 changes.news 上屏。

    抽成公共函数的理由：这份列表是快照的一部分，publish 每次重建 snapshot 也要写一遍
    （否则「最新异动」的新闻行会被日更的发布段整段冲掉，只剩法条），两处必须同一口径。
    """
    now = now_cst()

    def _fresh(e, days=NEWS_MAX_AGE_DAYS):
        d = parse_day(str(e.get("day") or ""))
        return d is not None and (now - d).days <= days

    pool = [e for e in events if _fresh(e)]
    if not pool:            # 近 7 日一条都没有：先放宽到 30 天，仍空再取最近的，绝不让首页摆 0
        pool = [e for e in events if _fresh(e, 30)]
    if not pool:
        pool = sorted(events, key=lambda e: str(e.get("day") or ""), reverse=True)[:10]
    out = [{
        "title": e["title"], "url": e["url"], "domain": e["domain"],
        "family": e["family"], "family_name": e["family_name"],
        "dim": e["dim"], "direction": e["direction"], "points": e["points"],
        "day": e["day"], "tags": e["tags"], "countries": e["countries"],
        "kw": e.get("kw") or [],
        # 算式四要素：强度档、源权重、语调、措辞；前端据此把分值拆开显示
        "strength": e.get("strength"), "weight": e.get("weight"),
        "decay": e.get("decay"), "tone_w": e.get("tone_w"), "hedge_w": e.get("hedge_w"),
        "n_domains": e["n_domains"], "n_countries": e["n_countries"],
        "gate": e["gate"], "verified": e["verified"],
    } for e in pool]
    # 入库即按事件日倒序（同日再按分值降序）：页面左列的时间与数组顺序必须同源，
    # 否则会出现「12.29 排在 12.28 下面」。前端也会再排一次，但数据本身就要是排好的。
    out.sort(key=lambda e: (str(e.get("day") or ""), abs(float(e.get("points") or 0))), reverse=True)
    return out[:cap]


def apply_to_snapshot(by_country, today_by_country, events, stats):
    """把新闻增量叠到快照的六维上，法条分单独留痕，可整段回退。"""
    p = DATA / "snapshot.json"
    snap = load_json(p)
    if not snap:
        return {"applied": 0, "why": "没有 snapshot.json"}
    cfg = load_json(DATA / "scoring_config.json", {}) or {}
    w = cfg.get("weights") or {"D1": 0.18, "D2": 0.14, "D3": 0.24, "D4": 0.1, "D5": 0.16, "D6": 0.18}
    home_index = (snap.get("index") or {}).get("home_index")
    home_mix = (snap.get("index") or {}).get("home_mix") or 0.15
    # 国别增量以「事件表按事件日回算」为准，与 publish 里那道叠加同一口径；
    # news_delta.json 的 by_country 只作诊断留存。以前这里吃 by_country，
    # 抓新闻那趟与发布那趟的封顶参数一旦不同，同一天就会叠出两套数。
    import news_overlay
    _opts = ((load_json(DATA / "news_rules.json", {}) or {}).get("meta") or {}).get("scoring") or {}
    _raw = load_json(DATA / "news_country_names.json", {}) or {}
    _names = {k: (v.get("cn") if isinstance(v, dict) else v) for k, v in _raw.items()}
    deltas = news_overlay.deltas_replay(events, now_cst(), _opts, _names)
    changed = 0
    for row in snap.get("countries", []):
        name = row.get("country")
        law = row.get("law_dims") or row.get("dims") or {}
        nd = deltas.get(name) or {}
        nd = {k: round(float(v), 2) for k, v in nd.items() if abs(float(v)) >= 0.005}
        row["law_dims"] = {k: law.get(k) for k in DIMS} if isinstance(law, dict) else law
        row["news_delta"] = nd
        row["news_today"] = today_by_country.get(name) or {}
        if not nd:
            continue
        dims = {}
        for d in DIMS:
            base = (law or {}).get(d)
            if base is None:
                dims[d] = None
                continue
            dims[d] = round(clamp(base + nd.get(d, 0.0), 0, 100), 1)
        if any(nd.get(d) for d in DIMS):
            changed += 1
        row["dims"] = dims
        if all(dims.get(d) is not None for d in DIMS):
            dest = round(sum(w[d] * dims[d] for d in DIMS), 1)
            row["score_dest"] = dest
            if name == "中国" or home_index is None:
                row["score"] = dest
            else:
                row["score"] = round((1 - home_mix) * dest + home_mix * home_index, 1)

    # 前端只读 changes.news：取「近 7 日发布的已核实事件」。
    # 早先按 first_seen == today 取，抓到的是"今天才被发现的稿子"，稿子本身可能是 2024 年的，
    # 结果首页「新闻」里当天一条也没有、旧闻倒挂了一屏（2027-01-01 用户反馈后改）。
    ch = snap.setdefault("changes", {})
    today = day_str(now_cst())
    news_today = build_news_today(events)
    ch["news"] = news_today
    ch["news_as_of"] = today
    scored = [r["score"] for r in snap.get("countries", []) if r.get("score") is not None]
    if scored:
        snap.setdefault("index", {})["global"] = round(sum(scored) / len(scored), 1)
    _now = now_cst()

    def _fresh(e, days=NEWS_MAX_AGE_DAYS):
        d = parse_day(str(e.get("day") or ""))
        return d is not None and (_now - d).days <= days

    snap.setdefault("meta", {})["news"] = {
        "events_total": news_total(events),
        "events_today": len(news_today),
        # 首页「本周新增」读这个：近 7 日窗口内的事件数。按库里全量 events 数，
        # 不受前端列表 40 条截断影响；首页主数字用 events_total（累计），角标用 events_7d（增量）。
        "events_7d": len([e for e in events if _fresh(e, NEWS_MAX_AGE_DAYS)]),
        "countries_moved": changed,
        "sources": stats.get("clusters"),
        # 与 publish 的 news_overlay 同一口径：标上本快照已叠过新闻，
        # 谁读 meta.news 都能看出「今天是叠过的」，不会再把这一版当成未叠加。
        "overlay": (snap.get("meta") or {}).get("snapshot") or today,
    }
    # 页面右上角「抓取 MM.DD HH:MM」读的就是这个字段。新闻叠加完必须刷新它，
    # 否则分数已经变了、时间还停在法条那趟，用户会以为没更新。
    snap["meta"]["generated_at"] = now_cst().strftime("%Y-%m-%dT%H:%M:%S%z")
    write_json(p, snap)
    # 首屏不读 snapshot.json，读的是 data/boot.json（publish.py 的裁剪版）。
    # 只写 snapshot 不重建 boot，页面就一直显示上一次 publish 时的分数与零条新闻。
    sync_boot(snap)
    return {"applied": changed, "news_today": len(news_today)}


def sync_boot(snap):
    """把新快照的关键段同步进 data/boot.json，供首屏直读。"""
    fp = DATA / "boot.json"
    boot = load_json(fp, {}) or {}
    if not boot:
        return False
    s0 = boot.setdefault("snap", {})
    for k in ("index", "changes", "meta", "countries", "pending", "enterprise"):
        if k in snap:
            s0[k] = snap[k]
    boot["nw"] = (snap.get("changes") or {}).get("news") or []
    write_json(fp, boot)
    return True


def refresh_kpi_history():
    """新闻这趟改的是累计新闻数与分数，KPI 历史必须同时重算，
    否则首页紫色/黄色卡片的迷你折线要等到下一次法条日更才动。"""
    try:
        import build_kpi
    except Exception:
        try:
            from . import build_kpi  # 以包方式被导入时
        except Exception:
            return False
    try:
        build_kpi.main()
        return True
    except Exception:
        return False


def sync_hist():
    """首页首屏读 boot.json 里的 hist（不是 data/kpi_history.json），
    重算完必须同步进去，否则折线要等下一次 publish 才更新。"""
    try:
        fp = DATA / "boot.json"
        boot = load_json(fp, {}) or {}
        hist = load_json(DATA / "kpi_history.json", {}) or {}
        if not boot or not hist.get("points"):
            return False
        boot["hist"] = hist
        write_json(fp, boot)
        return True
    except Exception:
        return False


def _run(argv=None):
    argv = argv or sys.argv[1:]
    today = now_cst()
    t0 = time.time()
    rules = load_json(DATA / "news_rules.json")
    if not rules:
        print("没有 data/news_rules.json，新闻段跳过（法条主链路不受影响）")
        return 0
    names = load_json(DATA / "news_country_names.json", {}) or {}

    sample = None
    for i, a in enumerate(argv):
        if a == "--offline" and i + 1 < len(argv):
            sample = argv[i + 1]
    probe = "--probe" in argv
    # --dry：只跑抓取与筛选，打印结果，不写 news_delta / snapshot / boot。
    # 调规则、验新源时用它，避免把半成品分数推到线上。
    dry = "--dry" in argv

    if probe:
        import requests
        sess = requests.Session()
        arts, err = fetch_query(sess, QUERIES[0][1], timespan="2d", maxrecords=5, verbose=True)
        print("探针结果：%d 条，err=%s" % (len(arts), err))
        for x in arts[:5]:
            print("  ", x.get("seendate"), x.get("sourcecountry"), x.get("domain"), (x.get("title") or "")[:70])
        return 0

    raw, report = collect(rules, names, sample_dir=sample)
    print("抓取：%s，成功查询 %d 条、失败 %d 条，共 %d 篇" % (
        report["mode"], report["ok"], report["fail"], len(raw)))
    for q in report["queries"]:
        if q.get("err"):
            print("  失败 %-10s %s" % (q.get("label"), q["err"]))
    off = report.get("official") or []
    if off:
        ok_n = sum(1 for s in off if s.get("n_window"))
        print("官方源：%d 个在册，%d 个本轮有条目（21 天窗口）" % (len(off), ok_n))
        for s in off:
            if s.get("err"):
                print("  源 %-3s %-26s %s" % (s.get("jur"), (s.get("org") or "")[:26], s["err"]))
        # 每次跑都把官方源状态落盘，前端「数据与方法」页与日更自检都读它
        if not dry:
            write_json(DATA / "news_sources_status.json", {
                "checked_at": today.strftime("%Y-%m-%dT%H:%M:%S%z"),
                "window_days": OFFICIAL_WINDOW_DAYS,
                "sources": off,
            })

    if not raw:
        print("这一趟一篇都没抓到（多半是接口限流），沿用上次新闻增量，不改分")
        prev = load_json(DATA / "news_delta.json", {}) or {}
        prev.setdefault("meta", {})["stale"] = True
        prev["meta"]["checked_at"] = today.strftime("%Y-%m-%dT%H:%M:%S%z")
        write_json(DATA / "news_delta.json", prev)
        return 0

    res = build(rules, names, raw, today)
    out = {
        "meta": {
            "day": day_str(today),
            "generated_at": today.strftime("%Y-%m-%dT%H:%M:%S%z"),
            "mode": report["mode"],
            "rules_version": (rules.get("meta") or {}).get("version"),
            "scoring": (rules.get("meta") or {}).get("scoring"),
            "queries_ok": report["ok"], "queries_fail": report["fail"],
            "stale": False,
            "note": "dims = law_dims + news_delta；news_delta 单独存本文件，可整段回退",
        },
        "stats": res["stats"],
        "by_country": res["by_country"],
        "today_by_country": res["today_by_country"],
        "events": res["events"][:300],
        "observe": res["observe"],
        "dropped_sample": res["dropped_sample"],
    }
    if dry:
        got = {}
    else:
        write_json(DATA / "news_delta.json", out)
        got = apply_to_snapshot(res["by_country"], res["today_by_country"], res["events"], res["stats"])
        if got.get("applied") is not None:
            refresh_kpi_history()
            sync_hist()
    print("事件簇 %d 个，过闸 %d 个、观察池 %d 个；影响 %d 个关境，今日新事件 %d 条；用时 %.1fs%s" % (
        res["stats"]["clusters"], res["stats"]["verified"], res["stats"]["observe"],
        got.get("applied", 0), got.get("news_today", 0), time.time() - t0,
        "（--dry 未写盘）" if dry else ""))
    for e in res["events"][:8]:
        cty = ",".join(e["countries"]) or "GLOBAL"
        print("  %s %-8s %-3s %+5.1f 分  %s" % (e["day"], e["family"], cty, e["points"], e["gate"]))
    return 0


def _log(obj):
    """运行日志落盘到 data/news_run_log.json。Pages 也发布 data/，
    出事后直接打开网页上这份文件就能看原因，不用登录 Actions 读日志。"""
    try:
        write_json(DATA / "news_run_log.json", obj)
    except Exception:
        pass


def main(argv=None):
    argv = list(argv or sys.argv[1:])
    t0 = time.time()
    started = now_cst().strftime("%Y-%m-%dT%H:%M:%S%z")
    _log({"status": "running", "started_at": started})
    try:
        rc = _run(argv)
        _log({"status": "ok", "rc": rc, "started_at": started,
              "seconds": round(time.time() - t0, 1)})
        return rc
    except SystemExit:
        raise
    except Exception as e:
        tb = traceback.format_exc()
        print("新闻段抛异常，按「沿用上次增量」处理，不让整轮变红：")
        print(tb)
        try:
            prev = load_json(DATA / "news_delta.json", {}) or {}
            md = prev.setdefault("meta", {})
            md["stale"] = True
            md["checked_at"] = now_cst().strftime("%Y-%m-%dT%H:%M:%S%z")
            md["error"] = "%s: %s" % (type(e).__name__, e)
            write_json(DATA / "news_delta.json", prev)
        except Exception:
            pass
        _log({"status": "error", "error": "%s: %s" % (type(e).__name__, e),
              "traceback": tb, "started_at": started,
              "seconds": round(time.time() - t0, 1)})
        if "--strict" in argv:
            raise
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
