# TEST-002｜静态检查器修复验证

任务：T-0001｜日期：2026-12-04 Asia/Shanghai｜适用 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜基准：`372814cf19d13dcc77300b23f4ff9f638458bb42`。补充 [TEST-001](TEST-001.md)，验证 [REVIEW-001](REVIEW-001.md) 的 `R-001`—`R-004`；修复候选由 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 绑定。Windows PowerShell，Node `24.18.0`，npm `11.16.0`，npm 离线且不更新通知。

| 验证 | 结果 |
| --- | --- |
| `node --check dev/checks/check-project.mjs` / `node --check dev/checks/check-project.test.mjs` | 两者退出 0。 |
| `npm run test:check` | 退出 0，9 个合成测试通过。新增四例分别验证合法未引号 `src`/社交图、假注释与字符串不遮蔽活跃清单、同行或写法不明的通知图标、锁顶层身份或直接解析记录缺失。 |
| `npm run check` | 退出 1，19 JS、56 JSON、165 引用；原有四条诊断不变，没有忽略名单。 |
| `git archive HEAD -- public server package.json package-lock.json rtc_config_example.json` 解压到隔离目录；当前 `checkProject()` 对比工作区完整结果 | `assert.deepEqual` 退出 0，计数及诊断相同。临时目录已验证路径并清理，无真实 Git 新差异或外部操作。 |
| `git diff --check` 与 workflow 文本断言 | 退出 0。文本断言验证触发分支、只读权限、超时、离线 npm、固定动作引用和命令一致；不是 YAML 解析或托管 CI 运行。工作流相对 `C01` 未变。 |

此次修改只涉及检查器及其自测/说明。原隔离恢复演练仍适用，未重建 fixture；离线依赖缺包仍见 [TEST-001](TEST-001.md)，未重跑安装，也未运行 HTTP/WS、浏览器、容器或外部验证。本页是主开发自检，不自行关闭待独立复验的问题。
