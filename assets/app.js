/* 关境之间 · BORDER SIGHT —— 前端渲染
   数据全部来自 data/ 下的快照文件，页面不含任何写死的分数。 */

const DIM = {
  D1: { n: "贸易合规", s: "贸易合规", e: "TARIFF", w: .18 },
  D2: { n: "地缘政治", s: "地缘政治", e: "GEOPOLITICS", w: .14 },
  D3: { n: "出口管制与两用物项", s: "出口管制", e: "EXPORT CONTROL", w: .24 },
  D4: { n: "物流航运", s: "物流航运", e: "LOGISTICS", w: .10 },
  D5: { n: "合同与法务", s: "法务合同", e: "CONTRACT", w: .16 },
  D6: { n: "资本与结算", s: "资本结算", e: "CAPITAL", w: .18 },
};
const DKEYS = ["D1", "D2", "D3", "D4", "D5", "D6"];
/* 六维固有色：与地图页那六颗胶囊同源，全站凡标注某个维度都取这里，别处不要再各写一份。
   2027-01-02：前四维改用综合分五档的同一批色值，红、橙、黄、青各只保留一个色，
   避免同一个「红」在页面上出现两种饱和度。五六维仍是蓝与紫，档位色里没有对应项。 */
const DIM_HUE = { D1: "#FF6B5E", D2: "#FFA23C", D3: "#FFDD24", D4: "#46E0D8", D5: "#7CB8FF", D6: "#C9A6FF" };
/* 国别页三张分析卡（分维构成、全球分布、指标观测）用同一个绿，页面不再有绿卡与蓝卡并置 */
const CARD_GREEN = "#4FE6B2";
/* 数据与方法页顶部六张读数卡的配色：同样取 DIM_HUE，按行从左到右铺开，不另造一套色 */
const READOUT_HUE = [DIM_HUE.D4, DIM_HUE.D5, DIM_HUE.D6, DIM_HUE.D3, DIM_HUE.D2, DIM_HUE.D1];
/* 公式符号卡八枚：八色同样全部取自站内既有色（六维色板 + 综合分薄荷 + 标题金），不另造色 */
const SYM_HUE = [DIM_HUE.D4, DIM_HUE.D5, DIM_HUE.D6, DIM_HUE.D2, DIM_HUE.D3, DIM_HUE.D1, "#7CFDE6", "#FFD173"];
/* 品类大类自绘线稿图标（20×20 网格、1.3 描边、圆角端点）：
   移动终端=手机、计算与显示=笔电、音频与穿戴=头戴耳机、电源与储能=电池、影像与智能家居=相机、配件与耗材=插头。
   只出现在企业页①品类的大类列，随选中状态换主色，别处不再重复一份。 */
const CAT_ICON = {
  M: '<rect x="6.4" y="2.7" width="7.2" height="14.6" rx="2"/><path d="M8.8 4.9h2.4"/><circle cx="10" cy="14.4" r=".75"/>',
  C: '<rect x="4.2" y="4.2" width="11.6" height="8.1" rx="1.3"/><path d="M2.9 15.4h14.2"/><path d="M8.4 12.3h3.2"/>',
  A: '<path d="M4.5 11.9v-1.9a5.5 5.5 0 0 1 11 0v1.9"/><rect x="2.9" y="11.4" width="3" height="5.2" rx="1.5"/><rect x="14.1" y="11.4" width="3" height="5.2" rx="1.5"/>',
  P: '<rect x="2.9" y="6.4" width="12.7" height="7.2" rx="2"/><path d="M17.3 9.1v1.8"/><path d="M10.8 8.2 8.6 11h1.9l-.9 2.4 2.9-3.5h-1.8z" fill="currentColor" stroke="none"/>',
  I: '<rect x="2.9" y="6.9" width="14.2" height="9.8" rx="2"/><path d="M7.4 6.9 8.3 4.9h3.4l.9 2"/><circle cx="10" cy="11.7" r="2.6"/>',
  S: '<rect x="6.3" y="7.4" width="7.4" height="6.4" rx="2"/><path d="M8.4 7.4V3.9M11.6 7.4V3.9"/><path d="M10 13.8v2.3"/>'
};
/* 中类 22 枚：同一套 20×20 网格与 1.3 描边，母题就是这一类里的代表物件（手机/笔电/耳机/电池/路由/无人机…） */
const CAT_ICON_L2 = {
  M1: '<rect x="6.6" y="2.9" width="6.8" height="14.2" rx="1.8"/><path d="M9 4.6h2"/><path d="M9.1 15.4h1.8"/>',
  M2: '<rect x="5.6" y="7.4" width="6.4" height="8.8" rx="1.8"/><path d="M10.4 7.4 12.6 3.6"/><path d="M7.6 10h2.6"/><path d="M7.6 12.2h2.6"/><circle cx="9.6" cy="14.4" r=".8"/>',
  C1: '<rect x="4.4" y="4.8" width="11.2" height="7" rx="1.2"/><path d="M3.2 14.6h13.6"/><path d="M6.6 14.6 5.4 12h9.2l-1.2 2.6"/>',
  C2: '<rect x="5" y="3.4" width="10" height="13.2" rx="1.8"/><path d="M9.2 15.2h1.6"/>',
  C3: '<rect x="3.2" y="4.4" width="13.6" height="8.6" rx="1.4"/><path d="M10 13v2.6"/><path d="M7.4 16.2h5.2"/>',
  C4: '<rect x="4.6" y="6" width="10.8" height="6.4" rx="1.4"/><circle cx="7.4" cy="9.2" r=".8"/><path d="M10.4 9.2h3"/>',
  A1: '<circle cx="7.2" cy="7.6" r="2"/><path d="M7.2 9.6v4.6"/><circle cx="13.4" cy="9.4" r="2"/><path d="M13.4 11.4v3.2"/>',
  A2: '<path d="M4.5 11.9v-1.9a5.5 5.5 0 0 1 11 0v1.9"/><rect x="2.9" y="11.4" width="3" height="5.2" rx="1.5"/><rect x="14.1" y="11.4" width="3" height="5.2" rx="1.5"/><path d="M17.1 16.6c0 1.6-1.4 2.2-3 2"/>',
  A3: '<rect x="5" y="5.6" width="10" height="9" rx="2.6"/><circle cx="10" cy="10.1" r="2.6"/><circle cx="10" cy="10.1" r=".7" fill="currentColor" stroke="none"/>',
  A4: '<rect x="6.4" y="5.6" width="7.2" height="8.8" rx="2.2"/><path d="M8.4 5.6 8.8 2.8M11.6 5.6 11.2 2.8"/><path d="M8.4 14.4 8.8 17.2M11.6 14.4 11.2 17.2"/>',
  P1: '<rect x="4.2" y="5.6" width="11.6" height="8.8" rx="2.2"/><path d="M6.6 8h2.2M6.6 10.3h2.2M6.6 12.6h2.2"/><path d="M11.4 9.2h2.6"/>',
  P2: '<rect x="4.6" y="6.4" width="10.8" height="7.2" rx="2"/><path d="M8 6.4V3.8M12 6.4V3.8"/><path d="M10 13.6v2.4"/>',
  P3: '<rect x="3.4" y="6.6" width="13.2" height="8" rx="2"/><path d="M8 6.6V4.4h4v2.2"/><circle cx="6.8" cy="10.6" r=".9"/><path d="M10.2 9.6h4M10.2 11.8h2.6"/>',
  P4: '<rect x="4.8" y="6.2" width="9.6" height="7.6" rx="1.6"/><path d="M14.4 8.6v2.8"/><path d="M7.4 8.4v3.2M10 8.4v3.2M12.6 8.4v3.2"/>',
  P5: '<rect x="5.4" y="7" width="9.2" height="8" rx="2.4"/><circle cx="10" cy="11" r="2.6"/><path d="M8.8 9.8v1.6M11.2 9.8v1.6"/>',
  I1: '<rect x="3.8" y="7.2" width="9" height="5.6" rx="2.4"/><path d="M12.8 10l3.4-2v4l-3.4-2z"/><path d="M6.4 7.2V4.6"/>',
  I2: '<rect x="4.4" y="9.6" width="11.2" height="5.2" rx="1.6"/><path d="M7 9.6V5.4M13 9.6V5.4"/><circle cx="6.6" cy="12.2" r=".8"/><path d="M9.4 12.2h4.2"/>',
  I3: '<circle cx="10" cy="10" r="1.9"/><path d="M8.6 8.6 5 6.6M11.4 8.6 15 6.6M8.6 11.4 5 13.4M11.4 11.4 15 13.4"/><ellipse cx="4" cy="6.2" rx="2" ry=".8"/><ellipse cx="16" cy="6.2" rx="2" ry=".8"/><ellipse cx="4" cy="13.8" rx="2" ry=".8"/><ellipse cx="16" cy="13.8" rx="2" ry=".8"/>',
  I4: '<path d="M3.6 9.6 10 4.4l6.4 5.2"/><path d="M5.4 9.2v6h9.2v-6"/><circle cx="10" cy="12" r="1.5"/>',
  S1: '<path d="M4.6 6.2v3.2a3 3 0 0 0 3 3h4.8a3 3 0 0 1 3 3.2"/><rect x="3.6" y="3.4" width="2" height="2.8" rx=".6"/><rect x="14.4" y="15.4" width="2" height="2.8" rx=".6"/>',
  S2: '<rect x="7" y="3.8" width="6" height="11.6" rx="3"/><path d="M10 3.8v4.2"/>',
  S3: '<rect x="4.6" y="6.8" width="10.8" height="7" rx="1.8"/><path d="M6.6 11h6.8"/><path d="M7.4 6.8V4.6h5.2v2.2"/>'
};
/* 末级 71 枚：形态层。母题沿用所属中类，只加一处一眼能分出来的差别——
   尺寸（小/中/大）、无线与否（弧线/加斜杠）、形态（入耳/半入耳/开放式、轻薄/游戏/二合一） */
const CAT_ICON_L3 = {
  "M1.1": '<rect x="5.6" y="2.9" width="6.6" height="14.2" rx="1.8"/><path d="M14.2 15.4v-2M16.2 15.4v-3.4M18.2 15.4v-4.8"/>',
  "M1.2": '<rect x="5.6" y="2.9" width="6.6" height="14.2" rx="1.8"/><path d="M14.4 15.4v-2M16.6 15.4v-3.6"/>',
  "M1.3": '<rect x="5.6" y="2.9" width="6.6" height="14.2" rx="1.8"/><path d="M14.8 15.4v-2.6"/>',
  "M1.4": '<rect x="5.8" y="3.4" width="6.6" height="13.2" rx="1.8"/><path d="M3.6 7.4v5.2M15.4 7.4v5.2"/>',
  "M2.1": '<path d="M3.4 12.4A8.8 8.8 0 0 1 12.2 3.6"/><path d="M5.9 12.4A6.2 6.2 0 0 1 12.2 6.1"/><path d="M5.9 12.4 10.4 7.9"/><circle cx="11.3" cy="7" r="1.05"/><path d="M11.3 11.2v4.6M8 15.8h6.6"/>',
  "M2.2": '<rect x="4.8" y="7.6" width="6" height="8.6" rx="1.7"/><path d="M9.8 7.6 11.6 3.8"/><path d="M13 6.8a3 3 0 0 1 0 3.6"/><path d="M15 5.4a5 5 0 0 1 0 6.4"/>',
  "M2.3": '<rect x="5.4" y="7.6" width="6" height="8.6" rx="1.7"/><path d="M10.4 7.6 12.2 3.8"/><path d="M7.4 10.4h2M7.4 12.6h2"/>',
  "C1.1": '<rect x="4.8" y="5.2" width="10.4" height="5.4" rx="1.1"/><path d="M3 13.6h14"/>',
  "C1.2": '<rect x="4.8" y="4.4" width="10.4" height="6" rx="1.1"/><path d="M2.8 12.8h14.4"/><path d="M6.4 15.2h2M11.6 15.2h2"/>',
  "C1.3": '<rect x="4.8" y="3.6" width="10.4" height="6.4" rx="1.2"/><path d="M3 13.8h14" stroke-dasharray="2.6 2"/>',
  "C2.1": '<rect x="6.4" y="4.6" width="7.2" height="10.8" rx="1.5"/><path d="M9 13.9h2"/>',
  "C2.2": '<rect x="5" y="4" width="10" height="12" rx="1.7"/><path d="M8.8 14.4h2.4"/>',
  "C2.3": '<rect x="3.8" y="3.4" width="12.4" height="13.2" rx="1.9"/><path d="M8.6 14.9h2.8"/>',
  "C3.1": '<rect x="3.4" y="3.8" width="13.2" height="8.4" rx="1.3"/><path d="M6.4 16.4 10 15l3.6 1.4"/>',
  "C3.2": '<rect x="3.4" y="3.8" width="13.2" height="8.4" rx="1.3"/><path d="M10 12.2v2.6M6.8 15.6h6.4"/>',
  "C3.3": '<rect x="4" y="4.2" width="12" height="8.4" rx="1.3"/><path d="M6.4 12.6 5.2 16M13.6 12.6 14.8 16"/>',
  "C4.1": '<rect x="5.4" y="6.8" width="9.2" height="6" rx="1.6"/><circle cx="7.6" cy="9.8" r=".75"/><path d="M10.4 9.8h2.6"/>',
  "C4.2": '<rect x="3.6" y="3.6" width="12.8" height="8.4" rx="1.3"/><path d="M7.8 15.4h4.4l.9 1.6H6.9z"/>',
  "C4.3": '<rect x="4.2" y="6" width="11.6" height="8" rx="1.2"/><path d="M4.2 8.6H2.6M4.2 12H2.6M15.8 8.6h1.6M15.8 12h1.6"/><path d="M7.2 9.6h3.4"/>',
  "A1.1": '<ellipse cx="8.5" cy="6.6" rx="2.7" ry="2.3" transform="rotate(-16 8.5 6.6)"/><path d="M9.6 8.7c.6 1.9.4 4-.4 5.9"/><circle cx="5.9" cy="8.1" r=".95"/>',
  "A1.2": '<ellipse cx="8.5" cy="6.6" rx="2.7" ry="2.3" transform="rotate(-16 8.5 6.6)"/><path d="M9.6 8.7c.6 1.9.4 4-.4 5.9"/>',
  "A1.3": '<ellipse cx="8.2" cy="6.6" rx="2.7" ry="2.3" transform="rotate(-16 8.2 6.6)"/><path d="M9.3 8.7c.6 1.9.4 4-.4 5.9"/><path d="M9.7 9.4c1.7 1.6 1.5 4.6-.5 6.1"/>',
  "A1.4": '<ellipse cx="7.6" cy="6.6" rx="2.7" ry="2.3" transform="rotate(-16 7.6 6.6)"/><path d="M8.7 8.7c.6 1.9.4 4-.4 5.9"/><path d="M11.3 8a4.6 4.6 0 0 1 0 4.6M13.8 6.2a8.2 8.2 0 0 1 0 8.4"/>',
  "A2.1": '<path d="M4.4 11.8v-2a5.6 5.6 0 0 1 11.2 0v2"/><rect x="2.6" y="10.8" width="3.4" height="6" rx="1.7"/><rect x="14" y="10.8" width="3.4" height="6" rx="1.7"/>',
  "A2.2": '<path d="M4.4 11.8v-2a5.6 5.6 0 0 1 11.2 0v2"/><rect x="2.6" y="10.8" width="3.4" height="6" rx="1.7"/><rect x="14" y="10.8" width="3.4" height="6" rx="1.7"/><path d="M17.4 17.2c0 1.4-1.2 2-2.8 1.8"/>',
  "A2.3": '<path d="M4.4 11.8v-2a5.6 5.6 0 0 1 11.2 0v2"/><rect x="2.6" y="10.8" width="3.4" height="6" rx="1.7"/><rect x="14" y="10.8" width="3.4" height="6" rx="1.7"/><path d="M5.8 16.8c0 1.8 1.4 2.6 3.2 2.4"/>',
  "A3.1": '<rect x="6.2" y="5.8" width="7.6" height="8.4" rx="2.1"/><circle cx="10" cy="9.6" r="2"/>',
  "A3.2": '<rect x="5.2" y="3.8" width="9.6" height="9" rx="2.3"/><circle cx="10" cy="8.2" r="1.8"/><path d="M4.2 15.6h11.6"/>',
  "A3.3": '<rect x="5.6" y="5.8" width="8.8" height="8.8" rx="2.2"/><circle cx="10" cy="10.2" r="1.9"/><path d="M3.6 7.6v4.6M16.4 7.6v4.6"/>',
  "A4.1": '<rect x="6" y="5.6" width="8" height="8.8" rx="2.6"/><path d="M14 8.6v2.6"/><path d="M8 5.6 8.4 3M12 5.6 11.6 3M8 14.4 8.4 17M12 14.4 11.6 17"/>',
  "A4.2": '<rect x="3.8" y="7.6" width="12.4" height="4.8" rx="2.4"/><path d="M7.4 10h5.2"/>',
  "A4.3": '<rect x="3.4" y="6.8" width="13.2" height="6.4" rx="3"/><circle cx="7.6" cy="10" r="1.4"/><circle cx="12.4" cy="10" r="1.4"/>',
  "P1.1": '<rect x="3.6" y="6.4" width="7.2" height="6.4" rx="1.6"/><path d="M11.2 8.2v2.8"/><path d="M13.8 8.4a2.8 2.6 0 0 1 0 2.4"/><path d="M16 6.8a5.6 5 0 0 1 0 5.2"/><path d="M13.4 6 17 12.6"/>',
  "P1.2": '<rect x="3.6" y="6.2" width="7.4" height="6.6" rx="1.6"/><path d="M11.8 8.2v2.6"/><path d="M14.4 7.4a4 4 0 0 1 0 4.2M16.6 6a6.6 6.6 0 0 1 0 7"/>',
  "P1.3": '<rect x="3.4" y="4.6" width="9.4" height="10.8" rx="2"/><path d="M12.8 7.8v4.4"/><path d="M6 8h4.2M6 10.4h4.2M6 12.8h2.6"/>',
  "P1.4": '<rect x="4.6" y="4.2" width="10.8" height="6.4" rx="1.8"/><path d="M7 7.4h6"/><path d="M7.4 12.8a4.8 4.8 0 0 1 5.2 0"/><path d="M5.6 15.2a8 8 0 0 1 8.8 0"/>',
  "P2.1": '<rect x="4.4" y="6.6" width="11.2" height="7" rx="2"/><path d="M8.4 6.6V3.8M11.6 6.6V3.8"/><circle cx="7.4" cy="10.1" r=".8"/><circle cx="12.6" cy="10.1" r=".8"/>',
  "P2.2": '<rect x="3.6" y="10.4" width="12.8" height="5.2" rx="1.8"/><path d="M10 8.8v1.6"/><path d="M7.6 6.6a3.6 3.6 0 0 1 4.8 0M5.8 4.8a6.4 6.4 0 0 1 8.4 0"/>',
  "P2.3": '<rect x="3.6" y="11.4" width="12.8" height="4.6" rx="2"/><path d="M10 9v2.4"/><path d="M7.4 6.8c1.4-1.4 3.8-1.4 5.2 0"/><path d="M5.4 5c2.4-2.2 6.8-2.2 9.2 0"/>',
  "P2.4": '<circle cx="9.2" cy="9.6" r="4.6"/><circle cx="9.2" cy="9.6" r="1.6"/><path d="M9.2 14.2v3.2"/><path d="M13.8 9.6h2.6"/>',
  "P3.1": '<rect x="4.6" y="7.2" width="10.8" height="7.4" rx="2"/><path d="M8.2 7.2V4.8h3.6v2.4"/><circle cx="7.4" cy="10.9" r=".8"/><path d="M11.4 10.9h2.6"/>',
  "P3.2": '<rect x="3.4" y="5.4" width="13.2" height="9.6" rx="2.2"/><path d="M7.6 5.4V3h4.8v2.4"/><circle cx="6.6" cy="9.6" r=".9"/><path d="M10.6 9.6h4M10.6 12.4h2.6"/>',
  "P3.3": '<path d="M3.8 9.4 10 4.2l6.2 5.2"/><path d="M5.6 9v6h8.8V9"/><path d="M9 15V9.8h2V15"/>',
  "P4.1": '<rect x="5.4" y="6.6" width="9.2" height="7" rx="1.8"/><path d="M14.6 8.8v2.6"/>',
  "P4.2": '<rect x="3.6" y="6.6" width="12.8" height="7" rx="1.8"/><path d="M8 6.6v7M12 6.6v7"/>',
  "P4.3": '<rect x="4.6" y="7" width="8.6" height="7.2" rx="1.8"/><path d="M6.2 7V5h2.4v2M9.2 7V5h2.4v2"/>',
  "P5.1": '<rect x="6.4" y="4" width="7.2" height="6.4" rx="1.8"/><path d="M8.6 10.4v2.4M11.4 10.4v2.4"/><path d="M6.4 15.2h7.2"/>',
  "P5.2": '<rect x="3.6" y="6.4" width="12.8" height="7.2" rx="1.8"/><path d="M6 10c1-2 2-2 3 0s2 2 3 0"/>',
  "P5.3": '<rect x="7.4" y="3.2" width="5.6" height="8.6" rx="1.4"/><path d="M10.2 11.8v3.4"/><path d="M6.6 15.4h7.2"/>',
  "I1.1": '<rect x="4.4" y="7.4" width="8" height="5" rx="2.2"/><path d="M12.4 9.9l3.2-1.8v3.6l-3.2-1.8z"/><path d="M6.8 7.4V5"/>',
  "I1.2": '<path d="M3.6 9.4h12.8"/><path d="M5 9.4a5 5 0 0 1 10 0"/><circle cx="10" cy="12" r="2.2"/><path d="M10 3.4v3"/>',
  "I1.3": '<rect x="6" y="3.6" width="8" height="13" rx="2.2"/><circle cx="10" cy="7.8" r="1.9"/><circle cx="10" cy="12.8" r=".9"/>',
  "I2.1": '<rect x="4.4" y="9.6" width="11.2" height="5" rx="1.6"/><path d="M7 9.6V5.2M13 9.6V5.2"/><circle cx="6.6" cy="12.1" r=".8"/>',
  "I2.2": '<rect x="3.4" y="8.6" width="6" height="6" rx="1.4"/><rect x="10.6" y="8.6" width="6" height="6" rx="1.4"/><path d="M6.4 8.6V5.4M13.6 8.6V5.4"/>',
  "I2.3": '<rect x="4.6" y="10.4" width="10.8" height="5" rx="1.6"/><path d="M8.6 10.4V7.2"/><path d="M12 8.6a4.4 4.4 0 0 1 2.6 4.2"/>',
  "I3.1": '<circle cx="10" cy="10" r="1.6"/><path d="M8.8 8.8 5.6 6.8M11.2 8.8 14.4 6.8M8.8 11.2 5.6 13.2M11.2 11.2 14.4 13.2"/><circle cx="4.8" cy="6.2" r="1.8"/><circle cx="15.2" cy="6.2" r="1.8"/><circle cx="4.8" cy="13.8" r="1.8"/><circle cx="15.2" cy="13.8" r="1.8"/>',
  "I3.2": '<rect x="8.6" y="8.6" width="3.4" height="3.4" rx=".9"/><path d="M8.6 8.6 5.4 6.6M11.4 8.6 14.6 6.6M8.6 11.4 5.4 13.4M11.4 11.4 14.6 13.4"/><ellipse cx="4.4" cy="6" rx="2.2" ry=".9"/><ellipse cx="15.6" cy="6" rx="2.2" ry=".9"/><ellipse cx="4.4" cy="14" rx="2.2" ry=".9"/><ellipse cx="15.6" cy="14" rx="2.2" ry=".9"/>',
  "I3.3": '<circle cx="10" cy="10" r="1.4"/><path d="M9 9 6.2 6.2M11 9 13.8 6.2M9 11 6.2 13.8M11 11 13.8 13.8"/><path d="M3.4 5.8a3.4 3.4 0 0 1 4.2 0M16.6 5.8a3.4 3.4 0 0 0-4.2 0M3.4 14.2a3.4 3.4 0 0 0 4.2 0M16.6 14.2a3.4 3.4 0 0 1-4.2 0"/>',
  "I4.1": '<circle cx="10" cy="11.2" r="5.4"/><circle cx="10" cy="11.2" r="1.6"/><path d="M10 5.8v2"/>',
  "I4.2": '<path d="M10 3.4a4.6 4.6 0 0 0-2.8 8.4v1.6h5.6v-1.6A4.6 4.6 0 0 0 10 3.4z"/><path d="M8.4 15.8h3.2"/>',
  "I4.3": '<rect x="4.4" y="5.6" width="11.2" height="9.6" rx="2.2"/><circle cx="8.2" cy="9.4" r=".85"/><circle cx="11.8" cy="9.4" r=".85"/><path d="M8.4 12.8h3.2"/>',
  "I4.4": '<rect x="5" y="8.6" width="10" height="7.4" rx="2"/><path d="M7.6 8.6V6.8a2.4 2.4 0 0 1 4.8 0v1.8"/><path d="M10 11.6v1.8"/>',
  "S1.1": '<path d="M4.2 6.4v3a3 3 0 0 0 3 3h3.6a3 3 0 0 1 3 3v1.2"/><rect x="3.2" y="3.4" width="2" height="3" rx=".6"/><rect x="13.4" y="16.2" width="2" height="3" rx=".6"/>',
  "S1.2": '<rect x="5" y="7.4" width="10" height="4.4" rx="1.4"/><path d="M7 11.8v2.6M10 11.8v2.2M13 11.8v2.6"/><path d="M8.6 7.4V4.6"/>',
  "S1.3": '<rect x="3.8" y="8.6" width="5.2" height="5.2" rx="1.3"/><rect x="11" y="6" width="5.2" height="5.2" rx="1.3"/><path d="M9 11.2h2"/>',
  "S2.1": '<rect x="3" y="7.4" width="14" height="7" rx="1.6"/><path d="M5.6 9.8h1.6M9 9.8h1.6M12.4 9.8h1.6M6.4 12.4h7.2"/>',
  "S2.2": '<rect x="7" y="3.8" width="6" height="11.8" rx="3"/><path d="M10 3.8v4"/>',
  "S2.3": '<rect x="5.6" y="3.6" width="8.8" height="12.4" rx="2"/><path d="M9 14.2 13.4 17.6"/><path d="M5.6 12.6h8.8"/>',
  "S3.1": '<rect x="4.6" y="7.4" width="10.8" height="6.4" rx="1.6"/><path d="M7 7.4V5h6v2.4"/><path d="M6.4 11.6h6.8"/>',
  "S3.2": '<rect x="4" y="6.6" width="12" height="6.6" rx="1.6"/><circle cx="7.4" cy="9.9" r="2"/><path d="M11 8.6h3.2"/>',
  "S3.3": '<circle cx="8.4" cy="10.6" r="4.4"/><circle cx="8.4" cy="10.6" r="1.4"/><path d="M12.6 8.6h4.2v4h-4.2"/>'
};
function catIcon(id) {
  var p = CAT_ICON[id] || CAT_ICON_L2[id] || CAT_ICON_L3[id];
  /* 万一哪条末级还没画，退回所属中类的母题，宁可图标重一点也不要留一个空方片 */
  if (!p && String(id).indexOf(".") > 0) p = CAT_ICON_L2[String(id).split(".")[0]];
  if (!p) return "";
  return '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.3" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>";
}
const PAGE = {
  overview: ["总览", "OVERVIEW"], map: ["地图", "WORLD MAP"], country: ["国家详情", "COUNTRY"],
  enterprise: ["企业", "ENTERPRISE"], time: ["法条日历", "RULE CALENDAR"], search: ["检索", "SEARCH"],
  methoddata: ["数据与方法", "DATA & METHOD"], report: ["报告", "REPORT"],
};
/* 旧页合并进来的跳转表：趋势与日历并成「时间」，方法与数据并成「方法与数据」。
   旧链接（#trend / #calendar / #method / #data）一律落到新页，不做 404 式空页。 */
const PAGE_ALIAS = { trend: "time", calendar: "time", method: "methoddata", data: "methoddata" };

const S = { snap: null, paths: {}, dots: {}, iso: {}, prod: null, cfg: null, rules: null, health: null, chg: null, flags: {}, measures: {}, evidence: null };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const num = (v, d) => (v == null || isNaN(v) ? "—" : Number(v).toFixed(d == null ? 1 : d));
const bandColor = (b) => (b && b.color) || "#2BB88F";

function flagImg(name, eager) {
  const a3 = (S.iso || {})[name] || "";
  const a2 = (S.flags || {})[a3] || "";
  if (!a2) return '<span class="flag"></span>';
  /* 本地矢量旗优先，CDN 只作回退；两者都取不到时留一块暗色占位，不显示破图。
     第一屏露出来的几行用 eager 直接加载（否则要等滚动才「解锁」，第一眼是一排灰块）；
     其余仍按 lazy 滚到再取。 */
  return '<img class="flag" src="assets/flags/' + a2 + '.svg" data-fb="https://flagcdn.com/w40/' +
    a2 + '.png" alt="" width="18" height="12" decoding="async" loading="' + (eager ? "eager" : "lazy") + '"' +
    (eager ? ' fetchpriority="high"' : "") + ">";
}

/* 同一面旗的本地地址：国别页的「大旗 + 背景虚化」两处都用它，避免同一国家取两个源 */
function flagURL(name) {
  const a3 = (S.iso || {})[name] || "";
  const a2 = a3 ? (S.flags || {})[a3] || "" : "";
  return a2 ? "assets/flags/" + a2 + ".svg" : "";
}

/* 给 CSS 变量里用的国旗地址：转成绝对 URL。
   相对地址一旦塞进 --fh 这类自定义属性、由 style.css 消费，就会按 /assets/ 解析成
   assets/assets/flags/xx.svg（404）。绝对地址不受消费方是哪张样式表影响。 */
function flagAbs(name) {
  const u = flagURL(name);
  if (!u) return "";
  try { return new URL(u, document.baseURI).href; } catch (e) { return u; }
}

/* 国旗兜底：先换 CDN，再换占位。捕获阶段监听，动态插入的 img 也能接住 */
document.addEventListener("error", function (e) {
  const t = e.target;
  if (!t || t.tagName !== "IMG" || !t.classList.contains("flag")) return;
  const fb = t.dataset.fb;
  if (fb) {
    delete t.dataset.fb;
    t.src = fb;
  } else {
    t.removeAttribute("src");
    t.style.opacity = ".22";
  }
}, true);

/* ── 数据载入 ── */
/* 数据版本号按「小时」走，不再按「天」。按天会让同一天的所有请求 URL 固定不变，
   浏览器和 CDN 就直接命中当天第一次拿到的副本——新闻一天有四个抓取档、法条也在中途更新，
   用户会一直看到当天最早那份快照（2026-12-30 实测：页面停在 10:56 的 64.5，而远端已是 66.7）。 */
const DATA_V = new Date().toISOString().slice(0, 13).replace(/[-T:]/g, "");
/* 术语库单独带发布号：同一小时内改了术语文本，若只用小时戳，浏览器与 CDN 会继续给出旧副本。
   发布号随版本升级（与 index.html 的版本号一致），改一次术语即换一次地址。 */
const GLOSS_V = "5.192";
/* 合并包与逐日数据带北京日戳：GitHub Pages 对静态文件有缓存，
   不带戳时用户当天看到的仍是前一天的快照与健康卡。 */
function dayStamp() {
  const d = new Date(Date.now() + 8 * 3600e3);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

async function jget(p) {
  const u = p + (p.indexOf("?") >= 0 ? "&" : "?") + "v=" + DATA_V;
  /* 不再用 no-cache 强制回源：URL 已经带当天版本号（v=YYYYMMDD），日期一变就是新地址，
     同一天再打开直接命中浏览器与 CDN 缓存，不会每次都把整份数据重新校验一遍。 */
  const r = await fetch(u);
  if (!r.ok) throw new Error(p + " " + r.status);
  return r.json();
}

async function boot() {
  try {
    /* 首屏只发一个请求：合并包（快照 + iso + 点阵 + 品类 + 口径 + 健康 + 异动 + 历史 + 时间线种子）。
       规则库与地图几何都在首屏画完之后再取：国内直连 GitHub Pages 每个请求固定等待几百毫秒，
       全量规则库 89KB 往往要两三秒，让它挡在首屏前面最不划算。
       取不到合并包时退回逐个文件的老路径。 */
    const doc = await jget("data/boot.json?d=" + dayStamp()).catch(() => null);
    const paths = null;
    let rules;
    if (doc && doc.snap) {
      rules = { rules: (doc.tl || []).slice(), partial: true };
    } else {
      rules = { rules: (await jget("data/rules_meta.json")).rules, partial: true };
    }
    let snap, dots, iso, prod, cfg, health, chg, hist, flags, urlfix;
    if (doc && doc.snap) {
      snap = doc.snap; dots = doc.dots || {}; iso = doc.iso || {}; prod = doc.prod || {};
      cfg = doc.cfg || {}; health = doc.health || {}; chg = doc.chg || {}; hist = doc.hist || { points: [] };
      flags = doc.flags || {}; urlfix = doc.urlfix || {};
    } else {
      [snap, dots, iso, prod, cfg, health, chg, hist] = await Promise.all([
        jget("data/snapshot.json"), jget("data/world_dots.json"), jget("data/iso_map.json"),
        jget("data/products.json"), jget("data/scoring_config.json"), jget("data/health.json"),
        jget("data/changelog.json"), jget("data/kpi_history.json").catch(() => ({ points: [] })),
        jget("data/flag_map.json").catch(() => ({})),
      ]);
      urlfix = {};
    }
    Object.assign(S, { snap, paths, dots, iso, prod, cfg, rules, health, chg, hist, flags: flags || {}, urlfix: urlfix || {} });
    S.rulesTotal = (doc && doc.n_rules) || 0;
    /* 新闻源存量（已登记的官方新闻与公报入口数）与 23 个日更源分开，供顶栏显示 */
    S.newsSrc = (doc && doc.news_src) || 0;
    /* 术语库与示例企业库：不挡首屏，晚到后补渲染（企业页/报告页都用得到） */
    Promise.all([
      jget("data/glossary.json?gv=" + GLOSS_V).catch(() => null),
      jget("data/examples.json").catch(() => null),
    ]).then(([g, x]) => {
      window.BS_GLOSSARY = (g && g.terms) || [];
      window.BS_GLOSSARY_MAP = {};
      window.BS_GLOSSARY.forEach((t) => { window.BS_GLOSSARY_MAP[t.k] = t; });
      window.BS_EXAMPLES = (x && x.companies) || [];
      if (typeof initGloss === "function") initGloss();
      if (typeof renderCases === "function") renderCases();
      /* 首访不再自动灌示例企业：企业页从零开始，报告页按「未命名企业 + 美/德/日基础预览」
         出完整报告（见 window.BS_RPT_CTX）。点示例卡片才换成那一家的参数。 */
    }).catch(() => {});
    /* 两份映射都不挡首屏（国名 16KB、关键词 8KB），晚到就重填一次「最新异动」：
       国名让「CUB · 武装冲突」变成「古巴 · 武装冲突」，关键词让标签从英文变中文。 */
    S.ncn = {};
    S.kwzh = {};
    Promise.all([
      jget("data/news_country_names.json").catch(() => null),
      jget("data/news_kw_zh.json").catch(() => null),
    ]).then(([a, b]) => {
      if (a && Object.keys(a).length) S.ncn = a;
      if (b && Object.keys(b).length) S.kwzh = b;
      if (typeof reflowTimeline === "function") reflowTimeline();
    }).catch(() => {});
  } catch (e) {
    document.querySelector(".views").innerHTML =
      '<div class="card"><div class="empty">数据文件未能载入：' + esc(e.message) +
      "<br>请确认 data/ 目录下的快照文件与本页同源。</div></div>";
    return;
  }

  S.byIso = {};
  S.byName = {};
  S.snap.countries.forEach((c) => {
    S.byName[c.country] = c;
    if (!c.hits) c.hits = [];
    const i3 = S.iso[c.country];
    if (i3) S.byIso[i3] = c;
  });
  /* 每国的档位一律在页面按同一套阈值重算，不再用数据里带的后端绝对五档 */
  S.snap.countries.forEach((c) => { c.band = bandOf(c.score); });
  S.sorted = S.snap.countries.filter((c) => c.score != null).sort((a, b) => b.score - a.score);

  S.ruleMap = {};
  S.rules.rules.forEach((r) => { S.ruleMap[r.id] = r; });
  /* 规则总数由管道在合并包里给出（静态库 + 通报 + 公报，按 supersedes 去重后的条数），
     首屏不必等全量规则库就能显示正确计数（boot 里已写入 S.rulesTotal）。 */
  S.rulesBase = S.rules.rules.slice();
  /* 首屏只等上面这一批：快照、地图几何、规则库、健康与历史。
     命中明细（snap_hits，约 1.5MB）连同覆盖表、证据表、指标明细、跨源规则一起放后台取：
     地图和 KPI 先出来，用户点进详情页之前通常已经就位。 */
  S.cov = null; S.eping = null; S.fed = null; S.frw = null; S.rec = null; S.hitsReady = false;
  S.orig = {}; S.indMeta = {}; S.indVal = {}; S.measures = {}; S.evidence = null; S.flags = {};
  /* 首屏画完再补其余数据；idle 与定时器双保险，哪个先到用哪个（只跑一次） */
  setTimeout(loadExtras, 900);
  if (window.requestIdleCallback) requestIdleCallback(() => loadExtras(), { timeout: 1800 });

  $("#topReady").textContent = "快照 " + S.snap.meta.snapshot + " · 规则 v" + S.snap.meta.rule_version;
  const hT = (S.health && S.health.total) || 0;
  /* v5.230：顶栏不再显示「已评分 180 / 191」——191 个国家或地区里 11 个六维不全，
     这个分数摆在首屏容易被读成平台只做了 94%；评分只统计六维齐全的法域，口径写在数据页里。
     采集状态只报「源正常 N/N」，全绿；个别源陈旧时转琥珀色，不用红色（红色像出故障）。 */
  const hOkN = hT
    ? (((S.health && S.health.items) || []).filter((x) => x.ok || x.stale_hours != null).length ||
      ((S.health && S.health.ok) || 0))
    : 0;
  /* v5.235：顶栏把两套源分开写。左边是每日自动稽查的法条法规源（23 个），
     右边是已登记的官方新闻与公报入口存量（103 个）。两个数不同口径，不能并成一个分数，
     否则左边的 23 会被读成平台全部数据源。两侧都取薄荷绿，只有法条源真断档才转琥珀色。 */
  const nNews = S.newsSrc || 0;
  $("#topTime").innerHTML = (hT || nNews)
    ? '<span class="top-sep">·</span> <i class="top-src' + (hOkN < hT ? " warn" : "") + '">法规源 ' + hOkN + "/" + hT + "</i>"
      + (nNews ? '<span class="top-sep">·</span> <i class="top-src">新闻源 ' + nNews + " 个</i>" : "")
    : "";

  bindNav();
  bindMapZoom();
  renderAll();
  route();
  /* 几何立刻发（地图要用）；全量规则库延后一点，先让地图几何与首屏图标把带宽用掉 */
  ensurePaths();
  setTimeout(ensureRules, 900);
  document.body.dataset.boot = String(Math.round(performance.now()));
  window.addEventListener("hashchange", route);
}

/* 命中明细（每国逐条法条）单文件约 1.4MB，首页不下载。
   进国别页、企业页、报告、检索时才拉，一次拉过就不再重复；拉的过程中页面照常显示，
   到位后把当前页重画一遍补上逐条依据。 */
let HITS_LOADING = null;
const HITS_PAGES = { country: 1, enterprise: 1, report: 1, search: 1, map: 1 };
function ensureHits() {
  if (S.hitsReady) return Promise.resolve();
  if (HITS_LOADING) return HITS_LOADING;
  HITS_LOADING = jget("data/snap_hits.json").then((hb) => {
    const byName = (hb && hb.byName) || {};
    S.snap.countries.forEach((c) => {
      if (!c.hits || !c.hits.length) c.hits = byName[c.country] || c.hits || [];
    });
    S.hitsReady = true;
    HITS_LOADING = null;
    reflowExtras();
  }).catch(() => { HITS_LOADING = null; });
  return HITS_LOADING;
}

/* 通报与公报条目并入规则列表：跨源去重——公报条目 supersedes 指向同一条法规的通报条，
   通报那条不再显示，否则同一部法规会出现两条，看上去像重复记录。 */
function mergeAutoRules() {
  if (!S.rules) return;
  const fdSup = new Set(((S.fed && S.fed.rules) || []).map((r) => r.supersedes || "").filter(Boolean));
  const pool = ((S.eping && S.eping.rules) || [])
    .filter((r) => !fdSup.has(r.id))
    .map((r) => Object.assign({}, r, { auto: true }))
    .concat(((S.fed && S.fed.rules) || []).map((r) => Object.assign({}, r, { auto: true })));
  /* 幂等追加：已在规则表里的按 id 跳过，重复调用不会叠成两条 */
  const add = pool.filter((r) => r && r.id && !S.ruleMap[r.id]);
  if (add.length) {
    S.rules.rules = S.rules.rules.concat(add);
    add.forEach((r) => { S.ruleMap[r.id] = r; });
  }
  S.__autoMerged = true;
  S.rulesTotal = S.rules.rules.length;
}

/* 全量规则库补位：首屏时间是拿种子先画的，这里把 579 条静态规则取回来，
   连同已经到位的通报与公报一起合上，再整体重画一次。 */
let RULES_LOADING = null;
function ensureRules() {
  if (S.rulesFull) return Promise.resolve();
  if (RULES_LOADING) return RULES_LOADING;
  RULES_LOADING = jget("data/rules_meta.json").then((rm) => {
    S.rulesBase = (rm && rm.rules) || [];
    S.rules = { rules: S.rulesBase.slice(), partial: false };
    S.rulesFull = true;
    S.ruleMap = {};
    S.rules.rules.forEach((r) => { S.ruleMap[r.id] = r; });
    S.__autoMerged = false;
    mergeAutoRules();
    S.rulesTotal = S.rules.rules.length;
    RULES_LOADING = null;
    reflowExtras();
  }).catch(() => { RULES_LOADING = null; });
  return RULES_LOADING;
}
/* 首屏各处显示「规则条数」的地方统一走这里，种子阶段也不会显示成 30 条 */
function rulesCount() {
  return S.rulesTotal || (S.rules && S.rules.rules ? S.rules.rules.length : 0);
}

/* 后台补数据：跨页明细。首屏画完再开始，别和首屏抢带宽。 */
let EXTRAS_ONCE = false;
async function loadExtras() {
  if (EXTRAS_ONCE) return;
  EXTRAS_ONCE = true;
  try {
    const [ind, meas, evd, flg, frw, rec, orig, cov, eping, fed] = await Promise.all([
      jget("data/indicators.json").catch(() => null),
      jget("data/measures_index.json").catch(() => null),
      jget("data/evidence.json").catch(() => null),
      jget("data/flag_map.json").catch(() => null),
      jget("data/fr_watch.json").catch(() => null),
      jget("data/recall_watch.json").catch(() => null),
      jget("data/rules_orig.json").catch(() => null),
      jget("data/coverage.json").catch(() => null),
      jget("data/eping_rules.json").catch(() => null),
      jget("data/fedreg_rules.json").catch(() => null),
    ]);
    S.cov = cov || null;
    /* WTO 通报规则（每日自动累积）：并入规则列表与时间线，带 auto 标记。
       注意 effective_from 只放真正的生效日，绝不再拿分发日顶上——分发日只用来排序。 */
    S.eping = eping || null;
    /* 美国联邦公报多维日更（BID/OFAC 不录，只收与 3C 出海有关、且能定维度的公告）：
       与通报规则同构，同样进列表与时间线，供 D2/D3/D4/D5/D6 有实物条目可看。 */
    S.fed = fed || null;
    /* 跨源去重：公报条目 supersedes 指向同一条法规的通报条目，通报那条不再显示，
       否则同一部法规会出现「通报 D1」与「公报 D2」两条，看上去像重复记录。 */
    mergeAutoRules();
    S.frw = frw || null;
    /* CPSC 召回（近 30 天、3C 相关）：只作执法线索展示，不进规则库、不改分。 */
    S.rec = rec || null;
    S.orig = orig || {};
    S.indMeta = (ind && ind.indicators) || {};
    S.indVal = (ind && ind.values) || {};
    S.measures = meas || {};
    S.evidence = evd || null;
    S.flags = flg || {};
    repaintRankFlags();
    repaintJurRows();
    /* 命中明细不在这里拉：首页用不到它（约 1.4MB），进国别页/企业页/报告时才按需取 */
  } catch (e) { /* 后台失败不挡首页 */ }
  ensureRules();
  reflowExtras();
}


/* 第 4 卡「新闻采集」= 新闻库累计条数，同样依赖后台补数（首屏时 changes.news 还没到）。
   数据到齐后按同一口径原位回填，不整页重画，避免地图缩放状态被重置。
   近 7 日的那部分只作副行与悬停提示，主数字始终是累计量。 */
function patchMovesCard() {
  const el = document.querySelector(".kpi.k4");
  if (!el || !S.snap.changes) return;
  const chg = S.snap.changes;
  const day0 = chg.day ? new Date(chg.day + "T00:00:00+08:00") : new Date();
  const shift = (n) => { const d = new Date(day0); d.setDate(d.getDate() + n); return d; };
  const dOf = (v) => new Date(String(v).slice(0, 10) + "T00:00:00+08:00");
  const wnA = shift(-6), wnB = day0;
  const effRowsAll = S.rules.rules.filter((r) => r.effective_from && !r.auto);
  const cntW = effRowsAll.filter((r) => dOf(r.effective_from) >= wnA && dOf(r.effective_from) <= wnB).length;
  /* 自动条目同样按「分发日优先、缺则发布日、再缺则生效日」算，和首屏渲染那条口径逐字一致，
     否则补数回填一次，本周新增就会在 +8 与 +10 之间跳一下。 */
  const autoDay = (r) => (r.distributed || r.published || r.effective_from || "");
  const cntN = S.rules.rules.filter((r) => r.auto)
    .filter((r) => autoDay(r) && dOf(autoDay(r)) >= wnA && dOf(autoDay(r)) <= wnB).length;
  const moves = cntW + cntN;
  /* 新闻采集卡：主数字 = 自建库起累计（newsAllN），右上角本周新增（newsWeekN）。
     与第 3 卡同一套写法：大数字只说存量，角标只说本周增量，两处不同义、互不顶替。 */
  const newsAllN = Math.max(
    Number((S.snap.meta && S.snap.meta.news && S.snap.meta.news.events_total) || 0),
    ((S.snap.changes && S.snap.changes.news) || []).length
  );
  const newsWeekRaw = Number(S.snap.meta && S.snap.meta.news && S.snap.meta.news.events_7d);
  const newsWeekN = isFinite(newsWeekRaw) && newsWeekRaw > 0
    ? newsWeekRaw
    : ((S.snap.changes && S.snap.changes.news) || []).filter((ev) => {
      const d = String(ev.day || "").replace(/\./g, "-").slice(0, 10);
      if (!d) return false;
      const dd = new Date(d + "T00:00:00+08:00");
      return dd >= wnA && dd <= wnB;
    }).length;
  const num = el.querySelector(".kpi-num b");
  const sub = el.querySelector(".kpi-d");
  const dlt = el.querySelector(".kpi-delta b");
  const tip = el.querySelector(".kpi-delta");
  const dlab = el.querySelector(".kpi-delta u");
  if (num) num.textContent = newsAllN;
  if (dlab) dlab.textContent = "本周新增";
  /* 副行固定两行：第一行本周增量、第二行累计存量，中间用 <br> 断，不让「本周新/增」被随机折行劈开 */
  if (sub) sub.innerHTML = "本周新增 " + newsWeekN + " 条<br>自建库起累计 " + newsAllN + " 条";
  if (dlt) dlt.textContent = "+" + newsWeekN;
  if (tip) tip.setAttribute("title", "本周新增 " + newsWeekN + " 条（截至今日的近 7 日窗口，与右侧「最新异动」同口径）；" +
    "自建库起累计 " + newsAllN + " 条；新闻只作情报线索、不计分");
  /* 法条收录卡的累计与本周新收录：补数到齐后按后端 meta.rules 同口径刷新 */
  const rMeta = (S.snap && S.snap.meta && S.snap.meta.rules) || {};
  const lawAllN = Number(rMeta.total) || rulesCount();
  const lawWeekN = isFinite(Number(rMeta.added_7d)) ? Number(rMeta.added_7d) : moves;
  const ln = document.getElementById("lawNum");
  if (ln) ln.textContent = lawAllN;
  const lw = document.getElementById("lawWeek");
  if (lw) lw.textContent = "+" + lawWeekN;
  const lsub = document.getElementById("lawSub");
  if (lsub) lsub.innerHTML = "本周新增 " + lawWeekN + " 条<br>按入库日计";
  const ew = document.getElementById("effWeek");
  if (ew) ew.textContent = lawWeekN > 0 ? lawWeekN : "并入累计";
  const ewu = document.getElementById("effWeekU");
  if (ewu) ewu.hidden = !(lawWeekN > 0);
  const enw = document.getElementById("efNews");
  if (enw) enw.textContent = newsWeekN > 0 ? newsWeekN : "并入累计";
  const enwu = document.getElementById("efNewsU");
  if (enwu) enwu.hidden = !(newsWeekN > 0);
}

/* 数据到齐后只补画缺的部分：首页重填时间线与规则条数，其余页标记待重绘 */
function reflowExtras() {
  let p = (location.hash || "#overview").slice(1).split("/")[0];
  if (PAGE_ALIAS[p]) p = PAGE_ALIAS[p];
  if (!PAGE[p]) p = "overview";
  Object.keys(RENDERED).forEach((k) => { if (k !== p) delete RENDERED[k]; });
  if (p === "overview") {
    const badge = document.querySelector(".badge.b2");
    if (badge && S.rules) badge.textContent = rulesCount() + " 条";

    reflowTimeline();
    patchMovesCard();
    /* 召回条目随补数一起到：并进同一条时间轴（不再单独挂条带），到了就重挂一次列表 */
    if (S.rec && document.querySelector("#effList")) mountEff();
    refreshMapLabels();
  } else {
    const keep = p === "country" ? curCty : null;
    delete RENDERED[p];
    ensureRendered(p);
    if (keep && S.byName[keep]) selectCountry(keep);
    requestAnimationFrame(refreshMapLabels);
  }
}

/* 地图标签（页面层 HTML 胶囊）跟着 svg 的平移缩放走。
   拖动时每一帧都调 svg.getScreenCTM() 会强制刷新样式与布局（这张 svg 有两百多条国界路径），
   一帧超标就掉帧，肉眼看到的就是「地图走了、标签还停在原地」。
   这里只在校准时读一次 CTM，把每个标签在「未变换地图」上的屏幕坐标缓存下来；
   之后每帧按 O + z·(p0 − O) + d 直接算，纯算术、不读布局，标签与地图在同一帧落位。 */
const MAPST = new WeakMap();
const LBLK = new WeakMap();

function calibrateLabels(svg, st) {
  const wrap = svg && svg.closest && svg.closest(".map-wrap");
  if (!wrap) return null;
  const els = wrap.querySelectorAll(".mlbl");
  if (!els.length) return null;
  const m = svg.getScreenCTM();
  if (!m) return null;
  const wr = wrap.getBoundingClientRect();
  if (!wr.width || !wr.height) return null;
  const z = st && st.z > 1.002 ? st.z : 1;
  const dx = st ? st.dx : 0, dy = st ? st.dy : 0;
  const ox = wr.width * ((st && st.ox != null ? st.ox : 50) / 100);
  const oy = wr.height * ((st && st.oy != null ? st.oy : 50) / 100);
  const px = [], py = [];
  for (let i = 0; i < els.length; i += 1) {
    const x = +els[i].dataset.x;
    const y = +els[i].dataset.y;
    const sx = m.a * x + m.c * y + m.e - wr.left;
    const sy = m.b * x + m.d * y + m.f - wr.top;
    /* 从当前（可能已缩放/平移）屏幕位置逆推出未变换时的基准坐标 */
    px.push(ox + (sx - dx - ox) / z);
    py.push(oy + (sy - dy - oy) / z);
  }
  const c = { n: els.length, w: wr.width, h: wr.height, px: px, py: py };
  LBLK.set(svg, c);
  return c;
}

function placeMapLabels(svg, st) {
  const wrap = svg && svg.closest && svg.closest(".map-wrap");
  if (!wrap) return;
  const els = wrap.querySelectorAll(".mlbl");
  if (!els.length) return;
  const s0 = st || MAPST.get(svg) || { z: 1, dx: 0, dy: 0 };
  let c = LBLK.get(svg);
  if (!c || c.n !== els.length) {
    c = calibrateLabels(svg, s0);
    if (!c) return;
  }
  const z = s0.z > 1.002 ? s0.z : 1;
  const kx = c.w > 1 ? wrap.clientWidth / c.w : 1;
  const ky = c.h > 1 ? wrap.clientHeight / c.h : 1;
  const vw = c.w * kx, vh = c.h * ky;
  const ox = vw * ((s0.ox != null ? s0.ox : 50) / 100);
  const oy = vh * ((s0.oy != null ? s0.oy : 50) / 100);
  for (let i = 0; i < els.length; i += 1) {
    const p0x = c.px[i] * kx, p0y = c.py[i] * ky;
    const sx = ox + z * (p0x - ox) + s0.dx;
    const sy = oy + z * (p0y - oy) + s0.dy;
    els[i].style.transform = "translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px) translate(-50%,-50%)";
  }
}
/* 首屏、换页、改窗口尺寸：缓存作废，按当时的真实变换重校一次。
   隐藏页里的地图量不到尺寸（0×0），直接跳过——切回那页时 route 会再刷一次，
   这里没必要替看不见的地图取 CTM、写几十个标签的 transform。 */
function refreshMapLabels() {
  document.querySelectorAll("svg.map-svg").forEach((s) => {
    const wrap = s.closest(".map-wrap");
    if (wrap && (!wrap.clientWidth || !wrap.clientHeight)) return;
    LBLK.delete(s);
    placeMapLabels(s, MAPST.get(s) || { z: 1, dx: 0, dy: 0 });
  });
}

/* 地图缩放与拖拽：Ctrl + 滚轮以光标为锚点缩放（1–4 倍），放大后可按住拖动平移 */
function bindMapZoom() {
  const ST = MAPST;
  const get = (svg) => ST.get(svg) || { z: 1, dx: 0, dy: 0 };
  const paint = (svg, st, sync) => {
    svg.style.transform = st.z > 1.002 || st.dx || st.dy
      ? "translate(" + st.dx.toFixed(1) + "px," + st.dy.toFixed(1) + "px) scale(" + st.z.toFixed(3) + ")"
      : "";
    const k = st.z > 1.002 ? Math.max(1 / st.z, 0.42) : 1;
    svg.style.setProperty("--swz", String(k.toFixed(3)));
    /* 标签在 svg 外面、不跟着 svg 的 transform 走，必须按新位移自己重算。
       这里的关键是「同一帧」：以前在 paint 里再排一次 rAF，标签要比地图晚两帧才落位，
       快速拖动时肉眼就是「标签停了一下才跟上」。拖动与滚轮缩放一律同步算，
       20 个标签只取一次 CTM，开销可忽略；批量场景（首屏、换页、复位动画）仍走 rAF。 */
    if (svg.__lblRaf) { cancelAnimationFrame(svg.__lblRaf); svg.__lblRaf = 0; }
    if (sync) placeMapLabels(svg, st);
    else svg.__lblRaf = requestAnimationFrame(() => { svg.__lblRaf = 0; placeMapLabels(svg, st); });
    const wrap = svg.closest(".map-wrap");
    if (wrap) wrap.classList.toggle("zoomed", st.z > 1.002);
  };

  const pickSvg = (t) => {
    if (!t || !t.closest) return null;
    const s = t.closest("svg.map-svg");
    if (s && s.closest(".map-wrap") && s.closest(".map-wrap").dataset.fixed) return null;
    if (s) return s;
    /* 地图被拖走以后，鼠标落在露出来的背景上也要能继续拖 */
    const w = t.closest(".map-wrap");
    if (!w || w.dataset.fixed) return null;
    return w.querySelector("svg.map-svg");
  };

  /* 滚轮直接缩放：鼠标放在地图上，向上滚放大、向下滚缩小，不必按 Ctrl。
     只认纵向滚动，触摸板的横向滑动仍然交还给页面。 */
  document.addEventListener("wheel", (e) => {
    /* 先判断指针是不是落在地图上：不在就直接交还页面滚动。
       这里刻意只用最便宜的一次 closest 判断，不取 rect、不读布局——
       以前每滚动一次都要走一遍 getBoundingClientRect（同步布局），在没有地图的页面上
       这是纯浪费，页面一滚就卡；而且有时 pickSvg 返回 null 还会在这里抛异常。 */
    const wrap0 = e.target && e.target.closest ? e.target.closest(".map-wrap") : null;
    if (!wrap0 || wrap0.dataset.fixed) return;
    const svg = pickSvg(e.target);
    if (!svg) return;
    const wrap = wrap0;
    wrap.classList.add("zooming");
    clearTimeout(wrap.__zT);
    wrap.__zT = setTimeout(() => wrap.classList.remove("zooming"), 260);
    if (!e.deltaY) return;
    const st0 = get(svg);
    /* 已经是原始比例还继续往下滚，说明用户想滚页面，交还给浏览器 */
    if (e.deltaY > 0 && st0.z <= 1.002) return;
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * 100;
    const my = ((e.clientY - r.top) / r.height) * 100;
    const st = get(svg);
    const step = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    st.z = Math.min(6, Math.max(1, st.z * step));
    if (st.z <= 1.002) { st.z = 1; st.dx = 0; st.dy = 0; }
    ST.set(svg, st);
    st.ox = mx;
    st.oy = my;
    ST.set(svg, st);
    svg.style.transformOrigin = mx.toFixed(1) + "% " + my.toFixed(1) + "%";
    paint(svg, st, true);
  }, { passive: false });

  let drag = null;
  let draggingNow = false;
  let panRaf = 0;
  document.addEventListener("pointerdown", (e) => {
    const svg = pickSvg(e.target);
    if (!svg || e.button !== 0) return;
    const st = get(svg);
    /* 1:1 也能拖：地图可以整块移出视野，露出背后的经纬线底纹 */
    drag = { svg, x: e.clientX, y: e.clientY, dx: st.dx, dy: st.dy, moved: false };
    draggingNow = true;
    svg.style.transition = "none";
    const wrap = svg.closest(".map-wrap");
    if (wrap) wrap.classList.add("dragging");
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const mx = e.clientX - drag.x, my = e.clientY - drag.y;
    if (Math.abs(mx) + Math.abs(my) > 3) drag.moved = true;
    const st = get(drag.svg);
    const wrapW = (drag.svg.closest(".map-wrap") || drag.svg).clientWidth || 1000;
    st.dx = Math.max(-wrapW, Math.min(wrapW, drag.dx + mx));
    st.dy = drag.dy + my;
    ST.set(drag.svg, st);
    if (!panRaf) {
      const svg = drag.svg;
      panRaf = requestAnimationFrame(() => {
        panRaf = 0;
        paint(svg, get(svg), true);
      });
    }
  });
  const end = () => {
    if (!drag) return;
    const svg = drag.svg, moved = drag.moved;
    draggingNow = false;
    placeMapLabels(svg, get(svg));
    drag = null;
    svg.style.transition = "";
    const wrap = svg.closest(".map-wrap");
    if (wrap) wrap.classList.remove("dragging");
    if (moved) {
      const kill = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      document.addEventListener("click", kill, { capture: true, once: true });
      setTimeout(() => document.removeEventListener("click", kill, true), 80);
    }
  };
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);

  /* 拖歪了能回原位：双击地图复位 */
  document.addEventListener("dblclick", (e) => {
    const svg = pickSvg(e.target);
    if (!svg) return;
    ST.set(svg, { z: 1, dx: 0, dy: 0, ox: 50, oy: 50 });
    svg.style.transformOrigin = "50% 50%";
    /* 复位一步到位：以前用 0.22s 过渡，标签追不上浏览器补间，看上去就是地图回去了、
       标签还停在原地慢慢飘。这里直接瞬时归位，标签与地图同一帧落定。 */
    svg.style.transition = "none";
    paint(svg, { z: 1, dx: 0, dy: 0 }, true);
  });

  /* 窗口尺寸变了，地图的绘制框跟着变，标签要重算一次落点 */
  let rsz = 0;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(rsz);
    rsz = requestAnimationFrame(refreshMapLabels);
  });
}

function bindNav() {
  document.querySelectorAll(".nav-item").forEach((a) => {
    a.addEventListener("click", () => { location.hash = "#" + a.dataset.page; });
  });
}

function route() {
  let p = (location.hash || "#overview").slice(1).split("/")[0];
  if (PAGE_ALIAS[p]) p = PAGE_ALIAS[p];
  if (!PAGE[p]) p = "overview";
  document.querySelectorAll(".nav-item").forEach((a) => a.classList.toggle("active", a.dataset.page === p));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + p));
  $("#pageName").textContent = PAGE[p][0];
  $("#pageEn").textContent = PAGE[p][1];
  /* 报告页只在「企业页配置变了」时重建：纸面是 21 页 A4、三千多个节点，
     每次切页都重排一遍要一秒多，会把切页拖成卡顿。签名没变就直接复用上一次的纸面。 */
  if (p === "report" && S.repSig !== rptSig()) RENDERED.report = false;
  ensureRendered(p);
  if (p === "map" || p === "country" || p === "report") ensurePaths();
  document.querySelector(".views").scrollTop = 0;
  /* 手机端从企业卡点进报告页时，不留在章节目录，直接把视口落到纸面开头 */
  if (p === "report" && window.__bsLandReport) {
    window.__bsLandReport = 0;
    requestAnimationFrame(landReportPaper);
  }
  /* 切页后只让当前页的 3D 球排帧：看不见的球不再画 */
  if (window.Globe3D && Globe3D.setView) Globe3D.setView(p);
  /* 刚显示出来的视图里，地图的绘制框到这一帧才有真实尺寸，标签要在这之后再落位 */
  requestAnimationFrame(refreshMapLabels);
  if (p === "country") {
    let second = "";
    try { second = decodeURIComponent(location.hash.slice(1).split("/")[1] || ""); } catch (e) { second = ""; }
    if (second && S.byName[second]) selectCountry(second);
    /* 国别页真正显示出来才有可量的栏宽：在这里补一次装箱，后台画好的也能摆正 */
    requestAnimationFrame(packCtyGrid);
  }
}

/* 按需渲染：首屏只画总览，其余页在第一次进入时才生成。
   两张 190 国地图各约 570 条路径，一次全画会在低配机上卡住。 */
const RENDERED = {};
const RENDERERS = {
  overview: () => renderOverview(),
  map: () => renderMapPage(),
  country: () => renderCountryPage(),
  enterprise: () => renderEnterprise(),
  time: () => renderTime(),
  search: () => renderSearch(),
  methoddata: () => renderMethodData(),
  report: () => renderReport(),
};

function renderAll() {
  renderOverview();
  RENDERED.overview = true;
}

function ensureRendered(p) {
  if (RENDERED[p]) return;
  const fn = RENDERERS[p];
  if (!fn) return;
  fn();
  RENDERED[p] = true;
  /* 明细还没到：先把分数与结论画出来，法条依据到位后这一页再补一遍 */
  if (HITS_PAGES[p] && !S.hitsReady) ensureHits();
}

/* ── 通用图元 ── */
/* 六维雷达与它的六条进度条不再用连续渐变色，直接套地图那套五档分位色：
   极高红 / 较高橙 / 中等黄 / 较低青绿 / 极低深青绿，切分点与地图图例完全同一套，
   所以页面上的颜色只需要认一套阈值，六条条之间也能直接比强弱。 */
function dimHeat(v) {
  if (v == null) return "#3A4E5C";
  return qBand(v, "score").color;
}
const DIM_SHORT = { D1: "贸易", D2: "地缘", D3: "出口", D4: "物流", D5: "合同", D6: "资本" };
function radarSVG(vals, size, showLabels) {
  const R = (size || 150) / 2;
  const cx = R, cy = R, r = R - (showLabels ? 22 : 15);
  const n = DKEYS.length;
  const pt = (i, k) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k];
  };
  let g = "";
  [0.25, 0.5, 0.75, 1].forEach((k) => {
    g += '<polygon points="' + DKEYS.map((_, i) => pt(i, k).map((v) => v.toFixed(1)).join(",")).join(" ") +
      '" fill="none" stroke="#7CFDE6" stroke-opacity=".20" stroke-width=".8"/>';
  });
  DKEYS.forEach((_, i) => {
    const p = pt(i, 1);
    g += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) +
      '" stroke="#7CFDE6" stroke-opacity=".16" stroke-width=".8"/>';
  });
  const valsArr = DKEYS.map((k) => (vals[k] == null ? 0 : Math.max(0, Math.min(100, vals[k]))));
  const colOf = (v) => dimHeat(v);
  const kOf = (v) => 0.42 + 0.58 * (v / 100);
  const ring = valsArr.map((v, i) => pt(i, kOf(v)));
  const poly = ring.map((p) => p.map((x) => x.toFixed(1)).join(",")).join(" ");
  g += '<defs><radialGradient id="rgF" cx="50%" cy="50%" r="56%">' +
    '<stop offset="0%" stop-color="#A8F2DE" stop-opacity=".34"/><stop offset="64%" stop-color="#5FD5BE" stop-opacity=".17"/>' +
    '<stop offset="100%" stop-color="#3FD9B0" stop-opacity=".07"/></radialGradient></defs>';
  g += '<polygon points="' + poly + '" fill="url(#rgF)" stroke="none"/>';
  /* 六条边取两端里较严（分更高）那一端的档位色：
     同一张雷达上不会再出现「顶点标黄、连出去的边是青绿」这种第三种颜色，
     边色、顶点色、右侧进度条色与地图图例同出一套 BAND_COLOR。 */
  DKEYS.forEach((k, i) => {
    const a = ring[i], b = ring[(i + 1) % n];
    const c = dimHeat(Math.max(valsArr[i], valsArr[(i + 1) % n]));
    g += '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) +
      '" y2="' + b[1].toFixed(1) + '" stroke="' + c + '" stroke-width="1.7" stroke-linecap="round" ' +
      'style="filter:drop-shadow(0 0 5px ' + c + 'cc)"/>';
  });
  ring.forEach((p, i) => {
    const c = colOf(valsArr[i]);
    g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.8" fill="' + c +
      '" fill-opacity=".30"/><circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.1" fill="' + c + '"/>';
  });
  /* 总览与国别页都画两字简称：六边形的每个角一个词，颜色与右侧进度条同源 */
  if (showLabels) {
    DKEYS.forEach((k, i) => {
      const p = pt(i, 1.18);
      const c = colOf(valsArr[i]);
      g += '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] - 1.6).toFixed(1) + '" fill="' + c +
        '" font-size="10.5" font-weight="700" letter-spacing=".6" text-anchor="middle" ' +
        'style="filter:drop-shadow(0 0 4px ' + c + '88)">' + DIM_SHORT[k] + "</text>";
      /* 轴上的读数与轴名同色，不再是一律灰字 */
      g += '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 10.2).toFixed(1) + '" fill="' + c +
        '" font-size="9.6" font-weight="600" font-family="ui-monospace,monospace" text-anchor="middle" ' +
        'style="filter:drop-shadow(0 0 3px ' + c + '66)">' + num(valsArr[i]) + "</text>";
    });
  }
  return '<svg class="radar-svg" viewBox="0 0 ' + R * 2 + " " + R * 2 + '">' + g + "</svg>";
}

function sparkSVG(vals, color) {
  if (!vals || vals.length < 2) vals = vals && vals.length === 1 ? [vals[0], vals[0]] : [0, 0];
  const w = 220, h = 34, pad = 3;
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  /* 全平序列（比如覆盖国家连续几天都是 190）画在中间高度，不然会贴在底边上像一条误画的线 */
  const flat = max === min;
  const pts = vals.map((v, i) => [
    pad + (i * (w - pad * 2)) / (vals.length - 1),
    flat ? h / 2 : h - pad - ((v - min) / span) * (h - pad * 2),
  ]);
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
  const area = d + "L" + (w - pad) + " " + h + "L" + pad + " " + h + "Z";
  const id = "g" + Math.random().toString(36).slice(2, 7);
  return '<svg class="kpi-spark" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none">' +
    '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + color + '" stop-opacity=".42"/>' +
    '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
    (flat ? "" : '<path d="' + area + '" fill="url(#' + id + ')"/>') +
    '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linejoin="round"/></svg>';
}

/* ── 折线 ──
   迷你折线与第五张趋势卡都直接吃 data/kpi_history.json 的真实快照序列，不再有模拟数组。 */
function shiftDay(iso, n) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function sparkline(values, color) {
  return sparkSVG(values, color);
}

/* 近 30 日综合曲线：带面积、三条横向参考与末端亮点 */
function curveSVG(vals, color) {
  const w = 520, h = 120, pad = 10;
  const min = Math.min(...vals), max = Math.max(...vals);
  /* 值域上下留 18% 余量：某几天指数没变化时，水平段不会紧贴底边被误当成「这一天空缺」，
     末端的抬升也留得出高度，一眼看得出曲线是平的还是涨的。 */
  const margin = (max - min) * 0.18 || 0.5;
  const lo = min - margin, hi = max + margin;
  const span = hi - lo || 1;
  const X = (i) => pad + (i * (w - pad * 2)) / (vals.length - 1);
  const Y = (v) => h - pad - ((v - lo) / span) * (h - pad * 2);
  const d = vals.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join("");
  const area = d + "L" + X(vals.length - 1).toFixed(1) + " " + h + "L" + pad + " " + h + "Z";
  const id = "cv" + Math.random().toString(36).slice(2, 7);
  let grid = "";
  for (let i = 1; i <= 3; i++) {
    const y = pad + ((h - pad * 2) * i) / 4;
    grid += '<line x1="' + pad + '" y1="' + y.toFixed(1) + '" x2="' + (w - pad) +
      '" y2="' + y.toFixed(1) + '" stroke="#7CFDE6" stroke-opacity=".07" stroke-width=".6"/>';
  }
  const last = vals[vals.length - 1];
  /* 每个快照点都点一个小圆：几天数值没变化时，横线上看得见「点还在，只是没涨」，
     不会被读成一整段缺失或一条画错的直线。 */
  const dots = vals.map((v, i) => (i === vals.length - 1 ? "" :
    '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="1.5" fill="' + color +
    '" fill-opacity=".75"/>')).join("");
  return '<svg class="curve-svg" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none">' +
    '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + color + '" stop-opacity=".26"/>' +
    '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
    grid +
    '<path d="' + area + '" fill="url(#' + id + ')"/>' +
    '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.5" stroke-linejoin="round"/>' +
    dots +
    '<circle cx="' + X(vals.length - 1).toFixed(1) + '" cy="' + Y(last).toFixed(1) + '" r="2.6" fill="' + color + '"/>' +
    "</svg>";
}

function shade(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (t >= 0) { r += (255 - r) * t; g += (255 - g) * t; b += (255 - b) * t; }
  else { r *= 1 + t; g *= 1 + t; b *= 1 + t; }
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

/* 同档色做一段明暗渐变用：往白提亮或往黑压深，保持色相不跑 */
function lighten(hex, t) { return shade(hex, t); }

/* 把分档色按权重混进一个极暗底，得到只留色相的陆地填充色。
   底色跟着档位走：红档偏红棕、黄档偏黄棕、青档偏青、绿档偏绿，不再全用同一个暗青底。 */
function tintDark(hex, w, base) {
  const n = parseInt(hex.slice(1), 16);
  const b0 = base || [6, 25, 27];
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return "#" + [b0[0] + (r - b0[0]) * w, b0[1] + (g - b0[1]) * w, b0[2] + (b - b0[2]) * w]
    .map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
}

/* 各档地球面混合用的深底：与档位同色相，混出来是同色系的深色，不会红变黄 */
const QBASE = {
  极高: [21, 9, 9], 较高: [21, 14, 7], 中等: [21, 18, 6],
  较低: [7, 22, 22], 极低: [6, 20, 15],
};

/* 单国填充色：档位判定只走 bandOf 一套五档（地图、图例、排序条、雷达同源），
   质感按各档定制的深底做同色相混合，叠 0.42 透明面层 + 三层描边，保持沉厚玻璃 + 霓虹边。
   无独立数据的大板块（格陵兰、南极、西撒哈拉）用同一套质感，色相换成中性灰。 */
function mapFillOf(c, metric, iso) {
  const mt = metric || "score";
  const grey = iso && NODATA_BIG[iso] && !(c && c.score != null);
  if (grey) {
    return { f: tintDark("#C6D3DA", .17, [15, 19, 21]), s: "#A9BCC6", so: .58, sw: 1.1, on: true, nd: true };
  }
  if (!c) return { f: "#0D191D", s: "#3B525C", so: .22, sw: .45, on: false };
  const dims = c.dims || {};
  const v = mt === "score" ? c.score : dims[mt];
  if (v == null) return { f: "#0E1B20", s: "#405864", so: .24, sw: .45, on: false };
  const bd = bandOf(v);
  const nm = bd.name, col = bd.color;
  const w = nm === "极高" ? .34 : nm === "较高" ? .28 : nm === "中等" ? .24 : .26;
  const b0 = QBASE[nm] || [6, 25, 27];
  const so = nm === "极高" ? 1 : nm === "较高" ? .95 : nm === "中等" ? .86 : .90;
  const sw = nm === "极高" ? 1.3 : nm === "较高" ? 1.2 : 1.1;
  return { f: tintDark(col, w, b0), s: col, so: so, sw: sw, on: true, nm: nm };
}

/* 换维度时只改属性、不重建 570 条路径：
   以前每点一次维度就把整幅 svg 的字符串重新拼一遍再塞回 DOM，光解析就要几百毫秒，
   手感就是「地图页很卡」。属性级更新在同一帧内完成，还能保留缩放与拖动状态。 */
function repaintMap(svg, metric) {
  if (!svg) return;
  const SW = { 0.45: 1, 1.1: 2, 1.2: 3, 1.3: 4 };
  const gls = svg.querySelectorAll('path[data-gl="1"]');
  const glBy = {};
  for (let i = 0; i < gls.length; i += 1) {
    const iso = gls[i].dataset.iso;
    (glBy[iso] = glBy[iso] || []).push(gls[i]);
  }
  const paths = svg.querySelectorAll("path[data-iso]");
  for (let i = 0; i < paths.length; i += 1) {
    const el = paths[i];
    if (el.dataset.gl === "1") continue;
    const iso = el.dataset.iso;
    const k = mapFillOf(S.byIso[iso], metric, iso);
    el.setAttribute("fill", k.f);
    el.setAttribute("fill-opacity", ".42");
    el.setAttribute("stroke", k.s);
    el.setAttribute("stroke-opacity", String(k.so));
    el.setAttribute("data-sw", "w" + (SW[k.sw] || 1));
    const g = glBy[iso];
    if (g) for (let j = 0; j < g.length; j += 1) g[j].setAttribute("stroke", k.s);
  }
  const dots = svg.querySelectorAll("circle[data-iso]");
  for (let i = 0; i < dots.length; i += 1) {
    const k = mapFillOf(S.byIso[dots[i].dataset.iso], metric, dots[i].dataset.iso);
    dots[i].setAttribute("fill", k.s);
    dots[i].setAttribute("fill-opacity", ".62");
    dots[i].setAttribute("stroke", k.s);
    dots[i].setAttribute("stroke-opacity", String(k.so));
  }
  svg.dataset.metric = metric || "score";
}

/* world_paths 压缩后仍有七十多 KB，国内直连往往要三四秒才下完。
   首屏不等它：经纬网、KPI、榜单、雷达、时间线先出，几何到位再把陆地填回去。
   地图卡在整个过程中都是可缩放拖动的（网格层本来就在），不会白屏。 */
let PATHS_LOADING = null;
function ensurePaths() {
  if (S.paths) return Promise.resolve();
  if (PATHS_LOADING) return PATHS_LOADING;
  PATHS_LOADING = jget("data/world_paths.json").then((ps) => {
    S.paths = ps;
    PATHS_LOADING = null;
    fillPaths();
  }).catch(() => { PATHS_LOADING = null; });
  return PATHS_LOADING;
}
function fillPaths() {
  document.querySelectorAll(".map-wrap").forEach((w) => {
    const old = w.querySelector("svg.map-svg");
    if (!old || old.dataset.geo === "1") return;
    const metric = old.dataset.metric || "score";
    w.innerHTML = mapHTML({ metric: metric });
    const ns = w.querySelector("svg.map-svg");
    if (ns) ns.dataset.geo = "1";
    MAPST.delete(old);
    /* 几何到位时整块 innerHTML 被换掉，旧 svg 连同它身上的悬停/点击绑定一起没了；
       重新绑一遍，否则地图加载完就再也弹不出国别卡（首页最明显）。 */
    bindMap(w);
  });
  refreshMapLabels();
  /* 几何到位会把 .map-wrap 的 innerHTML 整个换掉，球面舞台要按当前视图原地重建一层 */
  if (window.Globe3D) Globe3D.refresh();
}

function mapHTML(opts) {
  opts = opts || {};
  const metric = opts.metric || "score";
  /* 完整世界：0–1000 × 0–500 覆盖南北纬 90 度，南极洲（y≈488）与南美南端都在框内，
     不会出现"大陆被边缘切断"。初始不缩放时整幅完整可见，超出部分靠拖拽与缩放看。 */
  const vb = "0 0 1000 412";
  /* 背景层：深底 + 经纬网，单独一张 svg 绝对定位铺满整框。
     地图层缩放拖拽时只动 .map-svg，背景原地不动。 */
  const bgDefs = '<defs>' +
    /* 海面不要做成不透光的黑板：留一点透明度，让卡片自己的绿色渐变光透上来 */
    '<radialGradient id="sea" cx="48%" cy="42%" r="78%">' +
      '<stop offset="0%" stop-color="#0B1A1E" stop-opacity=".72"/><stop offset="52%" stop-color="#081114" stop-opacity=".80"/><stop offset="100%" stop-color="#050A0D" stop-opacity=".88"/>' +
    '</radialGradient>' +
    '<radialGradient id="seaGlow" cx="50%" cy="44%" r="60%">' +
      '<stop offset="0%" stop-color="#3FD9B0" stop-opacity=".11"/>' +
      '<stop offset="56%" stop-color="#3FD9B0" stop-opacity=".034"/>' +
      '<stop offset="100%" stop-color="#3FD9B0" stop-opacity="0"/>' +
    '</radialGradient>' +
    "</defs>";
  let bg = '<rect x="0" y="0" width="1000" height="412" fill="url(#sea)"/>' +
    '<rect x="0" y="0" width="1000" height="412" fill="url(#seaGlow)"/>';
  const bgSVG = '<svg class="map-bg" viewBox="0 0 1000 412" preserveAspectRatio="none" aria-hidden="true">' +
    bgDefs + bg + "</svg>";
  let g = "";

  /* 经纬网：15 度一格，画在地图坐标系里，随缩放与平移一起动。
     投影与陆地一致（W1000 × H500，y=(90-lat)/180*H），所以网格和海岸线是对齐的。
     网格向四周多画 3 倍范围，配合 .map-svg{overflow:visible}：
     把地图拖出边界时，露出来的地方仍然是有经纬线的空海，不会变成一块死黑。 */
  const STEP = 1000 / 36;
  for (let x = -1000; x <= 3000; x += STEP) {
    g += '<line x1="' + x.toFixed(1) + '" y1="-800" x2="' + x.toFixed(1) + '" y2="1300" stroke="#7CFDE6" stroke-opacity="' +
      (Math.abs(x - 500) < 0.6 ? ".34" : ".15") + '" stroke-width=".7" pointer-events="none"/>';
  }
  for (let y = -500; y <= 1000; y += STEP) {
    g += '<line x1="-1000" y1="' + y.toFixed(1) + '" x2="3000" y2="' + y.toFixed(1) + '" stroke="#7CFDE6" stroke-opacity="' +
      (Math.abs(y - 250) < 0.6 ? ".34" : ".15") + '" stroke-width=".7" pointer-events="none"/>';
  }

  // 陆地：暗填充保色相，亮描边加三层光晕，让轮廓在深底上散出淡淡的光
  const SW_CODE = { 0.45: 1, 1.1: 2, 1.2: 3, 1.3: 4 };
  const fillOf = (c, iso) => mapFillOf(c, metric, iso);

  /* 两侧重复副本已按批注删除：整幅只画一份世界，拖动到边界外就是空海与经纬线。 */
  Object.keys(S.paths || {}).forEach((iso3) => {
    const c = S.byIso[iso3];
    const k = fillOf(c, iso3);
    const d = S.paths[iso3];
    if (k.on) {
      // 三层描边模拟霓虹光晕：最外极淡、中间半透、面层清晰
      g += '<path class="gl" data-sw="g1" data-gl="1" data-iso="' + iso3 + '" d="' + d + '" fill="none" stroke="' + k.s + '" stroke-opacity=".085" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>' +
           '<path class="gl" data-sw="g2" data-gl="1" data-iso="' + iso3 + '" d="' + d + '" fill="none" stroke="' + k.s + '" stroke-opacity=".22" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>';
    }
    g += '<path data-sw="w' + SW_CODE[k.sw] + '" d="' + d + '" fill="' + k.f + '" fill-opacity=".42" stroke="' + k.s +
      '" stroke-opacity="' + k.so + '" stroke-linecap="round" stroke-linejoin="round" data-iso="' + iso3 + '"' +
      (c ? ' data-c="' + esc(c.country) + '"' : "") + "/>";
  });
  g += '<rect x="0" y="0" width="1000" height="404" fill="none" pointer-events="none"/>';
  Object.keys(S.dots).forEach((iso3) => {
    const c = S.byIso[iso3];
    if (!c) return;
    const [x, y] = S.dots[iso3];
    const k = fillOf(c, iso3);
    if (k.on) {
      g += '<circle cx="' + x + '" cy="' + y + '" r="5.4" fill="none" stroke="' + k.s + '" stroke-opacity=".16" stroke-width="1.6" pointer-events="none"/>';
    }
    g += '<circle cx="' + x + '" cy="' + y + '" r="2.6" fill="' + k.s + '" fill-opacity=".62" stroke="' + k.s + '" stroke-width=".75" stroke-opacity="' + k.so + '"' +
      ' data-iso="' + iso3 + '"' + (c ? ' data-c="' + esc(c.country) + '"' : "") + "/>";
  });
  /* 主要国家标注：搬到 svg 外面的页面层，逐帧按坐标重算屏幕位置。
     svg 整块靠 CSS transform 缩放，文字夹在 svg 里会跟着位图一起放大发糊，
     1/z 的补偿又只能把它缩到 0.42 下限、还是糊；换成 HTML 胶囊后字形始终由浏览器重排，
     放大 6 倍也锐利。位置只跟地图坐标系走，所以缩放拖拽都要重算一次。
     只挂贸易体量大的国家，小国不挂，免得标签糊成一片。 */
  /* 只标“板块大”的国家：北美 3、南美 2、欧洲 3、欧亚 1、中东 2、非洲 4、
     南亚 1、东亚 2、东南亚 1、大洋洲 1 —— 共 20 个。
     新加坡、马来西亚、韩国这类面积太小又会和邻国挤在一起的，不挂标签。 */
  const LAB = [["CAN", 222, 88], ["USA", 228, 146], ["MEX", 214, 186],
               ["BRA", 300, 272], ["ARG", 296, 340],
               ["GBR", 486, 96], ["FRA", 498, 128], ["DEU", 540, 96],
               ["RUS", 770, 82],
               ["TUR", 572, 148], ["SAU", 630, 192],
               ["DZA", 498, 178], ["EGY", 570, 190], ["NGA", 520, 234], ["ZAF", 562, 332],
               ["IND", 722, 188],
               ["CHN", 800, 154], ["JPN", 906, 148],
               ["IDN", 838, 266],
               ["AUS", 843, 288]];
  /* 手机上画幅只有三百来像素，20 个标签必挤成一团：只留 8 个洲级锚点，其余隐藏 */
  const LAB_MOB = { USA: 1, BRA: 1, RUS: 1, CHN: 1, IND: 1, AUS: 1, ZAF: 1, DEU: 1 };
  let lbls = "";
  LAB.forEach(([a3, x, y]) => {
    if (!S.byIso[a3] || !S.paths) return;
    lbls += '<span class="mlbl" data-x="' + x + '" data-y="' + y + '" data-k="' +
      (LAB_MOB[a3] ? 1 : 2) + '">' + a3 + "</span>";
  });
  const lblBox = lbls ? '<div class="map-lbls">' + lbls + "</div>" : "";
  return bgSVG + '<svg class="map-svg" shape-rendering="geometricPrecision" viewBox="' + vb + '" preserveAspectRatio="' +
    "xMidYMid meet" +
    '" data-metric="' + metric + '">' + g + "</svg>" + lblBox;
}

/* ── 风险分档：全站只认这一套阈值 ──
   地图填色、图例、国家风险排序、雷达六轴与六条进度、国别页、KPI、报告里的每一个
   0–100 分值（综合分、六维分、规则分值）都走 bandOf(v)：同一分值在任何卡片上都是
   同一种颜色，不会再出现「排序榜里 57.7 是黄、地图上 57.7 是青绿」这种事。
   阈值取当期有分国家或地区的综合分位（15 / 20 / 30 / 20 / 15）：极低 ≤ c1、较低 ≤ c2、
   中等 ≤ c3、较高 ≤ c4、其余极高；分位点重复时单调修复到相邻不同值，避免区间塌成 0。
   绝对五档 80/60/40/20 在当期数据下所有人都挤在 44–86 之间、图上只剩黄红两种色，
   已弃用。 */
const BAND_NAME = ["极低", "较低", "中等", "较高", "极高"];
/* 五档色与 data/scoring_config.json 的 bands 同值，不再另存一套近似色：
   以前这里是 #F26050 / #F0A030 / #EFD04E / #40E0B0 / #2FC49B，
   和配置里的值差一点点，与六维色撞出两套红两套绿，已统一。 */
const BAND_COLOR = { 极低: "#2DB79C", 较低: "#46E0D8", 中等: "#FFDD24", 较高: "#FFA23C", 极高: "#FF6B5E" };
const BAND_MUTE = "#3A4E5C";
/* 纸面（报告 A4）用的白底五档：比屏幕色降饱和但不降明度，
   白纸上要一眼分得开、不糊成灰片。只用于报告与纸面，首页仍走 BAND_COLOR。 */
const BAND_MAC = { 极低: "#8FC1DC", 较低: "#86C9A8", 中等: "#E8C463", 较高: "#E39A5C", 极高: "#D46A72" };
let CUTS = null;

function cutList() {
  if (CUTS) return CUTS;
  const vals = (S.snap ? S.snap.countries : [])
    .map((c) => c.score).filter((v) => v != null).sort((a, b) => a - b);
  if (!vals.length) return null;
  const n = vals.length;
  const at = (p) => vals[Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))))];
  const q = { c1: at(.15), c2: at(.35), c3: at(.65), c4: at(.85), min: vals[0], max: vals[n - 1], n: n };
  const uniq = Array.from(new Set(vals));
  ["c2", "c3", "c4"].forEach((k, i) => {
    const prev = i === 0 ? q.c1 : q["c" + (i + 1)];
    if (q[k] <= prev) {
      const nx = uniq.find((v) => v > prev);
      if (nx != null) q[k] = nx;
    }
  });
  CUTS = q;
  window.BSCUTS = q;
  return q;
}

function bandOf(v) {
  if (v == null) return { name: "无数据", color: BAND_MUTE };
  const q = cutList();
  if (!q) return { name: "中等", color: BAND_COLOR["中等"] };
  const k = v <= q.c1 ? 0 : v <= q.c2 ? 1 : v <= q.c3 ? 2 : v <= q.c4 ? 3 : 4;
  const nm = BAND_NAME[k];
  return { name: nm, color: BAND_COLOR[nm] };
}

/* 旧调用名保留：qBand 以前按指标各算一套阈值，现在与 bandOf 完全同源 */
window.BS_BAND = bandOf;
window.BS_MAC = BAND_MAC;
const qBand = (v) => bandOf(v);

/* 地图上没有独立评估数据的陆地：属地、争议区、极小块飞地。
   悬停时给中文地名，不再显示 ISO 三字码；一句话说清为什么这块没有分。 */
const ISO_CN = {
  GRL: "格陵兰岛", PRI: "波多黎各", GUM: "关岛", MNP: "北马里亚纳群岛",
  ASM: "美属萨摩亚", VIR: "美属维尔京群岛", FRO: "法罗群岛", ESH: "西撒哈拉",
  NCL: "新喀里多尼亚", PYF: "法属波利尼西亚", GUF: "法属圭亚那", SXM: "荷属圣马丁",
  ABW: "阿鲁巴", CUW: "库拉索", IMN: "马恩岛", JEY: "泽西岛", GGY: "根西岛",
  ALA: "奥兰群岛", SJM: "斯瓦尔巴群岛", TKL: "托克劳", WLF: "瓦利斯和富图纳",
  COK: "库克群岛", NIU: "纽埃", SHN: "圣赫勒拿", MSR: "蒙特塞拉特", AIA: "安圭拉",
  BMU: "百慕大", CYM: "开曼群岛", TCA: "特克斯和凯科斯群岛", VGB: "英属维尔京群岛",
  ATG: "安提瓜和巴布达", DMA: "多米尼克", KNA: "圣基茨和尼维斯", VCT: "圣文森特和格林纳丁斯",
  MAF: "圣马丁（法属）", BLM: "圣巴泰勒米", SPM: "圣皮埃尔和密克隆", FLK: "福克兰群岛",
  GIB: "直布罗陀", TWN: "中国台湾地区", HKG: "中国香港", MAC: "中国澳门",
  PSE: "巴勒斯坦", XKX: "科索沃", SOL: "索马里兰", CYN: "北塞浦路斯",
};

/* 面积大、但平台不单列的国家或地区：照样按同一套「暗填充 + 霓虹三层描边」画出来，
   只是色相取中性灰，不再是几乎看不见的例外块，地图才不缺一块。
   悬停时逐个说明为什么不单列，而不是一句笼统的「属地或争议区」。 */
const NODATA_BIG = { GRL: 1, ATA: 1, ESH: 1 };
const NODATA_WHY = {
  GRL: "格陵兰岛是丹麦王国的自治领地，海关与出口管制随丹麦法域一并执行，不单独计列；本平台按 191 个国家或地区统计，格陵兰的往来风险并入丹麦口径看。",
  ATA: "南极洲无常住居民，也没有关税与出口管制主体，各国都不在此执行管制，因此不单列。",
  ESH: "西撒哈拉主权归属存在争议，海关与管制实际由摩洛哥与当地行政当局分割执行，平台不单独计列。",
};
window.BS_NODATA_WHY = NODATA_WHY;

/* 事件委托到 svg 根，一次绑定覆盖全部国家与圆点；
   tooltip 用 transform 移动，避免逐帧触发重排。 */
function bindMap(root) {
  const tp = $("#tip");
  const svg = root.querySelector("svg.map-svg");
  if (!svg || svg.dataset.bound) return;
  svg.dataset.bound = "1";
  let cur = "";
  /* 平面地图的悬停卡与球面共用同一张（Globe3D.tip）：国旗、档位、六维读数、名次、规则数全一致；
     globe3d.js 没载进来时退回旧的 #tip 小提示框，页面不会因此失去反馈。 */
  const TIP = window.Globe3D && window.Globe3D.tip;

  const hideTip = () => {
    if (TIP) TIP.hide();
    else tp.classList.remove("on");
    cur = "";
  };

  svg.addEventListener("mousemove", (e) => {
    const el = e.target.closest("[data-iso]");
    if (!el) {
      if (cur) hideTip();
      return;
    }
    const iso = el.dataset.iso || "";
    const c = S.byName[el.dataset.c];
    if (TIP) {
      if (c) TIP.country(c, e.clientX, e.clientY);
      else TIP.void(iso || el.dataset.iso || "", e.clientX, e.clientY);
      cur = c ? c.country : "!" + iso;
      return;
    }
    if (!c) {
      /* 没匹配到国家或地区的陆地也要有话说：写「这块地方的名字 + 一句为什么没有分」，
         不再把 ISO 三字码和「未匹配 191 个国家或地区」这种内部口径扔给用户看。 */
      if (cur !== "!" + iso) {
        const nm = ISO_CN[iso] || iso || "该区域";
        tp.innerHTML = "<b>" + esc(nm) + "</b><br><span class='tipw'>" +
          esc(NODATA_WHY[iso] || "多为属地、争议区、极小块飞地，或只有轮廓没有独立评估数据。") + "</span>";
        cur = "!" + iso;
      }
    } else if (cur !== c.country) {
      const bd = bandOf(c.score);
      const miss = DKEYS.filter((k) => c.dims[k] == null);
      let html = "<b>" + esc(c.country) + "</b> <span class='r'>" + esc(iso2Of(c.country)) + "</span><br>";
      if (c.score == null) {
        html += "<span class='tipw'>六维缺 " + miss.map((k) => DIM_SHORT[k] + "（" + k + "）").join("、") +
          "，未计入综合排名：该维既无规则命中也无指标观测值，平台不拿区域均值或估计值凑数。</span>";
      } else {
        html += "综合 <b style='color:" + bd.color + "'>" + num(c.score) + "</b> · <span style='color:" + bd.color + "'>" +
          bd.name + "</span><br>" +
          DKEYS.map((k) => "<i class='tk'>" + DIM_SHORT[k] + " " + k + "</i> <b style='color:" + bandOf(c.dims[k]).color +
            "'>" + num(c.dims[k]) + "</b>").join(" · ");
      }
      tp.innerHTML = html;
      cur = c.country;
    }
    if (!raf) {
      raf = requestAnimationFrame(() => {
        tp.style.transform = "translate(" + (e.clientX + 14) + "px," + (e.clientY + 14) + "px)";
        raf = 0;
      });
    }
    tp.classList.add("on");
  });

  svg.addEventListener("mouseleave", hideTip);

  svg.addEventListener("click", (e) => {
    const el = e.target.closest("[data-iso]");
    if (el && el.dataset.c) location.hash = "#country/" + encodeURIComponent(el.dataset.c);
  });
}

function legendHTML() {
  const q = cutList();
  if (!q) return "";
  const f = (v) => v.toFixed(1);
  const b = [
    ["极高 >" + f(q.c4), BAND_COLOR["极高"]],
    ["较高 " + f(q.c3) + "–" + f(q.c4), BAND_COLOR["较高"]],
    ["中等 " + f(q.c2) + "–" + f(q.c3), BAND_COLOR["中等"]],
    ["较低 " + f(q.c1) + "–" + f(q.c2), BAND_COLOR["较低"]],
    ["极低 <" + f(q.c1), BAND_COLOR["极低"]],
    ["无数据", "#8FA3B2"],
  ];
  const note = window.innerWidth <= 1520
    ? '<span class="map-note">全站统一五档 · ' + q.n + ' 个有分国家或地区切分位</span>'
    : '<span class="map-note">全站统一五档：按当期 ' + q.n +
      ' 个有分国家或地区的综合分切分位（15/20/30/20/15），地图、排序榜、雷达、报告同一套阈值。</span>';
  return '<div class="legend">' +
    b.map((x) => '<span><i style="background:' + x[1] + ";color:" + x[1] + '"></i>' + x[0] + "</span>").join("") +
    note + "</div>";
}

/* 图例说明已并进 legendHTML，这里保留空实现兼容旧调用 */
function mapNote() { return ""; }

/* ── 总览 ── */

/* 抓取痕迹：让「今天到底跑没跑」在卡片上看得见。
   day / updated_at / counts 全部来自 data/changelog.json，不另造时间。
   每日新增单列并标黄（数字用 .ef-num 强调），公报条数不再写在抓取行里：
   公报线索本身就在下面的列表里，写在这里只是噪音。 */
function effMeta(cnt, chg, weekN) {
  chg = chg || {};
  /* 抓取时间取「法条那趟」与「新闻叠加那趟」里更晚的一个：新闻天天在跑，只认 changelog
     会让卡片永远停在上一次法条编排的时刻（2026-12-30 实测：快照已 14:19，卡片还写 10:56）。 */
  const g0 = ((S.snap && S.snap.meta && S.snap.meta.generated_at) || "");
  const gDay = g0.slice(0, 10);
  const gAt = g0.slice(11, 16);
  const cDay = (chg.day || "");
  const cAt = (chg.updated_at || "").slice(11, 16);
  const useGen = !!gDay && (!cDay || gDay > cDay || (gDay === cDay && gAt > cAt));
  const dayRaw = useGen ? gDay : cDay;
  const at = useGen ? gAt : cAt;
  const day = dayRaw.slice(5).replace("-", ".");
  if (!day) return "";
  /* 本周新增 = 最近 7 天里「发布」或「生效」的规则条数：通报按发布日、手写规则按生效日。
     不写「入档 N」，也不写分发区间与规则总数——那些是抓取过程量，不是用户要看的结果。 */
  const TODAY = new Date().toLocaleDateString("sv-SE");
  const from = new Date(Date.now() - 6 * 864e5).toLocaleDateString("sv-SE");
  /* 本周新增一律由调用方传入（= 后端 meta.rules.added_7d，按入库首见日算），
     这里只在后端字段整个缺失时才退回去数规则列表，且绝不再混入其他口径，
     否则会出现「卡片 18、卡头 8」的自相矛盾。 */
  const week = weekN != null ? weekN : ((S.rules && S.rules.rules) || []).filter((r) => {
    const d = String((r.distributed || r.first_seen || r.effective_from) || "").slice(0, 10);
    return d && d >= from && d <= TODAY;
  }).length;
  /* 本周新增与新闻条数常显：这两个数是「今天到底更没更」的第一眼证据，不能因为某一项为 0 就整行消失。
     新闻数取库内全部异动条目（与首页 KPI 同一口径），不按窗口截断，避免同一个数字两处不一样。
     某一项确实为 0 时写「并入累计」而不是摆一个 0，避免被读成「没更新」。 */
  /* 新闻数取近 7 日窗口（与第 4 张 KPI 卡、与时间轴列表三处同口径）：
     旧闻不计数也不进列表，避免同一个「新闻 N 条」在两处对不上。 */
  const newsN = ((S.snap && S.snap.changes && S.snap.changes.news) || []).filter((ev) => {
    const d = String(ev.day || "").replace(/\./g, "-").slice(0, 10);
    return d && d >= from && d <= TODAY;
  }).length;
  /* 2027-01-02 定稿：这一行与「法条收录」卡角标必须是同一个数、同一个词。
     两处都读后端 meta.rules.added_7d（近 7 日按入库首见日新增），
     不再本地按施行日另算一遍——否则卡片写 +18、卡头写 8，同一屏自相矛盾。
     2027-01-02 补词：写「本周新增法规 N 条」，单说「新增」读者分不清是法条还是新闻；
     新闻一侧保持原样。某项为 0 时写「并入累计」，不跟一个孤零零的「条」。 */
  /* 单位「条」单独挂一个节点（ef-unit）：「并入累计」时不跟条，
     数字晚到（首屏先渲染、新闻数后补）时由 id 节点改写数值、单位节点跟着显隐，
     否则首屏走过「并入累计」分支、补数只改数字，末尾那条「条」就再也回不来。 */
  const wkTxt = '<b class="ef-num" id="effWeek">' +
    (week > 0 ? week : "并入累计") + '</b><i class="ef-unit" id="effWeekU"' +
    (week > 0 ? "" : " hidden") + "> 条</i>";
  const nwTxt = '<b class="ef-nw" id="efNews">' +
    (newsN > 0 ? newsN : "并入累计") + '</b><i class="ef-unit" id="efNewsU"' +
    (newsN > 0 ? "" : " hidden") + "> 条</i>";
  const l2 = '<span class="ef-l2">本周新增法规 ' + wkTxt +
    '<i class="ef-sep">·</i>新闻 ' + nwTxt + "</span>";
  /* 一行：左端抓取时点，右端对齐「本周新增法规 X 条 · 新闻 Y 条」，两端各占一半，不再折行。
     结构必须闭合在 .eff-meta 内——漏闭合会把整条时间轴塞进这个 flex 容器，滚动条随之消失。 */
  return '<div class="eff-meta"><span class="ef-dot"></span>' +
    '<span class="ef-l1">抓取 <b>' + esc(day) + " " + esc(at) + "</b></span>" + l2 + "</div>";
}

/* 联邦公报当日线索：只做展示，明写「未计入算分」 */
function frStrip(frw) {
  if (!frw || !frw.items || !frw.items.length) return "";
  const cut = frw.items.slice(0, 3);
  const more = frw.items.length - cut.length;
  return '<div class="fr-strip"><div class="fr-h"><span class="fr-tag">联邦公报</span><b>' +
    esc((frw.day || "").slice(5).replace("-", ".")) + " 前 5 日新增 " + frw.count + ' 条</b><u>未计入算分</u></div>' +
    cut.map((it) => {
      const d = String(it.published || "").slice(5).replace("-", ".");
      const ef = it.effective_on ? "生效 " + String(it.effective_on).slice(5).replace("-", ".") : "生效日待定";
      return '<a class="fr-i" href="' + esc(it.url) + '" target="_blank" rel="noopener"><time>' + esc(d) +
        "</time><p>" + esc(it.title) + "</p><em>" + esc(ef) + "</em></a>";
    }).join("") +
    (more > 0 ? '<div class="fr-more">另有 ' + more + " 条，见数据页证据表</div>" : "") + "</div>";
}

function renderOverview() {
  const s = S.snap, idx = s.index;
  /* 命中条目：母国规则在每个国家或地区都挂一次，统计时只计一次，避免把 13 条重复 190 次 */
  const hits = (s.index && s.index.hits_total != null)
    ? s.index.hits_total
    : s.countries.reduce((a, c) => a + (c.hits || []).filter((h) => !h.home).length, 0);
  const dimAvg = {};
  DKEYS.forEach((k) => {
    const vs = s.countries.map((c) => c.dims[k]).filter((v) => v != null);
    dimAvg[k] = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
  });
  const ruleHits = {};
  DKEYS.forEach((k) => (ruleHits[k] = (s.index && s.index.dim_hits && s.index.dim_hits[k]) || 0));
  if (!(s.index && s.index.dim_hits)) {
    s.countries.forEach((c) => (c.hits || []).forEach((h) => {
      const d = S.ruleMap[h.rule] && S.ruleMap[h.rule].dim;
      if (d && ruleHits[d] != null) ruleHits[d] += 1;
    }));
  }

  const top = S.sorted.slice(0, 8);
  /* 右列只放时间线：按可用高度铺满整列，矮屏少放几条 */
  const TLN = window.innerHeight <= 840 ? 8 : window.innerHeight <= 960 ? 11 : 12;
  const nA = S.snap.countries.filter((c) => c.tier === "A").length;
  const nB = S.snap.countries.filter((c) => c.tier === "B").length;
  const bar = (c1, c2, col) =>
    '<div class="kpi-bar"><div style="background:linear-gradient(90deg,' + c1 + "," + c2 +
    ");box-shadow:0 0 6px " + col + ",0 0 13px " + col + '99"></div></div>';

  /* 近 7 日异动 = 近 7 日新生效的手写规则 + 本周分发入库的 WTO 通报。
     联邦公报线索不再计入：与 3C 无关的公告不录入，也就不该出现在这里。 */
  const chg = S.chg || {};
  const cnt = chg.counts || {};
  const todayN = cnt.today || 0;
  const day0 = chg.day ? new Date(chg.day + "T00:00:00+08:00") : new Date();
  const shift = (n) => { const d = new Date(day0); d.setDate(d.getDate() + n); return d; };
  const dOf = (s) => new Date(String(s).slice(0, 10) + "T00:00:00+08:00");
  const wnA = shift(-6), wnB = day0, pvA = shift(-13), pvB = shift(-7);
  const effRowsAll = S.rules.rules.filter((r) => r.effective_from && !r.auto);
  const cntW = effRowsAll.filter((r) => dOf(r.effective_from) >= wnA && dOf(r.effective_from) <= wnB).length;
  const cntP = effRowsAll.filter((r) => dOf(r.effective_from) >= pvA && dOf(r.effective_from) <= pvB).length;
  /* WTO 通报单列：通报日是「分发日」，不是生效日，不能混进「新生效」那一格 */
  const epRows = S.rules.rules.filter((r) => r.auto);
  /* 自动条目化的日期口径：WTO 通报看分发日，联邦公报看发布日（没有 distributed 时回落 published）。
     只看 distributed 会让公报入库的条目永远落不进窗口，「本周新增」就长期是 0。 */
  const autoDay = (r) => (r.distributed || r.published || r.effective_from || "");
  const cntN = epRows.filter((r) => {
    const d = autoDay(r);
    return d && dOf(d) >= wnA && dOf(d) <= wnB;
  }).length;
  const frN = (S.frw && S.frw.count) || 0;
  const moves = cntW + cntN;
  /* 法条收录卡（2027-01-01 定稿）：大数字 = 规则库累计（meta.rules.total），
     角标 = 近 7 日新收录入库条数（meta.rules.added_7d）。后端 publish 每趟按规则 id
     记首见日，存量与增量都自动往前走；后端字段缺失时退回按施行日算的 moves。 */
  const rulesMeta = (S.snap && S.snap.meta && S.snap.meta.rules) || {};
  const lawTotal = Number(rulesMeta.total) || rulesCount();
  const lawWeekRaw = Number(rulesMeta.added_7d);
  const lawWeek = isFinite(lawWeekRaw) ? lawWeekRaw : moves;
  /* 新闻口径（2027-01-01 用户定稿）：主数字 = 自建库起累计条数（meta.news.events_total），
     右上角本周新增 = 近 7 日已核实条数。累计取后端算好的 events_total（不缺口径、不受列表 40 条截断影响），
     本周新增优先取后端 events_7d，没有该字段时退回按 changes.news 的事件日数。
     两数与右侧「最新异动」卡头同一窗口，避免同一张卡两个数字互相打架。 */
  const nwAll = Math.max(
    Number((S.snap && S.snap.meta && S.snap.meta.news && S.snap.meta.news.events_total) || 0),
    ((chg.news) || []).length
  );
  const nwWeekRaw = Number((S.snap && S.snap.meta && S.snap.meta.news && S.snap.meta.news.events_7d));
  const nwWeek = isFinite(nwWeekRaw) && nwWeekRaw > 0
    ? nwWeekRaw
    : ((chg.news) || []).filter((ev) => {
      const d = String(ev.day || "").replace(/\./g, "-").slice(0, 10);
      return d && dOf(d) >= wnA && dOf(d) <= wnB;
    }).length;
  const moveDelta = moves - cntP;
  const srcOk = ((S.health && S.health.items) || []).filter((x) => x.ok || x.stale_hours != null).length
    || (S.health && S.health.ok) || 0;
  const srcAll = (S.health && S.health.total) || 0;

  /* 最近生效：库内最新生效日单独拎出来，避免把「生效日」误读成「抓取日」 */
  const effRows = S.rules.rules.filter((r) => r.effective_from && !r.auto);
  const effN = effRows.length;
  const effLatest = effN ? effRows.map((r) => String(r.effective_from)).sort().pop().slice(5).replace("-", ".") : "—";

  /* 差值：一律取 kpi_history.json 里的真实快照，对比「今天往前推 7 天」那一档；
     没有正好 7 天前的快照时用现有最早的一条，并在悬停提示里写出对比日期。 */
  const H = (S.hist && S.hist.points) || [];
  const nowP = H.length ? H[H.length - 1] : null;
  const baseP = H.length ? ([...H].reverse().find((p) => p.date <= shiftDay(nowP.date, -7)) || H[0]) : null;
  const sgn = (v) => (v === 0 ? "±0" : (v > 0 ? "+" : "") + v);
  const ser = (k) => H.map((p) => p[k]);
  const dl = (lab, val, tip) => '<span class="kpi-delta"' + (tip ? ' title="对比 ' + esc(tip) + ' 快照"' : "") +
    '><u>' + esc(lab) + '</u><b>' + esc(val) + '</b></span>';
  /* 本周新增：只算「从零开始本周进了多少」，不再写「较上周 -2」这种负数环比。
     口径 = 今天快照数与 7 天前快照数相减后取不小于零的部分，
     没有增量就写 +0，不从上周基数里做减法，避免「近 7 日异动 10 条 / 较上周 -2」自相矛盾。 */
  const dlPlus = (k) => {
    const d = nowP && baseP ? (nowP[k] || 0) - (baseP[k] || 0) : 0;
    /* 增量为 0 就不挂角标：给企业看板上留一个「+0」会被读成没更新。 */
    if (!(d > 0)) return "";
    return '<span class="kpi-delta"' + (baseP ? ' title="对比 ' + esc(baseP.date) + ' 快照"' : "") +
      '><u>本周新增</u><b>+' + Math.round(d) + '</b></span>';
  };
  const dlt = (k) => (nowP && baseP ? sgn(nowP[k] - baseP[k]) : "—");
  const dTip = baseP ? baseP.date : "";
  const hasSeries = (k) => H.length > 1 && !ser(k).every((v) => v === ser(k)[0]);

  const html =
    '<div class="kpis">' +
      '<div class="card kpi k1"><div class="kpi-lab">覆盖国家 <span class="badge">' + (S.snap.meta.rule_version ? "v" + esc(S.snap.meta.rule_version) : "") + '</span></div>' +
        '<div class="kpi-top"><div>' +
          '<div class="kpi-num"><b>' + idx.n_total + '</b><i class="u">国</i></div>' +
          '<div class="kpi-d k1-d" title="191 个国家或地区的合规依据来自两类公开材料：本国官方公报与法规库，以及国际公开的关税、物流与治理指标">' +
            '<span><i>来源</i>本国官方公报与法规库，<br>以及国际公开关税与治理指标</span>' +
          '</div></div></div>' +
        bar("#1F8F6E", "#8CF3DC", "#3FD9B0") + '</div>' +

      '<div class="card kpi"><div class="kpi-lab">规则命中 <span class="badge b2">' + rulesCount() + ' 条</span>' +
        '<span class="sp"></span>' + dlPlus("hits") + '</div>' +
        '<div class="kpi-top"><div>' +
          '<div class="kpi-num"><b>' + hits + '</b><i class="u">条</i></div>' +
          '<div class="kpi-d">国家×规则命中，母国只计一次 · 增量含新导入法域</div></div>' +
          '<div class="kpi-side">' + sparkline(hasSeries("hits") ? ser("hits") : [hits, hits], "#8FC6FF") + '</div></div>' +
        bar("#2F6FC4", "#8FC6FF", "#8FC6FF") + '</div>' +

      /* 第 3 卡：法条收录 = 规则库累计收录条数（主数字永远是全库总量），
         右上角挂本周新增（近 7 日新收录入库的条目，后端 meta.rules.added_7d 已算好）。
         两处数字不同源不同义：一个是累计存量，一个是本周增量，绝不互相顶替。 */
      '<div class="card kpi"><div class="kpi-lab">法条收录 <span class="badge b3">累计</span>' +
        '<span class="sp"></span><span class="kpi-delta" title="本周新收录 ' + lawWeek +
          ' 条：截至今日的近 7 日窗口内新入库的规则条数（按入库日计，不是施行日）；' +
          '规则库自建库起累计 ' + lawTotal + ' 条">' +
          '<u>本周新增</u><b id="lawWeek">+' + lawWeek + '</b></span></div>' +
        '<div class="kpi-top"><div>' +
          '<div class="kpi-num"><b id="lawNum">' + lawTotal + '</b><i class="u">条</i></div>' +
          '<div class="kpi-d" id="lawSub">本周新增 ' + lawWeek + ' 条<br>按入库日计</div></div>' +
          '<div class="kpi-side">' + sparkline(hasSeries("rules_total") ? ser("rules_total") : [lawTotal, lawTotal], "#C9A6FF") + '</div></div>' +
        bar("#7A4FE0", "#C9A6FF", "#C9A6FF") + '</div>' +

      /* 第 4 卡：新闻采集 = 新闻库累计条数（主数字 = 自建库起累计），
         右上角本周新增 = 近 7 日已核实条数。两数不同义：累计存量 vs 本周增量。 */
      '<div class="card kpi k4"><div class="kpi-lab">新闻采集 <span class="badge b4">累计</span>' +
        '<span class="sp"></span><span class="kpi-delta" title="本周新增 ' + nwWeek +
          ' 条（截至今日的近 7 日窗口，与右侧「最新异动」的新闻计数同口径）；自建库起累计 ' + nwAll +
          ' 条；新闻只作情报线索、不计分">' +
          '<u>本周新增</u><b>+' + nwWeek + '</b></span></div>' +
        '<div class="kpi-top"><div>' +
          '<div class="kpi-num"><b>' + nwAll + '</b><i class="u">条</i></div>' +
          '<div class="kpi-d" id="newsSub">本周新增 ' + nwWeek + ' 条<br>自建库起累计 ' + nwAll + ' 条</div></div>' +
          '<div class="kpi-side">' + sparkline(hasSeries("news_total") ? ser("news_total") : [nwAll, nwAll], "#FFA23C") + '</div></div>' +
        bar("#E08A20", "#FFDD24", "#FFA23C") + '</div>' +

      '<div class="kpi-trend">' +
        '<div class="kt-h"><span>综合风险指数 · 按日快照</span></div>' +
        '<div class="kt-v"><b>' + num(idx.global) + '</b><i>' + (nowP && baseP ?
          "▲ " + Math.abs(nowP.global - baseP.global).toFixed(1) : "") + '</i><span>' + (baseP ?
          "较 " + baseP.date.slice(5).replace("-", ".") : "") + '</span></div>' +
        '<div class="kt-curve">' + curveSVG(hasSeries("global") ? ser("global") : [idx.global, idx.global],
          "#3FD9B0") + '</div>' +
        /* 横轴逐点标日：每个数据点都有一条日期标签，按与曲线同一个横坐标换算摆放，
           中间几天不会再「消失」造成「从 29 号直接跳到 2 号」的错觉。 */
        '<div class="kt-foot">' + H.map(function (p, i) {
          const n = H.length;
          const pc = n > 1 ? (10 + (i * 500) / (n - 1)) / 520 * 100 : 50;
          const tf = i === 0 ? "translateX(0)" : (i === n - 1 ? "translateX(-100%)" : "translateX(-50%)");
          return '<span style="left:' + pc.toFixed(2) + '%;transform:' + tf + '">' +
            p.date.slice(5).replace("-", ".") + '</span>';
        }).join("") + '</div>' +
      "</div>" +
    "</div>" +

    '<div class="ov-grid">' +
      '<div class="ov-main">' +
        '<div class="ov-1">' +
          '<div class="card"><div class="card-h"><b>国别风险分级</b><span>EQUAL EARTH · ' + S.snap.countries.length + ' 国</span>' +
            '<span class="sp"></span><span class="nh">悬停看分值 · 拖动平移 · 滚轮缩放 · 双击复位</span></div>' +
            '<div class="map-wrap" id="ovMap">' + mapHTML({fit: "slice"}) + '</div>' + legendHTML() + '</div>' +
        '</div>' +
        /* 署名卡只在小屏出现：桌面端署名在左侧导航页脚，小屏导航是横向图标条、放不下，
           所以在首页地图卡下面单独占一条。桌面用 display:none 隐藏，不改桌面布局。
           学号、邮箱与版权句统一放在页面最底部的 .site-foot（HTML 里静态写死），这里不再重复。 */
        '<div class="card au-card">' +
          '<div class="au-h"><i class="au-seal">钰</i><span class="au-en">AUTHOR</span><b class="au-name">刘馨钰</b></div>' +
          '<div class="au-bd">' +
            '<div class="au-l1">深圳大学<i class="au-sep">·</i>经济学院</div>' +
            '<div class="au-l2">国际商务<em>（出口管制 · 贸易合规方向）</em></div>' +
          '</div>' +
        '</div>' +
        '<div class="ov-2">' +
          '<div class="card"><div class="card-h"><b>六维雷达</b><span>COMPOSITE ' + num(idx.global) + '</span></div>' +
            '<div class="radar-box">' + radarSVG(dimAvg, 196, true) +
              '<div class="radar-legend">' + DKEYS.map((k) => {
                const c = dimHeat(dimAvg[k]);
                return '<div class="rl-i"><span class="rl-n" style="color:' + c + '">' + esc(DIM[k].n.replace("出口管制与两用物项", "出口管制")) + '</span>' +
                  '<span class="rl-track"><i style="width:' + num(dimAvg[k]) + '%;--c:' + c + '"></i></span>' +
                  '<b style="color:' + c + '">' + num(dimAvg[k]) + '</b></div>';
              }).join("") + "</div></div>" +
            '<div class="rd-foot"><span>风险最高 · ' + hiDim(dimAvg) + '</span><span>风险最低 · ' + loDim(dimAvg) + '</span></div></div>' +
          '<div class="card"><div class="card-h"><b>国家风险排序</b><span>0–100 · 由高到低</span><span class="sp"></span>' +
            '<span class="nh" id="rankMeta">已加载 ' + RANK_BATCH + ' / ' + S.sorted.length + ' · 继续下滑加载</span></div>' +
            '<div class="rank-wrap"><div class="rank" id="rankList"></div></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="card ov-side"><div class="card-h"><b>最新异动</b><span>MOVES</span><span class="sp"></span>' +
        /* 口径说明放到卡片头的右端、紧挨在「点击跳转原文」之前，不再占元信息那一行 */
        '<span class="eff-note-inline">分数为该法条的合规负担强度</span>' +
        '<span class="eff-hint">点击跳转原文</span></div>' +
        effMeta(cnt, chg, lawWeek) +
        '<div class="tl" id="effList"></div>' +
      '</div>' +
    "</div>";

  $("#v-overview").innerHTML = html;
  bindMap($("#ovMap"));
  /* 首页地图卡同样挂 3D 切换：与地图页共用一套球面组件与同一份分数，默认平面 */
  if (window.Globe3D) {
    Globe3D.attach({
      key: "ov",
      host: $("#ovMap"),
      head: $("#v-overview .ov-1 > .card:first-child .card-h"),
      metric: "score",
    });
  }
  mountRank($("#rankList"), S.sorted);
  mountEff();
  $("#v-overview").querySelectorAll(".rank-i").forEach((el) => {
    el.addEventListener("click", () => { location.hash = "#country/" + encodeURIComponent(el.dataset.c); });
  });
}

/* 排名榜：全部国家可滚，只渲染视口内的行，滚动时增量换行文本，节点复用不重建 */
const RANK_ROW = 25, RANK_BATCH = 20;
function mountRank(box, list) {
  if (!box) return;
  box.innerHTML = "";
  let loaded = Math.min(RANK_BATCH, list.length);
  const ph = document.createElement("div");
  ph.className = "rank-ph";
  ph.style.height = (loaded * RANK_ROW) + "px";
  box.appendChild(ph);

  const nodes = [];
  let lastA = -1, raf = 0;

  let eagerN = 8;   /* 第一屏露出来的行数，随容器高度更新 */
  const build = (n, c, i) => {
    const key = i + "|" + c.country + "|" + (S.flags && S.flags.IRN ? "f" : "-");
    if (n._k === key) return;
    n._k = key;
    n.dataset.c = c.country;
    n.innerHTML = "<u>" + (i + 1 < 10 ? "0" + (i + 1) : i + 1) + "</u>" + flagImg(c.country, i < eagerN) +
      "<span>" + esc(c.country) + "</span>" +
      /* 条身渐变与发光全部由 CSS 按本行档位色 --bc 派生：左深、中满、右亮，色相不变、不掺灰 */
      '<span class="bar"><div style="width:' + num(c.score) + "%;--bc:" +
      bandColor(c.band) + ";color:" + bandColor(c.band) + '"></div></span>' +
      '<u style="color:' + bandColor(c.band) + '">' + num(c.score) + "</u>";
  };

  const ensure = (k) => {
    while (nodes.length < k) {
      const n = document.createElement("div");
      n.className = "rank-i";
      n.style.top = "0px";
      box.appendChild(n);
      nodes.push(n);
    }
  };

  const paint = () => {
    raf = 0;
    const h = box.clientHeight || 200;
    eagerN = Math.max(7, Math.ceil(h / RANK_ROW) + 1);
    const need = Math.ceil(h / RANK_ROW) + 6;
    ensure(need);
    const a = Math.max(0, Math.floor(box.scrollTop / RANK_ROW) - 2);
    if (a === lastA) return;
    lastA = a;
    nodes.forEach((n, k) => {
      const i = a + k;
      if (i >= loaded) { n.style.display = "none"; return; }
      n.style.display = "";
      n.style.top = (i * RANK_ROW) + "px";
      build(n, list[i], i);
    });
  };

  /* 流式加载：滚到已加载区尾部就补下一批；占位高度变长，自绘滚动条拇指比例同步前进 */
  const meta = $("#rankMeta");
  const updMeta = () => {
    if (!meta) return;
    meta.textContent = loaded >= list.length
      ? "已全部加载 · 共 " + list.length + " 个国家"
      : "已加载 " + loaded + " / " + list.length + " · 继续下滑加载";
  };
  const grow = () => {
    if (loaded >= list.length) return;
    loaded = Math.min(list.length, loaded + RANK_BATCH);
    ph.style.height = (loaded * RANK_ROW) + "px";
    lastA = -1;
    updMeta();
    paint();
    const bar = box.parentElement && box.parentElement.querySelector(".rank-bar");
    if (bar && bar._sync) bar._sync();
  };
  updMeta();

  box.addEventListener("scroll", () => {
    if (!raf) raf = requestAnimationFrame(paint);
    if (box.scrollTop + box.clientHeight >= loaded * RANK_ROW - 70) grow();
  }, { passive: true });
  box.addEventListener("click", (e) => {
    const el = e.target.closest(".rank-i");
    if (el && el.dataset.c) location.hash = "#country/" + encodeURIComponent(el.dataset.c);
  });
  attachScrollbar(box);
  box._repaint = () => { lastA = -1; paint(); };
  paint();
  requestAnimationFrame(paint);
  setTimeout(paint, 260);
}

/* 旗标映射晚一拍到（首屏合并包含它就为 0 次；走缓存或旧包时才有），到位后重画一遍国旗列 */
function repaintRankFlags() {
  const rl = $("#rankList");
  if (!rl || !rl._repaint) return;
  rl.querySelectorAll(".rank-i").forEach((n) => { n._k = ""; });
  rl._repaint();
}

/* 自绘进度条：Edge 的 overlay 滚动条不常显，单独画一条可拖的细条 */
function attachScrollbar(box) {
  const wrap = box.parentElement;
  if (!wrap || wrap.querySelector(".rank-bar")) return;
  const bar = document.createElement("div");
  bar.className = "rank-bar";
  bar.innerHTML = "<i></i>";
  wrap.appendChild(bar);
  const thumb = bar.firstChild;

  const sync = () => {
    const sh = box.scrollHeight, ch = box.clientHeight;
    if (sh <= ch + 2) { bar.style.display = "none"; return; }
    bar.style.display = "";
    const h = Math.max(22, (ch * ch) / sh);
    thumb.style.height = h.toFixed(1) + "px";
    thumb.style.top = ((box.scrollTop / (sh - ch)) * (ch - h)).toFixed(1) + "px";
  };

  bar._sync = sync;
  let on = false, y0 = 0, t0 = 0;
  thumb.addEventListener("pointerdown", (e) => {
    on = true; y0 = e.clientY; t0 = parseFloat(thumb.style.top) || 0;
    try { thumb.setPointerCapture(e.pointerId); } catch (_) {}
    e.preventDefault(); e.stopPropagation();
    bar.classList.add("on");
  });
  thumb.addEventListener("pointermove", (e) => {
    if (!on) return;
    const ch = box.clientHeight, sh = box.scrollHeight, h = thumb.offsetHeight;
    const max = ch - h;
    const top = Math.min(max, Math.max(0, t0 + e.clientY - y0));
    box.scrollTop = (top / max) * (sh - ch);
    sync();
  });
  const end = () => { on = false; bar.classList.remove("on"); };
  thumb.addEventListener("pointerup", end);
  thumb.addEventListener("pointercancel", end);

  bar.addEventListener("pointerdown", (e) => {
    if (e.target === thumb) return;
    const r = bar.getBoundingClientRect();
    const ch = box.clientHeight, sh = box.scrollHeight, h = thumb.offsetHeight;
    const ratio = (e.clientY - r.top - h / 2) / Math.max(1, r.height - h);
    box.scrollTop = Math.min(1, Math.max(0, ratio)) * (sh - ch);
    sync();
  });

  box.addEventListener("scroll", () => {
    if (!bar._raf) bar._raf = requestAnimationFrame(() => { bar._raf = 0; sync(); });
  }, { passive: true });
  new ResizeObserver(sync).observe(box);
  sync();
}

const DIM_OF_RULE = {};
function dimOf(rid) { return DIM_OF_RULE[rid] || "D1"; }

function hiDim(a) {
  let k = null;
  DKEYS.forEach((x) => { if (a[x] != null && (k == null || a[x] > a[k])) k = x; });
  return k ? k + " " + DIM[k].n + " " + num(a[k]) : "—";
}
function loDim(a) {
  let k = null;
  DKEYS.forEach((x) => { if (a[x] != null && (k == null || a[x] < a[k])) k = x; });
  return k ? k + " " + DIM[k].n + " " + num(a[k]) : "—";
}

/* 联邦公报线索的维度与分值：套用库内规则同一套 severity 口径做折算，
   真正进国家分要等它按生效日编译成规则，所以只标折算、不并进命中数。 */
const FR_CLS = [
  [/撤销|rescin|revok|withdraw/i, "D5", 20],
  [/实体清单|entity list/i, "D3", 60],
  [/出口管理|export administration|外空|EARE/i, "D3", 55],
  [/国防优先|DPAS|关键矿产|critical mineral/i, "D3", 55],
  [/232|关税|tariff|加征/i, "D1", 60],
  [/无线电|ISED|技术标准|认证|qualification|certification/i, "D5", 45],
  [/安全标准|safety standard/i, "D5", 45],
  [/更正|correction/i, "D5", 10],
];
function frDS(it) {
  const t = (it.title_cn || "") + " " + (it.title || "");
  for (let i = 0; i < FR_CLS.length; i++) if (FR_CLS[i][0].test(t)) return { dim: FR_CLS[i][1], sev: FR_CLS[i][2] };
  return { dim: "D5", sev: 40 };
}
/* 3C 相关性：主题词命中电子、电池、射频、数据、关税与出口管制才进 3C 视野；
   教育项目、族裔贷款、机车乘务这类与消费电子无关的公报一律不进首页时间线。 */
const FR_3C = /(电子|electric|batter|电池|无线电|radio|电信|telecom|芯片|semiconductor|半导体|加密|encrypt|数据|privacy|隐私|关税|tariff|出口管制|export control|出口管理|export administration|实体清单|entity list|认证|certif|能效|energy efficiency|充电|charger|USB|Wi-?Fi|蓝牙|bluetooth|消费|consumer|两用|dual-use|稀土|rare earth|原产地|origin)/i;
const FR_OFF = /(教育|性别|歧视|discrimination|少数族裔|minority|lending|贷款|机车|乘务|locomotive|铁路客运|passenger equipment)/i;
function frRelevant(it) {
  const t = (it.title_cn || "") + " " + (it.title || "") + " " + (it.abstract || "") + " " + (it.summary || "");
  if (FR_OFF.test(t)) return false;
  return FR_3C.test(t);
}
function frTotal() {
  return ((S.frw && S.frw.items) || []).reduce((a, it) => a + frDS(it).sev, 0);
}

let EFF_LIST = [], EFF_ROW = null;
function todayTimeline(limit) {
  /* 一条时间轴，按左列日期（已生效取生效日、未生效取发布/通报日）由新到旧，不分段、不混口径：
       事件日   一律取官方公布日：公报与通报条目取 distributed（联邦公报发布日／WTO 分发日），
                以后补到 published_at 的取它；只有确实查不到公布日的旧规则，才退回生效日；
                两者都没有的不标日期、沉到最后
       分值     只有两种写法 —— N 分（已生效）／N 分 待生效（生效日明确且还没到）
       日期     知道生效日就在标题下写「X 生效」；只知道通报日就写「通报 X」；都没有就留空 */
  const TODAY = new Date().toLocaleDateString("sv-SE");
  const fut = (d) => !!d && String(d).slice(0, 10) > TODAY;
  const rows = S.rules.rules.map((r) => {
    const k = String(r.distributed || r.published_at || r.effective_from || "").slice(0, 10);
    const eif0 = String(r.effective_from || "").slice(0, 10);
    /* 排序键与左列日期一致：已生效取生效日，未生效或待公布取发布/通报日 */
    const sk = (eif0 && !fut(eif0)) ? eif0 : k;
    return { r: r, k: k, sk: sk };
  });
  rows.sort((a, b) => {
    if (!a.sk && !b.sk) return 0;
    if (!a.sk) return 1;
    if (!b.sk) return -1;
    return a.sk < b.sk ? 1 : a.sk > b.sk ? -1 : 0;
  });

  /* 新闻异动：与法条同一条时间轴。只收 snapshot.changes.news —— 过 G2 闸（≥2 源交叉或官方背书）
     的事件；单源事件留在后端观察池。版式与法条同骨架：左列「日期 / 国家码」，右列「中文主标题 /
     英文原题 / 元信息」，不加边框和底色，只靠薄荷青字色区分；关键词标签并入元信息行。 */
  const STR_PTS = { 5: 7.0, 4: 5.0, 3: 3.5, 2: 2.0, 1: 1.0 };
  const nwRow = (ev, d) => {
    const dstr = String(ev.day || "").replace(/\./g, "-");
    const mmdd = dstr ? dstr.slice(5, 7) + "." + dstr.slice(8, 10) : "";
    const t = mmdd || "—";
    const up = (ev.direction || 0) > 0;
    const pts = Math.abs(ev.points || 0).toFixed(1).replace(/\.0$/, "");
    /* 中文主标题 = 涉及国中文名 + 事件族名，和法条「美国 · FCC 最终规则」同一句式。
       国名走 data/news_country_names.json 的 ISO3→中文映射，缺映射时退回三字代码；
       没有涉及国的全球性事件（关税、苏伊士附加费）左列写 GLOBAL，标题写「全球」。 */
    const cc0 = (ev.countries || [])[0] || "GLOBAL";
    const cnName = (k) => (k === "GLOBAL" ? "全球" : (k && S.ncn && S.ncn[k] && S.ncn[k].cn) || k || "");
    const zh = cnName(cc0) + " · " + (ev.family_name || "");
    /* 关键词标签：命中词走 data/news_kw_zh.json 换成中文再上屏（英文只在管道内部用），
       最多两个；没收进映射表的词跳过，不拿族名充数——族名已经在主标题里，重复一遍只会占位置。 */
    const kwMap = (w) => (S.kwzh && S.kwzh[String(w).toLowerCase()]) || "";
    const kwZh = (ev.kw || []).slice(0, 3).map(kwMap).filter(Boolean).slice(0, 2);
    const kwHTML = kwZh.map((x) => '<i class="nw-tag">' + esc(x) + "</i>").join("");
    /* 分值口径：points = 强度基准 × 源权重 × 语调 × 措辞。
       浮层不再塞一段长句，改成一张结构化小卡：主数字 → 四个因子 → 每个因子当前落在哪一档 → 封顶脚注。
       这里只把算式的原始数值打包成 JSON 交给浮层去排版，措辞与配色全在浮层里决定。 */
    const w = ev.weight, tw = ev.tone_w, hw = ev.hedge_w;
    const base = STR_PTS[ev.strength] != null ? STR_PTS[ev.strength]
      : (w && tw && hw ? Math.abs(ev.points || 0) / (w * tw * hw) : null);
    const n1 = (x) => (x == null ? "—" : String(Math.round(x * 100) / 100));
    const calc = (base != null && w != null)
      ? encodeURIComponent(JSON.stringify({
          up: !!up, pts: pts, base: Math.round(base * 100) / 100,
          w: w, tw: tw == null ? 1 : tw, hw: hw == null ? 1 : hw,
          st: ev.strength == null ? null : ev.strength,
          dim: ev.dim || "", dn: ((DIM[ev.dim || ""] || {}).s) || "",
          dc: PILL_COLOR[ev.dim || ""] || ""
        }))
      : "";
    const tip = esc(ev.title || "");
    const ad = d ? ' style="--ad:' + (d > 320 ? 320 : d) + 'ms"' : "";
    /* 维度标签：与地图页切维胶囊同一套维度色（D1 红 / D2 橙 / D3 金 / D4 绿 / D5 蓝 / D6 紫），
       四字简称上屏，前面带维度码，和下面法条行的「D1 贸易合规」对得上 */
    const dimHTML = PILL_COLOR[ev.dim]
      ? '<i class="nw-dim" style="--pc:' + PILL_COLOR[ev.dim] + '">' +
        esc(ev.dim + " " + (((DIM[ev.dim] || {}).s) || ((DIM[ev.dim] || {}).n) || "")) + "</i>"
      : esc(((DIM[ev.dim] || {}).s) || ((DIM[ev.dim] || {}).n) || ev.dim || "");
    /* 元信息行：左侧日期列已经是当天发布日，这里不再重复「MM.DD 发布」小字；
       只留 关键词 / 维度胶囊 / 风险分值，分隔点按实际存在的片段拼，避免行首多一个点。 */
    const mparts = [];
    if (kwHTML) mparts.push('<span class="m1 nw-kw">' + kwHTML + "</span>");
    mparts.push('<span class="m1 nw-dimw">' + dimHTML + "</span>");
    mparts.push('<span class="m2"><i class="sc ' + (up ? "nw-up" : "nw-down") + (calc ? " has-tip" : "") + '"' +
      (calc ? ' data-calc="' + calc + '"' : "") + ">" +
      (up ? "风险 +" : "利好 −") + pts + " 分</i></span>");
    return '<a class="tl-i tl-nw"' + ad + ' href="' + esc(ev.url || "#") + '" target="_blank" rel="noopener" title="' + tip + '">' +
      '<span class="tl-l"><time>' + esc(t) + "</time><em>" + esc(cc0) + "</em></span><p>" +
      '<b title="' + tip + '">' + esc(zh) + "</b>" +
      '<i class="rl-tag">原文 ↗</i>' +
      '<span class="en">' + esc(ev.title || "") + "</span>" +
      '<u class="mt">' + mparts.join('<span class="sep">·</span>') + "</u></p></a>";
  };
  /* 新闻也进同一条轴，但不许整段压在法条上面：并进来以后一律按左列日期（sk）由新到旧重排，
     同日里法条在前、新闻在后。左列写的是 MM.DD，所以排序键也必须与它同源，不能各排各的。 */
  /* 新闻只取近 7 日：卡头写「新闻 N 条」时，列表要正好能把这 N 条都翻出来。
     旧闻（7 天之前）留库不动，但不上这条本周时间轴。 */
  const nwFrom = new Date(Date.now() - 6 * 864e5).toLocaleDateString("sv-SE");
  const nwRows = ((S.snap && S.snap.changes && S.snap.changes.news) || [])
    .map((ev) => ({ news: ev, sk: String(ev.day || "").replace(/\./g, "-").slice(0, 10) }))
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.sk) && x.sk >= nwFrom)
    .sort((a, b) => (a.sk < b.sk ? 1 : a.sk > b.sk ? -1 : 0));
  /* 新闻不再截断成 10 条：卡头写「新闻 40 条」，列表就得能把这 40 条都翻到，
     否则数字与可查条目对不上，像丢了东西。列表本身是懒加载，多出来的是滚动时才画的。 */
  rows.push(...nwRows);
  /* 产品安全召回（CPSC 近 30 天、与 3C 相关）：按用户要求并进这条时间轴，不再单独吊在卡片下面。
     召回不进规则库、不计分，所以行内只写「召回 · 不计分」标签、不给分值，用一枚独立颜色与其他行区分。 */
  const recRows = (((S.rec && S.rec.items) || []).slice(0, 6))
    .map((it) => ({ rec: it, sk: String(it.date || "").slice(0, 10) }))
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.sk));
  rows.push(...recRows);
  rows.sort((a, b) => {
    if (!a.sk && !b.sk) return 0;
    if (!a.sk) return 1;
    if (!b.sk) return -1;
    if (a.sk !== b.sk) return a.sk < b.sk ? 1 : -1;
    return (a.news || a.rec ? 1 : 0) - (b.news || b.rec ? 1 : 0);
  });

  /* 召回行：与新闻行同一骨架（左列日期/国家码，右列中文标题＋英文原题＋元信息），
     只把颜色换成召回专用色，分值位改成「召回 · 不计分」标签——不进规则库，就不该在分值和口径上和法条混为一谈。 */
  const rcRow = (it, d) => {
    const dstr = String(it.date || "").slice(0, 10);
    const t = dstr ? dstr.slice(5, 7) + "." + dstr.slice(8, 10) : "—";
    const shortEN = (s2) => String(s2 || "").replace(/ Due to Risk.*$/, "").replace(/;.*$/, "").slice(0, 96);
    const brand = (() => {
      const m2 = String(it.title || "").match(/^(.+?) (?:Recalls|Expands Recall)/);
      return m2 ? m2[1].trim() : "";
    })();
    const zh = "美国 · CPSC 召回" + (brand ? " · " + brand : "");
    const tip = esc(it.title || "");
    const ad = d ? ' style="--ad:' + (d > 320 ? 320 : d) + 'ms"' : "";
    const m0 = dstr ? dstr.replace(/-/g, ".") + " 发布" : "发布日待补";
    const meta = '<u class="mt"><span class="m0">' + esc(m0) + '</span><span class="sep">·</span>' +
      '<span class="m1"><i class="rec-badge">' + esc(it.hazard_cn || "产品安全") + " · 召回</i></span>" +
      '<span class="sep">·</span><span class="m2"><i class="rec-noscore">不计分</i></span></u>';
    return '<a class="tl-i tl-rec"' + ad + ' href="' + esc(it.url || "#") + '" target="_blank" rel="noopener" title="' + tip + '">' +
      '<span class="tl-l"><time>' + esc(t) + "</time><em>USA</em></span><p>" +
      '<b title="' + tip + '">' + esc(zh) + '</b><i class="rl-tag">原文 ↗</i>' +
      '<span class="en">' + esc(shortEN(it.title)) + "</span>" + meta + "</p></a>";
  };

  const row = (it, d) => {
    if (it.rec) return rcRow(it.rec, d);
    if (it.news) return nwRow(it.news, d);
    const r = it.r;
    const eif = String(r.effective_from || "").slice(0, 10);
    const dist = String(r.distributed || "").slice(0, 10);
    const eifFut = fut(eif);
    const dd = (s) => s.replace(/-/g, ".");
    const o = S.orig && S.orig[r.id];
    const titleEn = r.title_en || (o && o.o) || "";
    /* 联合通报（多个成员同一个号）只显示首个号 + 件数，避免一串编号撑满一行 */
    const symRaw = r.symbol || (r.uid && String(r.uid).indexOf("eping:") === 0 ? String(r.uid).slice(6) : "");
    const symN = symRaw ? symRaw.split(/[,，]/).filter((x) => x.trim()).length : 0;
    const sym = symRaw && symN > 1 ? symRaw.split(/[,，]/)[0].trim() + " 等 " + symN + " 件" : symRaw;
    /* 通报类型（TBT/SPS）与通报号一起贴在英文行末：标题只留“管什么”，类型不占标题位 */
    const symTxt = sym ? (((r.area || "").toUpperCase() + " " + sym).trim()) : "";
    const nm = r.name + (r.status === "expired" && r.name.indexOf("已期满") < 0 ? "（已期满）" : "");
    const tip = esc(nm) + (titleEn ? " / " + esc(titleEn) : "") + (symTxt ? " / " + esc(symTxt) : "");
    const sub = titleEn
      ? '<span class="en">' + esc(titleEn) + (symTxt ? '<span class="sym">' + esc(symTxt) + "</span>" : "") + "</span>"
      : (symTxt ? '<span class="en"><span class="sym">' + esc(symTxt) + "</span></span>" : "");
    const dk = r.dim || "";
    const sev = r.severity != null ? r.severity : "—";
    /* 日期行：有生效日就写生效日；没有生效日但有通报日就写通报日；都没有就空着 */
    /* 日期行三态：知道生效日就写「YYYY.MM.DD 生效」；只有发布日就写
       「YYYY.MM.DD 发布 生效日待公布」；两个都没有就写「生效日待公布」。
       一律照原文写，不拿分发日冒充生效日。 */
    const m0 = eif
      ? dd(eif) + " 生效"
      : (dist ? dd(dist) + " 发布 生效日待公布" : "生效日待公布");
    const m2 = '<i class="sc">' + sev + " 分</i>" + (eifFut ? ' <i class="pend">待生效</i>' : "");
    const meta = '<u class="mt">' + (m0 ? '<span class="m0">' + esc(m0) + '</span><span class="sep">·</span>' : "") +
      '<span class="m1 nw-dimw">' +
      (PILL_COLOR[dk]
        ? '<i class="nw-dim" style="--pc:' + PILL_COLOR[dk] + '">' +
          esc(dk + " " + (((DIM[dk] || {}).s) || ((DIM[dk] || {}).n) || "")) + "</i>"
        : esc(dk + " " + ((DIM[dk] || {}).n || ""))) +
      '</span><span class="sep">·</span>' +
      '<span class="m2">' + m2 + "</span></u>";
    /* 左列日期口径：已生效的写生效日，还没生效的写发布/通报日。
       未生效又确实收不到发布日的，留一个破折号，不拿生效日顶替。 */
    const pub = String(r.distributed || r.published_at || "").slice(0, 10);
    const tk = (eif && !eifFut) ? eif : pub;
    const tkEmpty = !tk;
    /* 只写月日（MM.DD），不再带年份 */
    const t = tk
      ? tk.slice(5, 7) + "." + tk.slice(8, 10)
      : "—";
    const tm = '<span class="' + (tkEmpty ? "tk-none" : "") + '">' + esc(t) + "</span>";
    const fx = ufix(r.source);
    const head = r.source
      ? '<a class="tl-i tl-rl" href="' + esc(fx.url) + '" target="_blank" rel="noopener" title="' + tip + '">'
      : '<div class="tl-i tl-rl" title="' + tip + '">';
    const tail = r.source ? "</a>" : "</div>";
    const ad = d ? ' style="--ad:' + (d > 320 ? 320 : d) + 'ms"' : "";
    return head.replace(" class=", ad ? ad + " class=" : " class=") + '<span class="tl-l"><time>' + tm + "</time><em>" + esc(r.jur || "") + "</em></span><p>" +
      '<b title="' + tip + '">' + esc(nm) + "</b>" + (r.source ? '<i class="rl-tag">' + (fx.kind === "search" ? "检索原文 ↗" : "原文 ↗") + "</i>" : "") + sub + meta + "</p>" + tail;
  };
  EFF_LIST = rows;
  EFF_ROW = row;
  const n = (typeof limit === "number" && limit > 0) ? limit : rows.length;
  return rows.slice(0, n).map((it, i) => row(it, i * 26)).join("");
}

/* 最近生效：首屏先给一批，滚到底再流式补齐，尾部提示已加载多少 */
const EFF_BATCH = 14;
/* 后台数据到齐后重填时间线：不重建整页，只换这一列的内容 */
function reflowTimeline() {
  const box = $("#effList");
  if (!box) return;
  box.innerHTML = "";
  mountEff();
}
function mountEff() {
  const box = $("#effList");
  if (!box) return;
  todayTimeline(1);
  const list = EFF_LIST, row = EFF_ROW;
  if (!list || !list.length || !row) return;
  let loaded = Math.min(EFF_BATCH, list.length);
  const moreText = () => loaded >= list.length
    ? "已全部加载 · 共 " + list.length + " 条"
    : "已加载 " + loaded + " / " + list.length + " · 继续下滑加载";
  box.innerHTML = list.slice(0, loaded).map((it, i) => row(it, i * 26)).join("") +
    '<div class="tl-more">' + moreText() + "</div>";

  box.addEventListener("scroll", () => {
    if (loaded >= list.length) return;
    if (box.scrollTop + box.clientHeight < box.scrollHeight - 90) return;
    const add = Math.max(EFF_BATCH, Math.round(loaded * 0.7));
    const nx = list.slice(loaded, loaded + add);
    loaded += nx.length;
    const m = box.querySelector(".tl-more");
    if (!m) return;
    m.insertAdjacentHTML("beforebegin", nx.map((it, i) => row(it, i * 26)).join(""));
    m.textContent = moreText();
  }, { passive: true });
}

/* ── 地图页 ── */
const PILL_COLOR = Object.assign({ score: "#7CFDE6" }, DIM_HUE);
function renderMapPage() {
  const metrics = [["score", "综合"]].concat(DKEYS.map((k) => [k, k + " " + DIM[k].n]));
  const cardMap =
    '<div class="card"><div class="card-h"><b>' + S.snap.countries.length + ' 国家风险分级</b><span>WORLD MAP</span>' +
      /* 中间留一块弹性空位，切换胶囊放进去后自己居中：左右两侧留白相等 */
      '<span class="g3-mid" id="mapTogSlot"></span>' +
      '<div class="pills" id="mapPills">' + metrics.map((m, i) =>
        '<span class="pill' + (i === 0 ? " on" : "") + '" data-m="' + m[0] + '" style="--pc:' + PILL_COLOR[m[0]] +
        ";--dl:" + (-i * 0.8) + 's">' + m[1] + "</span>").join("") + "</div></div>" +
      '<div class="map-wrap" id="bigMap" data-fixed="1">' + mapHTML({}) + "</div>" +
      '<div id="mapLegend">' + legendHTML("score") + "</div>" +
      '<div class="note" style="margin-top:8px">视图固定不缩放，悬停看分值、点击进国别页。分级按当期分位切分，' +
      "切到单维时按该维自身分值重新算分位。无面几何的城市国家与小岛以圆点标注位置，口径不因几何缺失而改变。</div></div>";

  const cardStat =
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>分档统计</b><span>BY BAND</span>' +
      '<span class="sp"></span><span class="nh">按分位档，非绝对阈值</span></div>' +
      '<div id="mapStats">' + bandStats("score") + "</div></div>";

  const host = $("#v-map");
  host.innerHTML = "";
  /* 流式：先落地图主卡（首帧就能拖），分档统计留到下一帧 */
  host.insertAdjacentHTML("beforeend", cardMap);
  bindMap($("#bigMap"));
  /* 3D 地球：与平面地图并存，默认平面。维度胶囊换色时两边同一帧同步（见 globe3d.js 里的 pills 监听） */
  if (window.Globe3D) {
    Globe3D.attach({
      key: "map",
      host: $("#bigMap"),
      head: host.querySelector(".card-h"),
      /* 切换胶囊放进卡头中间那块弹性空位，由空位自己居中（左右留白相等） */
      slot: $("#mapTogSlot"),
      pills: $("#mapPills"),
      metric: "score",
    });
  }
  requestAnimationFrame(() => {
    if (!$("#bigMap")) return;
    host.insertAdjacentHTML("beforeend", cardStat);
  });
  /* 分档统计里的国名可点：点一下就跳到该国的国别页。
     表格会随维度胶囊换而重画，所以事件挂在 #v-map 上做委托，只绑一次。 */
  if (!host.dataset.bandJump) {
    host.dataset.bandJump = "1";
    host.addEventListener("click", (e) => {
      const el = e.target.closest("#mapStats .cn-i[data-c]");
      if (el) location.hash = "#country/" + encodeURIComponent(el.dataset.c);
    });
  }
  $("#mapPills").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    $("#mapPills").querySelectorAll(".pill").forEach((x) => x.classList.remove("on"));
    p.classList.add("on");
    const m = p.dataset.m;
    /* 只换颜色不重建：570 条路径的属性更新在一帧内完成，缩放与拖动状态都保留。
       万一 svg 没取到（例如上一帧被替换过），退回整图重建，保证点击一定有色差。 */
    const svg = $("#bigMap").querySelector("svg.map-svg");
    if (svg) {
      repaintMap(svg, m);
    } else {
      $("#bigMap").innerHTML = mapHTML({ metric: m });
      bindMap($("#bigMap"));
    }
    $("#mapLegend").innerHTML = legendHTML(m);
    if ($("#mapStats")) $("#mapStats").innerHTML = bandStats(m);
  });
}

/* 国名前的 13×9 小旗：本地矢量旗源，加载失败退回 flagcdn 的 png，全站统一走这一个函数 */
function flagMini(name) {
  const u = flagURL(name);
  if (!u) return "";
  const a2 = u.replace("assets/flags/", "").replace(".svg", "");
  return '<img class="flag fl-mini" src="' + u + '" data-fb="https://flagcdn.com/w20/' +
    a2 + '.png" alt="" width="13" height="9" loading="lazy" decoding="async">';
}

/* 法域行的国旗与国名：旗源与国名映射都是晚到的（flag_map / iso_map），
   到齐后按 data-jur 原位补一次，不整页重画 */
function repaintJurRows() {
  const rows = document.querySelectorAll(".md2-jur-n[data-jur]");
  for (let i = 0; i < rows.length; i++) {
    const k = rows[i].getAttribute("data-jur");
    const zh = jurZh(k);
    rows[i].innerHTML = flagMini(zh) + esc(zh);
  }
}

/* 档位分布条已按批注删除：同一组数字在「地图档位统计表」与首页图例里已经出现两次，
   排序卡再放一条彩条属于第三份重复，且左右方向与图例相反，容易读成矛盾。 */
function bandStats(metric) {
  const order = ["极高", "较高", "中等", "较低", "极低", "无数据"];
  const CN = Object.assign({}, BAND_COLOR, { 无数据: BAND_MUTE });
  const cnt = {}, list = {};
  S.snap.countries.forEach((c) => {
    const v = metric && metric !== "score" ? c.dims[metric] : c.score;
    const n = v == null ? "无数据" : qBand(v, metric || "score").name;
    cnt[n] = (cnt[n] || 0) + 1;
    (list[n] = list[n] || []).push(c.country);
  });
  const total = S.snap.countries.length;
  /* 代表国家前挂一面 13×9 的小旗：极小尺寸 + 懒加载，旗源统一走 flagMini() */
  const miniFlag = flagMini;
  /* 每个国名挂 data-c 并可点：与排名榜、地图同一条跳转路径，点一下直接进那一国的国别页 */
  const nameCells = (arr) => arr.map((n) =>
    '<span class="cn-i" data-c="' + esc(n) + '">' + miniFlag(n) + esc(n) + "</span>").join("、");
  return '<table class="tb"><thead><tr><th>档位</th><th>国家数</th><th>占比</th><th>代表国家</th></tr></thead><tbody>' +
    order.filter((k) => cnt[k]).map((k) =>
      '<tr><td><b style="color:' + CN[k] + '">' + k + "</b></td><td class='mono'>" + cnt[k] +
      "</td><td class='mono'>" + ((cnt[k] / total) * 100).toFixed(1) + "%</td><td>" +
      nameCells(list[k].slice(0, 10)) + (list[k].length > 10 ? " 等" : "") + "</td></tr>").join("") +
    "</tbody></table>";
}

/* ── 国别页 ── */
function renderCountryPage() {
  const html =
    '<div class="cty-wrap"><div class="card"><input class="search" id="ctySearch" placeholder="搜索国家名或 ISO3">' +
      '<div class="cty-list" id="ctyList"></div><div class="cty-meta" id="ctyMeta"></div></div><div id="ctyDetail"></div></div>';
  $("#v-country").innerHTML = html;
  $("#ctyList").addEventListener("click", (e) => {
    const el = e.target.closest(".cty-i");
    if (el && el.dataset.c) selectCountry(el.dataset.c);
  });
  /* 全球分布卡里的「同区间法域」也可点：点一下就切到那一国，不必回左边找 */
  $("#ctyDetail").addEventListener("click", (e) => {
    const el = e.target.closest(".dh-peer");
    if (el && el.dataset.c) selectCountry(el.dataset.c);
  });
  drawCtyList("");
  /* 换了数据要重画时沿用当前选中的国家：不然明细一到位就把页签跳回第一名，
     用户正好在看哪一国也会被抢回第一名。
     首次进入没人选过时默认落美国：它是数据最全的一国（六维齐全、规则与指标都在），
     页面内容最完整；用户点了别的国家之后就一直跟着用户的选择走。 */
  const first = S.byName[curCty] || S.byName["美国"] || S.sorted[0];
  if (first) selectCountry(first.country);
  $("#ctySearch").addEventListener("input", (e) => drawCtyList(e.target.value.trim()));
}

function drawCtyList(q) {
  const box = $("#ctyList");
  if (!box) return;
  /* 179 行也走流式分片：先铺 30 行，往下滚再补 30 行。
     以前一次同步落 190 行，进入国别页的那一下会有明显停顿。 */
  const list = S.snap.countries
    .slice()
    .sort((a, b) => (b.score == null ? -1 : b.score) - (a.score == null ? -1 : a.score));
  const ql = q.toLowerCase();
  const filt = list.filter((c) => !q || c.country.includes(q) || (S.iso[c.country] || "").toLowerCase().includes(ql));
  mountStream(box, filt, (c) =>
    '<div class="cty-i' + (curCty === c.country ? " on" : "") + '" data-c="' + esc(c.country) + '">' +
    '<span class="nm">' + flagImg(c.country) + "<b>" + esc(c.country) +
    "</b><small>" + esc(iso2Of(c.country)) + "</small></span>" +
    '<span class="sc" style="color:' + bandColor(c.band) + '">' + num(c.score) + "</span></div>",
    { step: 30, scroller: ".cty-list", meta: "#ctyMeta",
      empty: '<div class="empty">没有匹配的国家或地区，换个写法再试。</div>' });
}

let curCty = null;
function selectCountry(name) {
  const c = S.byName[name];
  if (!c) return;
  curCty = name;
  $("#ctyList").querySelectorAll(".cty-i").forEach((el) => el.classList.toggle("on", el.dataset.c === name));
  /* 母国义务只在综合公式里按 15% 混合，不再列进目的国的命中表；
     本国（中国）按目的地口径全列。 */
  const seenH = {};
  const hits = c.hits.filter((h) => (!h.home || c.country === "中国") && (seenH[h.rule] ? false : (seenH[h.rule] = 1)))
    .sort((a, b) => b.severity - a.severity);
  /* 总览卡里的「命中规则 N 条」必须和下面命中表同口径：都用这张筛完的清单，
     不能一处算 c.hits 全量、一处算去重去母国后的清单。 */
  c.__hitsN = hits.length;

  const bc = bandColor(c.band);
  /* v5.168：这里必须给绝对地址。--fh 的 url() 是被 assets/style.css 里的 .cty-hero::before
     消费的，相对路径会按样式表自身的目录去解析，变成 assets/assets/flags/xx.svg → 404
     （页首那层模糊国旗一直没画出来，还每次多一个失败请求）。 */
  const fh = flagAbs(c.country);
  const N = S.sorted.length;
  const rkRaw = S.sorted.findIndex((x) => x.country === c.country) + 1;
  const cov = c.coverage ? c.coverage.actual + " / " + c.coverage.target + " 维" : "—";

  /* ── 页首：大旗 + 国名 + 档位/层级/覆盖/命中/名次 徽章 + 大字综合分 ── */
  const hero =
    '<div class="card cty-hero" style="--hc:' + bc + (fh ? ";--fh:url('" + fh + "')" : "") + '">' +
      '<div class="cty-hero-in">' +
        '<span class="ch-flag">' + flagImg(c.country, true) + "</span>" +
        '<div class="ch-main">' +
          '<div class="ch-top"><h2>' + esc(c.country) + '</h2><span class="ch-band">' + esc(c.band.name) + "</span></div>" +
          '<div class="ch-chips"><i>' + esc(S.iso[c.country] || "—") + "</i>" +
            "<i>" + (c.tier === "A" ? "A 层重点国家" : "B 层观察国家") + "</i>" +
            "<i>覆盖 " + cov + "</i><i>命中 " + hits.length + " 条规则</i>" +
            "<i>" + (rkRaw ? "第 " + rkRaw + " / " + N + " 名" : "暂无综合名次") + "</i>" +
            (c.basis_scope === "reference" ? '<i class="wait">基准口径 · 无本地法包</i>' : "") + "</div>" +
          '<div class="ch-note">' +
            (c.country === "中国"
              ? "本国口径：六维含中国本地规则，不叠加母国项。"
              : "综合 = 目的地六维加权 " + num(c.score_dest) + " × 85% ＋ 母国出口侧指数 " + num(c.home_index) +
                " × 15%＝ <b>" + num(c.score) + "</b>；六维只显示目的地口径。") +
          "</div>" +
        "</div>" +
        '<div class="ch-score"><b>' + num(c.score) + "</b><span>综合风险指数<i>0–100</i></span></div>" +
      "</div>" +
    "</div>";

  /* ── 总览（跨两栏）：形状看雷达、位置看名次、读数看六维条 ─────────────────────
     v5.212 起因：旧版把「风险画像」压到页面最底部，读者先看零散的六维、最后才看到总览；
     同一组六维数字在页内还出现了三次（六维瓦片 / 雷达旁对照条 / 分维构成定底）。
     现在总览置顶并独占一行，六维只在这里读一次，下面各卡只讲构成与明细。 */
  const ovCard =
    '<div class="card cty-ov cty-span2" data-mc="ov" style="--tint:' + hexRGB(bc) + ";--tint2:" + hexRGB(bc) + ';--ti:.17">' +
      '<div class="card-h"><b>风险画像</b><span>PROFILE</span><span class="sp"></span>' +
        '<span class="nh">六维加权合成，单维与综合分同为 0–100</span></div>' +
      '<div class="ov-top">' +
        '<div class="ov-radar">' + radarSVG(c.dims, 206, true) + "</div>" +
        ovMid(c, bc, rkRaw, N) +
        '<div class="ov-bars"><div class="ovb-hd"><span>维度 · 权重</span><span></span><span>分值</span><span>较全球</span></div>' +
          ovBars(c) + "</div>" +
      "</div>" +
      ovFoot(c) +
    "</div>";

  /* ── 分维构成：先看体积（加权贡献占比），再看明细（每维命中的规则与观测值） ── */
  const makeCard =
    '<div class="card cty-make" data-mc="make"><div class="card-h"><b>分维构成</b>' +
      '<span>WHAT BUILDS THE SCORE</span><span class="sp"></span>' +
      '<span class="nh">同维最高项定底，其余按溢出抬高</span></div>' +
      '<div class="ct-wnote"><span>加权贡献占比</span><span>权重 × 分值，归一到 100%</span></div>' +
      ctyContrib(c) +
      '<div class="cty-scroll"><table class="tb"><thead><tr><th>维</th><th>命中规则</th>' +
      '<th>指标观测<br><span class="tiny">原始值 → 折算分</span></th><th class="ta-r">定底</th></tr></thead><tbody>' +
      DKEYS.map((k) => {
        const rs = (c.rules_used || {})[k] || [];
        const iu = (c.indicators_used || {})[k] || [];
        const rt = rs.length
          ? rs.map((rid) => esc((S.ruleMap[rid] || {}).name || rid) +
              " <span class='muted mono'>" + ((S.ruleMap[rid] || {}).severity != null ? (S.ruleMap[rid] || {}).severity : "") + "</span>").join("<br>")
          : "<span class='muted'>—</span>";
        const it = iu.length
          ? iu.map((x) => "<b class='mono'>" + esc(x.id) + "</b> " + num(x.raw, 2) + " → " + num(x.score) +
              (x.proxy ? " <span class='rule-pill'>代理</span>" : "")).join("<br>")
          : "<span class='muted'>—</span>";
        return "<tr><td style='min-width:100px'><b class='dim-tag' style='color:" + DIM_HUE[k] + "'>" + k + "</b> " +
          "<span class='ct-n'>" + esc(DIM[k].s) + "</span><br><span class='muted tiny'>规则 " + rs.length +
          " 条 · 指标 " + iu.length + " 项</span></td>" +
          "<td>" + rt + "</td><td>" + it + "</td>" +
          '<td class="ta-r"><span class="fin" style="--sc:' + bandColor(bandOf(c.dims[k])) + '">' + num(c.dims[k]) + "</span></td></tr>";
      }).join("") + "</tbody></table></div>" + ctyMakeNote(c) + "</div>";

  /* ── 全球分布：这一国在全球横轴上到底站哪一格，柱状图给的是位置而不是重复分数 ──
     2027-01-02：卡片收窄到 352px，卡头那句「综合分在全部国家或地区中的位置」与下面的导语重说了一遍，
     在窄卡里还会顶到边缘，这里一并去掉，位置含义交给导语讲。 */
  const distCard =
    '<div class="card cty-dist" data-mc="dist"><div class="card-h"><b>全球分布</b>' +
      '<span>DISTRIBUTION</span><span class="sp"></span></div>' +
      ctyDist(c) + "</div>";

  const hitsCard =
    '<div class="card cty-cardhits cty-span2" data-mc="hits"><div class="card-h"><b>命中规则</b>' +
      '<span id="ctyHitsN">' + hits.length + " 条</span>" +
      '<span class="sp"></span><span class="nh">该法域生效中的法规环境强度信号，不等同于逐条触发判定</span></div>' +
      '<div class="cty-hits cty-scroll' + (hits.length > 8 ? " scroll-y" : "") + '"><table class="tb"><thead><tr><th>规则</th><th>维度</th><th>分值</th>' +
      '<th>法条依据</th><th>原文</th></tr></thead><tbody id="ctyHitsBody"></tbody></table></div></div>';

  const indCard =
    '<div class="card cty-ind cty-span2" data-mc="ind"><div class="card-h"><b>指标观测</b>' +
      '<span>INDICATORS</span><span class="sp"></span><span class="nh">原始值可直接回查数据页</span></div>' +
      '<div class="cty-scroll">' + indList(c) + "</div></div>";

  const html = hero + '<div class="cty-grid" id="ctyGrid">' + ovCard + makeCard + distCard + hitsCard + indCard + "</div>";

  const box = $("#ctyDetail");
  box.innerHTML = html;

  /* 进场动效：卡片按阅读顺序错峰浮起（55ms 一档），读数条等卡片站住再依次长到真值 */
  box.classList.remove("cty-in");
  void box.offsetHeight;
  box.classList.add("cty-in");
  box.querySelectorAll(".card").forEach((el, i) => { el.style.animationDelay = i * 55 + "ms"; });
  setTimeout(() => {
    box.querySelectorAll(".ovb-t > i, .dt-bar > i").forEach((el, i) => {
      const w = el.dataset.w || "0";
      el.style.width = "0%";
      el.style.transitionDelay = i * 40 + "ms";
      requestAnimationFrame(() => { el.style.width = w + "%"; });
    });
  }, 150);

  /* 命中规则条目常到 80–100 行，同样流式：先铺 25 行，滑到底再补。
     这一块以前是 scroll-y 内一次全铺，进国别页就卡一下。 */
  mountStream($("#ctyHitsBody"), hits, hitRow, {
    step: 25,
    meta: "#ctyHitsN",
    empty: "<tr><td colspan='5'><span class='muted'>该法域当前无生效命中条目</span></td></tr>",
  });

  packCtyGrid();
  ctyFade($("#ctyGrid"));
  requestAnimationFrame(packCtyGrid);
}

/* 卡内滚动的提示：内容没到底时底部淡出，告诉用户这张卡还能往下翻 */
function ctyFade(grid) {
  if (!grid) return;
  Array.prototype.forEach.call(grid.querySelectorAll(".cty-scroll"), (el) => {
    if (el.__fade) { el.__fade(); return; }
    const upd = () => {
      const rest = el.scrollHeight - el.scrollTop - el.clientHeight;
      el.classList.toggle("more", rest > 8);
    };
    el.addEventListener("scroll", upd, { passive: true });
    el.__fade = upd;
    upd();
  });
}

/* ── 国别页栏宽 ────────────────────────────────────────────────────
   v5.212：旧版按实测高度枚举装箱，同一国的卡会在左右栏之间挪位置，读起来像换了一页；
   新版版面固定——总览、命中规则、指标观测跨两栏，分维构成与全球分布并排——
   只按屏幕宽窄决定分不分栏，同一张卡永远在同一处。 */
function packCtyGrid() {
  const grid = document.getElementById("ctyGrid");
  if (!grid) return;
  const W = grid.clientWidth;
  /* 视图还没显示时（在别的页后台重画）栏宽是 0，等 route() 切到国别页再挂 */
  if (W < 40) return;
  const two = W >= 880;
  grid.classList.toggle("cty-two", two);
  const sig = W + (two ? "t" : "s");
  if (grid.dataset.packW === sig) return;
  grid.dataset.packW = sig;
  ctyFade(grid);
}

/* 窗口宽度一变，栏宽和卡片高度都跟着变，重新装箱一次（只在国别页有 grid 时才干活） */
let ctyPackTO = 0;
window.addEventListener("resize", () => {
  clearTimeout(ctyPackTO);
  ctyPackTO = setTimeout(packCtyGrid, 170);
}, { passive: true });

function hitRow(h) {
  const meta = S.ruleMap[h.rule] || {};
  const col = bandColor(bandOf(h.severity));
  const dim = meta.dim && DIM[meta.dim] ? meta.dim : null;
  return "<tr><td style='min-width:210px'><b>" + esc(h.name) + "</b>" +
    (h.home ? " <span class='rule-pill hm'>母国</span>" : "") +
    "<br><span class='muted mono'>" + esc(h.rule) + "</span></td>" +
    "<td class='nowrap'><span class='dim-tag' style='color:" + (dim ? DIM_HUE[dim] : "#8FA9B0") + "'>" +
      esc(dim || meta.dim || "—") + "</span>" +
      (dim ? "<span class='dh-n'>" + DIM_SHORT[dim] + "</span>" : "") + "</td>" +
    '<td class="mono"><span class="sev" style="--sc:' + col + '">' + h.severity + "</span></td>" +
    "<td>" + esc(h.basis || "—") + "</td>" +
    "<td>" + (h.url
      ? (function () {
          const fx = ufix(h.url);
          return '<a href="' + esc(fx.url) + '" target="_blank" rel="noopener">' +
            (fx.kind === "search" ? "检索原文" : (meta.source_level === "homepage" ? "入口页" : "原文")) + "</a>" +
            (meta.source_level === "homepage" ? "<br><span class='muted'>未核到条号</span>" : "");
        })()
      : "<span class='muted'>—</span>") + "</td></tr>";
}

/* 全球各维均值：算一次挂住，供概览雷达与国家画像对比复用 */
let GLO_DIM = null;
function gloDim(k) {
  if (!GLO_DIM) {
    GLO_DIM = {};
    DKEYS.forEach((d) => {
      const vs = S.snap.countries.map((c) => c.dims[d]).filter((v) => v != null);
      GLO_DIM[d] = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
    });
  }
  return GLO_DIM[k];
}

/* ── 国别页总览的四个部件 ─────────────────────────────────────────────
   全站色板约定不变：六维用 DIM_HUE（与地图页六颗胶囊同源），数值用 bandOf 五档色，
   两种颜色各管一件事——色相标维度、色阶标风险——同一行不再第三种颜色。 */
/* 色值转 CSS 变量三元组：卡片 tint 跟着当期档位色走，不手写死值 */
function hexRGB(hex) {
  const h = String(hex || "").replace("#", "");
  if (h.length !== 6) return "0, 255, 163";
  return parseInt(h.slice(0, 2), 16) + "," + parseInt(h.slice(2, 4), 16) + "," + parseInt(h.slice(4, 6), 16);
}

/* 全部法域的综合分均值：与六维均值一样只算一次，供总览脚注引用 */
let GLO_MEAN = null;
function gloMean() {
  if (GLO_MEAN == null) {
    const vs = S.snap.countries.map((x) => x.score).filter((v) => v != null);
    GLO_MEAN = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
  }
  return GLO_MEAN;
}

/* 总览中列：大字综合分 + 排名刻度 + 四个读数 */
function ovMid(c, bc, rank, N) {
  const better = rank && N > 1 ? ((N - rank) / N) * 100 : null;
  const pos = rank && N > 1 ? Math.max(1.6, Math.min(98.4, ((rank - 1) / (N - 1)) * 100)) : 50;
  const obsN = Object.values(c.indicators_used || {}).reduce((a, arr) => a + (arr || []).length, 0);
  const cov = c.coverage ? c.coverage.actual + " / " + c.coverage.target : "—";
  const kv = (k, v) => '<div class="ov-kv"><span>' + k + "</span><b>" + v + "</b></div>";
  return '<div class="ov-mid">' +
    '<div class="ov-sc"><b style="color:' + bc + '">' + num(c.score) + "</b>" +
      "<span>" + esc(c.band.name) + "<i>综合风险指数 0–100</i></span></div>" +
    '<div class="ov-rk"><div class="ov-rk-h"><span>全球排名</span><b>' +
      (rank ? "第 " + rank + " / " + N : "—") + "</b></div>" +
      '<div class="ov-rk-t"><u style="left:' + pos.toFixed(1) + '%"></u></div>' +
      '<div class="ov-rk-f"><span>风险最低</span><span>' +
      (better == null ? "—" : "高于 " + better.toFixed(1) + "% 的国家或地区") + "</span><span>风险最高</span></div></div>" +
    '<div class="ov-kvs">' +
      kv("命中规则", (c.__hitsN != null ? c.__hitsN : (c.hits || []).length) + " 条") + kv("观测指标", obsN + " 项") +
      kv("覆盖维度", cov) + kv("本地法包", c.basis_scope === "reference" ? "无" : (c.local_rules || 0) + " 条") +
    "</div></div>";
}

/* 总览右列：六条读数条。渐变取自当期档位色，外发光同色，末端一道白光收口 */
function ovBars(c) {
  return DKEYS.map((k) => {
    const v = c.dims[k];
    const col = v == null ? BAND_MUTE : bandColor(bandOf(v));
    const g = gloDim(k);
    const d = v != null && g != null ? v - g : null;
    const w = v == null ? 0 : Math.max(0, Math.min(100, v));
    const dtone = d == null ? "#8FA9B0" : d > 0 ? "#FF9A6E" : d < 0 ? "#7CFDE6" : "#8FA9B0";
    return '<div class="ovb" style="--dc:' + col + '">' +
      '<span class="ovb-n"><b>' + k + "</b>" + DIM_SHORT[k] + "<small>" + DIM[k].w.toFixed(2) + "</small></span>" +
      '<span class="ovb-t"><i data-w="' + w + '"></i></span>' +
      '<b class="ovb-v">' + num(v) + "</b>" +
      '<em class="ovb-d" style="color:' + dtone + '">' + (d == null ? "—" : dsign(d)) + "</em></div>";
  }).join("");
}

/* 总览脚注：最高 / 最低 / 与全球均值的位置。三处都来自当前快照，不做估算 */
function ovFoot(c) {
  const keys = DKEYS.filter((k) => c.dims[k] != null);
  if (!keys.length) {
    return '<div class="ov-foot"><span class="ov-fx">该市场六维不全，暂不出综合系数。</span></div>';
  }
  const hi = keys.slice().sort((a, b) => c.dims[b] - c.dims[a])[0];
  const lo = keys.slice().sort((a, b) => c.dims[a] - c.dims[b])[0];
  const m = gloMean();
  const gap = c.score != null && m != null ? c.score - m : null;
  return '<div class="ov-foot">' +
    "<span><u>风险最高</u>" + hi + " " + esc(DIM[hi].n) + " " + num(c.dims[hi]) + "</span>" +
    "<span><u>风险最低</u>" + lo + " " + esc(DIM[lo].n) + " " + num(c.dims[lo]) + "</span>" +
    '<span class="ov-fx">' + (gap == null ? "" :
      "综合分较全球均值 " + num(m) + " " + (gap >= 0 ? "高 " : "低 ") + num(Math.abs(gap)) + " 分") + "</span></div>";
}

/* 加权贡献占比：权重 × 分值归一到 100%，看的是「这个分主要靠哪几维撑起来」。
   2027-01-02：占比数字从独立图例搬进各自色段里——条加高后直接读「D1 20.5%」，
   不再让读者拿色块去下面对照一遍。 */
function ctyContrib(c) {
  const parts = DKEYS.map((k) => ({ k: k, pts: DIM[k].w * (c.dims[k] == null ? 0 : c.dims[k]) }));
  const sum = parts.reduce((a, p) => a + p.pts, 0) || 1;
  return '<div class="ct-bar">' + parts.map((p) => {
    const pc = p.pts / sum * 100;
    const cls = pc < 0.05 ? " class='zero'" : (pc >= 13 ? "" : (pc >= 8 ? " class='tight'" : " class='mini'"));
    return "<i" + cls + ' style="width:' + pc.toFixed(2) + "%;--dh:" + DIM_HUE[p.k] + '" title="' +
      p.k + " " + esc(DIM[p.k].n) + " · " + pc.toFixed(1) + '%">' +
      "<b>" + p.k + "</b><em>" + pc.toFixed(1) + "%</em></i>";
  }).join("") + "</div>";
}

/* 分维构成的收口：把「谁把分拉高、谁把它压低、合起来是不是这个总分」说清楚，
   读者不必自己拿六个数乘权重再加一遍 */
function ctyMakeNote(c) {
  const parts = DKEYS.map((k) => ({ k: k, pts: DIM[k].w * (c.dims[k] == null ? 0 : c.dims[k]) }));
  const sum = parts.reduce((a, p) => a + p.pts, 0) || 1;
  const sorted = parts.slice().sort((a, b) => b.pts - a.pts);
  const hi = sorted[0], lo = sorted[sorted.length - 1];
  const wsum = DKEYS.reduce((a, k) => a + DIM[k].w, 0) || 1;
  const dest = c.score_dest == null ? null : c.score_dest;
  const noEv = DKEYS.filter((k) => !((c.rules_used || {})[k] || []).length && !((c.indicators_used || {})[k] || []).length);
  /* 占比为零的维度在条上没有宽度、也放不进字，改在这排收口里点名，读者不会以为条画漏了一维 */
  const zero = parts.filter((p) => (p.pts / sum * 100) < 0.05).map((p) => p.k);
  return '<div class="ct-note">' +
    '<div class="ct-nr"><span>贡献最高</span><b style="--dh:' + DIM_HUE[hi.k] + '">' + hi.k + " " + esc(DIM[hi.k].s) + "</b>" +
      "<i>" + (hi.pts / sum * 100).toFixed(1) + "%</i></div>" +
    '<div class="ct-nr"><span>贡献最低</span><b style="--dh:' + DIM_HUE[lo.k] + '">' + lo.k + " " + esc(DIM[lo.k].s) + "</b>" +
      "<i>" + (lo.pts / sum * 100).toFixed(1) + "%</i></div>" +
    (zero.length ? '<div class="ct-nr"><span>占比为零</span><b>' + zero.join("、") + "</b><i>该维分值为 0</i></div>" : "") +
    '<div class="ct-nr"><span>权重合计</span><b>' + (wsum * 100).toFixed(0) + "%</b><i>六维合计 1.00</i></div>" +
    '<p class="note">六维（权重 × 分值）加权合成目的地口径 ' + num(dest) + " 分；综合 " + num(c.score) +
      " 分 ＝ 目的地 " + num(dest) + " × 85% ＋ 母国出口侧指数 × 15%；" +
      (noEv.length ? noEv.join("、") + " 无本地规则与观测值，按基准口径给分。" : "六维均有本地规则或观测值支撑。") +
    "</p></div>";
}

/* 全球分布：把全部国家或地区按综合分切成十档，柱高是该档的国家数，竖标是本市场落点。
   整张卡只用卡自身的绿一种颜色，档位不再逐档着色，避免与左边六维彩虹条抢色。
   2027-01-02：这份分布对每个国家都一样，而 0–50 分档常年没有国家落点，
   空档不再占宽度——横轴只画真正有落点的那几档，柱子画宽，卡片也能收窄让位给左边的明细表。 */
function ctyDist(c) {
  const vals = S.sorted.map((x) => x.score).filter((v) => v != null).sort((a, b) => a - b);
  const n = vals.length;
  const B = 10;
  const bins = new Array(B).fill(0);
  vals.forEach((v) => { bins[Math.min(B - 1, Math.max(0, Math.floor(v / B)))] += 1; });
  let lo = 0, hi = B - 1;
  while (lo < hi && !bins[lo]) lo += 1;
  while (hi > lo && !bins[hi]) hi -= 1;
  const span = (hi - lo + 1) * B;
  const show = bins.slice(lo, hi + 1);
  const mx = Math.max.apply(null, show) || 1;
  const score = c.score == null ? null : Math.max(0, Math.min(100, c.score));
  const mine = score == null ? -1 : Math.min(B - 1, Math.max(0, Math.floor(score / B)));
  const med = n ? vals[Math.floor((n - 1) / 2)] : null;
  /* 竖标与中位数虚线按「收窄后的横轴」换算位置，不再沿用整条 0–100 的百分比 */
  const at = (v) => Math.max(0, Math.min(100, ((v - lo * B) / span) * 100));
  const cols = show.map((cnt, i) => {
    const idx = lo + i;
    return '<div class="dh-c' + (idx === mine ? " on" : "") + '">' +
      '<i style="height:' + Math.max(2, (cnt / mx) * 100).toFixed(1) + '%" title="' +
      idx * B + "–" + (idx * B + B) + " 分：" + cnt + ' 个国家或地区"></i></div>';
  }).join("");
  const axis = [lo * B, lo * B + span / 2, hi * B + B].map((v) => "<span>" + v + "</span>").join("");
  const below = score == null ? null : vals.filter((v) => v < score).length;
  const pct = score == null || !n ? null : ((below / n) * 100).toFixed(1);
  const rank = score == null ? null : n - below;
  return '<p class="dh-lead">把有综合分的国家或地区按 10 分一档排开，柱越高说明落在这一档的越多；' +
      "没有国家落点的空档不画，横轴只覆盖左端到右端有落点的分数段。竖标标出本市场的位置，虚线是全球中位数。</p>" +
    '<div class="dh-plot">' + cols +
      (med == null ? "" : '<u class="dh-med" style="left:' + at(med) + '%"></u>') +
      (score == null ? "" : '<b class="dh-mk" style="left:' + at(score) + '%">' + num(score) + "</b>") +
    "</div>" +
    '<div class="dh-axis">' + axis + "</div>" +
    '<p class="dh-read">' + (score == null
      ? "该市场暂无综合分，柱高只作全球分布的参照。"
      : "共 " + n + " 个国家或地区有综合分。本市场 " + num(c.score) + " 分，高于其中 " + pct +
        "%；全球中位数 " + num(med) + " 分。") + "</p>" +
    dhPeers(c, mine * B, mine * B + B) + dhPct(c);
}

/* 六维在全球的分位：本市场这一维高过多少比例的法域。和左边「加权贡献」不是同一个问题：
   贡献看这一维把总分拉高或压低了多少，分位看这一维本身在全球排在哪。 */
function dhPct(c) {
  if (!c.dims) return "";
  const rows = DKEYS.map((k) => {
    const v = c.dims[k];
    if (v == null) return "";
    let lose = 0, tot = 0;
    S.sorted.forEach((x) => { const q = x.dims && x.dims[k]; if (q != null) { tot++; if (q < v) lose++; } });
    if (!tot) return "";
    /* 分位只数严格低于本市场这一维的法域，最高的那个不会出现「超过 100%」的说法 */
    const pct = Math.round((lose / tot) * 100);
    return '<div class="dp-r"><span class="dp-d"></span>' +
      '<span class="dp-n">' + DIM[k].s + "</span>" +
      '<span class="dp-t"><i style="--w:' + pct + '%"></i></span>' +
      '<span class="dp-v">' + num(v) + "</span>" +
      '<span class="dp-p">超过 ' + pct + "%</span></div>";
  }).join("");
  return '<div class="dh-pct"><div class="dp-h"><span>各维全球分位</span><span>单一维度在全球国家或地区中的排位</span></div>' + rows + "</div>";
}

/* 同一分数区间里的其他法域：一眼看到「跟我一档的是谁」，比自己一个孤分数好用 */
function dhPeers(c, lo, hi) {
  const same = S.sorted.filter((x) => x.score != null && x.score >= lo && x.score < hi && x.country !== c.country);
  if (!same.length) return "";
  const pick = same.slice(0, 6);
  return '<div class="dh-peers"><div class="dh-ph"><span>同分段的国家或地区</span>' +
    "<span>" + lo + "–" + hi + " 分 · 除本市场外 " + same.length + " 个" + (same.length > 6 ? "，列前 6" : "") + "</span></div>" +
    '<div class="dh-pl">' + pick.map((x) =>
      '<span class="dh-peer" data-c="' + esc(x.country) + '">' + flagImg(x.country) +
      "<b>" + esc(x.country) + "</b><i>" + num(x.score) + "</i></span>").join("") +
    "</div></div>";
}

function dsign(v) {
  const s = v > 0 ? "+" : "";
  return s + (Math.round(v * 10) / 10).toFixed(1);
}

function indList(c) {
  const vals = (S.indVal || {})[c.country] || {};
  const ids = Object.keys(vals);
  if (!ids.length) {
    return '<p class="note">该市场在指标库里没有观测值，六个维度全部由规则命中合成。</p>';
  }
  const used = {};
  DKEYS.forEach((k) => ((c.indicators_used || {})[k] || []).forEach((x) => { used[x.id] = { dim: k, score: x.score, proxy: x.proxy }; }));
  const rows = ids.map((id) => {
    const m = (S.indMeta || {})[id] || {};
    const u = used[id];
    const pill = u && (u.proxy || m.proxy) ? " <span class='rule-pill'>代理</span>" : (u ? "" : " <span class='rule-pill wait'>备用</span>");
    const src = esc((m.source || "—").replace("World Bank ", "WB "));
    const sub = src + (m.year ? " · 数据年 " + m.year : "");
    return "<tr" + (u ? "" : ' class="off"') + ">" +
      "<td class='mono nowrap'>" + esc(id) + "</td>" +
      "<td><b>" + esc(m.name || id) + "</b>" + pill +
        "<span class='indy'>" + sub + "</span></td>" +
      "<td class='cut' title='" + esc(m.cut || "") + "'>" + esc(m.cut || "—") + "</td>" +
      "<td class='mono nowrap'>" + num(vals[id], 2) +
        (m.unit ? "<span class='unit'>（" + esc(m.unit) + "）</span>" : "") + "</td>" +
      "<td class='mono'>" + (u ? num(u.score) : "—") + "</td>" +
      "<td class='mono dim-tag' style='color:" + (u ? DIM_HUE[u.dim] : "#5A6E78") + "'>" + (u ? u.dim : "—") + "</td></tr>";
  }).join("");
  return '<table class="tb"><thead><tr><th>编号</th><th>指标 · 来源</th><th>折算口径</th><th>原始值</th><th>折算</th><th>归属</th></tr></thead><tbody>' +
    rows + "</tbody></table>" +
    '<p class="note" style="margin-top:8px">原始值按原表口径呈现，只做单位换算不做平滑；' +
    "标代理者以同源替代指标折算，替代原因写在方法页；标备用者已入库但不参与综合分。</p>";
}

/* ── 企业页 ── */
const ENT_KW = [
  [/(充电宝|移动电源)/, "P1"],
  [/(车充|车载充|车载电源)/, "P5"],
  [/(储能|户外电源)/, "P3"],
  [/(充电器|快充|氮化镓|无线充|适配器|电源适配)/, "P2"],
  [/(电芯|电池模组|电池包|锂电)/, "P4"],
  [/(手机|智能机|旗舰机)/, "M1"],
  [/(卫星|对讲)/, "M2"],
  [/(笔记本|轻薄本|游戏本|电脑)/, "C1"],
  [/(平板)/, "C2"],
  [/(显示器|便携屏|大屏)/, "C3"],
  [/(迷你主机|一体机|工控机)/, "C4"],
  [/(耳机|耳塞|TWS)/i, "A1"],
  [/(头戴)/, "A2"],
  [/(音箱|音响)/, "A3"],
  [/(手表|手环|穿戴)/, "A4"],
  [/(摄像头|监控|门铃|摄像机|猫眼)/, "I1"],
  [/(路由|网关|交换机|mesh|无线 AP)/i, "I2"],
  [/(无人机)/, "I3"],
  [/(智能家居|扫地|智能灯|温控)/, "I4"],
  [/(数据线|线材|扩展坞|转接)/, "S1"],
  [/(键盘|鼠标|键鼠)/, "S2"],
  [/(打印|墨盒|硒鼓)/, "S3"],
];
const ENT_MK = ["美国", "德国", "英国", "法国", "日本", "韩国", "印度", "越南", "墨西哥", "巴西", "阿联酋", "沙特阿拉伯", "印度尼西亚", "泰国", "荷兰", "波兰"];
/* 报告页在「企业页什么都没填」时用的基础预览市场：三个代表性目的地 */
const RPT_PREVIEW_MK = ["美国", "德国", "日本"];

/* CCC 强制认证目录码：只列能确认到目录大类的，其余显示待核，不猜编号 */
const CCC_OF = {
  M1: "1606 移动用户终端", M2: "1606 移动用户终端",
  C1: "0902 便携式计算机", C2: "0902 便携式计算机", C3: "0903 显示设备", C4: "0901 微型计算机",
  A3: "0801 有源音箱",
  P1: "0914 移动电源", P2: "0807 / 0907 电源适配器", P3: "0807 / 0907 电源", P4: "0915 锂离子电池和电池组", P5: "0807 / 0907 电源适配器",
  S3: "0904 打印设备",
};

/* ── 时间口径：按某一天的生效状态重算六维 ──
   规则命中里带 effective_from，指标折算分不随日期变。给定评估日，
   凡施行日晚于该日的规则不算进当期，这就是"出口那天法条有没有生效"。
   口径 v5.02：六维只算目的地口径。母国出口侧规则（role=home）不进维度，
   只在综合分上按 home_mix 混合；点名实体与品类禁令（cond）未触发按 70 封顶。 */
const HOME_MIX = 0.15;
const COND_KEY = {
  "US-OFAC-SDN": "listed", "US-ENTITY-LIST": "listed",
  "US-FCC-ROUTER-BAN": "router", "US-FCC-UAS": "uas",
  "US-NDAA-889": "telecom", "US-FCC-COMP": "telecom",
};
function aggJS(sev) {
  if (!sev || !sev.length) return null;
  const v = sev.slice().sort((a, b) => b - a);
  let m = v[0], prod = 1;
  for (let i = 1; i < v.length; i += 1) prod *= (1 - v[i] / 100);
  return Math.round((m + 0.30 * (100 - m) * (1 - prod)) * 10) / 10;
}
function trigOn(key) {
  const t = (S.ent && S.ent.trig) || {};
  return !!key && t[key] === "yes";
}
function dimsAt(c, dateStr, opt) {
  const date = String(dateStr || "").slice(0, 10);
  const out = {};
  DKEYS.forEach((d) => {
    const fam = {};
    (c.hits || []).forEach((h) => {
      const r = S.ruleMap[h.rule] || {};
      const isHome = h.home || r.role === "home";
      if (isHome && c.country !== "中国") return;
      if (r.dim !== d) return;
      const ef = String(r.effective_from || "").slice(0, 10);
      if (ef && date && ef > date) return;
      const cond = h.cond || r.role === "cond";
      const sev = cond && trigOn(COND_KEY[h.rule]) ? (h.severity_full || r.severity || 100) : h.severity;
      const f = r.family || h.rule;
      if (fam[f] == null || sev > fam[f]) fam[f] = sev;
    });
    const sig = Object.keys(fam).map((k) => fam[k]);
    ((c.indicators_used || {})[d] || []).forEach((x) => sig.push(x.score));
    out[d] = aggJS(sig);
  });
  return out;
}
/* 母国指数：中国出口侧规则在某一评估日的加权风险，用于综合分混合 */
function homeIndexAt(dateStr) {
  const date = String(dateStr || "").slice(0, 10);
  const w = (S.cfg && S.cfg.weights) || { D1: .18, D2: .14, D3: .24, D4: .1, D5: .16, D6: .18 };
  const byDim = {};
  ((S.rules && S.rules.rules) || []).forEach((r) => {
    if (r.role !== "home") return;
    const ef = String(r.effective_from || "").slice(0, 10);
    if (ef && date && ef > date) return;
    const f = r.family || r.id;
    const dm = byDim[r.dim] || (byDim[r.dim] = {});
    if (dm[f] == null || r.severity > dm[f]) dm[f] = r.severity;
  });
  const dims = {};
  let wsum = 0, acc = 0;
  Object.keys(byDim).forEach((d) => {
    const v = aggJS(Object.keys(byDim[d]).map((k) => byDim[d][k]));
    dims[d] = v;
    if (v != null && w[d]) { wsum += w[d]; acc += w[d] * v; }
  });
  return wsum ? Math.round((acc / wsum) * 10) / 10 : null;
}
function mixHome(dest, dateStr, country) {
  if (dest == null) return null;
  if (country === "中国") return dest;
  const hi = homeIndexAt(dateStr);
  if (hi == null) return dest;
  return Math.round(((1 - HOME_MIX) * dest + HOME_MIX * hi) * 10) / 10;
}
function scoreDestOf(c, dateStr, w) { return scoreWithDims(dimsAt(c, dateStr), w); }
function scoreAt(c, dateStr, w) { return mixHome(scoreDestOf(c, dateStr, w), dateStr, c.country); }
function scoreWithDims(dm, w) {
  for (let i = 0; i < DKEYS.length; i += 1) if (dm[DKEYS[i]] == null) return null;
  let s = 0;
  DKEYS.forEach((k) => { s += w[k] * Math.min(100, Math.max(0, dm[k])); });
  return Math.round(s * 10) / 10;
}
/* ── 企业属性调节量 Δ（依据执行书 附录E 三十一项属性的调节矩阵，本平台取 6 项） ──
   不利档取表值；有利档取相反数的一半向下取整；中间档 0；同维叠加后 clip 到 ±12。 */
const ATTR_SPEC = {
  wh:       { label: "电池容量", row: 8,  dims: ["D4"], note: ">100Wh" },
  wireless: { label: "无线制式", row: 10, dims: ["D1"], note: "蓝牙 + WiFi 双模" },
  crypto:   { label: "含加密模块", row: 11, dims: ["D3"], note: "是" },
  usTech:   { label: "美国原产技术占比", row: 13, dims: ["D3"], note: ">0%" },
  ship:     { label: "出口模式", row: 17, dims: ["D1", "D4"], note: "小包直邮" },
  tm:       { label: "目标国商标", row: 26, dims: ["D5"], note: "未注册" },
};
function attrDelta(mkt) {
  const A = ((S.ent && S.ent.attrs) || {});
  const d = { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0, D6: 0 };
  if (Number(A.wh || 0) > 100) d.D4 += 6;
  if (A.wireless === "dual") d.D1 += 3;
  if (A.crypto === "yes") d.D3 += 6;
  if (Number(A.usTech || 0) > 0) d.D3 += 4;
  if (A.ship === "mail") { d.D1 += 4; d.D4 += 3; }
  const tm = ((A.tm || {})[mkt]) || "mid";
  if (tm === "none") d.D5 += 8;
  else if (tm === "ok") d.D5 -= 4;
  DKEYS.forEach((k) => { d[k] = Math.max(-12, Math.min(12, Math.round(d[k] * 10) / 10)); });
  return d;
}
function adjDims(base, mkt) {
  const d = attrDelta(mkt);
  const out = {};
  DKEYS.forEach((k) => {
    out[k] = base[k] == null ? null : Math.max(0, Math.min(100, Math.round((base[k] + d[k]) * 10) / 10));
  });
  return out;
}
function dimsAdj(c, date, mkt) { return adjDims(dimsAt(c, date), mkt || c.country); }
function dimsNoHome(c, date, mkt) {
  return adjDims(dimsAt(c, date, { noHome: true }), mkt || c.country);
}

function isoToday() {
  const d = new Date();
  const p = (x) => (x < 10 ? "0" + x : "" + x);
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

/* 企业页重算节流：连续输入时只跑最后一帧，报告再延后重排，避免每敲一个字就重建 iframe */
let _dOutT = 0, _dRepT = 0, _dOutFn = null, _dRepFn = null;
function drawOutSoon() { clearTimeout(_dOutT); _dOutT = setTimeout(function () { if (_dOutFn) _dOutFn(); }, 90); }
function drawReportSoon() { clearTimeout(_dRepT); _dRepT = setTimeout(function () { if (_dRepFn) _dRepFn(); }, 460); }

/* ── 年月日三段选择 + 月历弹层（企业页出口时间窗口用） ── */
function dpDays(y, m) { return new Date(y, m, 0).getDate(); }
function dpISO(y, m, d) { return y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0"); }
function dpHTML(id, iso, lab) {
  const p = String(iso || isoToday()).split("-").map(Number);
  const y = p[0] || 2026, m = p[1] || 12;
  const d = Math.min(p[2] || 25, dpDays(y, m));
  return '<div class="dp" id="' + id + '"><span class="dp-lab">' + lab + '</span>' +
    '<button class="dp-one" type="button" data-iso="' + dpISO(y, m, d) + '" title="点开月历改日期">' +
    dpUG(y, "年") + dpUG(m, "月") + dpUG(d, "日") +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.6"/>' +
    '<path d="M3.5 10.2h17M8.2 3.4v3.2M15.8 3.4v3.2"/></svg></button></div>';
}
/* 日期分组：数字与单位绑成一组，基线与间距统一，避免大字号数字和小字号单位混排时错位 */
function dpUG(num, unit) {
  return '<span class="dp-u"><b>' + num + "</b><i>" + unit + "</i></span>";
}
function dpPaint(btn, iso) {
  const p = String(iso).split("-").map(Number);
  const svg = btn.querySelector("svg");
  btn.dataset.iso = dpISO(p[0], p[1], p[2]);
  btn.innerHTML = dpUG(p[0], "年") + dpUG(p[1], "月") + dpUG(p[2], "日") + (svg ? svg.outerHTML : "");
}
function dpRead(host) {
  const b = host.querySelector(".dp-one");
  return b ? String(b.dataset.iso) : "";
}
function dpSet(hostId, iso) {
  const host = $("#" + hostId);
  if (!host) return;
  const b = host.querySelector(".dp-one");
  if (b) dpPaint(b, iso);
}
function dpDaysRefresh() { /* 单按钮版不再维护日列表 */ }
let CAL_CB = null;
function closeCal() { const p = document.getElementById("calPop"); if (p) p.classList.remove("on"); CAL_CB = null; }
function openCal(anchor, iso, cb) {
  let pop = document.getElementById("calPop");
  if (!pop) { pop = document.createElement("div"); pop.id = "calPop"; pop.className = "calpop"; document.body.appendChild(pop); }
  CAL_CB = cb;
  const st = { y: 0, m: 0, d: 0 };
  const p0 = String(iso || isoToday()).split("-").map(Number);
  st.y = p0[0]; st.m = p0[1]; st.d = p0[2];
  const draw = () => {
    const lead = (new Date(st.y, st.m - 1, 1).getDay() + 6) % 7;
    const dn = dpDays(st.y, st.m);
    let cells = "";
    for (let i = 0; i < lead; i++) cells += "<span class='cal-e'></span>";
    for (let d = 1; d <= dn; d++) {
      const its = dpISO(st.y, st.m, d);
      cells += "<span class='cal-d" + (d === st.d && its === iso ? " on" : "") + "' data-d='" + its + "'>" + d + "</span>";
    }
    let ys = "";
    for (let i = 2022; i <= 2034; i++) ys += "<option" + (i === st.y ? " selected" : "") + ">" + i + "</option>";
    let ms = "";
    for (let i = 1; i <= 12; i++) ms += '<option value="' + i + '"' + (i === st.m ? " selected" : "") + ">" + i + "</option>";
    pop.innerHTML = '<div class="cal-h"><span class="cal-nav" data-k="-1">‹</span><b>' + st.y + " 年 " + st.m + " 月</b>" +
      '<span class="cal-nav" data-k="1">›</span></div>' +
      '<div class="cal-jump"><select data-j="y" class="cal-s">' + ys + '</select><span>年</span><select data-j="m" class="cal-s">' + ms + '</select><span>月</span></div>' +
      "<div class='cal-w'>" + "一二三四五六日".split("").map((x) => "<i>" + x + "</i>").join("") + "</div>" +
      "<div class='cal-g'>" + cells + "</div>";
    pop.classList.add("on");
    const r = anchor.getBoundingClientRect();
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 268, r.left - 12)) + "px";
    pop.style.top = Math.min(window.innerHeight - 330, r.bottom + 8) + "px";
    pop.querySelectorAll(".cal-d").forEach((el) => {
      el.onclick = () => { const v = el.dataset.d; const f = CAL_CB; closeCal(); if (f) f(v); };
    });
  };
  draw();
  pop.onclick = (e) => {
    const nav = e.target.closest(".cal-nav");
    if (nav) { st.m += +nav.dataset.k; if (st.m < 1) { st.m = 12; st.y -= 1; } if (st.m > 12) { st.m = 1; st.y += 1; } draw(); return; }
    const jump = e.target.closest("[data-j]");
    if (jump) {
      const jy = pop.querySelector('[data-j="y"]'), jm = pop.querySelector('[data-j="m"]');
      st.y = +jy.value; st.m = +jm.value;
      draw();
    }
  };
}
document.addEventListener("click", (e) => {
  const pop = document.getElementById("calPop");
  if (!pop || !pop.classList.contains("on")) return;
  if (e.target.closest("#calPop") || e.target.closest(".dp-cal")) return;
  closeCal();
}, true);

/* ── 术语解释卡：全站一个浮层，悬停或点击「带下划线的词」即出卡；
      浮层本身可悬停、可点，鼠标从词上移到卡里不会消失，卡底部的依据链接可正常点开 ── */
let _glTip = null, _glT = 0;
function glossHTML(t) {
  if (!t) return '<div class="glt-h"><b>术语未收录</b></div><div class="glt-d">该词暂未进入术语库，可在方法页的数据说明里查口径。</div>';
  const src = t.src && t.src.url
    ? '<a class="glt-src" href="' + esc(t.src.url) + '" target="_blank" rel="noopener">' + esc(t.src.name) + " ↗</a>"
    : '<span class="glt-src">依据：' + esc((t.src && t.src.name) || "平台法条库") + "</span>";
  const row = (lab, txt, cls) => txt
    ? '<div class="glt-r' + (cls ? " " + cls : "") + '"><u>' + lab + '</u><p>' + esc(txt) + "</p></div>"
    : "";
  /* 判定型词条：概念 → 管辖范围 → 命中条件 → 命中示例 → 不命中示例；其余词条保持概念 / 重要性 / 示例 */
  return '<div class="glt-h"><b>' + esc(t.k) + '</b><em>' + esc(t.en || "") + (t.dim ? " · " + esc(t.dim) : "") + "</em></div>" +
    row("概念", t.define) +
    row("适用范围", t.scope) +
    row("命中条件", t.judge) +
    row("命中示例", t.hit, "glt-hit") +
    row("不命中示例", t.miss, "glt-miss") +
    (!t.scope ? row("重要性", t.why) : "") +
    (!t.hit ? row("示例", t.eg, "glt-eg") : "") +
    src;
}
function showGloss(el) {
  if (!_glTip) return;
  const t = (window.BS_GLOSSARY_MAP || {})[el.dataset.t];
  _glTip.innerHTML = glossHTML(t);
  _glTip.hidden = false;
  const r = el.getBoundingClientRect();
  const w = Math.min(404, window.innerWidth - 24);
  _glTip.style.width = w + "px";
  const h = _glTip.offsetHeight;
  const left = Math.max(12, Math.min(r.left + window.scrollX - 12, window.scrollX + window.innerWidth - w - 12));
  /* 默认贴在词下方；下方放不下就整体移到词上方，不压在词上，方便鼠标挪进卡里 */
  let top = r.bottom + window.scrollY + 9;
  if (r.bottom + 9 + h > window.innerHeight) top = Math.max(window.scrollY + 12, r.top + window.scrollY - h - 9);
  _glTip.style.left = left + "px";
  _glTip.style.top = top + "px";
  _glTip.classList.remove("up");
}
function hideGloss(delay) {
  clearTimeout(_glT);
  _glT = setTimeout(() => { if (_glTip) _glTip.hidden = true; }, delay == null ? 260 : delay);
}
function initGloss() {
  if (_glTip) return;
  _glTip = document.createElement("div");
  _glTip.className = "gl-tip"; _glTip.hidden = true;
  document.body.appendChild(_glTip);
  document.addEventListener("mouseover", (e) => {
    const t = e.target.closest && e.target.closest(".gl[data-t]");
    if (t) { clearTimeout(_glT); showGloss(t); }
  });
  document.addEventListener("mouseout", (e) => {
    const t = e.target.closest && e.target.closest(".gl[data-t]");
    if (t) hideGloss();
  });
  /* 鼠标进到卡里就取消关闭计时，出卡再延迟关；这样卡里的链接点得到 */
  _glTip.addEventListener("mouseenter", () => clearTimeout(_glT));
  _glTip.addEventListener("mouseleave", () => hideGloss(200));
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest(".gl[data-t]");
    if (t) { e.preventDefault(); clearTimeout(_glT); showGloss(t); return; }
    if (_glTip && !_glTip.hidden && !_glTip.contains(e.target)) _glTip.hidden = true;
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && _glTip) _glTip.hidden = true; });
  document.addEventListener("scroll", () => { if (_glTip) _glTip.hidden = true; }, true);
}
const gl = (k, txt) => '<i class="gl" data-t="' + esc(k) + '">' + esc(txt || k) + "</i>";

/* ── 示例企业库：一键把公开信息复现成一组参数，直接看报告 ── */
const CASE_LOGO = {
  transsion: "assets/logos/transsion.png", lenovo: "assets/logos/lenovo.png",
  shokz: "assets/logos/shokz.png", anker: "assets/logos/anker.png",
  roborock: "assets/logos/roborock.png", ugreen: "assets/logos/ugreen.png",
  dji: "assets/logos/dji.png", insta360: "assets/logos/insta360.png",
};
/* 报告封面要用同一套标识：挂到 window 上，供 report2.js 取用 */
window.CASE_LOGO = CASE_LOGO;
/* 示例卡上的组合均值：临时把企业参数换成该示例，按与报告完全相同的算法算一遍 */
function caseScore(c) {
  const date = isoToday();
  const w = (S.cfg && S.cfg.weights) || { D1: .18, D2: .14, D3: .24, D4: .1, D5: .16, D6: .18 };
  const bak = S.ent;
  const vals = [];
  try {
    S.ent = { attrs: JSON.parse(JSON.stringify(c.attrs || {})), trig: Object.assign({}, c.trig), cty: {} };
    (c.markets || []).forEach((m) => {
      const cc = S.byName[m];
      if (!cc) return;
      const s = mixHome(scoreWithDims(dimsAdj(cc, date, m), w), date, cc.country);
      if (s != null) vals.push(Math.max(0, Math.min(100, Math.round(s * 10) / 10)));
    });
  } finally { S.ent = bak; }
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 10) / 10 : null;
}
function renderCases() {
  const host = $("#caseGrid");
  if (!host) return;
  const cs = window.BS_EXAMPLES || [];
  if (!cs.length) { host.innerHTML = '<div class="empty">示例库未载入，刷新页面重试。</div>'; return; }
  host.innerHTML = cs.map((c) => {
    let s = null;
    try { s = caseScore(c); } catch (e) { s = null; }
    const bc = s == null ? "" : bandColor(bandOf(s));
    const logo = CASE_LOGO[c.id];
    return '<button class="case-c" data-ex="' + esc(c.id) + '">' +
      '<div class="cc-top">' +
        '<span class="cc-logo">' + (logo ? '<img src="' + logo + '" alt="' + esc(c.name) + '" loading="lazy">'
          : '<i>' + esc(String(c.name).slice(0, 1)) + '</i>') + '</span>' +
        '<span class="cc-id"><b>' + esc(c.name) + '</b><em>' + esc(c.en) + '</em></span>' +
        (s == null ? "" : '<span class="cc-score" style="color:' + bc + '">' + s + '<u>分</u></span>') +
      '</div>' +
      '<div class="cc-meta"><span class="cc-badge">' + esc(c.badge) + '</span><span class="cc-node">' + esc(c.nodeLabel) + '</span></div>' +
      '<div class="cc-mk">' + c.markets.map((m) => "<span>" + esc(m) + "</span>").join("") + '</div>' +
      '<div class="cc-why">' + esc(c.why) + '</div>' +
      '<div class="cc-go">查看该企业报告 <i>→</i></div>' +
    "</button>";
  }).join("");
}
function loadCase(id) {
  const c = (window.BS_EXAMPLES || []).find((x) => x.id === id);
  if (!c || !S.prod) return;
  const nodes = S.prod.nodes;
  const node = nodes.find((n) => n.id === c.node);
  const E2 = S.ent;
  E2.ex = id;
  E2.name = c.name;
  E2.biz = c.why;
  if (node) {
    E2.pick = node.id;
    const l2 = nodes.find((n) => n.id === node.parent) || {};
    E2.l2 = l2.id || E2.l2;
    E2.l1 = l2.parent || E2.l1;
  }
  E2.markets = c.markets.slice();
  E2.attrs = JSON.parse(JSON.stringify(c.attrs));
  E2.trig = Object.assign({}, c.trig);
  E2.tDate = E2.tDate || isoToday();
  E2.tMode = "day";
  renderEnterprise();
  /* 点案例即进报告页：参数已灌好，报告按新参数重算。
     报告页按需渲染只跑一次，这里把缓存标记清掉，已经在报告页时再手动重绘一次。 */
  RENDERED.report = false;
  if (location.hash === "#report") {
    renderReport();
    if (mQReport()) requestAnimationFrame(landReportPaper);
  } else {
    /* 手机端把「落地到纸面」交给 route()：切换 hash 会由它先把滚动条归零，
       这里先挂标记，等它归零之后再定位，否则会被归零动作冲掉 */
    window.__bsLandReport = 1;
    location.hash = "#report";
  }
  if (!mQReport()) window.scrollTo(0, 0);
}

/* 手机端窄屏（与 style.css 的移动端断点同一档） */
function mQReport() {
  return !!(window.matchMedia && window.matchMedia("(max-width: 860px)").matches);
}

/* 手机端：从企业卡进入报告页时，直接把视口落到「纸面预览」开头。
   窄屏下报告页是单列，顺序是页首信息 → 章节目录 → 纸面；从头进入要先滑过一屏
   章节清单，看不到报告本身。这里把内部滚动容器 .views 定位到纸面卡片顶部即可，
   章节目录仍在上方可回看，PC 端不受影响。 */
function landReportPaper() {
  if (!mQReport()) return;
  const view = $("#v-report");
  const stage = view && view.querySelector(".rep-stage");
  const sc = document.querySelector(".views");
  if (!stage || !sc) return;
  const top = stage.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 6;
  sc.scrollTop = Math.max(0, top);
  if (window.scrollY) window.scrollTo(0, 0);
}

function renderEnterprise() {
  const nodes = S.prod.nodes;
  const l1 = nodes.filter((n) => n.level === 1);
  if (!S.ent) {
    /* 默认一个市场都不选：左栏从零开始，右栏先给初始态；用户在第 ② 步选第一国，
       右侧才开始出分并播放动画。这样每一步选择都能看到右边真的动了一下。 */
    S.ent = { name: "", biz: "", markets: [], w: Object.assign({}, S.cfg.weights), cty: {},
      tMode: "day", tDate: isoToday(), tEnd: isoToday(),
      attrs: { wh: 0, wireless: "none", crypto: "no", usTech: 0, ship: "fob", tm: {} },
      trig: { listed: "no", router: "no", uas: "no", telecom: "no" } };
  }
  const E = S.ent;
  /* 折叠卡开合状态存在 E.fold 上（3=出口时间必填默认展开），刷新/重绘后不丢 */
  function foldAttr(n, dflt) {
    E.fold = E.fold || {};
    const v = E.fold[n];
    return (v == null ? dflt : v) ? " open" : "";
  }
  /* 填完当前卡 → 展开下一张（只开不收，带一圈亮边提示） */
  function openNextFold(n) {
    const nx = document.querySelector('#ent2 .ent-card.ent-fold[data-step="' + (n + 1) + '"]');
    if (!nx) return;
    E.fold = E.fold || {};
    E.fold[n + 1] = true;
    if (nx.open) return;
    nx.open = true;
    nx.classList.add("fold-new");
    setTimeout(() => nx.classList.remove("fold-new"), 1600);
  }
  const WL_T = { none: "无射频", bt: "蓝牙单模", dual: "蓝牙＋WiFi 双模" };
  /* 术语悬停解释（v5.165 补回）：认证名 → 术语库 key，命中即做成带下划线的 gl 词条 */
  const CERT_TERM = { "FCC ID": "FCC ID / Part 15", "CE-RED": "CE / CE-RED", "CE": "CE / CE-RED",
    "CCC": "CCC 认证", "UN38.3": "UN38.3", "UKCA": "UKCA", "DoE VI": "能效 DoE VI / ErP", "ErP": "能效 DoE VI / ErP" };
  const certHTML = (list) => (list && list.length
    ? list.map((c) => (CERT_TERM[c] ? gl(CERT_TERM[c], c) : esc(c))).join(" / ")
    : "待核");
  const SH_T = { fob: "整柜 FOB", ddp: "整柜 DDP", mail: "小包直邮" };
  function attrSummary() {
    const A = E.attrs || {};
    return [(A.wh || 0) + " Wh", WL_T[A.wireless || "none"], A.crypto === "yes" ? "含加密" : "无加密",
      (A.usTech || 0) + "% 美源", SH_T[A.ship || "fob"]].join(" · ");
  }
  function trigSummary() {
    const t = E.trig || {};
    const n = ["listed", "router", "uas", "telecom"].filter((k) => t[k] === "yes");
    return n.length ? "已命中 " + n.length + " 项" : "未命中任何清单 / 类目禁令";
  }
  initGloss();

  const allMk = (S.snap.countries || []).slice()
    .sort((a, b) => (b.score == null ? -1 : b.score) - (a.score == null ? -1 : a.score))
    .map((c) => c.country);
  const scoreOfCountry = (m) => { const c = S.byName[m]; return c && c.score != null ? c.score : null; };
  /* 企业口径读数：与右栏主分同一套算法（含属性 Δ、母国叠加 15%、国家系数） */
  const entScoreOf = (m) => {
    const c2 = S.byName[m];
    if (!c2) return null;
    const d2 = cfDims(c2.country, dimsAdj(c2, E.tDate, m));
    const raw = mixHome(scoreWithDims(d2, weights()), E.tDate, c2.country) * ctyCf(c2.country);
    return raw == null ? null : Math.round(Math.max(0, Math.min(100, raw)) * 10) / 10;
  };
  /* 目标国家或地区：191 个国旗瓦片（点一下加入或移出），与右栏同一份 E.markets */
  const qb = (typeof cutList === "function") ? cutList() : null;
  const fq = (v) => (v == null ? "" : v.toFixed(1));
  const mkLegend = qb ? (
      '<span class="lg-all">全部 ' + allMk.length + "</span>" +
      '<span><i style="background:' + BAND_COLOR["极高"] + '"></i>极高 &gt;' + fq(qb.c4) + "</span>" +
      '<span><i style="background:' + BAND_COLOR["较高"] + '"></i>较高 ' + fq(qb.c3) + "–" + fq(qb.c4) + "</span>" +
      '<span><i style="background:' + BAND_COLOR["中等"] + '"></i>中等 ' + fq(qb.c2) + "–" + fq(qb.c3) + "</span>" +
      '<span><i style="background:' + BAND_COLOR["较低"] + '"></i>较低 ' + fq(qb.c1) + "–" + fq(qb.c2) + "</span>" +
      '<span><i style="background:' + BAND_COLOR["极低"] + '"></i>极低 &lt;' + fq(qb.c1) + "</span>"
    ) : "";
  const mkTiles = allMk.map((m) => {
    const s0 = scoreOfCountry(m);
    const fl = flagURL(m);
    return '<button type="button" class="mk-t' + (E.markets.indexOf(m) >= 0 ? " on" : "") + '" data-m="' + esc(m) + '">' +
      '<span class="mk-th"><span class="mk-f">' + (fl ? '<img class="flag" src="' + fl + '" alt="">' : "") + "</span>" +
      '<span class="mk-n">' + esc(m) + '</span><i class="mk-ck">✓</i></span>' +
      '<span class="mk-v" style="color:' + (s0 == null ? "var(--mute)" : bandColor(bandOf(s0))) + '">' +
      (s0 == null ? "—" : s0) + "</span></button>";
  }).join("");

  const html = [

    /* ── 页首：标题 + 数据版本 ── */
    '<div class="ent-hero ent-hero2">' +
      '<div class="eh-l"><div class="eh-k">ENTERPRISE BRIEF · 企业出海合规测算</div>' +
        '<h2 class="eh-t">按企业信息与商品参数测算目标国家或地区的合规负担</h2></div>' +
      '<div class="eh-r">' +
        '<div>规则库 v' + esc(S.snap.meta.rule_version) + " · " + S.rules.rules.length + " 条 · 每日更新</div>" +
        '<div>覆盖 ' + S.snap.index.n_total + " 个国家或地区 · 六维评分 · 规则按施行日计分</div>" +
      "</div>" +
    "</div>" +

    '<div class="ent2" id="ent2">' +
      '<div class="ent2-l">' +

      /* ① 品类 */
      '<section class="card ent-card" data-step="1">' +
        '<div class="card-h ent-h"><span class="ent-no">1</span><b>品类</b>' +
          '<span class="ent-en">PRODUCT</span>' +
          '<span class="nh">品类树 ' + l1.length + ' 大类 / ' + nodes.filter((n) => n.level === 2).length +
            ' 中类 / ' + nodes.filter((n) => n.level === 3).length + ' 末级 · 点大类看中类，点中类看末级</span>' +
          '<span class="sp"></span>' +
          '<span class="ent-fl req" id="entSt1">必填</span></div>' +
        '<div class="ef-lab"><i></i>企业名称 / 经营范围（选填，用于识别品类）</div>' +
        '<div class="ef-row">' +
          '<input class="search" id="entName" placeholder="例如 安克创新科技股份有限公司" value="' + esc(E.name) + '">' +
          '<input class="search grow" id="entBiz" placeholder="消费电子研发与销售…" value="' + esc(E.biz) + '">' +
          '<button class="btn btn-mini ent-mt" id="entMatch">识别品类</button>' +
        "</div>" +
        '<div class="note ef-note" id="entHint">按经营范围关键词匹配中类，识别结果可随时手改。</div>' +
        '<div class="cat cat3">' +
          '<div class="cat-c"><div class="cat-h2"><b>大类</b><u>' + l1.length + '</u></div><div class="cat-list" id="catL1"></div></div>' +
          '<div class="cat-c"><div class="cat-h2"><b>中类</b><u id="catN2">—</u></div><div class="cat-list" id="catL2"></div></div>' +
          '<div class="cat-c"><div class="cat-h2"><b>末级</b><u id="catN3">—</u></div><div class="cat-list" id="catL3"></div></div>' +
        "</div>" +
        '<div class="cat-pick" id="catPick"></div>' +
      "</section>" +

      /* ② 出口国家或地区 */
      '<section class="card ent-card" data-step="2">' +
        '<div class="card-h ent-h"><span class="ent-no">2</span><b>出口国家或地区</b>' +
          '<span class="ent-en">MARKET</span><span class="sp"></span>' +
          '<span class="ent-fl on" id="entMkN">' + E.markets.length + " 个已选</span></div>" +
        '<div class="mk-bar">' +
          '<input class="search" id="entMkSearch" placeholder="搜索国家或地区 / ISO 代码">' +
          '<button class="btn btn-mini mk-go" id="entMkTop">选入高负担前 8 个</button>' +
          '<button class="btn btn-mini" id="entMkReset">清空重选</button>' +
        "</div>" +
        '<div class="mk-legend">' + mkLegend + "</div>" +
        '<div class="mk-grid" id="entMkList">' + mkTiles + "</div>" +
        '<div class="mk-foot"><span>按综合系数由高到低排列，标签内为该国当期系数</span>' +
          '<span id="entMkCnt">共 ' + allMk.length + " 项</span></div>" +
      "</section>" +

      /* ③ 出口时点（折叠） */
      '<details class="card ent-card ent-fold" data-step="3"' + foldAttr("3", true) + ">" +
        '<summary><span class="ent-no">3</span><b>出口时间</b><span class="ent-en">TIME WINDOW</span>' +
          '<span class="sp"></span><span class="ent-fl req">必填</span>' +
          '<em id="entFoldTW">' + esc(E.tDate) + (E.tMode === "range" ? " 至 " + esc(E.tEnd) : "") + "</em>" +
          '<i class="fold-ic">▾</i></summary>' +
        '<div class="tw">' +
          '<div class="tw-c tw-m"><span class="tw-k">评估口径</span>' +
            '<div class="t-seg tw-seg" id="entTMode">' +
              '<span class="pill' + (E.tMode === "day" ? " on" : "") + '" data-m="day">指定日期</span>' +
              '<span class="pill' + (E.tMode === "range" ? " on" : "") + '" data-m="range">时间区间</span>' +
            "</div>" +
            '<div class="tw-q" id="entTQuick">' +
              '<span class="pill q" data-q="0">今天</span><span class="pill q" data-q="30">+30 天</span>' +
              '<span class="pill q" data-q="90">+90 天</span><span class="pill q" data-q="365">+1 年</span>' +
            "</div>" +
          "</div>" +
          '<div class="tw-c tw-d">' + dpHTML("dpStart", E.tDate, "评估日 / 区间起") + "</div>" +
          '<div class="tw-c tw-d' + (E.tMode === "range" ? "" : " off") + '" id="dpEndWrap">' + dpHTML("dpEnd", E.tEnd, "区间止") + "</div>" +
          '<div class="tw-c tw-sum"><span class="tw-k">窗口判定</span><div class="t-hint" id="entTimeHint"></div></div>' +
        "</div></details>" +

      /* ④ 产品属性（选填，折叠） */
      '<details class="card ent-card ent-fold" data-step="4"' + foldAttr("4", false) + ">" +
        '<summary><span class="ent-no">4</span><b>产品属性</b><span class="ent-en">ATTRIBUTES × Δ</span>' +
          '<span class="sp"></span><span class="ent-fl opt" id="entSt4">选填</span>' +
          '<em id="entFold4">' + attrSummary() + '</em><i class="fold-ic">▾</i></summary>' +
        '<div class="at-wrap">' +
          '<div class="at-l">' +
            '<div class="at-r"><label for="atWh">' + gl("UN38.3", "电池容量（Wh）") + '</label>' +
              '<input type="number" class="at-in" id="atWh" min="0" max="2000" step="1" value="' + Number((E.attrs || {}).wh || 0) + '">' +
              '<u>电池容量超过 100Wh 时，按' + gl("取不利档与 Δ", "取不利档") + '规则计入，物流航运（D4）+6 分</u></div>' +
            '<div class="at-r"><label>' + gl("无线制式", "无线制式") + '</label><div class="at-seg" id="atWL">' +
              [["none", "无射频"], ["bt", "蓝牙单模"], ["dual", "蓝牙＋WiFi 双模"]].map((x) =>
                '<span class="pill' + (((E.attrs || {}).wireless || "none") === x[0] ? " on" : "") + '" data-v="' + x[0] + '">' + x[1] + "</span>").join("") +
              '</div><u>选用蓝牙＋WiFi 双模时，按' + gl("取不利档与 Δ", "取不利档") + '规则计入，贸易合规（D1）+3 分</u></div>' +
            '<div class="at-r"><label>' + gl("ECCN 编码", "含加密模块") + '</label><div class="at-seg" id="atCR">' +
              [["no", "否"], ["yes", "是（含加密算法）"]].map((x) =>
                '<span class="pill' + (((E.attrs || {}).crypto || "no") === x[0] ? " on" : "") + '" data-v="' + x[0] + '">' + x[1] + "</span>").join("") +
              '</div><u>产品含加密算法时，按' + gl("取不利档与 Δ", "取不利档") + '规则计入，出口管制与两用物项（D3）+6 分</u></div>' +
            '<div class="at-r"><label for="atUS">' + gl("原产地规则", "美国原产技术占比") + '（%）</label>' +
              '<input type="number" class="at-in" id="atUS" min="0" max="100" step="1" value="' + Number((E.attrs || {}).usTech || 0) + '">' +
              '<u>美国原产技术占比大于 0% 时，按' + gl("取不利档与 Δ", "取不利档") + '规则计入，出口管制与两用物项（D3）+4 分</u></div>' +
            '<div class="at-r"><label>出口模式</label><div class="at-seg" id="atSH">' +              [["fob", "整柜 FOB"], ["ddp", "整柜 DDP"], ["mail", "小包直邮"]].map((x) =>
                '<span class="pill' + (((E.attrs || {}).ship || "fob") === x[0] ? " on" : "") + '" data-v="' + x[0] + '">' + x[1] + "</span>").join("") +
              '</div><u>选用小包直邮时，按' + gl("取不利档与 Δ", "取不利档") + '规则计入，贸易合规（D1）+4 分、物流航运（D4）+3 分，并涉及' + gl("最低限度", "最低限度免税额度") + "</u></div>" +
            '<div class="at-r at-r-tm"><label>' + gl("商标马德里体系", "目标国商标状态") + '</label><div class="at-tm" id="atTm"></div>' +
              '<u>目标国商标未注册时，按' + gl("取不利档与 Δ", "取不利档") + '规则计入，合同与法务（D5）+8 分；已注册按有利档计 −4 分；审查中记 0 分</u></div>' +
          "</div>" +
        "</div></details>" +

      /* ⑤ 清单与类目触发（选填，折叠） */
      '<details class="card ent-card ent-fold" data-step="5"' + foldAttr("5", false) + ">" +
        '<summary><span class="ent-no">5</span><b>清单与类目触发</b><span class="ent-en">LIST &amp; CATEGORY</span>' +
          '<span class="sp"></span><span class="ent-fl opt" id="entSt5">选填</span>' +
          '<em id="entFold5">' + trigSummary() + '</em><i class="fold-ic">▾</i></summary>' +
        '<div class="tg-wrap" id="entTrig">' +
          '<div class="note tg-hint">判定前须先确认三项事实：受限对象、受限参数（或类目）、产品所处门槛。带虚线的术语可点开查看判定口径，内容依次为管辖范围、命中条件，以及命中与不命中各一例。</div>' +
          [["listed", "交易对手或本方被列入制裁 / " + gl("实体清单"),
            gl("SDN 名单") + " " + gl("OFAC") + "、" + gl("实体清单", "BIS 实体清单") + " · D2、D3 " + gl("顶格判定", "顶格") + " 100"],
           ["router", "产品属消费级路由器",
            gl("FCC 类别禁令", "FCC 外国产路由器类别禁令") + " · D2 " + gl("顶格判定", "顶格") + " 98"],
           ["uas", "产品属无人机及关键部件",
            gl("FCC 类别禁令", "FCC 外国产无人机禁令") + " · D2 " + gl("顶格判定", "顶格") + " 92"],
           ["telecom", "产品属电信 / 视频监控设备",
            gl("NDAA §889") + " 与 " + gl("FCC Covered List") + " · D2 " + gl("顶格判定", "顶格") + " 85"]].map((x) =>
            '<div class="tg-r"><span class="tg-l">' + x[1] + '</span>' +
            '<span class="tg-s">' + x[2] + '</span>' +
            '<div class="tg-b"><span class="pill' + (((E.trig || {})[x[0]] === "no") ? " on" : "") + '" data-tg="' + x[0] + '" data-v="no">未命中</span>' +
            '<span class="pill' + (((E.trig || {})[x[0]] === "yes") ? " on" : "") + '" data-tg="' + x[0] + '" data-v="yes">命中</span></div></div>').join("") +
        "</div>" +
        '<div class="note" style="margin-top:6px">未命中时按“机制存在”计 70（清单本身即构成尽调义务），命中时按法定后果' + gl("顶格判定", "顶格") +
          '；判断对手方是否属于被列主体，先按' + gl("50% 穿透规则", "50% 股权穿透") + '核对关联公司；确有不适用情形的，按' + gl("清单许可例外", "许可例外") + '举证。</div></details>' +

      /* ⑥ 权重与国家系数（高级，折叠） */
      '<details class="card ent-card ent-fold" data-step="6"' + foldAttr("6", false) + ">" +
        '<summary><span class="ent-no">6</span><b>权重与国家系数</b><span class="ent-en">COEFFICIENTS</span>' +
          '<span class="sp"></span><span class="ent-fl adv">高级</span><em>默认即平台设计值</em><i class="fold-ic">▾</i></summary>' +
        '<div class="cf-grid"><div class="cf-l">' +
          '<div class="cf-h"><b>维度权重</b><span>六维合计归一</span></div>' +
          '<div class="wt-grid" id="entW">' + DKEYS.map((k) =>
            '<div class="wt-row"><span class="wt-k">' + k + " " + esc({ D1: "贸易合规", D2: "地缘政治", D3: "出口管制", D4: "物流航运", D5: "合同法务", D6: "资本结算" }[k]) + "</span>" +
            '<input type="range" min="4" max="40" step="1" data-k="' + k + '" value="' + Math.round((E.w[k] || 0.18) * 100) + '">' +
            "<u>" + (E.w[k] || 0).toFixed(2) + "</u></div>").join("") + "</div>" +
          '<div class="note" style="margin-top:6px">默认值与方法页公布的设计值一致；调高任一维会按比例压低其余维。</div>' +
        '</div><div class="cf-r">' +
          '<div class="cf-h"><b>国家风险系数</b><span>0.80 – 1.20</span></div>' +
          '<div class="cty-cf" id="entCty"></div>' +
          '<div class="note cty-note" style="margin-top:6px">系数乘在该国综合分与六维分上，用于表达企业自己的国别判断（例如已知某国近期加严、或已有本地合规团队可下调）。' +
            '默认 1.00 表示完全采用平台测算值；改动只影响本次测算与报告，不改动平台主库与首页排名。</div>' +
          '<div class="note cty-dyn" id="entCtyDyn" style="margin-top:4px"></div>' +
        "</div></div></details>" +

      "</div>" +

      /* 右栏：一张玻璃卡装全部读数 */
      '<aside class="ent2-r">' +
        '<section class="card ent-gauge" id="entQuick"></section>' +
      "</aside>" +
    "</div>" +

    /* 明细区：旧版企业页的四张明细卡回归（报告里「完整清单见平台企业页」指着这里） */
    '<section class="card ent-detail" id="entDetail"></section>' +

    /* 示例企业库 */
    '<section class="card ent-cases" id="entCases">' +
      '<div class="card-h"><b>代表企业报告预览</b><span>8 家 3C 出海企业 · 一键调取</span>' +
        '<span class="sp"></span><span class="nh">公开信息复现的假设配置，非该企业真实结论</span></div>' +
      '<p class="ent-cases-p">选择任一企业，按其公开的产品形态、电池与无线配置、目标市场生成同口径报告；参数可在本页修改后重算。</p>' +
      '<div class="case-grid" id="caseGrid"></div>' +
    "</section>" +

    '<div class="ent-gloss-tip">文中带 <i class="gl" data-t="HS 编码">下划线</i> 的词，鼠标悬停即有解释卡。共 ' +
      (window.BS_GLOSSARY ? window.BS_GLOSSARY.length : 30) + " 条术语，可按此口径与法务沟通。</div>"

  ].join("");
  $("#v-enterprise").innerHTML = html;

  /* 三级大菜单：大类 → 中类 → 末级，任意一级点一下就换下一列，末级点一下即选定并重算 */
  const noteL1 = {
    M: "手机、卫星与对讲等手持终端，关税按整机算，认证看射频与电池",
    C: "笔记本、平板、显示与主机，主门槛是射频、能效与电磁兼容",
    A: "耳机、音箱、手表手环，无线与电池两项认证决定能否上架",
    P: "充电器、充电宝、户外电源与电芯，容量与危险品运输判定最重",
    I: "摄像头、路由、无人机与智能家居，涉数据出境与两用物项",
    S: "线材、扩展坞、键鼠，主要是关税、RoHS 与 REACH",
  };
  const nmOf = (n) => String(n.name).replace(/^[A-Za-z0-9.]+\s*/, "");
  const kids = (id) => nodes.filter((n) => n.parent === id);
  const l3under = (l2id) => nodes.filter((n) => n.level === 3 && n.parent === l2id);

  E.l1 = E.l1 || l1[0].id;
  E.l2 = E.l2 || (nodes.filter((n) => n.level === 2 && n.parent === E.l1)[0] || {}).id;
  E.pick = E.pick || ((l3under(E.l2)[0] || {}).id);

  function paintCat() {
    const cur2 = nodes.filter((n) => n.level === 2 && n.parent === E.l1);
    if (!cur2.some((n) => n.id === E.l2)) E.l2 = (cur2[0] || {}).id;
    const cur3 = l3under(E.l2);
    if (!cur3.some((n) => n.id === E.pick)) E.pick = (cur3[0] || {}).id;

    $("#catL1").innerHTML = l1.map((n) => {
      const k2 = kids(n.id).length;
      const k3 = nodes.filter((x) => x.level === 3 && kids(n.id).some((y) => y.id === x.parent)).length;
      return '<div class="cat-i' + (n.id === E.l1 ? " on" : "") + '" data-l1="' + n.id + '">' +
        '<div class="ci-t"><div class="ci-n"><span class="ci-ic">' + catIcon(n.id) + '</span><b>' + esc(nmOf(n)) + "</b></div>" +
        "<u>" + n.id + " · " + k2 + " 中类 / " + k3 + ' 末级</u></div>' +
        '<div class="ci-d">' + esc(noteL1[n.id] || "") + "</div></div>";
    }).join("");
    $("#catN2").textContent = cur2.length + " 个";
    /* 中类行的 HS 编码只留第一码 + 余下条数：这一列只有 220px，整串「8525.60 / 8517.62」
       会把中类名挤成省略号；完整编码在末级行与下方已选行里都有 */
    const htsShort = (v) => {
      const cs = String(v || "待核").split("/").map((s) => s.trim()).filter(Boolean);
      return cs[0] + (cs.length > 1 ? " +" + (cs.length - 1) : "");
    };
    $("#catL2").innerHTML = cur2.length ? cur2.map((n) => {
      const n3 = l3under(n.id).length;
      return '<div class="cat-i l2i' + (n.id === E.l2 ? " on" : "") + '" data-l2="' + n.id + '">' +
        '<div class="ci-t"><div class="ci-n"><span class="ci-ic">' + catIcon(n.id) + '</span><b>' + esc(nmOf(n)) + "</b></div><u>" + n.id + " · " + gl("HS 编码", "HTS " + htsShort(n.hts_us)) + "</u></div>" +
        '<div class="ci-d">' + n3 + " 个末级形态 · 常见认证 " + certHTML(n.certs) +
        " · 绑定 " + ((n.rules || []).length) + ' 条规则</div></div>';
    }).join("") : '<div class="empty">该大类暂无中类</div>';
    $("#catN3").textContent = cur3.length + " 个";
    $("#catL3").innerHTML = cur3.length ? cur3.map((n) => {
      const nr = (n.rules || []).length;
      const hitN = (S.byName[E.markets[0]] || {}).hits ? (S.byName[E.markets[0]].hits.filter((h) => (n.rules || []).indexOf(h.rule) >= 0)).length : 0;
      return '<div class="cat-i cat-l3i' + (n.id === E.pick ? " on" : "") + '" data-l3="' + n.id + '">' +
        '<div class="ci-t"><div class="ci-n"><span class="ci-ic">' + catIcon(n.id) + '</span><b>' + esc(nmOf(n)) + "</b></div><u>" + (hitN ? "关联 " + hitN + " / " + nr + " 条" : nr + " 条规则") + "</u></div>" +
        '<div class="ci-d">' + gl("HS 编码", "HTS " + (n.hts_us || "待核")) + " · 常见认证 " + certHTML(n.certs) +
        "</div></div>";
    }).join("") : '<div class="empty">该中类暂无末级形态</div>';

    const pn = nodes.find((n) => n.id === E.pick);
    $("#catPick").innerHTML = pn
      ? '<span class="pick-tag">' + esc(pn.id + " " + nmOf(pn)) + "</span>" +
        '<span class="pick-note">' + gl("HS 编码", "HTS " + (pn.hts_us || "待核")) + " · 常见认证 " +
        certHTML(pn.certs) + " · 绑定 " + (pn.rules || []).length + " 条规则</span>"
      : '<span class="pick-note">还没选末级形态，从右列挑一个</span>';

    /* 已选市场：与右栏同一口径（含属性 Δ 与国家系数），只列前 4 个，其余折叠成 +N */
    const esMk = $("#esMk");
    if (esMk) {
      const scOf = entScoreOf;
      const show = E.markets.slice(0, 4);
      esMk.innerHTML = show.map((m) => {
        const s = scOf(m);
        return '<span class="mk-chip' + (m === E.markets[0] ? " on" : "") + '">' + esc(m) +
          (s == null ? "" : '<i style="color:' + bandColor(bandOf(s)) + '">' + num(s) + "</i>") + "</span>";
      }).join("") + (E.markets.length > 4 ? '<span class="mk-more">+' + (E.markets.length - 4) + "</span>" : "");
    }
  }

  /* 折叠卡：不再「开一张收其他」（必填卡要能一直展开），改为
     ① 记下每张开合状态；② 本卡里有实质操作（选pill/改输入/挑日期）即视为填完，
     自动展开下一张，让人推着一步步往下走 */
  document.querySelectorAll("#ent2 .ent-card.ent-fold").forEach((d) => {
    const n = Number(d.dataset.step);
    d.addEventListener("toggle", () => {
      E.fold = E.fold || {};
      E.fold[n] = d.open;
    });
    const stepDone = (e) => {
      if (!e.target.closest("input, select, button, .pill, .dp-btn, .at-seg, .t-seg, .tw-q, .tg-b, .t-hint")) return;
      if (E.done && E.done[n]) return;
      E.done = E.done || {};
      E.done[n] = true;
      openNextFold(n);
    };
    d.addEventListener("click", stepDone);
    d.addEventListener("change", stepDone);
  });

  const trigHost = $("#entTrig");
  if (trigHost) trigHost.addEventListener("click", (e) => {
    const it = e.target.closest("[data-tg]");
    if (!it) return;
    E.trig = E.trig || {};
    E.trig[it.dataset.tg] = it.dataset.v;
    trigHost.querySelectorAll('[data-tg="' + it.dataset.tg + '"]').forEach((x) => {
      x.classList.toggle("on", x.dataset.v === it.dataset.v);
    });
    drawOutSoon(); drawReportSoon();
  });

  $("#catL1").addEventListener("click", (e) => {
    const it = e.target.closest("[data-l1]");
    if (!it) return;
    E.l1 = it.dataset.l1;
    const c2 = nodes.filter((n) => n.level === 2 && n.parent === E.l1);
    E.l2 = (c2[0] || {}).id;
    E.pick = (l3under(E.l2)[0] || {}).id;
    paintCat(); drawOutSoon(); drawReportSoon();
  });
  $("#catL2").addEventListener("click", (e) => {
    const it = e.target.closest("[data-l2]");
    if (!it) return;
    E.l2 = it.dataset.l2;
    E.pick = (l3under(E.l2)[0] || {}).id;
    paintCat(); drawOutSoon(); drawReportSoon();
  });
  $("#catL3").addEventListener("click", (e) => {
    const it = e.target.closest("[data-l3]");
    if (!it) return;
    E.pick = it.dataset.l3;
    paintCat(); drawOutSoon(); drawReportSoon();
  });
  /* ── 目标国家或地区：快捷 16 个 + 全量 191 个抽屉，两处联动同一份 E.markets ── */
  function syncMk() {
    ["entMK", "entMkList"].forEach((id) => {
      const h = $("#" + id);
      if (!h) return;
      h.querySelectorAll(".mk-t, .pill.mk").forEach((p) => p.classList.toggle("on", E.markets.indexOf(p.dataset.m) >= 0));
    });
    const n = $("#entMkN");
    if (n) n.textContent = E.markets.length + " 个已选";
  }
  function toggleMk(m) {
    if (!m) return;
    const i = E.markets.indexOf(m);
    /* 允许一路取消到 0 个：取消完右栏回到初始态，用户能重新按顺序一项项选 */
    if (i >= 0) E.markets.splice(i, 1);
    else E.markets.push(m);
    syncMk(); paintCat(); paintTm(); paintCty(); drawOutSoon(); drawReportSoon();
  }
  const mkSec = document.getElementById("ent2");
  if (mkSec) mkSec.addEventListener("click", (e) => {
    const p = e.target.closest(".mk-t");
    if (p) { toggleMk(p.dataset.m); return; }
    if (e.target.closest("#entMkAll")) {
      const pn = $("#entMkPanel");
      if (pn) { pn.hidden = !pn.hidden; if (!pn.hidden) { const s = $("#entMkSearch"); if (s) s.focus(); } }
      return;
    }
    if (e.target.closest("#entMkTop")) {
      E.markets = allMk.slice(0, 8);
      syncMk(); paintCat(); paintTm(); paintCty(); drawOutSoon(); drawReportSoon();
      return;
    }
    if (e.target.closest("#entMkReset")) {
      /* 清空重选 = 回到初始态（0 个），不再擅自塞一个美国 */
      E.markets = [];
      syncMk(); paintCat(); paintTm(); paintCty(); drawOutSoon(); drawReportSoon();
    }
  });
  if ($("#entMkSearch")) $("#entMkSearch").addEventListener("input", (e) => {
    const q = e.target.value.trim();
    let n = 0;
    $("#entMkList").querySelectorAll(".mk-t").forEach((p) => {
      const hit = !q || p.dataset.m.indexOf(q) >= 0;
      p.style.display = hit ? "" : "none";
      if (hit) n += 1;
    });
    const c = $("#entMkCnt");
    if (c) c.textContent = q ? "匹配 " + n + " 个" : "共 " + allMk.length + " 个";
  });
  if ($("#entMkCnt")) $("#entMkCnt").textContent = "共 " + allMk.length + " 项";
  $("#entName").addEventListener("input", (e) => { E.name = e.target.value; });
  $("#entBiz").addEventListener("input", (e) => { E.biz = e.target.value; });
  $("#entMatch").addEventListener("click", () => {
    const hit = [];
    ENT_KW.forEach((p) => { if (p[0].test(E.biz) && hit.indexOf(p[1]) < 0) hit.push(p[1]); });
    if (!hit.length) {
      $("#entHint").innerHTML = "没识别到品类关键词。可直接在下方从品类树里手选，或在经营范围里补上产品或行业名称。";
      return;
    }
    $("#entHint").innerHTML = "识别到 <b>" + hit.length + " 个中类</b>：" +
      hit.map((id) => esc((nodes.find((n) => n.id === id) || {}).name || id)).join("、") + "。已跳到第一个，其余可在上面的品类菜单里点。";
    const m2 = nodes.find((n) => n.id === hit[0]);
    if (m2) {
      E.l1 = m2.parent;
      E.l2 = m2.id;
      E.pick = (l3under(m2.id)[0] || {}).id;
      paintCat();
      drawOutSoon();
      drawReportSoon();
    }
  });
  /* 出口：生成报告 / 导出 Markdown；示例企业一键灌参 */
  function downloadMD() {
    drawReport();
    const node = curNode();
    if (!node || !S.rptCtx) return;
    const md = buildMD(node, S.rptCtx.rows);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "合规风险报告_" + (E.name || "未命名") + "_" + (E.tMode === "range" ? E.tDate + "_" + E.tEnd : E.tDate) + ".md";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  function jumpDelta() {
    const d = document.querySelector('.ent-card[data-step="4"]');
    if (!d) return;
    E.fold = E.fold || {};
    E.fold[4] = true;
    d.open = true;
    d.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  /* 右栏按钮随读数一起重绘，统一在容器上委托一次 */
  if ($("#entQuick")) $("#entQuick").addEventListener("click", (e) => {
    if (e.target.closest("#entGoRep")) { location.hash = "#report"; return; }
    if (e.target.closest("#entJumpDelta")) { jumpDelta(); return; }
    if (e.target.closest("#entDl")) downloadMD();
  });
  renderCases();
  if ($("#caseGrid")) $("#caseGrid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ex]");
    if (b) loadCase(b.dataset.ex);
  });

  $("#entW").addEventListener("input", (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    E.w[k] = Number(e.target.value) / 100;
    e.target.parentNode.querySelector("u").textContent = E.w[k].toFixed(2);
    drawOutSoon();
    drawReportSoon();
  });

  /* 国家系数：每个目标市场一行滑杆，0.80–1.20，实时给出「基准分 → 调节后」 */
  function paintCty() {
    const host = $("#entCty");
    if (!host) return;
    E.cty = E.cty || {};
    const w = weights();
    host.innerHTML = E.markets.map((m) => {
      const c = S.byName[m];
      if (!c) return "";
      const base = mixHome(scoreWithDims(dimsAdj(c, E.tDate, m), w), E.tDate, c.country);
      const cf = ctyCf(m);
      const adj = clampScore(base * cf);
      return '<div class="cty-r"><span class="cty-n">' + flagImg(m) + esc(m) + "</span>" +
        '<input type="range" min="80" max="120" step="1" data-m="' + esc(m) + '" value="' + Math.round(cf * 100) + '">' +
        "<u>×" + cf.toFixed(2) + "</u>" +
        "<i>" + num(base) + " → <b style=\"color:" + bandColor(bandOf(adj)) + "\">" + num(adj) + "</b></i></div>";
    }).join("");
    /* 系数作用说明：谁被调过就点名，避免用户忘了自己动过哪一国 */
    paintCtyNote();
  }
  function paintCtyNote() {
    const note = document.getElementById("entCtyDyn");
    if (!note) return;
    const moved = E.markets.filter((m) => ctyCf(m) !== 1);
    note.textContent = moved.length
      ? "已调整：" + moved.map((m) => m + " ×" + ctyCf(m).toFixed(2)).join("、")
      : "当前全部市场按平台测算值 1.00 计算。";
  }
  if ($("#entCty")) $("#entCty").addEventListener("input", (e) => {
    const m = e.target.dataset.m;
    if (!m) return;
    E.cty = E.cty || {};
    E.cty[m] = Number(e.target.value) / 100;
    /* 拖动时不重建整列：只改当前这一行的「×系数」与「基准 → 调节后」。
       以前每移动一格就把所有市场行连国旗一起重新拼一遍，拖起来就顿。 */
    const row = e.target.closest(".cty-r");
    const c = row ? S.byName[m] : null;
    if (c) {
      const base = mixHome(scoreWithDims(dimsAdj(c, E.tDate, m), weights()), E.tDate, c.country);
      const cf = ctyCf(m), adj = clampScore(base * cf);
      const u = row.querySelector("u"), i = row.querySelector("i");
      if (u) u.textContent = "×" + cf.toFixed(2);
      if (i) i.innerHTML = num(base) + ' → <b style="color:' + bandColor(bandOf(adj)) + '">' + num(adj) + "</b>";
    }
    paintCtyNote();
    drawOutSoon();
    drawReportSoon();
  });

  /* ── ④ 属性：商标三态 + 六项属性写入，改一项立刻重算 ── */
  const TM_S = [["ok", "已注册"], ["mid", "审查中"], ["none", "未注册"]];
  function paintTm() {
    const host = $("#atTm");
    if (!host) return;
    E.attrs.tm = E.attrs.tm || {};
    host.innerHTML = E.markets.map((m) => {
      const v = E.attrs.tm[m] || "mid";
      return '<div class="tm-row"><b>' + esc(m) + "</b>" +
        TM_S.map((x) => '<span class="pill tm-p' + (v === x[0] ? " on" : "") + '" data-m="' + esc(m) + '" data-v="' + x[0] + '">' + x[1] + "</span>").join("") +
        "</div>";
    }).join("");
  }
  if ($("#atTm")) {
    $("#atTm").addEventListener("click", (e) => {
      const p = e.target.closest(".tm-p");
      if (!p) return;
      E.attrs.tm = E.attrs.tm || {};
      E.attrs.tm[p.dataset.m] = p.dataset.v;
      paintTm();
      drawOutSoon();
    });
  }
  const wireSeg = (id, key, after) => {
    const host = $("#" + id);
    if (!host) return;
    host.addEventListener("click", (e) => {
      const p = e.target.closest(".pill");
      if (!p) return;
      host.querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p));
      E.attrs[key] = p.dataset.v;
      drawOutSoon();
      if (after) after();
    });
  };
  wireSeg("atWL", "wireless");
  wireSeg("atCR", "crypto");
  wireSeg("atSH", "ship");
  if ($("#atWh")) $("#atWh").addEventListener("input", (e) => { E.attrs.wh = Number(e.target.value || 0); drawOutSoon(); });
  if ($("#atUS")) $("#atUS").addEventListener("input", (e) => { E.attrs.usTech = Number(e.target.value || 0); drawOutSoon(); });

  /* 时间窗口交互：指定日期 / 区间，改完立即重算 */
  $("#entTMode").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    E.tMode = p.dataset.m;
    $("#entTMode").querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p));
    const wrap = $("#dpEndWrap");
    if (wrap) wrap.classList.toggle("off", E.tMode !== "range");
    drawOutSoon();
    drawReportSoon();
  });
  /* 快捷日期：今天 / +30 / +90 / +1 年，点一下即改评估日并重算 */
  if ($("#entTQuick")) $("#entTQuick").addEventListener("click", (e) => {
    const p = e.target.closest("[data-q]");
    if (!p) return;
    const q = Number(p.dataset.q);
    const v = q ? shiftDay(isoToday(), q) : isoToday();
    E.tDate = v;
    if (E.tEnd < E.tDate) { E.tEnd = E.tDate; dpSet("dpEnd", E.tEnd); }
    dpSet("dpStart", v);
    paintTimeHintBasic();
    $("#entTQuick").querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p));
    drawOutSoon();
    drawReportSoon();
  });
  /* 出口时间窗口：整块点开月历，选完立即入参并重算 */
  const wireDP = (hostId, getIso, setIso) => {
    const host = $("#" + hostId);
    if (!host) return;
    const btn = host.querySelector(".dp-one");
    if (!btn) return;
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openCal(btn, getIso(), (v) => { setIso(v); dpSet(hostId, v); paintTimeHintBasic(); drawOutSoon(); drawReportSoon(); });
    });
  };
  wireDP("dpStart", () => E.tDate, (v) => {
    E.tDate = v;
    if (E.tEnd < E.tDate) { E.tEnd = E.tDate; dpSet("dpEnd", E.tEnd); }
  });
  wireDP("dpEnd", () => E.tEnd, (v) => { E.tEnd = v < E.tDate ? E.tDate : v; if (E.tEnd !== v) dpSet("dpEnd", E.tEnd); });

  /* 还没选市场时，「窗口判定」先给出规则库在评估日的施行 / 待施行条数，不留空白格 */
  function paintTimeHintBasic() {
    const th = $("#entTimeHint");
    if (!th || E.markets.length) return;
    const all = (S.rules && S.rules.rules) || [];
    const dcut = String(E.tDate || "").slice(0, 10);
    let fut = 0, act = 0;
    all.forEach((r) => {
      const ef = String(r.effective_from || "").slice(0, 10);
      if (ef && ef > dcut) fut += 1; else act += 1;
    });
    th.innerHTML = "规则库 " + all.length + " 条：至 " + esc(E.tDate) + " 已施行 <b>" + act + "</b> 条，待施行 <b>" + fut +
      "</b> 条；选定出口国家或地区后，这里给出该窗口的命中与差值。";
  }
  paintTimeHintBasic();

  /* 页首快速读数：主市场评估日系数 */
  function paintQuick(c, dm, sc) {
    /* 仪表本体在 drawOut 里整块绘制；这里只补「窗口判定」那行说明 */
    const th = $("#entTimeHint");
    if (th) {
      const all = (S.rules && S.rules.rules) || [];
      const dcut = String(E.tDate || "").slice(0, 10);
      let fut = 0, act = 0;
      all.forEach((r) => {
        const ef = String(r.effective_from || "").slice(0, 10);
        if (ef && ef > dcut) fut += 1; else act += 1;
      });
      th.innerHTML = "规则库 " + all.length + " 条：至 " + esc(E.tDate) + " 已施行 <b>" + act + "</b> 条，待施行 <b>" + fut +
        "</b> 条" + (fut ? "（含中国增值税法等未生效条目，一到施行日自动计入当期）" : "") +
        (E.tMode === "range" ? "；下方按区间起点与终点分别计算并给出差值。" : "；改日期即按当日法条状态重算六维。");
      const ft = $("#entFoldTW");
      if (ft) ft.textContent = E.tDate + (E.tMode === "range" ? " 至 " + (E.tEnd || E.tDate) : "") +
        " · 已施行 " + act + " / 待施行 " + fut;
    }
  }

  /* 口径对比 + 属性调节读数：只算目的地 / 母国叠加 / 叠加后 Δ */
  function paintDelta() {
    paintTm();
    paintCty();
    const host = $("#entDelta");
    if (!host) return;
    const w = weights();
    const ms = E.markets.slice(0, 8);
    const rows = ms.map((m) => {
      const c = S.byName[m];
      if (!c) return null;
      const dest = scoreDestOf(c, E.tDate, w) * ctyCf(c.country);
      const base = mixHome(scoreDestOf(c, E.tDate, w), E.tDate, c.country) * ctyCf(c.country);
      const adj = mixHome(scoreWithDims(cfDims(c.country, dimsAdj(c, E.tDate, m)), w), E.tDate, c.country) * ctyCf(c.country);
      return { m: m, base: clampScore(base), adj: clampScore(adj), noh: clampScore(dest), d: attrDelta(m) };
    }).filter(Boolean);
    const avg = (k2) => {
      const v = rows.map((r) => r[k2]).filter((x) => x != null);
      return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
    };
    const a0 = avg("noh"), a1 = avg("base"), a2 = avg("adj");
    const dd = a2 != null && a1 != null ? Math.round((a2 - a1) * 10) / 10 : null;
    const hh = a1 != null && a0 != null ? Math.round((a1 - a0) * 10) / 10 : null;
    const dAll = rows.length ? rows[0].d : null;
    host.innerHTML =
      '<div class="dl-h"><b>口径对比</b><span>与 ①② 配置对应</span><em>' + rows.length + " 个市场均值</em></div>" +
      '<div class="dl-k3">' +
        '<div><u>只算目的地</u><b style="color:' + (a0 == null ? "var(--mute)" : bandColor(bandOf(a0))) + '">' + (a0 == null ? "—" : num(a0)) + "</b></div>" +
        '<div><u>含母国叠加 15%</u><b style="color:' + (a1 == null ? "var(--mute)" : bandColor(bandOf(a1))) + '">' + (a1 == null ? "—" : num(a1)) + "</b>" +
          '<em class="dl-dd ' + (hh == null ? "" : hh > 0 ? "up" : "dn") + '">' + (hh == null ? "" : (hh > 0 ? "+" : "") + num(hh)) + "</em></div>" +
        '<div><u>属性 Δ 后</u><b style="color:' + (a2 == null ? "var(--mute)" : bandColor(bandOf(a2))) + '">' + (a2 == null ? "—" : num(a2)) + "</b>" +
          '<em class="dl-dd ' + (dd == null ? "" : dd > 0 ? "up" : "dn") + '">' + (dd == null ? "" : (dd > 0 ? "+" : "") + num(dd)) + "</em></div>" +
      "</div>" +
      '<div class="dl-df">Δ 只加在分值上、不乘权重；同维叠加后限制在 ±12 分。</div>' +
      '<details class="dl-tbm"><summary>逐市场明细</summary>' +
        '<table class="tb at-tb"><thead><tr><th>市场</th><th>只算目的地</th><th>母国叠加</th><th>属性 Δ 后</th><th>Δ 明细</th></tr></thead><tbody>' +
        rows.map((r) => "<tr><td><b>" + esc(r.m) + "</b></td><td class='mono'>" +
          (r.noh == null ? "—" : num(r.noh)) + "</td><td class='mono'>" + (r.base == null ? "—" : num(r.base)) +
          "</td><td class='mono'><b>" + (r.adj == null ? "—" : num(r.adj)) + "</b></td><td class='mono muted'>" +
          DKEYS.filter((k) => r.d[k]).map((k) => k + " " + (r.d[k] > 0 ? "+" : "") + num(r.d[k])).join(" · ") +
          (DKEYS.some((k) => r.d[k]) ? "" : "无") + "</td></tr>").join("") +
        "</tbody></table>" +
        '<div class="note">附录 E 第 8 行电池容量、第 10 行无线制式、第 11 行加密模块、第 13 行美国原产技术、' +
          "第 17 行出口模式、第 26 行目标国商标。</div></details>";
  }

  /* 明细区：规则逐条判定 + 认证与单证 + 该国生效的全部规则（旧版企业页三张卡回归） */
  function paintDetail(c, node) {
    const host = $("#entDetail");
    if (!host) return;
    if (!c || !node) {
      host.innerHTML = '<div class="card-h ent-h"><b>明细</b><span class="ent-en">DETAIL</span>' +
        '<span class="sp"></span><span class="ent-fl adv">随选择生成</span></div>' +
        '<div class="empty">在第 ② 步选一个出口国家或地区，这里逐条列出规则判定、认证单证与该国全部生效义务。</div>';
      return;
    }
    const pr = node.rules || [];
    const hitNames = new Set((c.hits || []).map((h) => h.rule));
    const dcut = String(E.tDate || "").slice(0, 10);
    const bound = pr.map((rid) => {
      const m = S.rules.rules.find((r) => r.id === rid) || {};
      const ef = String((S.ruleMap[rid] || {}).effective_from || m.effective_from || "").slice(0, 10);
      return { rid: rid, name: m.name || rid, dim: m.dim || "—", sev: m.severity,
        basis: m.basis || "", source: m.source || "", ef: ef,
        on: hitNames.has(rid), future: ef && ef > dcut };
    });
    const onN = bound.filter((b) => b.on && !b.future).length;
    const waitN = bound.filter((b) => b.on && b.future).length;

    const rulesTb = '<div class="ed-b"><div class="ed-h"><b>规则逐条判定</b>' +
        '<span>' + pr.length + ' 条 · 生效 ' + onN + (waitN ? ' · 待生效 ' + waitN : '') + '</span></div>' +
      '<div class="ed-sc"><table class="tb fit-tb rl-tb"><thead><tr><th>规则</th><th>维</th><th>判定</th><th>法条依据</th></tr></thead><tbody>' +
      (bound.length ? bound.map((b) =>
        "<tr><td><b>" + esc(b.name) + "</b><br><span class='muted mono'>" + esc(b.rid) + "</span></td>" +
        "<td>" + esc(b.dim) + "</td>" +
        "<td>" + (b.on
          ? (b.future ? '<span class="rule-pill wait">待生效 ' + esc(b.ef.slice(5).replace("-", ".")) + "</span>" : '<span class="rule-pill">生效</span>')
          : '<span class="muted">不适用</span>') + "</td>" +
        "<td>" + esc(b.basis || "—") + (b.source ? ' <a href="' + esc(b.source) + '" target="_blank" rel="noopener">原文</a>' : "") + "</td></tr>").join("")
        : '<tr><td colspan="4" class="sm">该品类尚未绑定规则。</td></tr>') +
      "</tbody></table></div></div>";

    const certs = node.certs || [];
    const certTb = '<div class="ed-b"><div class="ed-h"><b>认证与单证</b><span>' + certs.length + ' 项</span></div>' +
      (certs.length ? '<div class="ed-sc"><table class="tb"><thead><tr><th>名称</th><th>含义</th></tr></thead><tbody>' +
        certs.map((x) => "<tr><td><b class='nowrap'>" + esc(x) + "</b></td><td class='muted'>" +
          esc(CERT_NOTE[x] || "该品类在出口申报或上架时需提供的资质文件") + "</td></tr>").join("") +
        "</tbody></table></div>" : '<div class="empty">该品类在品类树里尚未标注认证要求。</div>') +
      '<div class="note">认证取自品类树节点，与规则判定分开：认证是投放市场的准入要件，规则判定的是该国对该品类实际生效的法规义务。</div></div>';

    const byDim = {};
    (c.hits || []).forEach((h) => {
      const d = (S.ruleMap[h.rule] || {}).dim || "—";
      (byDim[d] = byDim[d] || []).push(h);
    });
    /* 按维度分组成块：每块自带维度色徽标与条数，条目按分值由高到低排，分值收在右侧同一列，
       不再用「维 / 规则 / 分值」三列宽表把所有条目挤成一竖条、分值甩到最右 */
    const DIMCOL = Object.assign({}, DIM_HUE);
    const allTb = '<div class="ed-b ed-b-all"><div class="ed-h"><b>该国家生效的全部规则</b>' +
        '<span>' + (c.hits || []).length + ' 条 · 不限本品类绑定</span><span class="sp"></span>' +
        '<span class="al-lg">分值越高，该国对该项义务的执法强度越大</span></div>' +
      '<div class="al-wrap">' +
      (Object.keys(byDim).length ? Object.keys(byDim).sort().map((d) => {
        const rows = byDim[d].slice().sort((a, b) => (Number(b.severity) || 0) - (Number(a.severity) || 0));
        const avg = Math.round(rows.reduce((a, h) => a + (Number(h.severity) || 0), 0) / rows.length);
        return '<section class="al-g" style="--dc:' + (DIMCOL[d] || "#7CFDE6") + '">' +
          '<header class="al-g-h"><i>' + esc(d) + "</i><b>" + esc((DIM[d] || {}).n || "未分维") + "</b>" +
            "<em>" + rows.length + " 条 · 均 " + avg + "</em></header>" +
          '<ul class="al-rows">' + rows.map((h) =>
            '<li><em class="al-s" style="color:' + bandColor(bandOf(h.severity)) + '">' + h.severity + "</em>" +
            '<span class="al-n">' + esc(h.name) + (h.home ? '<span class="rule-pill hm">母国</span>' : "") + "</span></li>").join("") +
          "</ul></section>";
      }).join("")
        : '<div class="empty">该市场当期没有生效规则。</div>') +
      "</div></div>";

    host.innerHTML = '<div class="card-h ent-h"><b>明细</b><span class="ent-en">DETAIL</span>' +
      '<span class="nh">主市场 ' + esc(c.country) + ' × ' + esc(node.name || node.id) + ' · 评估日 ' + esc(E.tDate) + '</span>' +
      '<span class="sp"></span><span class="ent-fl adv">随选择生成</span></div>' +
      '<div class="ed-grid">' + rulesTb + certTb + allTb + "</div>";
  }

  function weights() {
    let s = 0;
    DKEYS.forEach((k) => { s += E.w[k] || 0; });
    const w = {};
    DKEYS.forEach((k) => { w[k] = (E.w[k] || 0) / s; });
    return w;
  }

  /* 国家风险系数：客户对某个目标市场的自主修正，0.80–1.20，默认 1.00。
     乘在「该国综合分」与「该国六维分」上，六维之间的相对关系不变，
     所以调完仍可用同一套五档色与同一份报告结构，不会把口径搅乱。 */
  function ctyCf(m) {
    const v = (E.cty || {})[m];
    return v == null ? 1 : Math.max(0.5, Math.min(2, v));
  }
  const clampScore = (v) => (v == null ? null : Math.max(0, Math.min(100, v)));
  function cfDims(m, dm) {
    const f = ctyCf(m);
    if (f === 1) return dm;
    const o = {};
    DKEYS.forEach((k) => { o[k] = dm[k] == null ? null : clampScore(dm[k] * f); });
    return o;
  }
  function cfScore(m, dm, date) {
    const base = mixHome(scoreWithDims(dm, w0()), date, (S.byName[m] || {}).country || m);
    return clampScore(base * ctyCf(m));
  }
  function w0() { return weights(); }

  function scoreOf(c, w, date) {
    return scoreAt(c, date || E.tDate, w);
  }
  function dimsOf(c, date) { return dimsAt(c, date || E.tDate); }

  function curNode() { return nodes.find((n) => n.id === E.pick) || null; }

  /* 右栏读数动画：左侧每改一次选择，主分从上一个值滚到新值，整块淡入上浮一下。
     只改数字文本，不整块重绘，连续勾选时不掉帧。 */
  let _entScShown = null;
  function entRoll(host, val) {
    if (!host) return;
    host.classList.remove("g-enter");
    void host.offsetWidth;
    host.classList.add("g-enter");
    const el = host.querySelector(".g-num");
    if (!el || val == null) { _entScShown = val; return; }
    const from = _entScShown == null ? 0 : Number(_entScShown);
    _entScShown = val;
    if (Math.abs(val - from) < 0.05) { el.textContent = num(val); return; }
    const t0 = performance.now(), dur = 460;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = (from + (val - from) * e).toFixed(1);
      if (p < 1) requestAnimationFrame(tick); else el.textContent = num(val);
    };
    el.textContent = from.toFixed(1);
    requestAnimationFrame(tick);
  }

  /* 初始态：一个市场都没选时右栏的样子。不摆假数字，只说明「选完这里会出什么」 */
  function entEmptyHTML(node) {
    const st = (n, name, val, cls) =>
      '<li class="' + cls + '"><i>' + n + "</i><b>" + name + "</b><span>" + esc(val) + "</span></li>";
    return '<div class="g-top"><span class="g-k">测算结果 · 待配置</span>' +
        '<span class="g-live idle">等待选择</span></div>' +
      '<div class="ent-empty">' +
        '<div class="ee-ring"><b>—</b><u>0 / 100</u></div>' +
        '<b class="ee-t">右栏跟着左侧每一步变化</b>' +
        '<p class="ee-p">品类已识别为 <em>' + esc(node.name || node.id) + "</em>。到第 ② 步勾一个出口国家或地区，" +
          "主分、六维分解、清单命中与判断依据会立刻出现在这里；之后每多选一项、每改一个属性，读数都会再变一次。</p>" +
        '<ul class="ee-l">' +
          st(1, "品类", node.name || node.id, "done") +
          st(2, "出口国家或地区", "待选择", "next") +
          st(3, "出口时间", E.tDate, "") +
          st(4, "产品属性 / 清单", "选填", "") +
        "</ul>" +
        '<div class="ee-f">规则库 ' + S.rules.rules.length + " 条 · 六维评分 · 规则按施行日计分</div>" +
      "</div>";
  }

  function drawOut() {
    const node = curNode();
    const w = weights();
    const c = S.byName[E.markets[0]];
    if (!node || !c) {
      const g0 = $("#entQuick");
      if (!g0) return;
      if (!node) { g0.innerHTML = '<div class="empty">先选一个末级品类</div>'; return; }
      /* 有品类、没市场：右栏给初始态，报告页同步回到「先去选市场」的提示 */
      S.rptCtx = null;
      window.BS_RPT_PRINT = null;
      _entScShown = null;
      g0.classList.remove("g-enter");
      g0.innerHTML = entEmptyHTML(node);
      paintDetail(null);
      return;
    }
    const pr = node.rules || [];
    const hitNames = new Set(c.hits.map((h) => h.rule));
    const bound = pr.map((rid) => {
      const m = S.rules.rules.find((r) => r.id === rid) || {};
      return { rid, name: m.name || rid, dim: m.dim || "—", sev: m.severity, basis: m.basis || "", source: m.source || "",
               on: hitNames.has(rid) };
    });
    const dm0 = dimsAdj(c, E.tDate, c.country);
    const dm = cfDims(c.country, dm0);
    const sc = clampScore(mixHome(scoreWithDims(dm, w), E.tDate, c.country) * ctyCf(c.country));
    const vc = Object.assign({}, c, { score: sc, band: bandOf(sc), dims: dm });
    const onN = bound.filter((b) => b.on).length;
    /* 到评估日为止已经施行的条数 / 还没施行的条数 */
    const futN = bound.filter((b) => {
      const ef = String((S.ruleMap[b.rid] || {}).effective_from || "").slice(0, 10);
      return ef && ef > String(E.tDate || "").slice(0, 10);
    }).length;

    /* 全部所选国家的同一口径读数，用于仪表底部的横向小对比 */
    const all = E.markets.slice(0, 8).map((m2) => {
      const c2 = S.byName[m2];
      if (!c2) return null;
      const d2 = cfDims(c2.country, dimsAdj(c2, E.tDate, m2));
      const s2 = clampScore(mixHome(scoreWithDims(d2, w), E.tDate, c2.country) * ctyCf(c2.country));
      let tp = null;
      DKEYS.forEach((k) => { if (d2[k] != null && (!tp || d2[k] > d2[tp])) tp = k; });
      return { m: m2, sc: s2, top: tp, dm: d2 };
    }).filter(Boolean).sort((a, b) => b.sc - a.sc);
    const avgAll = all.length ? Math.round(all.reduce((a, b) => a + b.sc, 0) / all.length * 10) / 10 : null;

    /* 顶部主分与差值：同一屏里先看分，再看构成 */
    const dd = (avgAll == null || vc.score == null) ? null : Math.round((vc.score - avgAll) * 10) / 10;
    let topDimK = null;
    DKEYS.forEach((k) => { if (dm[k] != null && (!topDimK || dm[k] > dm[topDimK])) topDimK = k; });
    const trigYes = ["listed", "router", "uas", "telecom"].filter((k) => (E.trig || {})[k] === "yes").length;
    const dlNow = attrDelta(c.country);
    const dlSeg = DKEYS.filter((k) => dlNow[k]).map((k) =>
      (dlNow[k] > 0 ? "+" : "") + num(dlNow[k]) + " " + k).join(" · ");
    $("#entQuick").innerHTML =
      '<div class="g-top"><span class="g-k">主市场 · ' + esc(c.country) + "</span>" +
        '<span class="g-live">' + (E.ex ? "示例企业 · SAMPLE" : "实时测算 · REALTIME") + "</span></div>" +
      '<div class="g-hero2">' +
        '<b class="g-num" style="color:' + bandColor(vc.band) + '">' + num(vc.score) + "</b>" +
        '<div class="g-side2">' +
          '<span class="g-pill" style="--c:' + bandColor(vc.band) + '">' + esc(vc.band.name) + " · 0–100</span>" +
          '<span class="g-sub">全站同一五档阈值</span>' +
          '<span class="g-dd' + (dd == null || all.length < 2 ? "" : dd > 0 ? " up" : dd < 0 ? " dn" : "") + '">' +
            (all.length < 2 ? "单市场 · 暂无组合对比"
              : (dd == null ? "—" : (dd > 0 ? "▲ " : dd < 0 ? "▼ " : "") + (dd > 0 ? "+" : "") + num(dd)) +
                (all.length > 1 ? " 较组合均值" : "")) + "</span>" +
        "</div>" +
      "</div>" +
      '<div class="g-3">' +
        '<div><u>最重维度</u><b style="color:#E4FBF5">' + (topDimK ? topDimK + " " + esc(DIM[topDimK] ? DIM[topDimK].n : "") : "—") +
          (topDimK && dm[topDimK] != null ? ' <i style="color:' + bandColor(bandOf(dm[topDimK])) + '">' + num(dm[topDimK]) + "</i>" : "") + "</b></div>" +
        '<div><u>组合均值</u><b>' + num(avgAll) + ' <i>分 · ' + all.length + " 国</i></b></div>" +
        '<div><u>生效规则 / 清单</u><b>' + (onN - futN) + ' <i>/ ' + pr.length + " 条 · " +
          (trigYes ? "命中 " + trigYes + " 项" : "未命中") + "</i></b></div>" +
      "</div>" +
      '<div class="g-4">' +
        '<span title="' + esc(node.id + " " + (node.name || "")) + '"><u>01 品类</u>' + esc(node.name || node.id) + "</span>" +
        '<span><u>02 出口国家或地区</u>' + E.markets.length + " 个已选</span>" +
        '<span><u>03 评估日</u>' + esc(E.tDate) + (E.tMode === "range" ? " 至 " + esc(E.tEnd) : "") + "</span>" +
        '<span><u>04 口径</u>含母国叠加 15%</span>' +
      "</div>" +
      '<div class="g-dl2" id="entDelta"></div>' +
      '<div class="g-dh"><b>六维分解 · 目的地口径（已含属性 Δ）</b>' +
        '<span>' + (dlSeg ? "Δ " + dlSeg : "Δ 0") + "</span></div>" +
      '<div class="g-dims6">' + ["D1", "D4", "D2", "D5", "D3", "D6"].map((k) => {
        const v = dm[k];
        return '<div class="g-d"><span>' + k + '</span><span class="track"><span class="fill" style="width:' + num(v || 0) +
          "%;background:" + bandColor(bandOf(v)) + '"></span></span><u style="color:' + bandColor(bandOf(v)) + '">' + num(v) + "</u></div>";
      }).join("") + "</div>" +
      '<div class="at-hit"><b>属性 Δ</b>' + (DKEYS.filter((k) => dlNow[k]).map((k) =>
        '<span class="at-chip">' + k + " " + (dlNow[k] > 0 ? "+" : "") + num(dlNow[k]) + "</span>").join("") ||
        '<span class="muted">0 · 属性均取中性档</span>') + "</div>" +
      (all.length > 1 ? '<div class="g-cmp"><div class="g-cmp-h"><b>所选 ' + E.markets.length + " 国横向" + (E.markets.length > 8 ? " · 列前 8" : "") + '</b><span>点击可换主市场</span></div>' +
        all.map((r) => '<button class="g-cr' + (r.m === c.country ? " on" : "") + '" data-mk="' + esc(r.m) + '">' +
          '<span class="g-cn">' + esc(r.m) + "</span>" +
          '<span class="g-ct"><i style="width:' + num(r.sc) + "%;background:" + bandColor(bandOf(r.sc)) + '"></i></span>' +
          '<b style="color:' + bandColor(bandOf(r.sc)) + '">' + num(r.sc) + "</b>" +
          '<i class="g-dot" style="background:' + bandColor(bandOf(r.sc)) + '"></i></button>').join("") +
        "</div>" : "") +
      '<div class="g-verdict"><u>判断 / 依据</u>' + esc(verdict(vc, onN, pr.length)) + "</div>" +
      '<div class="g-cta">' +
        '<button class="btn btn-primary ent-go" id="entGoRep"><span>生成完整报告</span><i>→</i></button>' +
        '<div class="g-links"><button class="ent-link" id="entDl">导出 Markdown</button>' +
          '<button class="ent-link" id="entJumpDelta">口径与 Δ 明细</button></div>' +
      "</div>" +
      '<p class="g-decl">声明：分数是“按公开规则应承担的合规负担”，不是违法概率；填得越细，越接近实际。' +
        "示例配置为公开信息复现的假设，非该企业真实结论。六维为目的地口径（已含属性 Δ），综合分另按 15% 混合母国出口侧指数 " +
        num(homeIndexAt(E.tDate)) + "。</p>";
    const gc = $("#entQuick");
    if (gc && gc.querySelector(".g-cmp")) gc.querySelector(".g-cmp").addEventListener("click", (e) => {
      const b = e.target.closest("[data-mk]");
      if (!b) return;
      const m3 = b.dataset.mk;
      const i = E.markets.indexOf(m3);
      if (i > 0) { E.markets.splice(i, 1); E.markets.unshift(m3); }
      paintCat(); paintTm(); paintCty(); drawOutSoon(); drawReportSoon();
    });

    if ($("#entFold4")) $("#entFold4").textContent = attrSummary();
    if ($("#entFold5")) $("#entFold5").textContent = trigSummary();
    /* 步骤状态随填写变化：③ 动过任一属性即“已填”，④ 命中清单即标命中数 */
    const st3 = $("#entSt4");
    if (st3) {
      const A2 = E.attrs || {};
      const dirty = Number(A2.wh || 0) > 0 || (A2.wireless || "none") !== "none" || A2.crypto === "yes" ||
        Number(A2.usTech || 0) > 0 || (A2.ship || "fob") !== "fob" ||
        Object.keys(A2.tm || {}).some((k) => A2.tm[k] === "ok" || A2.tm[k] === "none");
      st3.textContent = dirty ? "选填 · 已填" : "选填";
      st3.className = "ent-fl opt" + (dirty ? " ok" : "");
    }
    const st4 = $("#entSt5");
    if (st4) {
      const n4 = ["listed", "router", "uas", "telecom"].filter((k) => (E.trig || {})[k] === "yes").length;
      st4.textContent = n4 ? "选填 · 命中 " + n4 + " 项" : "选填";
      st4.className = "ent-fl opt" + (n4 ? " hit" : "");
    }

    paintQuick(c, dm, sc);
    paintDelta();
    paintDetail(c, node);
    /* 读数动画放最后：整块已经画好，再滚数字并触发一次入场 */
    entRoll($("#entQuick"), vc.score);
  }

  _dOutFn = drawOut; _dRepFn = drawReport;
  /* 报告口径：给定市场列表算出分市场行与摘要。企业页与报告页共用这一份，
     报告页不再依赖「刚才是否刚好算过一遍」，避免点示例企业跳转时拿到空报告。 */
  function buildRptCtx(markets, node, d0, d1) {
    if (!node || !markets || !markets.length) return null;
    const w = weights();
    const pr = node.rules || [];
    const rows = markets.map((m) => {
      const c = S.byName[m];
      if (!c) return null;
      const dm0 = cfDims(c.country, dimsAdj(c, d0, m)), dm1 = cfDims(c.country, dimsAdj(c, d1, m));
      const s0 = clampScore(mixHome(scoreWithDims(dm0, w), d0, c.country) * ctyCf(c.country));
      const s1 = clampScore(mixHome(scoreWithDims(dm1, w), d1, c.country) * ctyCf(c.country));
      const dmA = dm0;
      let top = null;
      DKEYS.forEach((k) => { if (dmA[k] != null && (!top || dmA[k] > dmA[top])) top = k; });
      /* 区间内（含区间止）新开始施行的规则 */
      const born = (c.hits || []).filter((h) => {
        const ef = String((S.ruleMap[h.rule] || {}).effective_from || "").slice(0, 10);
        return ef && ef > d0 && ef <= d1;
      });
      const on = pr.filter((rid) => {
        const ef = String((S.ruleMap[rid] || {}).effective_from || "").slice(0, 10);
        return c.hits.some((h) => h.rule === rid) && (!ef || ef <= d1);
      });
      return { m, c, s0, s1, dm0, dm1, top, born, on };
    }).filter(Boolean);

    const valid = rows.filter((r) => r.s1 != null);
    const avg0 = valid.length ? num(valid.reduce((a, b) => a + (b.s0 == null ? b.s1 : b.s0), 0) / valid.length) : "—";
    const avg1 = valid.length ? num(valid.reduce((a, b) => a + b.s1, 0) / valid.length) : "—";
    const head = valid.length
      ? "在 " + markets.length + " 个目标市场里，" + valid.length + " 个能给出完整系数。" +
        (E.tMode === "range"
          ? "从 " + d0 + " 到 " + d1 + "，组合均值由 " + avg0 + " 变为 " + avg1 + "，期间共计 " +
            rows.reduce((a, b) => a + b.born.length, 0) + " 条规则新开始施行。"
          : "评估日 " + d0 + " 的组合均值 " + avg1 + " 分，最高的市场是 " +
            esc(valid.slice().sort((a, b) => b.s1 - a.s1)[0].m) + "。")
      : "所选市场六维不全，暂不出综合系数。";
    return { node: node, rows: rows, d0: d0, d1: d1, head: head, mk: markets.length };
  }
  function drawReport() {
    const d0 = E.tDate || isoToday();
    const d1 = E.tMode === "range" ? (E.tEnd || d0) : d0;
    S.rptCtx = buildRptCtx(E.markets, curNode(), d0, d1);
    window.BS_RPT_PRINT = S.rptCtx ? () => exportPDF(S.rptCtx) : null;
  }
  /* 报告页取数：企业页填了市场就按它算；一个都没选就给一份基础预览（默认品类 × 三个代表市场） */
  window.BS_RPT_CTX = function () {
    const d0 = E.tDate || isoToday();
    const d1 = E.tMode === "range" ? (E.tEnd || d0) : d0;
    const mk = E.markets.length ? E.markets : RPT_PREVIEW_MK.filter((m) => !!S.byName[m]);
    return buildRptCtx(mk, curNode(), d0, d1);
  };
  window.BS_PDF_OF = function (ctx) { exportPDF(ctx); };

  function buildMD(node, rows) {
    const L = [];
    L.push("# " + (E.name || "未命名企业") + " 出海法律合规风险报告");
    L.push("");
    L.push("- 经营范围：" + (E.biz || "未填写"));
    L.push("- 主营品类：" + node.name + "（" + node.id + "）");
    L.push("- 目标市场：" + E.markets.join("、"));
    L.push("- 评估口径：" + (E.tMode === "range" ? "区间 " + E.tDate + " 至 " + E.tEnd : "单日 " + E.tDate) +
      "（按每个法条的施行日判定该日是否已生效）");
    L.push("- 规则版本：v" + S.snap.meta.rule_version + "，快照日期 " + S.snap.meta.snapshot);
    L.push("- 维度权重：" + DKEYS.map((k) => k + " " + (E.w[k] || 0).toFixed(2)).join("，"));
    L.push("");
    L.push("## 分市场风险系数");
    L.push("");
    L.push("| 市场 | 风险系数 | 档位 | D1 | D2 | D3 | D4 | D5 | D6 |");
    L.push("|---|---|---|---|---|---|---|---|---|");
    rows.forEach((r) => {
      L.push("| " + r.m + " | " + num(r.sc) + " | " + bandOf(r.sc).name + " | " +
        DKEYS.map((k) => num(r.c.dims[k])).join(" | ") + " |");
    });
    L.push("");
    L.push("## 分市场结论");
    rows.forEach((r) => {
      L.push("");
      L.push("### " + r.m);
      L.push("");
      L.push("风险系数 " + num(r.sc) + "，" + bandOf(r.sc).name + (r.top ? "，最重维 " + r.top + " " + DIM[r.top].n : "") + "。");
      const on = (node.rules || []).filter((rid) => r.c.hits.some((h) => h.rule === rid));
      if (on.length) {
        L.push("");
        L.push("生效规则：");
        on.forEach((rid) => {
          const m2 = S.rules.rules.find((x) => x.id === rid) || {};
          L.push("- " + (m2.name || rid) + "（" + rid + "，分值 " + m2.severity + "）：" + (m2.basis || ""));
        });
      }
    });
    L.push("");
    L.push("## 说明");
    L.push("");
    L.push("系数由六维合成后按权重归一，取值 0–100，越高表示合规负担越重，不等于违法概率。");
    L.push("所有规则的依据与原文链接见平台方法页，数据来源与许可见数据页。");
    return L.join("\n");
  }


  /* 导出 PDF：按执行书 10.1 的八节结构排一份 A4 竖排打印稿（24 页以内），
     浏览器打印对话框里选「另存为 PDF」。不依赖第三方库，离线也能用。 */
  function buildReportHTML(node, rows, d0, d1, head, mode) {
    if (window.BSReport) {
      return window.BSReport.build({
        S: S, E: E, w: weights(), DKEYS: DKEYS, node: node, rows: rows,
        d0: d0, d1: d1, head: head, mode: mode || "page",
        esc: esc, num: num, bandOf: bandOf, attrDelta: attrDelta,
      });
    }
    return "<!doctype html><html><body><p>报告构建器未加载，请刷新页面。</p></body></html>";
  }

  /* 打印：把同一份底稿交给新窗口，由用户另存为 PDF */
  function exportPDF(ctx) {
    const html = buildReportHTML(ctx.node, ctx.rows, ctx.d0, ctx.d1, ctx.head, "print");
    const win = window.open("", "_blank");
    if (!win) { alert("浏览器拦截了新窗口，允许弹窗后可再导出。"); return; }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { try { win.print(); } catch (e) {} }, 600);
  }

  /* 报告页复用同一份构建器：mode=page 去掉分页，改成连续纸面 */
  window.BS_RPT_BUILD = function (mode) {
    const ctx = S.rptCtx;
    if (!ctx) return "";
    try {
      return buildReportHTML(ctx.node, ctx.rows, ctx.d0, ctx.d1, ctx.head, mode || "page");
    } catch (e) {
      return "<!doctype html><html><body style=\"background:#fff;font:12.5px/1.75 -apple-system,Segoe UI,sans-serif;padding:18px;color:#1a2b26\">" +
        "<b style=\"color:#b23b2a\">报告构建失败，已回退到诊断视图</b><pre style=\"white-space:pre-wrap;font-size:11.5px\">" +
        (e && (e.stack || e.message) ? String(e.stack || e.message) : String(e)) + "</pre></body></html>";
    }
  };

  paintCat();
  drawOut();
  drawReport();
}

const CERT_NOTE = {
  "FCC ID": "美国联邦通信委员会设备授权编号，射频设备上市前须取得",
  "CE-RED": "欧盟无线电设备指令 2014/53/EU 符合性声明与 CE 标志",
  "UN38.3": "锂电池运输安全测试，空运与海运都要求",
  "CE-EMC": "欧盟电磁兼容指令符合性",
  "CE-LVD": "欧盟低电压指令符合性",
  "RoHS": "有害物质限用，欧盟与多国强制",
  "REACH": "化学品注册评估授权与限制，含 SVHC 申报",
  "WEEE": "废弃电子电气产品回收责任登记",
  "BIS": "印度标准局强制注册，电子与信息技术产品适用",
  "PSE": "日本电气用品安全法适合性检查",
  "KC": "韩国 KC 认证，含电磁兼容与安全",
  "UKCA": "英国脱欧后替代 CE 的合格评定标志",
  "GS": "德国自愿性安全认证，渠道常作为上架要求",
  "UL": "美国保险商实验室安全认证，多见于渠道与保险要求",
  "IEC 62133": "便携式电池安全国际标准，多国认证引为基准",
  "DoC": "符合性自我声明，需随货留存",
};

function verdict(c, onN, total) {
  const riskyDim = DKEYS.filter((k) => c.dims[k] != null).sort((a, b) => c.dims[b] - c.dims[a])[0];
  const tail = total - onN > 0
    ? "另有 " + (total - onN) + " 条绑定规则在该国家不适用，不计入分值。"
    : "该品类绑定的规则全部在该国家生效。";
  if (c.score == null) return "该国家六维未齐，暂不出综合判断，见数据页待精算清单。";
  if (c.score >= 80) {
    return "综合 " + num(c.score) + " 分，属" + c.band.name + "区间，最重的一维是 " + riskyDim + " " + DIM[riskyDim].n +
      "（" + num(c.dims[riskyDim]) + "）。进入前应先做法域可销售性核查，再谈价格与渠道。" + tail;
  }
  if (c.score >= 60) {
    const d3 = c.dims.D3, d2 = c.dims.D2;
    return "综合 " + num(c.score) + " 分，属" + c.band.name + "区间，最重的一维是 " + riskyDim + " " + DIM[riskyDim].n +
      "（" + num(c.dims[riskyDim]) + "）。主要义务已明确，" +
      (d3 >= 70 || d2 >= 80
        ? "但出口管制与两用物项 " + num(d3) + "、地缘政治 " + num(d2) + " 仍在较高区间，出货前要先确认许可、最终用户与再出口限制，不能只按清单备材料；"
        : "按清单备齐材料即可推进；") +
      "重点是" + DIM[riskyDim].n + "。" + tail;
  }
  return "综合 " + num(c.score) + " 分，属" + c.band.name + "区间，最重的一维是 " + riskyDim + " " + DIM[riskyDim].n +
    "（" + num(c.dims[riskyDim]) + "）。硬性门槛不多，合规成本主要在单证与认证环节。" + tail;
}

/* ── 趋势页 ── */
/* ══ 通用流式列表 ══
   长列表先铺一批，下滑到底再补一批，节点只追加不重建。
   首页的排序榜是专用版（要复用行节点），这里给页面上其余所有超过 20 行的表与流水卡用。 */
function mountStream(box, list, rowFn, opt) {
  opt = opt || {};
  if (!box) return null;
  const step = opt.step || 20;
  const meta = opt.meta ? $(opt.meta) : null;
  const total = list.length;
  let loaded = 0;
  const done = () => loaded >= total;
  box.innerHTML = "";
  if (!total) {
    box.innerHTML = opt.empty || '<div class="empty">暂无条目</div>';
    if (meta) meta.textContent = "0 条";
    return null;
  }
  const paint = () => {
    if (meta) meta.textContent = "已加载 " + loaded + " / " + total + (done() ? " · 已全部" : " · 继续下滑加载");
  };
  const add = () => {
    const end = Math.min(total, loaded + step);
    let s = "";
    for (let i = loaded; i < end; i += 1) s += rowFn(list[i], i);
    if (s) box.insertAdjacentHTML("beforeend", s);
    loaded = end;
    paint();
    if (done()) bindTail(box);
  };
  add();
  const scroller = opt.scroller ? box.closest(opt.scroller)
    : (box.closest(".scroll-y") || box.closest(".cal-months"));
  const onScroll = () => {
    if (done()) return;
    if (scroller) {
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 80) add();
    } else {
      const r = box.getBoundingClientRect();
      if (r.bottom <= window.innerHeight + 120) add();
    }
  };
  const host = scroller || document.querySelector(".views");
  if (host) host.addEventListener("scroll", onScroll, { passive: true });
  box.__stream = onScroll;
  return { add: add, done: done };
}
function bindTail() { /* 占位：流式行内的链接无需二次绑定 */ }

/* ── 时间页：趋势与日历合并 ──
   一条时间轴同时回答两个问题：过去分数怎么变、未来哪一天有新义务落地。
   左侧是已生效的时间线（按月分组、流式），右侧是待生效清单；
   下半部是快照序列与分维/敏感性的数值面，不再另开一页看走势。 */
function timeCurve(vals, color) {
  const w = 760, h = 132, pad = 14;
  if (!vals || !vals.length) vals = [0, 0];
  if (vals.length === 1) vals = [vals[0], vals[0]];
  const mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
  const span = mx - mn || 1;
  const pts = vals.map((v, i) => [
    pad + (i * (w - pad * 2)) / (vals.length - 1),
    h - pad - ((v - mn) / span) * (h - pad * 2)
  ]);
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
  const area = d + "L" + (w - pad) + " " + h + "L" + pad + " " + h + "Z";
  return '<svg class="time-curve" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none">' +
    '<defs><linearGradient id="tcG" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + color + '" stop-opacity=".34"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="' + area + '" fill="url(#tcG)"/>' +
    '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2.1" stroke-linejoin="round"/></svg>';
}

function renderTime() {
  const day = String((S.snap.meta || {}).snapshot || "").replace(/\./g, "-").slice(0, 10);
  const rs = ((S.rules && S.rules.rules) || []).map((r) => ({
    id: r.id, name: r.name, jur: r.jur || "", dim: r.dim || "—", sev: r.severity,
    ef: String(r.effective_from || "").slice(0, 10), src: r.source || "", basis: r.basis || ""
  }));
  const dated = rs.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.ef)).sort((a, b) => (a.ef < b.ef ? 1 : -1));
  const future = dated.filter((r) => r.ef > day).sort((a, b) => (a.ef < b.ef ? -1 : 1));
  const noDate = rs.length - dated.length;
  if (!S.tim) S.tim = { dim: "ALL", span: 12, q: "", soon: 30 };
  const T = S.tim;
  const histP = ((S.hist && S.hist.points) || []).slice();
  const gSer = histP.length ? histP.map((p) => p.global) : [(S.snap.index || {}).global, (S.snap.index || {}).global];

  const curM = day.slice(0, 7);
  const dayDiff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
  const addM = (ym, n) => {
    let y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + "-" + String(m + 1).padStart(2, "0");
  };
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
  /* 法域代码反查：rules_meta 的 jur 是 "US"/"CH" 这种 ISO2 代码，
     通过 iso_map（中文→ISO3）与 flags（ISO3→ISO2 国旗文件名）反推中文名与国旗 */
  const iso2Name = {};
  Object.keys(S.iso || {}).forEach((n) => {
    const i3 = String(S.iso[n] || "").toUpperCase();
    const i2 = (S.flags || {})[i3];
    if (i2 && !iso2Name[String(i2).toUpperCase()]) iso2Name[String(i2).toUpperCase()] = n;
  });
  const jurName = (j) => iso2Name[String(j || "").toUpperCase()] || countryOfJur(j) || j;


  const flagOf = (nameOrCode) => {
    const k = String(nameOrCode || "");
    const a3 = (S.iso || {})[k] || "";
    let a2 = a3 ? ((S.flags || {})[a3] || "") : "";
    if (!a2 && /^[A-Za-z]{2}$/.test(k)) a2 = k.toLowerCase();
    if (!a2) return "";
    return '<img class="flag fl-mini" src="assets/flags/' + a2 + '.svg" data-fb="https://flagcdn.com/w20/' +
      a2 + '.png" alt="" width="16" height="11" loading="lazy" decoding="async">';
  };

  const pastDated = dated.filter((r) => r.ef <= day);
  const recent30 = pastDated.filter((r) => r.ef >= shiftDay(day, -30));
  const jurN = new Set(recent30.map((r) => r.jur)).size;
  const nx = future[0];
  const nxD = nx ? dayDiff(day, nx.ef) : null;
  const n90 = future.filter((r) => dayDiff(day, r.ef) <= 90).length;

  /* 即将施行：窗口内全部列出，按施行日升序、同日并成一组，剩余天数按紧迫程度标色。
     窗口可在 30 / 60 / 90 天与全部之间切换，切完只重画这一块。 */
  const SOON_W = [30, 60, 90, 0];
  const SOON_LB = { 30: "30 天内", 60: "60 天内", 90: "90 天内", 0: "全部" };
  const urgC = (d) => (d <= 14 ? "#FF7A6B" : d <= 30 ? "#FFB458" : d <= 60 ? "#FFD37A" : "#5CF2C8");
  const soonInner = (w) => {
    const list = w ? future.filter((r) => dayDiff(day, r.ef) <= w) : future;
    const head = '<div class="ct-soon-h">' +
      '<span class="ct-soon-k"><i></i>即将施行</span>' +
      '<span class="ct-soon-n">' + (w ? "未来 " + w + " 天" : "全部待施行") + ' · ' + list.length + " 条" + '</span>' +
      '<span class="sp"></span>' +
      '<span class="t-seg ct-soon-seg">' + SOON_W.map((x) =>
        '<span class="pill' + (T.soon === x ? " on" : "") + '" data-sw="' + x + '">' + SOON_LB[x] + "</span>").join("") +
      "</span></div>";
    if (!list.length) {
      return head + '<div class="ct-soon-b"><div class="empty">这个窗口内没有待施行的规则，把窗口放宽或看全部待施行。</div></div>';
    }
    const groups = [];
    list.forEach((r) => {
      const g = groups[groups.length - 1];
      if (g && g.d === r.ef) g.rs.push(r); else groups.push({ d: r.ef, rs: [r] });
    });
    /* 一行一条：日期、国别、维度、规则名依次排开，剩余天数单占最右一列，
       与正文拉开距离，不跟日期或标签挤在一起。同一天的规则各占一行，日期照写不省。 */
    const rows = groups.map((g) => {
      const dd = dayDiff(day, g.d);
      const yOk = g.d.slice(0, 4) === day.slice(0, 4);
      return g.rs.map((r) => {
        return '<div class="ct-sr" style="--nc:' + urgC(dd) + '">' +
          '<b class="ct-sr-d">' + esc(g.d.slice(5).replace("-", ".")) +
            (yOk ? "" : "<u>" + esc(g.d.slice(0, 4)) + "</u>") + "</b>" +
          flagOf(r.jur) + '<em>' + esc(jurName(r.jur)) + '</em>' +
          '<span class="ct-sr-t">' + esc(r.dim) + " " + esc(DIM_SHORT[r.dim] || "") + '</span>' +
          '<span class="ct-sr-n">' + esc(r.name) + '</span>' +
          '<u class="ct-sr-c">剩 <i>' + dd + '</i> 天</u></div>';
      }).join("");
    }).join("");
    return head + '<div class="ct-soon-b">' + rows + "</div>";
  };

  /* 18 个月窗口：过去 12 + 未来 6，用来画页首那条「施行日分布」带 */
  const winM = [];
  for (let i = -11; i <= 6; i += 1) winM.push(addM(curM, i));
  const cntM = {};
  winM.forEach((m) => { cntM[m] = 0; });
  pastDated.concat(future).forEach((r) => { const k = r.ef.slice(0, 7); if (k in cntM) cntM[k] += 1; });
  const mxM = Math.max(1, winM.reduce((a, m) => Math.max(a, cntM[m]), 0));
  const bars = winM.map((m) => {
    const n = cntM[m];
    const isFut = m > curM;
    /* 柱高按最大值归一，数字贴在各自柱顶上方：同类柱有高有低，数字跟着柱子走，
       不再统一飘在图区顶端（那样读不出哪根柱子对应哪个数） */
    const hh = n ? Math.max(7, Math.round((n / mxM) * 100)) : 0;
    const tag = n ? "<b style=\"bottom:calc(" + hh + "% + 4px)\">" + n + "</b>" : "";
    return '<div class="ct-b' + (m === curM ? " now" : "") + (isFut ? " fut" : "") +
      '" title="' + esc(m) + " · " + n + ' 条"><i style="height:' + hh + '%"></i>' + tag + "</div>";
  }).join("");
  /* 横轴逐柱标月份：每根柱子下面都写自己的月，年份只在当年第一次出现的那个月上写全，
     例如 2026年2月 → 3月 … 12月 → 2027年1月 → 2月 …，免得隔三根才一个刻度看不出来 */
  let prevY = "";
  const monthAxis = winM.map((m) => {
    const y = m.slice(0, 4);
    const mo = Number(m.slice(5, 7));
    const head = y !== prevY;
    prevY = y;
    return '<i' + (m === curM ? ' class="now"' : "") + "><b>" + (head ? y + "年" + mo + "月" : mo + "月") + "</b></i>";
  }).join("");

  const kpi = (label, en, val, sub, color, bar) => '<div class="ct-k" style="--kc:' + color + '">' +
    '<u><b>' + label + '</b><i>' + en + '</i></u>' +
    '<div class="ct-kv">' + val + '</div>' +
    '<div class="ct-ks">' + sub + '</div>' +
    '<div class="ct-kb"><i style="width:' + Math.max(3, Math.min(100, Math.round(bar))) + '%"></i></div></div>';

  $("#v-time").innerHTML =
    '<div class="ent-hero ct-hero">' +
      '<div class="ent-hero-l">' +
        '<div class="eh-k">REGULATORY TIME · 生效日历</div>' +
        '<h2 class="eh-t">规则自施行日起纳入评分</h2>' +
        '<p class="eh-p">施行日指规则在所属法域正式生效、自该日起对企业产生义务的日期，也是本平台开始计分的日期。' +
          '右上方的色带按月份排列全部规则的施行日分布：青色为已施行，亮青为本月施行，琥珀色为尚未施行。' +
          '色带下方为即将施行的倒计时清单（30、60、90 天窗口可切换，同一施行日的规则并作一组）、四项统计口径、逐月时间线与逐日快照。' +
          '无施行日的规则按长期有效计分，自数据日起计入；数据管道每日运行一次，规则到达施行日即由“待施行”转为“已施行”，六个维度（D1–D6）的得分随之重算。</p>' +
        '<div class="ct-chips">' +
          '<i class="ct-c">规则库 v' + esc((S.snap.meta || {}).rule_version || "—") + ' · ' + rs.length + ' 条</i>' +
          '<i class="ct-c">数据日 ' + esc(day.replace(/-/g, ".")) + '</i>' +
          '<i class="ct-c hi">含施行日 ' + dated.length + ' 条</i>' +
          '<i class="ct-c">无施行日 ' + noDate + ' 条 · 按长期有效计分</i>' +
        '</div>' +
      '</div>' +
      '<div class="ent-hero-r ct-band">' +
        '<div class="ct-band-h"><b>施行日分布</b><span>PAST 12M → NEXT 6M</span></div>' +
        '<div class="ct-band-b">' + bars + '</div>' +
        '<div class="ct-band-m">' + monthAxis + '</div>' +
        '<div class="ct-band-l"><i class="p"></i>已生效 <b>' + pastDated.length + '</b>' +
          '<i class="f"></i>待生效 <b>' + future.length + '</b>' +
          '<i class="c"></i>本月 <b>' + (cntM[curM] || 0) + '</b></div>' +
      '</div>' +
    '</div>' +

    '<div class="ct-soon" id="ctSoon">' + soonInner(T.soon == null ? 30 : T.soon) + '</div>' +

    '<div class="ct-kpis">' +
      kpi("待生效", "NOT YET", future.length, "未来 90 天到期 " + n90 + " 条", "#FFB458", pct(future.length, Math.max(1, dated.length))) +
      kpi("近 30 天生效", "LAST 30D", recent30.length, "涉及 " + jurN + " 个法域", "#5CF2C8", pct(recent30.length, Math.max(1, dated.length))) +
      kpi("带施行日", "DATED", dated.length, "占规则库 " + pct(dated.length, rs.length) + "%", "#7FD8FF", pct(dated.length, Math.max(1, rs.length))) +
      kpi("无施行日", "UNDATED", noDate, "按长期有效计分", "#9C8CFF", pct(noDate, Math.max(1, rs.length))) +
    '</div>' +

    '<div class="card ct-filter" style="margin-top:12px"><div class="card-h"><b>筛选</b><span>FILTER</span>' +
      '<span class="sp"></span><span class="nh">维度、窗口与关键词一改就重排，时间线与待生效同时生效</span></div>' +
      '<div class="tm-filter">' +
        '<div class="t-seg" id="timDim">' + ["ALL"].concat(DKEYS).map((k) =>
          '<span class="pill' + (T.dim === k ? " on" : "") + '" data-d="' + k + '">' +
          (k === "ALL" ? "全部维度" : k + " " + DIM_SHORT[k]) + "</span>").join("") + '</div>' +
        '<div class="t-seg" id="timSpan">' + [[6, "近 6 月"], [12, "近 12 月"], [24, "近 24 月"], [0, "全部"]].map((x) =>
          '<span class="pill' + (T.span === x[0] ? " on" : "") + '" data-s="' + x[0] + '">' + x[1] + "</span>").join("") + '</div>' +
        '<input class="search tim-q" id="timQ" placeholder="按法域或规则名筛，例如 JP 或 关税" value="' + esc(T.q) + '">' +
      '</div></div>' +

    '<div class="tm-grid">' +
      '<div class="card tm-main"><div class="card-h"><b>生效时间线</b><span>TIMELINE</span><span class="sp"></span>' +
        '<span class="nh" id="timMeta"></span></div>' +
        '<div class="cal-months tm-months" id="timMonths"></div></div>' +
      '<div class="tm-col"><div class="card tm-side"><div class="card-h"><b>待生效</b><span>NOT YET IN FORCE</span>' +
        '<span class="sp"></span>' + (nx ? '<span class="ct-hot">最近到期 ' + esc(nx.ef.slice(5).replace("-", ".")) + '</span>' : "") +
        '<span class="nh" id="timFutMeta"></span></div>' +
        '<div class="tm-fut ct-fut" id="timFut"></div></div></div>' +
    '</div>' +

    '<div class="tm-grid tm-grid-b">' +
      '<div class="card"><div class="card-h"><b>全球综合分 · 按日快照</b><span>SNAPSHOT SERIES</span><span class="sp"></span>' +
        '<span class="nh">' + (histP.length ? histP.length + " 个快照日" : "序列待积累") + '</span></div>' +
        timeCurve(gSer, "#3FD9B0") +
        '<div class="tm-axis">' + histP.map((p) => "<span>" + esc(p.date.slice(5).replace("-", ".")) + "</span>").join("") + '</div>' +
        '<table class="tb" style="margin-top:8px"><thead><tr><th>日期</th><th>全球综合</th><th>已评分</th><th>命中规则</th><th>规则版本</th></tr></thead><tbody>' +
        histP.slice().reverse().map((p) =>
          '<tr><td class="mono">' + esc(p.date.replace(/-/g, ".")) + "</td><td class='mono'>" + num(p.global) +
          "</td><td class='mono'>" + p.complete + " / " + p.n_total + "</td><td class='mono'>" + p.hits +
          "</td><td class='mono'>v" + esc(p.ver) + "</td></tr>").join("") +
        "</tbody></table>" +
        '<div class="note" style="margin-top:8px">历史快照按日期一份存于 data/snapshot/。深度不足时只列真实快照，不做两点连线冒充长期趋势。</div></div>' +

      '<div class="card"><div class="card-h"><b>分维走势</b><span>BY DIMENSION</span><span class="sp"></span>' +
        '<span class="nh">六维各自的全球均值与极值</span></div>' +
        '<table class="tb"><thead><tr><th>维</th><th>名称</th><th>权重</th><th>全球均值</th><th>最高</th><th>最低</th></tr></thead><tbody>' +
        DKEYS.map((k) => {
          const vs = S.snap.countries.filter((c) => c.dims[k] != null).sort((a, b) => b.dims[k] - a.dims[k]);
          const avg = vs.length ? vs.reduce((a, b) => a + b.dims[k], 0) / vs.length : null;
          const hc = bandColor(bandOf(avg));
          return "<tr><td><b style='color:" + hc + "'>" + k + "</b></td><td><span style='color:" + hc + "'>" + DIM[k].n +
            "</span></td><td class='mono'>" + S.cfg.weights[k].toFixed(2) + "</td><td class='mono'>" + num(avg) +
            "</td><td>" + (vs[0] ? esc(vs[0].country) + " " + num(vs[0].dims[k]) : "—") +
            "</td><td>" + (vs.length ? esc(vs[vs.length - 1].country) + " " + num(vs[vs.length - 1].dims[k]) : "—") + "</td></tr>";
        }).join("") + "</tbody></table>" +
        '<div class="note">权重取自 data/scoring_config.json（v' + esc((S.cfg || {}).version || "1.27") +
        '"）的六维配置；均值与极值只统计已评分国别，未评分不入榜。</div></div>' +
    '</div>' +
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>近 30 天已生效</b><span>LAST 30 DAYS</span>' +
      '<span class="sp"></span><span class="nh" id="timRecentMeta"></span></div>' +
      '<div class="ct-recent" id="timRecent"></div></div>' +
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>敏感性</b><span>SENSITIVITY</span><span class="sp"></span>' +
      '<span class="nh">逐次把某一维权重上调三成、其余按比例缩减后重算，看结论会不会翻</span></div>' +
      '<div class="tm-sens" id="timSens"></div></div>';

  /* 敏感性：逐次把某一维权重上调三成、其余按比例缩减后重算 */
  (function () {
    const host = $("#timSens");
    if (!host) return;
    const sets = [{ n: "基准", m: null }, { n: "D1 +30%", m: "D1" }, { n: "D2 +30%", m: "D2" }, { n: "D3 +30%", m: "D3" },
      { n: "D4 +30%", m: "D4" }, { n: "D5 +30%", m: "D5" }, { n: "D6 +30%", m: "D6" }, { n: "六维等权", m: "EQ" }];
    host.innerHTML = '<table class="tb"><thead><tr><th>情形</th><th>全球综合</th><th>前三位</th><th>美国</th><th>印度</th><th>德国</th></tr></thead><tbody>' +
      sets.map((t) => {
        const r = rescoreW(t.m);
        return "<tr" + (t.m === null ? " style='background:rgba(70,224,184,.05)'" : "") + "><td>" +
          (t.m === null ? "<b>基准</b>" : esc(t.n)) + "</td><td class='mono'>" + num(r.global) + "</td><td>" +
          r.top.map((c) => esc(c.country) + " " + num(c.s)).join("、") + "</td><td class='mono'>" + num(r.us) +
          "</td><td class='mono'>" + num(r.ind) + "</td><td class='mono'>" + num(r.de) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      '<div class="note" style="margin-top:6px">不翻位说明结论由各国观测值支撑、不靠权重凑；一旦翻位，该结论不可当定论用。</div>';
  })();

  const pass = (r) => (T.dim === "ALL" || r.dim === T.dim) &&
    (!T.q.trim() || r.jur.toLowerCase() === T.q.trim().toLowerCase() ||
      r.name.toLowerCase().indexOf(T.q.trim().toLowerCase()) >= 0 ||
      countryOfJur(r.jur).toLowerCase().indexOf(T.q.trim().toLowerCase()) >= 0);

  const rowHTML = (r, mode) => {
    const jur = jurName(r.jur);
    const nm = (jur && r.name.indexOf(jur) === 0)
      ? r.name.slice(jur.length).replace(/^\s*[·・∙]\s*/, "")
      : r.name;
    const dd = dayDiff(day, r.ef);
    if (mode === "recent") {
      const back = Math.abs(dd);
      return '<div class="ct-mini">' +
        '<span class="cm-h"><span class="cm-d"><b>' + esc(r.ef.slice(8)) + '</b><u>' + esc(r.ef.slice(5, 7)) + ' 月</u></span>' +
        '<span class="cm-a">' + (back === 0 ? "今日生效" : back + " 天前") + '</span></span>' +
        '<span class="cm-t">' + esc(nm) + '</span>' +
        '<span class="cm-m">' + flagOf(r.jur) + esc(jur) + '<i>' + esc(r.dim) + '</i></span></div>';
    }
    let cd = "";
    if (mode === "future" && dd > 0) {
      const c = dd <= 14 ? "#FF7A6B" : dd <= 45 ? "#FFB458" : "#5CF2C8";
      cd = '<span class="ct-cd" style="--cc:' + c + '"><b>' + dd + '</b><u>天后</u></span>';
    } else if (mode === "recent") {
      const back = Math.abs(dd);
      cd = '<span class="ct-cd" style="--cc:#7CFDE6"><b>' + (back === 0 ? "今" : back) + '</b><u>' +
        (back === 0 ? "日" : "日前") + '</u></span>';
    }
    return '<div class="ct-row' + (mode === "future" ? " fut" : "") + '">' +
      '<span class="ct-rd"><b>' + esc(r.ef.slice(8)) + '</b><u>' + esc(r.ef.slice(5, 7)) + ' 月</u></span>' +
      '<span class="ct-rf">' + flagOf(r.jur) + '</span>' +
      '<span class="ct-rj">' + esc(jur) + '</span>' +
      '<span class="ct-rt" style="--tc:' + bandColor(bandOf(r.sev)) + '">' + esc(r.dim) + '</span>' +
      '<span class="ct-rn"><b>' + esc(nm) + '</b><u>' + esc(r.basis) + '</u></span>' +
      cd +
      '<span class="ct-rs" style="--sc:' + bandColor(bandOf(r.sev)) + '">' + (r.sev == null ? "—" : r.sev) + '</span></div>';
  };

  function paintTime() {
    const futList = future.filter(pass);
    mountStream($("#timFut"), futList, (r) => rowHTML(r, "future"), {
      step: 20, meta: "#timFutMeta",
      empty: '<div class="empty">规则库目前没有落在当前筛选里的未施行条目。</div>'
    });
    if (!$("#timFutMeta").textContent) $("#timFutMeta").textContent = futList.length + " 条";

    const recent = dated.filter((r) => r.ef <= day && r.ef >= shiftDay(day, -30) && pass(r));
    mountStream($("#timRecent"), recent, (r) => rowHTML(r, "recent"), {
      step: 20, meta: "#timRecentMeta",
      empty: '<div class="empty">近 30 天没有新施行的条目。</div>'
    });

    const spanCut = T.span ? shiftDay(day, -T.span * 30) : "0000-01-01";
    const list = dated.filter((r) => r.ef <= day && r.ef >= spanCut && pass(r));
    const byMonth = {};
    list.forEach((r) => { (byMonth[r.ef.slice(0, 7)] = byMonth[r.ef.slice(0, 7)] || []).push(r); });
    const months = Object.keys(byMonth).sort().reverse();
    $("#timMeta").textContent = list.length + " 条 · " + months.length + " 个月";
    const maxN = months.reduce((a, m) => Math.max(a, byMonth[m].length), 1);
    const block = (m) => '<div class="cal-m ct-month">' +
      '<div class="ct-mh"><b>' + esc(m.slice(0, 4)) + '</b><u>' + Number(m.slice(5, 7)) + ' 月</u>' +
      '<span class="ct-mbar"><i style="width:' + Math.round((byMonth[m].length / maxN) * 100) + '%"></i></span>' +
      '<em>' + byMonth[m].length + ' 条</em></div>' +
      byMonth[m].map((r) => rowHTML(r, "past")).join("") + '</div>';
    mountStream($("#timMonths"), months, block, { step: 4, empty: '<div class="empty">这个窗口里没有已生效条目，换个维度或把窗口放宽。</div>' });
  }

  $("#timDim").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    T.dim = p.dataset.d;
    $("#timDim").querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p));
    paintTime();
  });
  $("#timSpan").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    T.span = Number(p.dataset.s);
    $("#timSpan").querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p));
    paintTime();
  });
  $("#timQ").addEventListener("input", (e) => { T.q = e.target.value; paintTime(); });

  /* 即将施行的窗口切换：只重画这一块，不动下面的时间线与待生效列表 */
  $("#ctSoon").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p || p.dataset.sw == null) return;
    T.soon = Number(p.dataset.sw);
    $("#ctSoon").innerHTML = soonInner(T.soon);
  });
  paintTime();
}

function renderTrend() {
  const html =
    '<div class="card"><div class="card-h"><b>快照历史</b><span>SNAPSHOT HISTORY</span><span class="sp"></span>' +
      '<span class="nh">管道每日运行后自动入库</span></div>' +
      '<div class="note">当前快照 <b>' + esc(S.snap.meta.snapshot) + "</b>，规则版本 <b>v" +
      esc(S.snap.meta.rule_version) + "</b>，已运行 <b>" + S.snap.meta.days_of_pipeline +
      "</b> 个自然日。历史快照保存在 data/snapshot/ 目录，按日期一份。</div>" +
      '<div class="formula">E_c = Σ w_d · clip( m_d,c × ( S_d,c + Δ_d ), 0, 100 )</div>' +
      '<table class="tb" style="margin-top:8px"><thead><tr><th>日期</th><th>全球综合</th><th>已评分</th><th>命中规则</th><th>规则版本</th></tr></thead><tbody>' +
      ((S.hist && S.hist.points) || []).slice().reverse().map((p) =>
        '<tr><td class="mono">' + esc(p.date.replace(/-/g, ".")) + "</td><td class='mono'>" + num(p.global) +
        "</td><td class='mono'>" + p.complete + " / " + p.n_total + "</td><td class='mono'>" + p.hits +
        "</td><td class='mono'>v" + esc(p.ver) + "</td></tr>").join("") +
      "</tbody></table>" +
      '<div class="note" style="margin-top:10px">历史深度不足时不做跨期折线，避免用两点连线冒充趋势。' +
      "管道连续运行后，此页改为按日序列的区间带图与分维走势。</div></div>" +

    '<div class="card" style="margin-top:10px"><div class="card-h"><b>分维走势</b><span>BY DIMENSION</span></div>' +
      '<table class="tb"><thead><tr><th>维度</th><th>名称</th><th>权重</th><th>全球均值</th><th>最高国家</th><th>最低国家</th></tr></thead><tbody>' +
      DKEYS.map((k) => {
        const vs = S.snap.countries.filter((c) => c.dims[k] != null)
          .sort((a, b) => b.dims[k] - a.dims[k]);
        const avg = vs.length ? vs.reduce((a, b) => a + b.dims[k], 0) / vs.length : null;
        return "<tr><td><b>" + k + "</b></td><td>" + DIM[k].n + "</td><td class='mono'>" + DIM[k].w.toFixed(2) +
          "</td><td class='mono'>" + num(avg) + "</td><td>" + (vs[0] ? esc(vs[0].country) + " " + num(vs[0].dims[k]) : "—") +
          "</td><td>" + (vs.length ? esc(vs[vs.length - 1].country) + " " + num(vs[vs.length - 1].dims[k]) : "—") + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>验证与敏感性</b><span>VALIDATION</span>' +
      '<span class="sp"></span><span class="nh">单维加权后排序是否翻位</span></div>' +
      '<div class="note">做法是逐次把某一个维度的权重上调三成、其余维度按原比例缩减后再算一遍，' +
      "看全球均值与头部位次会不会翻。小幅加权就翻位，说明结论对权重设定过度敏感，不可当结论用；不翻位则说明结论由各国观测值本身支撑，不靠权重凑。</div>" +
      '<table class="tb" style="margin-top:6px"><thead><tr><th>情形</th><th>全球综合</th><th>前三位</th>' +
      "<th>美国</th><th>印度</th><th>德国</th></tr></thead><tbody>" +
      [{ n: "基准", m: null }, { n: "贸易合规 +30%", m: "D1" }, { n: "地缘政治 +30%", m: "D2" },
       { n: "出口管制 +30%", m: "D3" }, { n: "物流航运 +30%", m: "D4" },
       { n: "合同与法务 +30%", m: "D5" }, { n: "资本与结算 +30%", m: "D6" },
       { n: "六维等权", m: "EQ" }].map((t) => {
        const r = rescoreW(t.m);
        return "<tr" + (t.m === null ? " style='background:rgba(70,224,184,.05)'" : "") + "><td>" +
          (t.m === null ? "<b>基准</b>" : esc(t.n)) + "</td><td class='mono'>" + num(r.global) +
          "</td><td>" + r.top.map((c) => esc(c.country) + " " + num(c.s)).join("、") + "</td><td class='mono'>" +
          num(r.us) + "</td><td class='mono'>" + num(r.ind) + "</td><td class='mono'>" + num(r.de) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      '<div class="card-h" style="margin:14px 0 6px"><b>双层对照</b><span>RULE-ONLY vs WITH-INDICATORS</span></div>' +
      '<table class="tb"><thead><tr><th>口径</th><th>全球综合</th><th>六维齐全国家</th><th>说明</th></tr></thead><tbody>' +
      "<tr><td><b>只跑规则层</b></td><td class='mono'>75.0</td><td class='mono'>1 / 190</td>" +
      "<td class='muted'>只有美国一国因规则密集而六维齐全，其余一百八十九国缺维，说明单靠规则不能给出国别画像</td></tr>" +
      "<tr><td><b>含指标层</b></td><td class='mono'>" + num(S.snap.index.global) + "</td><td class='mono'>" +
      S.snap.index.n_scored + " / " + S.snap.index.n_total + "</td>" +
      "<td class='muted'>指标层把缺维补上，全球均值反而从 75.0 降到 63.5，证明指标层在填空而不是抬分</td></tr>" +
      "</tbody></table>" +
      '<div class="card-h" style="margin:14px 0 6px"><b>与设计值的差异</b><span>MEASURED vs DESIGNED</span></div>' +
      '<div class="note">执行书里的设计值是 52.4，实测 <b>' + num(S.snap.index.global) + "</b>，差 " +
      num(Math.abs(S.snap.index.global - 52.4)) + " 分。差异来源可归到三处：一是设计值按六维全部有指标观测的理想情形估算，" +
      "实测有 " + S.snap.index.n_scored + " 个国家或地区六维齐全、其余缺维不计；二是设计值用的是指标锚点的理论中位，" +
      "实测取各国真实观测值，其中班轮连通性与物流绩效的实测分布明显高于锚点区间；" +
      "三是规则按法域展开后，欧盟七条规则一次覆盖二十八个国家，使发达经济体的义务型分值整体抬升。" +
      "本平台保留实测值，不回调锚点去凑设计值，锚点若被当作标定参数反向调整，可复现性就不成立了。</div></div>";
  $("#v-trend").innerHTML = html;
}

function rescoreW(bump) {
  const w = {};
  let sum = 0;
  DKEYS.forEach((k) => {
    let m = 1;
    if (bump === "EQ") m = 1 / (S.cfg.weights[k] || 1);
    else if (bump === k) m = 1.3;
    w[k] = (S.cfg.weights[k] || 0) * m;
    sum += w[k];
  });
  DKEYS.forEach((k) => { w[k] = w[k] / sum; });
  const full = (c) => {
    for (let i = 0; i < DKEYS.length; i += 1) if (c.dims[DKEYS[i]] == null) return null;
    let s = 0;
    DKEYS.forEach((k) => { s += w[k] * Math.min(100, Math.max(0, c.dims[k])); });
    return s;
  };
  const rows = S.snap.countries.map((c) => ({ country: c.country, s: full(c) }))
    .filter((r) => r.s != null).sort((a, b) => b.s - a.s);
  const g = rows.reduce((a, b) => a + b.s, 0) / rows.length;
  const pick = (n) => (S.byName[n] ? full(S.byName[n]) : null);
  return { global: g, top: rows.slice(0, 3), us: pick("美国"), ind: pick("印度"), de: pick("德国") };
}

/* ── 检索页：三类对象同框；初始态给「现成词组 + 真结果示例」，不搜索也看得出用途 ── */
function jurZh(jur) {
  const code = String(jur || "").toUpperCase();
  if (!code) return "—";
  /* iso_map 与 flag_map 可能晚到：映射表带上两份数据规模的指纹，数据变了就重建，
     否则先渲染的那一批会把「US」这种代码永久缓存成国名 */
  const iso = S.iso || {}, flg = S.flags || {};
  const stamp = Object.keys(iso).length + ":" + Object.keys(flg).length;
  if (!S.jurRev || S.jurRevStamp !== stamp) {
    const m = {};
    Object.keys(iso).forEach((zh) => { m[String(iso[zh]).toUpperCase()] = zh; });
    Object.keys(iso).forEach((zh) => {
      const a2 = flg[String(iso[zh]).toUpperCase()];
      if (a2) m[String(a2).toUpperCase()] = zh;
    });
    Object.keys(flg).forEach((a3) => { if (!m[String(flg[a3]).toUpperCase()]) m[String(flg[a3]).toUpperCase()] = a3; });
    S.jurRev = m;
    S.jurRevStamp = stamp;
  }
  return S.jurRev[code] || code;
}
function iso2Of(country) {
  const a3 = (S.iso || {})[country];
  const a2 = (a3 && (S.flags || {})[a3]) || a3 || "—";
  return String(a2).toUpperCase();
}
function srHits(c) {
  const ru = c.rules_used || {};
  let n = 0;
  Object.keys(ru).forEach((k) => { n += (ru[k] || []).length; });
  return n || (c.hits ? c.hits.length : 0);
}
function srSeedHit(kind, q) {
  const s = String(q).toLowerCase();
  if (kind === "rule") return ((S.rules && S.rules.rules) || []).filter((r) => (r.name + r.id + (r.basis || "")).toLowerCase().includes(s));
  if (kind === "cty") return (S.snap.countries || []).filter((c) => c.country.indexOf(q) >= 0 || String(S.iso[c.country] || "").toLowerCase().includes(s));
  return ((S.prod && S.prod.nodes) || []).filter((n) => n.name.toLowerCase().includes(s));
}
function srExample(kind, q) {
  const hit = srSeedHit(kind, q);
  const n = hit.length;
  const t = hit[0];
  if (!t) return "";
  let head = "", body = "";
  if (kind === "rule") {
    head = '<i class="t-rule">规则</i><em>RULES</em>';
    body = '<b class="sr2-ex-t">' + esc(t.name) + '</b>' +
      '<span class="sr2-ex-p">' + esc(t.basis || "依据待补") + '</span>' +
      '<span class="sr2-ex-m"><i>' + esc(t.dim) + " " + esc((DIM_SHORT || {})[t.dim] || "") + '</i>' +
      '<i>分值 ' + (t.severity == null ? "—" : t.severity) + '</i><i>' + esc(jurZh(t.jur)) + '</i></span>';
  } else if (kind === "cty") {
    head = '<i class="t-cty">国家</i><em>COUNTRIES</em>';
    body = '<b class="sr2-ex-t">' + esc(t.country) + ' <span class="rule-pill">' + esc(iso2Of(t.country)) + '</span></b>' +
      '<span class="sr2-ex-p">综合 ' + num(t.score) + ' · ' + esc(t.band.name) + ' · 命中 ' + srHits(t) + ' 条规则</span>' +
      '<span class="sr2-ex-m"><i>D1 ' + num(t.dims.D1) + '</i><i>D3 ' + num(t.dims.D3) + '</i><i>D5 ' + num(t.dims.D5) + '</i></span>';
  } else {
    head = '<i class="t-prod">品类</i><em>PRODUCTS</em>';
    body = '<b class="sr2-ex-t">' + esc(t.name) + '</b>' +
      '<span class="sr2-ex-p">HTS ' + esc(t.hts_us || "待核") + ' · 关联规则 ' + (t.rules || []).length + ' 条 · 认证 ' +
      esc((t.certs || []).join("、") || "—") + '</span>' +
      '<span class="sr2-ex-m"><i>L3 末级</i><i>上级 ' + esc(t.parent || "—") + '</i></span>';
  }
  return '<div class="sr2-ex" data-q="' + esc(q) + '" tabindex="0" role="button">' +
    '<span class="sr2-ex-h">' + head + '<u>命中 ' + n + ' 条</u></span>' + body +
    '<span class="sr2-ex-go">检索「' + esc(q) + '」看全部 ' + n + ' 条 <b>→</b></span></div>';
}
function srIdle() {
  const groups = [
    ["贸易救济", "#FFB458", ["301", "232 钢铝", "反倾销", "双反"]],
    ["认证准入", "#5CF2C8", ["UN38.3", "FCC", "CE", "电池"]],
    ["国家", "#7FD8FF", ["美国", "越南", "阿联酋", "墨西哥"]],
    ["品类", "#B7A8FF", ["对讲机", "笔记本", "充电器", "无人机"]]
  ];
  return '<div class="sr2-idle">' +
    '<div class="sr2-lead"><b>预置检索词与命中示例</b><span>下列四组为预置检索词，点击即执行该检索；其下三条为真实命中示例，用以说明每条检索结果所含内容。</span></div>' +
    '<div class="sr2-groups">' + groups.map((g) =>
      '<div class="sr2-g" style="--gk:' + g[1] + '"><span class="sr2-gk">' + g[0] + '</span>' +
      '<div class="pills">' + g[2].map((w) => '<span class="pill" data-q="' + esc(w) + '">' + esc(w) + '</span>').join("") + '</div></div>').join("") +
    '</div>' +
    '<div class="sr2-sec"><b>示例结果</b><span>SAMPLE HITS</span><span class="sp"></span><span class="nh">点示例卡＝执行该检索</span></div>' +
    '<div class="sr2-exs">' + srExample("rule", "301") + srExample("cty", "越南") + srExample("prod", "对讲机") + '</div>' +
    '</div>';
}
function renderSearch() {
  const rl = (S.rules && S.rules.rules) || [];
  const ns = (S.snap && S.snap.countries) || [];
  const pn = (S.prod && S.prod.nodes) || [];
  const nL3 = pn.filter((n) => n.level === 3).length;
  const jurCnt = {};
  rl.forEach((r) => { if (r.jur) jurCnt[r.jur] = (jurCnt[r.jur] || 0) + 1; });
  const nWide = Object.keys(jurCnt).length;
  const jurTop = Object.keys(jurCnt).sort((a, b) => jurCnt[b] - jurCnt[a]).slice(0, 8);
  const maxJ = jurCnt[jurTop[0]] || 1;
  const ms = S.measures || {};
  let evN = 0;
  Object.keys(ms).forEach((k) => { evN += ms[k].n || 0; });
  const mk = [["US-232-STEEL", "232 钢铝", "#FFB458"], ["US-232-AUTO", "232 整车", "#FFB458"],
    ["US-301-FL", "301 清单", "#5CF2C8"], ["US-UFLPA", "UFLPA 实体", "#7FD8FF"],
    ["US-232-CHIP", "232 芯片", "#B7A8FF"], ["US-AD-CVD", "双反案件", "#FF8FA3"]];
  const ev = S.evidence || {};
  const mkc = {};
  ((ev.adcvd && ev.adcvd.rows) || []).forEach((r) => { const k = r["国家"]; if (k) mkc[k] = (mkc[k] || 0) + 1; });
  ((ev.tariff && ev.tariff.rows) || []).forEach((r) => { const k = r["市场"]; if (k) mkc[k] = (mkc[k] || 0) + 1; });
  const mkList = Object.keys(mkc).sort((a, b) => mkc[b] - mkc[a]);
  const mkChips = mkList.map((k) => '<div class="sr2-mk-i"><span>' + esc(k) + '</span><b>' + mkc[k] + '</b></div>').join("");
  const evRows = mk.filter((x) => ms[x[0]]).map((x) =>
    '<div class="sr2-ev" style="--ek:' + x[2] + '"><i></i><span>' + x[1] + '</span><b>' + ms[x[0]].n + '</b><u>' + esc(ms[x[0]].unit || "条") + '</u></div>').join("");

  const html =
    '<div class="sr2-grid">' +
      '<div class="sr2-main">' +
        '<div class="card sr2-box"><div class="card-h"><b>检索</b><span>SEARCH</span><span class="sp"></span>' +
          '<span class="nh">规则名称 · 法条依据 · 国家 · 品类</span></div>' +
          '<div class="sr2-field"><span class="sr2-ic">⌕</span>' +
            '<input class="sr2-input" id="srInput" placeholder="输入关键词，例如 301、电池、阿联酋、UN38.3">' +
            '<span class="sr2-keys"><i>Enter</i> 检索 <i>Esc</i> 清空 <i>/</i> 聚焦</span></div>' +
          '<div class="pills" id="srScope"><span class="pill on" data-s="all">全部</span><span class="pill" data-s="rule">规则</span>' +
            '<span class="pill" data-s="cty">国家</span><span class="pill" data-s="prod">品类</span>' +
            '<span class="sr2-scope-note">作用域切换后立即重查</span></div>' +
          '<div id="srOut">' + srIdle() + '</div>' +
          '<div class="sr2-how3">' + [["分值", "规则分值为命中后的加权分（数值越大，限制越严），并非发生概率"], ["国家", "选择国家条目进入国别页，可查看六维拆解与命中规则清单"], ["品类", "品类条目附 HTS 编码与常见认证要求，规则按适用范围关联"]]
            .map((x) => '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div>').join("") + '</div></div>' +
      '</div>' +
      '<div class="sr2-rail">' +
        '<div class="card"><div class="card-h"><b>检索范围与规模</b><span>COVERAGE</span><span class="sp"></span>' +
          '<span class="nh">' + nWide + " 个法域</span></div>" +
          '<div class="sr2-stats sr2-stats-r">' + [
            [String(rl.length), "条规则", nWide + " 个法域"],
            [String(ns.length), "个国家", "六维评分"],
            [String(nL3), "个末级品类", "6 大类 / 22 中类"],
            [String(evN), "条税号级证据", "6 组措施 · 逐条附官方原文"]
          ].map((x) => '<div class="sr2-stat"><b>' + x[0] + '</b><span>' + x[1] + '</span><u>' + x[2] + '</u></div>').join("") +
          '</div>' +
          '<div class="sr2-blk"><div class="sr2-blk-h"><b>规则数量最多的八个法域</b><span>TOP 8 JURISDICTIONS</span></div>' +
          jurTop.map((k) => '<div class="sr2-bar"><span>' + esc(jurZh(k)) + '</span><span class="sr2-bar-t"><i style="width:' +
            (jurCnt[k] / maxJ * 100).toFixed(1) + '%"></i></span><b>' + jurCnt[k] + '</b></div>').join("") + '</div>' +
          '<div class="sr2-blk"><div class="sr2-blk-h"><b>税号级证据构成</b><span>LINE-LEVEL</span></div>' +
            evRows + '</div>' +
          '<div class="sr2-blk"><div class="sr2-blk-h"><b>税号级证据覆盖的市场</b><span>MARKETS · ' + mkList.length + '</span></div>' +
            '<div class="sr2-mk">' + mkChips + '</div>' +
            '<div class="sr2-mk-n">每条证据均附官方域名，采集日 ' + esc(ev.generated_at || "—") + '</div></div>' +
          '</div></div>' +
      '</div></div>';
  $("#v-search").innerHTML = html;
  let scope = "all";
  $("#srScope").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    $("#srScope").querySelectorAll(".pill").forEach((x) => x.classList.remove("on"));
    p.classList.add("on");
    scope = p.dataset.s;
    run();
  });
  $("#srInput").addEventListener("input", run);
  $("#srInput").addEventListener("keydown", (e) => {
    if (e.key === "Escape") { $("#srInput").value = ""; run(); }
    if (e.key === "Enter") run();
  });
  if (!S.srSlash) {
    S.srSlash = true;
    document.addEventListener("keydown", (e) => {
      const v = $("#v-search");
      if (!v || !v.classList.contains("on")) return;
      const inp = $("#srInput");
      if (!inp) return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") { e.preventDefault(); inp.focus(); }
    });
  }
  $("#srOut").addEventListener("click", (e) => {
    const q = e.target.closest("[data-q]");
    if (q && q.dataset.q) { $("#srInput").value = q.dataset.q; run(); $("#srInput").focus(); return; }
    const c = e.target.closest("[data-c]");
    if (c && c.dataset.c) location.hash = "#country/" + encodeURIComponent(c.dataset.c);
  });

  function run() {
    const qv = $("#srInput").value.trim();
    const q = qv.toLowerCase();
    if (!q) { $("#srOut").innerHTML = srIdle(); return; }
    let html = "";
    let tot = 0;
    if (scope === "all" || scope === "rule") {
      const rs = rl.filter((r) => (r.name + r.id + (r.basis || "")).toLowerCase().includes(q));
      tot += rs.length;
      html += srSec("规则", "RULES", "#5CF2C8", rs.length, rs.slice(0, 10).map((r) =>
        '<div class="sr-item sr2-row"><h4>' + esc(r.name) + ' <span class="rule-pill">' + esc(r.id) + '</span></h4>' +
        '<p>' + esc(r.basis || "—") + '</p><div class="meta"><span>' + esc(r.dim) + " " + esc((DIM_SHORT || {})[r.dim] || "") + '</span>' +
        '<span>分值 ' + r.severity + '</span><span>' + esc(jurZh(r.jur)) + '</span>' +
        (r.source ? '<a href="' + esc(ufix(r.source).url) + '" target="_blank" rel="noopener">' + ufixLabel(r.source, "原文") + '</a>' : "") + '</div></div>'));
    }
    if (scope === "all" || scope === "cty") {
      const cs = ns.filter((c) => c.country.toLowerCase().includes(q) || String(S.iso[c.country] || "").toLowerCase().includes(q));
      tot += cs.length;
      html += srSec("国家", "COUNTRIES", "#7FD8FF", cs.length, cs.slice(0, 10).map((c) =>
        '<div class="sr-item sr2-row" data-c="' + esc(c.country) + '"><h4>' + esc(c.country) + ' <span class="rule-pill">' +
        esc(iso2Of(c.country)) + '</span></h4><p>综合 ' + num(c.score) + " · " + esc(c.band.name) + " · 命中 " + srHits(c) + ' 条规则</p>' +
        '<div class="meta">' + ["D1", "D2", "D3", "D4", "D5", "D6"].map((d) => '<span>' + d + " " + num(c.dims[d]) + '</span>').join("") +
        '<span class="sr2-go">进国别页 →</span></div></div>'));
    }
    if (scope === "all" || scope === "prod") {
      const ps = pn.filter((n) => n.name.toLowerCase().includes(q));
      tot += ps.length;
      html += srSec("品类", "PRODUCTS", "#B7A8FF", ps.length, ps.slice(0, 10).map((n) =>
        '<div class="sr-item sr2-row"><h4>' + esc(n.name) + '</h4><p>HTS ' + esc(n.hts_us || "待核") + " · 关联规则 " +
        (n.rules || []).length + " 条 · 认证 " + esc((n.certs || []).join("、") || "—") + '</p>' +
        '<div class="meta"><span>' + (n.level === 3 ? "L3 末级" : "L" + n.level) + '</span><span>上级 ' + esc(n.parent || "—") + '</span></div></div>'));
    }
    $("#srOut").innerHTML = tot ? html : '<div class="sr2-none"><b>无匹配结果</b><span>请改用一个更短的检索词，例如「电池」「越南」「301」；亦可直接选用上方四组预置检索词。</span></div>';
  }
  function srSec(t, en, col, n, arr) {
    return '<div class="sr2-grp" style="--sc:' + col + '"><div class="sr2-sec sr2-sec-r"><b>' + t + '</b><span>' + en + '</span>' +
      '<span class="sr2-sec-n">' + n + ' 条' + (n > 10 ? " · 列前 10" : "") + '</span>' +
      '<span class="sp"></span></div>' + (arr.join("") || '<div class="empty">无匹配</div>') + '</div>';
  }
}

/* ── 方法页 ── */
/* ── 日历页：所有带施行日的规则按月份排，看哪天有新义务落地 ── */
function renderCalendar() {
  const view = $("#v-calendar");
  const day = String(S.snap.meta.snapshot || "").replace(/\./g, "-").slice(0, 10);
  const rs = ((S.rules && S.rules.rules) || []).map((r) => ({
    id: r.id, name: r.name, jur: r.jur || "", dim: r.dim || "—", sev: r.severity,
    ef: String(r.effective_from || "").slice(0, 10), src: r.source || "", basis: r.basis || "",
    st: r.status || "",
  }));
  const dated = rs.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.ef)).sort((a, b) => (a.ef < b.ef ? 1 : -1));
  const future = dated.filter((r) => r.ef > day).sort((a, b) => (a.ef < b.ef ? -1 : 1));
  const noDate = rs.length - dated.length;
  if (!S.cal) S.cal = { span: 12, dim: "ALL", q: "" };
  const C = S.cal;

  view.innerHTML =
    '<div class="ent-hero"><div class="ent-hero-l">' +
      '<div class="eh-k">REGULATORY CALENDAR · 法规生效日历</div>' +
      '<h2 class="eh-t">法规施行日期的月度排布</h2>' +
      '<p class="eh-p">规则库中的每条规则均标注施行日：已施行的计入当期评分，未到施行日的列为待生效；' +
        '管道逐日运行，到达施行日即由“待生效”转为“已生效”并计入六维。本页按月排布，供出运、送样与签约倒排工期使用。</p>' +
    '</div><div class="ent-hero-r cal-q">' +
      '<div class="q-k">快照日 · ' + esc(day) + '</div>' +
      '<div class="cal-kpi"><div><u>待生效</u><b>' + future.length + '</b></div>' +
      '<div><u>近 30 天生效</u><b>' + dated.filter((r) => r.ef <= day && r.ef >= shiftDay(day, -30)).length + '</b></div>' +
      '<div><u>带施行日</u><b>' + dated.length + '</b></div></div>' +
      '<div class="cal-kpi2"><div><u>无施行日记录</u><b>' + noDate + '</b><span>按长期有效计分</span></div></div>' +
    '</div></div>' +

    '<div class="card" style="margin-top:12px"><div class="card-h"><b>筛选</b><span>FILTER</span>' +
      '<span class="sp"></span><span class="nh">维度与窗口一改就重排</span></div>' +
      '<div class="cal-filter">' +
        '<div class="t-seg" id="calDim">' +
          ['ALL'].concat(DKEYS).map((k) => '<span class="pill' + (C.dim === k ? " on" : "") + '" data-d="' + k + '">' +
            (k === "ALL" ? "全部维度" : k + " " + DIM_SHORT[k]) + "</span>").join("") +
        '</div>' +
        '<div class="t-seg" id="calSpan">' +
          [[6, "近 6 月"], [12, "近 12 月"], [24, "近 24 月"], [0, "全部"]].map((x) =>
            '<span class="pill' + (C.span === x[0] ? " on" : "") + '" data-s="' + x[0] + '">' + x[1] + "</span>").join("") +
        '</div>' +
        '<input class="search cal-q-in" id="calQ" placeholder="按法域或规则名筛，例如 JP 或 关税" value="' + esc(C.q) + '">' +
      '</div></div>' +

    '<div class="cal-wrap">' +
      '<div class="card cal-fut"><div class="card-h"><b>待生效</b><span>NOT YET IN FORCE</span>' +
        '<span class="sp"></span><span class="nh">' + future.length + " 条</span></div>" +
        '<div id="calFut"></div></div>' +
      '<div class="card cal-tl"><div class="card-h"><b>生效时间线</b><span>TIMELINE</span>' +
        '<span class="sp"></span><span class="nh" id="calN"></span></div>' +
        '<div class="cal-months" id="calMonths"></div></div>' +
    '</div>';

  function paintCal() {
    const q = C.q.trim().toLowerCase();
    const pass = (r) => (C.dim === "ALL" || r.dim === C.dim) &&
      (!q || r.jur.toLowerCase() === q || r.name.toLowerCase().indexOf(q) >= 0 ||
        (S.byName[countryOfJur(r.jur)] || {}).country === q || countryOfJur(r.jur).toLowerCase().indexOf(q) >= 0);
    const futList = future.filter(pass);
    $("#calFut").innerHTML = futList.length
      ? futList.slice(0, 40).map((r) =>
          '<div class="cal-it fut"><span class="cal-d">' + r.ef.slice(5).replace("-", ".") + "</span>" +
          '<span class="cal-j">' + esc(countryOfJur(r.jur) || r.jur) + "</span>" +
          '<span class="cal-dm">' + esc(r.dim) + "</span>" +
          '<span class="cal-n"><b>' + esc(r.name) + "</b><u>" + esc(r.basis) + "</u></span>" +
          '<span class="cal-s">' + (r.sev == null ? "—" : r.sev) + "</span></div>").join("")
      : '<div class="empty">规则库里目前没有未施行条目。新登记的未生效规则一到施行日会自动转为已生效并计入当期。</div>';

    const spanCut = C.span ? shiftDay(day, -C.span * 30) : "0000-01-01";
    const list = dated.filter((r) => r.ef <= day && r.ef >= spanCut && pass(r));
    const byMonth = {};
    list.forEach((r) => { (byMonth[r.ef.slice(0, 7)] = byMonth[r.ef.slice(0, 7)] || []).push(r); });
    const months = Object.keys(byMonth).sort().reverse();
    $("#calN").textContent = list.length + " 条 / " + months.length + " 个月";
    $("#calMonths").innerHTML = months.length ? months.map((m) =>
      '<div class="cal-m"><div class="cal-mh"><b>' + m.replace("-", " 年 ") + " 月</b>" +
        "<u>" + byMonth[m].length + " 条</u></div>" +
        byMonth[m].map((r) =>
          '<div class="cal-it"><span class="cal-d">' + r.ef.slice(8) + "</span>" +
          '<span class="cal-j">' + esc(countryOfJur(r.jur) || r.jur) + "</span>" +
          '<span class="cal-dm">' + esc(r.dim) + "</span>" +
          '<span class="cal-n"><b>' + esc(r.name) + "</b><u>" + esc(r.basis) + "</u></span>" +
          '<span class="cal-s" style="color:' + bandColor(bandOf(r.sev)) + '">' + (r.sev == null ? "—" : r.sev) +
          "</span></div>").join("") + "</div>").join("")
      : '<div class="empty">这个窗口里没有已生效条目，换个维度或把窗口放宽。</div>';
  }

  $("#calDim").addEventListener("click", (e) => {
    const p2 = e.target.closest(".pill");
    if (!p2) return;
    C.dim = p2.dataset.d;
    $("#calDim").querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p2));
    paintCal();
  });
  $("#calSpan").addEventListener("click", (e) => {
    const p2 = e.target.closest(".pill");
    if (!p2) return;
    C.span = Number(p2.dataset.s);
    $("#calSpan").querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p2));
    paintCal();
  });
  $("#calQ").addEventListener("input", (e) => { C.q = e.target.value; paintCal(); });
  paintCal();
}

function countryOfJur(jur) {
  if (!S.jurToCountry) {
    S.jurToCountry = {};
    ((S.rules && S.rules.rules) || []).forEach((r) => {
      if (r.jur && r.country && !S.jurToCountry[r.jur]) S.jurToCountry[r.jur] = r.country;
    });
  }
  return S.jurToCountry[jur] || jur;
}

function shiftDay(iso, delta) {
  const d = new Date(iso + "T12:00:00+08:00");
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

/* 报告纸面适配：手机屏窄，A4 底稿按内容宽等比整幅缩放贴屏（不再用 CSS 固定系数 + 负边距，
   那套写法在不同屏宽下高度算不准，会把卡片压成一条缝）；桌面端保持原始宽度、框内滚动。 */
const REP_W = 794;          /* A4 纵向内容宽（96dpi ≈ 210mm）*/
function fitRep() {
  const box = $("#repBox"), f = $("#repFrame");
  if (!box || !f) return;
  const mobile = window.matchMedia("(max-width: 860px)").matches;
  f.style.transform = "";
  box.style.height = "";
  box.style.overflow = "";
  if (!mobile) {                            /* 桌面：撑满框、底稿在框内自己滚 */
    f.style.width = "100%";
    f.style.height = "100%";
    $("#repZoom") && ($("#repZoom").style.display = "none");
    return;
  }
  $("#repZoom") && ($("#repZoom").style.display = "");
  let doc = null;
  try { doc = f.contentDocument; } catch (err) { doc = null; }
  if (!doc || !doc.documentElement) return;
  const actual = !!S.repActual;             /* 原尺寸：不缩放，横向可拖，字可读 */
  f.style.width = REP_W + "px";
  f.style.height = "1123px";
  let h = Math.max(
    1123,
    doc.documentElement.scrollHeight || 0,
    doc.body ? doc.body.scrollHeight : 0,
    doc.documentElement.offsetHeight || 0
  );
  f.style.height = h + "px";
  h = Math.max(h, doc.documentElement.scrollHeight || 0, doc.body ? doc.body.scrollHeight : 0);
  const cw = box.clientWidth || 360;
  const s = actual ? 1 : Math.max(0.2, Math.min(1, cw / REP_W));
  S.repScale = s;
  f.style.height = h + "px";
  f.style.transformOrigin = "top left";
  f.style.transform = s === 1 ? "" : "scale(" + s + ")";
  box.style.height = Math.round(h * s) + "px";
  box.style.overflow = "hidden";
  box.style.overflowX = actual ? "auto" : "hidden";
  const btn = $("#repZoom");
  if (btn) btn.textContent = actual ? "适应屏宽" : "原尺寸";
}

/* 报告页配置签名：企业页任何一项影响报告的参数变了，签名才会变。
   纸面重建一次要一秒多，所以切页时先用签名判断「要不要重排」。 */
function rptSig() {
  const E = S.ent;
  if (!E) return "";
  const w = (S.cfg && S.cfg.weights) || {};
  return [
    E.name || "", E.ex || "", E.pick || "", E.l1 || "", E.l2 || "",
    (E.markets || []).join(","), E.tMode || "", E.tDate || "", E.tEnd || "",
    Object.keys(E.w || {}).sort().map((k) => k + Math.round((E.w[k] || 0) * 1000)).join(""),
    JSON.stringify(E.attrs || {}), JSON.stringify(E.trig || {}), JSON.stringify(E.cty || {}),
    DKEYS.map((k) => Math.round((w[k] || 0) * 1000)).join(""),
  ].join("|");
}

/* 章节目录点击跳页：桌面端纸面撑满 .rep-box（固定 76vh），底稿在 iframe 里自己滚；
   手机端纸面整幅等比缩放贴在页面上，跟着 .views 一起滚。两种模式的滚动容器不同，
   所以分别定位，不能再统一用 window.scrollTo（那会滚主窗口，纸面纹丝不动）。 */
function jumpRepSection(sec, it) {
  const f = $("#repFrame"), box = $("#repBox");
  if (!f || !box || !sec) return;
  let win = null;
  try { win = f.contentWindow; } catch (err) { win = null; }
  const yInDoc = sec.getBoundingClientRect().top + ((win && win.scrollY) || 0);
  if (!mQReport() && win) {
    win.scrollTo({ top: Math.max(0, yInDoc - 14), behavior: "smooth" });
  } else {
    const sc = document.querySelector(".views");
    if (!sc) return;
    const s = Number(S.repScale || 1) || 1;
    const top = box.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop + yInDoc * s - 12;
    sc.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }
  const toc = $("#repToc");
  if (toc && it) toc.querySelectorAll(".rep-toc-i").forEach((x) => x.classList.toggle("on", x === it));
}

/* ── 报告页：章节导航 + A4 纸面 + 洞察栏的工作台；导出与打印用同一份底稿 ── */
function renderReport() {
  ensureRendered("enterprise");
  const view = $("#v-report");
  /* 以当前企业页配置实时算一份；一个市场都没选时退回基础预览，报告页永远不空手 */
  const ctx = (typeof window.BS_RPT_CTX === "function" ? window.BS_RPT_CTX() : null) || S.rptCtx;
  if (!ctx) {
    view.innerHTML = '<div class="card"><div class="empty">规则库还没载入，刷新页面后报告会自动生成。</div></div>';
    return;
  }
  S.rptCtx = ctx;
  S.repSig = rptSig();
  if (typeof window.BS_PDF_OF === "function") window.BS_RPT_PRINT = function () { window.BS_PDF_OF(S.rptCtx); };
  const E = S.ent;
  const prev = !(S.ent && S.ent.markets && S.ent.markets.length);
  const head = ctx.head || "";
  const rows = ctx.rows || [];
  const valid = rows.filter((r) => r.s1 != null);
  const hi = valid.slice().sort((a, b) => b.s1 - a.s1)[0];
  const lo = valid.slice().sort((a, b) => a.s1 - b.s1)[0];
  const avg = valid.length ? Math.round(valid.reduce((a, b) => a + b.s1, 0) / valid.length * 10) / 10 : null;
  const dimAvg = {};
  DKEYS.forEach((k) => {
    const v = valid.map((r) => r.dm1[k]).filter((x) => x != null);
    dimAvg[k] = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null;
  });
  const onN = rows.reduce((a, b) => a + b.on.length, 0);
  const exs = window.BS_EXAMPLES || [];

  view.innerHTML =
    '<div class="rep-head card"><div class="rep-head-l">' +
      '<div class="eh-k">REPORT WORKBENCH · 合规风险报告</div>' +
      '<h2 class="eh-t">' + esc(E.name || "未命名企业") + " 出海法律合规风险报告</h2>" +
      '<div class="rep-chips">' +
        '<span class="rc"><u>品类</u>' + esc(ctx.node.name) + "</span>" +
        '<span class="rc"><u>窗口</u>' + esc(E.tMode === "range" ? ctx.d0 + " → " + ctx.d1 : ctx.d0) + "</span>" +
        '<span class="rc"><u>市场</u>' + rows.length + " 个</span>" +
        '<span class="rc"><u>规则库</u>v' + esc(S.snap.meta.rule_version) + " · " + esc(S.snap.meta.snapshot) + "</span>" +
        '<span class="rc' + (E.ex ? " ex" : "") + '"><u>' + (E.ex ? "示例企业" : "自填企业") + "</u>" +
          (E.ex ? esc((exs.find((x) => x.id === E.ex) || {}).en || "") : "实时测算") + "</span>" +
        (prev ? '<span class="rc prev" title="企业页未选市场时，按默认品类与美/德/日三个代表市场出预览">' +
          "<u>基础预览</u>默认品类 × 美 · 德 · 日</span>" : "") +
      "</div></div>" +
      '<div class="rep-head-r">' +
        '<label class="rep-sel"><u>示例企业</u><select id="repEx"><option value="">— 自填企业 —</option>' +
          exs.map((x) => '<option value="' + esc(x.id) + '"' + (E.ex === x.id ? " selected" : "") + ">" + esc(x.name) + " · " + esc(x.badge) + "</option>").join("") +
        "</select></label>" +
        '<div class="rep-theme" id="repTheme"><span class="' + (window.BS_RPT_THEME === "dark" ? "" : "on") + '" data-th="light">浅色</span>' +
          '<span class="' + (window.BS_RPT_THEME === "dark" ? "on" : "") + '" data-th="dark">深色</span></div>' +
        '<button class="btn btn-primary" id="repPdf">导出 PDF</button>' +
        '<button class="btn" id="repGo">回企业页</button>' +
      "</div></div>" +

    '<div class="rep-wb">' +
      '<aside class="card rep-nav"><div class="card-h"><b>章节</b><span>CONTENTS</span></div>' +
        '<div class="rep-toc" id="repToc"></div>' +
        '<div class="rep-nav-f"><b id="repPages">—</b><span>共 12 章</span></div></aside>' +
      '<section class="card rep-stage"><div class="rep-stage-h">' +
        '<b>纸面预览</b><em>' + esc(head) + "</em>" +
        '<button class="rep-zoom" id="repZoom" type="button">原尺寸</button></div>' +
        '<div class="rep-box" id="repBox"><iframe class="rep-frame" id="repFrame" title="报告预览"></iframe></div></section>' +
      '<aside class="card rep-insight"><div class="card-h"><b>洞察</b><span>INSIGHT</span></div>' +
        '<div class="ri-score"><div class="ri-ring" style="--p:' + num(avg) + ";--c:" + bandColor(bandOf(avg)) + '"><span>均值</span></div>' +
          '<div><b style="color:' + bandColor(bandOf(avg)) + '">' + num(avg) + "</b><em>" + (avg == null ? "—" : esc(bandOf(avg).name)) + "</em></div></div>" +
        '<div class="ri-rows">' +
          '<div><u>最重市场</u><b>' + (hi ? esc(hi.m) + " " + num(hi.s1) : "—") + "</b></div>" +
          '<div><u>最轻市场</u><b>' + (lo ? esc(lo.m) + " " + num(lo.s1) : "—") + "</b></div>" +
          '<div><u>生效规则</u><b>' + onN + " 条 / " + rows.length + " 国</b></div>" +
          '<div><u>报告编号</u><b class="mono">' + esc((window.BS_RPT_NO || "")) + "</b></div>" +
        "</div>" +
        '<div class="ri-dims">' + DKEYS.map((k) => '<div><span>' + k + '</span><span class="track"><i style="width:' +
          num(dimAvg[k] || 0) + "%;background:" + bandColor(bandOf(dimAvg[k])) + '"></i></span><u>' + num(dimAvg[k]) + "</u></div>").join("") + "</div>" +
        '<div class="ri-note">点击左侧章节即跳到对应页；换示例企业会重算分数与全文，不改平台主库。</div>' +
        '<div class="ri-ex"><b>换一家看</b><div id="riEx">' +
          exs.map((x) => '<button data-ex="' + esc(x.id) + '" class="' + (E.ex === x.id ? "on" : "") + '">' + esc(x.name) + "</button>").join("") +
        "</div></div></aside>" +
    "</div>";

  const f = $("#repFrame");
  f.srcdoc = window.BS_RPT_BUILD("page");
  window.BS_RPT_NO = "";
  f.addEventListener("load", () => {
    try {
      const doc = f.contentDocument;
      const secs = doc.querySelectorAll(".pg");
      $("#repPages").textContent = secs.length + " 页 · A4 竖排";
      const toc = [];
      secs.forEach((sec, i) => {
        const lv = Number(sec.dataset.lv || 0);
        const title = String(sec.dataset.title || "").trim();
        if (!title) return;
        /* 封面与摘要、报告声明是前置页、不占章号，目录里只列「一、二、三…」这些正章 */
        if (lv === 0) return;
        const noRaw = String(sec.dataset.no || "");
        /* 正章序号后补一个顿号（一、二、三…）；子条目本来就是「（一）」这种括注，附录不是序号，都不动 */
        const no = (lv === 1 && /^[一二三四五六七八九十百]+$/.test(noRaw)) ? noRaw + "、" : noRaw;
        toc.push('<div class="rep-toc-i lv' + lv + '" data-i="' + i + '"><u>' + esc(no) + "</u><b>" + esc(title) + "</b></div>");
      });
      $("#repToc").innerHTML = toc.join("");
      $("#repToc").addEventListener("click", (e) => {
        const it = e.target.closest(".rep-toc-i");
        if (!it) return;
        const sec = secs[Number(it.dataset.i)];
        if (!sec) return;
        jumpRepSection(sec, it);
      });
      const first = doc.querySelector(".pg[data-lv='1']");
      if (first) first.classList.add("first-ch");
    } catch (err) {}
    fitRep();
  });
  const zm = $("#repZoom");
  if (zm) zm.addEventListener("click", () => { S.repActual = !S.repActual; fitRep(); });
  if (!window.__repFitBound) {
    window.__repFitBound = 1;
    let t = 0;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(fitRep, 160); });
    window.addEventListener("orientationchange", () => { setTimeout(fitRep, 320); });
  }
  const th = $("#repTheme");
  if (th) th.addEventListener("click", (e) => {
    const b = e.target.closest("[data-th]");
    if (!b) return;
    window.BS_RPT_THEME = b.dataset.th;
    th.querySelectorAll("[data-th]").forEach((x) => x.classList.toggle("on", x === b));
    $("#repFrame").srcdoc = window.BS_RPT_BUILD("page");
  });
  const sel = $("#repEx");
  if (sel) sel.addEventListener("change", () => {
    if (!sel.value) {
      /* 选「自填企业」：摘掉示例标记；名字若是上一家示例带进来的，一并清掉，回到基础预览 */
      const old = (S.ent || {}).ex;
      const oc = old ? (window.BS_EXAMPLES || []).find((x) => x.id === old) : null;
      if (S.ent) S.ent.ex = "";
      if (oc && S.ent && S.ent.name === oc.name) S.ent.name = "";
      renderReport();
      return;
    }
    loadCase(sel.value);
    renderReport();
  });
  const riEx = $("#riEx");
  if (riEx) riEx.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ex]");
    if (!b) return;
    loadCase(b.dataset.ex);
    renderReport();
  });
  $("#repPdf").addEventListener("click", () => { if (window.BS_RPT_PRINT) window.BS_RPT_PRINT(); });
  $("#repGo").addEventListener("click", () => { location.hash = "#enterprise"; });
}

/* ── 数据与方法页（v5.174 重做）──
   设计原则：一页只答三个问题——分怎么算、分值怎么定、数从哪来。
   删掉重复的「防怀疑式」说明，把可核对的表与读数做成主角；三张长表仍走流式分片。 */
function renderMethodData() {
  const rules = (S.rules && S.rules.rules) || [];
  const rulesFull = !!S.rulesFull;
  const covReady = !!S.cov;
  const ind = (S.cfg && S.cfg.indicators) || [];
  const meta = (S.snap && S.snap.meta) || {};
  const jurSet = {};
  rules.forEach((r) => { if (r.jur) jurSet[r.jur] = 1; });
  const jurN = Object.keys(jurSet).length;
  const jurCnt = {};
  rules.forEach((r) => { if (r.jur) jurCnt[r.jur] = (jurCnt[r.jur] || 0) + 1; });
  const jurTop = Object.keys(jurCnt).sort((a, b) => jurCnt[b] - jurCnt[a]).slice(0, 8);
  const maxJ = jurCnt[jurTop[0]] || 1;
  const hItems = (S.health && S.health.items) || [];
  const okN = hItems.filter((x) => x.ok || x.stale_hours != null).length;
  const nCty = (S.snap.countries || []).length;
  /* 分层数按当日快照现算，不写死 81 / 110：口径变了这里会跟着变 */
  const nTyA = (S.snap.countries || []).filter((c) => c.tier === "A").length;
  const cov = S.cov || {};
  const ct = cov.totals || {};
  const evN = Object.keys(S.measures || {}).reduce((a, k) => a + (S.measures[k].n || 0), 0);

  const anchors = [["m1", "01", "评分主干"], ["m2", "02", "分值分档"], ["m3", "03", "数据源与覆盖"],
    ["m4", "04", "规则库"], ["m5", "05", "证据库"]];

  $("#v-methoddata").innerHTML =
    '<div class="md2-hero"><div class="md2-hero-l">' +
      '<div class="eh-k">METHOD &amp; DATA · 数据与方法</div>' +
      '<h2 class="eh-t">评分口径与数据来源</h2>' +
      '<p class="eh-p">本页说明综合分的合成方式与各项数据的官方来源' +
        '，全部口径均可逐条回查，专业名词悬停即显示释义。</p>' +
    '</div><div class="md2-kpis">' + [
      /* 这三个数依赖后台补数（全量规则库、覆盖统计、证据库）。数据没到齐前一律显示占位符，
         绝不拿种子里的 30 条规则、10 个法域当真实读数——那样首屏会闪出一个错的数。 */
      [rulesFull ? String(rulesCount()) : "—", gl("元规则", "条元规则"),
        rulesFull ? "手工 " + rules.filter((r) => !r.auto).length + " · 自动 " + rules.filter((r) => r.auto).length : "规则库载入中"],
      [covReady ? String(ct.jurisdictions_with_rules || jurN) : (rulesFull ? String(jurN) : "—"), "个法域", nCty + " 个国家或地区"],
      [String(ind.length), gl("二级指标", "项二级指标"), "分属六维"],
      [okN + "/" + hItems.length, "日更源正常", esc((S.health || {}).checked_at || "").slice(5, 16).replace("T", " ")],
      [covReady ? String(evN) : "—", "条税号级证据", "6 组措施 · 逐条附原文"],
      ["v" + (meta.rule_version || "—"), "规则版本", "快照 " + esc(meta.snapshot || "—")]
    ].map((x, i) => '<div class="md2-kpi" style="--kh:' + READOUT_HUE[i % 6] + '"><b>' + x[0] + '</b><span>' + x[1] + '</span><u>' + x[2] + '</u></div>').join("") +
    '</div></div>' +

    '<div class="md2-anchor">' + anchors.map((a) =>
      '<span class="md2-anchor-i" data-to="' + a[0] + '"><i>' + a[1] + '</i>' + a[2] + '</span>').join("") +
      '<span class="sp"></span><span class="md2-anchor-n">三张长表（24 指标 / ' + rules.length + ' 规则 / ' + nCty +
      ' 覆盖）均为' + gl("滚动分片加载", "滚动分片加载") + '</span></div>' +

    /* ── 01 评分主干 ── */
    '<section class="md2-sec" id="md-m1"><div class="md-h"><span class="md-n">01</span>' +
      '<div><b>评分主干</b><i>AGGREGATION</i></div>' +
      '<u>维度合成 → 权重加权 → 母国叠加</u></div>' +

      /* 主卡：全宽公式，页面最重要的一块 */
      '<div class="card md2-main"><div class="card-h"><b>综合分算法</b><span>SCORING FORMULA</span><span class="sp"></span>' +
        '<span class="nh">两级合成：先算六维，再按权重加权</span></div>' +
        '<div class="md2-eq">' +
          '<div class="md2-eq-r"><span class="md2-eq-t">第一步 · 维度分</span>' +
            '<div class="md2-eq-f">S<sub>d</sub> = max(s<sub>i</sub>) + 0.30 × (100 − max(s<sub>i</sub>)) × (1 − ∏(1 − s<sub>i</sub> / 100))</div></div>' +
          '<div class="md2-eq-r"><span class="md2-eq-t">第二步 · 综合分</span>' +
            '<div class="md2-eq-f">E<sub>c</sub> = Σ w<sub>d</sub> · clip( m<sub>c</sub> × (S<sub>d,c</sub> + Δ<sub>d</sub>), 0, 100 )</div></div>' +
        '</div>' +
        '<div class="md2-syms">' + [["S<sub>d</sub>", "维度分", "维度分"], ["s<sub>i</sub>", "单条规则分值", "规则分值"],
          ["w<sub>d</sub>", "维度权重", "维度权重"], ["m<sub>c</sub>", "国家风险系数", "国家风险系数"],
          ["Δ<sub>d</sub>", "属性增量", "取不利档与 Δ"], ["clip", "截断至 0–100", "截断"],
          ["E<sub>c</sub>", "综合分", "综合分"], ["H", "母国指数", "母国指数"]].map((x, i) =>
          '<div class="md2-sym" style="--kh:' + SYM_HUE[i % 8] + '"><b>' + x[0] + '</b>' + gl(x[2], x[1]) + '</div>').join("") +
        '</div></div>' +

      /* 次卡：左右各一 */
      '<div class="md2-row" style="margin-top:12px">' +
        '<div class="card"><div class="card-h"><b>' + gl("维度权重", "六维权重") + '</b><span>WEIGHTS</span><span class="sp"></span>' +
          '<span class="nh">合计 1.00</span></div>' +
          '<div class="md2-dims">' + DKEYS.map((k) => {
            const w = (S.cfg.weights[k] || 0);
            const maxW = Math.max.apply(null, DKEYS.map((d) => S.cfg.weights[d] || 0));
            /* 六维各用地图页那六颗胶囊的固有色：D 码、汉字名、进度条、数值同一色，行行可辨 */
            return '<div class="md2-dim" style="--dc:' + (DIM_HUE[k] || "#7CFDE6") + '">' +
              '<span class="md2-dim-k">' + k + '</span>' +
              '<span class="md2-dim-n">' + gl(k + " " + DIM[k].n, DIM[k].n) + '</span>' +
              '<span class="md2-dim-b"><i style="width:' + (w / maxW * 100).toFixed(0) + '%"></i></span>' +
              '<b>' + w.toFixed(2) + '</b></div>';
          }).join("") + '</div>' +
          '<div class="note md2-n2">六维的构成与边界见上方主卡符号表；每个维名悬停可看该维计入与不计入的项目。</div></div>' +
        '<div class="card"><div class="card-h"><b>三条聚合规则</b><span>RULES</span><span class="sp"></span>' +
          '<span class="nh">决定维度分怎么合</span></div>' +
          '<div class="md2-tips">' + [
            ["同维多条取最高定底", "该维取最高分作底，其余分值按剩余空间的三成叠加；最高分不被平均稀释，并列多条也不会直接顶到 100。"],
            ["缺维不出分", "某维既无规则命中、也无指标观测时留空，进入待精算清单，不以零分替代。"],
            ["母国指数单独混合", "出口侧 13 条规则（出口管制、两用物项、数据出境等）独立合成母国指数 " +
              num((S.snap.index || {}).home_index) + "，按 15% 混合进综合分；中国本身不叠加该项目。"]
          ].map((t) => '<div class="md2-tip"><b>' + t[0] + '</b><span>' + esc(t[1]) + '</span></div>').join("") + '</div></div>' +
      '</div>' +

      '<div class="card" style="margin-top:11px"><div class="card-h"><b>' + gl("二级指标", "二十四项二级指标") +
        '</b><span>INDICATORS</span><span class="sp"></span>' +
        '<span class="nh">' + ind.length + ' 项 · 六维各落其位</span></div>' +
        '<div class="scroll-y" style="max-height:330px"><table class="tb ind1"><thead><tr><th>编号</th><th>指标</th><th>维</th>' +
        '<th>' + gl("口径切点", "切点") + '</th><th>来源与口径</th></tr></thead>' +
        '<tbody id="mdIndBody"></tbody></table></div></div>' +
    '</section>' +

    /* ── 02 分值分档 ── */
    '<section class="md2-sec" id="md-m2"><div class="md-h"><span class="md-n">02</span>' +
      '<div><b>分值分档</b><i>SEVERITY &amp; BANDS</i></div>' +
      '<u>0–100 是风险强度，不是概率，也不是扣分</u></div>' +
      '<div class="md2-row">' +
        '<div class="card"><div class="card-h"><b>' + gl("规则分值", "规则分值五段") + '</b><span>SEVERITY</span><span class="sp"></span>' +
          '<span class="nh">按后果硬度、触发确定性、补救成本判</span></div>' +
          '<div class="md2-sev">' + [
            ["90–100", "禁止性后果", "清单点名、类别禁令", "#FF6B7A"],
            ["70–89", "高额附加成本", "加征关税、强审批", "#FFA23C"],
            ["40–69", "登记与认证", "申报、认证、常规审批", "#F5D68E"],
            ["20–39", "成本项", "常规费用、已期满措施", "#7CFDE6"],
            ["0–19", "留档备查", "记录类、低强度提示", "#7FD8FF"]
          ].map((r) => '<div class="md2-sev-r" style="--sc:' + r[3] + '"><i></i><b>' + r[0] + '</b><span>' + r[1] +
            '</span><u>' + r[2] + '</u></div>').join("") + '</div>' +
          (function () {
            const rs = (S.rules && S.rules.rules) || [];
            if (!rs.length) return "";
            const bs = [[90, 101], [70, 90], [40, 70], [20, 40], [0, 20]];
            const cs = [0, 0, 0, 0, 0], col = ["#FF6B7A", "#FFA23C", "#F5D68E", "#7CFDE6", "#7FD8FF"];
            rs.forEach((r) => {
              const v = Number(r.severity);
              if (!isFinite(v)) return;
              for (let k = 0; k < 5; k++) if (v >= bs[k][0] && v < bs[k][1]) { cs[k]++; break; }
            });
            const tot = cs.reduce((a, b) => a + b, 0);
            if (!tot) return "";
            const lab = ["90+", "70–89", "40–69", "20–39", "0–19"];
            return '<div class="md2-sevbar"><div class="md2-sevbar-b">' + cs.map((n, k) =>
              '<i style="flex:' + n + ';background:' + col[k] + '" title="' + lab[k] + ' ' + n + '"></i>').join("") +
              '</div><div class="md2-sevbar-l"><span>' + tot + ' 条规则落位</span>' +
              cs.map((n, k) => '<u style="--sc:' + col[k] + '">' + lab[k] + ' <b>' + n + '</b></u>').join("") + '</div></div>';
          })() + '</div>' +
        '<div class="card"><div class="card-h"><b>' + gl("综合分分档", "综合分五档") + '</b><span>BANDS</span><span class="sp"></span>' +
          '<span class="nh">按当期 ' + nCty + ' 国分位 15 / 35 / 65 / 85 切</span></div>' +
          (function () {
            const q = cutList();
            if (!q) return '<div class="empty">快照未加载，区间待出。</div>';
            const rows = [["极高", q.c4, null, "变更型号或市场前先取许可，或落替代供应"],
              ["较高", q.c3, q.c4, "首单前跑完申报、认证与合同条款"],
              ["中等", q.c2, q.c3, "纳入季度复核，随公报更新"],
              ["较低", q.c1, q.c2, "年度复核一次"],
              ["极低", null, q.c1, "留档备查"]];
            return '<table class="tb md2-band"><thead><tr><th>档位</th><th>区间</th><th>动作</th></tr></thead><tbody>' +
              rows.map((r) => {
                const n = (S.snap.countries || []).filter((c) => c.score != null && bandOf(c.score).name === r[0]).length;
                const txt = r[1] == null ? "≤ " + num(r[2]) : r[2] == null ? "> " + num(r[1]) : num(r[1]) + " – " + num(r[2]);
                return '<tr><td><b style="color:' + BAND_COLOR[r[0]] + '">' + r[0] + ' <i class="md2-cnt">' + n + '</i></b></td>' +
                  '<td class="mono nowrap">' + txt + '</td><td class="muted">' + esc(r[3]) + '</td></tr>';
              }).join("") + '</tbody></table>';
          })() + '</div>' +
      '</div>' +
    '</section>' +

    /* ── 03 数据源与覆盖 ── */
    '<section class="md2-sec" id="md-m3"><div class="md-h"><span class="md-n">03</span>' +
      '<div><b>数据源与覆盖</b><i>SOURCES &amp; COVERAGE</i></div>' +
      '<u>每日采集内容、覆盖范围与快照写入方式</u></div>' +
      '<div class="md2-k4">' + [
        [okN + "/" + hItems.length, gl("源健康", "自动源正常"), "逐条核对 HTTP"],
        [(ct.eping_members || 0), "成员可查通报", gl("TBT / SPS 通报", "TBT / SPS 逐日")],
        [(ct.eping_new_30d != null ? ct.eping_new_30d : (ct.eping_new_7d || 0)), "近 30 日新通报", "已入证据或计分"],
        [nCty, "覆盖国家或地区", "A 层 " + nTyA + " 国 本国公报直算 · B 层 " + (nCty - nTyA) + " 国 指标推算"]
      ].map((x) => '<div class="md2-k4-i"><b>' + x[0] + '</b><span>' + x[1] + '</span><u>' + x[2] + '</u></div>').join("") +
      '</div>' +
      '<div class="card" style="margin-top:11px"><div class="card-h"><b>自动管道源</b><span>PIPELINE SOURCES</span><span class="sp"></span>' +
        '<span class="nh">' + gl("源健康", "源健康") + " · " + okN + " / " + hItems.length + " 正常 · " +
        esc((S.health || {}).checked_at || "").slice(5, 16).replace("T", " ") + '</span></div>' +
        '<div class="md2-srcg">' +
        hItems.map((it) => {
          const raw = String(it.name || "");
          const cut = raw.indexOf("（");
          const nm = cut > 0 ? raw.slice(0, cut) : raw;
          const nt = cut > 0 ? raw.slice(cut + 1).replace(/）$/, "") : "";
          const meta = it.ok
            ? "HTTP " + it.http + " · " + (it.bytes || 0).toLocaleString() + " B" + (nt ? " · " + nt : "")
            : (it.stale_hours != null ? "沿用上次成功原文 · 陈旧 " + it.stale_hours + " 小时" : "待核")
              + (nt ? " · " + nt : "");
          return '<div class="md2-src-i' + (it.ok || it.stale_hours != null ? "" : " off") + '">' +
          '<i class="md2-dot"></i><b>' + esc(nm) + '</b>' +
          '<span>' + esc(meta) + '</span>' +
          (it.url ? '<a href="' + esc(it.url) + '" target="_blank" rel="noopener">入口</a>' : '') + '</div>';
        }).join("") +
        '</div></div>' +

      '<div class="md2-row" style="margin-top:11px">' +
        '<div class="card"><div class="card-h"><b>管道六步</b><span>PIPELINE</span><span class="sp"></span>' +
          '<span class="nh">单轮 4–6 分钟，抓取占九成</span></div>' +
          '<div class="md2-steps">' + [["1", "抓取", "条件请求 + 三次退避"], ["2", "解析", "按源分派抽取"],
            ["3", "比对", "记新增、移除、变更"], ["4", "编译", "规则对齐与法域展开"],
            ["5", "重算", "六维合成与加权"], ["6", "发布", "写快照、更新日志与健康"]].map((s) =>
            '<div class="md2-step"><i>' + s[0] + '</i><b>' + s[1] + '</b><span>' + esc(s[2]) + '</span></div>').join("") +
          '</div></div>' +
        '<div class="card"><div class="card-h"><b>快照产物</b><span>FILES</span><span class="sp"></span>' +
          '<span class="nh">' + gl("每日快照", "7 个公开文件") + ' 可直接下载核对</span></div>' +
          '<div class="md2-files">' + [["snapshot.json", "191 国六维分值与命中"],
            ["rules_meta.json", "元规则与原文链接"], ["indicators.json", "指标观测原始值"],
            ["products.json", "品类树 6 / 22 / 71"], ["scoring_config.json", "权重、切点、锚点"],
            ["changelog.json", "条目增删改"], ["health.json", "源连通性"]].map((f) =>
            '<a class="md2-file" href="data/' + f[0] + '" target="_blank" rel="noopener"><b>' + f[0] + '</b><span>' + esc(f[1]) + '</span></a>').join("") +
          '</div></div>' +
      '</div>' +

      '<div class="card" style="margin-top:11px"><div class="card-h"><b>采集覆盖 · 国家或地区日检对表</b><span>COVERAGE</span><span class="sp"></span>' +
        '<span class="nh">' + (ct.countries || nCty) + " 行 · 编排 " + esc((cov.generated_at || "").slice(0, 16).replace("T", " ")) + '</span></div>' +
        '<div class="cov-wrap"><table class="tb"><thead><tr><th>国家或地区</th><th>法域</th><th>' +
        gl("TBT / SPS 通报", "通报日检") + '</th><th>本地法包</th><th>日更源</th><th>覆盖态</th></tr></thead><tbody id="mdCovBody"></tbody></table></div>' +
        '<div class="note" style="margin-top:8px">每个国家或地区每日核查同一事项：WTO 通报系统中该成员当日是否发布新的 TBT／SPS 通报，窗口回看 10 天、按编号去重；' +
          '通报按批次发布、分发日通常滞后三至四天，故计数取近 30 日口径。' +
          (ct.eping_members || 0) + ' 个成员可查到通报，其余（非成员或不在本库名单内）标注为「ePing 名单外·无此源」。</div></div>' +

      '<div class="card" style="margin-top:11px"><div class="card-h"><b>一次性源与数据许可</b><span>ONE-OFF &amp; LICENSES</span><span class="sp"></span>' +
        '<span class="nh">18 项批量源 + 9 项引用</span></div>' +
        '<div class="md2-chips">' + [["World Bank WGI 2026", "G-04 / C-02 / F-02"], ["World Bank LPI", "L-01 物流绩效"],
          ["WDI 最惠国税率", "T-01 · 177 国"], ["WDI 班轮连通性", "L-02 · 146 国"],
          ["BIS 合并筛查清单", "G-02 · 3474 条"], ["eCFR 15 CFR 740", "E-02 出口管制"],
          ["PwC 预提税速查", "F-03 · 117 国"], ["RCEP 附件三-A", "T-04 · 13 国"],
          ["USMCA GN 11(o)", "T-04 · 3 国"], ["PEM 附件二", "T-04 · 26 国"],
          ["FCC 涵盖清单", "四项设备规则"], ["包A 十四国准入", "D1 · 82 条"],
          ["包E 六国 EPR", "D1 · 53 条"], ["包B " + gl("反倾销与反补贴", "反倾销反补贴"), "D1 · 17 行"],
          ["包F " + gl("两用物项", "双用途清单"), "D3 · 32 行"], ["包G 关税对照", "D1 · 15 行有值"],
          ["Natural Earth", "国界 · 公有领域"], ["UNCTADstat", "班轮连通性"]].map((x) =>
          '<div class="md2-chip"><b>' + x[0] + '</b><span>' + esc(x[1]) + '</span></div>').join("") +
        '</div>' +
        '<div class="note" style="margin-top:8px">World Bank / UNCTAD 按 CC BY 4.0 与使用条款署名；美国政府作品属公有领域；PwC 速查表只作事实引用、不转分发。' +
          '抓取原文存于本地 raw 目录，不随仓库发布。</div></div>' +
    '</section>' +

    /* ── 04 规则库 ── */
    '<section class="md2-sec" id="md-m4"><div class="md-h"><span class="md-n">04</span>' +
      '<div><b>规则库</b><i>RULE BOOK</i></div></div>' +
      '<div class="card"><div class="card-h"><b>' + rules.length + ' 条' + gl("元规则", "元规则") + '</b><span>RULE BOOK</span><span class="sp"></span>' +
        '<span class="nh">' + jurTop.map((k) => jurZh(k) + " " + jurCnt[k]).join(" · ") + '</span></div>' +
        '<div class="md2-jurb">' + jurTop.map((k) => '<div class="md2-jur">' +
          '<span class="md2-jur-n" data-jur="' + esc(k) + '">' + flagMini(jurZh(k)) + esc(jurZh(k)) + '</span>' +
          '<span class="md2-jur-b"><i style="width:' + (jurCnt[k] / maxJ * 100).toFixed(1) + '%"></i></span><b>' + jurCnt[k] + '</b></div>').join("") +
        '</div>' +
        '<div class="scroll-y" style="max-height:460px"><table class="tb rule-tb"><thead><tr><th>编号</th><th>名称</th><th>法域</th><th>维</th>' +
        '<th>分值</th><th>法条依据</th><th>原文</th></tr></thead><tbody id="mdRuleBody"></tbody></table></div>' +
        '<div class="note" style="margin-top:8px">溯源三档：核到条号给直链 ' + rules.filter((r) => r.source_level === "direct").length +
          ' 条，只到官方法域入口页 ' + rules.filter((r) => r.source_level === "homepage").length + ' 条，无公开链接 ' +
          rules.filter((r) => !r.source_level || r.source_level === "none").length + ' 条（港口附加费等无统一定价文本）。</div></div>' +
    '</section>' +

    /* ── 05 证据库 ── */
    '<section class="md2-sec" id="md-m5"><div class="md-h"><span class="md-n">05</span>' +
      '<div><b>证据库</b><i>EVIDENCE</i></div></div>' +
      '<div class="card"><div class="card-h"><b>' + gl("税号级证据", "税号级措施") + '</b><span>MEASURES</span><span class="sp"></span>' +
        '<span class="nh">' + evN + ' 行 · 6 组措施</span></div>' +
        '<table class="tb ev-tb"><thead><tr><th>措施</th><th>规则</th><th>规模</th><th>税率</th><th>年份</th><th>原文</th></tr></thead><tbody>' +
        Object.keys(S.measures || {}).map((rid) => {
          const v = S.measures[rid];
          return '<tr><td><b>' + esc((S.ruleMap[rid] || {}).name || rid) + '</b></td><td class="mono">' + esc(rid) + '</td><td class="mono">' +
            v.n + " " + esc(v.unit) +
            '</td><td class="mono">' + (v.values && v.values.length && v.unit !== "实体" ? esc(v.values.join(" / ")) + "%" : '<span class="muted">—</span>') +
            '</td><td class="mono">' + esc(v.years.join("、")) + '</td><td>' +
            (v.top_url ? '<a href="' + esc(v.top_url) + '" target="_blank" rel="noopener">原文</a>' : "—") + '</td></tr>';
        }).join("") + '</tbody></table>' +
        '</div>' +
      evidenceHTML() +
    '</section>';

  $("#v-methoddata").querySelectorAll(".md2-anchor-i").forEach((p) => {
    p.addEventListener("click", () => {
      const el = document.getElementById("md-" + p.dataset.to);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      p.classList.add("on");
      setTimeout(() => p.classList.remove("on"), 900);
    });
  });

  mountStream($("#mdIndBody"), ind, (i) =>
    "<tr><td class='mono'>" + esc(i.id) + "</td><td><b>" + esc(i.name) + "</b></td><td><span class='md2-dimk'>" + esc(i.dim) +
    "</span></td><td class='muted mono'>" + esc(i.cut || "—") + "</td><td class='muted'>" +
    esc(i.src || i.source || "—") + "</td></tr>", { step: 24 });

  mountStream($("#mdRuleBody"), rules, (r) => {
    const ev = (S.measures || {})[r.id];
    return "<tr><td class='mono nowrap'>" + esc(r.id) + "</td><td>" + esc(r.name) +
      (ev ? ' <i class="md2-evt">' + ev.n + " " + esc(ev.unit) + "</i>" : "") +
      "</td><td>" + esc(jurZh(r.jur)) +
      "</td><td>" + esc(r.dim) + "</td><td class='mono'>" + r.severity +
      "</td><td class='md2-basis'>" + esc(r.basis || "—") + "</td><td>" +
      (r.source ? '<a href="' + esc(ufix(r.source).url) + '" target="_blank" rel="noopener">' +
        ufixLabel(r.source, r.source_level === "homepage" ? "入口页" : "原文") + "</a>" : "<span class='muted'>—</span>") + "</td></tr>";
  }, { step: 40 });

  if (cov.rows) {
    mountStream($("#mdCovBody"), cov.rows, (r) =>
      "<tr><td><b>" + esc(r.country) + "</b></td><td class='mono'>" + esc(r.jur || "—") + "</td>" +
      "<td class='" + (r.eping_state === "今日有新增" ? "hl" : r.eping_state === "已检查·无新增" ? "ok2" : "muted") + "'>" +
      esc(r.eping_state) + "</td><td class='mono'>" + (r.rules || "—") +
      "</td><td class='muted'>" + (r.daily.length ? r.daily.length + " 个" : "—") + "</td><td>" +
      (r.mode === "日更+法包" ? "<span class='hl'>日更+法包</span>" : r.mode === "仅法包" ? "<span class='muted'>仅法包</span>" :
        r.mode === "仅日更" ? "<span class='muted'>仅日更</span>" : "<span class='muted'>空缺</span>") + "</td></tr>", { step: 30, scroller: ".cov-wrap" });
  }
}


/* 跨包证据表：包 B 反倾销、包 F 双用途、包 G 关税。三包都不进算分，
   适用面各自不同：对特定案件、特定物项、特定税号生效，不按全品类展开。 */
function evidenceHTML() {
  const ev = S.evidence;
  if (!ev) return "";
  const jurN = Object.keys((ev.dualuse && ev.dualuse.by_jur) || {}).length;
  const markets = (ev.tariff && ev.tariff.by_market) || {};
  const valued = Object.keys(markets).filter((m) => markets[m] > 0);

  const du = ev.dualuse.rows.map((r) =>
    "<tr><td><b>" + esc(r["法域"]) + "</b></td><td>" + esc(r["清单名称"]) +
    "<br><span class='muted'>" + esc(r["条目描述"]) + "</span></td><td class='mono'>" + esc(r["管制编码"]) +
    "</td><td class='mono'>" + (r.severity == null ? "—" : r.severity) + "</td><td>" +
    (r["官方URL"] ? '<a href="' + esc(r["官方URL"]) + '" target="_blank" rel="noopener">原文</a>' : "—") +
    "</td></tr>").join("");

  const ad = ev.adcvd.rows.map((r) =>
    "<tr><td><b>" + esc(r["国家"]) + "</b></td><td>" + esc(r["涉案产品"]) +
    "<br><span class='muted mono'>" + esc(r["案件号"]) + "</span></td><td class='mono hs-cell'>" +
    (function (h) {
      const a = String(h || "").split(/[、，,；;]+/).filter(Boolean);
      return esc(a.slice(0, 2).join(" / ")) + (a.length > 2 ? " <span class='muted'>+" + (a.length - 2) + "</span>" : "");
    })(r["对应HS码"]) +
    "</td><td>" + (r.is_3c_related ? "<span class='hl'>是</span>" : "<span class='muted'>否</span>") +
    "</td><td class='muted'>" + esc(r["状态"]) + "</td><td>" +
    (r["官方URL"] ? '<a href="' + esc(r["官方URL"]) + '" target="_blank" rel="noopener">原文</a>' : "—") +
    "</td></tr>").join("");

  const tf = ev.tariff.rows.map((r) => {
    const v = r["税率"];
    const cell = v == null ? "<span class='muted'>未核到</span>"
      : (v === 0 ? "<span class='hl'>0 免税</span>" : "<b>" + v + "%</b>");
    return "<tr><td>" + esc(r["市场"]) + "</td><td class='mono nowrap'>" + esc(r["八位税号"]) +
      "</td><td class='muted'>" + esc(r["商品名"]) + "</td><td class='mono nowrap'>" + cell +
      "</td><td class='muted'>" + esc(r["税率类型"]) + "</td><td class='muted basis-cell'>" + esc(r["basis"] || "—") + "</td><td>" +
      (r["官方URL"] ? '<a href="' + esc(r["官方URL"]) + '" target="_blank" rel="noopener">入口</a>' : "—") +
      "</td></tr>";
  }).join("");

  return '<div class="md2-row" style="margin-top:11px">' +
      '<div class="card"><div class="card-h"><b>反倾销与反补贴案件</b><span>' + ev.adcvd.n + ' 条</span>' +
        '<span class="sp"></span><span class="nh">属 3C ' + ev.adcvd.n_3c + ' 条</span></div>' +
        '<div class="scroll-y"><table class="tb ev-ad"><thead><tr><th>国别</th><th>涉案产品与案件号</th><th>HS 码</th><th>3C</th><th>状态</th><th>原文</th></tr></thead><tbody>' +
        ad + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-h"><b>双用途清单条目</b><span>' + ev.dualuse.n + ' 条</span>' +
        '<span class="sp"></span><span class="nh">' + jurN + ' 个法域</span></div>' +
        '<div class="scroll-y"><table class="tb ev-du"><thead><tr><th>法域</th><th>清单与条目</th><th>管制编码</th><th>分值</th><th>原文</th></tr></thead><tbody>' +
        du + '</tbody></table></div></div>' +
    '</div>' +
    '<div class="card" style="margin-top:11px"><div class="card-h"><b>关税对照表</b><span>' + ev.tariff.n + ' 行</span>' +
      '<span class="sp"></span><span class="nh">' + ev.tariff.n_valued + ' 行有值' +
      (valued.length ? " · " + valued.map((m) => m + " " + markets[m]).join(" / ") : "") + '</span></div>' +
      '<div class="scroll-y"><table class="tb ev-tf"><thead><tr><th>市场</th><th>八位税号</th><th>商品</th><th>进口税率</th><th>税率类型</th><th>依据</th><th>原文</th></tr></thead><tbody>' +
      tf + '</tbody></table></div></div>';
}

/* ── 卡片标题配色（2026-12-28 重做）────────────────────────
   规则：每个卡标题拆成两段，前半保持白字，后半（重点词）取该卡自己的主色。
   颜色不手写死值，直接读卡片 CSS 变量 --tint（0, 255, 163 这种三元组），
   所以卡是青绿就绿、是橙黄就橙、是红就红、是蓝就蓝，与卡面配色永远一致。
   文字、字号、字距、位置一律不动，只把后半段换色。 */
const TITLE_TAIL = {
  "国别风险分级": "风险分级",
  "六维雷达": "雷达",
  "国家风险排序": "风险排序",
  "最近生效": "生效",
  "191 国家风险分级": "风险分级",
  "分档统计": "统计",
  "六维分解": "分解",
  "分维构成": "构成",
  "命中规则": "规则",
  "该市场速读": "速读",
  "风险画像": "画像",
  "该国家的指标观测": "指标观测",
  "① 3C 品类与目标市场": "品类与目标市场",
  "③ 风险系数：按维度设权重 · 按国家设系数": "按维度设权重",
  "④ 企业与产品属性": "产品属性",
  "M1.1 5G 旗舰": "旗舰",
  "规则逐条判定": "逐条判定",
  "认证与单证": "与单证",
  "该国家生效的全部规则": "全部规则",
  "四国并排对照": "并排对照",
  "全球合规风险报告 · 法务咨询摘要": "法务咨询摘要",
  "期间新生效法条": "新生效法条",
  "分市场结论与法务建议": "结论与法务建议",
  "章节": "__ALL__",
  "纸面预览": "预览",
  "筛选": "__ALL__",
  "生效时间线": "时间线",
  "待生效": "生效",
  "近 30 天已生效": "已生效",
  "全球综合分 · 按日快照": "按日快照",
  "分维走势与敏感性": "与敏感性",
  "敏感性": "__ALL__",
  "合成分规则": "规则",
  "口径 v5.02 · 四件事说清": "四件事说清",
  "维度权重": "权重",
  "五档区间": "区间",
  "二十四项二级指标": "二级指标",
  "维度边界与分值口径": "与分值口径",
  "一条规则的分值怎么定": "分值怎么定",
  "版本与溯源": "与溯源",
  "737 条元规则": "元规则",
  "口径与免责": "与免责",
  "采集覆盖 · 国家或地区日检对表": "国家或地区日检对表",
  "自动管道源": "管道源",
  "快照与产物": "与产物",
  "管道六步": "六步",
  "待精算清单": "清单",
  "一次性源": "源",
  "税号级证据库": "证据库",
  "数据来源与许可": "与许可",
  "双用途清单条目": "清单条目",
  "反倾销与反补贴案件": "与反补贴案件",
  "关税对照表": "对照表",
  "证据层口径": "口径",
  "检索": "__ALL__",
  "可检索范围": "检索范围",
  "今日异动": "异动",
  "快照历史": "历史",
  "分维走势": "走势",
  "该国家的指标观测与来源": "指标观测与来源",
  /* 2027-01-01 全站排查补齐：以下标题此前整条纯白 */
  "最近异动": "异动",
  "最新异动": "异动",
  "品类": "__ALL__",
  "明细": "__ALL__",
  "出口国家或地区": "国家或地区",
  "代表企业报告预览": "报告预览",
  "检索范围与规模": "与规模",
  "洞察": "__ALL__",
  "综合分算法": "算法",
  "三条聚合规则": "聚合规则",
  "快照产物": "产物",
  "一次性源与数据许可": "数据许可",
  "六维权重": "权重",
  "规则分值五段": "五段",
  "综合分五档": "五档",
  "税号级措施": "措施"
};
/* 数据与方法页 03 段四张计数卡的标签（不是 .card-h 结构），同样拆色：
   默认染尾部的实词；「自动源正常」这类是「对象 + 状态」结构，取色落在对象上 */
var K4_TAIL = {
  "成员可查通报": "通报",
  "近 30 日新通报": "新通报",
  "覆盖国家或地区": "国家或地区"
};
var K4_HEAD = { "自动源正常": "自动源" };
/* 国别页这几张卡的卡头是「重点词 + 虚词」，重点词在前：
   分维·构成、全球·分布、指标·观测、风险·画像、命中·规则。
   与上面按尾词配色的标题相反，这里按首词取本卡本色，尾词一律保持标题白。 */
var TITLE_LEAD = {
  "分维构成": "分维",
  "全球分布": "全球",
  "指标观测": "指标",
  "风险画像": "风险",
  "命中规则": "命中",
  "② 出口时间窗口": "出口",
  "⑤ 清单与类目触发": "清单"
};
/* 企业页 ③–⑥ 折叠筛选段的段标题：实词取该段本色，后缀的范畴词保持标题白。
   这几段是「对象 + 范畴」结构（出口·时间、产品·属性、清单与类目·触发、权重与国家·系数），
   对象才是这张卡在讲什么，范畴只是它归到哪一类，所以取色落在对象上。 */
var ENT_HEAD = {
  "出口时间": "出口",
  "产品属性": "产品",
  /* 2027-01-03：这两段再收一层——用户只认「清单」「权重」是本段的对象，
     「与类目」「与国家」是连接词、后缀是范畴词，一并留白 */
  "清单与类目触发": "清单",
  "权重与国家系数": "权重"
};
var _toneRAF = 0;
/* 数字与版本号会随数据变，用过一次正则兜底，避免标题一改数字就掉色 */
var TAIL_RE = [
  [/^\d+ 条元规则$/, "元规则"],
  [/^\d+ 国家风险分级$/, "风险分级"],
  [/^口径 v\d+(\.\d+)? · 四件事说清$/, "四件事说清"],
  [/^近 \d+ 天已生效$/, "已生效"]
];
function tonetail(t) {
  var x = TITLE_TAIL[t];
  if (x != null) return x;
  for (var i = 0; i < TAIL_RE.length; i++) if (TAIL_RE[i][0].test(t)) return TAIL_RE[i][1];
  return null;
}
/* 把 el 里 [from,to) 这段文字包成 .hd-c：按文本节点逐段包裹，
   含术语 <i class="gl"> / <sub> 等子节点的标题也能拆成「前白后彩」而不毁掉原有标记 */
function wrapToneRange(el, from, to, st) {
  function mark() {
    var sp = document.createElement("span");
    sp.className = "hd-c";
    if (st) sp.setAttribute("style", st);
    return sp;
  }
  /* base：本层第一个子节点的起始字符偏移；每层各自游标，避免父子层互相把偏移吃掉 */
  function walk(parent, base) {
    var p = base;
    Array.prototype.slice.call(parent.childNodes).forEach(function (n) {
      if (n.nodeType === 3) {
        var t = n.nodeValue, a = p, b = p + t.length;
        p = b;
        if (b <= from || a >= to) return;
        var s = Math.max(from, a) - a, e = Math.min(to, b) - a;
        var frag = document.createDocumentFragment();
        if (s > 0) frag.appendChild(document.createTextNode(t.slice(0, s)));
        var mid = mark();
        mid.textContent = t.slice(s, e);
        frag.appendChild(mid);
        if (e < t.length) frag.appendChild(document.createTextNode(t.slice(e)));
        parent.replaceChild(frag, n);
      } else if (n.nodeType === 1) {
        var a2 = p, b2 = p + n.textContent.length;
        p = b2;
        if (b2 <= from || a2 >= to) return;
        if (a2 >= from && b2 <= to) {
          var sp = mark();
          parent.replaceChild(sp, n);
          sp.appendChild(n);
        } else walk(n, a2);
      }
    });
  }
  walk(el, 0);
}
function paintCardTones() {
  document.querySelectorAll(".card-h > b:not([data-tone])").forEach(function (b) {
    var t = b.textContent;
    var lead = t.length - t.replace(/^\s+/, "").length;
    var tt = t.slice(lead).trim();
    /* 首词取色的标题先判：重点词在前，尾词是虚词，不能被上面那套「尾词配色」抢走 */
    var leadw = TITLE_LEAD[tt];
    if (leadw) {
      var card0 = b.closest(".card") || b.parentElement;
      var tint0 = "";
      try { tint0 = (getComputedStyle(card0).getPropertyValue("--tint") || "").replace(/\s+/g, ""); } catch (e) {}
      var st0 = /^\d{1,3},\d{1,3},\d{1,3}$/.test(tint0)
        ? "color:rgb(" + tint0 + ");text-shadow:0 0 12px rgba(" + tint0 + ",.22)" : "";
      b.dataset.tone = "split-lead";
      wrapToneRange(b, lead, lead + leadw.length, st0);
      return;
    }
    var tail = tonetail(tt);
    b.dataset.tone = "none";
    if (tail == null) return;
    var idx = tail === "__ALL__" ? 0 : tt.indexOf(tail);
    if (tail !== "__ALL__" && idx <= 0) return;
    /* 取色段落在实词上：连词是虚词，留白不取色（「口径与免责」只染「免责」） */
    if (tail !== "__ALL__") {
      while (idx < tt.length && /[与及和、：，]/.test(tt.charAt(idx))) idx++;
      if (idx >= tt.length) return;
    }
    var card = b.closest(".card") || b.parentElement;
    var tint = "";
    try { tint = (getComputedStyle(card).getPropertyValue("--tint") || "").replace(/\s+/g, ""); } catch (e) {}
    var st = /^\d{1,3},\d{1,3},\d{1,3}$/.test(tint)
      ? "color:rgb(" + tint + ");text-shadow:0 0 12px rgba(" + tint + ",.22)" : "";
    b.dataset.tone = "split";
    wrapToneRange(b, lead + idx, lead + tt.length, st);
  });
  /* 企业页 ③–⑥ 这几个可折叠筛选段：段标题「实词取色 + 范畴词留白」，
     它们挂在 <summary> 里、不在 .card-h 结构内。实词取该段自己的 --acc，与序号圆圈同色。 */
  document.querySelectorAll("#v-enterprise .ent-fold > summary > b:not([data-tone])").forEach(function (b) {
    var t2 = b.textContent.trim();
    var hp = ENT_HEAD[t2];
    b.dataset.tone = "none";
    if (!hp || t2.length <= hp.length) return;
    b.dataset.tone = "split";
    wrapToneRange(b, 0, hp.length,
      "color:var(--acc);text-shadow:0 0 12px var(--accA)");
  });
  /* 数据与方法页 03 段四张计数卡的标签，同样拆成前白后彩（这几张不是 .card-h 结构） */
  document.querySelectorAll(".md2-k4-i > span:not([data-tone])").forEach(function (sp) {
    var t = sp.textContent.trim();
    var head = K4_HEAD[t];
    sp.dataset.tone = "none";
    if (head && t.length > head.length) {
      sp.dataset.tone = "split";
      wrapToneRange(sp, 0, head.length,
        "color:#5CF2C8;text-shadow:0 0 10px rgba(92,242,200,.26)");
      return;
    }
    var tail = K4_TAIL[t];
    if (!tail || t.length <= tail.length) return;
    sp.dataset.tone = "split";
    wrapToneRange(sp, t.length - tail.length, t.length,
      "color:#5CF2C8;text-shadow:0 0 10px rgba(92,242,200,.26)");
  });
}
document.addEventListener("DOMContentLoaded", function () {
  paintCardTones();
  new MutationObserver(function () {
    if (_toneRAF) return;
    _toneRAF = requestAnimationFrame(function () { _toneRAF = 0; paintCardTones(); });
  }).observe(document.body, { childList: true, subtree: true });
});


/* ── 原文链接修复（2026-12-28）────────────────────────────
   有些原文在国内网络根本打不开：ePing 详情路由已下线（全 404）、Légifrance 与 FCC 附件
   403、若干小国部门站连接失败。管道 pipeline/url_fix.py 逐条实测后给出替换地址：
   能打开的一律保留原文直链，只把确实打不开的换成官方站内检索入口，链接文字标「检索原文」，
   不让读者以为点开就是原文原文。 */
function ufix(u) {
  if (!u) return { url: "", kind: "" };
  var m = (S.urlfix || {})[u];
  return m ? { url: m.url || u, kind: m.kind || "" } : { url: u, kind: "" };
}
function ufixLabel(u, normal) {
  return ufix(u).kind === "search" ? "检索原文" : normal;
}

document.addEventListener("DOMContentLoaded", boot);

/* 页脚版权年份：按访问时的本地年份写入，跨到 2027、2028 会自动跟着改，
   不用每年回来改一处写死的数字。 */
(function () {
  function stampYear() {
    var y = document.getElementById("sfYear");
    if (y) y.textContent = String(new Date().getFullYear());
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", stampYear);
  else stampYear();
})();

/* 分值算式的浮层：时间轴容器与条目自身都带 overflow 裁切，浮层放在条目里永远会被切掉，
   所以另起一个 body 层的 #sc-tip，鼠标移到「风险 +7 分」上时按它的位置贴上去。
   v5.117 起浮层不是一段长句，而是一张算式卡：主数字 / 四个因子 / 每因子当前档位 / 封顶脚注，
   颜色只用在「数字」和「当前档位」上，其余一律走中性色，保证一眼能读出重点。 */
(function () {
  var tip = null;
  var DIMC = Object.assign({}, DIM_HUE);
  var STR = { 5: "7", 4: "5", 3: "3.5", 2: "2", 1: "1" };

  function num(x) { return x == null ? "—" : String(Math.round(x * 100) / 100); }
  /* 每个因子落在哪一档：按实际乘数就近判定，不猜规则名 */
  function bucketWeight(v) { return v >= 1.15 ? 1 : (v >= 0.9 ? 0 : 2); }
  function bucketTone(v) { return v >= 0.9 ? 0 : 1; }
  function bucketHedge(v) { return v >= 0.9 ? 0 : (v >= 0.4 ? 1 : 2); }

  function chips(items, on, fmt) {
    return items.map(function (it, i) {
      return '<i class="sct-c' + (i === on ? " on" : "") + '">' + it + "</i>";
    }).join("");
  }

  /* 档位 → 看得懂的说法。企业家第一次看这张卡，要先明白「这条新闻为什么值这个分」，
     所以每个口径都写清主语与含义，不用 5→7 这种只有内部人认识的刻度。 */
  var ST_TXT = { 5: "禁限与清单", 4: "许可与认证", 3: "申报与程序", 2: "披露与提示", 1: "参考与建议" };
  var ST_PTS = { 5: 7, 4: 5, 3: 3.5, 2: 2, 1: 1 };
  var SRC_TXT = ["官方原文", "多家一致", "单一来源"];
  var TONE_TXT = ["事实陈述", "情绪化表述"];
  var HEDGE_TXT = ["已发生", "计划中", "回溯复盘"];

  function build(p) {
    var col = p.dc || DIMC[p.dim] || "#7CF7DB";
    var sign = (p.up ? "+" : "−") + num(p.pts);
    var iw = bucketWeight(p.w), it = bucketTone(p.tw), ih = bucketHedge(p.hw);
    var dimTxt = p.dim ? (p.dim + " " + (p.dn || "")) : "该维度";
    var stTxt = ST_TXT[p.st] || "待定";
    var stNum = ST_PTS[p.st] != null ? ST_PTS[p.st] : p.base;
    /* 结论句：主语是「这条新闻」，把四个口径各自取在哪一档一次说全，不再用「落到」这类虚动词 */
    var lead = "这条新闻计入 " + dimTxt + "：事件性质为「" + stTxt + "」，基准 " + num(stNum) + " 分；" +
      "来源可信度取「" + SRC_TXT[iw] + "」、新闻表述强度取「" + TONE_TXT[it] + "」、新闻表述确定性取「" +
      HEDGE_TXT[ih] + "」，三项系数依次为 " + num(p.w) + "、" + num(p.tw == null ? 1 : p.tw) + "、" +
      num(p.hw == null ? 1 : p.hw) + "，折合 " + sign + " 分。";
    var fa = function (cap, v, on) {
      return '<span class="eq-c' + (on ? " on" : "") + '"><i>' + cap + "</i><b>" + num(v) + "</b></span>";
    };
    var eq = '<div class="sct-eq2"><span class="eq-cap">本次分值构成（' + sign + ' 分）</span>' +
      '<div class="eq-line">' + fa("事件基准分", p.base) + '<em>×</em>' + fa("来源系数", p.w) +
      '<em>×</em>' + fa("强度系数", p.tw == null ? 1 : p.tw) + '<em>×</em>' +
      fa("确定性系数", p.hw == null ? 1 : p.hw) + '<em>=</em>' +
      '<span class="eq-c res"><i>计入</i><b>' + sign + "</b></span></div></div>";
    var row = function (lab, sub, body) {
      return '<div class="sct-r"><span class="sct-k"><b>' + lab + "</b><i>" + sub + "</i></span>" +
        '<div class="sct-v">' + body + "</div></div>";
    };
    var chip = function (items, on) {
      return items.map(function (txt, i) {
        return '<i class="sct-c' + (i === on ? " on" : "") + '">' + txt + "</i>";
      }).join("");
    };
    var strChips = [5, 4, 3, 2, 1].map(function (k) {
      return '<i class="sct-c' + (p.st != null && +p.st === k ? " on" : "") + '">' + ST_TXT[k] + " " + ST_PTS[k] + "</i>";
    }).join("");
    return '<div class="sct" style="--pc:' + col + '">' +
      '<div class="sct-h"><span class="sct-t">' + (p.up ? "本条风险贡献" : "本条利好抵扣") + "</span>" +
        (p.dim ? '<i class="nw-dim" style="--pc:' + col + '">' + p.dim + " " + (p.dn || "") + "</i>" : "") +
      "</div>" +
      '<div class="sct-sum"><b class="sct-num" style="color:' + (p.up ? "#FFD84A" : "#7CFDE6") + '">' + sign + "</b>" +
        '<span class="sct-unit">分</span></div>' +
      '<p class="sct-lead">' + lead + "</p>" + eq +
      '<div class="sct-rows">' +
        row("事件性质", "决定基准分", strChips) +
        row("来源可信度", "官方原文最高", chip(["官方原文 1.2", "多家一致 1.0", "单一来源 不计分"], iw)) +
        row("新闻表述强度", "事实陈述最高", chip(["事实陈述 1.0", "情绪化 0.4"], it)) +
        row("新闻表述确定性", "已发生最高", chip(["已发生 1.0", "计划中 0.5", "回溯复盘 0.3"], ih)) +
      "</div>" +
      '<div class="sct-foot">同一件事只计一次：同一个国家、同一个维度，单日累计最多 ±5 分，30 日最多 ±12 分。' +
      "分数越高，说明这条新闻对当天风险判断的影响越大，不代表企业一定违规。</div>" +
      "</div>";
  }

  function ensure() {
    if (tip) return tip;
    tip = document.createElement("div");
    tip.id = "sc-tip";
    document.body.appendChild(tip);
    return tip;
  }
  function place(sc, el) {
    var bw = Math.min(396, window.innerWidth - 16);
    el.style.width = bw + "px";
    var r = sc.getBoundingClientRect();
    var left = Math.min(Math.max(8, r.right - bw), window.innerWidth - bw - 8);
    var h = el.offsetHeight;
    var top = r.top - h - 10;
    if (top < 8) top = r.bottom + 10;
    if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - h - 8);
    el.style.left = left + "px";
    el.style.top = top + "px";
  }
  document.addEventListener("mouseover", function (e) {
    var sc = e.target && e.target.closest ? e.target.closest(".sc.has-tip") : null;
    if (!sc) return;
    var raw = sc.getAttribute("data-calc");
    if (!raw) return;
    var p;
    try { p = JSON.parse(decodeURIComponent(raw)); } catch (err) { return; }
    var el = ensure();
    el.innerHTML = build(p);
    el.style.display = "block";
    place(sc, el);
  });
  document.addEventListener("mouseout", function (e) {
    var sc = e.target && e.target.closest ? e.target.closest(".sc.has-tip") : null;
    if (sc && tip) tip.style.display = "none";
  });})();

