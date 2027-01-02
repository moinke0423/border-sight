# -*- coding: utf-8 -*-
"""通用官方公报 → 法规条目自动编译引擎（v5.02 口径，全程无人工补录）。

解决什么问题
  旧日更只读静态 rules_meta.json，只有 WTO ePing 与美国联邦公报两条专用管线会
  自动产出规则；其余官方公报只留原文不条目化，新增法规只能靠人工成批送数。
  本引擎把「官方索引发现 → 原文核验 → 3C 相关性判定 → 六维/分值/字段编译 →
  去重入库 → 自动重算」做成配置化流水线，任何可达的官方公报都能以增补一条
  源配置的方式接入，日常运行不需要人工参与。

严格闸门（不凑数、不估算、不猜值）
  1. 官方域名白名单 + HTTP 200 + 正文非空（>=200 字符）
  2. 发布日 <= 当日；晚于当日的进 held，不进规则库
  3. 3C 相关性 + 明确义务词 + 维度证据；命中排除词一律不收
  4. 与 rules_meta.json / auto_rules.json 同法、同文号、同链接去重
  5. 任一闸门不过都写 data/auto_held.json 并记录原因，绝不伪造填充

分值锚点（v5.02）
  优惠/豁免/减免 0-20｜基准关税 20｜认证准入 45｜许可审批 55-60｜
  投资审查 60｜反倾销与保障措施 70｜制裁禁运 90-100

产出
  data/auto_rules.json                累积自动规则库（滚动 730 天）
  data/auto_held.json                 未通过闸门的候选与原因（滚动 120 天）
  data/raw/<日>/auto_compiled.json    当日新增规则与关境命中表，供 score.py 并入计分

用法
  python pipeline/auto_ingest.py [--since YYYY-MM-DD] [--limit N] [--dry]
"""
import hashlib
import html as html_lib
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW = DATA / "raw"
CST = timezone(timedelta(hours=8))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipe_day  # noqa: E402
UA = "Mozilla/5.0 (compatible; border-sight/1.0; +https://moinke0423.github.io/border-sight)"
DIMS = ("D1", "D2", "D3", "D4", "D5", "D6")

RUBRIC = ("v5.02 自动编译锚点：优惠/豁免/减免 0-20，基准关税 20，认证准入 45，"
          "许可审批/出口管制 55-60，投资审查 60，反倾销与保障措施 70，制裁禁运 90-100；"
          "同族只取最高一条计分；仅收官方原文可核验条目。")


