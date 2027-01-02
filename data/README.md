# 数据目录说明与数据源台账

本文件说明「关境之间 BORDER SIGHT」平台 `data/` 目录的组织方式、每一个数据源的许可与获取方式、抓取时间范围与留存策略、复核路径与已知限制。读者对象为课程评审老师、数据来源核查者与后续维护者。文件内所有计数以北京时间 2027 年 1 月 2 日发布快照为基准，随日更自动重算，数字由程序写出，不手工维护。

平台面向中国大陆 3C 产品出口企业，回答一个国家或地区在准入、认证、标签、环保、关税、知识产权、数据合规等方向上的强制要求，并把这些要求量化为六维风险系数。数据层因此有三类来源，官方公报与法规库构成法条基础，国际组织数据集构成缺本国通道时的推算基础，官方新闻与通报构成时效信号。三类来源在正文中分节登记，逐源写明机构、入口、获取方式、抓取频率、时间范围与许可条款。

## 一 数据源总览

| 层级 | 数量 | 用途与说明 |
|---|---|---|
| 日更官方源 | 23 | 逐日抓取原文并留档，构成法条基础，同时计入顶栏法规源健康计数 |
| 条目化入口 | 24 | 在 22 个国家或地区的官报与法规库列表页逐日抽取条目，把页面流水转成结构化规则候选 |
| 新闻与公报源 | 110 | 覆盖 88 个法域，用于抓取近 21 日内的监管动态，计入新闻源计数 |
| 外部指标数据集 | 7 | 提供 13 项量化指标，用于没有本国条文通道的国家或地区 |
| 一次性核对源 | 3 | 官网带人机校验或按次更新的清单与年度数据集，改一次性核对并留档 |
| 几何底图 | 1 | 世界边界拓扑数据，用于地图与三维地球 |
| 历史批次留痕 | 3 | 人工审定的规则包入库记录，用于复核条目来源 |

当日采集结果：日更官方源 23 项全部成功，无失败项，最终校验时刻 2027-01-02T20:26:53+0800；规则库 826 条，近 7 日新增收录 84 条；新闻事件累计 127 条，其中近 7 日 40 条。

## 二 法规类日更源台账

23 个日更源按下列规则登记。获取方式一栏写取数协议与文件格式，时间范围一栏写单次抓取覆盖的条目范围，频率一律为每自然日一次，由定时任务在北京时间当日完成。许可一栏为该站点公开发布条款的书面归纳，转载与再发布时须遵守该条。

| 源编号 | 机构与文件 | 类型 | 入口地址 | 获取方式 | 频率 | 时间范围 | 许可 |
|---|---|---|---|---|---|---|---|
| `ustr301` | USTR Section 301 调查 | 官方公告 | `https://ustr.gov/issue-areas/enforcement/section-301-investigations` | HTML 页面直取 | daily | 当日专题页全部在册调查 | 美国联邦政府作品，公有领域，转载须注明出处 |
| `ofac_sdn` | OFAC 特别指定国民与被封锁人员名单 | 清单类 | `https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.CSV` | CSV 导出接口 | daily | 当日全量名单快照 | 美国财政部公开发布，非商业研究与教学使用 |
| `cn_gov_policy` | 中国政府网 最新政策 | 法规原文 | `https://www.gov.cn/zhengce/zuixin/` | HTML 页面直取 | daily | 当日最新政策列表首页 | 中国政府网公开信息，转载须注明来源 |
| `cn_mof_policy` | 财政部 政策发布 | 法规原文 | `https://www.mof.gov.cn/zhengwuxinxi/zhengcefabu/` | HTML 页面直取 | daily | 当日政策发布列表 | 财政部公开信息 |
| `us_fedreg` | 美国联邦公报 最新文件 API | 法规原文 | `https://www.federalregister.gov/api/v1/documents.json?per_page=20&order=newest` | JSON 接口 | daily | 最新 20 条，发布日近 45 天窗口 | 美国联邦政府作品，公有领域 |
| `us_bis_reg` | 美国工业与安全局 出口管理条例（经联邦公报 BIS 机构接口，官网 bis.gov 常年 502） | 法规原文 | `https://www.federalregister.gov/api/v1/documents.json?per_page=20&order=newest&conditions%5Bagencies%5D%5B%5D=industry-and-security-bureau` | JSON 接口 | daily | 最新 20 条，按机构过滤，近 45 天窗口 | 美国联邦政府作品，公有领域 |
| `au_legis_new` | 澳大利亚联邦立法登记 最新 | 法规原文 | `https://www.legislation.gov.au/whats-new` | HTML 页面直取 | daily | 当日新增登记条目 | 澳大利亚联邦立法登记公开信息，CC BY 4.0 |
| `in_dgft` | 印度对外贸易总局 政策通告 | 法规原文 | `https://www.dgft.gov.in/CP/?opt=notification` | HTML 页面直取 | daily | 当日通告列表 | 印度政府公开信息 |
| `de_recht` | 德国联邦法律公报 | 法规原文 | `https://www.bgbl.de/` | HTML 页面直取 | daily | 当日公报期次 | 德国联邦司法部公开信息 |
| `tr_resmi` | 土耳其官方公报 | 法规原文 | `https://www.resmigazete.gov.tr/` | HTML 页面直取 | daily | 当日公报期次 | 土耳其政府公开信息 |
| `ru_pravo` | 俄罗斯官方法律信息门户 | 法规原文 | `http://publication.pravo.gov.ru/` | HTML 页面直取 | daily | 当日公布文件 | 俄罗斯政府公开信息 |
| `vn_legal` | 越南政府法律文书门户 | 法规原文 | `https://vanban.chinhphu.vn/` | HTML 页面直取 | daily | 当日文书列表 | 越南公开法规汇编，教学研究引用 |
| `wto_news` | WTO 新闻与通报 | 官方公告 | `https://www.wto.org/english/news_e/news_e.htm` | HTML 页面直取 | daily | 当日新闻与通报列表 | WTO 公开信息，引用须注明 |
| `wco_news` | 世界海关组织 新闻室 | 官方公告 | `https://www.wcoomd.org/en/media/newsroom.aspx` | HTML 页面直取 | daily | 当日新闻室列表 | WCO 公开信息，引用须注明 |
| `kr_law` | 韩国法制研究院 英文法令库（原 law.go.kr 门户只返 JS 壳，改英文法令库；条目级 lawView.do?hseq=&lang=ENG） | 法规原文 | `https://elaw.klri.re.kr/eng_service/main.do` | HTML 页面直取 | daily | 当日法令条目页 | 韩国政府公开信息 |
| `sg_gov` | 新加坡政府网 政府公报与政策发布 | 官方公告 | `https://www.gov.sg/` | HTML 页面直取 | daily | 当日公报与政策发布 | 新加坡政府公开信息 |
| `sa_uqn` | 沙特官方公报 乌姆库拉 | 法规原文 | `https://www.uqn.gov.sa/` | HTML 页面直取 | daily | 当期公报 | 沙特政府公开信息 |
| `nl_wetten` | 荷兰现行法规数据库 | 法规原文 | `https://wetten.overheid.nl/` | HTML 页面直取 | daily | 当日现行法规更新 | 荷兰政府公开信息 |
| `it_gazzetta` | 意大利共和国官方公报 | 法规原文 | `https://www.gazzettaufficiale.it/` | HTML 页面直取 | daily | 当日公报期次 | 意大利政府公开信息 |
| `es_boe` | 西班牙国家官方公报 | 法规原文 | `https://www.boe.es/` | HTML 页面直取 | daily | 当日公报目录 | 西班牙政府公开信息 |
| `ch_fedlex` | 瑞士联邦法律汇编 | 法规原文 | `https://www.fedlex.admin.ch/` | HTML 页面直取 | daily | 当日联邦法律更新 | 瑞士联邦政府公开信息 |
| `za_gov` | 南非政府网 政府公报 | 官方公告 | `https://www.gov.za/` | HTML 页面直取 | daily | 当日公报 | 南非政府公开信息 |
| `my_mof` | 马来西亚财政部 政策与通告 | 官方公告 | `https://www.mof.gov.my/` | HTML 页面直取 | daily | 当日政策与通告 | 马来西亚政府公开信息 |

