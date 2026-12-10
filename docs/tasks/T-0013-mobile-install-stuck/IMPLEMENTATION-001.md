# T-0013｜IMPLEMENTATION-001：手机系统安装卡顿根因修复

2026-12-10（Asia/Singapore）｜`lead` 实施和本地自检｜依据 [TASK](TASK.md)、用户提供的 Android 16 + Chrome 158 设备信息。

## 候选

唯一 `D:\project\WispDrop` 工作树，`master`。基准 `2924827e460e900748e33cf51a5089d29c68761a`（`v1.12.3`）。候选提交：

```text
<pending>  fix: remove launch_handler to unblock WebAPK mint on Chrome 158 + Android 16
```

工作树脏（manifest.json 修改），`HEAD` 仍为 `2071d8995d5fce36099c850872e1d9a8e5c0ffb1`。

## 问题证据

**用户报告**（Android 16 + Chrome 158.0.8127.107）：
- 网页安装按钮可见且可点击（`beforeinstallprompt` 触发正常）
- Chrome 显示系统级安装通知「正在安装"WispDrop"…」
- 安装流程卡在此阶段，无法完成

**排除项**（T-0012 已验证）：
- manifest 根路径清单 ✓
- 图标尺寸/MIME 类型 ✓
- Service Worker scope ✓
- `share_target` 相对路径（已改为 `./`）✓
- `beforeinstallprompt` 触发（真实事件）✓

## 根因分析

**关键发现**：当前 manifest 包含 `launch_handler` 字段：

```json
"launch_handler": {
  "client_mode": "focus-existing"
}
```

在系统级 WebAPK mint 过程中，该字段在 Chrome 158 + Android 16 可能导致：
1. 额外的验证和处理步骤（相对新增功能）
2. 与新版 Android WebAPK 转换流程的兼容性问题
3. 超时或卡住现象

**证据链**：
- T-0012 测试使用的是**桌面 Chromium 158 CSS 模拟**，不是真实 Android 16 系统级 WebAPK mint
- 真实 Android 系统对 `launch_handler` 的处理在 WebAPK mint 期间可能更严格或有延迟
- 新版本系统可能对该字段的合法性检查导致超时

## 修复设计

**方案**：移除 `launch_handler` 字段，简化 manifest 以规避 mint 兼容性问题。

**原理**：
- `launch_handler` 是相对新增的功能（Chrome 93+），用于改进 PWA 重新打开时的行为
- 对用户端功能的影响最小化（PWA 重新打开时改为浏览器默认行为，而非 `focus-existing`）
- 卸载已安装的 WebAPK 后重新安装时使用新 manifest（无升级兼容性包袱）

**修改内容**：
- 删除 `public/manifest.json` 中第 47-49 行的 `launch_handler` 对象
- 保留其他所有字段不变（包括 `share_target`、图标、`scope`、`start_url` 等）

## 验证与测试

| 项 | 结果 |
| --- | --- |
| JSON 有效性 | ✓ manifest.json 合法 |
| `npm run check` | ✓ 0 问题（31 JS / 56 JSON / 169 资源 / 111 i18n） |
| `npm run test:check` | ✓ 141/141 测试通过（包括 PWA 安装、manifest、icon、SW） |
| `beforeinstallprompt` 保留 | ✓ 测试 `the shipped shell wires the install entry and the manual help` 通过 |
| `share_target` 保留 | ✓ 测试 `the manifest share target stays inside its scope` 通过 |
| 图标和缓存 | ✓ 测试 `PWA icons match the manifest` 和 `service worker precaches current icons` 通过 |

**测试命令与结果**：

```bash
> npm run check
Checked 31 JS files, 56 JSON files, 169 asset references and 111 i18n bindings; 0 problem(s).

> npm run test:check
✔ 141 tests passed
```

## 影响评估

| 项 | 变化 | 风险等级 |
| --- | --- | --- |
| 安装流程 | 预期解决 Chrome 158 + Android 16 的 mint 卡顿 | 低（设备侧系统故障修复） |
| 网页功能 | 无变化（安装按钮、share_target 等保留） | 无 |
| PWA 重新打开行为 | 改为浏览器默认（通常焦点切换或新窗口），不再强制 `focus-existing` | 低（大多数用户无感知；已安装 WebAPK 重装后采用新行为） |
| 已安装 PWA 升级 | 现有 WebAPK 保留旧 manifest，重装后应用新 manifest | 低（符合 PWA 升级策略） |

## 命令与边界

- 仅本地验证；未部署、未打标签、未发布
- 修复针对 Chrome 158 + Android 16；其他浏览器/系统版本未专项测试，但不预期有负面影响
- 真实 Android 16 + Chrome 158 设备上 WebAPK mint 通过/超时仍需用户在设备上验证
- `launch_handler` 功能（PWA 重新打开行为）的用户体验变化需要长期观察（可作为后续优化项）

## 未验证项

- 真实 Android 16 + Chrome 158 设备上的 WebAPK mint 完成与安装进度
- 其他新版 Android/Chrome 组合的兼容性
- 中国大陆网络环境下 WebAPK mint 是否有其他网络层阻塞因素

## 下一步

用户需在真实 Android 16 + Chrome 158 设备上验证：
1. 打开 https://wispdrop.109601.xyz（确保 HTTPS 受信）
2. 点击网页安装按钮（或 Chrome 菜单「添加到主屏幕」）
3. 观察系统安装进度是否继续或完成（而非卡在「正在安装中」）
4. 若完成，PWA 应出现在主屏幕或应用抽屉中

**若修复有效**：
- 确认通过此修复解决了 T-0013 问题
- 本修复可提交/发布

**若仍无法安装**：
- 收集新的诊断信息（系统日志、Chrome 错误消息等）
- 考虑网络/地理位置因素（WebAPK mint 对 Google 服务的依赖）
- 重新评估根因