# ── 官方源登记表（每条都是官方域名，逐源核验后启用） ──
# kind: index=HTML 索引页逐条发现；sparql=CELLAR 结构化接口
AUTO_SOURCES = [
    {
        "id": "TR_RESMI", "jur": "TR", "country": "土耳其", "lang": "tr",
        "kind": "index", "index_url": "https://www.resmigazete.gov.tr/",
        "domains": ("resmigazete.gov.tr",),
        "link_re": r"https://www\.resmigazete\.gov\.tr/eskiler/\d{4}/\d{2}/\d{8}-\d+\.(?:htm|pdf)",
        "date_re": r"(\d{8})-\d+\.(?:htm|pdf)", "date_fmt": "%Y%m%d",
        "role": "dest", "max_items": 40,
    },
    {
        "id": "IN_DGFT", "jur": "IN", "country": "印度", "lang": "en",
        "kind": "index", "index_url": "https://www.dgft.gov.in/CP/",
        "domains": ("dgft.gov.in",),
        "link_re": r"https://content\.dgft\.gov\.in/Website/[^\s\"'<>]+\.pdf",
        "date_re": r"(20\d{2})[.\-_]?(\d{2})[.\-_]?(\d{2})", "date_fmt": "auto",
        "role": "dest", "max_items": 40,
    },
    {
        "id": "CN_MOF", "jur": "CN", "country": "中国", "lang": "zh",
        "kind": "index", "index_url": "https://www.mof.gov.cn/zhengwuxinxi/zhengcefabu/",
        "domains": ("mof.gov.cn",),
        "link_re": r"https?://[a-z0-9.]*mof\.gov\.cn/[^\s\"'<>]+/t\d{8}_\d+\.htm",
        "date_re": r"t(\d{8})_\d+\.htm", "date_fmt": "%Y%m%d",
        "role": "home", "max_items": 30,
    },
    # EUR-Lex 正文页对自动 GET 统一返回 202（JS 挑战），所以正文走 Cellar 的资源直链
    # publications.europa.eu/resource/celex/<CELEX>（返回 XML/HTML，不经过 JS 挑战页）。
    # 元数据仍由 SPARQL 发现，正文必须实测可读才入库，读不到就进 held，不拿元数据冒充正文。
    {
        "id": "EU_CELLAR", "jur": "EU", "country": "欧盟", "lang": "en",
        "kind": "sparql",
        "index_url": "https://publications.europa.eu/webapi/rdf/sparql",
        "domains": ("publications.europa.eu", "eur-lex.europa.eu", "data.europa.eu"),
        "role": "dest", "max_items": 60,
    },
    {
        "id": "UK_LEG", "jur": "UK", "country": "英国", "lang": "en",
        "kind": "feed", "index_url": "https://www.legislation.gov.uk/new/data.feed",
        "domains": ("legislation.gov.uk",),
        "link_re": r"https://www\.legislation\.gov\.uk/(?:uksi|ukpga|ukcm|ukla|wsi|ssi|nisr|eur|asp|anaw)/\d{4}/",
        "date_re": r"(20\d{2}-\d{2}-\d{2})", "date_fmt": "%Y-%m-%d",
        "role": "dest", "max_items": 50,
    },
    {
        "id": "ES_BOE", "jur": "ES", "country": "西班牙", "lang": "es",
        "kind": "boe", "index_url": "https://www.boe.es/boe/dias/",
        "domains": ("boe.es",),
        "role": "dest", "max_items": 80, "days_back": 7,
    },
    {
        "id": "ZA_GOV", "jur": "ZA", "country": "南非", "lang": "en",
        "kind": "index", "index_url": "https://www.gov.za/",
        "domains": ("gov.za",),
        "link_re": r"https://www\.gov\.za/[^\s\"'<>]*(?:gazette|notice|regulation|act|policy)[^\s\"'<>]*",
        "date_re": r"(20\d{2}-\d{2}-\d{2})", "date_fmt": "%Y-%m-%d",
        "role": "dest", "max_items": 20,
    },
    # 德国联邦法律公报 Teil I：首页直接列出当期刊登的逐条链接（bgbl/1/年/号/VO|V|B.html），
    # 每条页头有「Veröffentlichungsdatum」，是可比对的官方发布日。
    {
        "id": "DE_BGBl", "jur": "DE", "country": "德国", "lang": "de",
        "kind": "bgbl", "index_url": "https://www.recht.bund.de/de/home/home_node.html",
        "domains": ("recht.bund.de",),
        "role": "dest", "max_items": 30,
    },
    # 加拿大 Gazette Part II：RSS 给的是「期号目录页」，逐期再抽 SOR/DOR 条目页。
    # 澳大利亚联邦立法登记册：官方 OData 接口 /v1/titles，可按 makingDate 逐日取新增，
    # 条目标识（F2026L…）即登记册编号，条目页 https://www.legislation.gov.au/<id> 可直接核验。
    {
        "id": "AU_FRL", "jur": "AU", "country": "澳大利亚", "lang": "en",
        "kind": "au_odata", "index_url": "https://api.prod.legislation.gov.au/v1/titles",
        "domains": ("legislation.gov.au",),
        "role": "dest", "max_items": 40,
    },
    {
        "id": "CA_Gaz2", "jur": "CA", "country": "加拿大", "lang": "en",
        "kind": "ca_gaz", "index_url": "https://gazette.gc.ca/rss/p2-eng.xml",
        "domains": ("gazette.gc.ca",),
        "role": "dest", "max_items": 30, "window_days": 45,
    },

    # ── 第 3 批（WorkBuddy 2026-12-29 交付，逐条核验后接入）：海关 / 税务总局 / 官报 / 法规库 ──
    # 只接可能产出 3C 贸易与技术法规的入口；央行新闻、议会、投资促进、税务上诉庭类不接，
    # 原因见 batch3_skip 留档。max_items 压到 12，控住每日候选量与核验时长。
    {
        "id": "FR_DOUANE_ACTU", "jur": "FR", "country": "法国", "lang": "fr",
        "kind": "index", "index_url": "https://www.douane.gouv.fr/actualites",
        "domains": ('gouv.fr', 'www.douane.gouv.fr'),
        "link_re": '(?:https?://www\\.douane\\.gouv\\.fr)?/actualites/[a-z0-9]+(?:-[a-z0-9]+){2,}',
        "date_re": '(0?[1-9]|[12]\\d|3[01])/(0?[1-9]|1[0-2])/(20\\d{2})', "date_fmt": "%d%m%Y",
        "role": "dest", "max_items": 30, "skip_listing": True,
    },
    {
        "id": "GB_HMT_NEWS", "jur": "GB", "country": "英国", "lang": "en",
        "kind": "index", "index_url": "https://www.gov.uk/government/collections/tax-information-and-impact-notes-tiins",
        "domains": ('www.gov.uk',),
        "link_re": '(?:https?://www\\.gov\\.uk)?/government/publications/[a-z0-9-]+',
        "date_re": '<time datetime="(20\\d{2})-(\\d{2})-(\\d{2})', "date_fmt": "%Y%m%d",
        "role": "dest", "max_items": 20, "skip_listing": True,
    },
    {
        "id": "BR_RECEITA_NOT", "jur": "BR", "country": "巴西", "lang": "pt",
        "kind": "index", "index_url": "https://www.gov.br/receitafederal/pt-br/assuntos/noticias",
        "domains": ('www.gov.br',),
        "link_re": '(?:https?://www\\.gov\\.br)?/receitafederal/pt\\-br/assuntos/noticias/2026/dezembro/[^\\s\\"\'<>]+',
        "date_re": '(0[1-9]|[12]\\d|3[01])/(0[1-9]|1[0-2])/(20\\d{2})', "date_fmt": "%d%m%Y",
        "role": "dest", "max_items": 12, "skip_listing": True,
    },
    {
        "id": "JP_KANPO", "jur": "JP", "country": "日本", "lang": "ja",
        "kind": "index", "index_url": "https://www.kanpo.go.jp/",
        "domains": ('kanpo.go.jp',),
        "link_re": '(?:https?://www\\.kanpo\\.go\\.jp)?/\\d{8}/\\d{8}h\\d{5}/\\d{8}h\\d{5}\\d{4}[a-z]\\.html',
        "date_re": '(\\d{4})(\\d{2})(\\d{2})h\\d{5}', "date_fmt": "%Y%m%d",
        "role": "dest", "max_items": 12, "skip_listing": True,
        "enabled": False, "note": "2026-12-30 复测：官报首页本机 URLError，逐条样本正文仅 105 字符（PDF iframe 外壳），无标题无正文；需改两步发现或给日页条目直链",
    },
    {
        "id": "JP_METI_EN", "jur": "JP", "country": "日本", "lang": "en",
        "kind": "index", "index_url": "https://www.meti.go.jp/english/press/index.html",
        "domains": ('meti.go.jp', 'www.meti.go.jp'),
        "link_re": '(?:https?://www\\.meti\\.go\\.jp)?/english/press/2026/12/[^\\s\\"\'<>]+',
        "date_re": '(0[1-9]|[12]\\d|3[01])/(0[1-9]|1[0-2])/(20\\d{2})', "date_fmt": "%d%m%Y",
        "role": "dest", "max_items": 12, "skip_listing": True,
        "enabled": False, "note": "2026-12-30 复测：索引 200、候选 172、样本条目 200 有正文；但 METI WAF 在 14:40 后转 202/403，交付方自标 pass=no，待其给出稳定通道后再接",
    },
    {
        "id": "NO_LOVDATA", "jur": "NO", "country": "挪威", "lang": "no",
        "kind": "feed", "index_url": "https://lovdata.no/feed?data=LT&type=RSS",
        "domains": ('lovdata.no',),
        "link_re": '(?:https?://lovdata\\.no)?/dokument/LT(?:I|II)/forskrift/\\d{4}-\\d{2}-\\d{2}-\\d+',
        "date_re": '(\\d{4})-(\\d{2})-(\\d{2})-\\d+', "date_fmt": "%Y%m%d",
        "role": "dest", "max_items": 30,
    },
    {
        "id": "UZ_LEX", "jur": "UZ", "country": "乌兹别克斯坦", "lang": "en",
        "kind": "index", "index_url": "https://www.lex.uz/en/",
        "domains": ('lex.uz', 'www.lex.uz'),
        "link_re": '(?:https?://www\\.lex\\.uz)?/en/docs/\\d+',
        "date_re": '(0[1-9]|[12]\\d|3[01])\\.(0[1-9]|1[0-2])\\.(20\\d{2})', "date_fmt": "%d%m%Y",
        "role": "dest", "max_items": 12, "skip_listing": True,
    },
    {
        "id": "HR_NN", "jur": "HR", "country": "克罗地亚", "lang": "hr",
        "kind": "index", "index_url": "https://narodne-novine.nn.hr/eli/sluzbeni/2026/150",
        "domains": ('nn.hr', 'narodne-novine.nn.hr'),
        "link_re": '(?:https?://narodne\\-novine\\.nn\\.hr)?/clanci/sluzbeni/20\\d{2}_\\d{2}_\\d+_\\d+\\.html',
        "date_re": '(0?[1-9]|[12]\\d|3[01])\\.(0?[1-9]|1[0-2])\\.(20\\d{2})', "date_fmt": "%d%m%Y",
        "role": "dest", "max_items": 20, "skip_listing": True,
    },
    {
        "id": "CZ_MFCR", "jur": "CZ", "country": "捷克", "lang": "cs",
        "kind": "index", "index_url": "https://www.mfcr.cz/",
        "domains": ('mfcr.cz', 'www.mfcr.cz'),
        "link_re": '(?:https?://www\\.mfcr\\.cz)?/cs/[^\\s\\"\'<>]+/[^\\s\\"\'<>]+/[^\\s\\"\'<>]+/[^\\s\\"\'<>]+/[^\\s\\"\'<>]+',
        "date_re": '(0[1-9]|[12]\\d|3[01])\\.(0[1-9]|1[0-2])\\.(20\\d{2})', "date_fmt": "%d%m%Y",
        "role": "dest", "max_items": 12, "skip_listing": True,
        "enabled": False, "note": "2026-12-30 复测：索引 200、候选 48，但两个样本条目页均 URLError，正文取不到；需给可直连的条目页入口后再接",
    },
    {
        "id": "SI_FU", "jur": "SI", "country": "斯洛文尼亚", "lang": "sl",
        "kind": "index", "index_url": "https://fu.gov.si/novice-stran/1/",
        "domains": ('fu.gov.si',),
        "link_re": '(?:https?://(?:www\\.)?fu\\.gov\\.si)?/novica/[a-z0-9_-]+-\\d+/?',
        "date_re": '(0?[1-9]|[12]\\d|3[01])\\.\\s*(0?[1-9]|1[0-2])\\.\\s*(20\\d{2})', "date_fmt": "%d%m%Y",
        "role": "dest", "max_items": 20, "skip_listing": True,
    },
    {
        "id": "CL_ADUANA_CL", "jur": "CL", "country": "智利", "lang": "es",
        "kind": "index", "index_url": "https://www.aduana.cl/aduana/site/edic/base/port/inicio.html",
        "domains": ('aduana.cl', 'www.aduana.cl'),
        "link_re": '(?:https?://www\\.aduana\\.cl)?/[a-z0-9-]+/aduana/20\\d{2}-\\d{2}-\\d{2}/\\d+\\.html',
        "date_re": '(\\d{4})-(\\d{2})-(\\d{2})/\\d+\\.html', "date_fmt": "%Y%m%d",
        "role": "dest", "max_items": 20, "skip_listing": True,
    },
    {
        "id": "NZ_COMCOM", "jur": "NZ", "country": "新西兰", "lang": "en",
        "kind": "index", "index_url": "https://www.comcom.govt.nz/",
        "domains": ('govt.nz', 'www.comcom.govt.nz'),
        "link_re": '(?:https?://www\\.comcom\\.govt\\.nz)?/news\\-and\\-media/news\\-and\\-events/2026/[^\\s\\"\'<>]+/',
        "date_re": '(0?[1-9]|[12]\\d|3[01])\\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\\s+(20\\d{2})', "date_fmt": "%d%b%Y",
        "role": "dest", "max_items": 12, "skip_listing": True,
        "enabled": False, "note": "2026-12-30 复测：索引本机 URLError；且样本日期解析为 2026-13-18（月份 13 非法），date_re/%d%b%Y 映射有 bug，修好前不接",
    },
    {
        "id": "UY_MEF_NEWS", "jur": "UY", "country": "乌拉圭", "lang": "es",
        "kind": "index", "index_url": "https://www.gub.uy/ministerio-economia-finanzas/comunicacion/noticias",
        "domains": ('www.gub.uy',),
        "link_re": '(?:https?://www\\.gub\\.uy)?/ministerio\\-economia\\-finanzas/comunicacion/noticias/[^\\s\\"\'<>]+',
        "date_re": '(0[1-9]|[12]\\d|3[01])/(0[1-9]|1[0-2])/(20\\d{2})', "date_fmt": "%d%m%Y",
        "role": "dest", "max_items": 12, "skip_listing": True,
    },
    {
        "id": "KZ_GOV_KZ", "jur": "KZ", "country": "哈萨克斯坦", "lang": "en",
        "kind": "index", "index_url": "https://www.gov.kz/memleket/entities/mti?lang=en",
        "domains": ('www.gov.kz',),
        "link_re": '(?:https?://www\\.gov\\.kz)?/org/mti/press/news/details/\\d+',
        "date_re": '(20\\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])', "date_fmt": "%Y%m%d",
        "role": "dest", "max_items": 12, "skip_listing": True,
    },
    # batch3_skip：本轮不接的 10 条，原因留档，下一批换入口后删掉本注释即可复用
    # IE_CB_IE 央行新闻页，不产 3C 产品法规；HU_R5 央行新闻页，不产 3C 产品法规；MA_BKAM_FR 央行新闻页；应换摩洛哥海关/工贸部；MA_R5 央行稳定金融栏目，与 3C 无关；MN_MONGOLBANK 央行新闻，与 3C 无关；EG_CBE 央行新闻，与 3C 无关；RS_PARLAMENT 议会站，非公报条目流；TZ_TRA 税务上诉庭，非法规发布；PE_PROINVERSION 投资促进机构，非法规；SE_REGERINGEN 政府新闻稿，非公报；待换瑞典法典库
]