登记口径说明三点。第一，源编号在整条管道内唯一，`data/health.json`、`data/raw/<日期>/` 与采集报告中均以该编号定位，便于逐条追溯。第二，机构名后括注的替代入口表示官网存在封锁或长期故障，实际抓取改走同族官方接口，判定依据见第十节。第三，`kind` 取值限于法规原文、清单类、税率类、指数类、企业与判例五类，用于前端分维展示与覆盖表统计。

## 三 抓取方式与校验流程

每日第一步为取原文。程序按源清单逐源请求，超时 60 秒，单源失败重试三次并作指数退避，仍失败则沿用上一次成功取得的原文，同时记录陈旧小时数，从不成功过的源记 `ok=false` 并进入待核清单。取回内容按源编号写入 `data/raw/<北京日期>/`，同目录写元信息文件，记录网址、抓取时刻、字节数、SHA256、ETag 与是否沿用。SHA256 相同即判定该源当日无更新，不重复计入新增。

请求标识采用带项目名与联系地址的浏览器 UA 字符串，其中含平台网址，便于站点管理员识别来源与联系维护者。少量只放行爬虫标识的站点在源清单中标 `ua: plain`，切回朴素的爬虫标识。全程不破解验证码，不伪造来源，不借用非官方镜像。遇到人机校验或网站应用防火墙拦截，一律判该源不可达并从清单撤下，不用技术手段绕过。

第二步为条目化。官报列表页只提供流水页面，程序按各入口的链接规则与日期格式抽出条目，日期以页面标注的发布日为准，不按抓取日推定。条目标题与摘要须同时命中产业词表与法条词族，方可写入规则候选，未命中者写入 `data/auto_held.json` 并注明拦截原因，不进评分。第三条闸门是正文核实，只有能在官方域名内取到条文正文的候选才落为规则，正文缺失者保留在待核实清单。

第三步为发布。程序把当日规则、指标、命中明细与按日读数合并成快照，写入 `data/snapshot.json`，同时归档 `data/snapshot/<日期>.json`。首屏合并包 `data/boot.json` 由同一次发布写出，前端不自算任何计数。

同一事项出现多源并存时按下列优先顺序取舍，顺序写入程序，不靠人工临时判断。第一顺位为该国官方公报刊登的条文原文，第二顺位为该国监管机构的官方订阅源，第三顺位为国际组织通报，例如世界贸易组织的技术性贸易壁垒通报，第四顺位为国际组织数据集，第五顺位为商业数据库摘录。同一事项已有第一顺位证据时，低顺位条目只作为佐证保留，不重复计分。规则编号相同者按施行日与版本号覆盖更新，避免同一条义务两次入库。

采集范围限于公开发布的法规、公报与监管动态，只读取无需登录的页面，不采个人信息，不采企业商业秘密，不在站内存放原始页面副本，只存解析后的条目摘要、发布日期与原文链接，读者据此可回到官方页面核对。

## 四 条目化入口台账

下列 24 个入口在官报或法规库的列表页上按日抽取条目，覆盖 22 个国家或地区，其中英国与日本各有两个入口。回溯窗口多数为 7 天，个别公报出版周期较长者放宽到 45 天，单次候选量上限按站点条目密度设定在 12 至 80 条之间。

