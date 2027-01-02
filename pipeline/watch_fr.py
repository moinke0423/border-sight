# -*- coding: utf-8 -*-
"""每日法规监控（美国联邦公报）。

只做一件事：把最近几天在《联邦公报》上发布的、落在 3C 出海相关 CFR 篇章的最终规则
（RULE）抓下来，写成 data/fr_watch.json，供总览页「最近生效」卡顶部的今日新增条带用。

刻意不入规则库、不进算分：
  - 这些条目刚发布，是否构成平台口径的「命中规则」需要人工判定，
  - 直接入分会把规则条数和分数一起抬起来（口径变更），不在自动管道里做。
字段只留可核对的部分：标题、机构、CFR 篇章、公布日、生效日、原文链接。
"""

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "fr_watch.json"
# 首次见到登记：同一条文档在 5 天滚动窗口里会连续出现，只有首次见到当天才算「今日新增」
SEEN = ROOT / "data" / "fr_watch_seen.json"
CST = timezone(timedelta(hours=8))
API = "https://www.federalregister.gov/api/v1/documents.json"

# 与 3C 出海直接相关的 CFR 篇章：15 商务部/BIS、47 FCC、19 海关、10 能源、49 运输、16 贸易委
TITLES = ["15", "47", "19", "10", "49", "16"]

# 联邦公报里大量程序性文件，跟合规风险无关，按标题前缀剔除
NOISE = ("Airspace", "Safety Zone", "Special Local Regulation", "Drawbridge", "Security Zone",
         "Regulated Navigation Area", "Anchorage", "Air Plan Approval", "Fisheries", "Migratory")

# ── 中文标题 ──
# 页面上不放纯英文：抓取时给每条生成一个中文标题（title_cn），英文原文另起一行保留。
# 常用标题逐条校准，其余按句式套中文框；套不上的写「联邦公报新规 · 机构 · CFR」，不臆造内容。
AGENCY_CN = {
    "Energy Department": "能源部",
    "Transportation Department": "运输部",
    "Commerce Department": "商务部",
    "Federal Communications Commission": "联邦通信委员会",
    "Industry and Security Bureau": "工业与安全局",
    "Foreign Assets Control Office": "海外资产控制办公室",
    "Trade Representative Office": "贸易代表办公室",
    "Customs and Border Protection Bureau": "海关与边境保护局",
    "Federal Aviation Administration": "联邦航空管理局",
    "National Highway Traffic Safety Administration": "国家公路交通安全管理局",
}

KNOWN_CN = {
 "Passenger Equipment Safety Standards; Standards for High-Speed Trainsets": "客运设备安全标准；高速列车组标准",
 "Rescinding Regulations for Loans for Minority Business Enterprises Seeking DOE Contracts and Assistance": "撤销面向少数族裔企业的能源部合同与援助贷款法规",
 "Rescinding Regulations Related to Nondiscrimination on the Basis of Sex in Education Programs or Activities Receiving Fe": "撤销关于接受联邦资助的教育项目中性别歧视的法规",
 "Rescinding Regulations Related to Nondiscrimination in Federally Assisted Programs or Activities (General Provisions)": "撤销联邦资助项目中的反歧视法规（总则）",
 "Rescinding New Construction Requirements Related to Nondiscrimination in Federally Assisted Programs or Activities": "撤销联邦资助项目中关于新建工程的反歧视要求",
 "Qualification and Certification of Locomotive Engineers and Conductors; English Language Proficiency and Other Requireme": "机车司机与乘务员资格及认证；英语能力等要求",
 "DPAS Directive Allocation Order and Additional Requirements for Recoverable Critical Minerals and Materials; Correction": "国防优先与分配系统（DPAS）关键矿产与材料分配令；更正件",
 "Additions and Revisions to the Entity List": "实体清单新增与修订",
 "Export Administration Regulations: Combined Space Reform (CSR)": "出口管理条例：外空改革（CSR）",
}