# ── 3C 相关性词表（中 / 英 / 土 / 越；只收高置信度专名，避免泛词误收） ──
KW_3C = [
    # 中文
    "智能手机", "手机", "平板", "笔记本", "计算机", "电脑", "通信设备", "电信设备",
    "无线电", "路由器", "充电器", "电源适配器", "适配器", "锂电池", "蓄电池", "电池",
    "半导体", "集成电路", "芯片", "显示器", "显示器件", "电视机", "音响", "摄像头",
    "无人机", "机器人", "家用电器", "家电", "灯具", "照明产品", "线缆", "插头", "插座",
    "消费电子", "电子产品", "电气电子", "能效", "电磁兼容", "物联网", "网络安全",
    "3c", "信息通信", "电子元器件", "光伏逆变器", "移动电话",
    # 英文
    "smartphone", "mobile phone", "handset", "tablet", "laptop", "computer",
    "telecommunication", "telecom", "radio equipment", "wireless", "router",
    "charger", "power supply", "adapter", "lithium", "battery", "batteries",
    "semiconductor", "integrated circuit", "chip", "display", "monitor", "television",
    "audio", "camera", "drone", "unmanned aircraft", "robot", "appliance",
    "lighting", "luminaire", "led", "cable", "plug", "socket", "inverter",
    "consumer electronics", "energy efficiency",
    "electromagnetic", "emc", "internet of things", "iot", "cybersecurity",
    "ict", "electrical equipment", "electronic equipment",
    # 土耳其语（不含泛词 elektronik）
    "cep telefonu", "mobil telefon", "batarya", "pil ", "şarj",
    "kablosuz", "telsiz", "telekomünikasyon", "yarı iletken", "çip", "bilgisayar",
    "beyaz eşya", "ev aleti", "aydınlatma", "kablo", "priz", "enerji verimliliği",
    "elektromanyetik", "tüketici elektroniği", "elektrikli ekipman",
    # 越南语
    "điện tử", "điện thoại", "pin ", "sạc ", "không dây", "viễn thông",
    "chất bán dẫn", "máy tính", "thiết bị điện", "dây điện", "điện năng hiệu quả",
    "thông tin liên lạc", "điện gia dụng",
    # 西班牙语（只收具体产品词，排除 sede/firma electrónica 等行政电子化用语）
    "batería", "cargador", "teléfono móvil", "telefonía móvil", "semiconductor",
    "chip", "ordenador", "electrodoméstico", "iluminación", "luminaria",
    "cable eléctrico", "material eléctrico", "aparejo eléctrico",
    "equipos de telecomunicaciones", "eficiencia energética", "telecomunicaciones",
    "producto eléctrico", "producto electrónico", "etiquetado energético",
]

# 标题必须命中的强贸易/管制词（比 DOC_TITLE_KW 更严，防止泛税务/泛许可法规混入）
STRONG_TITLE_KW = [
    "关税", "税则", "进口", "出口", "反倾销", "保障措施", "原产地", "出口管制",
    "两用物项", "强制认证", "型式批准", "产品安全", "技术法规", "跨境电商",
    "tariff", "customs duty", "import duty", "anti-dumping", "safeguard",
    "export control", "dual-use", "type approval", "product safety",
    "technical regulation", "rules of origin", "conformity assessment",
    "arancel", "derechos de importación", "antidumping", "salvaguardia",
    "control de exportaciones", "doble uso", "importación", "exportación",
    "seguridad de los productos", "marcado CE", "etiquetado energético",
    "evaluación de la conformidad", "origen de las mercancías",
]

# 排除词：明确不属于「中国 3C 企业卖进该国 / 当地设厂义务」的题材
KW_OUT = [
    "大学", "学院", " student", "öğrenci", "üniversite", "yüksekokul", "universite",
    "招标公告", "招标", "中标", "人事", "任免", "职称", "会计", "财政", "预算", "决算",
    "专项资金", "会计准则", "数智化", "内部审计", "彩票", "养老", "社保", "医疗",
    "扶贫", "帮扶", "三峡", "公务员", "事业单位", "统计报表", "档案", "保密教育",
    "aquaculture", "fishery", "fisheries", "livestock", "veterinary", "seed",
    "pharmaceutical", "medical device", "tobacco", "alcohol", "foodstuff", "food",
    "agricultural", "fertilizer", "pesticide", "animal", "plant health", "epidem",
    "merger", "competition", "concentration", "tariff-rate quota", "shipbuilding",
    "pension", "mortgage", "housing", "school", "tribal", "election", "currency union",
    "discapacidad", "estatuto", "funcionario", "subvención", "sanidad animal",
    "pruebas de selección", "convocatoria", "nombramiento", "catedrático",
    "universidad", "vigilante de seguridad", "aseguradora", "seguros y reaseguros",
    "firma electrónica", "sede electrónica", "administración electrónica",
    # 西班牙个案行政核准与国内项目，不是普遍适用的出海义务
    "otorga a", "desestima la solicitud", "autorización administrativa previa",
    "módulo de almacenamiento por baterías", "instalación fotovoltaica",
    "planta solar", "mw de potencia", "banco de españa", "política monetaria",
    "resolución de ", "convocatorias y bases", "ayudas a proyectos",
]

# 硬排除：命中即拒，无论标题里有没有贸易词。这些题材与「3C 出海义务」没有任何对应关系。
# KW_OUT 里剩下的（财政、预算、会计、统计报表…）算软词：只拦「标题也没有贸易/3C 证据」的条目，
# 否则「财政部、海关总署、税务总局关于调整消费税征收环节的公告」这类真正相关的文件会被误杀。
KW_OUT_HARD = [
    "大学", "学院", "学生", "öğrenci", "üniversite", "yüksekokul", "universite",
    "招标公告", "招标", "中标", "人事", "任免", "职称", "彩票", "养老", "社保",
    "医疗", "扶贫", "帮扶", "三峡", "公务员", "事业单位", "档案", "保密教育",
    "aquaculture", "fishery", "fisheries", "livestock", "veterinary", "seed",
    "pharmaceutical", "medical device", "tobacco", "alcohol", "foodstuff",
    "agricultural", "fertilizer", "pesticide", "animal", "plant health", "epidem",
    "pension", "mortgage", "housing", "school", "tribal", "election",
    "discapacidad", "estatuto", "funcionario", "subvención", "sanidad animal",
    "pruebas de selección", "convocatoria", "nombramiento", "catedrático",
    "universidad", "vigilante de seguridad", "aseguradora", "seguros y reaseguros",
    # 药品与医疗题材：与 3C 出海义务无对应关系。2026-12-16 加拿大公报的
    # 《受管制药物与物质法》附表修订（Zuranolone）曾因标题未命中旧词表而入库，
    # 落到 D6 把加拿大分数抬高；这里按题材名硬拦，宁少收不错收。
    "controlled drug", "controlled substance", "drugs and substances",
    "narcotic", "psychotropic", "cannabis", "zuranolone", "medicinal product",
    "medicine", "medicines", "prescription drug", "vaccine", "blood product",
    "organ transplant", "pharmacopoeia", "therapeutic product",
    "药品", "药物", "麻醉药品", "精神药品", "医疗器械", "医用耗材", "疫苗", "血液制品",
]

# 普遍适用法规题名信号（个案许可/项目核准一律不入库）
GENERAL_ACT_TITLE = [
    "real decreto", "ley ", "ley orgánica", "orden ", "reglamento", "directiva",
    "decisión marco", "公告", "通知", "通告", "决定", "条例", "办法", "规定", "法",
    "regulation", "directive", "decision", "notification", "notice", "order",
    "yönetmelik", "kanun", "karar", "thông tư", "nghị định", "luật",
]

# 标题为导航栏/泛链接文案，不能作为法规标题
TITLE_LINK_NOISE = [
    "click here", "view details", "click here to view", "详情", "点击查看", "下载",
    "pdf", "more", "read more", "detay", "xem thêm",
]

# 标题必须命中的「出海业务域」词：标题无 3C 专名时，至少要是贸易/海关/管制/税务/投资类法规
DOC_TITLE_KW = [
    "关税", "税则", "进口", "出口", "外贸", "贸易", "海关", "报关", "清关", "原产地",
    "反倾销", "保障措施", "认证", "准入", "标准", "产品安全", "技术法规", "外汇",
    "增值税", "预提税", "跨境", "投资审查", "外资", "制裁", "禁运", "管制", "两用",
    "tariff", "customs", "import", "export", "trade", "anti-dumping", "safeguard",
    "conformity", "certification", "type approval", "technical regulation",
    "product safety", "sanction", "embargo", "dual-use", "export control",
    "investment", "foreign exchange", "withholding", "vat", "tax",
    "gümrük", "ithalat", "ihracat", "ticaret", "vergi", "yönetmelik", "karar",
    "thuế", "nhập khẩu", "xuất khẩu", "thương mại", "chứng nhận", "quy chuẩn",
    "arancel", "aduanas", "importación", "exportación", "comercio exterior",
    "certificación", "conformidad", "normalización", "impuesto", "IVA",
    "control de exportaciones", "doble uso", "inversión extranjera", "sanciones",
    "seguridad de los productos", "consumidores", "etiquetado",
]