| 入口编号 | 法域 | 机构与入口 | 抽取方式 |
|---|---|---|---|
| `AU_FRL` | 澳大利亚 | 联邦立法登记册 OData 接口 `/v1/titles` | 按制定日逐日取新增，条目标识即登记册编号 |
| `BR_RECEITA_NOT` | 巴西 | 联邦税务总局通告 | 列表页抽条目并核对正文 |
| `CA_Gaz2` | 加拿大 | 政府公报第二部 RSS | 逐期目录页再抽 SOR 与 DOR 条目 |
| `CL_ADUANA_CL` | 智利 | 海关总署通告 | 列表页抽条目 |
| `CN_MOF` | 中国 | 财政部政策发布 | 列表页抽条目 |
| `CZ_MFCR` | 捷克 | 财政部法规通报 | 列表页抽条目 |
| `DE_BGBl` | 德国 | 联邦法律公报第一部 | 首页当期条目链接，页头发布日为准 |
| `ES_BOE` | 西班牙 | 国家官方公报按日目录 | 按日目录抽条目，回溯 7 天 |
| `EU_CELLAR` | 欧盟 | 欧盟出版局 SPARQL 接口 | 结构化查询取当日新增 |
| `FR_DOUANE_ACTU` | 法国 | 海关总署新闻与通告 | 列表页抽条目 |
| `GB_HMT_NEWS` | 英国 | 税务信息与影响说明汇编 | 汇编页抽出版物条目 |
| `HR_NN` | 克罗地亚 | 官方公报 | 列表页抽条目 |
| `IN_DGFT` | 印度 | 对外贸易总局政策通告 | 列表页抽条目 |
| `JP_KANPO` | 日本 | 官报 | 按日目录抽条目 |
| `JP_METI_EN` | 日本 | 经济产业省英文发布 | 列表页抽条目 |
| `KZ_GOV_KZ` | 哈萨克斯坦 | 政府网法规与决定 | 列表页抽条目 |
| `NO_LOVDATA` | 挪威 | 法律数据库 | 列表页抽条目，站点拦截期间标注待复测 |
| `NZ_COMCOM` | 新西兰 | 商业委员会决定与指引 | 列表页抽条目 |
| `SI_FU` | 斯洛文尼亚 | 财政管理机构新闻页 fu.gov.si | 列表页抽条目 |
| `TR_RESMI` | 土耳其 | 官方公报 | 按日目录抽条目 |
| `UK_LEG` | 英国 | 立法数据库新增数据源 | 结构化数据源按日取新增 |
| `UY_MEF_NEWS` | 乌拉圭 | 经济财政部新闻 | 列表页抽条目 |
| `UZ_LEX` | 乌兹别克斯坦 | 法律信息门户 | 列表页抽条目 |
| `ZA_GOV` | 南非 | 政府网公报与公告 | 列表页抽条目 |

## 五 一次性核对源与基准数据集

下列数据更新周期为季度、年度或按次，不设日更，采一次性核对后写年度底稿，并在文件内记录版本与核对日。清单类因官网带人机校验，改一次性核对并由联邦公报同族条目承担日常覆盖。

| 数据集 | 提供方 | 版本与数据年份 | 获取方式 | 许可 |
|---|---|---|---|---|
| 全球治理指标 | 世界银行 | 2026 年版，指标年 2025 | 官网 Excel 整表下载 | 开放数据 CC BY 4.0，须署名 |
| 物流绩效指数 | 世界银行 | 2023 年版 | 数据银行 CSV 压缩包 | 开放数据 CC BY 4.0，须署名 |
| 世界发展指标按国序列 | 世界银行 | 各国最新可得，指标年 2002 至 2025 | 数据银行 API 按国取序列 | 开放数据 CC BY 4.0，须署名 |
| 出口管理条例分类 | 美国联邦法规电子版 | 2026-12-10 版 15 CFR 740 附录一 | 法规电子版条文页 | 美国联邦政府作品，公有领域 |
| 实体清单 | 美国工业与安全局，经 trade.gov 综合筛查表 | 2026 年 | 综合筛查表导出 | 美国政府公开数据 |
| 原产地规则严格度底稿 | RCEP 附件三之一、修订版 PEM 公约附录一附件二 | 2022 至 2025 | 协定文本逐条摘录 | 政府间协定文本，公开 |
| 预提税与转让定价速查 | PwC 全球税务摘要 | 2026 年 | 在线速查表逐国摘录 | 商业数据库，仅限教学研究引用，不转售 |
| 涉华贸易措施台账 | 美国联邦公报与海关公告 | 2025 至 2026 各公告 | 公报 PDF 附件逐条提取 | 美国联邦政府作品，公有领域 |
| 设备认证覆盖清单 | 美国联邦通信委员会 | 2026 年 | 官网清单页一次性核对 | 再发布条款待核，站内只存条目摘要与原文链接 |
| 世界边界底图 | Natural Earth | 1:50m 精度 | 公开拓扑数据量化后生成本地路径 | 公有领域 |

一次性源共 3 项在源清单内标 `frequency: once`，即美国联邦通信委员会覆盖清单、世界银行全球治理指标与物流绩效指数；其余基准数据集以批次脚本入库，入库留痕见 `data/wb_*.json` 与 `data/annual/`。

## 六 新闻与公报源台账

110 个源覆盖 88 个法域，均为官方机构站点或其官方订阅接口，无二手媒体与聚合站。抓取方式以订阅源为主，其中 RSS 57 个、Atom 3 个、JSON 接口 2 个，其余 48 个为列表页抽取。语种 37 种，凡站内词表未覆盖的语种，该源只登记备查、不进计分，标记为仅登记。计分源 56 个，仅登记源 54 个。

单次抓取回溯 21 天，单源单次最多取 80 条，日期以条目自带的发布时刻为准。近 7 日窗口内的条目另按事件编号去重累计，形成新闻事件库。

