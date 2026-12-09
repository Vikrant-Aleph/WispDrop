# T-0010｜IMPLEMENTATION-002：折叠菜单交接返修

2026-12-09（Asia/Shanghai）｜主开发 `lead`，安装返修 `mobile-pwa-install`（Command Code `deepseek/deepseek-v4.1-flash`）｜依据 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)。取代 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 的候选绑定；前版对应测试、截图及非安装流程的事实不覆盖更新的两处指纹。

## 候选绑定

`D:\project\WispDrop`、唯一 `master` 工作树、HEAD `a3da8a2fd14e38cafa256d2e86cd32c7b3dab918`，未暂存未提交。以 [前版的 11 路径清单](IMPLEMENTATION-001.md#L7-L23) 为底，从工作树重新复算并只替换下列两条；其余九条字节逐一匹配。仍不计任务记录和仓库外证据。

```text
A 7760d7ad92bd7fee20699be4b91e10cdaa1537fb dev/checks/pwa-install.test.mjs
M 0a28a9d6ec5a62aaa880c6bbc95833a3adddd3ae public/scripts/main.js
```

## 返修 R-001

真实第一候选脚本的本机 VM 表明：可见入口拥有旧事件之后，视口变窄时接到新事件并交还浏览器，旧事件仍留在页面；之后开启菜单可调用旧 `prompt()`。已改为交还浏览器时清除旧槽并隐藏旧入口，不阻止新事件的原生处理，也不打断尚在进行的旧选择。两项回归覆盖「旧槽→折叠」和「等待中→折叠→旧选择结算」；新提示重新由可见入口接管时仍可尝试。没有更改清单、应用壳代次、视口布局、系统安装器或请求策略。

## 当前候选实测与证据适用范围

- 主开发复跑 `npm run check`（30 JS / 56 JSON / 169 资源 / 109 i18n，0 问题）、`npm run test:check` **117/117**、`git diff --check`，均通过。实施者在相同字节执行安装定向 **13/13** 及脚本语法检查。
- 主开发在隔离本地 Chrome `158.0.8127.108` / Node `24.18.0` 执行 `node dev/checks/browser-loopback.mjs --ui` **9.6 秒退出 0**，真实浏览器发出可安装事件、CDP 清单检查无错误，可信触发抵达提示替身，窄屏折叠和视觉/链接等回归通过。不安装系统应用；不把提示返回或桌面 UA 当作手机实测。
- 主开发在该候选复跑 `node dev/checks/pwa-shell-upgrade.mjs`（358 次回环）与 `node dev/checks/pwa-shell-upgrade.mjs --old-ref v1.12.0`（352 次回环），两者退出 0。`.23` 和已发布 `.1` → `.2` 分别覆盖 85 项预缓存、等待旧窗口、私有查询同代、离线、排空和有门控回退；无门控接管是反例，不是受支持保证。
- [前版视觉和传输证据](IMPLEMENTATION-001.md#L33-L45) 对未变部分继续适用。36 张截图的波纹、链接、样式、HTML 未因本轮改变，打开安装按钮的外观同样不变；当前行为由本轮浏览器另验。完整传输组合的 175.7 秒记录是返修前通过，R-001 差异不改变信令、传输或文档渲染，未为这两条安装事件单独重跑 500 MiB。

真机 OS/WebAPK、手机上的浏览器及站点实例、Safari/Firefox、安全区、读屏和生产仍未测试。若仍在系统提示显示“安装中”，请以机型、浏览器版本、安装入口与提示截图定位；没有证据把该状态归因于网页，也不改生产或清理用户存储。候选不提交、不推送及不发布。