# 「品类强制义务」类法规题名：这类文件标题里通常不写 tariff/customs 这种贸易词，
# 但整部法规就是给某类产品定义强制义务（电池法、WEEE、RoHS、ESPR、能效标签、RED、MRA），
# 属于 3C 出海最硬的一类义务，不能因为「标题没有 trade 字样」被 non_trade 误杀。
CATEGORY_MANDATE_KW = [
    "batteries", "waste battery", "waste batteries", "waste electrical", "weee",
    "restriction of hazardous substances", "rohs", "eco-design", "ecodesign",
    "energy labelling", "energy label", "radio equipment",
    "electromagnetic compatibility", "mutual recognition",
    "harmonised standard", "harmonized standard",
    "电池", "废弃电器", "废旧电器", "有害物质", "生态设计", "能效标签",
    "无线电设备", "电磁兼容", "合格评定", "互认",
]

# 中国出口侧（home）必须命中的词：只收与 3C 出口直接相关的母国义务
HOME_TITLE_KW = [
    "出口", "跨境电商", "外贸", "加工贸易", "退（免）税", "退税", "免抵退",
    "出口管制", "两用物项", "对外贸易", "关税", "海关",
]

# 义务词：写不出「企业因此承担什么义务」就不收
KW_DUTY = [
    "须", "应", "必须", "禁止", "限制", "加征", "征收", "减免", "豁免", "退税",
    "认证", "批准", "许可", "备案", "申报", "核准", "准入", "税率", "关税",
    "标准", "合格评定", "检验", "检疫", "登记", "代扣代缴", "结汇", "清关",
    "must", "shall", "require", "required", "prohibit", "restrict", "ban ",
    "duty", "tariff", "tax", "levy", "certification", "conformity", "approval",
    "authorisation", "authorization", "licence", "license", "registration",
    "declaration", "clearance", "standard", "inspection", "withholding",
    "zorunlu", "yasak", "kısıt", "onay", "sertifika", "vergi", "gümrük",
    "miş", "phải", "cấm", "thuế", "chứng nhận", "kiểm tra", "đăng ký",
    "deberá", "deberán", "deben", "obligado", "prohibido", "requisito",
    "autorización", "licencia", "declaración", "despacho", "retención",
]

# ── 六维证据词表（顺序敏感：越具体的管制越靠前） ──
DIM_KW = {
    "D2": [
        "制裁", "禁运", "实体清单", "外资审查", "投资审查", "国家安全审查", "反外国制裁",
        "不可靠实体", "供应链安全", "外交", "地缘", "sanction", "embargo", "entity list",
        "foreign investment", "investment review", "national security", "supply chain",
        "yaptırım", "yabancı yatırım", "milli güvenlik", "trừng phạt", "đầu tư nước ngoài",
        "sanción", "embargo", "inversión extranjera", "seguridad nacional", "lista de entidades",
    ],
    "D3": [
        "出口管制", "两用物项", "军民两用", "战略物项", "核材料", "出口许可", "再出口",
        "最终用户", "export control", "dual-use", "dual use", "export licence",
        "export license", "re-export", "end-user", "strategic goods",
        "ihracat kontrolü", "çift kullanımlı", "kiểm soát xuất khẩu",
        "control de exportaciones", "doble uso", "licencia de exportación",
    ],
    "D6": [
        "外汇", "跨境支付", "结汇", "预提税", "增值税", "关税退还", "退税", "转移定价",
        "capital", "foreign exchange", "cross-border payment", "withholding", "vat",
        "value added tax", "settlement", "transfer pricing", "döviz", "kdV", "vergi",
        "ngoại tệ", "thanh toán xuyên biên giới", "thuế gtgt", "thuế tnđn",
        "divisas", "retención", "IVA", "impuesto sobre el valor añadido", "tributos",
    ],
    "D4": [
        "清关", "报关", "舱单", "危险品", "锂电池运输", "港口", "航运", "物流", "包装标识",
        "提单", "clearance", "manifest", "dangerous goods", "freight", "maritime",
        "logistics", "packaging", "shipping", "gümrük işlemi", "tehlikeli madde",
        "thông quan", "hàng nguy hiểm", "vận chuyển",
        "despacho aduanero", "mercancías peligrosas", "embalaje", "transporte marítimo",
    ],
    "D5": [
        "消费者保护", "产品安全", "质保", "召回", "知识产权", "商标", "专利", "合同",
        "合格评定", "强制性认证", "型式批准", "标签", "consumer", "product safety",
        "warranty", "recall", "intellectual property", "trademark", "conformity",
        "type approval", "labelling", "labeling", "tüketici", "ürün güvenliği",
        "belgelendirme", "etiket", "bảo vệ người tiêu dùng", "an toàn sản phẩm",
        "seguridad de los productos", "consumidores", "etiquetado", "marca", "evaluación de la conformidad",
    ],
    "D1": [
        "反倾销", "反补贴", "保障措施", "关税", "税则", "进口税", "原产地", "配额",
        "进口准入", "技术性贸易壁垒", "anti-dumping", "countervailing", "safeguard",
        "tariff", "customs duty", "import duty", "rules of origin", "quota",
        "gümrük vergisi", "ithalat vergisi", "anti-damping", "thuế nhập khẩu",
        "thuế chống bán phá giá", "xuất xứ hàng hóa",
        "arancel", "derechos de importación", "origen", "antidumping", "salvaguardia",
    ],
}

# 排除/减免、认证、许可、制裁锚点词
FAVOR_KW = ["减免", "豁免", "免税", "零关税", "暂停征收", "退还", "退税", "减征", "优惠税率",
            "exemption", "exempt", "duty-free", "zero duty", "refund", "drawback", "waiver",
            "muaf", "indirim", "miễn thuế", "ưu đãi thuế", "exención", "bonificación"]
AD_KW = ["反倾销", "反补贴", "保障措施", "anti-dumping", "countervailing", "safeguard",
         "anti-damping", "thuế chống bán phá giá", "thuế đối kháng", "antidumping", "salvaguardia"]
CERT_KW = ["认证", "型式批准", "合格评定", "强制性标准", "准入", "标签", "certification",
           "conformity", "type approval", "labelling", "labeling", "approval",
           "sertifika", "onay", "belgelendirme", "chứng nhận", "dán nhãn",
           "certificación", "evaluación de la conformidad", "etiquetado", "homologación"]
INVEST_KW = ["投资审查", "外资审查", "国家安全审查", "外国投资", "investment review",
             "foreign investment", "national security", "yabancı yatırım", "đầu tư nước ngoài",
             "inversión extranjera", "seguridad nacional"]
LIC_KW = ["许可", "审批", "批准", "授权", "备案", "licence", "license", "authorisation",
          "authorization", "permit", "approval", "registration", "izin", "ruhsat",
          "giấy phép", "phê duyệt", "licencia", "autorización", "registro"]
SANCTION_KW = ["制裁", "禁运", "实体清单", "sanction", "embargo", "entity list",
               "yaptırım", "trừng phạt", "cấm vận", "sanción", "embargo"]
COND_KW = ["两用", "军民", "核材料", "核不扩散", "导弹", "生物武器", "化学武器", "技术参数", "阈值", "门槛",
           "dual-use", "military", "nuclear", "missile", "threshold", "specified purpose",
           "çift kullanımlı", "nükleer", "ngưỡng", "mục đích kép",
           "doble uso", "umbral", "finalidad específica"]

OBLIGATION_ZH = {
    "D1": "中国3C企业向{jur_cn}出口相关产品时，须按该公告适用进口关税、税则归类、原产地或反倾销/保障措施规则并承担相应申报与税款义务。",
    "D2": "中国3C企业进入{jur_cn}市场或在当地设厂时，须遵守该措施下的制裁、外资审查或供应链安全要求，必要时申报并取得批准。",
    "D3": "中国3C企业向{jur_cn}出口受控物项或技术时，须按出口管制规定申请许可并履行最终用户与用途核查。",
    "D4": "中国3C企业向{jur_cn}发货时，须按清关单证、危险品（含锂电池）分类与包装标识要求完成交付。",
    "D5": "中国3C企业向{jur_cn}销售产品或设厂经营时，须满足产品安全、合格评定、标签及消费者权益要求并承担相应责任。",
    "D6": "中国3C企业在{jur_cn}设厂或收取跨境款项时，须按外汇、增值税或预提税规则办理申报、缴纳或代扣代缴。",
}
OBLIGATION_HOME_ZH = (
    "中国3C企业将产品出口至境外时，依据中国出口侧规定须办理出口申报、退税（免抵退）、"
    "出口许可或两用物项核查等义务；该条只计入母国出口侧指数，不计入目的国六维。"
)