| 法域 | 国家或地区 | 机构 | 入口 | 语种 | 计分口径 |
|---|---|---|---|---|---|
| `AGO` | 安哥拉 | 安哥拉内政部 Ministério do Interior（新闻） | `https://minint.gov.ao/web/noticias` | pt | 仅登记 |
| `ARG` | 阿根廷 | 阿根廷政府新闻门户 argentina.gob.ar（总统府） | `https://www.argentina.gob.ar/noticias` | es | 计分 |
| `ARG` | 阿根廷 | 阿根廷能源国务秘书处（economia/energia） | `https://www.argentina.gob.ar/economia/energia` | es | 计分 |
| `ARM` | 亚美尼亚 | 亚美尼亚政府 政府新闻 | `https://gov.am/en/news-feed` | en | 计分 |
| `AUS` | 澳大利亚 | Australian Treasury 澳大利亚联邦财政部 | `https://www.treasury.gov.au/publication` | en | 计分 |
| `AUS` | 澳大利亚 | Australian Treasury 澳财政部 咨询文件 | `https://www.treasury.gov.au/consultation` | en | 计分 |
| `AUT` | 奥地利 | 奥地利联邦总理府 RIS 开放数据（Bundesrecht 检索） | `https://data.bka.gv.at/ris/api/v2.6/Bundesrecht?Applikation=BrKons&Suchworte=Batterienverordnung` | de | 仅登记 |
| `BEL` | 比利时 | BIPT 比利时邮政与电信研究所 (Institut belge des services postaux et des télécoms) | `https://www.bipt.be` | nl | 仅登记 |
| `BEN` | 贝宁 | 贝宁政府 政府动态 | `https://www.gouv.bj/actualites` | fr | 计分 |
| `BGR` | 保加利亚 | 保加利亚政府 新闻发布 | `https://www.gov.bg/bg/prestsentar/novini/` | bg | 计分 |
| `BHR` | 巴林 | 巴林中央银行 Central Bank of Bahrain（媒体中心 RSS） | `https://www.cbb.gov.bh/ar/media-center/feed/` | ar | 计分 |
| `BLR` | 白俄罗斯 | BELTA 白俄罗斯国家通讯社 | `https://belta.by/rss/` | ru | 仅登记 |
| `BLR` | 白俄罗斯 | 白俄罗斯税务与征收部新闻 | `https://www.nalog.gov.by/news/` | ru | 仅登记 |
| `BRA` | 巴西 | 巴西联邦税务局 新闻 | `https://www.gov.br/receitafederal/pt-br/assuntos/noticias` | pt | 计分 |
| `BRN` | 文莱 | 文莱总检察署 AGC | `https://agc.gov.bn/feed` | en | 计分 |
| `CAN` | 加拿大 | Canada Gazette Part I | `https://gazette.gc.ca/rss/p1-eng.xml` | en | 仅登记 |
| `CAN` | 加拿大 | 加拿大边境服务署 CBSA 新闻（官方 Atom API） | `https://api.io.canada.ca/io-server/gc/news/en/v2?dept=canadaborderservicesagency&sort=publishedDate&orderBy=desc&publishedDate%3E=2021-07-23&pick=50&format=atom&atomtitle=Canada%20Border%20Services%20Agency` | en | 计分 |
| `CHE` | 瑞士 | Schweizerische Eidgenossenschaft / News Service Bund（联邦总理府） | `https://d-nsbc-p.admin.ch/NSBSubscriber/feeds/rss?lang=de&org-nr=1` | de | 仅登记 |
| `CHL` | 智利 | Ministerio de Economía, Fomento y Turismo | `https://www.economia.gob.cl/feed` | es | 仅登记 |
| `CHN` | 中国 | 国家能源局 (National Energy Administration) | `https://www.nea.gov.cn/` | zh | 仅登记 |
| `CHN` | 中国 | 国家认证认可监督管理委员会 CNCA (认监委) | `https://www.cnca.gov.cn/` | zh | 仅登记 |
| `CIV` | 科特迪瓦 | AIP 科特迪瓦通讯社 (Agence Ivoirienne de Presse) | `https://www.aip.ci/feed` | fr | 仅登记 |
| `CIV` | 科特迪瓦 | Douanes CI 科特迪瓦海关 | `https://www.douanes.ci/rss.xml` | fr | 仅登记 |
| `COG` | 刚果(布) | 刚果共和国政府 新闻 RSS | `https://www.gouvernement.cg/feed` | fr | 计分 |
| `CZE` | 捷克 | 捷克财政部 新闻稿 | `https://mf.gov.cz/cs/ministerstvo/media/tiskove-zpravy/2026` | cs | 计分 |
| `DEU` | 德国 | Destatis 联邦统计局 (Statistisches Bundesamt) | `https://www.destatis.de/SiteGlobals/Functions/RSSFeed/DE/RSSNewsfeed/Aktuell.xml` | de | 仅登记 |
| `DNK` | 丹麦 | 丹麦商业署 Erhvervsstyrelsen（新闻） | `https://erhvervsstyrelsen.dk/nyheder` | da | 仅登记 |
| `DOM` | 多米尼加 | 多米尼加总统府（Presidencia de la República） | `https://www.presidencia.gob.do/noticias` | es | 计分 |
| `ECU` | 厄瓜多尔 | Registro Oficial 官方公报 | `https://www.registroficial.gob.ec/feed` | es | 仅登记 |
| `EGY` | 埃及 | 埃及中央银行 新闻与公告 | `https://www.cbe.org.eg/en/news-publications/news/` | en | 计分 |
| `ESP` | 西班牙 | BOE 官方公报 RSS（全部栏目） | `https://www.boe.es/rss/boe.php` | es | 仅登记 |
| `ESP` | 西班牙 | Boletín Oficial del Estado (BOE) | `https://boe.es/eli/eli-update-feed.atom` | es | 仅登记 |
| `EST` | 爱沙尼亚 | 爱沙尼亚政府（英文频道） | `https://valitsus.ee/en/rss-feeds/rss.xml` | en | 计分 |
| `EST` | 爱沙尼亚 | 爱沙尼亚经济与通信部 新闻 RSS | `https://www.mkm.ee/rss-feeds/rss.xml` | et | 仅登记 |
| `ETH` | 埃塞俄比亚 | ENA 埃塞俄比亚通讯社 (Ethiopian News Agency) | `https://www.ena.et/` | en | 计分 |
| `FIN` | 芬兰 | KKV 芬兰竞争与消费者管理局 | `https://www.kkv.fi/en/` | en | 计分 |
| `FIN` | 芬兰 | Traficom 芬兰交通与通信管理局 | `https://www.traficom.fi/en` | en | 计分 |
| `FRA` | 法国 | 法国海关总署 DGDDI | `https://www.douane.gouv.fr/rss.xml` | fr | 仅登记 |
| `FSM` | 密克罗尼西亚 | 密克罗尼西亚联邦政府 | `https://gov.fm/feed` | en | 计分 |
| `GBR` | 英国 | GOV.UK 政府新闻与公告 | `https://www.gov.uk/search/news-and-communications.atom` | en | 计分 |
| `GBR` | 英国 | 英国产品安全与标准办公室 OPSS 公告 | `https://www.gov.uk/government/organisations/office-for-product-safety-and-standards.atom` | en | 计分 |
| `GEO` | 格鲁吉亚 | 格鲁吉亚立法公报 Matsne | `https://matsne.gov.ge/ka/document/feed` | ka | 仅登记 |
| `GHA` | 加纳 | Bank of Ghana 加纳央行 | `https://www.bog.gov.gh/news/feed/` | en | 计分 |
| `GHA` | 加纳 | National Communications Authority (NCA) | `https://nca.gov.gh/feed/` | en | 计分 |
| `GRC` | 希腊 | Ministry of Development (Υπουργείο Ανάπτυξης) | `https://www.mindev.gov.gr/feed/` | el | 仅登记 |
| `HKG` | 中国香港 | 香港特区政府新闻公报（政府新闻网 RSS） | `https://www.info.gov.hk/gia/rss/general_zh.xml` | zh | 仅登记 |
| `HRV` | 克罗地亚 | 克罗地亚网络产业监管局 HAKOM（新闻） | `https://www.hakom.hr/hr/vijesti/24` | hr | 仅登记 |
| `HUN` | 匈牙利 | Magyar Közlöny 官方公报 | `https://magyarkozlony.hu/feed` | hu | 仅登记 |
| `IDN` | 印度尼西亚 | 印度尼西亚贸易部 新闻 RSS | `https://www.kemendag.go.id/rss.xml` | id | 仅登记 |
| `IND` | 印度 | BIS 印度标准局 (Bureau of Indian Standards) | `https://www.bis.gov.in/rss.xml` | en | 计分 |
| `IRL` | 爱尔兰 | 爱尔兰中央银行 新闻 | `https://www.centralbank.ie/news/article` | en | 计分 |
| `IRQ` | 伊拉克 | INA 伊拉克国家通讯社 (Iraqi News Agency) | `https://ina.iq/rssdzen.xml` | ar | 仅登记 |
| `IRQ` | 伊拉克 | 伊拉克中央银行（Central Bank of Iraq） | `https://cbi.iq/news` | ar | 计分 |
| `ISL` | 冰岛 | Stjórnartíðindi B 部（法规公报） | `https://api.stjornartidindi.is/api/v1/rss/b-deild` | is | 仅登记 |
| `ISR` | 以色列 | Government of Israel / PolicyApi (מדיניות ונהלים) | `https://www.gov.il/he/api/PolicyApi/rss/c1d2ec1c-7f78-4d96-a739-1ed90f9e2b4b` | he | 仅登记 |
| `ITA` | 意大利 | 意大利政府 Presidenza del Consiglio | `https://www.governo.it/rss.xml` | it | 仅登记 |
| `JPN` | 日本 | 日本经济产业省 英文新闻 | `https://www.meti.go.jp/english/press/index.html` | en | 计分 |
| `KAZ` | 哈萨克斯坦 | 哈萨克斯坦贸易与一体化部 新闻 | `https://www.gov.kz/org/mti/press/news?lang=en` | en | 计分 |
| `KEN` | 肯尼亚 | Communications Authority of Kenya | `https://www.ca.go.ke/rss.xml` | en | 计分 |
| `KHM` | 柬埔寨 | AKP 柬埔寨新闻社 (Agence Kampuchea Presse) | `https://www.akp.gov.kh/rss.xml` | en | 计分 |
| `KOR` | 韩国 | KCC 新闻页 | `https://www.kmcc.go.kr/user.do?DC=kccNews&pageId=Ma020401` | ko | 仅登记 |
| `KOR` | 韩国 | MOTIE 产业通商部 (산업통상부) | `https://www.motie.go.kr/` | ko | 仅登记 |
| `LAO` | 老挝 | KPL 老挝国家通讯社 (Lao News Agency) 英文版 | `https://kpl.gov.la/En/` | en | 计分 |
| `LKA` | 斯里兰卡 | 斯里兰卡海关 通告 RSS | `https://www.customs.gov.lk/feed/` | en | 计分 |
| `LSO` | 莱索托 | 莱索托政府 新闻 RSS | `https://www.gov.ls/feed` | en | 计分 |
| `LTU` | 立陶宛 | 立陶宛国家税务监察局 VMI（税务新闻） | `https://www.vmi.lt/evmi/mokesciu-naujienos` | lt | 仅登记 |
| `LVA` | 拉脱维亚 | 拉脱维亚立法数据库 likumi.lv 法规 RSS | `https://likumi.lv/rss/sst.xml` | lv | 仅登记 |
| `MAR` | 摩洛哥 | 摩洛哥海关与间接税局 ADII（Actualités） | `https://www.douane.gov.ma/web/adii/actualites` | fr | 计分 |
| `MCO` | 摩纳哥 | 摩纳哥政府新闻 | `https://www.gouv.mc/rss/feed/portail-gouv-actualites-fr` | fr | 仅登记 |
| `MLT` | 马耳他 | 马耳他立法数据库 RSS | `https://legislation.mt/RSS/` | en | 计分 |
| `MMR` | 缅甸 | Global New Light of Myanmar (缅甸国有报社 GNLM) | `https://www.gnlm.com.mm/feed` | en | 计分 |
| `MNE` | 黑山 | 黑山政府 | `https://rss.gov.me` | me | 仅登记 |
| `MNG` | 蒙古 | 政府门户 gov.mn 新闻 | `https://www.gov.mn/news` | mn | 仅登记 |
| `MNG` | 蒙古 | 蒙古国政府门户 Mongolia.gov.mn | `https://www.mongolia.gov.mn/feed` | mn | 仅登记 |
| `MYS` | 马来西亚 | 马来西亚财政部 Kementerian Kewangan Malaysia（Berita & Media） | `https://www.mof.gov.my/portal/berita` | ms | 仅登记 |
| `NAM` | 纳米比亚 | 纳米比亚议会 | `https://www.parliament.na/rss` | en | 计分 |
| `NGA` | 尼日利亚 | FCCPC 联邦竞争与消费者保护委员会 | `https://fccpc.gov.ng/feed/` | en | 计分 |
| `NGA` | 尼日利亚 | 联邦财政部 | `https://www.finance.gov.ng/` | en | 计分 |
| `NLD` | 荷兰 | 荷兰政府 Rijksoverheid 新闻 | `https://www.rijksoverheid.nl/nieuws` | nl | 计分 |
| `NOR` | 挪威 | DSB 挪威民防与应急管理局·电气安全频道（EL-sikkerhet RSS） | `https://www.dsb.no/rss/rss-dsb---el-sikkerhet/` | nb | 仅登记 |
| `NOR` | 挪威 | DSB 挪威民防与应急管理局（新闻 RSS） | `https://www.dsb.no/rss/rss-dsb---aktuelt/` | nb | 仅登记 |
| `NPL` | 尼泊尔 | 尼泊尔国家银行 नेपाल राष्ट्र बैंक（通函归档） | `https://www.nrb.org.np/category/circulars/` | ne | 仅登记 |
| `NZL` | 新西兰 | 新西兰商业委员会 新闻与媒体 | `https://www.comcom.govt.nz/news-and-media/news-and-events/` | en | 计分 |
| `OMN` | 阿曼 | Qanoon 阿曼法律门户 | `https://qanoon.om/feed` | ar | 仅登记 |
| `PAK` | 巴基斯坦 | 巴基斯坦联合通讯社 APP 新闻 RSS | `https://www.app.com.pk/feed/` | en | 计分 |
| `PER` | 秘鲁 | 秘鲁交通通信部 MTC（gob.pe 官方 RSS） | `https://www.gob.pe/busquedas.rss?institucion%5B%5D=mtc&contenido%5B%5D=noticias` | es | 计分 |
| `PER` | 秘鲁 | 秘鲁电信监管局 OSIPTEL（gob.pe 官方 RSS） | `https://www.gob.pe/busquedas.rss?institucion%5B%5D=osiptel&contenido%5B%5D=noticias` | es | 计分 |
| `PRT` | 葡萄牙 | Portal do Governo da República Portuguesa | `https://www.portugal.gov.pt/rss.xml` | pt | 仅登记 |
| `ROU` | 罗马尼亚 | 罗马尼亚政府门户（Guvernul României 新闻） | `https://gov.ro/ro/stiri` | ro | 仅登记 |
| `ROU` | 罗马尼亚 | 罗马尼亚经济部 新闻 RSS | `https://economie.gov.ro/feed/` | ro | 仅登记 |
| `RUS` | 俄罗斯 | Kremlin 总统府法律文件新闻 | `http://kremlin.ru/acts/news` | ru | 仅登记 |
| `RUS` | 俄罗斯 | 俄罗斯总统办公厅 (kremlin.ru) 总统活动新闻 | `http://kremlin.ru/events/president/news` | ru | 仅登记 |
| `SAU` | 沙特阿拉伯 | Umm Al-Qura 官方公报 (أم القرى) | `https://www.uqn.gov.sa/rssFeed/20` | ar | 仅登记 |
| `SGP` | 新加坡 | 新加坡贸工部 新闻室 | `https://www.meti.gov.sg/newsroom/` | en | 计分 |
| `SRB` | 塞尔维亚 | Carina 海关 Aktuelnosti | `https://carina.rs/aktuelnosti/` | sr | 仅登记 |
| `SRB` | 塞尔维亚 | 塞政府矿业与能源部 (Ministarstvo rudarstva i energetike) | `https://www.mre.gov.rs/` | sr | 仅登记 |
| `SUR` | 苏里南 | 苏里南政府 新闻 RSS | `https://www.gov.sr/feed/` | nl | 计分 |
| `SVN` | 斯洛文尼亚 | 斯洛文尼亚金融管理局 新闻 | `https://www.fu.gov.si/novice-stran/` | sl | 计分 |
| `SWE` | 瑞典 | 瑞典政府 新闻发布 | `https://www.regeringen.se/pressmeddelanden/` | sv | 计分 |
| `TLS` | 东帝汶 | 东帝汶司法部 新闻 RSS | `https://www.mj.gov.tl/rss.xml` | pt | 仅登记 |
| `TUR` | 土耳其 | Anadolu Agency 阿纳多卢通讯社（经济频道） | `https://www.aa.com.tr/tr/rss/default?cat=ekonomi` | tr | 仅登记 |
| `TZA` | 坦桑尼亚 | TRA 坦桑尼亚税务局 (Tanzania Revenue Authority) | `https://www.tra.go.tz/news/all` | en | 计分 |
| `TZA` | 坦桑尼亚 | 财政部 MOF 新闻 | `https://www.mof.go.tz/news` | sw | 仅登记 |
| `URY` | 乌拉圭 | 乌拉圭经济财政部 新闻 | `https://www.gub.uy/ministerio-economia-finanzas/comunicacion/noticias` | es | 计分 |
| `USA` | 美国 | Federal Register（美国联邦公报署）检索接口 | `https://www.federalregister.gov/api/v1/documents.json?conditions%5Bpublication_date%5D%5Bgte%5D={TODAY-21D}&conditions%5Bpublication_date%5D%5Blte%5D={TODAY}&per_page=40&order=newest` | en | 计分 |
| `USA` | 美国 | U.S. Department of Energy (美国能源部) | `https://www.energy.gov/rss` | en | 计分 |
| `UZB` | 乌兹别克斯坦 | Lex.uz 法规库 | `https://lex.uz/rss` | uz | 仅登记 |
| `VNM` | 越南 | 越南政府新闻网 经济频道 RSS | `https://baochinhphu.vn/kinh-te.rss` | vi | 计分 |
| `VUT` | 瓦努阿图 | 瓦努阿图政府 新闻与媒体发布 | `https://www.gov.vu/index.php/events/news` | en | 计分 |
| `ZAF` | 南非 | 南非政府 | `https://www.gov.za/rss.xml` | en | 计分 |

