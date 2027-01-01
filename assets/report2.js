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
        '<div class="cov-head">' +
        '<h1>' + esc(E.name || "未填写企业名称") + " 出海法律合规风险报告</h1>" +
        (function () {
          const lg = (window.CASE_LOGO || {})[E.ex];
          if (!lg) return "";
          return '<div class="cov-logo"><img src="' + lg + '" alt="' + esc(E.name || "") + '"></div>';
        })() + "</div>" +
        '<div class="cov-sub">关境之间 BORDER SIGHT · 3C 消费电子企业出海法律合规风险平台　〔法务咨询版〕</div>' +
        '<div class="cov-line"></div>' +
        '<table class="kv"><tbody>' +
          kv("报告密级", '内部 · 限合规与法务团队传阅　<span class="sm">（公开信息复现分析，非法定审计）</span>') +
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
          kv("出具单位", "关境之间 · BORDER SIGHT 全球合规风险平台（课程研究项目，非执业机构）") +
          kv("报告类型", "企业出海法律合规风险评估　<span class=\"sm\">类型代码 R-3C-EXP</span>") +
          kv("项目负责人", "刘馨钰　<span class=\"sm\">深圳大学经济学院 · 国际商务（出口管制方向）</span>") +
          kv("有效期", "自出具日起 90 天；规则库更新后以最新快照重出为准") +
        "</tbody></table>" +
        '<div class="cov-nums">' +
          '<div class="cn-i"><u>组合均值</u><b style="color:' + bg(avg) + '">' + num(avg) + "</b><i>0–100</i></div>" +
          '<div class="cn-i"><u>最高市场</u><b style="color:' + bg(hi && hi.s1) + '">' + (hi ? esc(hi.m) : "—") + "</b><i>" + (hi ? num(hi.s1) + " · " + esc(bandOf(hi.s1).name) : "") + "</i></div>" +
          '<div class="cn-i"><u>生效规则</u><b>' + allOn + '</b><i>跨 ' + rows.length + " 个市场</i></div>" +
          '<div class="cn-i"><u>未来 12 月新规</u><b>' + horizon.length + "</b><i>按施行日排序见第九章</i></div>" +
        "</div>" +
        '<div class="cov-map">' + mapSVG(rows) +
          '<div class="cov-map-c"><b>覆盖 ' + rows.length + ' 个国家或地区</b><span>底图为全球 ' + S.snap.index.n_total +
          ' 个法域综合系数，深绿描边为本次目标市场</span></div></div>'
    });

    /* ═══ 声明页（前置页，不计章号）═══ */
    add({
      lv: 0, title: "报告声明", cls: "declare",
      html: '<div class="dec-k">STATEMENT · 报告声明与适用范围</div>' +
        '<h1 class="dec-t">编制依据、分数含义与收录边界</h1>' +
        '<ol class="dec-list">' +
          '<li><b>编制依据。</b>本报告依据平台规则库与公开资料编制，对企业参数作同口径复现，' +
            '属公开信息分析，不替代针对该企业的合规审计。</li>' +
          '<li><b>分数含义。</b>0—100 表示现行公开规则下的合规负担强度，用于横向比较、排序与资源分配；' +
            '不表示违法概率，亦不可折算为罚没金额。同一分值在不同法域对应的法律后果可能完全不同。</li>' +
          '<li><b>收录边界。</b>规则库收录中央层级法规与官方公告；地方性规定、判例、执法裁量与过渡期安排可能改变实际结论。' +
            '出运、签约与投资前，应以目标市场现行官方文本及执业意见为准。</li>' +
          '<li><b>时点口径。</b>规则按施行日计入，评估日之后生效者不计入当期；规则库每日更新，历史快照可回放复核。</li>' +
        '</ol>' +
        '<table class="kv dec-kv"><tbody>' +
          kv("报告编号", esc(repNo)) +
          kv("规则库版本", "v" + esc(S.snap.meta.rule_version) + "　快照 " + esc(snapNo)) +
          kv("生成时间", stamp) +
          kv("适用窗口", E.tMode === "range" ? d0 + " 至 " + d1 : d0 + "（单日口径）") +
          kv("数据许可", "官方公报、监管机构公告与公开数据库；第三方数据仅在注明来源时引用") +
        '</tbody></table>' +
        '<div class="dec-toc"><b>报告目录</b><ol>' +
          ["执行摘要", "企业画像与评估口径", "风险总评", "全球位次与目标市场定位", "分市场风险评估", "关税、认证与市场准入",
           "运输、知识产权与资金结算", "合规应对路线图", "未来十二个月监管日程", "评分依据与原始数据", "评估方法与数据来源", "结论与建议"]
            .map((t, i) => "<li><i>" + ("0" + (i + 1)).slice(-2) + "</i><span>" + esc(t) + "</span></li>").join("") +
        "</ol></div>" +
        '<p class="sm" style="margin-top:3mm">本报告由平台按公开法规库自动生成，供内部合规评估与法务沟通使用，不构成正式法律意见。</p>' +
        '<div class="dec-sign"><div><u>编制</u><b>BORDER SIGHT 报告引擎</b><i>按规则库自动生成，可复算</i></div>' +
          '<div><u>复核</u><b>项目负责人 刘馨钰</b><i>深圳大学经济学院 · 国际商务</i></div>' +
          '<div><u>出具</u><b>2026 · 课程研究版</b><i>非商业用途</i></div></div>'
    });

    /* ═══ 一、执行摘要 ═══ */
    const topRules = (function () {
      const seen = {}, out = [];
      rows.forEach((r) => (r.on || []).forEach((rid) => {
        if (seen[rid]) return; seen[rid] = 1;
        const rr = S.ruleMap[rid] || {};
        out.push({ rid: rid, m: r.m, name: rr.name || rid, sev: rr.severity || 0, dim: rr.dim || "—" });
      }));
      if (!out.length) {
        (node.rules || []).forEach((rid) => {
          const rr = S.ruleMap[rid] || {};
          out.push({ rid: rid, m: rr.jur || "品类", name: rr.name || rid, sev: rr.severity || 0, dim: rr.dim || "—" });
        });
      }
      return out.sort((a, b) => b.sev - a.sev).slice(0, 5);
    })();
    const bandPos = (v) => (v == null ? 0 : Math.max(0, Math.min(100, v)));
    add({
      lv: 1, no: "一", title: "执行摘要",
      html: h2("一\u3000执行摘要", "结论、负担排序与近期节点") +
        '<p class="lead"><b>' + esc(E.name || "申报主体") + "</b>以 " + esc(node.name) + "（HTS " + esc(node.hts_us || "待核") +
          "）进入 " + rows.length + " 个国家或地区，按 " + esc(E.tMode === "range" ? d0 + " 至 " + d1 : d0) +
          " 口径测算，组合均值 <b>" + num(avg) + "</b> 分（" + (avg == null ? "—" : esc(bandOf(avg).name)) + "）。" +
          (hi ? "负担最重的是 <b>" + esc(hi.m) + "</b>（" + num(hi.s1) + " 分，" + esc(bandOf(hi.s1).name) + "）" +
            (hi.top ? "，主要来源为" + esc(dimName[hi.top]) + "；" : "；") : "") +
          (horizon.length ? "未来 12 个月另有 " + horizon.length + " 条规则施行。" : "未来 12 个月规则库无新增施行节点。") + "</p>" +
        '<div class="kpi3">' +
          '<div class="k3"><u>组合均值</u><b style="color:' + bg(avg) + '">' + num(avg) + '</b><i>0–100 · ' +
            (avg == null ? "—" : esc(bandOf(avg).name)) + '</i></div>' +
          '<div class="k3"><u>最高市场</u><b style="color:' + bg(hi && hi.s1) + '">' + (hi ? esc(hi.m) : "—") + '</b><i>' +
            (hi ? num(hi.s1) + " 分 · " + esc(bandOf(hi.s1).name) : "") + '</i></div>' +
          '<div class="k3"><u>生效规则合计</u><b>' + allOn + '</b><i>跨 ' + rows.length + " 个市场 · 未来 12 个月 +" + horizon.length + '</i></div>' +
        '</div>' +
        '<div class="bandbar"><div class="bb-track">' + ["极低", "较低", "中等", "较高", "极高"].map((nm) =>
          '<span style="background:' + MAC[nm] + '"><em>' + nm + "</em></span>").join("") + "</div>" +
          '<div class="bb-pt" style="left:' + bandPos(avg) + '%"><b>' + num(avg) + '</b></div></div>' +
        '<div class="two-col vc"><div class="fx" style="width:74mm">' + C.radar(dimAvg, { w: "70mm", title: "六维均值" }) + "</div>" +
        '<div><h3 class="mini">三项判断</h3><ol class="concl">' +
          (hi ? "<li><b>" + esc(hi.m) + "</b>：准入核查先于价格谈判。综合 " + num(hi.s1) + " 分" +
            (hi.top ? "，" + esc(dimName[hi.top]) + " 为主要负担（" + num(hi.dm1[hi.top]) + "）" : "") +
            "；该项义务缺失将导致整批货物滞留，损失按批次计，不按单件计。</li>" : "") +
          "<li>本品类绑定 " + (node.rules || []).length + " 条规则，所选市场当期生效 " + allOn + " 条；" +
            "基准分最高的五条列于下表，逐条义务与原文见第五章。</li>" +
          "<li>" + (horizon.length
            ? "未来 12 个月 " + horizon.length + " 条新规施行，最早一条为 <b>" + esc(horizon[0].name) + "</b>（" +
              String(horizon[0].effective_from).replace(/-/g, ".") + "），认证与出运排期依此倒推。"
            : "无新增施行节点，按现行义务执行，维持季度复核。") + "</li>" +
        "</ol></div></div>" +
        h2("（一）\u3000优先处置的五项义务", "按规则基准分排序，非全部义务清单") +
        '<table class="tb sm9"><thead><tr><th>规则</th><th class="nc">市场</th><th class="nc">维</th><th class="nc">分</th></tr></thead><tbody>' +
        (topRules.length ? topRules.map((x) => "<tr><td>" + esc(x.name) + '</td><td class="nc">' + esc(x.m) +
          '</td><td class="nc">' + esc(x.dim) + '</td><td class="nc">' + x.sev + "</td></tr>").join("")
          : '<tr><td colspan="4" class="sm">该品类在所选市场暂无专门规则命中，按常规认证与单证推进。</td></tr>') +
        "</tbody></table>" +
        h2("（二）\u3000目标市场的全球位次", "同一阈值下的相对位置") +
        '<table class="tb sm9"><thead><tr><th>市场</th><th class="nc">综合分</th><th class="nc">全球位次</th><th class="nc">相对全球均值</th><th>判读</th></tr></thead><tbody>' +
        rows.slice().sort((a, b) => (b.s1 || 0) - (a.s1 || 0)).map((r) => {
          const rank = 1 + (S.snap.countries || []).filter((c) => (c.score || 0) > (r.s1 || 0)).length;
          const gap = Math.round(((r.s1 || 0) - (S.snap.index.global || 0)) * 10) / 10;
          return "<tr><td>" + esc(r.m) + '</td><td class="nc" style="color:' + bg(r.s1) + '"><b>' + num(r.s1) +
            '</b></td><td class="nc">第 ' + rank + " / " + S.snap.index.n_total + '</td><td class="nc">' + (gap > 0 ? "+" : "") + gap +
            '</td><td class="sm">' + (rank <= 30 ? "位于负担最重的一档，进入前应完成准入与许可核查。" :
              rank <= 80 ? "处于中上区间，义务明确但条目较多，按台账推进。" :
              rank <= 150 ? "处于中位，重点在认证与单证齐备。" : "负担相对较轻，可作为首批试销市场。") + "</td></tr>";
        }).join("") +
        "</tbody></table>" +
        '<p class="sm">位次按全球 ' + S.snap.index.n_total + ' 个国家或地区的综合系数排序，同分并列；全球均值 ' +
        num(S.snap.index.global) + " 分。位次反映相对负担，不改变本章分值。</p>"
    });

    /* ═══ 二、企业画像与评估口径 ═══ */
    const attrRows = rows.map((r) => {
      const dl = attrDelta(r.m);
      const seg = DKEYS.filter((k) => dl[k]).map((k) => k + " " + (dl[k] > 0 ? "+" : "") + num(dl[k])).join(" · ");
      return { m: r.m, seg: seg || "0（六项均取中性档）", s1: r.s1 };
    });
    add({
      lv: 1, no: "二", title: "企业画像与评估口径",
      html: h2("二\u3000企业画像与评估口径", "评估参数的构成与取值") +
        "<p>同一规则体系下，产品形态、电池容量、无线制式、出口模式与商标状态共同决定暴露程度。" +
        "下表列明本次评估采用的参数与取值：左侧为企业与商品，右侧为产品属性与权重配置。" +
        "参数变更后，第三章分值与第八章动作优先级同步重算，报告编号随快照重出。</p>" +
        '<div class="two-col"><div><table class="kv"><tbody>' +
          kv("企业名称", esc(E.name || "未填写")) +
          kv("经营范围", esc(E.biz || "未填写")) +
          kv("主营品类", esc(node.name) + "（" + esc(node.id) + "）") +
          kv("美国 HTS", esc(node.hts_us || "待核")) +
          kv("中国 CCC 目录", esc(window.CCC_OF ? ("" + (window.CCC_OF[String(node.id).split(".")[0]] || "该形态未列入目录")) : "见品类树")) +
          kv("常见认证", esc((node.certs || []).join("、") || "该品类暂未标注")) +
          kv("目标市场", E.markets.join("、") + "（首位为主市场）") +
          kv("评估窗口", E.tMode === "range" ? d0 + " 至 " + d1 : "单日 " + d0) +
        "</tbody></table></div><div><table class=\"kv\"><tbody>" +
          kv("电池容量", (A.wh == null ? "未填" : A.wh + " Wh") + "　<span class=\"sm\">>100Wh 触发运输不利档</span>") +
          kv("无线制式", esc(WL_N[A.wireless] || "未填")) +
          kv("加密模块", A.crypto === "yes" ? "有（含加密算法）" : "无") +
          kv("美源技术占比", nmv("usTech") + "%") +
          kv("出口模式", esc(SH_N[A.ship] || "未填")) +
          kv("商标状态", esc(tmLine)) +
          kv("维度权重", DKEYS.map((k) => k + " " + (w[k] || 0).toFixed(2)).join(" / ")) +
          kv("触发项", ["listed", "router", "uas", "telecom"].filter((k) => (E.trig || {})[k] === "yes").join("、") || "未命中清单与类目禁令") +
        "</tbody></table></div></div>" +
        h2("（一）\u3000六维权重构成", "环上即本次权重，企业页可调") +
        '<div class="two-col vc"><div class="fx" style="width:52mm">' +
          C.donut(DKEYS.map((k) => ({ v: w[k] || 0 })), { w: "48mm" }) +
          '<div class="cap">六维权重（企业页可调）</div></div>' +
          "<div><p class='sm'>权重决定六个维度对综合分的贡献比例。本次权重为 " +
          DKEYS.map((k) => k + " " + (w[k] || 0).toFixed(2)).join(" / ") + "。" +
          "若企业把某一维作为主攻方向（例如集中做认证准入），可在企业页上调该维权重，其余维度按比例归一；" +
          "权重变化会同时改写全部市场分数与档位，报告编号随快照重出。</p></div></div>" +
        h2("（二）\u3000属性调节的落点", "只加在分值上，不乘权重，同维上限 ±12") +
        '<table class="tb sm9"><thead><tr><th>市场</th><th>属性调节 Δ</th><th class="nc">综合分</th></tr></thead><tbody>' +
        attrRows.map((x) => "<tr><td>" + esc(x.m) + '</td><td class="sm">' + esc(x.seg) +
          '</td><td class="nc" style="color:' + bg(x.s1) + '"><b>' + num(x.s1) + "</b></td></tr>").join("") +
        "</tbody></table>" +
        '<p class="sm">Δ 来源：执行书附录 E 第 8 行电池容量、第 10 行无线制式、第 11 行加密模块、第 13 行美国原产技术、' +
        "第 17 行出口模式、第 26 行目标国商标。中性档记 0，不利档加、有利档减，同维叠加后封顶 ±12。</p>"
    });

    /* ═══ 一、评估结论与风险画像 ═══ */
    add({
      lv: 1, no: "三", title: "风险总评",
      html: h2("三\u3000风险总评", "六维合成 · " + rows.length + " 个目标市场") +
        '<div class="two-col vc"><div class="fx" style="width:76mm">' + C.radar(dimAvg, { w: "72mm", title: "本次组合的六维均值" }) + "</div>" +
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
        "<p class='sm'>分数为按公开规则应承担的合规负担强度，不等于违法概率；档位用于横向比较与排序，不作为决策依据的其他含义使用。</p></div></div>" +
        h2("（一）\u3000分市场横向对比", "柱长即系数，色为档位") +
        C.hbar(rows.slice().sort((a, b) => (b.s1 || 0) - (a.s1 || 0)).map((r) => ({ label: r.m, val: r.s1 })), { max: 100 }) +
        h2("（二）\u3000六维热力矩阵", "行是市场，列是维度，看负担集中在哪一列") +
        C.heat(rows.slice().sort((a, b) => (b.s1 || 0) - (a.s1 || 0)).map((r) => ({ label: r.m, dm: r.dm1 })), {}) +
        lgFive('<span><i style="background:#f2f5f4"></i>该维未出分</span>') +
        '<p class="sm">同一行最深的一格即该市场的主负担维度；同一列普遍偏深，说明这一维度是本次组合的共性成本，宜做成标准件一次配置、多国复用。' +
        "灰色格为该维在本市场未出分。</p>"
    });

    /* ═══ 二、全球风险格局 ═══ */
    add({
      lv: 1, no: "四", title: "全球位次与目标市场定位",
      html: h2("四\u3000全球位次与目标市场定位", "全球 · 六维合成") + mapSVG(rows) +
        lgFive('<span><i class="ring"></i>本次所选市场</span>') +
        '<p class="sm">全球综合指数 ' + num(S.snap.index.global) + "（" + S.snap.index.n_scored + "/" + S.snap.index.n_total +
        " 个国家或地区六维齐全）。填色为各国综合系数，深绿描边为本次评估的目标市场。</p>" +
        h2("（一）\u3000课程五维与平台六维的对应", "同一张表，报告与演示统一使用") +
        '<table class="tb"><thead><tr><th>课程风险维度</th><th>平台维度</th><th>关系</th></tr></thead><tbody>' +
        "<tr><td>贸易合规风险</td><td>D1 贸易合规</td><td>一一对应：关税、原产地、认证准入</td></tr>" +
        "<tr><td>地缘政治合规风险</td><td>D2 地缘政治</td><td>一一对应：制裁与清单、投资审查</td></tr>" +
        "<tr><td>—</td><td>D3 出口管制与两用物项</td><td>从地缘政治中单列：母国管制 + 目的地再出口规则</td></tr>" +
        "<tr><td>物流航运合规风险</td><td>D4 物流航运</td><td>一一对应：危险品、港口与航线</td></tr>" +
        "<tr><td>合同法务风险</td><td>D5 合同法务</td><td>一一对应：适用法律、知识产权、经销协议</td></tr>" +
        "<tr><td>资本流动及结算风险</td><td>D6 资本与结算</td><td>一一对应：外汇、跨境支付、税务</td></tr>" +
        "</tbody></table>" +
        h2("（二）\u3000口径：目的地为主体，母国按 15% 混合", "综合系数的构成方式") +
        "<p>六维系数<b>只由目的地法域</b>的规则与该国指标构成；中国对本国出口商的义务（出口管制、两用物项、数据出境等 13 条）" +
        "单独合成<b>母国出口侧指数</b>，按 15% 混入综合分：<b>综合 = 目的地加权 × 85% + 母国指数 × 15%</b>。</p>" +
        '<p class="sm">该口径既计入国产化率与出口许可成本，也不把中国的市场准入条件误算为目的地风险。点名实体与品类禁令按个案触发，未命中时封顶 70 计。' +
        "同一族法规（同一部法律的申报、检验、登记、罚则）取族内最高一条计分，其余逐条展示，避免同一项义务重复抬高。</p>"
    });

    /* ═══ 三、逐市场评估 ═══ */
    add({ lv: 1, no: "五", title: "分市场风险评估",
      html: h2("五\u3000分市场风险评估", "逐市场单页呈现，排序与第四章一致")
        + "<p>以下按综合系数由高到低逐个市场展开：先列系数与主负担维度，再列命中的具体法条，最后列该市场的主要应对动作。</p>" +
        '<table class="tb sm9"><thead><tr><th>市场</th><th class="nc">综合</th><th class="nc">档位</th><th class="nc">最重维度</th><th class="nc">生效规则</th></tr></thead><tbody>' +
        rows.slice().sort((x, y) => (y.s1 || 0) - (x.s1 || 0)).map((r) =>
          "<tr><td>" + esc(r.m) + '</td><td class="nc" style="color:' + bg(r.s1) + '"><b>' + num(r.s1) +
          '</b></td><td class="nc">' + esc(bandOf(r.s1).name) + '</td><td class="nc">' +
          (r.top ? esc(r.top + " " + dimName[r.top] + " " + num(r.dm1[r.top])) : "—") + '</td><td class="nc">' + r.on.length + "</td></tr>").join("") +
        "</tbody></table>" +
        h2("（一）\u3000组合内排序", "柱长即系数，色为当期档位") +
        C.hbar(rows.slice().sort((x, y) => (y.s1 || 0) - (x.s1 || 0)).map((r) => ({ label: r.m, val: r.s1 })), { max: 100 }) +
        '<div class="two-col" style="margin-top:4mm"><div><p class="sm"><b>版面结构。</b>每个市场单独一页：左上角雷达与右侧系数表给出分值构成，' +
        "中部六维分解指明负担落在哪一维，命中规则表逐条可追溯原文，末段列该市场的动作顺序。"
        + "</p></div><div><p class='sm'><b>比较方法。</b>先比系数与档位，再比主负担维度：多个市场的主负担维度相同，" +
        "说明这是品类共性成本，宜做成标准件一次配置；各不相同，则按市场分别准备。"
        + "</p></div></div>" +
        (() => {
          const cnt = {};
          rows.forEach((r) => { const b = bandOf(r.s1).name; cnt[b] = (cnt[b] || 0) + 1; });
          const play = {
            "极高": "准入与许可先行，未闭环的 SKU 不下单",
            "较高": "许可与认证并行，按市场拆差异项、批量复用底稿",
            "中等": "按常规单证推进，重点在税负与合同条款",
            "较低": "维持常规合规，关注年度复核与规则更新",
            "极低": "维持常规合规，规则变化时复核"
          };
          const ks = Object.keys(cnt);
          return ks.length ? h2("（二）\u3000本次组合的档位结构", "同档市场共用一套处置思路") +
            '<div class="qcards">' + ks.map((k) => '<div class="qcard"><span>' + esc(k) + '档</span><div class="n">' +
              cnt[k] + '</div><b>' + esc(play[k] || "按常规推进") + '</b><span>本次 ' + rows.length + ' 个市场中占 ' +
              Math.round((cnt[k] / rows.length) * 100) + "%</span></div>").join("") + "</div>" : "";
        })() });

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
          '<div class="two-col vc"><div class="fx" style="width:60mm">' + C.radar(r.dm1, { w: "58mm" }) + "</div>" +
          "<div><table class='kv'><tbody>" +
            kv("风险系数", '<b style="color:' + bg(r.s1) + '">' + num(r.s1) + "</b>　" + esc(bandOf(r.s1).name) +
              (E.tMode === "range" ? "（" + d0 + " 为 " + num(r.s0) + "，变化 " +
                (Math.round((r.s1 - r.s0) * 10) / 10 > 0 ? "+" : "") + (Math.round((r.s1 - r.s0) * 10) / 10) + "）" : "")) +
            kv("最重维度", r.top ? esc(r.top) + " " + esc(dimName[r.top]) + " " + num(r.dm1[r.top]) : "—") +
            kv("生效规则", r.on.length + " / " + (node.rules || []).length + " 条" + (r.born.length ? "，区间内新生效 " + r.born.length + " 条" : "")) +
            kv("观测指标", obs + " 项（WGI 与 LPI，见第十章）") +
            kv("属性调节", esc(seg || "全维 0（六项属性均取中间档）")) +
          "</tbody></table></div></div>" +
          h2("六维分解", "D1–D6，加权后合成综合") +
          '<table class="bar"><tbody>' + DKEYS.map((k) => '<tr><td class="bl">' + k + " " + dimName[k] + "</td>" +
            '<td class="bb"><div class="bt"><div class="bf" style="width:' + (r.dm1[k] == null ? 0 : Math.min(100, r.dm1[k])) +
            "%;background:" + bg(r.dm1[k]) + '"></div></div></td><td class="bn" style="color:' + bg(r.dm1[k]) + '">' + num(r.dm1[k]) + "</td></tr>").join("") +
          "</tbody></table>" +
          h2("命中规则", "按分值排序，前 10 条") +
          '<table class="tb sm9"><thead><tr><th>规则</th><th class="nc">维</th><th class="nc">分</th><th>义务与依据</th></tr></thead><tbody>' +
          (rlist.length ? ruleRows(rlist.slice(0, 10), r.m) + (rlist.length > 10
            ? '<tr><td colspan="4" class="sm">另 ' + (rlist.length - 10) + " 条分值较低或同族已计分的规则未在此列，完整清单见平台企业页与国别页。</td></tr>" : "")
            : ((c.hits || []).length
              ? (c.hits || []).slice().sort((x, y) => (y.severity || 0) - (x.severity || 0)).slice(0, 4).map((x) =>
                  "<tr><td>" + esc(x.name) + '</td><td class="nc">' + esc((S.ruleMap[x.rule] || {}).dim || "—") +
                  '</td><td class="nc">' + (x.severity != null ? x.severity : "—") + '</td><td class="sm">' +
                  esc((x.basis || "").slice(0, 62)) + "</td></tr>").join("") +
                '<tr><td colspan="4" class="sm">以上为该市场通用义务（不按品类限定），用于准入判定与单证准备；本品类专项绑定规则在本市场暂未命中，完整清单见平台。</td></tr>'
              : '<tr><td colspan="4" class="sm">该品类在本市场没有绑定规则命中，按常规单证与认证推进。</td></tr>')) +
          "</tbody></table>" +
          ((rlist.length && rlist.length <= 2 && (c.hits || []).length) ?
            "<p class=\"sec-lead\"><b>当地通用义务　</b>不按品类限定，准入与单证仍需逐项准备，下列为分值最高的几条。</p>" +
            '<table class="tb sm9"><thead><tr><th>义务</th><th class="nc">维</th><th class="nc">分</th><th>依据</th></tr></thead><tbody>' +
            (c.hits || []).slice().sort((x, y) => (y.severity || 0) - (x.severity || 0)).slice(0, 3).map((x) =>
              "<tr><td>" + esc(x.name) + '</td><td class="nc">' + esc((S.ruleMap[x.rule] || {}).dim || "—") +
              '</td><td class="nc">' + (x.severity != null ? x.severity : "—") + '</td><td class="sm">' +
              esc((x.basis || "").slice(0, 44)) + "</td></tr>").join("") +
            "</tbody></table>" : "") +
          h2("结论与落地动作", "本市场处置顺序") +
          "<p>" + (r.s1 == null ? "六维未齐，暂不出综合系数。" :
            "本市场综合 " + num(r.s1) + " 分，属" + esc(bandOf(r.s1).name) + "区间" +
            (r.top ? "，主负担维度为 " + esc(r.top) + " " + esc(dimName[r.top]) + "（" + num(r.dm1[r.top]) + "）" : "") + "。") +
          "处置顺序为：先补齐标注为许可、禁限与申报类的义务，再安排认证与出运排期，责任人与验收标准见第八章对应卡片。" +
          (r.born.length ? "区间内有 " + r.born.length + " 条规则新生效，排期按施行日倒推。" : "") + "</p>"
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
      lv: 1, no: "六", title: "关税、认证与市场准入",
      html: h2("六\u3000关税、认证与市场准入", "分市场计分与分议题义务的对应关系") +
        '<p class="sm">同一类义务在多国重复出现时合并成一条处置线，避免逐国重做；具体步骤、责任人与验收标准见第八章对应卡片。</p>' +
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
      lv: 1, no: "七", title: "运输、知识产权与资金结算",
      html: h2("七\u3000运输、知识产权与资金结算", "D4、D5、D6 三个维度") +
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
      add({ lv: 1, no: "八", title: "合规应对路线图", html: h2("八\u3000合规应对路线图") + "<p>应对方案引擎未加载，请刷新页面重试。</p>" });
    }

    /* ═══ 六、合规日历 ═══ */
    const p0Soon = rows.flatMap((r) => (r.on || []).map((rid) => S.ruleMap[rid]).filter((rr) => rr && rr.effective_from &&
      String(rr.effective_from).slice(0, 10) > d0 && String(rr.effective_from).slice(0, 10) <= d1));
    add({
      lv: 1, no: "九", title: "未来十二个月监管日程",
      html: h2("九\u3000未来十二个月监管日程", "按施行日排序，来源为规则库") +
        (horizon.length
          ? '<table class="tb sm9"><thead><tr><th class="nc">施行日</th><th>规则</th><th class="nc">维</th><th class="nc">分</th><th class="nc">法域</th></tr></thead><tbody>' +
            horizon.slice(0, 40).map((r) => '<tr><td class="nc">' + String(r.effective_from).replace(/-/g, ".") + "</td><td>" + esc(r.name) +
              '</td><td class="nc">' + esc(r.dim || "—") + '</td><td class="nc">' + (r.severity != null ? r.severity : "—") +
              '</td><td class="nc">' + esc(r.jur || "—") + "</td></tr>").join("") +
            (horizon.length > 40 ? '<tr><td colspan="5" class="sm">其余 ' + (horizon.length - 40) + " 条见平台条文检索页。</td></tr>" : "") +
            "</tbody></table>"
          : "<p>未来 12 个月内规则库没有新的施行节点：区间起止的六维分值一致，风险敞口主要由现行规则决定。</p>") +
        (horizon.length ? (() => {
          const qm = {};
          horizon.forEach((r) => {
            const d = String(r.effective_from || "");
            const y = parseInt(d.slice(0, 4), 10), m = parseInt(d.slice(5, 7), 10);
            if (!y || !m) return;
            const q = y + " Q" + Math.ceil(m / 3);
            (qm[q] = qm[q] || []).push(r);
          });
          const keys = Object.keys(qm).sort();
          return h2("（一）\u3000按季度的施行节奏", "同一季度内多条并行，排期按季而不是按月切") +
            '<div class="qcards">' + keys.slice(0, 4).map((k) => {
              const list = qm[k].slice().sort((x, y) => String(x.effective_from).localeCompare(String(y.effective_from)));
              return '<div class="qcard"><span>' + esc(k) + '</span><div class="n">' + qm[k].length + '</div>' +
                "<b>" + esc(list[0].name) + '</b><span>最早 ' + String(list[0].effective_from).replace(/-/g, ".") +
                (qm[k].length > 1 ? "；同季另有 " + (qm[k].length - 1) + " 条" : "；本季仅此 1 条") + "</span></div>";
            }).join("") + "</div>" +
            (keys.length > 4 ? '<p class="sm">其余季度（' + keys.slice(4).map((k) => k + " " + qm[k].length + " 条").join("、") + "）见下表逐条日期。</p>" : "");
        })() : "") +
        '<p class="sm">日历只列已确认施行日的规则；日期未核实的条目不进日历。出运计划、认证送样与合同签署节点按这些日期倒排；' +
        "一有未生效规则登记，重跑本报告即可看到分数变化。" +
        (p0Soon.length ? "本次窗口内另有 " + p0Soon.length + " 条规则生效，已计入第五章对应市场的分值变化。" : "") + "</p>" +
        '<p class="sec-lead" style="margin-top:4mm"><b>逾期未完成义务的后果　</b>日历上每一条义务的延误都会转化为扣货、退运或下架，处置成本高于提前准备。</p>' +
        '<table class="tb sm9"><thead><tr><th>到期前未完成</th><th>直接后果</th><th>处置建议</th></tr></thead><tbody>' +
        [["认证与测试未出证", "到港无法清关，货物滞留产生堆存与滞箱费，严重时退运", "提前 90 天送样，按型号分批取证，主销型号先行"],
         ["登记与注册未完成（EPR、税号、代表人）", "无法上架或被平台下架，补办需重新排队", "与首批订单并行启动，登记类事项一次配齐多国底稿"],
         ["标签、说明书与单证未改版", "按不合格处理，整批扣查，罚则按批次计", "改版与印厂排期绑定，旧版包装设截止日"]]
          .map((x) => "<tr><td><b>" + x[0] + "</b></td><td class='sm'>" + x[1] + "</td><td class='sm'>" + x[2] + "</td></tr>").join("") +
        "</tbody></table>"
    });

    /* ═══ 七、指标观测 ═══ */
    const indAll = [];
    rows.forEach((r) => DKEYS.forEach((k) => ((r.c.indicators_used || {})[k] || []).forEach((i) =>
      indAll.push({ m: r.m, k: k, id: i.id, raw: i.raw, sc: i.score, proxy: i.proxy }))));
    add({
      lv: 1, no: "十", title: "评分依据与原始数据",
      html: h2("十\u3000评分依据与原始数据", "规则层之外由指标补位") +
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
      lv: 1, no: "十一", title: "评估方法与数据来源",
      html: h2("十一\u3000评估方法与数据来源", "由条文到分值的四步流程") +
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
        kv("快照", esc(snapNo) + "，国家或地区 " + S.snap.index.n_total + " 个，六维齐全 " + S.snap.index.n_scored + " 个") +
        kv("本次权重", DKEYS.map((k) => k + " " + (w[k] || 0).toFixed(3)).join("、")) +
        kv("本次口径", E.tMode === "range" ? "区间 " + d0 + " 至 " + d1 : "单日 " + d0) +
        kv("应对方案", advStats ? advStats.n + " 类动作（P0 " + advStats.p0 + " / P1 " + advStats.p1 + " / P2 " + advStats.p2 + "）" : "见第六章") +
        "</tbody></table>"
    });

    /* ═══ 十二、结论与建议 ═══ */
    add({
      lv: 1, no: "十二", title: "结论与建议",
      html: h2("十二\u3000结论与建议", "市场顺序、投入结构、时间安排与复核节奏") +
        '<p class="lead"><b>' + esc(E.name || "申报主体") + "</b>以 " + esc(node.name) +
          " 进入 " + rows.length + " 个国家或地区，整体处于 <b>" + (avg == null ? "—" : esc(bandOf(avg).name)) +
          "</b>区间（均值 " + num(avg) + " 分）。建议先解决 " + (hi ? esc(hi.m) + " 的准入" : "准入") +
          "，再按第八章路线图逐项落地，不必一次性铺满全部市场。</p>" +
        '<table class="tb"><thead><tr><th class="nc">决策</th><th>建议</th><th>依据</th></tr></thead><tbody>' +
          "<tr><td class=\"nc\"><b>市场顺序</b></td><td>先做 " + (valid.length ? esc(valid.slice().sort((a, b) => a.s1 - b.s1)[0].m) : "—") +
            "（负担最轻），把 " + (hi ? esc(hi.m) : "最重的市场") + " 放到第二批，用第一批的认证与合同模板复用。</td><td class=\"sm\">第五章排序与第六章义务清单</td></tr>" +
          "<tr><td class=\"nc\"><b>投入结构</b></td><td>预算优先给 " + (function () {
            let t = null; DKEYS.forEach((k) => { if (dimAvg[k] != null && (!t || dimAvg[k] > dimAvg[t])) t = k; });
            return t ? esc(t + " " + dimName[t]) : "主负担维度";
          })() + "；程序与记录类义务做成标准件，一次配置多国复用。</td><td class=\"sm\">第六章分议题、第八章优先级矩阵</td></tr>" +
          "<tr><td class=\"nc\"><b>时间安排</b></td><td>" + (horizon.length
            ? "以 " + String(horizon[0].effective_from).replace(/-/g, ".") + " 为第一个硬节点倒排认证与出运；90 天内完成 P0 动作。"
            : "无新增施行节点，按季度复核一次；认证周期按 6–12 周预留。") + "</td><td class=\"sm\">第九章监管日程</td></tr>" +
          "<tr><td class=\"nc\"><b>复核节奏</b></td><td>规则库每日更新，建议每月重跑一次本报告；参数（容量、制式、商标）变动后立即重跑。</td><td class=\"sm\">第十章数据与第十一章方法</td></tr>" +
        "</tbody></table>" +
        '<p class="sm">上述建议由规则形态与本次参数推导，不含定价、渠道毛利与竞品策略等商务判断。' +
        "结论落到合同条款与作业清单时，以第八章对应卡片为底稿，交法务与供应链共同确认。</p>"
    });

    /* ═══ 九、免责与附录 ═══ */
    add({
      lv: 1, no: "附录", title: "免责声明与数据附录",
      html: h2("附录\u3000免责声明", "使用边界") +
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
    const css = `
:root{--bg:#ffffff;--ink:#16211e;--mut:#6a7c76;--line:#dbe5e1;--soft:#f5f8f6;--acc:#1b7f68;--accd:#0f5e4c;
  --accl:#e7f4f0;--chip:#eef3f1;--ink2:#33433e;--shadow:0 1px 2px rgba(12,40,34,.06)}
body.rep-dark{--bg:#071413;--ink:#e9f6f2;--mut:#96b2ab;--line:rgba(140,243,220,.20);--soft:#0a1e1d;--acc:#5fe3c4;
  --accd:#a5f2df;--accl:rgba(95,227,196,.10);--chip:rgba(255,255,255,.07);--ink2:#cfe8e2;--shadow:none}
@page{size:A4;margin:14mm 13mm}
*{box-sizing:border-box}
body{font-family:'PingFang SC','Microsoft YaHei','Noto Sans SC',system-ui,sans-serif;color:var(--ink);font-size:10.4pt;
  line-height:1.74;margin:0;background:var(--bg);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
.pg{padding:0 0 6mm;margin:0 0 7mm;border-bottom:1px dashed var(--line);background:var(--bg)}
body.rep-page .pg{padding:8mm 9mm 7mm;margin:0 0 6mm;border:1px solid var(--line);border-radius:3mm;box-shadow:var(--shadow)}
body.rep-print .pg{padding:0;page-break-after:always;min-height:0;position:relative}
.pg:last-child{border-bottom:0;page-break-after:auto}
.pg.cover{padding-top:2mm;border:0}
h1{font-size:21pt;font-weight:800;margin:0 0 2.4mm;letter-spacing:-.2px;line-height:1.26;color:var(--ink)}
h2{font-size:13.4pt;font-weight:700;margin:7mm 0 2.6mm;padding:0 0 1.6mm 3.2mm;border-bottom:1.4px solid var(--line);
  border-left:3.6px solid var(--acc);display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;letter-spacing:.15px;color:var(--ink)}
.chn{font-size:12.6pt;font-weight:800;color:var(--acc);letter-spacing:1.2px;padding:0 1.6mm;
  background:var(--accl);border-radius:1mm}
h3{font-size:11pt;font-weight:650;color:var(--ink);margin:4.6mm 0 1.6mm;display:flex;align-items:baseline;gap:7px;flex-wrap:wrap}
h3.mini{font-size:10.6pt;margin-top:0;color:var(--accd)}
.shn{font-size:10.2pt;font-weight:700;color:var(--acc);letter-spacing:.5px}
.h3s{font-size:8.8pt;color:var(--mut);font-weight:400}
.h2s{font-size:9pt;color:var(--mut);font-weight:400;letter-spacing:.3px}
p{margin:0 0 2.4mm;text-align:justify}
ol,ul{margin:0 0 2.8mm 5mm;padding:0}li{margin:0 0 1.3mm}
b,strong{font-weight:650}
.sm{font-size:8.9pt;color:var(--mut);line-height:1.55}
.sm9 th,.sm9 td{font-size:9.5pt;padding:2.2px 5px;line-height:1.45}
table{width:100%;border-collapse:collapse;font-size:9.6pt;margin:1.4mm 0 3.2mm}
th,td{border:1px solid var(--line);padding:2.6px 5px;vertical-align:top;text-align:left}
th{background:var(--soft);font-weight:650;color:var(--ink2)}
tbody tr:nth-child(even) td{background:color-mix(in srgb,var(--soft) 55%,transparent)}
body.rep-dark tbody tr:nth-child(even) td{background:rgba(255,255,255,.025)}
.nc{text-align:center;white-space:nowrap;min-width:9mm}
.kv th{width:30mm;background:var(--soft);font-weight:400;color:var(--mut)}
.lead{background:var(--accl);border-left:3.6px solid var(--acc);padding:2.6mm 3.4mm;font-size:10.2pt;line-height:1.66;border-radius:0 1.5mm 1.5mm 0}
.cov-k{font-size:9.4pt;letter-spacing:3px;color:var(--acc);margin-bottom:3mm;font-weight:600}
/* 封面标题右侧空地放企业标识：标题吃满余量，标识固定宽度靠右，导出与打印同样保留 */
.cov-head{display:flex;align-items:flex-start;gap:7mm}
.cov-head h1{flex:1 1 auto;min-width:0;margin-bottom:2.4mm}
.cov-logo{flex:0 0 34mm;display:flex;flex-direction:column;align-items:flex-end;gap:1.6mm;
  padding:1.2mm 0 0;border-right:2.6px solid var(--acc);padding-right:3mm}
.cov-logo img{height:11mm;width:auto;max-width:32mm;object-fit:contain;
  filter:grayscale(1) contrast(1.15);opacity:.92}
.cov-logo u{text-decoration:none;font-size:7.6pt;letter-spacing:.4px;color:var(--mut);white-space:nowrap}
body.rep-dark .cov-logo{border-right:0}
body.rep-dark .cov-logo img{background:#fff;padding:2mm;border-radius:1.8mm;opacity:1;
  box-shadow:0 0 0 1px rgba(255,255,255,.16)}
.cov-sub{font-size:9.6pt;color:var(--mut);margin-bottom:5mm}
.cov-line{height:3px;background:linear-gradient(90deg,var(--acc),#9fd9c8 42%,transparent);margin:0 0 4mm;border-radius:2px}
.cov-nums{display:flex;margin:3.5mm 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--soft)}
.cn-i{flex:1;padding:2.6mm 2.8mm;border-right:1px solid var(--line)}.cn-i:last-child{border-right:0}
.cn-i u{display:block;text-decoration:none;font-size:9pt;color:var(--mut);margin-bottom:.8mm}
.cn-i b{display:block;font-size:14pt;line-height:1.2}.cn-i i{font-style:normal;font-size:7.8pt;color:var(--mut)}
.concl{margin-left:5mm}.concl li{margin-bottom:1.8mm;line-height:1.66}
.cov-howto{margin-top:4mm;padding:2.6mm 3.2mm;border:1px dashed var(--line);border-radius:1.5mm;font-size:9.2pt;color:var(--mut);display:flex;gap:3mm}
.cov-howto b{color:var(--accd);white-space:nowrap}
.pg.cover .kv td{padding:0.9mm 2.2mm;font-size:8.8pt}
.pg.cover .cov-nums{margin:4mm 0 3mm}
.cov-map{margin:3mm 0 0;border:1px solid var(--line);border-radius:2mm;overflow:hidden;background:var(--soft)}
.cov-map svg{display:block;height:26mm}
.cov-map-c{display:flex;gap:2.6mm;align-items:baseline;padding:1.4mm 2.6mm;border-top:1px solid var(--line);font-size:8pt;color:var(--mut)}
.cov-map-c b{color:var(--ink);font-size:8.6pt;white-space:nowrap}
.dec-toc{margin:4mm 0 0;padding:3mm 3.4mm;border:1px solid var(--line);border-radius:2mm;background:var(--soft)}
.dec-toc>b{display:block;font-size:8.6pt;letter-spacing:1px;color:var(--acc);margin-bottom:2mm}
.dec-toc ol{display:grid;grid-template-columns:1fr 1fr;gap:1mm 6mm;margin:0;padding:0;list-style:none}
.dec-toc li{display:flex;gap:2.4mm;align-items:baseline;font-size:9pt;color:var(--ink2)}
.dec-toc i{font-style:normal;font-size:8pt;color:var(--mut);font-family:"SFMono-Regular",Consolas,monospace}
.cov-tail{display:flex;gap:2.6mm;align-items:baseline;margin:6mm 0 0;padding:2.6mm 3mm;border-radius:2mm;
  background:var(--soft);border:1px solid var(--line);font-size:8.2pt;color:var(--mut);line-height:1.7}
.cov-tail b{color:var(--acc);letter-spacing:1px;white-space:nowrap;font-weight:700}
.cov-foot{margin-top:3mm;font-size:9pt;color:var(--mut)}
.kpi3{display:flex;gap:3mm;margin:3mm 0}
.k3{flex:1;padding:3mm 3.2mm;border:1px solid var(--line);border-radius:2mm;background:var(--soft)}
.k3 u{display:block;text-decoration:none;font-size:8.8pt;color:var(--mut);letter-spacing:.4px}
.k3 b{display:block;font-size:17pt;line-height:1.25;margin:.6mm 0}
.k3 i{font-style:normal;font-size:8.2pt;color:var(--mut)}
.bandbar{margin:1mm 0 4mm;position:relative;padding-bottom:7mm}
.bb-track{display:flex;gap:1.6mm;height:7px}
.bb-track span{flex:1;border-radius:3px;position:relative;opacity:.92}
.bb-track em{position:absolute;left:0;bottom:-5.4mm;font-style:normal;font-size:7.6pt;color:var(--mut)}
.bb-pt{position:absolute;top:-3.4mm;transform:translateX(-50%);text-align:center}
.bb-pt b{display:block;font-size:8.6pt;color:var(--accd);background:var(--bg);border:1px solid var(--acc);border-radius:2mm;padding:0 1.4mm}
.bb-pt::after{content:"";display:block;width:2px;height:4mm;background:var(--acc);margin:1px auto 0}
.bar th,.bar td{border:0;border-bottom:1px solid var(--line);padding:1.6px 4px}
.bar{table-layout:fixed}.bl{width:36mm;font-size:9.4pt;white-space:nowrap}.bb{width:auto}
.bt{height:6px;background:var(--chip);border-radius:3px;overflow:hidden}.bf{height:100%;border-radius:3px}
.bn{width:13mm;text-align:right;font-weight:650;font-size:9.8pt;white-space:nowrap}
.lg{display:flex;flex-wrap:wrap;gap:2mm 3.4mm;font-size:9pt;color:var(--mut);margin:.6mm 0 2.4mm}
.lg i{display:inline-block;width:8px;height:8px;margin-right:3px;border-radius:2px}
.lg i.ring{background:transparent;border:2px solid var(--acc)}
.formula{margin:2.4mm 0;padding:2.6mm 4mm;background:var(--soft);border-left:3px solid var(--acc);font-size:10.6pt;border-radius:0 1.5mm 1.5mm 0}
.two-col{display:flex;gap:5mm;align-items:flex-start}.two-col>div{flex:1;min-width:0}.two-col>div.fx{flex:0 0 auto}
/* 图文并排行：图高于文字时，文字与图垂直居中，不顶在上沿 */
.two-col.vc,.two-col:has(>div.fx){align-items:center}
.two-col svg,.fx svg{max-width:100%;height:auto;display:block}
.fx{background:#fff;border:1px solid #e3ecea;border-radius:2mm;padding:1.5mm}
body.rep-dark .fx{background:#f4faf8;border-color:rgba(95,227,196,.22);border-radius:2mm}
body.rep-dark .cov-map{background:#eaf3f0;border-radius:2mm}
body.rep-dark .pg svg{background:#f4faf8;border-radius:2mm}
body.rep-dark .bt{background:rgba(255,255,255,.10)}
.cap{font-size:8.7pt;color:#6b7d78;text-align:center;margin-top:.6mm}
.prix{display:inline-block;font-size:9pt;font-weight:700;color:#fff;border-radius:2px;padding:.6px 4px;margin-right:5px}
.prix.P0{background:#c05340}.prix.P1{background:#c4892f}.prix.P2{background:#2f9a80}
.adv-card{border:1px solid var(--line);border-left:3px solid var(--acc);border-radius:2mm;padding:2.6mm 3.2mm;margin:0 0 3.2mm;background:var(--soft);page-break-inside:avoid}
.adv-ch{display:flex;align-items:baseline;gap:4px;margin-bottom:1.6mm;flex-wrap:wrap}
.adv-t{font-size:10.6pt}.adv-ch i{font-style:normal;font-size:9pt;color:var(--mut);margin-left:auto}
.adv-why{font-size:9.4pt;margin:0 0 1.4mm;color:var(--ink2)}
.adv-now{font-size:8.5pt;color:var(--mut);margin:0 0 1.4mm}
.adv-steps{font-size:9.2pt;margin:0 0 1.8mm 4.6mm;line-height:1.56}
.adv-kv{font-size:8.6pt;margin:0}.adv-kv th{width:22mm;background:transparent;font-weight:400;color:var(--mut);border-color:var(--line)}
.dec-k{font-size:9.2pt;letter-spacing:2.6px;color:var(--acc);margin-bottom:3mm}
.dec-t{font-size:19pt;margin-bottom:5mm}
.dec-list{margin:0 0 6mm 5.4mm;font-size:10pt;line-height:1.78}
.dec-list li{margin-bottom:2.6mm}
.dec-kv th{width:26mm}
.dec-sign{display:flex;gap:4mm;margin-top:7mm;padding-top:3mm;border-top:1px solid var(--line)}
.dec-sign>div{flex:1}
.dec-sign u{display:block;text-decoration:none;font-size:8.6pt;color:var(--mut);letter-spacing:1px}
.dec-sign b{display:block;font-size:9.8pt;margin:.8mm 0}
.dec-sign i{font-style:normal;font-size:8.2pt;color:var(--mut)}
.pfoot{margin-top:3mm;padding-top:1.4mm;border-top:1px solid var(--line);font-size:7.6pt;color:var(--mut);text-align:right;letter-spacing:.2px}
.end{text-align:center;color:var(--mut);margin-top:8mm;font-size:9.6pt}
.sec-kicker{font-size:8pt;letter-spacing:1.4px;color:var(--mut);font-weight:700;margin:0 0 2mm;
  border-left:3px solid var(--acc);padding-left:2.6mm}
.qcards{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm;margin:3mm 0 4mm}
.qcard{border:1px solid var(--line);border-radius:2mm;padding:3mm 3.2mm;background:var(--soft)}
.qcard>span:first-child{display:block;font-size:8pt;color:var(--mut);letter-spacing:.6px}
.qcard .n{font-size:18pt;font-weight:800;color:var(--acc);line-height:1.15;margin:.6mm 0 1mm}
.qcard b{display:block;font-size:9pt;line-height:1.5;color:var(--ink)}
.qcard>span:last-child{display:block;font-size:7.6pt;color:var(--mut);line-height:1.5;margin-top:1mm}
@media print{.pfoot{color:#8d9491}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  /* 深色版只在屏幕上看；一旦进打印（含浏览器 Ctrl+P 直接打深色底稿），整份退回白纸黑字，
     免得整页底色被印成黑块、正文糊成一片 */
  body.rep-dark{--bg:#ffffff;--ink:#12211f;--mut:#5d6f6b;--line:rgba(18,33,31,.16);--soft:#f6faf8;--acc:#0f9c86;
    background:#fff;color:#12211f}
  body.rep-dark .pg{background:#fff;box-shadow:none}
  body.rep-dark .pg .fx,body.rep-dark .pg svg{background:#fff}
  body.rep-print .pg{box-shadow:none}
  body.rep-print .pg.cover .pfoot{display:none}
  body.rep-print .pg{overflow:hidden}
  h1,h2,h3{break-after:avoid;page-break-after:avoid}
  .kv,.bar,.fx,.kpi3,.bandbar,.two-col,.cov-nums,.dec-sign{break-inside:avoid;page-break-inside:avoid}
  tr{break-inside:avoid;page-break-inside:avoid}
  .pg>h2:first-child{margin-top:0}}
`;

    const theme = (window.BS_RPT_THEME === "dark" && mode !== "print") ? " rep-dark" : "";
    const pcls = (mode === "print" ? " rep-print" : " rep-page");
    return "<!doctype html><html lang=zh><head><meta charset=utf-8><title>" +
      esc(E.name || "未填写企业名称") + " 出海法律合规风险报告</title><style>" + css + "</style></head><body class='rep-body" + pcls + theme + "'>" +
      SEC.map((s) => '<section class="pg' + (s.cls ? " " + s.cls : "") + '" data-ch="' + (s.i - 1) + '" data-lv="' + s.lv +
        '" data-no="' + esc(s.no || "") + '" data-title="' + esc((function(){ var no=String(s.no||""), t=String(s.title||"");
        return (no && t.indexOf(no) === 0) ? t.slice(no.length).replace(/^[、，,\s]+/, "") : t; })()) + '">' + s.html + foot(s.i) + "</section>").join("\n") +
      "</body></html>";
  }
  window.BSReport = { build: build };
})();
