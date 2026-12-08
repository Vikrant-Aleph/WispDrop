# T-0008 / REVIEW-011：v1.11.5 已发布后的验收复审（徽标垂直中轴未对齐）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 11 轮｜日期：2026-12-08（Asia/Shanghai）｜审查者：独立审查 Agent。只读复审：未修改产品代码、实施报告或历史审查；仅新增本报告。真实浏览器测量在临时目录与本机 Chromium 中完成，未写入仓库。
- 触发：用户对 `v1.11.5` 实机截图指出「NAT 徽标横向中轴线应与『您可以被发现：xxxx』方框横向中轴线对齐，但实际没有」，据此**不予验收**。
- 复审对象：已发布的 `v1.11.5`（发布提交 `d9cc33b`，标签 `v1.11.5`；其后仅 `673c88f` 记录发布结果），涉及 [IMPLEMENTATION-009](IMPLEMENTATION-009.md)、[REVIEW-010](REVIEW-010.md)、[FIXES](FIXES.md) 中与徽标布局相关的结论。
- 结论摘要：**未通过。** 用户指出的对齐缺陷**真实存在且可稳定复现**：徽标垂直中心比方框垂直中心高 **7.5 px**，在 1280/900/600/390 四种视口宽度下均为相同值。根因是 [styles-main.css](../../../public/styles/styles-main.css#L517-L519) 的 `.discovery-wrapper { margin: 15px auto auto; }` 与 flex `align-items: center` 叠加：外边距参与 `align-items: center` 的居中计算方式导致盒子整体上移 7.5 px（`margin-top 15px` / 2）。REVIEW-010 判定「布局目标达成」的结论**对垂直对齐过度乐观**，本报告重新打开该项。

## 1. 现象与用户诉求

用户要求：NAT 徽标的**横向中轴线**与「您可以被发现：xxxx」方框的**横向中轴线**对齐（同一水平中线）。截图显示徽标明显偏上，方框下沿更低。

该诉求属 REQ-305 的「位置」要求，不是纯审美：徽标与方框并列呈现，未对齐会被读成「徽标漂浮在方框上方」，用户据此拒绝验收。

## 2. 独立测量（真实 Chromium）

方法：以本机 Chrome 158 通过 CDP 加载 `http://127.0.0.1:<port>/`（本地静态服务指向仓库 `public/`），读取 `#nat-type` 与 `footer .discovery-wrapper` 的 `getBoundingClientRect()`，比较两者垂直中心。

| 视口 | 徽标中心 | 方框中心 | Δ（徽标中心 − 方框中心） | 徽标高 | 方框高 |
| --- | --- | --- | --- | --- | --- |
| 1280×900 | — | — | **−7.5 px** | 20 px | 32 px |
| 900×900 | — | — | **−7.5 px** | 20 px | 32 px |
| 600×900 | — | — | **−7.5 px** | 20 px | 32 px |
| 390×844（移动） | — | — | **−7.5 px** | 20 px | 32 px |
| 1280×900（显示已配对设备/公共房徽标后） | — | — | **−7.5 px** | 20 px | 32 px |

首次测量的原始值：徽标 `445.5–465.5`（中心 455.5），方框 `447–479`（中心 463），差值 **−7.5 px**；`getComputedStyle(panel).marginTop === '15px'`，父行 `alignItems === 'center'`。

**结论**：偏差恒定、与视口宽度无关、与面板内是否显示额外徽标无关，属结构性 CSS 问题而非某状态下的偶发。

## 3. 根因

[index.html](../../../public/index.html#L162-L176) 的结构是：

```html
<div class="row center wrap discovery-row">
    <span id="nat-type" class="badge badge-nat-type">…</span>
    <div class="discovery-wrapper panel border row">…</div>
</div>
```

[styles-main.css](../../../public/styles/styles-main.css) 相关规则：

- `.center { display:flex; align-items:center; justify-content:center; }`（第 138–142 行）
- `.discovery-wrapper { margin: 15px auto auto; }`（第 517–519 行）——`margin-top: 15px` 原本用于让方框相对页面下移
- `.badge-nat-type { align-self: center; margin: 2px; }`（第 553–558 行）

在 `align-items: center` 的 flex 行中，项目的外边距参与对齐区域计算：方框带上 `margin-top: 15px` 后，其「外边距盒」比内容盒高 15 px，居中时内容盒相对行中线上移约 `15/2 = 7.5 px`；徽标无该外边距，于是两者中心相差 7.5 px。这与测量值完全吻合。

[IMPLEMENTATION-009](IMPLEMENTATION-009.md#L14) 把 `.discovery-row { justify-content:center; gap:6px }` 与 `.badge-nat-type { align-self:center }` 视为足以达成对齐，未处理 `.discovery-wrapper` 的既有 `margin-top`，也未验证两盒中心是否重合。

## 4. 为何既有测试未捕获（测试缺口）

[browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs#L345-L350) 的几何断言是：

```js
assert.equal(natBadge.insidePanel, false, …);                       // 未包含
assert.ok(natBadge.badgeRight <= natBadge.panelLeft, …);            // 在左
assert.ok(natBadge.badgeTop < natBadge.panelBottom
       && natBadge.badgeBottom > natBadge.panelTop, …);             // 仅要求"垂直区间重叠"
```

第三条只断言**区间有重叠**，而本例中徽标 `445.5–465.5` 与方框 `447–479` 确实重叠，因此 7.5 px 偏移可以通过。结构性回归用例（`connectivity-about.test.mjs`）只检查 DOM 顺序与类名，也不涉及几何。

**这是本轮的方法性缺陷**：`REVIEW-010` 采信了「insidePanel=false + 垂直重叠」即等于「同一行对齐」，未做中线比较。断言需要升级为**中心线容差**比较。

## 5. 发现清单

| ID | 级别 | 状态 | 标题 |
| --- | --- | --- | --- |
| R-015 | **P2** | OPEN | NAT 徽标垂直中心比方框中心高 7.5 px，未满足「横向中轴对齐」的验收要求 |
| R-016 | P3 | OPEN | 几何回归断言只检查区间重叠，无法发现中线偏移（R-015 未被捕获的直接原因） |

### R-015（P2）：徽标与方框垂直中轴不对齐

- **位置**：[styles-main.css](../../../public/styles/styles-main.css#L517-L519)（`.discovery-wrapper` 的 `margin-top`）与 [styles-main.css](../../../public/styles/styles-main.css#L548-L558)（`.discovery-row` / `.badge-nat-type`）。
- **触发条件**：任何视口、任何状态下渲染页脚即出现；不需要配对或公共房。
- **实际结果**：徽标中心 455.5，方框中心 463，Δ = **−7.5 px**（徽标偏上）；四种视口与「显示额外徽标」状态均相同。
- **预期行为**：两者横向中轴线重合（Δ ≈ 0，工程上允许 ≤ 1 px 的亚像素/字体差异）。
- **影响**：用户可见的布局缺陷，直接导致本轮验收被拒。功能、安全、数据无影响。
- **严重度说明**：定为 **P2** 而非 P3——它是用户明确点名并据此拒绝验收的可见缺陷，且已随 `v1.11.5` 发布；但它不涉及数据、安全或功能正确性，故未定为 P1。
- **根因线索**：`.discovery-wrapper` 的 `margin-top: 15px` 在 `align-items: center` 行内参与外边距盒居中，导致内容盒上移半个外边距。
- **最小修复建议**（供主开发评估，非本报告实施）：把该外边距从「参与 flex 居中」的位置移出，例如给 `.discovery-row` 加 `margin-top` 并由行内项目共享，或对该行使用 `align-items: flex-start` 后显式对齐，或把 `margin-top` 改为「行级 padding」；同时保持方框相对页面的既有视觉下移量不变。**具体方案与是否递增缓存世代（当前 `.22`）由主开发决定并记录。**
- **复验方法**：真实 Chromium 读取两盒 `getBoundingClientRect()`，断言 `|badgeCenter − panelCenter| ≤ 1`；至少覆盖 1280、600、390 三种宽度与「显示额外徽标」状态各一次。

### R-016（P3）：几何断言不足以捕获中线偏移

- **位置**：[browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs#L349-L350)。
- **实际**：`badgeTop < panelBottom && badgeBottom > panelTop` 只证明两盒垂直区间相交；7.5 px 偏移天然满足该条件。
- **预期**：断言中线重合且带明确容差，失败信息给出实际 Δ。
- **影响**：本轮 R-015 因此漏检并进入发布；后续任何垂直偏移同样不会被发现。
- **最小修复**：在现有几何阶段增加中心线断言 `Math.abs(((b.top+b.bottom)/2) - ((p.top+p.bottom)/2)) <= 1`，并保留左置与外部断言。
- **复验**：把 `.badge-nat-type` 临时加 `margin-top: 6px` 制造偏移，该断言应失败；恢复后通过。

## 6. 实测记录

环境：Windows；Node 24.18.0；Chrome 158.0.8127.108；仅回环与本机静态文件，无外网。

| 项目 | 结果 |
| --- | --- |
| 徽标/方框垂直中心差 | **−7.5 px**（1280/900/600/390 四种视口一致） |
| `panel.marginTop` | `15px` |
| 父行 `alignItems` | `center` |
| 测试套件 | 本轮未重跑全量（缺陷为已发布 CSS 的静态几何问题，已由真实浏览器测量直接定位）；主开发修复后应按验收矩阵重跑 |
| 发布状态 | `v1.11.5` 已发布（`d9cc33b`，标签 `v1.11.5`）；本缺陷**已存在于已发布版本** |

## 7. 结论

**结论：未通过。**

用户指出的对齐缺陷真实存在：NAT 徽标垂直中心比方框中心高 **7.5 px**，四种视口稳定复现，根因为 `.discovery-wrapper` 的 `margin-top` 在 `align-items: center` 行内造成半个外边距的偏移。`REVIEW-010` 的「布局目标达成」结论在**垂直中轴对齐**这一点上不成立，本报告重新打开该项。因此：

- `REVIEW-010` 的**通过结论不足以支撑本次验收**；`v1.11.5` 已发布这一事实不改变缺陷的存在。
- 必须修复 **R-015**（P2）并补强 **R-016**（P3）后才能再次验收。
- 这是**已发布版本的可见缺陷**，是否以 `v1.11.6` 修复并发布，需负责人决定；审查者不代为发布。

**必须处理的 ID 与复验标准**：

| ID | 复验标准 |
| --- | --- |
| R-015 | 真实 Chromium 中 `|badgeCenter − panelCenter| ≤ 1 px`，覆盖 1280/600/390 宽度与显示额外徽标状态；方框相对页面的既有下移量不发生明显变化；缓存世代与发布版本处理由主开发记录 |
| R-016 | 几何阶段新增中线容差断言；人为制造 ≥3 px 偏移时该断言失败，恢复后通过 |

**未验证事项**：深色主题下的对比度、窄屏换行后徽标落到方框上方一行时的观感、Safari/Firefox 与真实手机的排布，均未测量；本轮只针对用户点名的横向中轴对齐。

**记录同步**（由维护方执行，审查者不代改）：`FIXES.md` 增加 R-015/R-016 并标为待修复；`TASK.md` 与 `INDEX.md` 的验收状态不应再记作「已通过验收」；`REVIEW-010` 的历史结论保留不变，但应注明被本报告在垂直对齐项上推翻。