## 七 抓取时间范围与留存

各层的回溯窗口与留存策略不同，逐一登记如下。回溯窗口指单次抓取向前覆盖的天数，留存指本地保留的历史长度。

| 数据层 | 单次回溯 | 本地留存 | 依据文件 |
|---|---|---|---|
| 日更官方源原文 | 抓取当日页面全部条目 | 13 天，自 2026-12-19 起 | `data/raw/<日期>/` |
| 官报条目化 | 7 天，公报周期长者 45 天 | 累积库滚动 730 天 | `data/auto_rules.json` |
| 美国联邦公报条目 | 45 天 | 与规则库同寿命 | `data/fedreg_rules.json` |
| 世贸组织技术性贸易壁垒通报 | 10 天，覆盖漏跑与跨时区分发 | 120 天 | `data/eping_recent.json` |
| 消费品召回 | 30 天 | 按月滚动 | `data/recall_watch.json` |
| 新闻与公报 | 21 天 | 事件库累计 127 条，近 7 日 40 条 | `data/news_delta.json`、`data/news_total.json` |
| 外部指标 | 不回溯，取最新发布版 | 随批次覆盖 | `data/indicators.json` |
| 规则库 | 不回溯，按施行日与发布日入档 | 施行日跨度 1980-01-01 至 2027-03-01，发布日跨度 1996-03-20 至 2026-12-28 | `data/rules_meta.json` |
| 按日快照 | 不回溯，逐日追加 | 自 2026-12-28 起 7 份日归档 | `data/snapshot/` |
| 年度底稿 | 不回溯，按年核对 | 按年保留 | `data/annual/` |

