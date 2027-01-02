# -*- coding: utf-8 -*-
"""美国联邦公报多维日更：BIS / FCC / CPSC / CBP / USTR / DOE 的公告，
按「与 3C 出海有没有关系」筛，按机构与原文证据分流到 D2–D5，
生成与 eping_rules 同构的规则（data/fedreg_rules.json）。

为什么必须另开这个源：WTO TBT/SPS 通报按定义只落 D1 贸易合规，
出口管制、供应链安全、消费者安全、清关物流这些维度的每日新规不在 ePing 里。
只抓 ePing，「最近生效」永远是清一色 D1。

口径：
- 只收与 3C 出海有直接关系的（实体清单、半导体/量子管制、电池安全标准、
  设备认证与供应链、物联网安全标签、小额免税与舱单清关、301 关税）。
- 制裁名单逐日「增列/移除个人」与 3C 无对应关系，一律不录（只留制裁处罚条例这类规则）。
- 同一天同一标题的多份文件合并成一条，标「X 等 N 件」。
- 中文标题按主题词表生成，英文原题进 title_en，通报号进 symbol。

用法：python -u pipeline/fedreg_daily.py [--from 2026-09-01] [--write]
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BASE = "https://www.federalregister.gov/api/v1/documents.json"
FIELDS = ["title", "abstract", "publication_date", "effective_on", "html_url",
          "type", "agencies", "document_number", "citation", "action"]

AGENCIES = {
    "industry-and-security-bureau": ("US", "D3", "BIS"),
    "federal-communications-commission": ("US", "D1", "FCC"),
    "consumer-product-safety-commission": ("US", "D5", "CPSC"),
    "u-s-customs-and-border-protection": ("US", "D4", "CBP"),
    "trade-representative-office-of-united-states": ("US", "D1", "USTR"),
    "energy-department": ("US", "D1", "DOE"),
    # 2026-12-30 补 DOT：49 CFR 危险品与锂电池运输属 D4 物流，此前只被 watch_fr 看到、不入库
    "transportation-department": ("US", "D4", "DOT"),
}

KW_IN = [
    "electronic", "electrical", "semiconductor", "chip", "integrated circuit",
    "battery", "lithium", "button cell", "coin battery", "power bank", "charger",
    "wireless", "radio frequency", "telecommunication", "router", "antenna",
    "device", "devices", "equipment", "consumer product", "appliance",
    "computer", "computing", "laptop", "smartphone", "handset", "tablet",
    "camera", "sensor", "circuit", "cable", "inverter", "power supply",
    "drone", "unmanned aircraft", "robot", "robotic", "display", "monitor",
    "memory", "storage", "server", "data center", "internet of things", "iot",
    "cybersecurity", "encryption", "export control", "export administration regulations",
    "entity list", "dual-use", "dual use", "section 232", "section 301",
    "tariff", "duty", "duties", "de minimis", "manifest", "clearance",
    "energy efficiency", "energy conservation", "mobility", "e-bike", "scooter",
    "critical mineral", "quantum", "advanced computing", "artificial intelligence",
]

KW_OUT = [
    "sunshine act", "privacy act", "system of records", "equal employment opportunity",
    "agency information collection", "paperwork reduction", "information collection",
    "radio broadcasting", "television broadcasting", "fm proposals", "am or fm",
    "community of license", "petition for reconsideration", "cost catalog", "rebate",
    "relay service", "closed captioning", "spectrum auction", "auction of",
    "clearinghouse", "relocation coordinator",
    "gas storage", "storage company", "transmission and storage", "pumped storage",
    "solar", "wind", "hydro", "biomass", "nuclear", "bess", "environmental impact",
    "environmental assessment", "environmental issues", "scoping", "intervention deadline",
    "staff protest", "procedural schedule",
    "crib", "play yard", "bassinet", "cradle", "baby", "infant", "bouncer", "toddler", "stroller", "toy",
    "window covering", "garage door", "mattress", "furniture", "candle", "lighter",
    "clothing", "textile", "fuel additive", "flammable liquid",
    "beef", "sugar", "syrup", "binational panel", "roster", "tariff-rate quota",
    "trade barriers", "traveler", "immigration", "fisheries", "fishery",
    "agricultural", "pharmaceutical", "vaccine", "medical", "food", "tobacco",
    "cosmetic", "pesticide", "endangered species", "wildlife", "airworthiness",
    "vessel", "rail", "pipeline", "mine safety", "workplace safety", "student",
    "school", "veteran", "tribal", "housing", "mortgage", "bankruptcy",
    "campaign finance", "patent", "trademark", "copyright",
    "ofac sanctions action",
]

# 文本证据覆盖机构默认维度（顺序敏感）
DIM_OVERRIDE = [
    ("D3", ["entity list", "export administration regulations", "export control",
            "dual-use", "dual use", "export license", "export licence",
            "export authorization", "export authorisation", "encryption",
            "cryptograph", "end-user", "end user", "re-export", "reexport",
            "semiconductor", "quantum", "advanced computing", "critical mineral",
            "polysilicon", "defense production act", "dpas", "remote access"]),
    ("D2", ["sanction", "embargo", "national security", "foreign investment",
            "supply chain", "section 232", "reciprocity", "covered list",
            "certification body", "equipment authorization", "cybersecurity",
            "internet of things", "submarine cable"]),
    ("D4", ["de minimis", "manifest", "postal", "low-value shipment", "clearance",
            "freight", "logistics", "packaging", "traceability", "maritime"]),
    ("D6", ["interest rate", "refund", "tariff adjustment", "payment", "settlement",
            "currency", "capital"]),
    ("D5", ["consumer product safety act", "substantial product hazard", "civil penalt",
            "recall", "liability", "warranty", "redress", "button cell", "coin battery",
            "lithium-ion batter", "safety standard"]),
]

# 中文主题词：长词优先，命中即用；都不中就用文种兜底
THEME = [
    ("hazardous materials", "危险品运输规则协调"),
    ("dangerous goods", "危险货物运输规则"),
    ("lithium battery", "锂电池运输规则"),
    ("entity list", "增补实体清单"),
    ("quantum", "量子与半导体管制"),
    ("polysilicon", "多晶硅进口限制"),
    ("critical mineral", "关键矿产国防优先"),
    ("defense production act", "国防生产法优先令"),
    ("remote access", "先进半导体远程访问"),
    ("syria", "叙利亚国别组调整"),
    ("mexico", "墨西哥产能过剩 301"),
    ("vietnam", "越南 301 调查延期"),
    ("shipbuilding", "海事物流造船 301"),
    ("maritime", "海事物流 301 行动"),
    ("brazil", "巴西 301 拟议行动"),
    ("cambodia", "柬埔寨 301 拟议行动"),
    ("informal entry", "邮包非正式清关"),
    ("product exclusion", "301 排除清单延期"),
    ("technology transfer", "中国 301 排除清单"),
    ("de minimis", "小额免税暂停"),
    ("postal", "邮政清关流程"),
    ("manifest", "电子出口舱单"),
    ("low-value shipment", "低值货物清关"),
    ("interest rate", "关税利息费率"),
    ("u.s. content", "美国原产成分认定"),
    ("cybersecurity labeling", "物联网网络安全标签"),
    ("internet of things", "物联网安全标签"),
    ("certification body", "通信认证机构完整性"),
    ("equipment authorization", "设备授权供应链安全"),
    ("supply chain", "通信供应链安全"),
    ("submarine cable", "海底光缆许可规则"),
    ("ultra-wideband", "超宽带设备规则"),
    ("direct-to-device", "手机直连卫星频谱"),
    ("space station", "卫星地球站接入规则"),
    ("unmanned aircraft", "无人机频谱规则"),
    ("drone", "无人机规则"),
    ("rf exposure", "射频暴露限值"),
    ("contraband wireless device", "监狱违禁无线设备"),
    ("button cell", "纽扣电池安全标准"),
    ("coin battery", "纽扣电池安全标准"),
    ("lithium-ion batter", "锂离子电池安全标准"),
    ("energy conservation standards", "能效标准"),
    ("test procedures", "能效测试程序"),
    ("civil penalt", "民事罚款上限调整"),
    ("consumer product safety act", "消费品安全法命令"),
    ("substantial product hazard", "重大产品危害清单"),
    ("sanctions penalt", "制裁处罚条例"),
    ("section 232", "232 国家安全调查"),
    ("harmonized tariff schedule", "税则表调整"),
    ("technical correction", "税则技术更正"),
    ("onshoring", "在岸生产关税调整"),
    ("section 301", "301 调查行动"),
]

RUBRIC_TEXT = ("v5.02 锚点自动折分：优惠/豁免/减免 0-20｜基准关税 20｜认证准入 45｜"
               "许可审批/出口管制 55-60｜投资审查 60｜反倾销与保障措施 70｜制裁禁运 90-100｜"
               "其他合规义务 30。同族只取最高一条；仅收官方公报原文。")

OBLIGATION_ZH = {
    "D1": "中国3C企业向美国出口相关产品时，须按该联邦公报措施承担关税、税则归类、原产地或反倾销/保障措施项下的申报与税款义务。",
    "D2": "中国3C企业进入美国市场或在美设厂时，须遵守该措施下的制裁、投资审查或供应链安全要求，必要时申报并取得批准。",
    "D3": "中国3C企业向美国出口或再出口受控物项与技术时，须按 EAR 等规定申请出口许可并履行最终用户核查。",
    "D4": "中国3C企业向美国发货时，须按 CBP 清关、舱单、低值货物或危险品运输要求提交单证并完成交付。",
    "D5": "中国3C企业在美国销售产品时，须满足 CPSC 产品安全、召回、质保或标签要求并承担相应责任。",
    "D6": "中国3C企业在美经营或跨境收付款时，须按税务、关税利息或结算规则办理申报与缴纳。",
}


def get(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 border-sight"})
            with urllib.request.urlopen(req, timeout=45) as r:
                return json.load(r)
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(2)


def fetch_agency(slug, dfrom):
    out, page = [], 1
    while page <= 5:
        q = [("per_page", "100"), ("order", "newest"), ("page", str(page)),
             ("conditions[agencies][]", slug),
             ("conditions[publication_date][gte]", dfrom)]
        q += [("fields[]", f) for f in FIELDS]
        d = get(BASE + "?" + urllib.parse.urlencode(q))
        rs = d.get("results") or []
        out += rs
        if len(rs) < 100 or len(out) >= (d.get("count") or 0):
            break
        page += 1
    return out


def txt_of(it):
    return ((it.get("title") or "") + " \n " + (it.get("abstract") or "")).lower()


KW_IN_DOE = ["energy conservation program", "energy conservation standards",
              "test procedures", "appliance", "external power supply", "battery charger",
              "electric motor", "lighting"]

# DOT 只收危险品/锂电池运输与包装规则；KW_OUT 里的 vessel/rail 等词在危险品条例里指运输方式，
# 会被误杀，所以 DOT 走独立分支，不走通用 KW_OUT。
KW_IN_DOT = ["hazardous material", "hazmat", "dangerous good", "lithium", "battery",
             "phmsa", "packaging", "un 38.3", "un38.3"]
KW_OUT_DOT = ["airworthiness", "workplace safety", "mine safety", "pipeline safety",
              "hours of service", "seat belt", "driver qualification", "motor carrier safety",
              "drug and alcohol", "commercial driver"]


def relevant(it, ag=""):
    t = txt_of(it)
    # DOE 只在「能效标准 / 测试程序」上与我们有关，其余（电力项目、环境评估）一律不收
    if ag == "DOE" and not any(k in t for k in KW_IN_DOE):
        return False, "排除：非能效标准"
    # DOT 只收危险品、锂电池运输与包装（D4）；先于通用 KW_OUT 判断，避免 vessel/rail 误杀
    if ag == "DOT":
        # 只收 Final Rule；special permits 申请/处置通知、信息收集通告、安全建议、拟议稿都不是当期义务
        if (it.get("type") or "").lower() != "rule":
            return False, "排除：非最终规则"
        for k in KW_OUT_DOT:
            if k in t:
                return False, "排除：" + k
        for k in KW_IN_DOT:
            if k in t:
                return True, "DOT " + k
        return False, "排除：非危险品/电池运输"
    for k in KW_OUT:
        if k in t:
            return False, "排除：" + k
    for k in KW_IN:
        if k in t:
            return True, k
    return False, ""


def dim_of(it, dflt, ag=""):
    # DOT 的危险品运输规则一律落 D4 物流，不被 D5「锂电池安全」覆盖规则抢走
    if ag == "DOT":
        return "D4", "DOT 危险品/危险货物运输"
    t = txt_of(it)
    for d, kws in DIM_OVERRIDE:
        for k in kws:
            if k in t:
                return d, k
    return dflt, ""


def severity_of(it):
    """v5.02 锚点驱动：先判减免（不得记高分），再判制裁、贸易救济、许可、认证。"""
    t = txt_of(it)
    if any(k in t for k in ["exclusion", "exempt", "waiver", "refund", "duty-free",
                            "product exclusion"]):
        return "exemption", 10, "优惠/豁免/减免 10"
    if any(k in t for k in ["entity list", "embargo", "sanction", "ofac"]):
        return "sanction", 90, "制裁禁运/实体清单 90"
    if any(k in t for k in ["anti-dumping", "countervailing", "safeguard",
                            "section 301", "section 232"]):
        return "tariff", 70, "反倾销/保障/301/232 措施 70"
    if any(k in t for k in ["foreign investment", "investment review", "cfius"]):
        return "license", 60, "投资审查 60"
    if any(k in t for k in [x for _, kws in DIM_OVERRIDE if _ == "D3" for x in kws]):
        return "license", 58, "出口管制/许可审批 58"
    if any(k in t for k in ["certification", "labeling", "labelling", "conformity",
                            "test procedure", "accreditation", "equipment authorization"]):
        return "cert", 45, "认证准入/合格评定 45"
    if any(k in t for k in ["tariff", "duty", "duties", "harmonized tariff"]):
        return "tariff", 20, "基准关税/税则 20"
    return "obligation", 30, "其他合规义务 30"


def kind_zh(it):
    ty = (it.get("type") or "").lower()
    act = (it.get("action") or "").lower()
    if "proposed" in ty or "proposed" in act or "proposal" in act:
        return "征求意见稿"
    if "notice" in ty or "notice" in act:
        return "公告"
    return "最终规则"


def zh_name(it, ag):
    t = txt_of(it)
    for k, zh in THEME:
        if k in t:
            return "美国 · " + zh
    return "美国 · " + ag + " " + kind_zh(it)


def main():
    argv = sys.argv[1:]
    dfrom = "2026-09-01"
    if "--from" in argv:
        dfrom = argv[argv.index("--from") + 1]
    # 日更默认写回：以前只有显式 --write 才落盘，run_all 直接调 main() 导致
    # 联邦公报每天抓了却不更新 data/fedreg_rules.json（2026-12-27 修复）
    write = "--dry" not in argv or "--write" in argv

    raw = {}
    for slug, (jur, dflt, ag) in AGENCIES.items():
        try:
            rs = fetch_agency(slug, dfrom)
        except Exception as e:
            print("  ! %-30s 抓取失败：%s" % (slug, e))
            rs = []
        raw[slug] = rs
        kept = sum(1 for it in rs if relevant(it, ag)[0])
        print("  %-46s 抓 %3d 留 %2d" % (slug, len(rs), kept))

    rows = []
    for slug, (jur, dflt, ag) in AGENCIES.items():
        for it in raw[slug]:
            ok, why = relevant(it, ag)
            if not ok:
                continue
            d, dh = dim_of(it, dflt, ag)
            action, sev, sw = severity_of(it)
            # 联邦公报会提前两天把「预定发布」的文件放上接口。日期尚未到达的条目不进时间轴，
            # 免得「最近生效」里出现 12.28 这种未来日期；到期当天管道再抓，自然补上。
            if (it.get("publication_date") or "")[:10] > time.strftime("%Y-%m-%d"):
                continue
            rows.append({
                "document_number": it.get("document_number") or "",
                "title": (it.get("title") or "").strip(),
                "abstract": re.sub(r"\s+", " ", (it.get("abstract") or "")).strip()[:600],
                "source": it.get("html_url"),
                "symbol": it.get("citation") or ("FR " + (it.get("document_number") or "")),
                "agencies": ag, "jur": jur, "dim": d, "action": action,
                "dim_basis": ("原文含 " + dh) if dh else "机构默认",
                "kind": kind_zh(it),
                "published": (it.get("publication_date") or "")[:10],
                "effective_from": (it.get("effective_on") or "")[:10],
                "severity": sev, "sev_why": sw,
            })

    # 同一天同一标题的多份文件合并成一条
    merged, order = {}, []
    for r in rows:
        k = (r["agencies"], r["title"].lower()[:70], r["published"], r["dim"])
        if k not in merged:
            merged[k] = dict(r, n_pieces=1, docs=[r["document_number"]])
            order.append(k)
        else:
            m = merged[k]
            m["n_pieces"] += 1
            m["docs"].append(r["document_number"])
            if r["severity"] > m["severity"]:
                m["severity"] = r["severity"]
                m["sev_why"] = r["sev_why"]
                m["action"] = r["action"]

    # family 对齐库内：同一部法必须复用 rules_meta 的 source_family
    meta_fams = set()
    meta_p = os.path.join(ROOT, "data", "rules_meta.json")
    if os.path.exists(meta_p):
        try:
            meta_fams = {r.get("source_family") or r.get("family") for r in
                         json.load(open(meta_p, encoding="utf-8")).get("rules", [])}
        except Exception:
            meta_fams = set()
    fam_hints = [("entity list", "EAR Supp.4 Part744"), ("export administration", "US-EAR-CCL"),
                 ("section 301", "USTR 301 List4A"), ("section 232", "Procl. 232"),
                 ("covered list", "FCC Covered List 2025-12-22（DA 25-1086）"),
                 ("de minimis", "US-LOWVALUE"), ("button cell", "US-CPSC-BUTTON")]
    fam_hints = [(k, v) for k, v in fam_hints if v in meta_fams]

    out = []
    for k in order:
        m = merged[k]
        name = zh_name({"title": m["title"], "abstract": m["abstract"]}, m["agencies"])
        sym = m["symbol"]
        if m["n_pieces"] > 1:
            sym = "%s 等 %d 件" % (m["symbol"], m["n_pieces"])
        uid = "FR-%s" % (m["docs"][0] if m["n_pieces"] == 1 else "P-" + m["docs"][0])
        low = (m["title"] + " " + m["abstract"]).lower()
        # 族按「一部法规一条族」细分：先认语义族（实体清单/301/232/低值货物等），
        # 认不到就用文件号建独立族。以前按「机构+维度」建族（FEDREG-US-D1），
        # 同机构同维度的十几部不同法规被算成一族、只按最高一条计分，
        # 其余条目入了库却不进分（2026-12-27 修正）。
        fam = next((v for k2, v in fam_hints if k2 in low), None)
        if not fam:
            fam = "FR-%s-%s" % (m["jur"], m["docs"][0])
        t_blob = (m["title"] + " " + m["abstract"]).lower()
        cond = any(w in t_blob for w in ("entity list", "covered list", "dual-use", "military",
                                         "nuclear", "threshold", "specified"))
        eif = m["effective_from"]
        # 拟议规则/征求意见稿不是已生效义务：单列 not-yet，交给 score 的生效日门控挡在当期计分外。
        # 以前一律标 in-force，导致「FCC Seeks Comment」「Request for Comments」这类程序文件被当成已生效计分。
        proposed = any(w in t_blob for w in (
            "proposed rule", "notice of proposed", "request for comments", "requests for comments",
            "seeks comment", "seeking comment", "advance notice", "comment period",
            "proposed determination", "public comments on"))
        if eif and eif > time.strftime("%Y-%m-%d"):
            status = "not-yet"
        elif proposed:
            status = "not-yet"
        else:
            status = "in-force"
        out.append({
            "id": uid, "uid": uid, "name": name,
            "title_en": m["title"], "symbol": sym,
            "jur": m["jur"], "dim": m["dim"], "action": m["action"],
            "severity": m["severity"],
            "family": fam,
            "obligation": OBLIGATION_ZH.get(m["dim"], ""),
            "basis": "%s｜%s｜%s｜%s｜折分依据：%s" % (
                OBLIGATION_ZH.get(m["dim"], ""), sym, m["agencies"], m["kind"], m["sev_why"]),
            "source": m["source"], "effective_from": eif,
            "date_basis": "legal" if eif else "official-page",
            "distributed": m["published"],
            "status": status,
            "role": "dest", "cond": cond,
            "source_level": "direct", "severity_rubric": RUBRIC_TEXT,
            "scope_countries": ["美国"], "area": "", "auto": True,
            "agencies": m["agencies"], "n_pieces": m["n_pieces"],
            "dim_basis": m["dim_basis"],
        })

    # 跨源去重：ePing 通报与本源常常是同一部法规的两个入口
    #（通报是通知，公报是定稿）。英文原题完全相同、发布日期相差不超过 5 天的，
    # 只保留公报这条（有生效日、维度准），给通报那条记 supersedes，各端跳过不重复显示。
    ep_path = os.path.join(ROOT, "data", "eping_rules.json")
    ep_rows = []
    if os.path.exists(ep_path):
        try:
            ep_rows = json.load(open(ep_path, encoding="utf-8")).get("rules", [])
        except Exception:
            ep_rows = []
    for r in out:
        key = re.sub(r"[^a-z0-9]+", " ", (r["title_en"] or "").lower()).strip()[:70]
        if not key:
            continue
        for e in ep_rows:
            ek = re.sub(r"[^a-z0-9]+", " ", (e.get("title_en") or "").lower()).strip()[:70]
            if ek != key:
                continue
            d1 = r["distributed"]
            d2 = str(e.get("distributed") or "")[:10]
            if d1 and d2 and abs((int(d1[:4]) - int(d2[:4])) * 372 + (int(d1[5:7]) - int(d2[5:7])) * 31) > 5:
                continue
            r["supersedes"] = e.get("id")
            break

    out.sort(key=lambda r: (r["distributed"], r["uid"]), reverse=True)
    bydim = {}
    for r in out:
        bydim[r["dim"]] = bydim.get(r["dim"], 0) + 1
    print("合计 %d 条（原始 %d 条） 维度：%s" % (len(out), len(rows), bydim))
    if write:
        p = os.path.join(ROOT, "data", "fedreg_rules.json")
        # 累积库：旧条目按 id 保留、新抓的覆盖同名 id，滚动保留 730 天。
        # 以前每次整文件重写当前抓取窗口（from 2026-09-01），条目一旦滑出窗口就从库里消失、
        # 分数跟着回退，等于旧账不留（2026-12-27 修正）。
        old = []
        if os.path.exists(p):
            try:
                old = json.load(open(p, encoding="utf-8")).get("rules", [])
            except Exception:
                old = []
        byid = {r["id"]: r for r in old if r.get("id")}
        for r in out:
            byid[r["id"]] = r
        cutoff = (datetime.now() - timedelta(days=730)).strftime("%Y-%m-%d")
        kept = [r for r in byid.values()
                if (str(r.get("effective_from") or r.get("distributed") or ""))[:10] >= cutoff]
        kept.sort(key=lambda r: ((r.get("distributed") or ""), (r.get("uid") or "")), reverse=True)
        with open(p, "w", encoding="utf-8") as f:
            json.dump({
                "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
                "from": dfrom,
                "agencies": {k: {"zh": v[2], "jur": v[0], "dim": v[1]} for k, v in AGENCIES.items()},
                "count": len(kept), "rules": kept,
            }, f, ensure_ascii=False, indent=1)
        print("已写 %s（本轮 %d 条，累积 %d 条）" % (p, len(out), len(kept)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
