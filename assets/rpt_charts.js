/* 报告图表引擎 v2：以毫米为绘图单位（1 用户单位 = 1mm），纸面字体 2.0–2.5mm，横向图宽 182mm */
(function () {
  const MAC = (window.BS_MAC || { 极低: "#A3BFD0", 较低: "#93BFAF", 中等: "#D6C48A", 较高: "#DFA478", 极高: "#C9808A" });
  /* 与网页同一套阈值（window.BS_BAND = 平台 bandOf），只是换成白底可读的马卡龙色 */
  const BAND = (v) => (v == null ? "#9aa4a0" : (window.BS_BAND && MAC[window.BS_BAND(v).name]) ? MAC[window.BS_BAND(v).name] : "#9aa4a0");
  const DIMN = { D1: "贸易合规", D2: "地缘政治", D3: "出口管制", D4: "物流航运", D5: "合同法务", D6: "资本结算" };
  const INK = "#1a1a1a", MUTE = "#63747b", LINE = "#c3ccc9", SOFT = "#eef3f1";
  const F = "font-family:'PingFang SC','Microsoft YaHei','Noto Sans SC',system-ui,sans-serif";

  /* 1) 六维雷达 */
  function radar(dm, opt) {
    opt = opt || {};
    const keys = ["D1", "D2", "D3", "D4", "D5", "D6"];
    /* 画布留足左右天地，标签与分值全部落在框内：原来 88mm 宽，右侧「D2 地缘政治 77」被裁掉半截，
       看起来就是数字飞出框、和网格叠在一起 */
    const W = 106, H = 82, cx = 53, cy = 40, R = 23;
    const ang = (i) => (-Math.PI / 2) + i * Math.PI / 3;
    const pt = (i, r) => [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))];
    let g = "";
    [0.33, 0.66, 1].forEach((k) => {
      const p = keys.map((_, i) => { const q = pt(i, R * k); return q[0].toFixed(1) + "," + q[1].toFixed(1); }).join(" ");
      g += '<polygon points="' + p + '" fill="none" stroke="' + LINE + '" stroke-width=".25"/>';
    });
    keys.forEach((_, i) => {
      const q = pt(i, R);
      g += '<line x1="' + cx + '" y1="' + cy + '" x2="' + q[0].toFixed(1) + '" y2="' + q[1].toFixed(1) + '" stroke="' + LINE + '" stroke-width=".25"/>';
    });
    const vals = keys.map((k) => (dm[k] == null ? 0 : Math.max(0, Math.min(100, dm[k]))));
    const poly = vals.map((v, i) => { const q = pt(i, R * v / 100); return q[0].toFixed(1) + "," + q[1].toFixed(1); }).join(" ");
    g += '<polygon points="' + poly + '" fill="rgba(47,154,128,.17)" stroke="#2f9a80" stroke-width=".4"/>';
    vals.forEach((v, i) => {
      const q = pt(i, R * v / 100);
      g += '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r=".55" fill="' + BAND(v) + '"/>';
    });
    keys.forEach((k, i) => {
      const q = pt(i, R + 7.2);
      const anchor = Math.abs(q[0] - cx) < 2 ? "middle" : q[0] > cx ? "start" : "end";
      const dy = q[1] < cy - 12 ? -2.0 : q[1] > cy + 12 ? 4.0 : 1.0;
      /* 名称一行、分值一行，行距 3.4mm；分值不再压在六边形顶点上 */
      g += '<text x="' + q[0].toFixed(1) + '" y="' + (q[1] + dy).toFixed(1) + '" font-size="2.7" fill="' + INK + '" text-anchor="' + anchor + '" ' + F + '>' +
        k + " " + DIMN[k] + "</text>" +
        '<text x="' + q[0].toFixed(1) + '" y="' + (q[1] + dy + 3.4).toFixed(1) + '" font-size="3.2" font-weight="700" fill="' + BAND(vals[i]) +
        '" text-anchor="' + anchor + '" ' + F + ">" + (dm[k] == null ? "—" : Math.round(dm[k])) + "</text>";
    });
    if (opt.title) g += '<text x="1" y="4.4" font-size="2.7" fill="' + MUTE + '" ' + F + ">" + opt.title + "</text>";
    const wm = parseFloat(opt.w || "68");
    return '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid meet" style="width:' + wm + "mm;height:" +
      (wm * H / W).toFixed(1) + 'mm">' + g + "</svg>";
  }

  /* 2) 横向条形（市场对比）：行高与条厚按纸面阅读重算，避免在 A4 上压成一条细线 */
  function hbar(items) {
    const rowH = 9.6, top = 1.6, lw = 42, bw = 118, nw = 16;
    const W = lw + bw + nw + 6;
    let g = "";
    items.forEach((it, i) => {
      const y = top + i * rowH;
      const v = it.val == null ? 0 : Math.max(0, Math.min(100, it.val));
      const w = bw * v / 100;
      g += '<text x="' + (lw - 2.6) + '" y="' + (y + 5.6).toFixed(1) + '" font-size="3.6" fill="' + INK + '" text-anchor="end" ' + F + ">" + it.label + "</text>";
      g += '<rect x="' + lw + '" y="' + (y + 1.5) + '" width="' + bw + '" height="4.6" fill="' + SOFT + '" rx="1.1"/>';
      if (w > 0) g += '<rect x="' + lw + '" y="' + (y + 1.5) + '" width="' + w.toFixed(1) + '" height="4.6" fill="' + BAND(v) + '" rx="1.1" fill-opacity=".95"/>';
      if (w > 0) g += '<rect x="' + lw + '" y="' + (y + 1.5) + '" width="' + w.toFixed(1) + '" height="1.1" fill="#ffffff" fill-opacity=".28" rx=".5"/>';
      g += '<text x="' + (lw + bw + 2.2) + '" y="' + (y + 5.8).toFixed(1) + '" font-size="4.0" font-weight="700" fill="' + BAND(v) + '" ' + F + ">" +
        (it.val == null ? "—" : it.val) + "</text>";
    });
    const h = top + items.length * rowH + 1.6;
    return '<svg viewBox="0 0 ' + W + " " + h + '" preserveAspectRatio="none" style="width:100%;height:' + h + 'mm">' + g + "</svg>";
  }

  /* 3) 六维热力矩阵：格高按纸面重算，整幅按 182mm 等比铺满不横向拉伸 */
  function heat(rows) {
    const lw = 40, cw = 23.6, rh = 12.4, top = 6.4;
    const W = lw + cw * 6, H = top + rows.length * rh + 1.6;
    let g = "";
    ["D1", "D2", "D3", "D4", "D5", "D6"].forEach((k, i) => {
      g += '<text x="' + (lw + cw * i + cw / 2) + '" y="' + (top - 2.1) + '" font-size="3.2" fill="' + MUTE + '" text-anchor="middle" ' + F + ">" + k + " " + DIMN[k] + "</text>";
    });
    rows.forEach((r, i) => {
      const y = top + i * rh;
      g += '<text x="' + (lw - 2.6).toFixed(1) + '" y="' + (y + rh / 2 + 1.2).toFixed(1) + '" font-size="3.55" fill="' + INK + '" text-anchor="end" ' + F + ">" + r.label + "</text>";
      ["D1", "D2", "D3", "D4", "D5", "D6"].forEach((k, j) => {
        const v = r.dm[k];
        const x = lw + cw * j;
        const bh = rh - 3.4;
        g += '<rect x="' + (x + .5) + '" y="' + (y + 1.0) + '" width="' + (cw - 1.1) + '" height="' + bh + '" fill="' + (v == null ? "#f2f5f4" : BAND(v)) +
          '" fill-opacity="' + (v == null ? "1" : "1") + '" rx="1.2"/>';
        g += '<rect x="' + (x + .5) + '" y="' + (y + 1.0) + '" width="' + (cw - 1.1) + '" height="1.4" fill="#ffffff" fill-opacity=".26" rx=".7"/>';
        g += '<text x="' + (x + cw / 2) + '" y="' + (y + 1.0 + bh / 2 + 1.5).toFixed(1) + '" font-size="3.8" fill="' + (v == null ? MUTE : "#22312e") +
          '" text-anchor="middle" font-weight="700" ' + F + ">" + (v == null ? "—" : Math.round(v)) + "</text>";
      });
    });
    return '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid meet" style="width:100%;height:' + H + 'mm">' + g + "</svg>";
  }

  /* 4) 分档构成条 */
  function stack(items) {
    const rh = 5.2, top = 1.2, lw = 40, bw = 136;
    const W = lw + bw + 2;
    let g = "";
    items.forEach((it, i) => {
      const y = top + i * rh;
      g += '<text x="' + (lw - 2) + '" y="' + (y + 3.7).toFixed(1) + '" font-size="3.0" fill="' + INK + '" text-anchor="end" ' + F + ">" + it.label + "</text>";
      let x = lw;
      const segs = it.segs.filter((s) => s.n > 0);
      const tot = segs.reduce((a, b) => a + b.n, 0) || 1;
      segs.forEach((s) => {
        const w = bw * s.n / tot;
        g += '<rect x="' + x.toFixed(1) + '" y="' + y + '" width="' + w.toFixed(1) + '" height="2.8" fill="' + s.c + '"/>';
        if (w > 9) g += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (y + 2.5).toFixed(1) + '" font-size="2.65" fill="#fff" text-anchor="middle" ' + F + ">" + s.n + "</text>";
        x += w;
      });
      if (!segs.length) g += '<rect x="' + lw + '" y="' + y + '" width="' + bw + '" height="2.8" fill="' + SOFT + '"/>';
    });
    const h = top + items.length * rh + 1;
    return '<svg viewBox="0 0 ' + W + " " + h + '" preserveAspectRatio="none" style="width:100%;height:' + h + 'mm">' + g + "</svg>";
  }

  /* 5) 优先级矩阵 */
  function scatter(points, opt) {
    opt = opt || {};
    const W = 90, H = 62, l = 9, r = 2, t = 3, b = 8;
    const pw = W - l - r, phh = H - t - b;
    const cx = (v) => l + pw * Math.max(0, Math.min(100, v)) / 100;
    const cyv = (v) => t + phh - phh * Math.max(0, Math.min(30, v)) / 30;
    let g = '<rect x="' + l + '" y="' + t + '" width="' + pw + '" height="' + phh + '" fill="#fbfdfc" stroke="' + LINE + '" stroke-width=".25"/>';
    [0, 25, 50, 75, 100].forEach((v) => {
      g += '<line x1="' + cx(v).toFixed(1) + '" y1="' + t + '" x2="' + cx(v).toFixed(1) + '" y2="' + (t + phh) + '" stroke="' + LINE + '" stroke-width=".2" stroke-dasharray=".8,.8"/>';
      g += '<text x="' + cx(v).toFixed(1) + '" y="' + (t + phh + 3.6) + '" font-size="2.8" fill="' + MUTE + '" text-anchor="middle" ' + F + ">" + v + "</text>";
    });
    [0, 10, 20, 30].forEach((v) => {
      g += '<line x1="' + l + '" y1="' + cyv(v).toFixed(1) + '" x2="' + (l + pw) + '" y2="' + cyv(v).toFixed(1) + '" stroke="' + LINE + '" stroke-width=".2" stroke-dasharray=".8,.8"/>';
      g += '<text x="' + (l - 1.2) + '" y="' + (cyv(v) + 1) + '" font-size="2.8" fill="' + MUTE + '" text-anchor="end" ' + F + ">" + v + "</text>";
    });
    g += '<text x="' + (l + pw / 2) + '" y="' + (H - 1.4) + '" font-size="2.8" fill="' + MUTE + '" text-anchor="middle" ' + F + ">规则基准分 severity →</text>";
    g += '<text x="2.2" y="' + (t + phh / 2) + '" font-size="2.8" fill="' + MUTE + '" text-anchor="middle" ' + F + ' transform="rotate(-90,2.2,' + (t + phh / 2) + ')">降分上限 →</text>';
    const C = { P0: "#c95a45", P1: "#cf9333", P2: "#2f9a80" };
    points.forEach((p) => {
      g += '<circle cx="' + cx(p.sev).toFixed(1) + '" cy="' + cyv(p.cut).toFixed(1) + '" r=".85" fill="' + (C[p.pri] || MUTE) + '" fill-opacity=".85"/>';
    });
    const wm = parseFloat(opt.w || "92");
    /* max-width:100% 兜底：栏目宽度变窄时图跟着缩，不再伸到右栏文字底下 */
    return '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid meet" style="width:' + wm + "mm;max-width:100%;height:auto\">" + g + "</svg>";
  }

  /* 6) 90 天路线 */
  function gantt(groups) {
    const W = 182, l = 26, r = 2, t = 2, rowH = 5.2, b = 7;
    const pw = W - l - r;
    const rows = groups.reduce((a, gr) => a + gr.items.length + 1, 0);
    const H = t + rows * rowH + b;
    let g = "";
    [0, 30, 60, 90].forEach((d) => {
      const x = l + pw * d / 90;
      g += '<line x1="' + x.toFixed(1) + '" y1="' + t + '" x2="' + x.toFixed(1) + '" y2="' + (H - b) + '" stroke="' + LINE + '" stroke-width=".2" stroke-dasharray=".8,.8"/>';
      const an = d === 90 ? "end" : d === 0 ? "start" : "middle";
      g += '<text x="' + x.toFixed(1) + '" y="' + (H - b + 3.8) + '" font-size="2.8" fill="' + MUTE + '" text-anchor="' + an + '" ' + F + ">D+" + d + "</text>";
    });
    let y = t;
    groups.forEach((gr) => {
      if (!gr.items.length) return;
      g += '<text x="' + (l - 2).toFixed(1) + '" y="' + (y + 3.4).toFixed(1) + '" font-size="2.95" font-weight="700" fill="' + INK + '" text-anchor="end" ' + F + ">" + gr.label + "</text>";
      y += rowH;
      gr.items.forEach((it) => {
        const x0 = l + pw * Math.max(0, Math.min(90, it.s)) / 90;
        const x1 = l + pw * Math.max(0, Math.min(90, it.e)) / 90;
        const w = Math.max(1.2, x1 - x0);
        const c = it.c || "#2f9a80";
        const tw = String(it.n).length * 1.85 + 2.8;
        const inside = w > tw || (x1 + tw > W - 1);
        g += '<rect x="' + x0.toFixed(1) + '" y="' + (y + .9).toFixed(1) + '" width="' + w.toFixed(1) + '" height="2.5" fill="' + c + '" fill-opacity=".92" rx=".7"/>';
        g += '<text x="' + (inside ? (x0 + 1.2) : (x1 + 1.6)).toFixed(1) + '" y="' + (y + 2.85).toFixed(1) + '" font-size="2.55" fill="' + "#22312e" + '" ' + F + ">" + it.n + "</text>";
        y += rowH;
      });
    });
    return '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" style="width:100%;height:' + H + 'mm">' + g + "</svg>";
  }

  /* 7) 权重环 */
  function donut(parts, opt) {
    opt = opt || {};
    const W = 44, H = 44, cx = 22, cy = 22, R = 16, r0 = 9;
    let a0 = -Math.PI / 2, g = "";
    const COLS = ["#2f9a80", "#4a86cf", "#ab9d42", "#cf9333", "#c95a45", "#909a96"];
    parts.forEach((p, i) => {
      const a1 = a0 + Math.PI * 2 * (p.v || 0);
      const path = "M" + (cx + R * Math.cos(a0)).toFixed(2) + "," + (cy + R * Math.sin(a0)).toFixed(2) +
        " A" + R + "," + R + " 0 " + (a1 - a0 > Math.PI ? 1 : 0) + " 1 " + (cx + R * Math.cos(a1)).toFixed(2) + "," + (cy + R * Math.sin(a1)).toFixed(2) +
        " L" + (cx + r0 * Math.cos(a1)).toFixed(2) + "," + (cy + r0 * Math.sin(a1)).toFixed(2) +
        " A" + r0 + "," + r0 + " 0 " + (a1 - a0 > Math.PI ? 1 : 0) + " 0 " + (cx + r0 * Math.cos(a0)).toFixed(2) + "," + (cy + r0 * Math.sin(a0)).toFixed(2) + " Z";
      g += '<path d="' + path + '" fill="' + COLS[i % 6] + '" fill-opacity="1" stroke="#fff" stroke-width=".22"/>';
      if ((a1 - a0) > 0.45) {
        const am = (a0 + a1) / 2, rr = (R + r0) / 2;
        g += '<text x="' + (cx + rr * Math.cos(am)).toFixed(1) + '" y="' + (cy + rr * Math.sin(am) + .9).toFixed(1) + '" font-size="2.95" fill="#fff" text-anchor="middle" ' + F + ">" +
          (p.v * 100).toFixed(0) + "%</text>";
      }
      a0 = a1;
    });
    const wm = parseFloat(opt.w || "40");
    return '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid meet" style="width:' + wm + "mm;height:" + wm + 'mm">' + g + "</svg>";
  }

  window.BSCharts = { radar: radar, hbar: hbar, heat: heat, stack: stack, scatter: scatter, gantt: gantt, donut: donut, BAND: BAND, DIMN: DIMN };
})();