需要说明三点。第一，规则库的 730 天滚动只作用于自动抓回的官报条目，人工审定的规则包不受裁撤，以免历史法条被误清。第二，世贸组织通报的留存 120 天用于判定当日新增与日历复用，超出留存期的条目已并入规则库，不再重复计数。第三，召回条目不另立规则，因为召回是对既有标准的执法结果，重复立规会造成同一义务两次计分，故只在总览页作时效条带展示。

## 八 计数口径与时区

平台所有日期均为北京时间，快照日为发布当日，跨日以北京时间零点为界。首屏四张计数卡统一为累计存量加大字、近 7 日增量作角标，两个数字含义不同，不互相替代。规则条数为规则编号去重后的总数，当日 822 条，其构成为结构化条文库 687 条、世贸组织通报 89 条、联邦公报当日条目 50 条，扣同号重复 4 条。新闻条数为事件编号去重后的累计值，不用当日增量表长度代替，因为增量表只保留 300 条滚动记录。

国家或地区的统计单位为 191 个，含中国香港，凡对外文案一律写国家或地区。分档口径为 A 层 81 个，具备本国官方公报或本地规则库通道，六维直接计算；B 层 110 个，暂无本国条文通道，以国际指标推算。规则库覆盖 108 个法域代码，其中含欧盟与国际协定等非单一国家代码，覆盖台账记录有规则的国家或地区为 100 个。覆盖结构为 17 个具备日更与规则包双通道、95 个仅有规则包、79 个暂缺本国条文。