# ── 德语证据词表（德国 BGBl 用；只收具体产品与义务词，不收泛 elektronik） ──
KW_3C += [
    "elektrogerät", "elektrogeräte", "elektronikgerät", "elektro- und elektronikgerät",
    "batterie", "batterien", "akku", "akkumulator", "mobiltelefon", "smartphone",
    "computer", "laptop", "tablet", "halbleiter", "mikrochip", "bildschirm", "display",
    "fernseher", "funkgerät", "funkschnittstelle", "router", "ladegerät", "netzteil",
    "kabel", "stecker", "steckdose", "leuchtmittel", "beleuchtung", "wechselrichter",
    "photovoltaik", "telekommunikationsanlage", "energieeffizienz",
    "elektromagnetische verträglichkeit", "konsumelektronik", "haushaltsgerät",
    "drohne", "kamera",
]
STRONG_TITLE_KW += [
    "zolltarif", "zollkodex", "einfuhrzoll", "ausfuhrkontrolle", "ausfuhrverbot",
    "dual-use", "rüstungsgüter", "produktsicherheit", "konformitätsbewertung",
    "typzulassung", "technische regel", "energieeffizienzkennzeichnung",
    "batteriegesetz", "elektrogesetz", "produkthaftung",
]
DOC_TITLE_KW += [
    "zoll", "einfuhr", "ausfuhr", "handel", "umsatzsteuer", "verordnung", "gesetz",
    "anordnung", "bekanntmachung", "durchführungsverordnung", "verbraucherschutz",
]
GENERAL_ACT_TITLE += [
    "verordnung", "gesetz", "anordnung", "bekanntmachung", "durchführungsverordnung",
    "satzung",
]
KW_DUTY += [
    "verpflichtet", "muss", "darf nicht", "untersagt", "verboten", "zoll", "steuer",
    "abgabe", "anmeldung", "zulassung", "kennzeichnung", "genehmigung", "erlaubnis",
    "nachweis", "pflicht",
]
DIM_KW["D1"] += ["zolltarif", "einfuhrzoll", "antidumping", "ausgleichszoll", "ursprungsregel"]
DIM_KW["D2"] += ["sanktion", "embargo", "investitionsprüfung"]
DIM_KW["D3"] += ["ausfuhrkontrolle", "dual-use", "rüstungsgüter"]
DIM_KW["D4"] += ["zollabfertigung", "gefahrgut", "verpackung", "versand"]
DIM_KW["D5"] += ["produktsicherheit", "rückruf", "verbraucherschutz",
                 "konformitätsbewertung", "kennzeichnung", "typzulassung"]
DIM_KW["D6"] += ["umsatzsteuer", "quellensteuer", "devisen"]

EU_MEMBERS = ["匈牙利", "罗马尼亚", "意大利", "波兰", "希腊", "捷克", "西班牙", "葡萄牙",
              "比利时", "德国", "荷兰", "奥地利", "爱尔兰", "法国", "瑞典", "芬兰",
              "丹麦", "保加利亚", "克罗地亚", "立陶宛", "爱沙尼亚", "斯洛文尼亚",
              "拉脱维亚", "卢森堡", "马耳他", "斯洛伐克"]
EEA_EXTRA = ["挪威", "冰岛", "列支敦士登"]
JUR_CN = {"CN": "中国", "TR": "土耳其", "IN": "印度", "EU": "欧盟", "VN": "越南",
          "DE": "德国", "CA": "加拿大", "AU": "澳大利亚",
          "ZA": "南非", "US": "美国", "DE": "德国", "IT": "意大利", "KR": "韩国",
          "ES": "西班牙"}


def now_str():
    return datetime.now(CST).strftime("%Y-%m-%dT%H:%M:%S%z")


def today_str():
    # 跟随本次跑批日，避免跨零点时把条目写进另一个日期目录
    return pipe_day.today()


def load_json(p, default):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception:
        return default


def dump_json(p, obj):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def get(url, timeout=20, wants_binary=True):
    """返回 (status, bytes, final_url)；失败抛异常，由调用方记 held。

    本地 Windows 环境若缺 CA 链，允许对官方域名白名单内的目标跳过证书链校验重试；
    CI（ubuntu-latest）使用正常校验。无论如何只访问 AUTO_SOURCES 声明的官方域。
    """
    last = None
    for attempt in range(2):
        ctx = None
        if attempt == 1:
            import ssl
            ctx = ssl._create_unverified_context()
        try:
            req = urllib.request.Request(url, headers={
                "User-Agent": UA, "Accept": "*/*", "Accept-Language": "en,zh-CN;q=0.8",
            })
            with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
                return r.status, r.read(4_000_000), r.geturl()
        except urllib.error.HTTPError as e:
            last = "HTTP %s" % e.code
            if e.code in (404, 403, 410):
                break
        except Exception as e:
            last = str(e)[:120]
        if attempt == 0:
            time.sleep(0.5)
    raise RuntimeError(last or "fetch failed")


def text_of(data, url):
    """HTML / PDF → 纯文本；本地与 CI 均可解析（优先 pdfplumber，回退 pypdf）。"""
    low = url.lower()
    if data[:4] == b"%PDF" or ".pdf" in low or "application/pdf" in low:
        try:
            import pdfplumber
            with pdfplumber.open(io.BytesIO(data)) as pdf:
                return "\n".join((p.extract_text() or "") for p in pdf.pages[:12])
        except Exception:
            pass
        try:
            import pypdf
            rd = pypdf.PdfReader(io.BytesIO(data))
            return "\n".join((p.extract_text() or "") for p in rd.pages[:12])
        except Exception as e:
            return ""
    raw = data.decode("utf-8", "ignore")
    if "<" not in raw[:2000]:
        return raw
    # 去掉脚本样式，抽出正文文本
    raw = re.sub(r"(?is)<(script|style|noscript|svg)[^>]*>.*?</\1>", " ", raw)
    try:
        from bs4 import BeautifulSoup
        return re.sub(r"\s+", " ", BeautifulSoup(raw, "html.parser").get_text(" "))
    except Exception:
        return re.sub(r"\s+", " ", re.sub(r"(?s)<[^>]+>", " ", html_lib.unescape(raw)))


def clean(s):
    return re.sub(r"\s+", " ", html_lib.unescape(s or "")).strip()


def official_host(url, domains):
    try:
        host = urllib.parse.urlparse(url).netloc.lower().split(":")[0]
    except Exception:
        return False
    return any(host == d or host.endswith("." + d) for d in domains)


def norm_date(s, fmt="%Y-%m-%d"):
    if not s:
        return None
    s = s.strip()
    if fmt == "auto":
        m = re.search(r"(20\d{2})[.\-_]?(\d{2})[.\-_]?(\d{2})", s)
        if not m:
            return None
        s = "%s-%s-%s" % m.groups()
        fmt = "%Y-%m-%d"
    try:
        return datetime.strptime(s, fmt).date().isoformat()
    except Exception:
        return None


def extract_date(s, src):
    m = re.search(src["date_re"], s or "")
    if not m:
        return None
    g = m.groups() or (m.group(0),)
    return norm_date("".join(g), src.get("date_fmt", "%Y-%m-%d"))


def discover_feed(src, since):
    """官方 Atom/RSS 新法列表：从 <entry>/<item> 里取标题、直链、日期。"""
    status, raw, final = get(src["index_url"], timeout=25)
    if status != 200:
        return []
    page = raw.decode("utf-8", "ignore")
    pat = re.compile(src["link_re"], re.I)
    out, seen = [], set()
    for m in re.finditer(r"(?is)<(entry|item)\b.*?</\1>", page):
        blk = m.group(0)
        hm = re.search(r"""<link[^>]*href=["']([^"']+)["']""", blk, re.I) or \
             re.search(r"<link>(.{1,400}?)</link>", blk, re.I)
        tm = re.search(r"(?is)<title[^>]*>(.{1,400}?)</title>", blk)
        dm = re.search(r"(?is)<(?:updated|published|dc:date|pubDate)>(.{1,60}?)<", blk)
        if not hm:
            continue
        url = urllib.parse.urljoin(final, html_lib.unescape(hm.group(1)).strip())
        if url in seen or not pat.search(url) or not official_host(url, src["domains"]):
            continue
        seen.add(url)
        title = clean(re.sub(r"<[^>]+>", " ", html_lib.unescape(tm.group(1)))) if tm else ""
        if not title:
            continue
        d = norm_date((dm.group(1) or "")[:10]) if dm else None
        d = d or extract_date(url, src)
        if d and d < since:
            continue
        out.append({"url": url, "title": title, "date_hint": d, "context": title})
        if len(out) >= src.get("max_items", 40):
            break
    return out


LISTING_TAIL = ("index", "default", "home", "list", "all", "search", "archive", "page",
                 "actualites", "noticias", "noticia", "news", "press", "pressmeddelanden",
                 "comunicacion", "novosti", "aktualnosci")


def plausible_item(url, index_url):
    """栏目页/列表页不是一条法规：路径不比索引页更深、末段是栏目词或过短，一律当列表页丢掉。

    WorkBuddy 第 3 批给的 link_re 多为「该站新闻区通配」，会连栏目首页一起命中；
    设置 skip_listing 的源必须过这一关，否则每天抓回来的全是列表页，闸门只能整批 held。
    """
    try:
        pu = urllib.parse.urlsplit(url)
        pi = urllib.parse.urlsplit(index_url)
    except Exception:
        return False
    if pu.netloc.split(":")[0] != pi.netloc.split(":")[0]:
        pass
    segs = [x for x in pu.path.split("/") if x]
    isegs = [x for x in pi.path.split("/") if x]
    if len(segs) <= len(isegs):
        return False
    tail = segs[-1].lower()
    tail = re.sub(r"\.(?:html?|php|aspx?|pdf|xml|json)$", "", tail)
    if len(tail) < 8 and not re.search(r"\d{4,}", tail):
        return False
    if any(w == tail or tail.startswith(w) for w in LISTING_TAIL):
        return False
    return True


