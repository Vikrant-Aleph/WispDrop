# TEST-004｜复合声明与选项完整性验证

任务：T-0001｜2026-12-04 Asia/Shanghai｜适用 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`。针对 [REVIEW-003](REVIEW-003.md) 的 R-002/R-003 复测，补充 [TEST-003](TEST-003.md)；候选见 [IMPLEMENTATION-004](IMPLEMENTATION-004.md)。Windows PowerShell，Node `24.18.0`，npm `11.16.0`，npm 离线、不更新通知、不保留 npm 日志。

- 检查器和测试的 `node --check` 均退出 0；`git diff --check` 退出 0。
- `npm run test:check` 退出 0，14 个合成用例通过。新增一例覆盖同一语言字段的 `&&=`、字面属性调用 mutator、数组元素赋值；另一例覆盖通知选项由 `&&` 拼接对象，以及额外使用/修改选项的情况，均要求明确诊断。
- `npm run check` 退出 1，19 JS、56 JSON、165 条声明引用，4 条既有诊断未隐去。把当前检查器分别作用于工作区和 `git archive HEAD` 导出的安全临时输入，`assert.deepEqual` 通过（退出 0）；临时目录已清理。
- 工作流、业务、依赖及恢复规则未改。[TEST-001](TEST-001.md) 的恢复演练与离线包缺失继续适用；线上 CI、HTTP/WS、浏览器、容器和外部验证未执行。此记录是主开发自检，实际修复关闭由独立审查决定。
