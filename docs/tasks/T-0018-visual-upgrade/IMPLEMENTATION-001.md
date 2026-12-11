# IMPLEMENTATION-001 — T-0018 科技风格候选及截图复验

- 日期：2026-12-11（Asia/Singapore）；实施者：主开发 Agent。
- 依据：[SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)及用户后续对科技风格、动效、截图自检的要求。首次实施报告；仅绑定本轮待审核的 UI 候选，不替代完整 T-0018 验收。
- 候选：`master` 的 `7a5f3b8` 加本地 UI、语言、缓存世代及测试差异。`git diff --binary HEAD -- public dev/checks` 的 SHA-256 为 `fda9c5db8fb7dbbe9a5ec119f5b4bef15702ea97458b1a3afd7056af9494e977`，不含任务记录。缓存世代 `1.12.4-wispdrop.2`，不是发行版本。

## 实施范围

- [首页样式](../../../public/styles/styles-main.css)：首屏采用紫青渐变、低对比背景网格和静态雷达核心高光。一次性入场只应用于标题区和快捷操作区；没有在雷达祖先上创建变换定位上下文。八圈波纹及定位机制不变。
- 顶栏自身全宽并吸顶，按文档实际宽度计算内边距；对滚到下方的真实内容应用半透明背景与 `backdrop-filter`。无滤镜支持时保留实色背景。窄屏折叠菜单按两侧安全边距限宽，不依赖 `vw` 越过滚动条。
- 首页和对话框主按钮复用渐变与悬停光泽。扫光层不接收指针，悬停不移动按钮或切换底图。禁用样式、键盘入口及减少动态效果设置保持有效。
- 中英文标签沿用原键，其他语言继续回退。其中英文标签改用 WebRTC 表述，不承诺在所有网络下均能直连。修复 320×360 时语言列表换行越过按钮边框，并让窄屏副标题的两行文字更均衡。业务、房间、配对、传输与存储处理不变。
- [应用壳](../../../public/index.html)和[缓存](../../../public/service-worker.js)仅同步世代值，未修改路由、预缓存分层和隐私策略；前端没有单独打包步骤。

## 验证

| 检查 | 结果 |
| --- | --- |
| `npm run check` / `npm run test:check` / `git diff --check` | 0 问题；144/144；无空白错误。 |
| `node --test dev/checks/opfs-download-worker.test.mjs dev/checks/receive-ui.test.mjs` | 27/27；之后的修正仅涉及 CSS 和浏览器夹具。 |
| `node dev/checks/browser-loopback.mjs --ui --ui-screenshots --browser <Chrome>` | Windows、Node 24.18.0、Chrome 158.0.8127.108，隔离回环通过。真实滚动下浅深主题均无横向溢出；雷达首屏偏差最大 0.50 CSS px，首个设备加入时 0.16 CSS px（上限 2 px）。320–1920 CSS px 响应式矩阵、窄屏菜单与语言、真实配对和房间、键盘焦点恢复、减少动态效果、双向文字和 64 KiB 文件哈希均通过。 |
| `node dev/checks/pwa-shell-upgrade.mjs --old-ref 724683e --browser <Chrome>` | 语言列表/副标题最后两处样式调整前完整退出 0（356 次回环请求）；最终候选再次跑完场景断言，日志覆盖升级、旧窗口保留、离线回退、有门控回退和无门控负向对照，但夹具收尾未退出，手动停止该次复跑。 |
| `http://127.0.0.1:3000/` | 现有本机预览返回 200，供应候选世代和样式；没有部署。 |

早期截取暴露了雷达错位、横向溢出及语言标签越界，最终截图已逐项查看。早期浏览器全套也出现采样与窗口调整时序失败；保留门禁，等候实际切换并在能让雷达真实位移的 390×980 视口采样加入前后，最终全套退出 0。实际浏览器以本机隔离 Chromium 为限，不代表手机真机、Safari、屏幕阅读器或公网联通。

## 审核入口与未完成项

- 本机预览打开后，可缩短窗口高度并滚动，让标题经过顶栏查看毛玻璃。窄屏可从「更多工具」进入「设置语言」，切换中文、深色后回到首页。
- 本机截图：[浅色滚动](<C:/Users/Vikrant/AppData/Local/Temp/wispdrop-ui-evidence-CM1DoE/glass-header-scrolled-light-zh-CN.png>)、[深色滚动](<C:/Users/Vikrant/AppData/Local/Temp/wispdrop-ui-evidence-CM1DoE/glass-header-scrolled-dark-zh-CN.png>)、[窄屏深色首页](<C:/Users/Vikrant/AppData/Local/Temp/wispdrop-ui-evidence-CM1DoE/single-390-zh-CN-dark.png>)、[语言界面](<C:/Users/Vikrant/AppData/Local/Temp/wispdrop-ui-evidence-CM1DoE/language-short-320-zh-TW.png>)。截图不随 Git 分发，其他工作区可用上述 Chrome 命令重生成。
- 本轮只交付已自检的 UI 候选。对话框结构全面统一、双语 README 重构及此前单列的 CLI 问题未宣称完成。候选、任务报告均在本地，等待截图审核，未提交、未推送或发版。