def discover_html(src, since):
    """从官方索引页提取候选条目 {url, title, date_hint}。"""
    status, raw, final = get(src["index_url"], timeout=25)
    if status != 200:
        return []
    page = raw.decode("utf-8", "ignore")
    pat = re.compile(src["link_re"], re.I)
    out, seen = [], set()
    for m in re.finditer(r"<a\b[^>]*href=[\"']([^\"']+)[\"'][^>]*>(.{0,400}?)</a>", page, re.I | re.S):
        href = html_lib.unescape(m.group(1)).strip()
        label = clean(re.sub(r"<[^>]+>", " ", m.group(2)))
        if not pat.search(href):
            continue
        url = urllib.parse.urljoin(final, href)
        if url in seen or not official_host(url, src["domains"]):
            continue
        if src.get("skip_listing") and not plausible_item(url, final):
            continue
        seen.add(url)
        ctx = clean(page[max(0, m.start() - 180):min(len(page), m.end() + 180)])
        d = extract_date(url, src) or extract_date(ctx, src)
        if d and d < since:
            continue
        out.append({"url": url, "title": label or "(无标题)", "date_hint": d, "context": ctx[:400]})
        if len(out) >= src.get("max_items", 40):
            break
    return out


CELLAR_QUERY = """PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
SELECT DISTINCT ?created ?eif ?celex ?eli ?title WHERE {
  ?work cdm:work_date_creation ?created .
  FILTER(STR(?created) >= "%s" && STR(?created) <= "%s")
  ?work cdm:resource_legal_id_celex ?celex .
  ?exp cdm:expression_belongs_to_work ?work ;
       cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/ENG> ;
       cdm:expression_title ?title .
  OPTIONAL { ?work cdm:resource_legal_date_entry-into-force ?eif }
  OPTIONAL { ?work cdm:resource_legal_eli ?eli }
} ORDER BY DESC(?created) LIMIT 150"""


def discover_cellar(src, since):
    q = CELLAR_QUERY % (since, today_str())
    url = src["index_url"] + "?" + urllib.parse.urlencode(
        {"query": q, "format": "application/sparql-results+json"})
    status, raw, _ = get(url, timeout=60)
    if status != 200:
        return []
    data = json.loads(raw.decode("utf-8", "ignore"))
    out, seen = [], set()
    for b in data.get("results", {}).get("bindings", []):
        celex = (b.get("celex") or {}).get("value", "")
        if not celex or re.match(r"^3\d{4}M", celex):
            continue  # 排除并购个案决定
        title = clean((b.get("title") or {}).get("value", ""))
        if not title or title in seen:
            continue
        seen.add(title)
        eli = (b.get("eli") or {}).get("value", "")
        # 正文走 Cellar 资源直链（XML/HTML，无 JS 挑战）；ELI 只作备选
        doc_url = "https://publications.europa.eu/resource/celex/" + celex
        eli_hit = eli.replace("http://data.europa.eu/eli/", "https://eur-lex.europa.eu/eli/")
        out.append({
            "url": doc_url, "title": title,
            "date_hint": (b.get("created") or {}).get("value", "")[:10],
            "eif": (b.get("eif") or {}).get("value", "")[:10] or None,
            "docno": celex, "context": title, "alt_url": eli_hit,
        })
        if len(out) >= src.get("max_items", 60):
            break
    return out


def discover_boe(src, since):
    """西班牙国家官方公报 BOE：按日抓日报目录，逐条提取法规标题与 HTML 原文直链。"""
    out, seen = [], set()
    d = datetime.now(CST).date()
    for back in range(src.get("days_back", 7)):
        day = d - timedelta(days=back)
        if day.isoformat() < since:
            break
        idx = "https://www.boe.es/boe/dias/%04d/%02d/%02d/" % (day.year, day.month, day.day)
        try:
            status, raw, _ = get(idx, timeout=25)
        except Exception:
            continue
        if status != 200:
            continue
        page = raw.decode("utf-8", "ignore")
        for m in re.finditer(
            r'<p>\s*([^<]{30,600}?)\s*</p>\s*<div class="enlacesDoc".{0,1200}?'
            r'href="(/diario_boe/txt\.php\?id=(BOE-A-\d+-\d+))"', page, re.S | re.I
        ):
            title = clean(m.group(1))
            docid = m.group(3)
            url = "https://www.boe.es" + m.group(2)
            if docid in seen:
                continue
            seen.add(docid)
            # 目录预筛：人事/大学/任免等直接排除；标题须命中 3C 或出海业务域词
            if has(title, KW_OUT):
                continue
            if not has(title, KW_3C) and not has(title, STRONG_TITLE_KW):
                continue
            out.append({"url": url, "title": title, "date_hint": day.isoformat(),
                        "docno": docid, "context": title})
        time.sleep(0.2)
    return out[:src.get("max_items", 80)]


BGBL_LINK = re.compile(r"https?://www\.recht\.bund\.de/bgbl/1/(\d{4})/(\d+)/(?:VO|V|B)\.html", re.I)


def discover_bgbl(src, since):
    """德国联邦法律公报 Teil I：索引页 → 逐条正文页，读官方发布日与法规标题。

    BGBl 条目页 URI 只有「年/流水号」，没有日期；日期必须从页面
    「Veröffentlichungsdatum」字段读，读不到就不收（不拿流水号猜日期）。
    """
    out, seen = [], set()
    try:
        status, raw, final = get(src["index_url"], timeout=30)
    except Exception:
        return []
    if status != 200:
        return []
    page = raw.decode("utf-8", "ignore")
    links = []
    for m in BGBL_LINK.finditer(page):
        u = m.group(0)
        if u not in seen:
            seen.add(u)
            links.append((u, m.group(1), m.group(2)))
    for u, year, no in links[:src.get("max_items", 30)]:
        try:
            st, b, _ = get(u, timeout=25)
        except Exception:
            continue
        if st != 200:
            continue
        html = b.decode("utf-8", "ignore")
        tm = re.search(r"(?is)<title>(.*?)</title>", html)
        title = clean(tm.group(1)) if tm else ""
        title = re.sub(r"^\s*Bundesgesetzblatt\s+Teil\s+I\s*[-–]\s*", "", title, flags=re.I)
        title = re.sub(r"\s*[-–]\s*Bundesgesetzblatt.*$", "", title, flags=re.I).strip()
        txt = text_of(b, u)
        pm = re.search(r"Ver[öo]ffentlichungsdatum:\s*(\d{2})\.(\d{2})\.(\d{4})", txt)
        pub = "%s-%s-%s" % (pm.group(3), pm.group(2), pm.group(1)) if pm else None
        if pub and pub < since:
            continue
        if not title or len(title) < 12:
            continue
        out.append({"url": u, "title": title[:300], "date_hint": pub,
                    "docno": "BGBl. %s I Nr. %s" % (year, no), "context": title[:300]})
        time.sleep(0.15)
    return out


CA_TITLE_MONTH = ("January|February|March|April|May|June|July|August|September|"
                  "October|November|December")


def discover_ca_gaz(src, since):
    """加拿大 Gazette Part II：RSS 期号 → 期号目录页 → SOR/DOR 条目页。

    该公报是双周刊（每两个星期三出一期），10 天窗口经常整批落在窗外，
    因此本源自带 45 天回溯，避免「哪天没抓到」被误读成当天没有新法。
    """
    import email.utils
    since_back = (datetime.now(CST).date() - timedelta(days=src.get("window_days", 45))).isoformat()
    if since_back < since:
        since = since_back
    out, seen = [], set()
    try:
        status, raw, final = get(src["index_url"], timeout=30)
    except Exception:
        return []
    if status != 200:
        return []
    page = raw.decode("utf-8", "ignore")
    issues = []
    for m in re.finditer(r"(?is)<item\b.*?</item>", page):
        blk = m.group(0)
        lm = re.search(r"(?is)<link>(.*?)</link>", blk)
        dm = re.search(r"(?is)<pubDate>(.*?)</pubDate>", blk)
        if not lm:
            continue
        u = clean(lm.group(1))
        if not re.search(r"/p2/\d{4}/\d{4}-\d{2}-\d{2}/", u):
            continue
        d = None
        if dm:
            try:
                d = email.utils.parsedate_to_datetime(clean(dm.group(1))).date().isoformat()
            except Exception:
                d = None
        if d and d < since:
            continue
        if u in seen:
            continue
        seen.add(u)
        issues.append((u, d))
    for u, d in issues[:8]:
        try:
            st, b, _ = get(u, timeout=25)
        except Exception:
            continue
        if st != 200:
            continue
        ip = b.decode("utf-8", "ignore")
        if not d:
            m2 = re.search(r"(" + CA_TITLE_MONTH + r")\s+(\d{1,2}),\s+(20\d{2})", ip)
            if m2:
                d = norm_date("%s %s %s" % (m2.group(1), m2.group(2), m2.group(3)), "%B %d %Y")
        for m in re.finditer(r'(?is)<a[^>]+href="([^"]*sor-dor\d*[^"]*\.html)"[^>]*>(.*?)</a>', ip):
            href = html_lib.unescape(m.group(1)).strip()
            label = clean(re.sub(r"<[^>]+>", " ", m.group(2)))
            url = urllib.parse.urljoin(u, href)
            if url in seen or not official_host(url, src["domains"]):
                continue
            seen.add(url)
            if len(label) < 12:
                continue
            out.append({"url": url, "title": label[:300], "date_hint": d, "context": label[:300]})
            if len(out) >= src.get("max_items", 30):
                return out
    return out


