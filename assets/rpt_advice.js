/* 报告第五章：企业应对方案（规则引擎驱动的动作卡 + 路线 + 分工） */
(function () {
  function buildAdvisory(ctx) {
    const { rows, node, d0, d1, w, S, E, esc, num, bandOf } = ctx;
    const A = window.BSAdvice;
    const C = window.BSCharts;
    if (!A) return null;
    const pctx = { date: d1 || d0, w: w, ruleMap: S.ruleMap };

    /* 1) 逐条生成动作卡，再按「形态 + 标题」跨市场合并 */
    const raw = [];
    rows.forEach((r) => {
      (r.on || []).forEach((rid) => {
        const rr = S.ruleMap[rid];
        if (!rr) return;
        const card = A.of(rr, pctx);
        if (!card) return;
        raw.push({ mar: r.m, rid: rid, card: card, s1: r.s1 });
      });
    });
    const merged = {};
    raw.forEach((x) => {
      const k = x.card.cls + "|" + x.card.title;
      if (!merged[k]) merged[k] = { card: x.card, mars: [], rids: [], cutMax: 0, cutSum: 0, sevMax: 0, same: 0 };
      const m = merged[k];
      if (m.mars.indexOf(x.mar) < 0) m.mars.push(x.mar);
      else m.same += 1;
      m.rids.push(x.rid);
      m.cutMax = Math.max(m.cutMax, x.card.cut || 0);
      m.cutSum += x.card.cut || 0;
      m.sevMax = Math.max(m.sevMax, x.card.sev || 0);
      if (x.card.pri === "P0") m.pri = "P0";
      else if (x.card.pri === "P1" && m.pri !== "P0") m.pri = "P1";
      else if (!m.pri) m.pri = x.card.pri;
    });
    const cards = Object.keys(merged).map((k) => merged[k])
      .sort((a, b) => {
        const R = { P0: 0, P1: 1, P2: 2 };
        if (R[a.pri] !== R[b.pri]) return R[a.pri] - R[b.pri];
        return b.cutSum - a.cutSum;
      });
    const nOf = (p) => cards.filter((c) => c.pri === p).length;
    const cutSum = (p) => Math.round(cards.filter((c) => c.pri === p).reduce((a, b) => a + (b.cutMax || 0), 0) * 10) / 10;
    const avg = rows.filter((r) => r.s1 != null).length
      ? Math.round(rows.filter((r) => r.s1 != null).reduce((a, b) => a + b.s1, 0) / rows.filter((r) => r.s1 != null).length * 10) / 10 : null;
    const strat = A.strategy(avg);

    const sec = [];
    const h2 = (t, s) => {
      const t2 = String(t);
      const mc = t2.match(/^([\u4e00-\u9fa5]{1,3})\u3000(.+)$/);
      if (mc) return '<h2><span class="chn">' + mc[1] + '</span>' + mc[2] + (s ? '<span class="h2s">' + s + '</span>' : '') + '</h2>';
      const ms = t2.match(/^(\d+(?:\.\d+)+)\u3000(.+)$/);
      if (ms) return '<h3><span class="shn">' + ms[1] + '</span>' + ms[2] + (s ? '<span class="h3s">' + s + '</span>' : '') + '</h3>';
      return '<h2>' + t2 + (s ? '<span class="h2s">' + s + '</span>' : '') + '</h2>';
    };

    /* 2) 总策略 */
    const priLine = (p, label, memo) => {
      const n = nOf(p), c = cutSum(p);
      return '<tr><td class="nc"><b class="prix ' + p + '">' + p + "</b></td><td>" + label + "</td>" +
        "<td class='nc'><b>" + n + "</b></td><td class='nc mono'>" + (c || "—") + "</td><td class='sm'>" + memo + "</td></tr>";
    };
    sec.push({
      lv: 1, no: "六", title: "企业应对方案",
      sub: "按风险形态生成动作，不是泛泛而谈的建议",
      html: h2("六\u3000企业应对方案", "共 " + cards.length + " 类动作 · P0 " + nOf("P0") + " / P1 " + nOf("P1") + " / P2 " + nOf("P2")) +
        '<p class="lead"><b>' + strat.k + "　" + strat.t + "</b>　" + strat.d + "</p>" +
        (nOf("P0") === 0 ? '<p class="sm"><b>本次没有 P0。</b>所选市场未触发禁限与清单类硬门槛，也没有 90 天内生效且分值 60 以上的规则，' +
          "动作集中在 P1 与 P2：属“守规”阶段，不必按止血节奏压缩排期。</p>" : "") +
        '<table class="tb"><thead><tr><th class="nc">级别</th><th>含义</th><th class="nc">动作数</th><th class="nc">单项最高降分</th><th>处理要求</th></tr></thead><tbody>' +
          priLine("P0", "硬门槛或 90 天内生效", "先做，未完成不进下一批市场") +
          priLine("P1", "常规准入与许可义务", "与首批并行，纳入季度台账") +
          priLine("P2", "程序与记录类义务", "按常规执行，随体系落地") +
        "</tbody></table>" +
        '<p class="sm">降分 = 该动作对应规则分值 × 所在维度权重，表示把这项义务彻底消除后综合分能降下来的上限；只用于排序，不能相加当作总降分。' +
        "优先级判定：禁限与清单类、或 90 天内生效且分值 60 以上的一律进 P0；许可与认证类进 P1；申报、税负、合同与记录类进 P2。</p>"
    });

    /* 3) 优先级矩阵 + 分档构成 */
    const pts = cards.map((c) => ({ sev: c.sevMax, cut: c.cutMax, pri: c.pri }));
    sec.push({
      lv: 2, no: "6.1", title: "优先级矩阵与动作分布",
      sub: "横轴规则基准分，纵轴降分上限",
      html: h2("6.1\u3000优先级矩阵：先做哪些", "点越靠右上，越该先做") +
        '<div class="two-col"><div>' + C.scatter(pts, { w: "112mm" }) + "</div>" +
        "<div><p>横轴是该类动作里最高一条规则的基准分（severity），纵轴是消除它对综合分的降分上限。" +
        "红点为 P0：分值高、或 90 天内就要生效，错过窗口会直接卡住出货；橙点为 P1，属常规准入与许可，可与首批并行；" +
        "青点为 P2，属程序与记录类，随体系建设一起落地即可。</p>" +
        "<p>落在右上角的动作同时具备「分值高」与「降分多」两个特征，是这份报告里性价比最高的投入；" +
        "落在左下角的动作分值不高，但条数多、跨市场重复，适合做成标准件一次配置、多国复用。</p></div></div>" +
        h2("6.1.1\u3000各市场动作构成", "按档位看动作集中在哪一层") +
        C.stack(rows.map((r) => {
          const list = cards.filter((c) => c.mars.indexOf(r.m) > -1);
          const g = { P0: 0, P1: 0, P2: 0 };
          list.forEach((c) => { g[c.pri] += 1; });
          return { label: r.m, segs: [
            { n: g.P0, c: "#c8402f" }, { n: g.P1, c: "#b8730f" }, { n: g.P2, c: "#1f7d68" }] };
        })) +
        '<div class="lg"><span><i style="background:#c8402f"></i>P0 硬门槛</span><span><i style="background:#b8730f"></i>P1 常规准入</span><span><i style="background:#1f7d68"></i>P2 程序记录</span></div>'
    });
    const main = cards.filter((c) => c.pri !== "P2").slice(0, 12);
    const rest = cards.filter((c) => main.indexOf(c) < 0);
    const cardHTML = (c, i) => {
      const cd = c.card;
      return '<div class="adv-card">' +
        '<div class="adv-ch"><b class="prix ' + c.pri + '">' + c.pri + "</b><b class='adv-t'>" + (i + 1) + ". " + esc(cd.title) + "</b>" +
        "<i>涉及 " + c.mars.length + " 个市场 · " + c.rids.length + " 条规则 · 单项降分 " + (c.cutMax || 0) + " · 最高基准分 " + c.sevMax + "</i></div>" +
        '<p class="adv-why"><b>为什么必须做　</b>' + esc(cd.why) + "</p>" +
        '<p class="adv-now"><b>现状　</b>' + esc(c.mars.join("、")) + "　对应规则：" + c.rids.slice(0, 6).map((r) => esc(r)).join("、") +
          (c.rids.length > 6 ? " 等 " + c.rids.length + " 条" : "") + (cd.status ? "　状态：" + esc(cd.status) : "") + "</p>" +
        '<ol class="adv-steps">' + cd.steps.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ol>" +
        '<table class="adv-kv"><tbody>' +
          "<tr><th>交付物</th><td>" + esc(cd.deliv.join("；")) + "</td></tr>" +
          "<tr><th>责任</th><td>" + esc(cd.owner) + "</td></tr>" +
          "<tr><th>时点</th><td>" + esc(cd.when) + "</td></tr>" +
          "<tr><th>验收</th><td>" + esc(cd.kpi) + "</td></tr>" +
          "<tr><th>不做的后果</th><td>" + esc(cd.fail) + "</td></tr>" +
          "<tr><th>投入</th><td>" + esc(cd.res || "按内部人力排期") + "（平台不代填金额，按实际询价）</td></tr>" +
        "</tbody></table></div>";
    };
    sec.push({
      lv: 2, no: "6.2", title: "优先动作手册",
      sub: "逐张卡片可直接落到责任人与交付物",
      html: h2("6.2\u3000优先动作手册：P0 与 P1", "每一张卡都对应到规则编号，可回溯到条文") +
        '<p class="sm">卡片按「先 P0、再按降分」排列；同一类义务在多国重复出现时合并为一张卡，避免逐国重抄。' +
        "每张卡的步骤按「先判定、再落地、后留证」的顺序写，可直接作为内部作业指导。</p>" +
        main.map(cardHTML).join("")
    });

    const restHTML = rest.length ? ('<p class="sec-lead"><b>其余事项　</b>下列动作单条降分低，但条数多、跨市场重复，漏做会累积成因，按常规执行、随体系落地。</p>' +
      '<table class="tb sm9"><thead><tr><th class="nc">级别</th><th>动作</th><th>涉及市场</th><th class="nc">条数</th><th class="nc">最高降分</th><th>时点</th></tr></thead><tbody>' +
      rest.map((c) => "<tr><td class='" + "nc" + "'><b class='prix " + c.pri + "'>" + c.pri + "</b></td><td>" + esc(c.card.title) +
        "</td><td class='sm'>" + esc(c.mars.join("、")) + "</td><td class='nc'>" + c.rids.length + "</td><td class='nc'>" +
        (c.cutMax || "—") + "</td><td class='sm'>" + esc(c.card.when) + "</td></tr>").join("") +
      "</tbody></table>") : "";



    /* 5) 90 天路线 */
    const phase = { P0: [0, 30], P1: [15, 60], P2: [45, 90] };
    const groups = ["P0", "P1", "P2"].map((p, gi) => {
      const list = cards.filter((c) => c.pri === p).slice(0, 4);
      const span = phase[p];
      const step = (span[1] - span[0]) / Math.max(1, list.length);
      return {
        label: p + (p === "P0" ? " 先做" : p === "P1" ? " 并行" : " 收口"),
        items: list.map((c, i) => ({ s: span[0] + step * i, e: span[0] + step * (i + 1) + 3, n: String(c.card.title).replace(/^应对 ?/, "").replace(/[：:].*$/, "").slice(0, 14),
          c: p === "P0" ? "#c95a45" : p === "P1" ? "#cf9333" : "#2f9a80" }))
      };
    });
    const phased = [
      { d: "第 1–30 天", t: "止血", p: "冻结未完成的 P0 项：清单筛查、许可判定、认证送样、运输单证四件事先落地，保证已有订单不卡在关境。" },
      { d: "第 15–60 天", t: "并轨", p: "P1 与 P0 并行：把各国准入登记、税号、代表人与 EPR 注册一次配置，多国复用同一套底稿。" },
      { d: "第 45–90 天", t: "固化", p: "把 P2 的程序与记录并入日常流程：出货检查表、留证规则、年度复核日历，形成可审计的常规动作。" },
      { d: "第 90 天后", t: "复核", p: "按季度重跑本报告；规则库每日更新，生效日一到分数自动变化，复核时只看变化项。" }
    ];
    sec.push({
      lv: 2, no: "6.3", title: "其余事项与 90 天落地路线",
      sub: "先收尾 P2，再排四段路线",
      html: h2("6.3\u3000其余事项与 90 天落地路线", "三档并行推进，不排队等前一项做完") +
        restHTML +
        '<p class="sec-lead" style="margin-top:3mm"><b>90 天路线　</b>把上面的动作排到日历上：P0 冻结在头 30 天，P1 与之并行，P2 在后 45 天固化，第 90 天后进入季度复核。</p>' +
        C.gantt(groups) +
        '<table class="tb sm9"><thead><tr><th class="nc">时段</th><th class="nc">主题</th><th>这一段要完成什么</th></tr></thead><tbody>' +
        phased.map((x) => "<tr><td class='nc'>" + x.d + "</td><td class='nc'><b>" + x.t + "</b></td><td>" + x.p + "</td></tr>").join("") +
        "</tbody></table>"
    });

    /* 6) 角色与分工 */
    const roles = [
      ["出口合规", "清单筛查、许可判定、两用物项分类", "P0 判定与许可申请", "法务、关务"],
      ["关务", "归类、原产地、报关与税负", "HTS 与优惠主张", "出口合规、财务"],
      ["认证工程师", "认证路径、送样、证书维护", "各国准入取证", "研发、品质"],
      ["品质与供应链", "电池参数、材料溯源、包装数据", "单证与数据供给", "认证、合规"],
      ["法务", "合同条款、知识产权、争议解决", "条款审查与备案", "商务、合规"],
      ["财务与税务", "税号、VAT、结算路径、转移定价", "税负与资金合规", "关务、法务"],
      ["物流", "运输条目、包装标记、承运人确认", "出货前检查", "关务、品质"]
    ];
    sec.push({
      lv: 2, no: "6.4", title: "角色与分工",
      sub: "七类角色，一人可兼多岗，但每项动作要有唯一主办",
      html: h2("6.4\u3000谁来做：七类角色的分工", "每项动作只有一个主办，避免集体负责等于无人负责") +
        '<table class="tb sm9"><thead><tr><th>角色</th><th>主责范围</th><th>本报告里承接什么</th><th>需要配合</th></tr></thead><tbody>' +
        roles.map((r) => "<tr><td><b>" + r[0] + "</b></td><td class='sm'>" + r[1] + "</td><td class='sm'>" + r[2] + "</td><td class='sm'>" + r[3] + "</td></tr>").join("") +
        "</tbody></table>" +
        '<p class="sm">中小企业常见配置是 1 名合规负责人兼出口合规与关务，认证与品质由研发兼；此时 P0 项必须外部委托（认证机构、报关行、当地代表），' +
        "但判定与留证仍须企业自己做，委托不能转移责任。</p>"
    });

    return { sections: sec, stats: { n: cards.length, p0: nOf("P0"), p1: nOf("P1"), p2: nOf("P2"), maxCut: cutSum("P0") } };
  }
  window.BSAdviceSection = { build: buildAdvisory };
})();
