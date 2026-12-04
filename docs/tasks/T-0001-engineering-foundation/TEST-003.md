# TEST-003｜目标声明与 HTML 边界验证

任务：T-0001｜日期：2026-12-04 Asia/Shanghai｜适用 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`。补充 [TEST-002](TEST-002.md)，针对 [REVIEW-002](REVIEW-002.md) 的 `R-002`、`R-003`、`R-005`。目标候选 `C03` 由 [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 绑定。Windows PowerShell，Node `24.18.0`，npm `11.16.0`，npm 离线、不更新通知。

| 验证 | 主开发实测 |
| --- | --- |
| `node --check`（检查器、测试）和 `git diff --check` | 均退出 0。 |
| `npm run test:check` | 退出 0，12 个合成测试通过。新增测试拒绝混有第二次写入的 SW/locale 清单；检查实际通知对象的字面计算键并忽略无关 UI 图标；跳过 `textarea` 的标签样例并解析图片 Meta 字符引用。先前引号、锁和异常等用例也通过。 |
| `npm run check` | 退出 1，检查 19 JS、56 JSON、165 条引用；只报原有四条诊断，未设例外。 |
| `git archive HEAD -- public server package.json package-lock.json rtc_config_example.json` → 隔离目录；同一 `checkProject()` 与实际 `C03` 对照 | `assert.deepEqual` 退出 0，19/56/165 与四条历史诊断逐项相同；验证目录已清理。 |

范围未扩大到完整 JS/HTML 解释器。按当前项目约定检查字面声明和通知选项，复杂改法需同步维护静态检查；不是产品安全证明。独立复验尚未产生时，主开发不自行标 `VERIFIED`。初始隔离恢复结果与缺离线依赖证据仍见 [TEST-001](TEST-001.md)，本轮未联网、安装、启动应用或执行托管 CI。