def discover_au_odata(src, since):
    """澳大利亚联邦立法登记册：按制定日（makingDate）过滤新增条目，URL 用登记册编号页。"""
    import urllib.parse as up
    params = {
        "$filter": "makingDate ge %s" % since,
        "$orderby": "makingDate desc",
        "$top": str(src.get("max_items", 40)),
        "$select": "id,name,makingDate",
    }
    url = src["index_url"] + "?" + up.urlencode(params, safe="$,' ")
    try:
        status, raw, _ = get(url, timeout=60)
    except Exception:
        return []
    if status != 200:
        return []
    try:
        data = json.loads(raw.decode("utf-8", "ignore"))
    except Exception:
        return []
    out = []
    for it in data.get("value") or []:
        cid = (it.get("id") or "").strip()
        nm = clean(it.get("name") or "")
        mk = (it.get("makingDate") or "")[:10]
        if not cid or not nm or len(nm) < 10:
            continue
        out.append({"url": "https://www.legislation.gov.au/" + cid, "title": nm[:300],
                    "date_hint": mk or None, "docno": cid, "context": nm[:300]})
    return out


def has(text, words):
    low = text.lower()
    for w in words:
        if w.lower() in low:
            return w
    return None


def doc_no(title, body, url, cand):
    """从原文/标题/URL 提取文号；不猜，取不到返回 None。"""
    if cand.get("docno"):
        return cand["docno"]
    patterns = [
        r"(?:公告|通知|通告|令|法|条例|决定)\s*(?:第)?\s*(\d{4}\s*年第\s*\d+\s*号)",
        r"\b(Trade Notice|Public Notice|Notification|Notice|Decree|Law|Regulation|Directive|Decision)\s*(?:No\.?|No)\s*([0-9A-Z/\-\.]{2,30})",
        r"\b((?:EU)\s*\d{4}/\d{1,5})\b",
        r"\b(\d{4}/\d{1,5})\s*(?:sayılı|numaralı)",
        r"\b(20\d{2}-\d{4,6})\b",
        r"\b(CELEX\s*[0-9A-Z]+)\b",
    ]
    s = (title or "") + " " + (body or "")[:3000]
    for p in patterns:
        m = re.search(p, s, re.I)
        if m:
            return clean(" ".join(x for x in m.groups() if x))
    return None


def compile_rule(cand, body, src, known, fam_set):
    """编译成规则对象；返回 (rule, None) 或 (None, held_reason)。

    精度优先：宁可 held，不收蹭词条目。标题无信息量、题材非出海、
    无发布日/文号锚点、或在正文深处偶发 3C 词的，一律不收。
    """
    title = clean(cand.get("title") or "")
    if not title or has(title.lower(), TITLE_LINK_NOISE):
        return None, "no_title:标题为泛链接或空标题"
    # 证据窗口：标题 + 正文首 1600 字，避免全文深处偶发词造成误判
    head = (title + " " + re.sub(r"\s+", " ", body or "")[:1600]).strip()
    text = (title + " " + (body or "")).strip()

    if has(title[:600], KW_OUT_HARD):
        return None, "out_of_scope:命中硬排除题材"
    if has(head[:1200], ["招标公告", "招标", "中标", "任免", "职称"]):
        return None, "out_of_scope:命中个案排除词"
    # 软排除词（财政/预算/会计/统计…）只在标题既无贸易/管制词、也无 3C 产品词时才生效
    if has(title[:600], KW_OUT) and not (has(title, STRONG_TITLE_KW) or has(title, KW_3C)):
        return None, "out_of_scope:命中非出海题材且标题无贸易/3C证据"
    if not has(title.lower(), GENERAL_ACT_TITLE):
        return None, "case_by_case:标题非普遍适用法规题名"
    k3_title = has(title, KW_3C)
    k3 = k3_title or has(head[:1200], KW_3C)
    if not k3:
        return None, "non_3c:标题与正文首段均未命中3C具体产品词表"
    biz = (has(title, DOC_TITLE_KW) or has(head[:1200], DOC_TITLE_KW)
           or has(title, CATEGORY_MANDATE_KW))
    if not biz:
        return None, "non_trade:标题与正文首段均非贸易/海关/管制/税务题材"
    # 标题主判：无具体 3C 产品词时，标题必须是强贸易/管制法规，或是品类强制义务法规，且正文首段有 3C 产品证据
    if not k3_title and not ((has(title, STRONG_TITLE_KW) or has(title, CATEGORY_MANDATE_KW))
                             and has(head[:1200], KW_3C)):
        return None, "weak_title:标题无3C具体产品词且非强贸易/管制法规"

    role = src.get("role", "dest")
    if role == "home":
        if not has(title, HOME_TITLE_KW) or not has(title, KW_3C):
            return None, "home_scope:中国源仅收标题明确涉3C出口的母国义务"

    duty = has(head[:1600], KW_DUTY)
    if not duty:
        return None, "no_duty:未检出明确企业义务"

    # 维度判定：按证据词命中强度排序（仅看标题与首段）
    scores = {}
    for d, kws in DIM_KW.items():
        hit = has(head[:1600], kws)
        if hit:
            scores[d] = (len(kws) - kws.index(hit), hit)
    if not scores:
        return None, "no_dim:未检出六维证据"
    dim = sorted(scores.items(), key=lambda x: x[1][0], reverse=True)[0][0]
    dim_kw = scores[dim][1]

    # action 与 v5.02 分值锚点（仅看标题与首段）
    if has(head, SANCTION_KW):
        action, sev = "sanction", 90
    elif has(head, AD_KW):
        action, sev = "tariff", 70
    elif has(head, FAVOR_KW) and not has(title, AD_KW):
        action, sev = "exemption", 10
    elif has(head, INVEST_KW):
        action, sev = "license", 60
    elif has(head, CERT_KW):
        action, sev = "cert", 45
    elif has(head, LIC_KW):
        action, sev = "license", 58
    elif dim == "D1" and has(head, ["关税", "税则", "tariff", "duty", "vergisi", "thuế"]):
        action, sev = "tariff", 20
    else:
        action, sev = "obligation", 30

    cond = bool(has(head, COND_KW))
    pub = cand.get("date_hint")
    if not pub:
        m = re.search(r"(20\d{2}[-./年]\d{1,2}[-./月]\d{1,2})", head[:1600])
        if m:
            pub = norm_date(re.sub(r"[年月]", "-", m.group(1)).rstrip("日"))
    eif = cand.get("eif")
    if not eif:
        m = re.search(r"(?:生效|施行|自|entry into force|effective|yürürlüğe|hiệu lực|commences?|commencement)"
                      r"[^\n。.;]{0,40}?(20\d{2}[-./年]\d{1,2}[-./月]\d{1,2})", text[:8000])
        if m:
            eif = norm_date(re.sub(r"[年月]", "-", m.group(1)).rstrip("日"))
    symbol = doc_no(title, body, cand["url"], cand)
    if not pub and not symbol:
        return None, "no_date_or_symbol:无发布日且无文号，不可核验"

    date_basis = "legal" if (eif and cand.get("eif")) or re.search(
        r"(?:生效|施行|entry into force|effective|yürürlüğe|hiệu lực)", text[:8000], re.I) else "official-page"
    if not eif and pub:
        eif = pub  # 无独立施行日时，仅以官方页面日期作日期锚并标注
    jur_cn = JUR_CN.get(src["jur"], src["country"])
    obligation_zh = (OBLIGATION_HOME_ZH if role == "home"
                     else OBLIGATION_ZH[dim].format(jur_cn=jur_cn))

    # family：同文号/同法复用库内 source_family；全新法规才新建无空格族名
    fam = None
    hint_text = (title + " " + (symbol or "")).lower()
    for k, v in known.get("family_by_hint", []):
        if k and k.lower() in hint_text:
            fam = v
            break
    if not fam and role == "home" and "中国法域基线" in known.get("families", set()):
        fam = "中国法域基线"
    if not fam and src["jur"] == "EU" and "欧盟法规" in known.get("families", set()):
        fam = "欧盟法规"
    if not fam:
        # 一部法规一条族：有文号用文号，没有就用标题归一化后的哈希。
        # 以前按「法域+维度」建族（AUTO-TR-D1），同国同维度的十几部不同法规被算成一族、
        # 只按最高一条计分，其余条目入了库却不进分（2026-12-27 修正）。
        key2 = (symbol or re.sub(r"[^0-9a-z\u4e00-\u9fa5]+", "", title.lower())[:48] or cand["url"])
        fam = "AUTO-%s-%s" % (src["jur"], hashlib.sha1(key2.encode("utf-8")).hexdigest()[:8])
    if fam not in fam_set and fam not in known.get("families", set()):
        fam_set.add(fam)

    # 稳定 ID：同源 URL / 文号哈希，保证日更幂等
    key = (symbol + "|" + cand["url"]) if symbol else cand["url"]
    rid = "AUTO-%s-%s" % (src["jur"], hashlib.sha1(key.encode("utf-8")).hexdigest()[:10].upper())
    if rid in known.get("ids", set()):
        return None, "duplicate_id:库内已有同法"
    if symbol and symbol in known.get("symbols", set()):
        return None, "duplicate_symbol:库内已有同文号"

    basis = "%s｜文号：%s｜发布日：%s｜施行日：%s（%s）｜原文证据：%s｜%s" % (
        obligation_zh, symbol or "官方页未载文号", pub or "未标注", eif or "未标注",
        "立法正文" if date_basis == "legal" else "官方页面日期",
        (title[:180] or body[:180]), RUBRIC)

    # 拟议规则/征求意见稿不是已生效义务，标 not-yet 交给 score 的生效日门控挡在当期计分外。
    proposed = has(head[:1600], ["征求意见", "拟议", "草案", "proposed", "draft",
                                "consultation", "taslak", "taslak metin", "proyecto de"])
    if proposed or (eif and eif > today_str()):
        status = "not-yet"
    else:
        status = "in-force"

    rule = {
        "id": rid, "name": ("%s · %s" % (jur_cn, title[:90])).strip(),
        "jur": src["jur"], "country": jur_cn, "dim": dim, "action": action,
        "severity": sev, "basis": basis, "obligation": obligation_zh,
        "source": cand["url"], "source_level": "direct",
        "effective_from": eif, "status": status,
        "review_days": 30, "family": fam, "date_basis": date_basis,
        "role": role, "cond": cond, "symbol": symbol,
        "published": pub, "title_orig": title[:300],
        "dim_basis": "原文证据 " + dim_kw, "hit_3c": k3, "hit_duty": duty,
        "severity_rubric": RUBRIC, "auto": True, "from_engine": "auto_ingest-v1",
    }
    return rule, None