## 九 数据文件清单

### 9.1 网站直接读取的数据

| 文件 | 内容 |
|---|---|
| `boot.json` | 首屏合并包，把快照、规则条数、时间线、国家或地区档位、评分配置、按日读数与采集状态合并为一个请求 |
| `snapshot.json` | 当日快照，记录每个国家或地区六维分值、命中法规条目与指标观测值 |
| `snap_hits.json` | 命中明细，逐条记录哪一条法规在哪个国家或地区生效并在评分中起作用 |
| `rules_meta.json` | 法规规则库，每条含维度、法域、施行日、分值、条文依据与原文链接 |
| `countries.json` | 191 个国家或地区的分档与代码 |
| `products.json` | 3C 品类树，6 个大类、22 个中类、71 个末级品类，末级关联海关编码与认证要求 |
| `scoring_config.json` | 六维权重与五档分值区间 |
| `indicators.json` | 13 项外部指标的取值、来源与指标年 |
| `kpi_history.json` | 按日记录的全球综合读数，用于首屏折线与较上周比较 |
| `coverage.json` | 覆盖台账，逐个国家或地区记录可用数据源类别与规则条数 |
| `health.json` | 采集状态，记录 23 个日更源当日获取结果、字节数、摘要与陈旧时长 |
| `glossary.json` | 术语说明，供页面浮层引用 |
| `examples.json` | 示例企业输入 |
| `changelog.json` | 版本变更记录 |
| `iso_map.json`、`flag_map.json` | 名称、代码与国旗文件对应关系 |

### 9.2 法规来源数据

| 前缀或文件 | 来源与用途 |
|---|---|
| `auto_rules.json`、`auto_held.json` | 自动条目化的累积入库结果，以及未通过入库条件的候选与原因，后者不进评分 |
| `eping_*.json` | 世贸组织技术性贸易壁垒通报，含条目、成员、标题与滚动留存 |
| `fedreg_rules.json` | 美国联邦公报当日条目，已按 3C 相关性过滤 |
| `news_*.json` | 新闻与公报条目，含增量表、去重记录、计分规则、国家名称对照、104 条源清单与源状态 |
| `fr_watch*.json`、`recall_watch*.json` | 联邦公报与消费品召回的跟踪状态，用于判定当日新增 |
| `held_rules.json` | 已发现但正文尚未核实、暂不计分的条目 |
| `us_trade_measures.json` | 美国涉华贸易措施台账，字段口径见 `us_trade_measures_README.md` |
| `url_official.json`、`url_fix.json` | 官方原文链接清单，以及实测后给出的替换地址 |
| `wb_*.json` | 历史批次的入库留痕与缺口记录 |

### 9.3 空间与几何数据

| 文件 | 内容 |
|---|---|
| `world50m.topo.json` | 1:50m 精度世界边界拓扑数据，241 个边界单元保持原始归属，是生成地图路径的源文件 |
| `world_paths.json` | 由源文件生成的世界边界路径，供平面地图与三维地球使用 |
| `world_dots.json` | 面积较小国家或地区的点位坐标 |
| `globe_geo.json` | 三维地球使用的简化边界 |

### 9.4 子目录

| 目录 | 内容 |
|---|---|
| `snapshot/` | 按日归档的历史快照，文件名即日期 |
| `raw/` | 每日抓取留档，含解析条目清单、与上一日比对结果、采集报告与通报原文摘要，原始页面本身不入库 |
| `annual/` | 年度底稿 |
| `refs/` | 两用物项清单条文摘录，供规则条目核对依据 |

