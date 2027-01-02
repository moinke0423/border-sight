# -*- coding: utf-8 -*-
"""生成 data/rules_orig.json：每条规则的「原文」双语句。

口径：
- 原文语言按法域走：US/GB/CA/AU/IE/IN/SA/AE/SEA 用英文，JP 用日文、KR 用韩文、
  DE/AT 用德文、FR 用\法文、NL 用荷兰文、PL 用波兰文、IT 用意大利文、ES 用西班牙文、
  BR 用葡萄牙文、MX 用西班牙文、VN 用越南文、ID 用印尼文、TH 用泰文、TR 用土耳其文、
  RU 用俄文、CN 用中文、EU 用英文（欧盟法以英文作并列原文）。
- 只写法规的官方名称与条号，不做意译；条号取不到时只给法规名，宁缺勿造。

产物结构：{"<rule_id>": {"l": "<lang>", "o": "<原文>"}}
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent

O = {}


def put(rid, lang, text):
    O[rid] = {"l": lang, "o": text}


def auto(pref, lang, text):
    """按前缀批量填，前缀命中就覆盖到该前缀下所有规则"""
    for rid in ALL_IDS:
        if rid.startswith(pref):
            put(rid, lang, text)


# ───────────────────────── 美国 / 英语法域 ─────────────────────────
put("US-301-L1", "en", "Section 301 of the Trade Act of 1974 (19 U.S.C. §2411) — List 1, 25%")
put("US-301-L2", "en", "Section 301 of the Trade Act of 1974 (19 U.S.C. §2411) — List 2, 25%")
put("US-301-L3", "en", "Section 301 of the Trade Act of 1974 (19 U.S.C. §2411) — List 3, 25%")
put("US-301-L4A", "en", "Section 301 of the Trade Act of 1974 (19 U.S.C. §2411) — List 4A, 7.5%")
put("US-301-REVIEW", "en", "Section 301 of the Trade Act of 1974 (19 U.S.C. §2411) — four-year review")
put("US-301-FL", "en", "Section 301 of the Trade Act of 1974 (19 U.S.C. §2411) — forced-labour action, 12.5%")
put("US-301-EXCL", "en", "Section 301 of the Trade Act of 1974 (19 U.S.C. §2411) — product exclusions")
put("US-301-OVER", "en", "Section 301 of the Trade Act of 1974 (19 U.S.C. §2411) — overcapacity investigation")
put("US-122-SUR", "en", "Section 122 of the Trade Act of 1974 (19 U.S.C. §2132)")
put("US-232-STEEL", "en", "Section 232 of the Trade Expansion Act of 1962 (19 U.S.C. §1862) — steel, aluminium, copper and derivatives")
put("US-232-AUTO", "en", "Section 232 of the Trade Expansion Act of 1962 (19 U.S.C. §1862) — automobiles and parts, 25%")
put("US-232-CHIP", "en", "Section 232 of the Trade Expansion Act of 1962 (19 U.S.C. §1862) — semiconductors and derivatives, 25%")
put("US-232-POLY", "en", "Section 232 of the Trade Expansion Act of 1962 (19 U.S.C. §1862) — polysilicon and derivatives, 15% plus minimum import price")
put("US-TAR-MFN", "en", "Harmonized Tariff Schedule of the United States (HTSUS) — MFN rates")
put("US-AD-CVD", "en", "Tariff Act of 1930, Title VII (19 U.S.C. §1671–1677) — anti-dumping and countervailing duty orders")
put("US-PORT-SUR", "en", "Federal Maritime Commission — carrier surcharges and terminal handling charges")
put("US-FCC-15", "en", "47 CFR Part 15 — Radio Frequency Devices (equipment authorisation)")
put("US-FCC-COMP", "en", "47 CFR §2.911 / FCC Covered List — components of covered entities")
put("US-FCC-ROUTER-BAN", "en", "FCC Covered List — ban on foreign-produced consumer routers")
put("US-FCC-UAS", "en", "FCC Covered List — ban on foreign-produced unmanned aircraft systems and critical components")
put("US-NDAA-889", "en", "John S. McCain National Defense Authorization Act for FY2019, §889 (Pub. L. 115-232)")
put("US-ENTITY-LIST", "en", "BIS Entity List — 15 CFR Part 744, Supplement No. 4")
put("US-EAR-5A002", "en", "Export Administration Regulations — 15 CFR §742.15 / ECCN 5A002 (encryption items)")
put("US-EAR-DEMINIMIS", "en", "Export Administration Regulations — 15 CFR §734.4 de minimis U.S. content rule")
put("US-OFAC-SDN", "en", "OFAC Specially Designated Nationals and Blocked Persons List — 31 CFR Chapter V")
put("US-UFLPA", "en", "Uyghur Forced Labor Prevention Act (Pub. L. 117-78)")
put("US-DG-UN383", "en", "49 CFR Parts 171–180 — lithium battery transport (UN 38.3)")
put("US-LOWVALUE", "en", "19 U.S.C. §1321 — de minimis entry threshold")
put("US-IP-337", "en", "19 U.S.C. §1337 — Section 337 unfair import practices (exclusion orders)")
put("US-IOR", "en", "19 CFR Part 101 / 19 U.S.C. §1484 — importer of record requirements")

# ───────────────────────── 欧盟 ─────────────────────────
put("EU-RED", "en", "Directive 2014/53/EU — Radio Equipment Directive")
put("EU-GPSR", "en", "Regulation (EU) 2023/988 — General Product Safety Regulation")
put("EU-BATT-REG", "en", "Regulation (EU) 2023/1542 — Batteries Regulation")
put("EU-AI-ACT", "en", "Regulation (EU) 2024/1689 — Artificial Intelligence Act")
put("EU-GDPR", "en", "Regulation (EU) 2016/679 — General Data Protection Regulation")
put("EU-CBAM", "en", "Regulation (EU) 2023/956 — Carbon Border Adjustment Mechanism")
put("EU-TARIC", "en", "Council Regulation (EEC) No 2658/87 — TARIC / Common Customs Tariff")
put("EU-PPWR", "en", "Regulation (EU) 2025/40 — Packaging and Packaging Waste Regulation")

# ───────────────────────── 印度 / 东南亚 ─────────────────────────
put("IN-BIS", "en", "Compulsory Registration Scheme (CRS) under the BIS Act 2016 — MeitY electronics order")
put("IN-DGFT", "en", "Foreign Trade (Development and Regulation) Act, 1992 — Foreign Trade Policy and IEC")
put("IN-SCOMET", "en", "SCOMET list — Appendix 3 to Schedule 2 of ITC (HS) Classifications")
put("IN-TARIFF", "en", "Customs Tariff Act, 1975 — basic customs duty and social welfare surcharge")
put("SEA-CUSTOMS", "en", "ASEAN Harmonised Tariff Nomenclature and national customs and conformity regimes")
put("GLOBAL-INCOTERM", "en", "ICC Incoterms® 2020")
put("CN-EXP-CTRL", "zh", "《中华人民共和国出口管制法》《两用物项出口管制条例》")

# ───────────────────────── 日本 ─────────────────────────
JP_DENPA = "電波法（昭和25年法律第131号）"
JP_PSE = "電気用品安全法（昭和36年法律第234号）"
put("JP-DENPA", "ja", JP_DENPA + " 第38条の2（技術基準適合証明）")
put("JP-DENPA-MARK", "ja", JP_DENPA + " 第38条の7（技適マークの表示）")
put("JP-RADIO-LIC", "ja", JP_DENPA + " 第4条・第5条（無線局の免許）")
put("JP-HOMELAND", "ja", JP_DENPA + " 第38条の2の2（特定無線設備）")
put("JP-PSE", "ja", JP_PSE + " 第10条（表示）")
put("JP-PSE-INSPECT", "ja", JP_PSE + " 第9条（適合性検査）")
put("JP-PSE-SALE", "ja", JP_PSE)
put("JP-RECYCLE", "ja", "資源の有効な利用の促進に関する法律（平成3年法律第48号）")
put("JP-ENERGY", "ja", "エネルギーの使用の合理化等に関する法律（昭和54年法律第49号）— トップランナー基準")

# ───────────────────────── 韩国 ─────────────────────────
KR_SAFE = "전기용품 및 생활용품 안전관리법"
KR_RADIO = "전파법"
put("KR-KC-CERT", "ko", KR_SAFE + " 제5조（안전인증）")
put("KR-KC-MARK", "ko", KR_SAFE + " 제9조·제10조（안전인증표시 및 표시 없는 제품 판매금지）")
put("KR-KC-SAFETY", "ko", KR_SAFE + " 제15조（안전확인）")
put("KR-KC-SDOC", "ko", KR_SAFE + "（공급자적합성확인）")
put("KR-RRA", "ko", KR_RADIO + " 제58조의2（적합성평가）")
put("KR-RRA-REG", "ko", KR_RADIO + "（무선설비 등록）")
put("KR-EMC", "ko", KR_RADIO + " 제58조의2（전자파 적합성）")
put("KR-RECYCLE", "ko", "자원의 절약과 재활용촉진에 관한 법률（생산자책임재활용）")

# ───────────────────────── 英国 ─────────────────────────
put("GB-PRMA", "en", "Product Regulation and Metrology Act 2025")
put("GB-UKCA-EE", "en", "Electrical Equipment (Safety) Regulations 2016 (SI 2016/1101)")
put("GB-UKCA-RED", "en", "Radio Equipment Regulations 2017 (SI 2017/1206)")
put("GB-UKCA-EMC", "en", "Electromagnetic Compatibility Regulations 2016 (SI 2016/1091)")
put("GB-REACH", "en", "REACH etc. (Amendment etc.) (EU Exit) Regulations 2019 (SI 2019/758)")
put("GB-BATT", "en", "Batteries and Accumulators (Placing on the Market) Regulations 2008 (SI 2008/2164)")
put("GB-BATT-WASTE", "en", "Waste Batteries and Accumulators Regulations 2009 (SI 2009/890)")
put("GB-WEEE", "en", "Waste Electrical and Electronic Equipment Regulations 2013 (SI 2013/3113)")
put("GB-CE-RECOG", "en", "Product Regulation and Metrology etc. (Amendment) Regulations 2024 (SI 2024/696) — CE recognition")

# ───────────────────────── 加拿大 ─────────────────────────
put("CA-ISED", "en", "Radiocommunication Act (R.S.C., 1985, c. R-2), s.4")
put("CA-ISED-TECH", "en", "Radiocommunication Act (R.S.C., 1985, c. R-2), s.6 — RSS / ICES standards")
put("CA-EE-ON", "en", "Ontario Electrical Safety Code, O. Reg. 164/99")
put("CA-EE-BC", "en", "Electrical Safety Regulation (B.C. Reg. 19/2016) — Technical Safety BC")
put("CA-BATT-ON", "en", "Batteries and Cell Batteries (Producer Responsibility), O. Reg. 30/20 (Ontario)")
put("CA-BATT-NB", "en", "Designated Materials Regulation — New Brunswick (Clean Environment Act)")
put("CA-HEALTH-EE", "en", "Canada Consumer Product Safety Act (S.C. 2010, c. 21) — electrical products guidance")

# ───────────────────────── 澳大利亚 ─────────────────────────
put("AU-EESS-QLD", "en", "Electrical Safety Act 2002 (Qld) — in-scope electrical equipment")
put("AU-RCM-MARK", "en", "AS/NZS 4417 series — Regulatory Compliance Mark (RCM)")
put("AU-ACMA", "en", "Radiocommunications Equipment (General) Rules 2021 (F2021L00661)")
put("AU-EMC", "en", "Radiocommunications (Electromagnetic Compatibility) Standard 2017 — ACMA general equipment rules")
put("AU-ACL-STD", "en", "Competition and Consumer Act 2010, Sch 2 (Australian Consumer Law) — mandatory safety standards")

# ───────────────────────── 巴西（葡萄牙文） ─────────────────────────
put("BR-ANATEL", "pt", "Resolução ANATEL nº 715/2019 — certificação de produtos de telecomunicações")
put("BR-ANATEL-RF", "pt", "Ato ANATEL nº 950/2018 — requisitos técnicos de equipamentos de radiocomunicação")
put("BR-ANATEL-5G", "pt", "Ato ANATEL nº 3151/2021 — requisitos técnicos de terminal 5G NR")
put("BR-INMETRO", "pt", "Portaria INMETRO nº 371/2009 — certificação compulsória de eletrodomésticos")
put("BR-INMETRO-AV", "pt", "Portaria INMETRO nº 148/2018 — equipamentos de áudio e vídeo (SNI)")
put("BR-ROHS", "pt", "Portaria INMETRO nº 267/2021 — restrição de substâncias perigosas (RoHS)")

# ───────────────────────── 墨西哥（西班牙文） ─────────────────────────
put("MX-NOM001", "es", "NOM-001-SCFI-2018 — Aparatos electrodomésticos, requisitos de seguridad")
put("MX-NOM024", "es", "NOM-024-SCFI-2013 — Información comercial para productos electrónicos")
put("MX-NOM-CELL", "es", "NOM de telefonía móvil — requisitos de conformidad 2026")
put("MX-IMPORT-REG", "es", "Padrón de Importadores — Reglamento General de la Ley Aduanera")

# ───────────────────────── 越南（越南文） ─────────────────────────
put("VN-MIC-TAC", "vi", "Thông tư 02/2024/TT-BTTTT — Phụ lục I, chứng nhận hợp quy thiết bị")
put("VN-MIC-SDOC", "vi", "Thông tư 02/2024/TT-BTTTT — Phụ lục II, công bố hợp quy")
put("VN-QCVN117", "vi", "QCVN 117:2024/BTTTT — thiết bị đầu cuối và vô tuyến")
put("VN-QCVN127", "vi", "QCVN 127:2021/BTTTT — thiết bị đầu cuối 5G NR")
put("VN-QCVN132", "vi", "QCVN 132:2022/BTTTT — an toàn điện thiết bị công nghệ thông tin")
put("VN-QCVN101", "vi", "QCVN 101:2020/BTTTT — pin lithium cho thiết bị cầm tay")
put("VN-QCVN18", "vi", "QCVN 18:2022/BTTTT — tương thích điện từ thiết bị vô tuyến")
put("VN-ENERGY", "vi", "Nhãn năng lượng — Nghị định 21/2011/NĐ-CP và Thông tư 36/2016/TT-BCT")

# ───────────────────────── 印尼（印尼文） ─────────────────────────
put("ID-SDPPI", "id", "Peraturan Menteri Komunikasi dan Informatika — sertifikasi perangkat telekomunikasi")
put("ID-SDPPI-RLAN", "id", "Sertifikasi perangkat WLAN — standar teknis Komdigi")
put("ID-SNI-AV", "id", "SNI wajib perangkat audio video — Permenperin")
put("ID-SNI-BATT", "id", "SNI wajib baterai primer — Permenperin")
put("ID-SNI-ESDM", "id", "SNI wajib produk ketenagalistrikan dan tanda SNI — Kementerian ESDM")

# ───────────────────────── 泰国（泰文） ─────────────────────────
put("TH-TISI-LAW", "th", "พ.ร.บ. มาตรฐานผลิตภัณฑ์อุตสาหกรรม พ.ศ. 2511 (มอก. ภาคบังคับ)")
put("TH-TIS-1529", "th", "มอก. 1529-2561 — เครื่องปรับอากาศ: ความปลอดภัย")
put("TH-TIS-60335", "th", "มอก. 60335 — เครื่องใช้ไฟฟ้าในบ้าน: ความปลอดภัย")
put("TH-TIS-1195", "th", "มอก. 1195 — เครื่องใช้ไฟฟ้าเสียงและภาพ: ความปลอดภัย")
put("TH-TIS-ENERGY", "th", "มอก. 2134-2565 — ประสิทธิภาพพลังงาน เครื่องปรับอากาศและตู้เย็น")

# ───────────────────────── 沙特 / 阿联酋（英文发布） ─────────────────────────
put("SA-SABER", "en", "SABER platform — Product Certificate of Conformity (PCoC) and Shipment CoC")
put("SA-LVE", "en", "SASO Technical Regulation — Low Voltage Electrical Equipment")
put("SA-BATT", "en", "SASO Technical Regulation — Electrical Batteries")
put("SA-ROHS", "en", "SASO Technical Regulation — Restriction of Hazardous Substances")
put("SA-TELECOM", "en", "SASO/CITC Technical Regulation — Telecommunications Equipment")
put("AE-TDRA", "en", "TDRA Type Approval Regime — telecommunications equipment")
put("AE-TDRA-TS", "en", "TDRA TRA Technical Specification TS-001 — health and safety")
put("AE-TDRA-REG", "en", "TDRA registration of telecommunications equipment suppliers")

# ───────────────────────── 土耳其（土耳其文） ─────────────────────────
put("TR-CE", "tr", "CE İşareti Yönetmeliği — ürünlere CE işareti ilişkin usul ve esaslar")
put("TR-TAREKS-RED", "tr", "TAREKS — Telsiz ve Telekomünikasyon Terminal Ekipmanları Yönetmeliği (RED)")
put("TR-TAREKS-LVD", "tr", "TAREKS — Elektrikli Ekipman Yönetmeliği (LVD) ve EMC Yönetmeliği")
put("TR-TAREKS-BATT", "tr", "TAREKS — Atık Pil ve Akümülatörlerin Kontrolü Yönetmeliği")

# ───────────────────────── 俄罗斯 / EAEU（俄文） ─────────────────────────
put("RU-EAC-LVD", "ru", "ТР ТС 004/2011 — О безопасности низковольтного оборудования")
put("RU-EAC-EMC", "ru", "ТР ТС 020/2011 — Электромагнитная совместимость технических средств")
put("RU-EAC-ROHS", "ru", "ТР ЕАЭС 037/2016 — Об ограничении применения опасных веществ")
put("RU-EAC-MARK", "ru", "Решение Комиссии ТС № 711 — знак ЕАС")

# ───────────────────────── 德国（德文） ─────────────────────────
DEP_DG = {}
for rid, sec in [("DE-VERPACKDG-REG", "§6"), ("DE-VERPACKDG-SYSTEM", "§7"), ("DE-VERPACKDG-DATA", "§9"),
                 ("DE-VERPACKDG-VOLL", "§10"), ("DE-VERPACKDG-MARK", "§4")]:
    put(rid, "de", "VerpackDG " + sec)
for rid, sec in [("DE-BATTDG-REG", "§5"), ("DE-BATTDG-VERKEHR", "§4"), ("DE-BATTDG-OFH", "§7")]:
    put(rid, "de", "BattDG " + sec)
for rid, sec in [("DE-ELEKTROG-REG", "§6"), ("DE-ELEKTROG-MARK", "§9"), ("DE-ELEKTROG-MELD", "§27")]:
    put(rid, "de", "ElektroG " + sec)

# ───────────────────────── 荷兰（荷兰文） ─────────────────────────
NL_WEEE = "Regeling afgedankte elektrische en elektronische apparatuur (BWBR0034782)"
put("NL-WEEE-REG", "nl", NL_WEEE + " — registratie bij NWR")
put("NL-WEEE-RAPPORT", "nl", NL_WEEE + " — jaarlijkse rapportage")
put("NL-VERPAKKING-MELD", "nl", "Regeling verpakking en verpakkingsafval (BWBR0035711) — meldplicht")
put("NL-VERPAKKING-RAPPORT", "nl", "Regeling verpakking en verpakkingsafval (BWBR0035711) — milieurapportage")
put("NL-UPV-MELD", "nl", "Besluit UPV (BWBR0044197, Uitgebreide Producentenverantwoordelijkheid) — meldplicht")
put("NL-UPV-INNAME", "nl", "Besluit UPV (BWBR0044197) — inname- en systeemplicht")
put("NL-BATTERIJ-REG", "nl", "Regeling batterijen en accu's (BWBR0053099) — art. VIII, Verordening (EU) 2023/1542")

# ───────────────────────── 波兰（波兰文） ─────────────────────────
PL_ODP = "ustawa z dnia 14 grudnia 2012 r. o odpadach"
for rid in ["PL-BDO", "PL-BDO-ZMIANA", "PL-BDO-SPRAWOZDANIE", "PL-BDO-NR"]:
    put(rid, "pl", PL_ODP + " — BDO (art. 50)")
put("PL-PAKOWANIE-BDO", "pl", PL_ODP + " — BDO dla wprowadzających opakowania")
put("PL-ZSEE-BDO", "pl", PL_ODP + " — BDO dla wprowadzających sprzęt elektryczny i elektroniczny")
put("PL-ZSEE-FIN", "pl", "ustawa o ZSEE — zabezpieczenie finansowe")
put("PL-BATERIE-BDO", "pl", PL_ODP + " — BDO dla wprowadzających baterie i akumulatory")

# ───────────────────────── 意大利（意大利文） ─────────────────────────
IT_RAEE = "D.Lgs. 14 marzo 2014, n. 49 — RAEE"
put("IT-RAEE-REG", "it", IT_RAEE + " — Registro nazionale AEE")
put("IT-RAEE-DIST", "it", IT_RAEE + " — vendita a distanza")
put("IT-RAEE-INFO", "it", IT_RAEE + " — trasmissione dati al Registro")
put("IT-BATTERIE-REG", "it", "D.Lgs. 188/2008 — pile e accumulatori (registro produttori)")
put("IT-BATTERIE-OLD", "it", "D.Lgs. 188/2008 — registro storico, regime transitorio")
put("IT-CONAI", "it", "D.Lgs. 152/2006, art. 224 — adesione al CONAI")
put("IT-CONAI-CAC", "it", "D.Lgs. 152/2006 — contributo ambientale CONAI (CAC)")
put("IT-RENAP", "it", "RENAP — Registro nazionale produttori (D.Lgs. 152/2006 e DM 2023)")

# ───────────────────────── 西班牙（西班牙文） ─────────────────────────
ES_RAEE = "Real Decreto 110/2015 — residuos de aparatos eléctricos y electrónicos"
put("ES-RAEE-RII", "es", ES_RAEE + " — RII-AEE, registro de productores")
put("ES-RAEE-NUM", "es", ES_RAEE + " — número de registro en facturas y documentos")
put("ES-RAEE-RAPP", "es", ES_RAEE + " — declaración trimestral")
put("ES-BATERIA-RII", "es", "Real Decreto 106/2008 — pilas y acumuladores, RII-PyA")
put("ES-ENVASE-RPP", "es", "Real Decreto 1055/2022 — envases y residuos de envases (RPP)")
put("ES-ENVASE-DECL", "es", "Real Decreto 1055/2022 — declaración anual de envases")
put("ES-REP-REPRESENTANTE", "es", "Real Decreto 1055/2022 — representante autorizado en España")
put("ES-ENVASE-COMERCIAL", "es", "Real Decreto 1055/2022 — envases comerciales e industriales")

# ───────────────────────── 北欧与其他成员国 ─────────────────────────
put("SE-PACK", "sv", "förordning (2018:1463) om producentansvar för förpackningar — 4 kap. 5 §")
put("SE-WEEE", "sv", "förordning (2014:1075) om producentansvar för elutrustning — 28 §")
put("SE-BATT", "sv", "förordning (2025:813) om batterier — 9–11 §")
put("IE-PACK", "en", "European Union (Packaging) Regulations 2014 (S.I. No. 282 of 2014), reg. 13")
put("IE-WEEE", "en", "European Union (Waste Electrical and Electronic Equipment) Regulations 2014 (S.I. No. 149 of 2014), reg. 10(5)")
put("IE-BATT", "en", "European Union (Batteries and Accumulators) Regulations 2014 (S.I. No. 283 of 2014), reg. 17")
put("FI-PACK", "fi", "jätelaki 646/2011, §101 ja §48(1)6")
put("FI-WEEE", "fi", "jätelaki 646/2011, §101 ja §48(1)3")
put("FI-BATT", "fi", "jätelaki 646/2011, §101 ja §48(1)4")
put("GR-PACK", "el", "Ν. 4819/2021, άρθ. 11 §5 και άρθ. 14 (ΕΜΠΑ)")
put("AT-PACK", "de", "AWG 2002 §13g(5) — Verpackungskoordinierungsstelle (edm.gv.at)")
put("AT-WEEE", "de", "EAG-VO §21(1) — Registrierung von Elektro- und Elektronikgeräten")
put("AT-BATT", "de", "Batterienverordnung §22(1) — Registrierung (edm.gv.at)")

# ───────────────────────── 法国（法文，条号从 basis 抽） ─────────────────────────
FR_DEFAULT = "Code de l'environnement — responsabilité élargie du producteur (art. L.541-10 et s.)"
FR_FIX = {
    "FR-IDU": "Code de l'environnement art. L.541-10-13 — identifiant unique (IDU)",
    "FR-IDU-DISPLAY": "Code de l'environnement art. R.541-173 — mention de l'IDU",
    "FR-IDU-BUYER": "Code de l'environnement art. R.541-174 — communication de l'IDU à l'acheteur",
    "FR-TRIMAN": "Code de l'environnement art. L.541-9-3 — signalétique Triman et info-tri",
    "FR-TRIMAN-DECRET": "Décret n° 2021-835 — modalités de la signalétique Triman",
    "FR-EMBALLAGE-EPR": "Code de l'environnement art. L.541-10-1, 1° — filière emballages ménagers et papiers graphiques",
    "FR-DEEE-EPR": "Code de l'environnement art. L.541-10-1, 5° — filière DEEE",
    "FR-BATTERIE-EPR": "Code de l'environnement art. L.541-10-1, 6° — filière batteries et accumulateurs",
    "FR-EPR-TRANSFER": "Code de l'environnement art. L.541-10 — transfert collectif des obligations",
    "FR-PLATEFORME": "Code de l'environnement art. L.541-10-9 — vérification de l'IDU par les plateformes",
    "FR-REP-MANDA": "Code de l'environnement art. L.541-10-4 — mandataire d'un producteur étranger",
}
for rid, txt in FR_FIX.items():
    put(rid, "fr", txt)


def main():
    meta = json.loads((ROOT / "data" / "rules_meta.json").read_text(encoding="utf-8"))
    rules = meta["rules"]
    ids = {r["id"] for r in rules}
    out, miss = {}, []
    for r in rules:
        o = O.get(r["id"])
        if o:
            out[r["id"]] = o
        else:
            miss.append(r["id"])
    (ROOT / "data" / "rules_orig.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    print("原文条目 %d / 规则 %d" % (len(out), len(rules)))
    if miss:
        print("缺原文：", "、".join(miss))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