def scope_of(rule, all_countries):
    if rule["jur"] == "EU":
        return [c for c in EU_MEMBERS + EEA_EXTRA if c in all_countries]
    cn = rule.get("country") or JUR_CN.get(rule["jur"])
    return [cn] if cn in all_countries else []


def fetch_cand(c, src):
    try:
        st, raw, final = get(c["url"], timeout=20)
        return c, st, raw, final, None
    except Exception as e:
        return c, None, None, None, str(e)[:100]


def main():
    from concurrent.futures import ThreadPoolExecutor
    argv = sys.argv[1:]
    since = (datetime.now(CST) - timedelta(days=14)).date().isoformat()
    if "--since" in argv:
        since = argv[argv.index("--since") + 1]
    days_override = None
    if "--days" in argv:
        days_override = int(argv[argv.index("--days") + 1])
    dry = "--dry" in argv
    day = today_str()
    day_dir = RAW / day
    day_dir.mkdir(parents=True, exist_ok=True)

    meta = load_json(DATA / "rules_meta.json", {"rules": []})
    acc = load_json(DATA / "auto_rules.json", {"rules": [], "held": []})
    held_old = acc.get("held", []) + load_json(DATA / "auto_held.json", {}).get("items", [])
    acc_rules = acc.get("rules", [])

    known = {
        "ids": {r["id"] for r in meta.get("rules", [])} | {r["id"] for r in acc_rules},
        "symbols": {r.get("symbol") for r in meta.get("rules", []) if r.get("symbol")}
                   | {r.get("symbol") for r in acc_rules if r.get("symbol")},
        "families": {r.get("source_family") or r.get("family") for r in meta.get("rules", [])},
        "family_by_hint": [],
    }
    for r in meta.get("rules", []):
        s = (r.get("source_family") or r.get("family") or "").strip()
        if s and s not in known["families"]:
            known["families"].add(s)
    # 库内族名若自带可识别文号（如 2023/1542、47 CFR Part 15、DGFT FTP），
    # 新法命中同一文号时直接复用该族名，避免同法另起新名
    for f in known["families"]:
        m = re.search(r"(\d{4}/\d{1,5}|\d{2,3}\s*CFR\s*Part\s*\d+|DGFT FTP)", f, re.I)
        if m:
            known["family_by_hint"].append((m.group(1), f))
    fam_set = set()

    countries = load_json(DATA / "countries.json", {})
    all_countries = [x["country"] for t in ("A", "B") for x in countries.get(t, [])]
    existing_urls = {r.get("source") for r in meta.get("rules", [])} | \
                    {r.get("source") for r in acc_rules}
    existing_titles = {clean(r.get("title_orig") or r.get("name") or "")[:80]
                       for r in meta.get("rules", [])} | \
                      {clean(r.get("title_orig") or r.get("name") or "")[:80] for r in acc_rules}

    new_rules, held_today, stats = [], [], {}
    for src in AUTO_SOURCES:
        if src.get("enabled") is False:
            continue
        t0 = time.time()
        src_run = dict(src)
        if days_override:
            src_run["days_back"] = days_override
            src_run["max_items"] = max(src.get("max_items", 40), days_override * 12)
        try:
            if src["kind"] == "sparql":
                cands = discover_cellar(src_run, since)
            elif src["kind"] == "boe":
                cands = discover_boe(src_run, since)
            elif src["kind"] == "bgbl":
                cands = discover_bgbl(src_run, since)
            elif src["kind"] == "ca_gaz":
                cands = discover_ca_gaz(src_run, since)
            elif src["kind"] == "au_odata":
                cands = discover_au_odata(src_run, since)
            elif src["kind"] == "feed":
                cands = discover_feed(src_run, since)
            else:
                cands = discover_html(src_run, since)
        except Exception as e:
            stats[src["id"]] = {"error": str(e)[:140]}
            print("  ! %-12s 发现失败：%s" % (src["id"], str(e)[:120]))
            continue
        n_ok = 0
        # 已在库里/已见过的候选不再写 held：它们不是「没过闸门」，而是「无需再收」，
        # 天天写一条 duplicate_existing 会把真正的拦截原因淹掉。
        to_fetch = [c for c in cands
                    if c["url"] not in existing_urls and clean(c["title"])[:80] not in existing_titles]
        with ThreadPoolExecutor(max_workers=6) as ex:
            fetched = list(ex.map(lambda c: fetch_cand(c, src), to_fetch))
        for c, st, raw, final, err in fetched:
            url = c["url"]
            if err:
                held_today.append({"day": day, "src": src["id"], "url": url,
                                   "title": c["title"][:220], "reason": "fetch:" + err})
                continue
            if st != 200 or not official_host(final, src["domains"]):
                held_today.append({"day": day, "src": src["id"], "url": url,
                                   "title": c["title"][:220], "reason": "not_official_or_%s" % st})
                continue
            body = text_of(raw, url)
            if len(body) < 200:
                held_today.append({"day": day, "src": src["id"], "url": url,
                                   "title": c["title"][:220], "reason": "empty_body:%d" % len(body)})
                continue
            pub = c.get("date_hint") or extract_date(body[:3000], src)
            if pub and pub > day:
                held_today.append({"day": day, "src": src["id"], "url": url,
                                   "title": c["title"][:220], "reason": "future_publication:" + pub})
                continue
            c["date_hint"] = pub
            rule, reason = compile_rule(c, body, src, known, fam_set)
            if not rule:
                held_today.append({"day": day, "src": src["id"], "url": url,
                                   "title": c["title"][:220], "reason": reason})
                continue
            known["ids"].add(rule["id"])
            if rule.get("symbol"):
                known["symbols"].add(rule["symbol"])
            existing_urls.add(url)
            existing_titles.add(clean(c["title"])[:80])
            new_rules.append(rule)
            n_ok += 1
        stats[src["id"]] = {"candidates": len(cands), "accepted": n_ok,
                            "seconds": round(time.time() - t0, 1)}
        print("  %-12s 候选 %3d，新增 %2d，%ss" % (src["id"], len(cands), n_ok, stats[src["id"]]["seconds"]))

    # 与近 120 天 held 合并去重
    seen_h = {(x.get("url"), x.get("reason")) for x in held_old}
    held_all = [x for x in held_old if (x.get("url"), x.get("reason")) not in
                {(y.get("url"), y.get("reason")) for y in held_today}]
    held_all += held_today
    cutoff = (datetime.now(CST) - timedelta(days=120)).date().isoformat()
    held_all = [x for x in held_all if (x.get("day") or "") >= cutoff][-4000:]

    hits = []
    for r in new_rules:
        sc = scope_of(r, all_countries)
        if not sc:
            continue
        hits.append({
            "rule": r["id"], "name": r["name"], "jur": r["jur"],
            "country": r.get("country"), "dim": r["dim"], "action": r["action"],
            "severity": r["severity"], "family": r["family"],
            "basis": r["basis"], "source": r["source"],
            "scope_countries": sc, "n_scope": len(sc),
            "kind": "auto-ingest", "evidence": [],
        })

    out = {
        "day": day, "since": since, "generated_at": now_str(),
        "stats": stats, "new_count": len(new_rules),
        "rules": new_rules, "hits": hits, "held_today": len(held_today),
        "held_items": held_today,
    }
    dump_json(day_dir / "auto_compiled.json", out)

    if not dry:
        # 累积库滚动 730 天，同 ID 覆盖更新
        byid = {r["id"]: r for r in acc_rules}
        for r in new_rules:
            byid[r["id"]] = r
        cutoff730 = (datetime.now(CST) - timedelta(days=730)).date().isoformat()
        # 730 天滚动只针对「爬回来的官报新条目」，防止库无界膨胀。
        # 人工核校登记的批次日规则（from_engine 以 wb_ 开头）是现行法条、不是新抓的增量，
        # 老法规照样约束出口，一律不按天数裁掉（否则 GT/DO 这类 2019–2022 年的技术法规
        # 次日就被清出累积库、分数回跳；2027-01-02 即此）。
        def _keep(r):
            if str(r.get("from_engine") or "").startswith("wb_"):
                return True
            return (r.get("effective_from") or r.get("published") or day) >= cutoff730

        acc_rules = [r for r in byid.values() if _keep(r)]
        dump_json(DATA / "auto_rules.json", {
            "generated_at": now_str(), "count": len(acc_rules), "rules": acc_rules,
        })
        dump_json(DATA / "auto_held.json", {
            "generated_at": now_str(), "count": len(held_all), "items": held_all,
        })

    bydim = {}
    for r in new_rules:
        bydim[r["dim"]] = bydim.get(r["dim"], 0) + 1
    print("自动条目化：新增 %d 条，命中 %d 个关境规则，held %d 条；维度 %s%s" % (
        len(new_rules), len(hits), len(held_today), bydim, "（dry-run）" if dry else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