### 9.5 命名约定

文件名一律使用小写字母与下划线。文件名前缀表示数据来源或用途，取值为 `rules_`、`auto_`、`eping_`、`fedreg_`、`news_`、`fr_`、`recall_`、`wb_`。带批次的文件用八位日期后缀，例如 `wb_held_20261230.json` 表示 2026 年 12 月 30 日一次批量入库的留痕。每日更新的文件由程序重写，不手工编辑；需要人工维护的文件在文件内以 `note` 字段说明口径。

## 十 撤源与不接入记录

下列记录用于说明采集边界的判定依据，属于数据合规的一部分。凡官网返回人机校验、网站应用防火墙拦截或长期故障，平台不作技术绕过，改撤源、改同族官方入口或改一次性核对。

| 站点或入口 | 实测结果 | 处置 |
|---|---|---|
| 挪威政府与各部委网站、环境署 | 人机校验页拦截，返回 403 | 判不可达，撤下 |
| 挪威通信管理局 | 防火墙拦截，返回 403 且响应体仅 14 字节 | 判不可达，撤下 |
| 挪威法律数据库 | 返回 405，声明被入侵防御拦截 | 判不可达，保留入口标注待复测 |
| 挪威消费者管理局 | 返回 406 | 判不可达，撤下 |
| 挪威海关 | 列表页可达但条目由脚本渲染，45 条中仅 1 条带日期 | 不具备日期锚定条件，不接入 |
| 挪威计量局 | 页面可达但近 21 天无条目 | 未接入，留观察记录 |
| 挪威民防与应急管理局 | 新闻与电气安全两个订阅源可达，21 天内 3 条 | 接入，替代原央行入口 |
| 挪威央行 | 内容与 3C 合规无交集 | 撤下，理由写入源清单 |
| 美国联邦通信委员会官网清单 | 内容分发网络拦非浏览器请求 | 改一次性核对，日常由联邦公报同族条目覆盖 |
| 美国工业与安全局官网 | 常年返回 502 | 改走联邦公报机构接口 |
| 韩国法令门户 | 只返回脚本壳页 | 改韩国法制研究院英文法令库，条目级可直达 |
| 透明国际腐败感知指数、世界正义工程法治指数 | 站点不可达 | 以世界银行治理指标同维度分项代理，并在指标文件标记为代理 |
| 联合国贸发会议航运连通性指数 | 批量端点文件名校验不通过 | 改用世界发展指标同源汇总口径 |
| 全球新闻检索接口 | 配额限流，频繁返回 429 | 默认关闭，改以 110 个官方源逐源抓取为主 |
| 墨西哥央行通告页 | 页面可达，但每行只有「Texto completo」链接与无日期的 PDF，正文段无任何日期文本 | 本轮不接入，墨西哥仍无新闻入口 |
| 波兰电子通信办公室动态页 | 页面可达，但列表正文无发布日期文本 | 本轮不接入，需换带日期的官方列表 |
| 冰岛宪报正刊目录页 | 页面可达，条目锚文本为「Skoða nánar」（11 字符，不足 12），且仅展示最新一期 | 不接入；平台现役 `api.stjornartidindi.is/api/v1/rss/b-deild` 实测 200、解析 80 条，继续沿用 |

## 十一 复核与复现

复现任一数据点的路径如下。第一步取 `data/health.json`，确认该源当日状态、抓取时刻与字节数。第二步进 `data/raw/<日期>/<源编号>.meta.json`，核对网址、抓取时刻、SHA256 与是否沿用。第三步用同一网址直接访问，比对页面发布日与条目标题。第四步在 `data/rules_meta.json` 或 `data/eping_rules.json` 中定位该条目，核对施行日、维度与条文依据字段。四步全部对齐，方可认定该条数据可追溯。

需要核对覆盖口径时，读 `data/coverage.json` 的 `totals` 段与 `rows` 段；需要核对分档时，读 `data/countries.json` 的 `A` 与 `B` 两段；需要核对指标年份时，读 `data/indicators.json` 的 `_year` 段。三处均由日更程序当日重算，不手工修改。

## 十二 已知限制

第一，49 个新闻源只登记备查、不进计分，原因是站内词表尚未覆盖其语种，或页面为条文索引需另走详情页抓取，该缺口已逐源标注。

第二，B 层 110 个国家或地区没有本国条文通道，其六维分值由国际指标推算，推算方法与代理标记写在 `data/indicators.json` 的 `proxy` 与 `proxy_note` 字段，读者可据以判断可信边界。

第三，实体清单有 39 条无法识别国别，按口径不计入任何国家，不作猜测性归属。

第四，部分新近公布的法条尚未到施行日，规则保留原文并按施行日门控，未生效前不抬升分值。

第五，世贸组织通报的分发日晚于发布日，故设 10 天回溯窗口，极端情况下当日新增可能延后一日体现。

第六，自动条目化只覆盖能取到条文正文的条目，正文缺失者留在待核实清单，因此规则库对部分法域是抽样而非全量，缺口数量见 `data/auto_held.json`。

本文件随日更程序每日核对一次数字，若与站内快照不一致，以 `data/snapshot.json` 的 `meta` 段为准。

## 附录 术语

| 术语 | 含义 |
|---|---|
| 回溯窗口 | 单次抓取向前覆盖的天数，用于容纳漏跑与跨时区分发 |
| 留存 | 本地保留历史记录的长度，超出者合并进规则库或清出 |
| 快照 | 某一北京日期当日全部规则、指标与命中的合并结果 |
| 事件去重 | 同一新闻事件在多个源出现时按事件编号只计一次 |
| 计分源与仅登记源 | 前者内容进六维评分，后者只留档备查不进分 |
| A 层与 B 层 | 前者有本国官方通道直接计算，后者以国际指标推算 |
| 条目化 | 把官报页面上的流水条目转成带维度、施行日与依据的结构化规则 |
| 代理指标 | 原始来源不可达时改用同维度替代指标，并在文件内标记 |