def cn_title(title, agency, cfr):
    t = " ".join((title or "").split())
    if t in KNOWN_CN:
        return KNOWN_CN[t]
    for pre, fmt in (
        ("Rescinding Regulations Related to ", "撤销关于{}的法规"),
        ("Rescinding Regulations for Loans for ", "撤销面向{}的贷款法规"),
        ("Rescinding New Construction Requirements Related to ", "撤销{}的新建工程要求"),
        ("Rescinding ", "撤销{}相关法规"),
        ("Passenger Equipment Safety Standards", "客运设备安全标准"),
    ):
        if t.startswith(pre):
            rest = t[len(pre):].strip(" ;,")
            return fmt.format(rest[:70]) if rest else fmt.format("相关要求")
    ag = AGENCY_CN.get(agency, "美国联邦机构")
    return "联邦公报新规 · %s · %s" % (ag, cfr or "综合")


def fetch_title(title, since):
    params = [("per_page", "20"), ("order", "newest"), ("conditions[type][]", "RULE"),
              ("conditions[cfr][title]", title),
              ("conditions[publication_date][gte]", since.isoformat())]
    for f in ["title", "abstract", "agencies", "cfr_references", "publication_date",
              "effective_on", "html_url", "document_number", "type"]:
        params.append(("fields[]", f))
    r = requests.get(API, params=params, timeout=40)
    if r.status_code != 200:
        return []
    return r.json().get("results", [])


def load_seen():
    try:
        d = json.loads(SEEN.read_text(encoding="utf-8"))
        return d if isinstance(d, dict) else {}
    except Exception:
        return {}


def save_seen(hist, today):
    cut = (today - timedelta(days=120)).isoformat()
    hist = {k: v for k, v in hist.items() if str(v or "") >= cut}
    try:
        SEEN.parent.mkdir(parents=True, exist_ok=True)
        json.dump(hist, open(SEEN, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    except Exception:
        pass


def main():
    today = datetime.now(CST).date()
    since = today - timedelta(days=4)
    hist = load_seen()
    rows, seen = [], set()
    for t in TITLES:
        for doc in fetch_title(t, since):
            dn = doc.get("document_number")
            if not dn or dn in seen:
                continue
            seen.add(dn)
            title = (doc.get("title") or "").strip()
            if not title or title.startswith(NOISE):
                continue
            pub = doc.get("publication_date") or ""
            if pub > today.isoformat():
                continue  # 联邦公报会预发布未来日期的文件，未到公布日不收
            ag = doc.get("agencies") or [{}]
            agn = (ag[0].get("name") or "")[:46]
            cfr = ",".join(sorted({str(c.get("title")) + " CFR" for c in (doc.get("cfr_references") or [])}))
            tt = title[:120]
            first = hist.get(dn) or today.isoformat()
            hist[dn] = first
            rows.append({
                "document_number": dn,
                "first_seen": first,
                "title": tt,
                "title_cn": cn_title(tt, agn, cfr),
                "agency": agn,
                "cfr": cfr,
                "published": pub,
                "effective_on": doc.get("effective_on"),
                "url": doc.get("html_url"),
            })

    rows.sort(key=lambda x: (x["published"], x["title"]), reverse=True)
    rows = rows[:12]
    payload = {
        "day": today.isoformat(),
        "fetched_at": datetime.now(CST).isoformat(timespec="seconds"),
        "window_from": since.isoformat(),
        "source": "美国联邦公报 Federal Register · 最终规则（RULE）· CFR 15/47/19/10/49/16",
        "note": "仅作当日新增线索展示，未计入规则库与算分",
        "count": len(rows),
        "items": rows,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    json.dump(payload, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    save_seen(hist, today)
    print("  联邦公报新增候选 %s 条，写 %s" % (len(rows), OUT.name))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as e:  # 单源失败不该拖垮整轮
        print("  联邦公报监控跳过：%s" % e)
        sys.exit(0)
