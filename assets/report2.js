/* 报告构建器 v5.27：九章结构 + 图表 + 应对方案，章节自带 data 供目录读取 */
(function () {
  function build(env) {
    const S = env.S, E = env.E, w = env.w, DKEYS = env.DKEYS, node = env.node, rows = env.rows;
    const d0 = env.d0, d1 = env.d1, mode = env.mode || "page";
    const esc = env.esc, num = env.num, bandOf = env.bandOf, attrDelta = env.attrDelta;
    const C = window.BSCharts;

    const dimName = { D1: "贸易合规", D2: "地缘政治", D3: "出口管制与两用物项", D4: "物流航运", D5: "合同法务", D6: "资本流动与结算" };
    const MAC = window.BS_MAC || { 极低: "#9CD3E8", 较低: "#8FD9BC", 中等: "#EBD37C", 较高: "#F4B183", 极高: "#EF9A9A" };
    /* 纸面五档：与网页 bandOf 同阈值、同色相，只换成白底可读的马卡龙低饱和版 */
    const bg = (v) => { if (v == null) return "#8a9490"; const b = bandOf(v); return (b && MAC[b.name]) || "#9AA8AD"; };
    const _cut = window.BSCUTS || null;
    const _fx = (v) => (v == null ? "—" : String(Math.round(v * 10) / 10));
    const _rg = (i) => (!_cut ? "" : ["< " + _fx(_cut.c1), _fx(_cut.c1) + "–" + _fx(_cut.c2), _fx(_cut.c2) + "–" + _fx(_cut.c3),
      _fx(_cut.c3) + "–" + _fx(_cut.c4), "> " + _fx(_cut.c4)][i]);
    const lgFive = (extra) => '<div class="lg">' + ["极低", "较低", "中等", "较高", "极高"]
      .map((nm, i) => '<span><i style="background:' + MAC[nm] + '"></i>' + nm + " " + _rg(i) + "</span>").join("") + (extra || "") + "</div>";
    const dt = new Date();
    const pad2 = (n) => (n < 10 ? "0" + n : "" + n);
    const stamp = dt.getFullYear() + "-" + pad2(dt.getMonth() + 1) + "-" + pad2(dt.getDate()) + " " + pad2(dt.getHours()) + ":" + pad2(dt.getMinutes());
    const snapNo = String(S.snap.meta.snapshot || "");
    const repNo = "BS-" + snapNo.replace(/[^0-9]/g, "").slice(-6) + "-" +
      (String(E.name || "NA").match(/[\u4e00-\u9fa5]/g) || ["NA"]).join("").slice(0, 6) + "-" +
      (E.tMode === "range" ? "R" + String(d0).replace(/-/g, "") + "-" + String(d1).replace(/-/g, "") : "D" + String(d0).replace(/-/g, ""));

    const valid = rows.filter((r) => r.s1 != null);
    const hi = valid.slice().sort((a, b) => b.s1 - a.s1)[0];
    const lo = valid.slice().sort((a, b) => a.s1 - b.s1)[0];
    const avg = valid.length ? Math.round(valid.reduce((a, b) => a + b.s1, 0) / valid.length * 10) / 10 : null;
    const allOn = rows.reduce((a, b) => a + b.on.length, 0);
    const dimAvg = {};
    DKEYS.forEach((k) => {
      const v = valid.map((r) => r.dm1[k]).filter((x) => x != null);
      dimAvg[k] = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null;
    });
    const horizon = (() => {
      const now = new Date(d0 + "T00:00:00+08:00");
      const end = new Date(now); end.setMonth(end.getMonth() + 12);
      return S.rules.rules.filter((r) => r.effective_from &&
        new Date(String(r.effective_from).slice(0, 10) + "T00:00:00+08:00") >= now &&
        new Date(String(r.effective_from).slice(0, 10) + "T00:00:00+08:00") <= end)
        .sort((a, b) => (a.effective_from < b.effective_from ? -1 : 1));
    })();

    const CN_NUM = "一二三四五六七八九十";
    const sub_cn = (i) => "（" + (CN_NUM[i] || i + 1) + "）";
    const SEC = [];
    let curNo = 0;
    const add = (o) => { curNo += 1; o.i = curNo; SEC.push(o); };
    const h2 = (t, s) => {
      const t2 = String(t);
      const mc = t2.match(/^([一二三四五六七八九十]+)\u3000(.+)$/);
      if (mc) return '<h2><span class="chn">' + mc[1] + '</span>' + mc[2] + (s ? '<span class="h2s">' + s + '</span>' : '') + '</h2>';
      const mz = t2.match(/^（([一二三四五六七八九十]+)）\u3000(.+)$/);
      if (mz) return '<h3><span class="shn">（' + mz[1] + '）</span>' + mz[2] + (s ? '<span class="h3s">' + s + '</span>' : '') + '</h3>';
      const ms = t2.match(/^(\d+(?:\.\d+)+)\u3000(.+)$/);
      if (ms) return '<h3><span class="shn">' + ms[1] + '</span>' + ms[2] + (s ? '<span class="h3s">' + s + '</span>' : '') + '</h3>';
      return '<h2>' + t2 + (s ? '<span class="h2s">' + s + '</span>' : '') + '</h2>';
    };
    const kv = (k, v) => "<tr><th>" + k + "</th><td>" + v + "</td></tr>";
    const foot = (i) => '<div class="pfoot">关境之间 · BORDER SIGHT　快照 ' + esc(snapNo) + "　规则库 v" +
      esc(S.snap.meta.rule_version) + "　" + esc(repNo) + "　P." + i + "</div>";

    /* ── 地图 ── */
    const mapSVG = (list) => {
      const mark = {};
      list.forEach((r) => { const iso = S.iso[r.m]; if (iso) mark[iso] = r.m; });
      /* 海面：浅底 + 经纬细纹，让整幅地图有制图质感，不再是一块平色 */
      let grid = "";
      for (let x = 20; x < 1000; x += 20) grid += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="412" stroke="#DCE6E4" stroke-width=".4"/>';
      for (let y = 20; y < 412; y += 20) grid += '<line x1="0" y1="' + y + '" x2="1000" y2="' + y + '" stroke="#DCE6E4" stroke-width=".4"/>';
      let plain = "", filled = "", seams = "", picked = "", marks = "";
      Object.keys(S.paths).forEach((iso3) => {
        const c = S.byIso[iso3];
        const v = c ? c.score : null;
        const isM = !!mark[iso3];
        const d = S.paths[iso3];
        if (v == null) {
          plain += '<path d="' + d + '" fill="#B7C4C6" fill-opacity=".12" stroke="#C4D0D1" stroke-width=".45" stroke-opacity=".5"/>';
          return;
        }
        /* 陆地：低饱和填色 + 选中市场压一层淡墨，拉开主次 */
        filled += '<path d="' + d + '" fill="' + bg(v) + '" fill-opacity=".92"/>';
        if (isM) filled += '<path d="' + d + '" fill="#1C5A4C" fill-opacity=".09"/>';
        seams += '<path d="' + d + '" fill="none" stroke="#FFFFFF" stroke-width=".8" stroke-opacity=".9"/>';
        if (isM) picked += '<path d="' + d + '" fill="none" stroke="#1C5A4C" stroke-width="2.8"/>';
        if (isM) {
          const dot = S.dots[iso3];
          if (dot) marks += '<circle cx="' + dot[0] + '" cy="' + dot[1] + '" r="3.4" fill="#1C5A4C"/>' +
            '<text x="' + (dot[0] + 6.4) + '" y="' + (dot[1] + 3.2) + '" font-size="9.4" fill="#123B33" font-weight="700">' + mark[iso3] + "</text>";
        }
      });
      return '<svg viewBox="0 0 1000 412" preserveAspectRatio="xMidYMid meet" style="width:100%;height:80mm">' +
        '<rect x="0" y="0" width="1000" height="412" fill="#F4F7F6"/>' + grid + plain + filled + seams + picked + marks + "</svg>";
    };

    /* ── 规则行 ── */
    const ruleRows = (rids, mar) => rids.map((rid) => {
      const rr = S.ruleMap[rid] || {};
      const ef = String(rr.effective_from || "").replace(/-/g, ".");
      const home = rr.jur === "CN" && mar !== "中国";
      return "<tr><td>" + esc(rr.name || rid) + (home ? ' <span class="tag">母国</span>' : "") +
        '<br><span class="sm">' + esc(rid) + "</span></td>" +
        '<td class="nc">' + esc(rr.dim || "—") + '</td><td class="nc">' + (rr.severity != null ? rr.severity : "—") + "</td>" +
        '<td class="sm">' + esc((rr.basis || "").slice(0, 120)) + (ef ? "（施行 " + ef + "）" : "") + "</td></tr>";
    }).join("");

    /* ═══ 封面 ═══ */
    const A = (E.attrs || {});
    const WL_N = { none: "无射频", bt: "蓝牙单模", dual: "蓝牙＋WiFi 双模" };
    const SH_N = { fob: "整柜 FOB", ddp: "整柜 DDP", mail: "小包直邮" };
    const TM_N = { ok: "已注册", mid: "审查中", none: "未注册" };
    const tmLine = E.markets.map((m) => m + " " + (TM_N[(A.tm || {})[m] || "mid"])).join("、");
    const dl0 = attrDelta(E.markets[0]);
    const dlSeg = DKEYS.filter((k) => dl0[k]).map((k) => k + " " + (dl0[k] > 0 ? "+" : "") + num(dl0[k])).join(" · ") || "全维 0";
    const nmv = (k) => (A[k] == null || A[k] === "" ? "未填" : A[k]);

    add({
      lv: 0, title: "封面与摘要", cls: "cover",
      html: '<div class="cov-k">BORDER SIGHT · 全球合规风险报告</div>' +
        '<h1>' + esc(E.name || "未填写企业名称") + " 出海法律合规风险报告</h1>" +
        '<div class="cov-sub">关境之间 BORDER SIGHT · 3C 消费电子企业出海法律合规风险平台　〔法务咨询版〕</div>' +
        '<div class="cov-line"></div>' +
        '<table class="kv"><tbody>' +
          kv("申报主体", esc(E.name || "未填写")) +
          kv("主营品类", esc(node.name) + "（" + esc(node.id) + "）　HTS " + esc(node.hts_us || "待核")) +
          kv("目标市场", E.markets.join("、") + "（首位为主市场，报告按此顺序展开）") +
          kv("评估窗口", E.tMode === "range" ? d0 + " 至 " + d1 : "单日 " + d0) +
          kv("产品属性", "电池 " + nmv("wh") + " Wh　" + (WL_N[A.wireless] || "未填") +
            "　加密模块：" + (A.crypto === "yes" ? "有" : "无") + "　美源技术 " + nmv("usTech") + "%　" + (SH_N[A.ship] || "未填")) +
          kv("目标国商标", esc(tmLine)) +
          kv("属性调节", esc(dlSeg) + "（只加分值、不乘权重，同维上限 ±12）") +
          kv("口径版本", "规则库 v" + esc(S.snap.meta.rule_version) + "　快照 " + esc(snapNo)) +
          kv("报告编号", esc(repNo) + "　生成 " + stamp) +
        "</tbody></table>" +
        '<div class="cov-nums">' +
          '<div class="cn-i"><u>组合均值</u><b style="color:' + bg(avg) + '">' + num(avg) + "</b><i>0–100</i></div>" +
          '<div class="cn-i"><u>最高市场</u><b style="color:' + bg(hi && hi.s1) + '">' + (hi ? esc(hi.m) : "—") + "</b><i>" + (hi ? num(hi.s1) + " · " + esc(bandOf(hi.s1).name) : "") + "</i></div>" +
          '<div class="cn-i"><u>生效规则</u><b>' + allOn + '</b><i>跨 ' + rows.length + " 个市场</i></div>" +
          '<div class="cn-i"><u>未来 12 月新规</u><b>' + horizon.length + "</b><i>按施行日排序见第七章</i></div>" +
        "</div>" +
        '<div class="two-col"><div class="fx" style="width:46mm">' + C.donut(DKEYS.map((k) => ({ v: w[k] || 0 })), { w: "42mm" }) +
          '<div class="cap">六维权重（可调）</div></div>' +
          '<div><h2>三条最重要结论</h2><ol class="concl">' +
          (hi ? "<li><b>" + esc(hi.m) + "</b> 是本次组合里负担最重的市场，综合 " + num(hi.s1) + " 分（" + esc(bandOf(hi.s1).name) +
            (hi.top ? "），主要来自 " + esc(hi.top) + " " + esc(dimName[hi.top]) + " " + num(hi.dm1[hi.top]) : "") +
            "。进入前先做法域可销售性核查，再谈价格与渠道。</li>" : "") +
          "<li>本品类绑定规则 " + (node.rules || []).length + " 条，所选市场实际生效 " + allOn +
            " 条；逐条判定与处置办法见第三章与第六章。</li>" +
          "<li>" + (horizon.length
            ? "未来 12 个月另有 " + horizon.length + " 条规则开始施行，最早一条 " + esc(horizon[0].name) +
              "（" + String(horizon[0].effective_from).replace(/-/g, ".") + "），出运排期按生效日倒排。"
            : "未来 12 个月规则库没有新的施行节点，按现行义务执行并保持季度复核。") + "</li>" +
          "</ol><p class='sm'>" + esc(env.head || "") + "</p></div></div>" +
        '<div class="cov-foot">本报告由平台按公开法规库自动生成，供内部合规评估与法务沟通使用，不构成正式法律意见。</div>'
    });

    /* ═══ 一、评估结论与风险画像 ═══ */
    add({
      lv: 1, no: "一", title: "先说结论：风险有多高",
      html: h2("一\u3000先说结论：风险有多高", "六维合成 · " + rows.length + " 个目标市场") +
        '<div class="two-col"><div class="fx" style="width:76mm">' + C.radar(dimAvg, { w: "72mm", title: "本次组合的六维均值" }) + "</div>" +
        "<div><p>六个维度按权重合成综合系数：<b>综合 = Σ 维度分 × 维度权重</b>（本次权重 " +
        DKEYS.map((k) => (w[k] || 0).toFixed(2)).join(" / ") + "）。" +
        "组合均值为 <b style='color:" + bg(avg) + "'>" + num(avg) + "</b> 分，属" + esc(bandOf(avg).name) + "区间。</p>" +
        "<p>维度均值里最高的是 " + (function () {
          let top = null; DKEYS.forEach((k) => { if (dimAvg[k] != null && (!top || dimAvg[k] > dimAvg[top])) top = k; });
          return top ? "<b>" + top + " " + dimName[top] + "（" + num(dimAvg[top]) + "）</b>" : "—";
        })() + "，这是本次资源最先要投的方向；最低的是 " + (function () {
          let lw = null; DKEYS.forEach((k) => { if (dimAvg[k] != null && (!lw || dimAvg[k] < dimAvg[lw])) lw = k; });
          return lw ? lw + " " + dimName[lw] + "（" + num(dimAvg[lw]) + "）" : "—";
        })() + "，可维持常规投入。</p>" +
        "<p class='sm'>分数反映“按公开规则应当承担的合规负担”，不等于违法概率；档位只用于横向比较与排序，不作为对赌依据。</p></div></div>" +
        h2("（一）\u3000分市场横向对比", "柱长即系数，色为档位") +
        C.hbar(rows.map((r) => ({ label: r.m, val: r.s1 })), { max: 100 }) +
        h2("（二）\u3000六维热力矩阵", "行是市场，列是维度，看负担集中在哪一列") +
        C.heat(rows.map((r) => ({ label: r.m, dm: r.dm1 })), {}) +
        lgFive('<span><i style="background:#f2f5f4"></i>该维未出分</span>') +
        '<p class="sm">同一行里最深的那一格，就是该市场的"主负担维度"；同一列普遍偏深，说明这一维度是本次组合的共性成本，适合做成标准件一次配置、多国复用。</p>'
    });

    /* ═══ 二、全球风险格局 ═══ */
    add({
      lv: 1, no: "二", title: "全球排位与本次市场的位置",
      html: h2("二\u3000全球排位与本次市场的位置", "全球 · 六维合成") + mapSVG(rows) +
        lgFive('<span><i class="ring"></i>本次所选市场</span>') +
        '<p class="sm">全球综合指数 ' + num(S.snap.index.global) + "（" + S.snap.index.n_scored + "/" + S.snap.index.n_total +
        " 个关境六维齐全）。填色为各国综合系数，深绿描边为本次评估的目标市场。</p>" +
        h2("（一）\u3000课程五维与平台六维的对应", "同一张表，报告与演示统一使用") +
        '<table class="tb"><thead><tr><th>课程风险维度</th><th>平台维度</th><th>关系</th></tr></thead><tbody>' +
        "<tr><td>贸易合规风险</td><td>D1 贸易合规</td><td>一一对应：关税、原产地、认证准入</td></tr>" +
        "<tr><td>地缘政治合规风险</td><td>D2 地缘政治</td><td>一一对应：制裁与清单、投资审查</td></tr>" +
        "<tr><td>—</td><td>D3 出口管制与两用物项</td><td>从地缘政治中单列：母国管制 + 目的地再出口规则</td></tr>" +
        "<tr><td>物流航运合规风险</td><td>D4 物流航运</td><td>一一对应：危险品、港口与航线</td></tr>" +
        "<tr><td>合同法务风险</td><td>D5 合同法务</td><td>一一对应：适用法律、知识产权、经销协议</td></tr>" +
        "<tr><td>资本流动及结算风险</td><td>D6 资本与结算</td><td>一一对应：外汇、跨境支付、税务</td></tr>" +
        "</tbody></table>" +
        h2("（二）\u3000口径：目的地为主体，母国按 15% 混合", "本报告的综合系数怎么来的") +
        "<p>六维系数<b>只由目的地法域</b>的规则与该国指标构成；中国对本国出口商的义务（出口管制、两用物项、数据出境等 13 条）" +
        "单独合成<b>母国出口侧指数</b>，再按 15% 混入综合分：<b>综合 = 目的地加权 × 85% + 母国指数 × 15%</b>。</p>" +
        '<p class="sm">这样既不丢国产化率与出口许可的成本，也不会把中国的市场准入条件误算进目的国风险；点名实体与品类禁令按个案触发，未命中时封顶 70 计。' +
        "同一族法规（同一部法律的申报、检验、登记、罚则）只取族内最高一条计分，其余仍逐条展示，避免同一项义务被重复抬高。</p>"
    });

    /* ═══ 三、逐市场评估 ═══ */
    add({ lv: 1, no: "三", title: "逐市场评估",
      html: h2("三\u3000逐市场评估", "每个目标市场一页，顺序与第一章的排名一致")
        + "<p>下面按综合系数从高到低逐个市场展开："
        + "先给系数与最重维度，再给命中的具体法条，最后给这一市场先做什么。</p>" });

    rows.forEach((r, idx) => {
      const c = r.c;
      const obs = Object.values(c.indicators_used || {}).reduce((a, arr) => a + (arr || []).length, 0);
      const dl = attrDelta(r.m);
      const seg = DKEYS.filter((k) => dl[k]).map((k) => k + " " + (dl[k] > 0 ? "+" : "") + num(dl[k])).join(" · ");
      const rlist = (r.on || []).slice().sort((a, b) => ((S.ruleMap[b] || {}).severity || 0) - ((S.ruleMap[a] || {}).severity || 0));
      add({
        lv: 2, no: sub_cn(idx), title: r.m + " · " + num(r.s1) + " 分",
        html: h2(sub_cn(idx) + "\u3000" + esc(r.m) + " · 综合 " + num(r.s1) + " 分（" + esc(bandOf(r.s1).name) + "）",
          E.tMode === "range" ? d0 + " → " + d1 : d0) +
          '<div class="two-col"><div class="fx" style="width:82mm">' + C.radar(r.dm1, { w: "80mm" }) + "</div>" +
          "<div><table class='kv'><tbody>" +
            kv("风险系数", '<b style="color:' + bg(r.s1) + '">' + num(r.s1) + "</b>　" + esc(bandOf(r.s1).name) +
              (E.tMode === "range" ? "（" + d0 + " 为 " + num(r.s0) + "，变化 " +
                (Math.round((r.s1 - r.s0) * 10) / 10 > 0 ? "+" : "") + (Math.round((r.s1 - r.s0) * 10) / 10) + "）" : "")) +
            kv("最重维度", r.top ? esc(r.top) + " " + esc(dimName[r.top]) + " " + num(r.dm1[r.top]) : "—") +
            kv("生效规则", r.on.length + " / " + (node.rules || []).length + " 条" + (r.born.length ? "，区间内新生效 " + r.born.length + " 条" : "")) +
            kv("观测指标", obs + " 项（WGI 与 LPI，见第八章）") +
            kv("属性调节", esc(seg || "全维 0（六项属性均取中间档）")) +
          "</tbody></table></div></div>" +
          h2("3." + (idx + 1) + ".1\u3000六维分解", "D1–D6，加权后合成综合") +
          '<table class="bar"><tbody>' + DKEYS.map((k) => '<tr><td class="bl">' + k + " " + dimName[k] + "</td>" +
            '<td class="bb"><div class="bt"><div class="bf" style="width:' + (r.dm1[k] == null ? 0 : Math.min(100, r.dm1[k])) +
            "%;background:" + bg(r.dm1[k]) + '"></div></div></td><td class="bn" style="color:' + bg(r.dm1[k]) + '">' + num(r.dm1[k]) + "</td></tr>").join("") +
          "</tbody></table>" +
          h2("3." + (idx + 1) + ".2\u3000命中规则", "按分值排序，前 10 条") +
          '<table class="tb sm9"><thead><tr><th>规则</th><th class="nc">维</th><th class="nc">分</th><th>义务与依据</th></tr></thead><tbody>' +
          (rlist.length ? ruleRows(rlist.slice(0, 10), r.m) + (rlist.length > 10
            ? '<tr><td colspan="4" class="sm">另 ' + (rlist.length - 10) + " 条分值较低或同族已计分的规则未在此列，完整清单见平台企业页与国别页。</td></tr>" : "")
            : '<tr><td colspan="4" class="sm">该品类在本市场没有绑定规则命中，按常规单证与认证推进。</td></tr>') +
          "</tbody></table>" +
          h2("3." + (idx + 1) + ".3\u3000结论与落地动作", "这一市场先做什么") +
          "<p>" + (r.s1 == null ? "六维未齐，暂不出综合系数。" :
            "本市场综合 " + num(r.s1) + " 分，属" + esc(bandOf(r.s1).name) + "区间" +
            (r.top ? "，最重的维度是 " + esc(r.top) + " " + esc(dimName[r.top]) + "（" + num(r.dm1[r.top]) + "）" : "") + "。") +
          "先补齐标注为许可、禁限与申报类的义务，再安排认证与出运排期；具体步骤与责任人在第六章对应卡片里。" +
          (r.born.length ? "区间内有 " + r.born.length + " 条规则新生效，排期要按施行日倒推。" : "") + "</p>"
      });
    });

    /* ═══ 四、专题风险（两页：D1 两项 / 其余三维）═══ */
    const topicRule = (dim, kw) => {
      const out = [];
      rows.forEach((r) => r.on.forEach((rid) => {
        const rr = S.ruleMap[rid] || {};
        if (rr.dim !== dim) return;
        if (kw && !kw.test((rr.name || "") + (rr.basis || "") + (rr.family || ""))) return;
        out.push({ rid: rid, mar: r.m });
      }));
      return out;
    };
    const uniq = (arr) => {
      const seen = {}, out = [];
      arr.forEach((x) => { const k = x.mar + "|" + x.rid; if (!seen[k]) { seen[k] = 1; out.push(x); } });
      return out;
    };
    const blk = (no, title, sub, body, bullets, dim, kw) => {
      const list = uniq(topicRule(dim, kw));
      return h2(no + "\u3000" + title, sub) + body +
        '<ul class="acts">' + bullets.map((x) => "<li>" + x + "</li>").join("") + "</ul>" +
        '<table class="tb sm9"><thead><tr><th>规则</th><th class="nc">维</th><th class="nc">分</th><th>义务与依据</th></tr></thead><tbody>' +
        (list.length ? list.slice(0, 6).map((x) => ruleRows([x.rid], x.mar)).join("")
          : '<tr><td colspan="4" class="sm">本次组合未命中本类规则；该维分值由指标补位，处置按通用清单执行。</td></tr>') +
        "</tbody></table>";
    };

    add({
      lv: 1, no: "四", title: "关税、认证与市场准入",
      html: h2("四\u3000关税、认证与市场准入", "第三章按市场看分，本章按议题看义务") +
        '<p class="sm">同一类义务在多国重复出现时合并成一条处置线，避免逐国重做；具体步骤、责任人与验收标准见第六章对应卡片。</p>' +
        blk("（一）", "关税与原产地", "D1 贸易合规 · 关税型义务",
          "<p>3C 产品的到岸成本由三层叠加：最惠国基础税率、301 与 232 等附加税、以及自贸协定或排除清单带来的减免。" +
          "同一台设备换一个原产地判定，税负可以差十几个百分点；换一个申报归类，可能直接触发查验。" +
          "实务上先固定 HTS 十位与原料来源，再逐项核附加税清单，最后确认原产地证能否主张优惠。</p>",
          ["出运前固定 HTS 十位与申报要素，归类有疑问先申请预裁定。",
           "逐项核 301 与 232 清单和排除清单的有效期，排除到期即恢复加征。",
           "原产地按实质改变判定，保留原料发票与工序记录以备追溯。",
           "首次进口备好 bond、ISF 与合理注意义务文件包，避免清关中断。"],
          "D1", /301|232|关税|tariff|MFN|原产/i) +
        blk("（二）", "认证与准入", "D1 准入型义务 + 品类认证清单",
          "<p>认证是投放市场的门票，不通过则整批货上不了架。品类树给认证清单（" +
          esc((node.certs || []).join("、") || "该品类暂无标注") + "），规则层给各国对该品类的强制性义务；两者都要在出运前完成。" +
          "认证周期通常长于生产周期，排期要倒推。</p>",
          ["按品类认证清单送样，认证周期通常 6–12 周，与产线排期倒排。",
           "无线与充电产品同时看射频与电气安全两套标准，缺一不能上架。",
           "认证持证人与制造商不一致时，明确责任划分与年度复核责任。",
           "标签与说明书本地语言版本随认证一并送审，避免上市后返工。"],
          "D1", /FCC|CE|认证|标准|certif|授权|license|注册|BIS|PSE|KC/i)
    });

    add({
      lv: 1, no: "五", title: "运输、知识产权与资金结算",
      html: h2("五\u3000运输、知识产权与资金结算", "D4 / D5 / D6 三个维度") +
        blk("（一）", "危险品与运输", "D4 物流航运",
          "<p>带锂电池的 3C 产品按 UN38.3 与运输规则分类：随设备的小容量电芯与单独运输的电池包待遇不同，空运与海运的申报单证也不同。" +
          "运单、MSDS、UN38.3 报告三件套不齐，承运人有权拒收，港口也会扣货。体积能量密度与荷电状态（SoC）是常被忽略的两个申报参数。</p>",
          ["锂电池三件套备齐：UN38.3 报告、MSDS、1.2 米跌落测试记录。",
           "区分设备内含电池、与设备包装在一起、单独电池三种运输条目。",
           "空运核瓦时数与荷电状态，海运核 IMDG 类号与隔离要求。"],
          "D4", null) +
        blk("（二）", "知识产权与合同", "D5 合同法务",
          "<p>商标、专利与外观在目标市场未注册，就没有排他权，也无法用边境扣押或平台投诉下架仿品；" +
          "337 调查、临时排除令这类程序一旦落到自己头上，代价远高于注册成本。" +
          "经销与代工合同要写清 IP 归属、责任方、适用法律与争议解决地，否则纠纷发生时连在哪打都定不下来。</p>",
          ["逐国注册商标与外观，先检索再申请，避免被抢注后反诉。",
           "ODM 与 OEM 合同写清模具、固件、设计的权属与转移条件。",
           "经销协议约定侵权责任分摊与平台投诉配合义务，必要时做海关备案。"],
          "D5", null) +
        blk("（三）", "进口商记录人与结算", "D6 资本与结算",
          "<p>谁做进口商记录人（IOR）决定了谁承担清关责任与合规风险。用平台或第三方做 IOR，短期省事，" +
          "但一旦被追溯，责任会沿链条回到出口方；用自己实体做 IOR，需要当地注册、税号与银行账户。" +
          "结算侧要看外汇管制、收汇时限与汇率敞口，跨境收款路径本身也是合规设计的一部分。</p>",
          ["明确谁做进口商记录人，责任、税号、bond 与追溯风险随主体走。",
           "结算路径与外汇管制匹配，注意收汇时限与汇率敞口。",
           "关联交易定价留存可比性文档，应对转移定价问询。"],
          "D6", null)
    });

    /* ═══ 五、企业应对方案（规则引擎）═══ */
    let advStats = null;
    try {
      const adv = window.BSAdviceSection ? window.BSAdviceSection.build({
        rows: rows, node: node, d0: d0, d1: d1, w: w, S: S, E: E, esc: esc, num: num, bandOf: bandOf
      }) : null;
      if (adv && adv.sections && adv.sections.length) {
        advStats = adv.stats;
        adv.sections.forEach((s) => add({ lv: s.lv, no: s.no, title: s.title, html: s.html }));
      }
    } catch (e) {
      add({ lv: 1, no: "六", title: "企业应对方案", html: h2("六\u3000企业应对方案") + "<p>应对方案引擎未加载，请刷新页面重试。</p>" });
    }

    /* ═══ 六、合规日历 ═══ */
    const p0Soon = rows.flatMap((r) => (r.on || []).map((rid) => S.ruleMap[rid]).filter((rr) => rr && rr.effective_from &&
      String(rr.effective_from).slice(0, 10) > d0 && String(rr.effective_from).slice(0, 10) <= d1));
    add({
      lv: 1, no: "七", title: "未来 12 个月要办的事",
      html: h2("七\u3000未来 12 个月要办的事", "按施行日排序，来源为规则库") +
        (horizon.length
          ? '<table class="tb sm9"><thead><tr><th class="nc">施行日</th><th>规则</th><th class="nc">维</th><th class="nc">分</th><th class="nc">法域</th></tr></thead><tbody>' +
            horizon.slice(0, 40).map((r) => '<tr><td class="nc">' + String(r.effective_from).replace(/-/g, ".") + "</td><td>" + esc(r.name) +
              '</td><td class="nc">' + esc(r.dim || "—") + '</td><td class="nc">' + (r.severity != null ? r.severity : "—") +
              '</td><td class="nc">' + esc(r.jur || "—") + "</td></tr>").join("") +
            (horizon.length > 40 ? '<tr><td colspan="5" class="sm">其余 ' + (horizon.length - 40) + " 条见平台条文检索页。</td></tr>" : "") +
            "</tbody></table>"
          : "<p>未来 12 个月内规则库没有新的施行节点：区间起止的六维分值一致，风险敞口主要由现行规则决定。</p>") +
        '<p class="sm">日历只列已确认施行日的规则；日期未核实的条目不进日历。出运计划、认证送样与合同签署节点按这些日期倒排；' +
        "一有未生效规则登记，重跑本报告即可看到分数变化。" +
        (p0Soon.length ? "本次窗口内另有 " + p0Soon.length + " 条规则生效，已计入第三章对应市场的分值变化。" : "") + "</p>"
    });

    /* ═══ 七、指标观测 ═══ */
    const indAll = [];
    rows.forEach((r) => DKEYS.forEach((k) => ((r.c.indicators_used || {})[k] || []).forEach((i) =>
      indAll.push({ m: r.m, k: k, id: i.id, raw: i.raw, sc: i.score, proxy: i.proxy }))));
    add({
      lv: 1, no: "八", title: "打分用的原始数据",
      html: h2("八\u3000打分用的原始数据", "规则层之外由指标补位") +
        "<p>指标与规则分轨：规则层没覆盖到的维度，用世界银行 WGI（治理）与 LPI（物流绩效）折算补位，" +
        "原始值、折算分、来源三列留痕，可逐行复核。代理使用（proxy）表示该项借用相邻指标而非原生统计。</p>" +
        '<table class="tb sm9"><thead><tr><th class="nc">市场</th><th class="nc">维</th><th>指标</th><th class="nc">原始值</th><th class="nc">折算</th><th>来源</th></tr></thead><tbody>' +
        (indAll.length ? indAll.slice(0, 46).map((x) => '<tr><td class="nc">' + esc(x.m) + '</td><td class="nc">' + x.k +
          "</td><td>" + esc(x.id) + '</td><td class="nc">' + num(x.raw, 3) + '</td><td class="nc">' + num(x.sc) +
          '</td><td class="sm">' + esc(((S.indMeta || {})[x.id] || {}).source || "") + (x.proxy ? "（代理）" : "") + "</td></tr>").join("")
          : '<tr><td colspan="6" class="sm">本次所选市场没有使用指标补位，六维全部由规则层给出。</td></tr>') +
        (indAll.length > 46 ? '<tr><td colspan="6" class="sm">其余 ' + (indAll.length - 46) + " 项见平台数据页。</td></tr>" : "") +
        "</tbody></table>"
    });

    /* ═══ 八、方法与依据 ═══ */
    add({
      lv: 1, no: "九", title: "怎么算的、依据在哪",
      html: h2("九\u3000怎么算的、依据在哪", "从条文到数字的四步") +
        "<p><b>第一步 归一化。</b>每条规则带一个 0–100 的基准分（severity），由措施形态决定：禁止与列入清单最高，" +
        "许可与认证次之，申报与罚则再次。指标类先按五档锚点折算成同一量纲：20 / 40 / 60 / 78 / 90。</p>" +
        "<p><b>第二步 族内去重。</b>同一部法律拆出的申报、检验、登记、罚则视为一族，只取族内最高一条进入计算，" +
        "避免同一项义务被重复抬高维度底分。</p>" +
        "<p><b>第三步 维度聚合。</b>最高项定底，其余溢出式抬高：</p>" +
        '<div class="formula">S = M + 0.30 × (100 − M) × (1 − ∏(1 − s<sub>i</sub>/100))</div>' +
        "<p>其中 M 为该维最高项分值，s<sub>i</sub> 为其余各项。一条 60 分规则单独就是 60，再加一条 45 分规则只到 " +
        "60 + 0.30×40×0.45 ≈ 65.4，不会两条一叠就翻倍。</p>" +
        "<p><b>第四步 六维合成。</b>六维齐全才出综合分，缺一维不出分并单列：</p>" +
        '<div class="formula">E = Σ w<sub>d</sub> × S<sub>d</sub>　　w = ' + DKEYS.map((k) => (w[k] || 0).toFixed(2)).join(" / ") + "</div>" +
        h2("（一）\u3000口径边界与可复算", "五个必须写清的边界") +
        "<p>1）施行日门控：规则带 effective_from，评估日之前未施行的不计入当期；区间模式下起点与终点各算一次并给差值。" +
        "2）母国混合：中国出口侧 13 条规则合成母国指数，按 15% 计入综合分，不进六维；标记「母国」的条目即这部分。" +
        "3）指标与规则分轨：WGI 与 LPI 只补规则层覆盖不到的维度，原始值与折算分都留痕。" +
        "4）应对方案由规则形态生成：同一形态的规则共用同一套作业步骤，具名法规（301、FCC、CE、SABER、实体清单等）另附专表，按规则编号替换步骤。" +
        "5）可复算：同一份快照重跑，分数的每一位都相同；改动一条规则，当日快照更新，旧快照仍可回放。</p>" +
        '<table class="kv"><tbody>' +
        kv("规则库", S.rules.rules.length + " 条（法域 " + new Set(S.rules.rules.map((r) => r.jur)).size + " 个，版本 v" + esc(S.snap.meta.rule_version) + "）") +
        kv("快照", esc(snapNo) + "，关境 " + S.snap.index.n_total + " 个，六维齐全 " + S.snap.index.n_scored + " 个") +
        kv("本次权重", DKEYS.map((k) => k + " " + (w[k] || 0).toFixed(3)).join("、")) +
        kv("本次口径", E.tMode === "range" ? "区间 " + d0 + " 至 " + d1 : "单日 " + d0) +
        kv("应对方案", advStats ? advStats.n + " 类动作（P0 " + advStats.p0 + " / P1 " + advStats.p1 + " / P2 " + advStats.p2 + "）" : "见第六章") +
        "</tbody></table>"
    });

    /* ═══ 九、免责与附录 ═══ */
    add({
      lv: 1, no: "十", title: "免责声明与附录",
      html: h2("十\u3000免责声明", "使用边界") +
        "<p>本报告由平台按公开法规库自动生成，用于内部合规评估与法务沟通，不构成正式法律意见，也不替代执业律师的个案审查。" +
        "分数反映的是「按公开规则应当承担的合规负担」，不等于违法概率，也不能直接换算成罚款金额。" +
        "规则库对条文的收录有覆盖边界：未被收录的法域与地方性规定、判例法与执法口径差异，都可能改变实际结论。" +
        "出运、签约、投资前请以目标市场现行官方文本与专业意见为准。</p>" +
        h2("（一）\u3000附录 A　来源清单", "按市场分组，逐条可回溯") +
        rows.map((r) => '<p class="sm"><b>' + esc(r.m) + "</b>：" + (r.on.length
          ? r.on.map((rid) => {
              const rr = S.ruleMap[rid] || {};
              const u = rr.source || "";
              return esc(rr.name || rid) + (u ? "（" + esc(u.replace(/^https?:\/\//, "").slice(0, 44)) + "）" : "");
            }).join("；") : "本品类在该市场无绑定规则命中") + "。</p>").join("") +
        h2("（二）\u3000附录 B　数据与口径", "可核对的字段") +
        '<table class="kv"><tbody>' +
        kv("数据来源", "各国官方公报与法规库、OFAC SDN、BIS 实体清单、USTR 301 公告、FCC 清单、世界银行 WGI 与 LPI") +
        kv("规则版本", "v" + esc(S.snap.meta.rule_version) + "　快照 " + esc(snapNo)) +
        kv("生成时间", stamp + "　报告编号 " + esc(repNo)) +
        "</tbody></table>" +
        '<div class="end">— 报告结束 —</div>'
    });

    /* ── CSS ── */
    const css =
      "@page{size:A4;margin:15mm 14mm}" +
      "body{font-family:'PingFang SC','Microsoft YaHei','Noto Sans SC',system-ui,sans-serif;color:#17201d;font-size:10.4pt;line-height:1.72;margin:0;background:#fff;font-variant-numeric:tabular-nums}" +
      (mode === "page"
        ? ".pg{padding:0 12mm 8mm;margin:0 0 8mm;border-bottom:1px dashed #d7dedb;background:#fff}"
        : ".pg{padding:0;page-break-after:always;min-height:250mm;position:relative}") +
      ".pg.cover{padding-top:2mm}" +
      ".pg:last-child{border-bottom:0;page-break-after:auto}" +
      "h1{font-size:21pt;font-weight:800;margin:0 0 3mm;letter-spacing:-.2px;line-height:1.28}" +
      "h2{font-size:13.2pt;font-weight:700;margin:7.4mm 0 2.6mm;padding:0 0 1.5mm;border-bottom:1.2px solid #d5e3de;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;letter-spacing:.15px}" +
      ".chn{font-size:13pt;font-weight:800;color:#1f7d68;letter-spacing:1.5px}" +
      "h3{font-size:11pt;font-weight:600;color:#1d2a26;margin:5mm 0 1.8mm;display:flex;align-items:baseline;gap:7px;flex-wrap:wrap}" +
      ".shn{font-size:10.4pt;font-weight:700;color:#1f7d68;letter-spacing:.6px}" +
      ".h3s{font-size:8.8pt;color:#647a75;font-weight:400}" +
      ".h2s{font-size:9.2pt;color:#5c716c;font-weight:400;letter-spacing:.3px}" +
      "p{margin:0 0 2.6mm;text-align:justify}ol,ul{margin:0 0 3mm 5mm;padding:0}li{margin:0 0 1.4mm}" +
      "table{width:100%;border-collapse:collapse;font-size:9.6pt;margin:1.6mm 0 3.4mm}" +
      ".sm9 th,.sm9 td{font-size:9.6pt;padding:2px 5px;line-height:1.42}" +
      "th,td{border:1px solid #c3ccc9;padding:2.6px 5px;vertical-align:top;text-align:left}" +
      "th{background:#eff3f2;font-weight:600}.nc{text-align:center;white-space:nowrap;min-width:9mm}" +
      ".sm{font-size:8.9pt;color:#666;line-height:1.5}.tag{font-size:8.9pt;color:#2f6fc4;border:1px solid #bcd3ef;border-radius:3px;padding:0 3px}" +
      ".kv th{width:30mm;background:#f5f7f6;font-weight:400;color:#555}" +
      ".cov-k{font-size:9.6pt;letter-spacing:2.6px;color:#2f9a80;margin-bottom:2mm}" +
      ".cov-sub{font-size:9.7pt;color:#555;margin-bottom:5mm}" +
      ".cov-line{height:2px;background:linear-gradient(90deg,#2f9a80,#d6eae4,transparent);margin:0 0 4mm}" +
      ".cov-nums{display:flex;margin:4mm 0;border-top:1px solid #c3ccc9;border-bottom:1px solid #c3ccc9}" +
      ".cn-i{flex:1;padding:2.4mm 2.6mm;border-right:1px solid #e1e7e5}.cn-i:last-child{border-right:0}" +
      ".cn-i u{display:block;text-decoration:none;font-size:9.2pt;color:#666;margin-bottom:.8mm}" +
      ".cn-i b{display:block;font-size:13.4pt;line-height:1.2}.cn-i i{font-style:normal;font-size:7.7pt;color:#888}" +
      ".concl{margin-left:5mm}.cov-foot{margin-top:5mm;font-size:9.1pt;color:#777}" +
      ".bar th,.bar td{border:0;border-bottom:1px solid #e6ebe9;padding:1.6px 4px}" +
      ".bar{table-layout:fixed}.bl{width:36mm;font-size:9.5pt;white-space:nowrap}.bb{width:auto}" +
      ".bt{height:5px;background:#e9eeec;border-radius:3px;overflow:hidden}.bf{height:100%;border-radius:3px}" +
      ".bn{width:13mm;text-align:right;font-weight:600;font-size:9.9pt;white-space:nowrap}" +
      ".lg{display:flex;flex-wrap:wrap;gap:3.4mm;font-size:9.2pt;color:#444;margin:.6mm 0 2.6mm}" +
      ".lg i{display:inline-block;width:8px;height:8px;margin-right:3px;border-radius:2px}.lg i.ring{background:transparent;border:2px solid #2f9a80}" +
      ".formula{margin:2.6mm 0;padding:2.6mm 4mm;background:#f5f8f7;border-left:3px solid #2f9a80;font-size:10.6pt}" +
      ".two-col{display:flex;gap:5mm;align-items:flex-start}.two-col>div{flex:1;min-width:0}.two-col>div.fx{flex:0 0 auto}" +
      ".cap{font-size:8.9pt;color:#777;text-align:center;margin-top:.6mm}" +
      ".lead{background:#f5f8f7;border-left:3px solid #1f7d68;padding:2.4mm 3.4mm;font-size:10pt;line-height:1.62}" +
      ".prix{display:inline-block;font-size:9.2pt;font-weight:700;color:#fff;border-radius:3px;padding:.6px 4px;margin-right:5px}" +
      ".prix.P0{background:#c95a45}.prix.P1{background:#cf9333}.prix.P2{background:#2f9a80}" +
      ".adv-card{border:1px solid #d3dcda;border-radius:3mm;padding:2.6mm 3.2mm;margin:0 0 3.4mm;background:#fcfdfd;page-break-inside:avoid}" +
      ".adv-ch{display:flex;align-items:baseline;gap:4px;margin-bottom:1.6mm;flex-wrap:wrap}" +
      ".adv-t{font-size:10.6pt}.adv-ch i{font-style:normal;font-size:9.1pt;color:#777;margin-left:auto}" +
      ".adv-why{font-size:9.5pt;margin:0 0 1.6mm;color:#333}" +
      ".adv-now{font-size:8.5pt;color:#666;margin:0 0 1.6mm}" +
      ".adv-steps{font-size:9.3pt;margin:0 0 1.8mm 4.6mm;line-height:1.55}" +
      ".adv-kv{font-size:8.6pt;margin:0}.adv-kv th{width:22mm;background:#f3f6f5;font-weight:400;color:#555;border-color:#e0e7e5}" +
      ".adv-kv td{border-color:#e0e7e5}" +
      ".pfoot{margin-top:3mm;padding-top:1.4mm;border-top:1px solid #e6ebe9;font-size:7.6pt;color:#8d9491;text-align:right}" +
      ".end{text-align:center;color:#888;margin-top:8mm;font-size:9.6pt}" +
      "@media print{.pfoot{color:#999}}";

    return "<!doctype html><html lang=zh><head><meta charset=utf-8><title>" +
      esc(E.name || "未填写企业名称") + " 出海法律合规风险报告</title><style>" + css + "</style></head><body>" +
      SEC.map((s) => '<section class="pg' + (s.cls ? " " + s.cls : "") + '" data-ch="' + (s.i - 1) + '" data-lv="' + s.lv +
        '" data-no="' + esc(s.no || "") + '" data-title="' + esc((function(){ var no=String(s.no||""), t=String(s.title||"");
        return (no && t.indexOf(no) === 0) ? t.slice(no.length).replace(/^[、，,\s]+/, "") : t; })()) + '">' + s.html + foot(s.i) + "</section>").join("\n") +
      "</body></html>";
  }
  window.BSReport = { build: build };
})();
