/* 关境之间 · BORDER SIGHT —— 3D 地球视图（与平面地图并存，可切换）
   ---------------------------------------------------------------------------
   五条硬约束（与站点其余部分保持一致）：
   1) 分数、档位、国旗全部读 app.js 已载入的 S.snap / S.byIso / S.iso，不内嵌任何写死数字；
      快照一更新，球面颜色与悬停读数自动跟着变，不再二次抓数据。
   2) 五档填色直接调用 mapFillOf()——与平面地图、图例、雷达、排序条同一套阈值、同一套暗底混合，
      同一国家在任何视图里都是同一种颜色。
   3) 球面几何单独走 data/globe_geo.json（经纬度，0.1 度整数）；日更只换分数，不换几何。
   4) 只有切到 3D 才起渲染循环；切回平面、页面隐藏、滚出视口一律停帧。
   5) 所有类名带 g3- 前缀、所有选择器挂在 .g3-stage 之内，不碰站点既有的 .map-wrap / .mlbl / .card-h。 */

(function () {
  "use strict";

  const GEO_URL = "data/globe_geo.json";
  const RAD = Math.PI / 180;
  /* 球面只标板块大的国家：与平面地图那 20 个锚点同源，改用 geometry 里的 label 坐标 */
  const LAB_ISO = ["USA", "CAN", "BRA", "ARG", "RUS", "DEU", "FRA", "GBR", "TUR", "SAU",
    "DZA", "EGY", "NGA", "ZAF", "IND", "CHN", "JPN", "IDN", "AUS", "MEX"];

  const GEO = { raw: null, loading: null };

  function loadGeo() {
    if (GEO.raw) return Promise.resolve(GEO.raw);
    if (GEO.loading) return GEO.loading;
    const v = typeof DATA_V === "string" ? DATA_V : "";
    GEO.loading = fetch(GEO_URL + (v ? "?v=" + v : ""))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("globe_geo " + r.status))))
      .then((raw) => {
        GEO.raw = prep(raw);
        GEO.loading = null;
        return GEO.raw;
      })
      .catch((e) => {
        GEO.loading = null;
        throw e;
      });
    return GEO.loading;
  }

  /* 几何文件的两种写法都吃：环里既可能是 [lon,lat] 点对，也可能是拍平的整数数组；
     坐标单位一律是 0.1 度整数，这里统一转成度并拍平成 Float64Array（x,y,x,y…） */
  function flatRing(r) {
    if (r.length && typeof r[0] === "object") {
      const f = new Float64Array(r.length * 2);
      for (let i = 0; i < r.length; i += 1) {
        f[i * 2] = r[i][0] / 10;
        f[i * 2 + 1] = r[i][1] / 10;
      }
      return f;
    }
    const f = new Float64Array(r.length);
    for (let i = 0; i < r.length; i += 1) f[i] = r[i] / 10;
    return f;
  }

  /* 经纬度整数 → 环结构：既存度数点列（拾取用），也预先算好每个顶点的球面单位向量
     （wx, wy, wz）。旋转时只需要把它按当前视角做一次线性组合，不用每帧对一万个顶点
     重算 sin/cos——这是球面能跑到 60 帧的关键 */
  function prepRing(r) {
    const pts = flatRing(r);
    const n = pts.length / 2;
    const w = new Float64Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      const la = pts[i * 2 + 1] * RAD;
      const lo = pts[i * 2] * RAD;
      const cla = Math.cos(la);
      w[i * 3] = cla * Math.sin(lo);
      w[i * 3 + 1] = Math.sin(la);
      w[i * 3 + 2] = cla * Math.cos(lo);
    }
    return { pts: pts, w: w, n: n };
  }

  /* 经纬度整数 → Float64Array 环，顺带算每个国家的经纬包围盒（拾取时先做一次廉价剪枝） */
  function prep(raw) {
    const paths = {};
    Object.keys(raw.paths || {}).forEach((iso) => {
      const rings = raw.paths[iso].map(prepRing);
      let mnLo = 999, mnLa = 999, mxLo = -999, mxLa = -999;
      rings.forEach((rg) => {
        const f = rg.pts;
        for (let i = 0; i < f.length; i += 2) {
          const lo = f[i], la = f[i + 1];
          if (lo < mnLo) mnLo = lo;
          if (lo > mxLo) mxLo = lo;
          if (la < mnLa) mnLa = la;
          if (la > mxLa) mxLa = la;
        }
      });
      paths[iso] = { rings: rings, bbox: [mnLo, mnLa, mxLo, mxLa] };
    });
    const dots = {};
    Object.keys(raw.dots || {}).forEach((iso) => { dots[iso] = [raw.dots[iso][0] / 10, raw.dots[iso][1] / 10]; });
    const labels = {};
    Object.keys(raw.labels || {}).forEach((iso) => { labels[iso] = [raw.labels[iso][0] / 10, raw.labels[iso][1] / 10]; });
    return { paths: paths, dots: dots, labels: labels, isoList: Object.keys(paths), dotList: Object.keys(dots) };
  }

  function nameOf(iso) {
    const c = (S.byIso || {})[iso];
    if (c) return c.country;
    return (typeof ISO_CN === "object" && ISO_CN[iso]) || iso;
  }
  /* ── 单个球体实例 ─────────────────────────────────────────────────────
     host：地图卡里的 .map-wrap；球面绝对定位叠在平面地图之上，
     指针与滚轮事件在本层 stopPropagation，不会触发平面地图自己的缩放与拖拽。 */
  function Globe(host, opts) {
    this.host = host;
    this.opts = opts || {};
    this.key = this.opts.key || "map";
    this.metric = this.opts.metric || "score";
    this.alive = false;
    this.lon = 105;
    this.lat = 22;
    this.zoom = 1;
    this.spin = false;
    this.drag = null;
    this.inertia = null;
    this.anim = null;
    this.dirty = false;
    this.raf = 0;
    this.ts = 0;
    this.P = null;
    this.hover = "";
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.pickRaf = 0;
    this.tipOn = "";
    this.px = null;
    this.py = null;
    this.inCv = false;
    this.tickTs = 0;
    this.justDragged = false;
    this.lblMap = null;
    /* 背景星野：按画布尺寸生成一次（归一化坐标），之后每帧只按经纬度做视差平移 */
    this.stars = null;
    this.starKey = "";
    /* 两个可见性开关：viewOn 由路由控制（切到别的页就关），inSight 由 IntersectionObserver 控制
       （首页往下滚到雷达区、球滚出视口也关）。两者任一为假就不排队帧。 */
    this.viewOn = true;
    this.inSight = true;
    this.pTs = 0;
    this.io = null;
    this.stage = null;
    this.cv = null;
    this.ctx = null;
    /* rAF 回调是裸函数调用，this 会是 undefined：先绑死，否则第一帧就 throw */
    this.loop = this.loop.bind(this);
  }

  Globe.prototype.mount = function () {
    const host = this.host;
    if (!host) return this;
    const stage = document.createElement("div");
    stage.className = "g3-stage";
    /* 留一个反向引用：性能自测要拿到实例量单帧耗时，也方便排查「按钮亮了球没转」这类状态问题 */
    stage.__g3 = this;
    stage.innerHTML =
      '<canvas class="g3-canvas" aria-label="3D 地球"></canvas>' +
      '<div class="g3-lbls"></div>' +
      (this.opts.hint === false ? "" : '<div class="g3-hint">拖动旋转 · 滚轮缩放 · 悬停看分值 · 点击进国别页</div>') +
      '<div class="g3-chips">' +
      '<button type="button" class="g3-chip" data-g3="spin" aria-pressed="false"><i class="g3-ci"></i>自动旋转</button>' +
      '<button type="button" class="g3-chip" data-g3="reset"><i class="g3-cr"></i>复位视角</button>' +
      "</div>";
    host.appendChild(stage);
    this.stage = stage;
    this.lblMap = null;
    this.cv = stage.querySelector(".g3-canvas");
    this.ctx = this.cv.getContext("2d");
    this.lblBox = stage.querySelector(".g3-lbls");
    this.alive = true;
    this.bind();
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.resize();
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(host);
    }
    this.onVis = () => { if (document.hidden) this.stop(); else this.request(); };
    document.addEventListener("visibilitychange", this.onVis);
    /* 滚出视口（首页向下滚到雷达/排行时球在框外）也停帧，
       否则球在看不见的地方一直转，整台机器都在替它算 */
    if (window.IntersectionObserver) {
      if (this.io) this.io.disconnect();
      this.io = new IntersectionObserver((es) => {
        const vis = !!(es[0] && es[0].isIntersecting);
        if (vis === this.inSight) return;
        this.inSight = vis;
        if (vis) this.request();
        else this.stop();
      }, { threshold: 0.02 });
      this.io.observe(stage);
    }
    /* 显示出来的那一刻做一次入场：球体从 0.94 轻微放大到 1，配 0.38s 淡入 */
    stage.classList.add("in");
    /* 建层时所属视图不是当前页就先按不可见起手，免得一上来就在后台空转 */
    const vw = stage.closest(".view");
    if (vw && !vw.classList.contains("on")) {
      this.viewOn = false;
      this.stop();
    }
    /* 重新建层（切回 3D / 页面重画）后按钮外观要跟上真实状态，不能亮着却停着 */
    const sp = stage.querySelector('[data-g3="spin"]');
    if (sp) {
      sp.classList.toggle("on", !!this.spin);
      sp.setAttribute("aria-pressed", this.spin ? "true" : "false");
    }
    return this;
  };

  /* stage 被站点重画覆盖（fillPaths 换过 innerHTML）后按同一状态重建一层 */
  Globe.prototype.ensure = function () {
    if (!this.stage || !this.stage.isConnected) {
      this.stage = null;
      this.mount();
      this.paint();
    }
  };

  Globe.prototype.bind = function () {
    const cv = this.cv;
    const rectOf = () => cv.getBoundingClientRect();

    cv.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.stopPropagation();
      this.drag = { x: e.clientX, y: e.clientY, vx: 0, vy: 0, moved: false };
      this.anim = null;
      this.inertia = null;
      this.hideTip();
      cv.style.cursor = "grabbing";
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 老内核忽略 */ }
      this.request();
    });

    cv.addEventListener("pointermove", (e) => {
      const r = rectOf();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      /* 记下光标位置：自动旋转时球在动，卡片要跟着重算压在哪个国家上 */
      this.px = e.clientX;
      this.py = e.clientY;
      this.inCv = mx >= 0 && my >= 0 && mx <= this.w && my <= this.h;
      if (this.drag) {
        e.stopPropagation();
        const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
        this.drag.x = e.clientX;
        this.drag.y = e.clientY;
        if (Math.abs(dx) + Math.abs(dy) > 0.6) this.drag.moved = true;
        const k = 58 / (this.P ? this.P.R : 100);
        this.lon -= dx * k;
        this.lat = Math.max(-82, Math.min(82, this.lat + dy * k));
        this.drag.vx = dx;
        this.drag.vy = dy;
        this.request();
        return;
      }
      if (!this.pickRaf) {
        this.pickRaf = requestAnimationFrame(() => {
          this.pickRaf = 0;
          this.pickAt(mx, my, e.clientX, e.clientY);
        });
      }
    });

    const end = (e) => {
      if (!this.drag) return;
      const d = this.drag;
      this.drag = null;
      cv.style.cursor = "grab";
      this.justDragged = d.moved;
      try { cv.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (d.moved && (Math.abs(d.vx) > 1.2 || Math.abs(d.vy) > 1.2)) {
        this.inertia = { vx: d.vx, vy: d.vy };
      }
      this.request();
    };
    cv.addEventListener("pointerup", end);
    cv.addEventListener("pointercancel", end);

    cv.addEventListener("pointerleave", () => {
      if (this.drag) return;
      this.hover = "";
      this.inCv = false;
      this.px = null; this.py = null;
      this.hideTip();
      this.request();
    });

    cv.addEventListener("click", (e) => {
      /* 拖着转完松手那一下不算点击：与平面地图的判据一致 */
      if (this.justDragged) { this.justDragged = false; return; }
      const r = rectOf();
      const iso = this.hit(e.clientX - r.left, e.clientY - r.top);
      const c = iso ? (S.byIso || {})[iso] : null;
      if (c) location.hash = "#country/" + encodeURIComponent(c.country);
    });

    cv.addEventListener("dblclick", (e) => { e.preventDefault(); this.reset(); });

    cv.addEventListener("wheel", (e) => {
      /* 已经是原始比例还往下滚，说明用户想滚页面：交还给浏览器 */
      if (this.zoom <= 0.56 && e.deltaY > 0) return;
      e.preventDefault();
      e.stopPropagation();
      const f = 1 - e.deltaY * 0.0011;
      this.zoom = Math.max(0.55, Math.min(2.6, this.zoom * f));
      this.anim = null;
      this.request();
    }, { passive: false });

    this.stage.querySelector('[data-g3="spin"]').addEventListener("click", (e) => {
      e.stopPropagation();
      /* 状态与按钮外观只在这一个入口里改，杜绝「按钮亮了但状态没开」 */
      this.setSpin(!this.spin);
    });
    this.stage.querySelector('[data-g3="reset"]').addEventListener("click", (e) => {
      e.stopPropagation();
      this.reset();
    });
  };

  /* 自动旋转的唯一开关：状态、按钮外观、帧循环一起对齐 */
  Globe.prototype.setSpin = function (on) {
    this.spin = !!on;
    /* 拖动残影或惯性会挡住旋转分支，开启时先清干净 */
    if (this.spin) { this.drag = null; this.inertia = null; this.ts = 0; }
    const btn = this.stage && this.stage.querySelector('[data-g3="spin"]');
    if (btn) {
      btn.classList.toggle("on", this.spin);
      btn.setAttribute("aria-pressed", this.spin ? "true" : "false");
    }
    this.request();
  };

  /* 路由切换时由 app.js 调：只有当前页的那颗球允许排帧 */
  Globe.prototype.setActive = function (b) {
    const on = b !== false;
    if (on === this.viewOn) return;
    this.viewOn = on;
    if (on) this.request();
    else { this.stop(); this.hideTip(); }
  };

  /* 复位视角：instant 为真时直接落到默认角度（进 3D 时用，不做回位动画）。
     回位过程中清掉拖动残影与惯性，避免动画结束后被它们顶住不动 */
  Globe.prototype.reset = function (instant) {
    this.drag = null;
    this.inertia = null;
    this.hover = "";
    this.hideTip();
    if (instant) {
      this.anim = null;
      this.lon = 105; this.lat = 22; this.zoom = 1;
      this.dirty = true;
      this.paint();
      this.request();
      return;
    }
    this.anim = { lon: 105, lat: 22, zoom: 1, k: 0.13 };
    this.request();
  };

  Globe.prototype.resize = function () {
    if (!this.cv || !this.host) return;
    const r = this.host.getBoundingClientRect();
    const w = Math.max(120, Math.round(r.width));
    const h = Math.max(120, Math.round(r.height));
    /* 球面是一万多个顶点的路径填充，每帧成本几乎只跟画布像素数走：
       2 倍屏 + 1400px 宽的卡，画布会到 320 万像素，软渲染下一帧就要 40ms。
       这里给"总像素 ≤ 180 万"的硬上限——大卡自动降到 1.3~1.5 倍，
       小卡（手机 390×236 只有 9 万像素）照样吃满 2 倍屏，清晰度不受影响。 */
    const budget = 1.8e6;
    const dprCap = Math.sqrt(budget / Math.max(1, w * h));
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, w < 620 ? 1.6 : 2, dprCap));
    if (w === this.w && h === this.h && dpr === this.dpr && this.cv.width) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    this.cv.style.width = w + "px";
    this.cv.style.height = h + "px";
    this.paint();
  };

  Globe.prototype.view = function () {
    const cx = this.w / 2;
    const cy = this.h / 2;
    /* 半径同时受宽高约束：宽卡（地图页约 1376×567）按高度定，球能把高度占满；
       高卡（首页手机 236px）按高度定也不会顶到边缘。0.30/0.46 是给外圈辉光留的余量 */
    const R = Math.min(this.w * 0.30, this.h * 0.46) * this.zoom;
    const lon0 = this.lon * RAD;
    const lat0 = Math.max(-80, Math.min(80, this.lat)) * RAD;
    return { cx: cx, cy: cy, R: R, cl: Math.cos(lon0), sl: Math.sin(lon0), cp: Math.cos(lat0), sp: Math.sin(lat0) };
  };

  function proj(P, lonDeg, latDeg) {
    const la = latDeg * RAD, lo = lonDeg * RAD;
    const wx = Math.cos(la) * Math.sin(lo), wy = Math.sin(la), wz = Math.cos(la) * Math.cos(lo);
    const x2 = P.cl * wx - P.sl * wz;
    const y2 = -P.sp * P.sl * wx + P.cp * wy - P.sp * P.cl * wz;
    const z2 = P.cp * P.sl * wx + P.sp * wy + P.cp * P.cl * wz;
    return [P.cx + P.R * x2, P.cy - P.R * y2, z2, x2, y2];
  }

  function unproject(P, x, y, z) {
    const wx = P.cl * x - P.sp * P.sl * y + P.cp * P.sl * z;
    const wy = P.cp * y + P.sp * z;
    const wz = -P.sl * x - P.sp * P.cl * y + P.cp * P.cl * z;
    return [Math.atan2(wx, wz) / RAD, Math.asin(Math.max(-1, Math.min(1, wy))) / RAD];
  }

  /* 经纬网的单位向量一次算好，之后每帧只做线性组合，不再逐点三角运算 */
  const GRAT = (function () {
    const lines = [];
    let pts = [];
    let n = 0;
    for (let lon = -180; lon < 180; lon += 15) {
      pts = new Float64Array(54 * 3);
      n = 0;
      for (let lat = -78; lat <= 78; lat += 3) {
        const la = lat * RAD, lo = lon * RAD;
        pts[n * 3] = Math.cos(la) * Math.sin(lo);
        pts[n * 3 + 1] = Math.sin(la);
        pts[n * 3 + 2] = Math.cos(la) * Math.cos(lo);
        n += 1;
      }
      lines.push({ w: pts, n: n });
    }
    for (let lat = -75; lat <= 75; lat += 15) {
      const la = lat * RAD;
      pts = new Float64Array(121 * 3);
      n = 0;
      for (let lon = -180; lon <= 180; lon += 3) {
        const lo = lon * RAD;
        pts[n * 3] = Math.cos(la) * Math.sin(lo);
        pts[n * 3 + 1] = Math.sin(la);
        pts[n * 3 + 2] = Math.cos(la) * Math.cos(lo);
        n += 1;
      }
      lines.push({ w: pts, n: n });
    }
    return lines;
  })();

  /* 一条经纬线按当前视角描边：转到背面的点断开，不在球缘连出一根直线 */
  function strokeGraticule(ctx, P) {
    const cl = P.cl, sl = P.sl, cp = P.cp, sp = P.sp;
    const cx = P.cx, cy = P.cy, R = P.R;
    for (let li = 0; li < GRAT.length; li += 1) {
      const g = GRAT[li];
      const w = g.w;
      let started = false;
      ctx.beginPath();
      for (let i = 0; i < g.n; i += 1) {
        const wx = w[i * 3], wy = w[i * 3 + 1], wz = w[i * 3 + 2];
        const nz = cp * sl * wx + sp * wy + cp * cl * wz;
        if (nz < 0) { started = false; continue; }
        const nx = cl * wx - sl * wz;
        const ny = -sp * sl * wx + cp * wy - sp * cl * wz;
        const sx = cx + R * nx, sy = cy - R * ny;
        if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
  }

  /* 单个多边形环按可见半球（z=0 平面）裁剪：Sutherland–Hodgman，输出屏幕坐标点列。
     球背面不画，是几何裁掉的，不是靠透明度藏起来——这样边缘不会出现半透明的鬼影。
     顶点用预存单位向量，旋转只做线性组合。 */
  function clipRing(rg, P) {
    const n = rg.n;
    const w = rg.w;
    const cl = P.cl, sl = P.sl, cp = P.cp, sp = P.sp;
    let px = 0, py = 0, pz = 1;
    const out = [];
    for (let i = 0; i < n; i += 1) {
      const wx = w[i * 3], wy = w[i * 3 + 1], wz = w[i * 3 + 2];
      const nx = cl * wx - sl * wz;
      const ny = -sp * sl * wx + cp * wy - sp * cl * wz;
      const nz = cp * sl * wx + sp * wy + cp * cl * wz;
      if (i === 0) {
        /* 起点直接落位，不做插值（第一点没有"上一点"） */
        if (nz >= 0) out.push([nx, ny]);
        px = nx; py = ny; pz = nz;
        continue;
      }
      if (pz >= 0) {
        if (nz >= 0) out.push([nx, ny]);
        else {
          const t = pz / (pz - nz);
          out.push([px + (nx - px) * t, py + (ny - py) * t]);
        }
      } else if (nz >= 0) {
        const t = pz / (pz - nz);
        out.push([px + (nx - px) * t, py + (ny - py) * t]);
        out.push([nx, ny]);
      }
      px = nx;
      py = ny;
      pz = nz;
    }
    return out.length >= 3 ? out : null;
  }

  function inRing(x, y, ring) {
    let inside = false;
    const n = ring.length / 2;
    let j = n - 1;
    for (let i = 0; i < n; i += 1) {
      const xi = ring[i * 2], yi = ring[i * 2 + 1], xj = ring[j * 2], yj = ring[j * 2 + 1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
      j = i;
    }
    return inside;
  }

  /* 描边宽度：与平面地图的三层描边同一套比例（极高最粗、无数据最细），换算到画布 px */
  function lwOf(k) {
    if (!k.on) return 0.8;
    if (k.nm === "极高") return 1.4;
    if (k.nm === "较高") return 1.3;
    if (k.nm === "中等") return 1.15;
    return 1.05;
  }

  /* ── 绘制 ───────────────────────────────────────────────────────────── */
  /* ── 深空背景 ──────────────────────────────────────────────────────────
     球体外面原来只有一层渐变，静看像块暗玻璃，转起来也没有参照物。
     这里补星带、星野与地平辉光，全部压在球体之下，只做空间感，不参与数据表达：
       ① 星带：一条 -0.30 rad 的斜向柔光，随经度做极小幅度摆动，两端自然消隐；
       ② 星野三层：远层细密（视差 0.22）、中层（0.48）、近层偏大且带一圈淡晕（0.88），
          经纬度变化时三层各按自己的系数平移——球在转、星在远，层次就出来了；
       ③ 地平辉光：球底一片横向柔光，球看起来悬在光雾上，而不是浮在虚空。
     颜色只取站点青绿与五档里的青/金（金只占 2.5% 且压得很淡），绝不引蓝紫，
     与卡片外层渐变同源，切到 3D 时不会像贴了一张宇宙壁纸上去。 */
  const SKY_TONES = [
    [234, 251, 246], /* 冷白：绝大多数星 */
    [124, 253, 230], /* 站点青 */
    [64, 224, 176],  /* 较低档青绿 */
    [239, 208, 78],  /* 中等档金，极少量 */
  ];
  const SKY_PAR = [0.22, 0.48, 0.88];

  /* 星点按画布尺寸生成一次，坐标归一化（0~1），resize 后按新尺寸重算。
     密度按面积定：地图页 1376×567 约 170 颗、首页 508×236 约 60 颗；
     上限 210，再多背景会"下雪"，反而糊掉球面边界。 */
  Globe.prototype.ensureStars = function () {
    const W = this.w, H = this.h;
    const key = W + "x" + H;
    if (this.stars && this.starKey === key) return this.stars;
    const n = Math.max(60, Math.min(200, Math.round((W * H) / 4600)));
    const list = [];
    const tanB = Math.tan(-0.30);
    for (let i = 0; i < n; i += 1) {
      const d = Math.random();
      const layer = d < 0.60 ? 0 : d < 0.88 ? 1 : 2;
      const tone = Math.random();
      /* 近四成星点落在斜向银河带上：星野因此有一条可辨的"密度带"，
         而不是均匀撒胡椒面。带宽用两个随机数相加近似高斯，中间厚、两边薄 */
      let nx = Math.random();
      let ny;
      const onBand = Math.random() < 0.38;
      if (onBand) {
        const g = (Math.random() + Math.random() - 1) * 0.5;
        ny = 0.5 + ((nx - 0.5) * W * tanB) / H + g * 0.11;
      } else {
        ny = Math.random();
      }
      const base = layer === 0 ? 0.26 + Math.random() * 0.24 : layer === 1 ? 0.32 + Math.random() * 0.26 : 0.42 + Math.random() * 0.26;
      list.push({
        x: nx,
        y: Math.max(0.02, Math.min(0.98, ny)),
        layer: layer,
        t: tone < 0.90 ? 0 : tone < 0.96 ? 1 : tone < 0.985 ? 2 : 3,
        r: layer === 0 ? 0.4 + Math.random() * 0.25 : layer === 1 ? 0.75 + Math.random() * 0.4 : 1.25 + Math.random() * 0.6,
        /* 带内的星再亮半档：银河的密度差靠"同样大小但更亮"来读，比单纯多撒点干净 */
        a: Math.min(0.86, base + (onBand ? 0.06 : 0)),
        ph: Math.random() * 6.2832,
        sp: 0.55 + Math.random() * 1.5,
      });
    }
    this.stars = list;
    /* 银河尘：带内一粒粒比星更小更淡的尘点，专门把"带"画实——
       只靠一条渐变，那只会是一块亮雾；有了尘点才像星云 */
    const dust = [];
    const nd = Math.round(W / 9);
    for (let i = 0; i < nd; i += 1) {
      const u = Math.random();
      const g = (Math.random() + Math.random() - 1) * 0.5;
      dust.push({
        x: u,
        y: 0.5 + ((u - 0.5) * W * tanB) / H + g * 0.075,
        a: 0.06 + Math.random() * 0.10,
      });
    }
    this.dust = dust;
    this.starKey = key;
    return list;
  };

  Globe.prototype.paintSky = function (ctx, W, H, P, fast) {
    const stars = this.ensureStars();
    const R = P.R, cx = P.cx, cy = P.cy;
    const t = performance.now() / 1000;
    /* 经度是不断累加的（可正可负），先按圈取模再算位移：
       长时间自动旋转也不会把星野一路推出画框 */
    const lon = ((this.lon % 360) + 360) % 360;
    const lat = this.lat - 22;

    /* ① 星带：先压扁成椭圆再填充，只在中段有颜色，两端没有硬边 */
    ctx.save();
    ctx.translate(cx + Math.sin(lon * RAD) * W * 0.05, H * 0.5 + lat * 0.5);
    ctx.rotate(-0.30);
    ctx.scale(1, 0.30);
    const gb = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(W, R * 2.2) * 0.9);
    gb.addColorStop(0, "rgba(140,243,220,0.078)");
    gb.addColorStop(0.42, "rgba(96,190,196,0.038)");
    gb.addColorStop(1, "rgba(40,90,110,0)");
    ctx.fillStyle = gb;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(W, R * 2.2) * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    /* ② 银河尘：先铺一层极小的尘点，把下面那条柔光"压实"成星云，再撒星 */
    const dust = this.dust || [];
    for (let i = 0; i < dust.length; i += 1) {
      const du = dust[i];
      let dx = du.x + (lon / 360) * 0.56;
      dx -= Math.floor(dx);
      const dy = du.y * H + lat * 0.30;
      if (dy < -4 || dy > H + 4) continue;
      ctx.fillStyle = "rgba(206,242,238," + du.a.toFixed(3) + ")";
      ctx.fillRect(dx * W, dy, 1, 1);
    }

    /* ② 星野：拖动（fast）时只压暗、不闪，避免甩动时整片星一起眨眼 */
    for (let i = 0; i < stars.length; i += 1) {
      const st = stars[i];
      const par = SKY_PAR[st.layer];
      let x = st.x + (lon / 360) * par;
      x -= Math.floor(x);
      const y = Math.max(-8, Math.min(H + 8, st.y * H + lat * par * 0.55));
      const a = fast ? st.a * 0.8 : st.a * (0.72 + 0.28 * Math.sin(t * st.sp + st.ph));
      const rgb = SKY_TONES[st.t];
      const sx = x * W;
      /* 远层直接落一个 1px 方点：0.4px 的圆经抗锯齿会被抹成灰斑，看着像屏幕脏点；
         1px 方点在 dpr≥1 时是干净的亮点，缩到手机上也不会糊成雾 */
      if (st.r < 0.7) {
        ctx.fillStyle = "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + a.toFixed(3) + ")";
        ctx.fillRect(sx - 0.5, y - 0.5, 1, 1);
        continue;
      }
      /* 近层带一圈很淡的晕做出"远近"；不用 shadowBlur，逐星发光会拖慢帧率 */
      if (st.layer === 2) {
        ctx.fillStyle = "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + (a * 0.17).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(sx, y, st.r * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + a.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(sx, y, st.r, 0, Math.PI * 2);
      ctx.fill();
      /* 最亮的一档补两道很短的十字光：只有四五颗星有，远看是星芒，
         近看不会变成满屏加号（线宽压到 0.9、透明度只有星本身的两成） */
      if (st.layer === 2 && st.a > 0.55) {
        ctx.strokeStyle = "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + (a * 0.22).toFixed(3) + ")";
        ctx.lineWidth = 0.9;
        const len = st.r * 3.6;
        ctx.beginPath();
        ctx.moveTo(sx - len, y);
        ctx.lineTo(sx + len, y);
        ctx.moveTo(sx, y - len);
        ctx.lineTo(sx, y + len);
        ctx.stroke();
      }
    }

    /* ③ 地平辉光：上半片会被球体盖住，只在球底外缘透出来 */
    ctx.save();
    ctx.translate(cx, cy + R * 1.02);
    ctx.scale(1, 0.32);
    const gg = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 1.36);
    gg.addColorStop(0, "rgba(63,217,176,0.085)");
    gg.addColorStop(0.55, "rgba(45,160,160,0.034)");
    gg.addColorStop(1, "rgba(30,100,120,0)");
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Globe.prototype.paint = function () {
    const ctx = this.ctx;
    const G = GEO.raw;
    if (!ctx || !this.w || !G) return;
    const P = this.view();
    this.P = P;
    const W = this.w, H = this.h;
    const cx = P.cx, cy = P.cy, R = P.R;
    /* 只有拖动这种大幅甩动才跳过辉光与高光：自动旋转要保持完整质感，
       否则球在慢慢转、质感却在转动期间掉一截，观感会闪 */
    const fast = !!this.drag;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    /* 0–3. 不随自转变化的一整层底图：深空星野 + 球外大气辉光 + 轨道环 + 球面海面。
       这四步是四次满幅渐变填充，转起来每帧重做就要 20ms 以上，
       正是首页 3D 一转就把主线程吃满的直接原因。
       现在把它们连同高光、暗角缓存成两张离屏图，旋转时每帧只贴两次图。 */
    const lay = this.layers(P);
    /* 球外那圈星野、大气辉光、海面在自转时一个像素都不变，没必要每帧整屏擦掉重铺：
       只把球体所在的方框（含轨道环与辉光，1.42R）擦干净、只贴这一块的底图。
       995×456 的卡上，这一刀砍掉的是每帧近百万像素的填充。 */
    const bx = Math.max(0, Math.floor(cx - R * 1.42));
    const by = Math.max(0, Math.floor(cy - R * 1.42));
    const bw = Math.max(1, Math.min(W, Math.ceil(cx + R * 1.42)) - bx);
    const bh = Math.max(1, Math.min(H, Math.ceil(cy + R * 1.42)) - by);
    if (this.fullKey !== lay.key) {
      /* 画布尺寸或缩放变了：整屏铺一次，之后回到局部 */
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(lay.base, 0, 0, W, H);
      this.fullKey = lay.key;
      this.localOn = (bw * bh) / (W * H) < 0.6;
    } else if (this.localOn) {
      ctx.clearRect(bx, by, bw, bh);
      ctx.drawImage(lay.base, bx * this.dpr, by * this.dpr, bw * this.dpr, bh * this.dpr, bx, by, bw, bh);
    } else {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(lay.base, 0, 0, W, H);
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    /* 4. 经纬网：15 度一格，色与平面地图经纬线同源（#7CFDE6） */
    ctx.strokeStyle = "rgba(124,253,230,0.115)";
    ctx.lineWidth = 1;
    strokeGraticule(ctx, P);

    /* 5. 陆地：投影 + 半球裁剪后，按档位合并成 5 条 Path2D 一次画完。
       逐国画要发 339 次 fill + 339 次 stroke，合并后只剩 5+5 次，
       在手机上这点差别直接决定旋转是 28 帧还是 50 帧。颜色一律走 mapFillOf，
       阈值、暗底混合与平面地图完全同一套。 */
    const shapes = [];
    const bands = {};
    for (let i = 0; i < G.isoList.length; i += 1) {
      const iso = G.isoList[i];
      const g = G.paths[iso];
      const scr = [];
      for (let ri = 0; ri < g.rings.length; ri += 1) {
        const cp = clipRing(g.rings[ri], P);
        if (cp) scr.push(cp);
      }
      if (!scr.length) continue;
      const k = mapFillOf((S.byIso || {})[iso], this.metric);
      shapes.push({ iso: iso, scr: scr, k: k });
      const bd = bands[k.nm] || (bands[k.nm] = { path: new Path2D(), k: k });
      addPath(bd.path, scr, cx, cy, R);
    }
    ctx.lineJoin = "round";
    /* 5a 填色：.42 透明度与平面地图的 fill-opacity 对齐，球体渐变能透上来，陆地不会压成色块 */
    ctx.globalAlpha = 0.42;
    Object.keys(bands).forEach((nm) => {
      ctx.fillStyle = bands[nm].k.f;
      ctx.fill(bands[nm].path, "evenodd");
    });
    ctx.globalAlpha = 1;
    /* 5b 描边：亮色描边是地图的「霓虹边」，球面上按同一比例压细 */
    Object.keys(bands).forEach((nm) => {
      const k = bands[nm].k;
      ctx.globalAlpha = k.on ? k.so : 0.28;
      ctx.strokeStyle = k.s;
      ctx.lineWidth = lwOf(k);
      ctx.stroke(bands[nm].path);
    });
    ctx.globalAlpha = 1;
    /* 5c 光晕：只给有分档位补一层外发光，拖动或旋转时整条跳过 */
    if (!fast) {
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 0.085;
      Object.keys(bands).forEach((nm) => {
        const k = bands[nm].k;
        if (!k.on) return;
        ctx.strokeStyle = k.s;
        ctx.stroke(bands[nm].path);
      });
      ctx.globalAlpha = 1;
    }

    /* 6. 无面小国的圆点：半径按球体尺寸给，手机上也能点到 */
    for (let i = 0; i < G.dotList.length; i += 1) {
      const iso = G.dotList[i];
      const pr = proj(P, G.dots[iso][0], G.dots[iso][1]);
      if (pr[2] <= 0.02) continue;
      const k = mapFillOf((S.byIso || {})[iso], this.metric);
      const rr = Math.max(2.2, R * 0.0092);
      ctx.beginPath();
      ctx.arc(pr[0], pr[1], rr, 0, Math.PI * 2);
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = k.s;
      ctx.fill();
      ctx.globalAlpha = k.on ? 0.9 : 0.35;
      ctx.strokeStyle = k.s;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /* 7. 悬停：白描边 + 面层提亮，读法与平面地图的 hover 一致（不靠滤镜，靠描边） */
    const hv = this.hover;
    if (hv) {
      for (let i = 0; i < shapes.length; i += 1) {
        if (shapes[i].iso !== hv) continue;
        const hp = new Path2D();
        addPath(hp, shapes[i].scr, cx, cy, R);
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = shapes[i].k.f;
        ctx.fill(hp, "evenodd");
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = "#EAF9FD";
        ctx.lineWidth = 1.5;
        ctx.stroke(hp);
        ctx.globalAlpha = 1;
        break;
      }
    }

    /* 8–9. 高光、边缘暗角与球缘同属"不随自转变化"的一层，直接贴缓存的上层图。
       同样只贴球体那一块：球缘在 1.42R 以内，全部覆盖 */
    ctx.restore();
    if (this.localOn) ctx.drawImage(lay.top, bx * this.dpr, by * this.dpr, bw * this.dpr, bh * this.dpr, bx, by, bw, bh);
    else ctx.drawImage(lay.top, 0, 0, W, H);

    this.paintLabels();
  };

  /* 两张离屏图层：base = 星空 + 大气辉光 + 轨道环 + 海面（球面之下），
     top = 高光 + 暗角 + 球缘（球面之上）。
     只有画布尺寸、球半径与球心变化时才重建——自转改变的是经度，这层一点不动。 */
  Globe.prototype.layers = function (P) {
    const key = [this.w, this.h, Math.round(P.R * 2), Math.round(P.cx * 2), Math.round(P.cy * 2), this.dpr].join("|");
    if (key === this.layKey && this.lay) return this.lay;
    if (!this.lay) {
      this.lay = { base: document.createElement("canvas"), top: document.createElement("canvas") };
    }
    const px = Math.max(1, Math.round(this.w * this.dpr));
    const py = Math.max(1, Math.round(this.h * this.dpr));
    const cvs = [this.lay.base, this.lay.top];
    for (let i = 0; i < 2; i += 1) {
      if (cvs[i].width !== px || cvs[i].height !== py) {
        cvs[i].width = px;
        cvs[i].height = py;
      }
    }
    this.buildBase(this.lay.base.getContext("2d"), P);
    this.buildTop(this.lay.top.getContext("2d"), P);
    this.layKey = key;
    this.lay.key = key;
    return this.lay;
  };

  Globe.prototype.buildBase = function (c, P) {
    const W = this.w, H = this.h, cx = P.cx, cy = P.cy, R = P.R;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, W, H);

    /* 0. 深空背景：星带 + 三层星野 + 地平辉光，全部在球体之下 */
    this.paintSky(c, W, H, P, false);

    /* 1. 球外大气辉光：暖青压到很淡，和卡片自己的绿色渐变光接得上，不在球外糊一圈蓝 */
    const g0 = c.createRadialGradient(cx, cy, R * 0.93, cx, cy, R * 1.34);
    g0.addColorStop(0, "rgba(63,217,176,0.16)");
    g0.addColorStop(0.4, "rgba(63,217,176,0.07)");
    g0.addColorStop(0.72, "rgba(45,150,150,0.03)");
    g0.addColorStop(1, "rgba(40,120,140,0)");
    c.fillStyle = g0;
    c.beginPath();
    c.arc(cx, cy, R * 1.34, 0, Math.PI * 2);
    c.fill();

    /* 2. 装饰轨道环：呼应站点 logo 那圈轨道，只留极淡一笔，不喧宾夺主 */
    c.save();
    c.translate(cx, cy);
    c.rotate(-0.22);
    c.beginPath();
    c.ellipse(0, 0, R * 1.2, R * 0.36, 0, 0, Math.PI * 2);
    c.strokeStyle = "rgba(124,253,230,0.10)";
    c.lineWidth = 1;
    c.setLineDash([3, 9]);
    c.stroke();
    c.setLineDash([]);
    c.restore();

    /* 2b. 外圈刻度环：每 5 度一根 2.2px 短线、每 30 度 5px，半径和球面经纬网错开 0.12R，
        只在球体最外缘露出极淡一圈，给画面一根"仪器骨架"，不与球面线打架 */
    const rr = R * 1.12;
    c.strokeStyle = "rgba(140,243,220,0.075)";
    c.lineWidth = 1;
    c.beginPath();
    for (let deg = 0; deg < 360; deg += 5) {
      const rad = deg * RAD;
      const co = Math.cos(rad), si = Math.sin(rad);
      const l = deg % 30 === 0 ? 5 : 2.2;
      c.moveTo(cx + co * rr, cy + si * rr);
      c.lineTo(cx + co * (rr + l), cy + si * (rr + l));
    }
    c.stroke();

    /* 3. 球体海面：与平面地图 .map-wrap 里 sea 渐变同色系（墨绿黑，不是蓝黑） */
    const g1 = c.createRadialGradient(cx - R * 0.38, cy - R * 0.42, R * 0.05, cx, cy, R * 1.02);
    g1.addColorStop(0, "#0C2124");
    g1.addColorStop(0.46, "#081316");
    g1.addColorStop(0.82, "#050B0D");
    g1.addColorStop(1, "#04070A");
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.fillStyle = g1;
    c.fill();
  };

  Globe.prototype.buildTop = function (c, P) {
    const W = this.w, H = this.h, cx = P.cx, cy = P.cy, R = P.R;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, W, H);

    /* 8. 球面高光 + 边缘暗角：让平面填充有体积感，不像贴上去的色块 */
    c.save();
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.clip();
    const gh = c.createRadialGradient(cx - R * 0.44, cy - R * 0.5, R * 0.02, cx - R * 0.26, cy - R * 0.3, R * 0.95);
    gh.addColorStop(0, "rgba(255,255,255,0.075)");
    gh.addColorStop(0.42, "rgba(210,252,244,0.032)");
    gh.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = gh;
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.fill();
    const g2 = c.createRadialGradient(cx - R * 0.34, cy - R * 0.38, R * 0.22, cx, cy, R * 1.1);
    g2.addColorStop(0, "rgba(255,255,255,0)");
    g2.addColorStop(0.55, "rgba(0,0,0,0)");
    g2.addColorStop(1, "rgba(0,6,8,0.52)");
    c.fillStyle = g2;
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.fill();
    c.restore();

    /* 9. 球缘受光：双层青绿，与卡片边框 --edge 同色系 */
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.strokeStyle = "rgba(140,243,220,0.30)";
    c.lineWidth = 1.1;
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, R - 1.7, 0, Math.PI * 2);
    c.strokeStyle = "rgba(63,217,176,0.13)";
    c.lineWidth = 3.2;
    c.stroke();
  };

  /* 把一组裁剪后的环追加进一条 Path2D：按档位合并绘制时用它一次画完同色陆地 */
  function addPath(p, scr, cx, cy, R) {
    for (let ri = 0; ri < scr.length; ri += 1) {
      const cp = scr[ri];
      p.moveTo(cx + R * cp[0][0], cy - R * cp[0][1]);
      for (let j = 1; j < cp.length; j += 1) p.lineTo(cx + R * cp[j][0], cy - R * cp[j][1]);
      p.closePath();
    }
  }

  /* 国家标签走页面层：位置每帧按投影重算，字号恒定，不会跟着球一起放大发糊 */
  Globe.prototype.paintLabels = function () {
    const box = this.lblBox;
    const P = this.P;
    const G = GEO.raw;
    if (!box || !P || !G) return;
    if (!this.lblMap) {
      this.lblMap = {};
      LAB_ISO.forEach((iso) => {
        if (!G.labels[iso] || !(S.byIso || {})[iso]) return;
        const el = document.createElement("span");
        el.className = "g3-lbl";
        el.textContent = iso;
        box.appendChild(el);
        this.lblMap[iso] = el;
      });
    }
    Object.keys(this.lblMap).forEach((iso) => {
      const el = this.lblMap[iso];
      const pr = proj(P, G.labels[iso][0], G.labels[iso][1]);
      /* 转到背面就淡出：0.16–0.55 的 z 做余晖过渡，不在球缘上突然消失 */
      const a = pr[2] <= 0.16 ? 0 : Math.min(1, (pr[2] - 0.16) / 0.39);
      if (a <= 0.02) {
        if (el.style.opacity !== "0") el.style.opacity = "0";
        return;
      }
      el.style.opacity = a.toFixed(2);
      el.style.transform = "translate(" + pr[0].toFixed(1) + "px," + pr[1].toFixed(1) + "px) translate(-50%,-50%) scale(" +
        (0.94 + a * 0.06).toFixed(2) + ")";
    });
  };

  /* ── 拾取与提示 ─────────────────────────────────────────────────────── */
  Globe.prototype.hit = function (mx, my) {
    const P = this.P;
    const G = GEO.raw;
    if (!P || !G) return "";
    const x = (mx - P.cx) / P.R, y = -(my - P.cy) / P.R;
    const r2 = x * x + y * y;
    if (r2 > 1) return "";
    const z = Math.sqrt(Math.max(0, 1 - r2));
    const ll = unproject(P, x, y, z);
    const lon = ll[0], lat = ll[1];
    /* 小国圆点优先：屏幕上离圆点 9px 内直接命中，免得小岛被旁边的大陆抢走 */
    for (let i = 0; i < G.dotList.length; i += 1) {
      const iso = G.dotList[i];
      const pr = proj(P, G.dots[iso][0], G.dots[iso][1]);
      if (pr[2] > 0.02) {
        const dx = pr[0] - mx, dy = pr[1] - my;
        if (dx * dx + dy * dy <= 81) return iso;
      }
    }
    for (let i = 0; i < G.isoList.length; i += 1) {
      const iso = G.isoList[i];
      const g = G.paths[iso];
      const b = g.bbox;
      let ok = false;
      for (let k = -1; k <= 1; k += 1) {
        const lo = lon + 360 * k;
        if (lo >= b[0] - 0.2 && lo <= b[2] + 0.2 && lat >= b[1] - 0.2 && lat <= b[3] + 0.2) { ok = true; break; }
      }
      if (!ok) continue;
      for (let ri = 0; ri < g.rings.length; ri += 1) {
        for (let k = -1; k <= 1; k += 1) {
          if (inRing(lon + 360 * k, lat, g.rings[ri].pts)) return iso;
        }
      }
    }
    return "";
  };

  Globe.prototype.pickAt = function (mx, my, clientX, clientY) {
    const iso = this.hit(mx, my);
    if (iso !== this.hover) {
      this.hover = iso;
      this.request();
      if (iso) this.showTip(iso, clientX, clientY);
      else this.hideTip();
    } else if (iso) {
      this.moveTip(clientX, clientY);
    }
  };

  /* ── 悬停信息卡（球面专属，不进站点共用 #tip） ─────────────────────────
     设计要点：① 国旗按需只拉当前这一面（本地矢量旗，取不到再退 CDN，再退三字代码），
     图到之前先出暗色占位与卡体，不等图片才出卡——这就是"流式"；
     ② 卡体先出名称/档位/总分，六条读数条再按 34ms 间隔依次长到真实长度；
     ③ 档位与条色一律走 bandOf()，同一个国家在球面、平面、排行榜里永远同色。 */
  const CARD = { el: null, rank: null, ref: null, n: 0 };

  /* 页面一滚，卡就离开光标了：任何滚动（含内层容器的 scroll）都立刻收起卡，
     免得鼠标没动、卡却挂在页面上方挡着图 */
  document.addEventListener("scroll", function () {
    if (CARD.el) CARD.el.classList.remove("on");
  }, true);

  function cardEl() {
    if (CARD.el && CARD.el.isConnected) return CARD.el;
    const el = document.createElement("div");
    el.className = "g3c";
    el.setAttribute("role", "tooltip");
    document.body.appendChild(el);
    CARD.el = el;
    return el;
  }

  /* 综合排名在页面里按当期快照现算，不读后端写死的名次：日更换分后名次自动跟着变 */
  function rankMap() {
    if (CARD.ref === S.snap) return CARD.rank;
    const rows = (S.snap.countries || []).filter((c) => c.score != null);
    rows.sort((a, b) => b.score - a.score);
    CARD.rank = {};
    for (let i = 0; i < rows.length; i += 1) CARD.rank[rows[i].country] = i + 1;
    CARD.n = rows.length;
    CARD.ref = S.snap;
    return CARD.rank;
  }

  function flagHTML(c) {
    const a3 = (S.iso || {})[c.country] || "";
    const a2 = a3 ? (S.flags || {})[a3] || "" : "";
    if (!a2) {
      /* 旗帜映射还没载完或缺这一面：给三字代码占位，不留破图，也不缩成灰块 */
      return '<span class="g3c-fw mono"><i>' + esc(a3 || c.country.slice(0, 3)) + "</i></span>";
    }
    return '<span class="g3c-fw"><img class="g3c-fi" alt="" decoding="async" loading="eager" ' +
      'fetchpriority="high" src="assets/flags/' + esc(a2) + '.svg" data-fb="https://flagcdn.com/w40/' +
      esc(a2) + '.png"></span>';
  }

  /* 卡里那次国旗：本地 svg 到了就淡入；404 或有损时退 CDN；两次都失败就落回代码占位 */
  function loadFlag(el) {
    const fi = el.querySelector(".g3c-fi");
    if (!fi) return;
    const on = () => fi.classList.add("on");
    if (fi.complete && fi.naturalWidth) on();
    else fi.addEventListener("load", on, { once: true });
    fi.addEventListener("error", () => {
      const fb = fi.dataset.fb;
      if (fb && fi.getAttribute("src").indexOf(fb) < 0) {
        fi.setAttribute("src", fb);
        if (fi.complete && fi.naturalWidth) on();
        else fi.addEventListener("load", on, { once: true });
      } else {
        on();
        fi.style.visibility = "hidden";
      }
    });
  }

  function rulesCount(c) {
    const ru = c.rules_used || {};
    let n = 0;
    Object.keys(ru).forEach((k) => {
      const v = ru[k];
      n += Array.isArray(v) ? v.length : v ? 1 : 0;
    });
    return n;
  }

  function dimCells(c) {
    return '<div class="g3c-g">' + DKEYS.map((k) => {
      const dv = c.dims ? c.dims[k] : null;
      const db = bandOf(dv);
      const w = dv == null ? 0 : Math.max(0, Math.min(100, dv));
      return '<div class="g3c-c"><span class="g3c-cl">' + esc(DIM_SHORT[k]) + " <i>" + k + '</i></span><b class="g3c-cv"' +
        ' style="color:' + db.color + '">' + num(dv) + "</b>" +
        '<span class="g3c-tr"><i style="width:' + w + "%;background:" + db.color + ";color:" + db.color +
        '"></i></span></div>';
    }).join("") + "</div>";
  }

  function cardBody(c) {
    const rk = rankMap()[c.country];
    const bd = bandOf(c.score);
    let h = '<div class="g3c-hd">' + flagHTML(c) +
      '<span class="g3c-id"><b>' + esc(c.country) + "</b><i>" + esc(S.iso[c.country] || "") +
      (c.tier ? " · " + esc(c.tier) + " 档" : "") + "</i></span>" +
      (c.score == null ? '<span class="g3c-bd wait">未计入综合</span>'
        : '<span class="g3c-bd">' + esc(bd.name) + "</span>") + "</div>";
    if (c.score == null) {
      h += '<div class="g3c-void">该关境有读数但未计入综合：缺的那几维既无规则命中也无指标观测，' +
        "平台不拿区域均值、二手转述或估计值凑分，名次里也不占位。</div>";
    } else {
      h += '<div class="g3c-sc"><b class="g3c-v">' + num(c.score) + "</b>" +
        '<span class="g3c-sl">综合风险指数<i>0–100</i></span>' +
        '<span class="g3c-rk">第 ' + rk + " / " + CARD.n + "</span></div>";
    }
    h += dimCells(c);
    const nr = rulesCount(c);
    h += '<div class="g3c-ft"><span>' + (nr ? "命中 " + nr + " 条规则" : "规则命中待补") +
      "</span><b>点击查看国别详情 ›</b></div>";
    return h;
  }

  function voidBody(iso) {
    const cod = iso || "—";
    const why = (window.BS_NODATA_WHY || {})[iso];
    return '<div class="g3c-hd"><span class="g3c-fw mono"><i>' + esc(cod) + "</i></span>" +
      '<span class="g3c-id"><b>' + esc(iso ? nameOf(iso) : "该区域") + "</b><i>" + esc(cod) + " · 未单列</i></span>" +
      '<span class="g3c-bd wait">无数据</span></div>' +
      '<div class="g3c-void">' + esc(why ||
        "属地、飞地或争议区，不占平台 191 个关境的名额，也不单列算分；" +
        "它的往来风险并入所属关境的口径看，平台不拿区域均值或估计值凑数。") + "</div>";
  }

  Globe.prototype.showTip = function (iso, clientX, clientY) {
    const c = (S.byIso || {})[iso];
    this.tipOn = iso;
    showCard(c ? "c:" + c.country : "!" + iso, function () {
      return c ? cardBody(c) : voidBody(iso);
    }, c && c.score != null ? bandOf(c.score).color : "#8FA3B2", clientX, clientY);
  };

  /* 卡体、落位、收起三件事独立出来，平面地图的悬停也走这一套：
     同一个国家在球面与平面上弹出的永远是同一张卡、同一套读数和同一档颜色。 */
  const CARD_SHOW = { key: "", tw: 0, th: 0 };

  function showCard(key, maker, band, clientX, clientY) {
    const el = cardEl();
    if (CARD_SHOW.key !== key) {
      el.innerHTML = maker();
      el.style.setProperty("--bc", band);
      /* 六条读数条：先压 0，再按顺序长回真值，观感上像数据一条条流进来 */
      const bars = el.querySelectorAll(".g3c-tr > i");
      for (let i = 0; i < bars.length; i += 1) {
        const w = bars[i].style.width;
        bars[i].style.width = "0%";
        bars[i].style.transitionDelay = 70 + i * 34 + "ms";
        requestAnimationFrame(() => { bars[i].style.width = w; });
      }
      loadFlag(el);
      CARD_SHOW.key = key;
      CARD_SHOW.tw = el.offsetWidth;
      CARD_SHOW.th = el.offsetHeight;
    }
    placeCard(clientX, clientY);
    el.classList.add("on");
  }

  /* 跟随鼠标并自动避让：右下优先，右侧不够翻到光标左边，下方不够抬到光标上边，
     贴边时再夹进视口——卡永远整张露出来，不会被窗口切掉一半 */
  function placeCard(clientX, clientY) {
    const el = CARD.el;
    if (!el) return;
    const w = CARD_SHOW.tw || el.offsetWidth || 296;
    const h = CARD_SHOW.th || el.offsetHeight || 200;
    let x = clientX + 18;
    let y = clientY + 16;
    if (x + w > window.innerWidth - 10) x = Math.max(10, clientX - w - 18);
    if (y + h > window.innerHeight - 10) y = Math.max(10, clientY - h - 14);
    el.style.transform = "translate3d(" + Math.round(x) + "px," + Math.round(y) + "px,0)";
  }

  function hideCard() {
    if (CARD.el) CARD.el.classList.remove("on");
    CARD_SHOW.key = "";
  }

  Globe.prototype.moveTip = function (clientX, clientY) {
    placeCard(clientX, clientY);
  };

  Globe.prototype.hideTip = function () {
    const tp = document.getElementById("tip");
    if (tp) tp.classList.remove("on");
    hideCard();
    this.tipOn = "";
  };

  /* 给平面地图用的入口：传关境对象或 ISO3 都能出同一张卡 */
  const TIPAPI = {
    country: function (c, x, y) {
      showCard("c:" + c.country, function () { return cardBody(c); },
        c.score != null ? bandOf(c.score).color : "#8FA3B2", x, y);
    },
    void: function (iso, x, y) {
      showCard("!" + iso, function () { return voidBody(iso); }, "#8FA3B2", x, y);
    },
    hide: hideCard,
  };

  /* ── 帧循环 ─────────────────────────────────────────────────────────── */
  Globe.prototype.request = function () {
    this.dirty = true;
    if (this.alive && !this.raf) this.raf = requestAnimationFrame(this.loop);
  };

  Globe.prototype.stop = function () {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  Globe.prototype.destroy = function () {
    this.alive = false;
    this.stop();
    if (this.pickRaf) cancelAnimationFrame(this.pickRaf);
    if (this.ro) this.ro.disconnect();
    if (this.io) { this.io.disconnect(); this.io = null; }
    if (this.onVis) document.removeEventListener("visibilitychange", this.onVis);
    this.hideTip();
    if (this.stage && this.stage.parentNode) this.stage.parentNode.removeChild(this.stage);
    this.stage = null;
  };

  Globe.prototype.loop = function (ts) {
    this.raf = 0;
    if (!this.alive) return;
    if (document.hidden) return;
    /* 视图被切走或滚出视口：整帧停住，回来时由 setActive / IntersectionObserver 重新排帧 */
    if (!this.viewOn || !this.inSight) return;
    if (!this.stage || !this.stage.isConnected) this.ensure();
    const dt = Math.min(64, Math.max(1, ts - (this.ts || ts)));
    this.ts = ts;
    let more = false;

    if (this.anim) {
      const a = this.anim;
      this.lon += ((((a.lon - this.lon + 540) % 360) - 180)) * a.k;
      this.lat += (a.lat - this.lat) * a.k;
      this.zoom += (a.zoom - this.zoom) * a.k;
      this.dirty = true;
      if (Math.abs(this.lon - a.lon) < 0.2 && Math.abs(this.lat - a.lat) < 0.2 && Math.abs(this.zoom - a.zoom) < 0.004) {
        this.lon = a.lon;
        this.lat = a.lat;
        this.zoom = a.zoom;
        this.anim = null;
      }
      more = true;
    } else if (this.inertia) {
      const k = 58 / (this.P ? this.P.R : 100);
      this.lon -= this.inertia.vx * k * 0.35;
      this.lat = Math.max(-82, Math.min(82, this.lat + this.inertia.vy * k * 0.35));
      this.inertia.vx *= 0.90;
      this.inertia.vy *= 0.90;
      if (Math.abs(this.inertia.vx) + Math.abs(this.inertia.vy) < 0.22) this.inertia = null;
      this.dirty = true;
      more = true;
    }

    /* 自动旋转独立推进，不挂在上面两条分支的尾巴上：
       回位动画收敛的同一帧就能接上旋转，不会出现「球停下了、按钮还亮着」的空档 */
    if (this.spin && !this.drag && !this.anim) {
      this.lon += 6 * dt / 1000;
      this.dirty = true;
      more = true;
    }

    /* 自动旋转时球面在动，光标不动：每 90ms 重算一次光标压在哪个国家，
       卡片内容跟着球走，不会出现「指针在 A、卡片写着 B」的错位 */
    if (this.spin && this.tipOn && this.px != null && this.inCv && this.cv &&
        ts - (this.tickTs || 0) > 90 && this.P) {
      this.tickTs = ts;
      const r = this.cv.getBoundingClientRect();
      this.pickAt(this.px - r.left, this.py - r.top, this.px, this.py);
    }

    if (this.dirty) {
      /* 旋转期间隔一帧画一次（60Hz 屏 = 30fps，120Hz 屏 = 60fps，跟屏同步）：
         球速 6°/s，一帧挪 0.2 度、屏幕上一个像素级位移，看着仍是匀速转，
         主线程的填充量却直接减半。拖动、惯性、回位动画一律逐帧，手感不受影响。 */
      this.fc = (this.fc + 1) & 1;
      if (this.spin && !this.drag && !this.inertia && !this.anim && this.fc) {
        /* dirty 留着，下一帧再画 */
      } else {
        this.dirty = false;
        this.pTs = ts;
        this.paint();
      }
    }
    /* 只要还在旋转就继续排队，任何一帧的判空都不至于把循环掐断 */
    if (more || this.spin) this.raf = requestAnimationFrame(this.loop);
  };

  /* ── 切换按钮 ──────────────────────────────────────────────────────────
     平面 / 3D 两段式胶囊：滑块弹簧式滑过去，3D 那侧一颗青点常亮呼吸。
     首次进页不再整枚放大（旧版 attn 会 scale 两下，页面重画时又被重新挂上，
     看着就是「突然变大一下」并拖慢合成），提示只走地图页那圈绕边流光。
     键盘也能用（Tab 到胶囊上按回车切换）。 */
  function buildToggle(ctrl) {
    const el = document.createElement("div");
    el.className = "g3-tog";
    el.setAttribute("role", "tablist");
    el.setAttribute("aria-label", "地图视图切换");
    el.innerHTML =
      '<span class="g3-thumb"></span>' +
      '<button type="button" class="g3-tog-b" data-mode="flat" role="tab">平面</button>' +
      '<button type="button" class="g3-tog-b" data-mode="globe" role="tab"><i class="g3-dot"></i>3D</button>';
    const bf = el.querySelector('[data-mode="flat"]');
    const bg = el.querySelector('[data-mode="globe"]');
    const thumb = el.querySelector(".g3-thumb");
    let mode = "flat";

    const layout = () => {
      const w = bf.offsetWidth;
      thumb.style.width = w + "px";
      thumb.style.transform = mode === "globe" ? "translateX(" + w + "px)" : "translateX(0)";
    };

    const set = (m, silent) => {
      if (m !== "flat" && m !== "globe") return;
      const changed = m !== mode;
      mode = m;
      el.dataset.mode = m;
      bf.dataset.on = m === "flat" ? "1" : "0";
      bg.dataset.on = m === "globe" ? "1" : "0";
      bf.setAttribute("aria-selected", m === "flat" ? "true" : "false");
      bg.setAttribute("aria-selected", m === "globe" ? "true" : "false");
      layout();
      if (changed && !silent) ctrl.apply(m);
    };

    bf.addEventListener("click", (e) => { e.stopPropagation(); set("flat"); });
    bg.addEventListener("click", (e) => { e.stopPropagation(); set("globe"); });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        set(mode === "flat" ? "globe" : "flat");
      }
    });

    requestAnimationFrame(layout);
    ctrl.toggle = el;
    ctrl.setMode = set;
    return el;
  }

  /* ── 对外接口 ─────────────────────────────────────────────────────────── */
  const MODES = {};

  function attach(cfg) {
    const host = cfg.host;
    if (!host) return null;
    const key = cfg.key || "map";
    const prevMode = (MODES[key] && MODES[key].mode) || "flat";
    const old = MODES[key];
    /* 同一张卡被整页重画时，旧实例先拆掉，避免两层画布叠在一起 */
    if (old && old.globe) old.globe.destroy();
    MODES[key] = null;

    const flat = cfg.flat || host.querySelector("svg.map-svg");
    const globe = new Globe(host, {
      key: key,
      metric: cfg.metric || "score",
      /* 卡片头本来就有 .nh 说明文字的（首页），3D 时已经改写成 3D 的操作说明，
         球面里就不要再重复一行；地图页头部没有 .nh，才在球面上补一行小字 */
      hint: !(cfg.head && cfg.head.querySelector(".nh")),
    });
    const ctrl = { key: key, host: host, globe: globe, mode: "flat", flat: flat };

    /* 平面地图的国家标签每帧都会按平面投影重排，3D 时整层收起（用 CSS !important 兜底，
       这里只负责切换 data 属性与还原），所以不缓存节点，每次现查 */
    const lblsOf = () => host.querySelector(".map-lbls");

    ctrl.apply = (m) => {
      ctrl.mode = m;
      MODES[key] = ctrl;
      const nh = cfg.head && cfg.head.querySelector(".nh");
      if (m === "globe") {
        host.dataset.g3 = "3d";
        const lb = lblsOf();
        if (lb) lb.style.display = "none";
        if (nh) {
          if (!ctrl.nh) ctrl.nh = nh.textContent;
          nh.textContent = "拖动旋转 · 滚轮缩放 · 双击复位 · 点击国家进国别页";
        }
        loadGeo().then(() => {
          if (ctrl.mode !== "globe") return;
          if (!globe.stage || !globe.stage.isConnected) globe.mount();
          else globe.resize();
          globe.paint();
          /* 每次切到 3D 都从「复位视角 + 自动旋转」起手：第一眼是正对中国、
             直接看得出在转的球，不用用户再去找按钮 */
          globe.reset(true);
          globe.setSpin(true);
        }).catch(() => {
          /* 几何取不到就把用户退回平面地图，并留一句实话，不留一张空球 */
          if (ctrl.setMode) ctrl.setMode("flat", true);
          ctrl.apply("flat");
          if (cfg.head) {
            const h = cfg.head.querySelector(".nh");
            if (h) h.textContent = "球面几何未能载入，已退回平面地图";
          }
        });
      } else {
        host.dataset.g3 = "flat";
        const lb = lblsOf();
        if (lb) lb.style.display = "";
        globe.destroy();
        if (nh && ctrl.nh) nh.textContent = ctrl.nh;
        if (typeof refreshMapLabels === "function") requestAnimationFrame(refreshMapLabels);
      }
    };

    const tog = buildToggle(ctrl);
    if (cfg.slot) {
      /* 地图页：卡头里留了一块空位，胶囊放进去贴住副标题左端；
         这一枚额外挂 g3-map，只在它身上跑绕边的白色流光，首页那枚不动 */
      tog.classList.add("g3-map");
      cfg.slot.appendChild(tog);
    } else if (cfg.head) {
      if (cfg.before && cfg.before.parentNode === cfg.head) cfg.head.insertBefore(tog, cfg.before);
      else cfg.head.appendChild(tog);
    }

    /* 按记忆恢复上次视图，默认平面 */
    ctrl.mode = prevMode === "globe" ? "globe" : "flat";
    ctrl.setMode(ctrl.mode, true);
    ctrl.apply(ctrl.mode);

    /* 维度胶囊换色：等 app.js 自己的处理器跑完再读当前选中的那一枚，
       球面与平面地图、图例、分档统计永远同一时刻同步 */
    if (cfg.pills) {
      cfg.pills.addEventListener("click", () => {
        requestAnimationFrame(() => {
          const on = cfg.pills.querySelector(".pill.on");
          globe.metric = on ? on.dataset.m : "score";
          if (globe.alive) globe.request();
        });
      });
    }
    ctrl.setMetric = (m) => { globe.metric = m; if (globe.alive) globe.request(); };
    return ctrl;
  }

  /* fillPaths() 会整块替换 .map-wrap 的 innerHTML，把球面舞台一起清掉。
     这里按当前视图原地重建：DOM 已换、状态（经纬度、缩放、维度）全部保留。 */
  function refresh() {
    Object.keys(MODES).forEach((key) => {
      const c = MODES[key];
      if (!c || c.mode !== "globe" || !c.host) return;
      const lbls = c.host.querySelector(".map-lbls");
      if (lbls) lbls.style.display = "none";
      if (c.host.querySelector(".g3-stage")) return;
      if (c.globe) {
        c.globe.stage = null;
        c.globe.mount();
        c.globe.paint();
      }
    });
  }

  /* 拾取自检：给自动化测试用，按画框内的相对位置问「这一点压着哪个国家」。
     返回 "国名|ISO"，海面返回空串，视图不存在返回 null。 */
  function probe(key, fx, fy) {
    const c = MODES[key];
    if (!c || !c.globe || !c.globe.P) return null;
    const g = c.globe;
    const iso = g.hit(g.w * fx, g.h * fy);
    return iso ? nameOf(iso) + "|" + iso : "";
  }

  /* 路由切页时调：把非当前页的球停掉，当前页的球恢复排帧 */
  function setView(page) {
    const want = page === "overview" ? "ov" : page;
    Object.keys(MODES).forEach((k) => {
      const c = MODES[k];
      if (c && c.globe) c.globe.setActive(k === want);
    });
  }

  window.Globe3D = { attach: attach, refresh: refresh, probe: probe, setView: setView, geoUrl: GEO_URL, tip: TIPAPI };
})();
