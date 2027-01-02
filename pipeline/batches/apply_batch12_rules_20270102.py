# -*- coding: utf-8 -*-
"""第12批补源：把 GT/DO 与 B 档 95 国的 3C 技术法规并入规则库。

来源：混元第11批交付里「WTO ePing 官方原文 PDF 逐条核证」的条目
（G1_GT_DO_3C规则.json 11 条、G4_B95_3C规则直链.json 31 条），共 42 条。
落两处（与 pipeline/register_wb_rules_to_auto.py 同一套做法）：
  data/rules_meta.json  —— 法条库展示与覆盖统计；
  data/auto_rules.json  —— 每日命中与计分（静态 rules_meta 无 raw 源不会进 hits）。

口径说明（不编造）：
- 生效日一律留空：这些条目只有 WTO 通报日，通报日不等于施行日，写了会污染「即将施行」；
- status 记 in-force：与 eping 通报条目的既有处理一致，并在 date_basis 标 notification-only；
- severity 按与 eping 相同的折分规则现算（通报期 30 起，认证/能效/电池/限值各 +10，封顶 70），
  折分过程写进 severity_rubric，可复核。
用法：python pipeline/apply_batch12_rules_20270102.py [--write]
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "data"
SRC = Path(r"C:\Users\Morse\Desktop\00研究生\00研一上课程\大数据分析\workbuddy帮做的\第11批_48国RSS与零资料补齐_2027-01-02")
CN = {}

# 标题里的产品词 → 中文短名（只做逐词对译，不添事实）
PROD = [
    ("refrigerador|congelador|refrigerat|freezer", "冰箱冷柜"),
    ("acondicionador|aire acondicionado|air conditioner", "空调"),
    ("lámpara|lamp|lighting|iluminaci", "灯具照明"),
    ("bater|accumulator|acumulador|litio|lithium", "电池"),
    ("switch|interruptor", "开关"),
    ("medidor|meter|medida de la energía|watt-hour", "电能计量"),
    ("wiring|cableado", "电气布线"),
    ("waste electrical|weee|electronic equipment waste", "电子废弃物"),
    ("radio equipment|radioeléctric|equipo radio", "无线电设备"),
    ("mobile terminal|terminales móviles|homologación", "电信终端与型式认可"),
    ("label|etiquetad", "能效标签"),
    ("energy efficiency|eficiencia energética|energy efficient", "能效"),
    ("electrical appliance|electrodoméstic|household and similar electrical", "家用电器"),
    ("electrical equipment|productos eléctricos|material eléctrico", "电气产品"),
]
BAN = re.compile(r"elimination|phase out|prohib|禁用|淘汰|禁止", re.I)
CERT = re.compile(r"certific|certif|conformity|homologa|acredit|型式批准|合格评定|注册", re.I)
HARD = re.compile(r"energy efficiency|eficiencia energética|batter|bater|litio|lithium|radio|"
                  r"electromagn|emc|limit|限值|máximo|maximum|eficiencia|medidor|meter", re.I)


def short_name(title):
    low = title.lower()
    for pat, zh in PROD:
        if re.search(pat, low):
            return zh
    return "电气产品技术法规"


def trim(s, n=150):
    s = re.sub(r"\s+", " ", (s or "")).strip()
    return s if len(s) <= n else s[:n].rstrip() + "…"


def build(rec, src_name):
    title = trim(rec["name"], 400)
    jur = rec["jur"]
    country = rec["country"]
    CN[jur] = country
    dim = "D1"   # TBT 技术法规一律落「D1 贸易合规」；通报原件里的 D2(电工配套) 是配套标注，不是地缘维度
    sev = 30
    notes = ["通报期 30"]
    if CERT.search(title):
        sev += 10
        notes.append("合格评定/认证 +10")
    if HARD.search(title):
        sev += 10
        notes.append("能效/电池/无线电/限值 +10")
    if BAN.search(title):
        sev += 10
        notes.append("含禁止或淘汰 +10")
    sev = min(sev, 70)
    act = "ban" if BAN.search(title) else "tech_reg"
    sym = rec.get("symbol") or rec.get("rule_id")
    label = "%s · %s（%s）" % (country, short_name(title), sym)
    oblig = ("中国 3C 企业向%s出口该法规覆盖的电气产品时，须满足其%s要求（%s），"
             "并按当地合格评定程序办理准入与型式认可。" % (country, short_name(title), sym))
    ev = (rec.get("evidence_quote") or rec.get("note") or "").strip()
    basis = "%s｜%s｜%s｜折分依据：%s" % (oblig, sym, trim(title, 200), "、".join(notes))
    if ev:
        basis += "｜原文证据：%s" % trim(ev, 180)
    return {
        "id": rec["rule_id"],
        "name": label,
        "title_orig": title,
        "jur": jur,
        "country": country,
        "dim": dim,
        "action": act,
        "severity": sev,
        "severity_rubric": "通报期 30；合格评定 +10；能效/电池/无线电/限值 +10；含禁止或淘汰 +10；封顶 70（与 eping 同规则）",
        "source_family": "WTO ePing %s" % sym,
        "family": "EPING-%s-D1" % jur,
        "symbol": sym,
        "review_days": 90,
        "basis": basis,
        "obligation": oblig,
        "source": rec.get("official_url") or "",
        "effective_from": "",
        "distributed": rec.get("date") or "",
        "published": rec.get("date") or "",
        "date_basis": "notification-only",
        "status": "in-force",
        "role": "dest",
        "source_level": "direct",
        "verified_at": "2027-01-02",
        "note": "第12批补源（%s）；原文 PDF 正文核证，未见施行日，日历不纳入待生效" % src_name,
    }


def main():
    write = "--write" in sys.argv
    a = json.loads((SRC / "G1_GT_DO_3C规则.json").read_text(encoding="utf-8"))
    b = json.loads((SRC / "G4_B95_3C规则直链.json").read_text(encoding="utf-8"))
    recs = [(r, "混元 G1 GT/DO") for r in a] + [(r, "混元 G4 B档95国") for r in b]

    meta = json.loads((DATA / "rules_meta.json").read_text(encoding="utf-8"))
    byid = {r["id"]: r for r in meta["rules"]}
    acc = json.loads((DATA / "auto_rules.json").read_text(encoding="utf-8"))
    have_auto = {r["id"] for r in acc["rules"]}

    new_meta, new_auto = [], []
    for rec, src_name in recs:
        if not rec.get("official_url") or str(rec.get("status")) not in ("200", "200.0"):
            print("跳过（原文未取到）", rec.get("rule_id"), rec.get("status"))
            continue
        m = build(rec, src_name)
        if m["id"] in byid:
            # 已在 rules_meta：只要累积库里缺（例如被 730 天滚动清掉过），补回 auto 库
            if m["id"] not in have_auto:
                new_auto.append({**{k: m[k] for k in ("id", "name", "jur", "dim", "action", "severity", "family",
                                                       "basis", "obligation", "source", "status", "role",
                                                       "source_level", "review_days", "symbol", "date_basis",
                                                       "severity_rubric", "distributed")},
                                 "country": m["country"], "effective_from": "", "published": m["published"],
                                 "auto": True, "from_engine": "wb_batch12_20270102",
                                 "hit_3c": True, "hit_duty": True, "title_orig": m["title_orig"],
                                 "dim_basis": "D1 贸易合规：技术法规、合格评定与市场准入"})
            continue
        new_meta.append(m)
        if m["id"] not in have_auto:
            au = {k: m[k] for k in ("id", "name", "jur", "dim", "action", "severity", "family",
                                    "basis", "obligation", "source", "status", "role",
                                    "source_level", "review_days", "symbol", "date_basis",
                                    "severity_rubric", "distributed")}
            au.update({"country": m["country"], "effective_from": "", "published": m["published"],
                       "auto": True, "from_engine": "wb_batch12_20270102",
                       "hit_3c": True, "hit_duty": True, "title_orig": m["title_orig"],
                       "dim_basis": "D1 贸易合规：技术法规、合格评定与市场准入"})
            new_auto.append(au)

    jurs = sorted({m["jur"] for m in new_meta})
    print("将并入规则库 %d 条（auto 库 %d 条），覆盖法域 %d 个：%s"
          % (len(new_meta), len(new_auto), len(jurs), " ".join(jurs)))
    for m in new_meta:
        print("  %-14s %-2s %s D%s %2d  %s" % (m["id"], m["jur"], m["action"], m["dim"][1], m["severity"], m["name"][:62]))
    if not write:
        print("\n[dry-run] 加 --write 落盘")
        return 0

    (DATA / "rules_meta.json.bak_batch12").write_text(
        json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    (DATA / "auto_rules.json.bak_batch12").write_text(
        json.dumps(acc, ensure_ascii=False, indent=1), encoding="utf-8")

    meta["rules"] = meta["rules"] + new_meta
    meta["meta_rule_count"] = len(meta["rules"])
    v = str(meta.get("version", "1.0")).split(".")
    v[-1] = str(int(v[-1]) + 1)          # 1.27 → 1.28，只在末位进位
    meta["version"] = ".".join(v)
    meta["version_note"] = "v%s 并入第12批补源 42 条 GT/DO 与 B 档 95 国 3C 技术法规（原文 PDF 核证）" % meta["version"]
    (DATA / "rules_meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")

    acc["rules"] = acc["rules"] + new_auto
    acc["count"] = len(acc["rules"])
    (DATA / "auto_rules.json").write_text(json.dumps(acc, ensure_ascii=False, indent=1), encoding="utf-8")
    print("\n已写入：rules_meta %d 条（v%s）、auto_rules %d 条"
          % (len(meta["rules"]), meta["version"], acc["count"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
