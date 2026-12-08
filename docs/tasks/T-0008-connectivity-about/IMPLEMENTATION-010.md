# T-0008 IMPLEMENTATION-010｜NAT 徽标与「您可以被发现」方框中轴对齐

2026-12-08（Asia/Shanghai）｜主开发 Agent｜处理 [REVIEW-011](REVIEW-011.md) 的 R-015（P2）与 R-016（P3）。

- 触发：用户对已发布 `v1.11.5` 的实机截图指出 NAT 徽标横向中轴线未与「您可以被发现」方框对齐，据此不予验收；[REVIEW-011](REVIEW-011.md) 独立测量确认偏移 7.5 px 并判未通过，同时推翻了 [REVIEW-010](REVIEW-010.md) 在垂直对齐项上的「通过」结论。
- 基线：`master` `673c88f`（`v1.11.5` 发布提交为 `d9cc33b`）。**`v1.11.5` 已发布并存在该缺陷**，本次修复针对未发布的新提交，不改写已发布标签。
- 授权：修复缺陷与本地验证；**未**授权推送、打标签或发布（D-008 要求发布以审查通过为前置，本次修复本身尚未复审）。

## 复现

在真实应用页面上通过 CDP 读取 `#nat-type` 与 `footer .discovery-wrapper` 的 `getBoundingClientRect()`，比较两者垂直中心。修复前：

| 视口 | Δ（徽标中心 − 方框中心） |
| --- | --- |
| 1280×900 | **−7.50 px** |
| 900×900 | **−7.50 px** |
| 600×900 | **−7.50 px** |
| 390×844 | **−7.50 px** |
| 显示已配对/公共房徽标后（390） | **−61.00 px**（该行换行，徽标落到方框上方一行） |

与审查报告的 −7.5 px 一致，且恒定不随宽度变化。根因确认：`.discovery-wrapper { margin: 15px auto auto; }` 的 `margin-top: 15px` 在 `align-items: center` 的 `.discovery-row` 内参与外边距盒居中，使内容盒上移半个外边距（7.5 px）；徽标没有该外边距。

## 修复

| 文件 | 修改 |
| --- | --- |
| [styles-main.css](../../../public/styles/styles-main.css#L516-L520) | `.discovery-wrapper` 的 `margin-top` 归零（`margin: 0 auto auto`），消除参与 flex 居中的外边距。 |
| [styles-main.css](../../../public/styles/styles-main.css#L554-L575) | `.discovery-row` 承担 `margin-top: 15px`，**保持方框相对页面的既有下移量不变**；新增 `flex-wrap: nowrap`，并让 `.discovery-wrapper` 可收缩（`min-width: 0`）、徽标不收缩（`flex: none`），使窄屏时由方框内部换行而不是把徽标挤到独立一行。 |
| [browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs#L328-L375) | 几何断言升级：由「垂直区间重叠」改为**中线容差** `|badgeCenter − panelCenter| ≤ 1`，失败信息输出实际 Δ；新增横向溢出断言；并把检查提取为函数，在「默认页脚」与「显示已配对+公共房徽标」两种状态各跑一次。 |
| [service-worker.js](../../../public/service-worker.js#L3) | 缓存世代 `.22` → `.23`，否则已安装的 `v1.11.5` PWA 拿不到 CSS 修复。同步 `icon-assets`、`opfs-download-worker`、`browser-loopback` 的缓存名断言与旧世代清除列表。 |

未改动：徽标文案与取值集合、`nat-type.js` 判定、事件接线、`index.html` 结构、服务端与信令。

## 验证

Windows / Node 24.18.0 / npm 11.16.0 / Chrome 158.0.8127.108；回环与本机静态资源，STUN 为 `.invalid` 或被夹具清空。

| 项目 | 结果 |
| --- | --- |
| 修复后真实浏览器中轴 | 1280 / 900 / 600 / 390 四种宽度 × 「默认」「显示额外徽标」两种状态，共 8 组，**Δ 全部 0.00 px**；无横向溢出（`overflowX = 0`） |
| 中线断言变异实验 | 把 CSS 还原为修复前规则后，回环在几何阶段失败并输出 `NAT badge midline must match the panel midline, delta -7.50 px`；恢复后通过——证明新断言能捕获原缺陷 |
| `npm run check` | 退出 0：30 JS、56 JSON、172 资源引用，0 问题 |
| `npm run test:check` | 退出 0：**84/84** |
| `npm run test:security` | 退出 0：10/10 |
| `node --test 'dev/checks/*.test.mjs'` | **173/176**，退出 1；失败仅为未改动的 CLI 三项（Windows 检出 CRLF），与历次一致 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | 退出 0（87.6 s），含两种页脚状态的中线断言 |
| `git diff --check` | 退出 0 |

## 影响与兼容

- 视觉：徽标与方框中线重合；方框相对页面的下移量仍为 15 px（由行承担），既有布局观感不变。
- 窄屏：此前 390 px 且显示额外徽标时整行换行、徽标跑到方框上方；现改为方框内部换行，两者始终同一行——这是**顺带修正的第二个可见问题**，同属 R-015 的验收范围（审查要求覆盖「显示额外徽标」状态）。
- 已发布版本：`v1.11.5` 仍带缺陷；修复进入新提交，需另定是否发布（例如 `v1.11.6`）。
- 回滚：撤回本 4 个产品路径即可回到 `v1.11.5` 行为。

## 剩余风险与待确认

- 深色主题下的对比度、Safari/Firefox 与真实手机的排布仍未做截图级核验；本次只针对用户点名的中轴对齐与宽度回归。
- `v1.11.5` 已发布且含 R-015；是否以新版本发布修复、是否保留 `v1.11.5` 标签，需负责人决定。
- 本报告不是独立复审结论；R-015/R-016 状态为 `FIXED_PENDING_REVIEW`。