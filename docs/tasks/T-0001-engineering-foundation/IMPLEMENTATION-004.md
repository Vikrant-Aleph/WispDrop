# IMPLEMENTATION-004｜严格字面声明候选复交

任务：T-0001｜主开发 Agent｜2026-12-04 Asia/Shanghai｜有效 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`。未提交、未合并、未发布。

本版承接 [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 的长期规则、任务协议、只读 CI 和恢复演练，取代 C03 作为当前交付入口。保留先前报告和审查。

## 实际修复

- R-002：识别普通/复合赋值，并拒绝字面数组绑定之后的常见直接修改；同字段二次写入、直接元素写入和 mutator 均有负例。
- R-003：只接受完整、独立的通知配置初始化语句及直接传参。多个对象的组合表达式、在构造之外传递或修改选项会被拒绝。
- [检查器](../../../dev/checks/check-project.mjs)、[测试](../../../dev/checks/check-project.test.mjs)、[开发说明](../../development.md)和 [TEST-004](TEST-004.md) 为 C03 后的候选变化；R-001/R-004/R-005 继续沿用已复验证据，并对当前测试做适用性检查。[修复台账](FIXES.md)不代替独立审查。

## 候选 C04

工作区 `D:\project\WispDrop` / dev-custom。仅 `package.json` 为已跟踪未暂存修改，其余表内文件未跟踪。表按路径排序，拼接 `path + TAB + lowercaseSha256 + LF` 的 UTF-8 清单聚合 SHA-256：`2d5eb734290a0ea633d621b3231f818c3ee10189f767d8a9a3a011ad051c7b29`。

| 路径 | SHA-256 |
| --- | --- |
| `.github/workflows/engineering-checks.yml` | `1bd9b41cf3755a23eb28d2044db15e9118a19071d914e219b8238b67e8215d81` |
| `AGENTS.md` | `ab7ea93793c8700121c9d77dfae2eca79274c67c1077fe8a70113d8c6f30cfb3` |
| `dev/checks/check-project.mjs` | `b66efb0e3e1f2f2328923334a6e4baa304b5d56cc87badd77db7e3a8607214c2` |
| `dev/checks/check-project.test.mjs` | `6f29d81af2522e164038664c5e729a787ae356da0a6c0212ae6275d98cb1db71` |
| `docs/architecture.md` | `a31ea49219a7453856d1ea022702e48848b273f2332ef6d859d345d2fc423cf7` |
| `docs/development.md` | `d73e825ccb4c75f1539860a255ce17db313ca1390f12169940725e6036591948` |
| `docs/tasks/PROTOCOL.md` | `bf94eb7fd59bb75a2291d4b3dab1d93c26a5df275e2727008cfcb75d69a8ec07` |
| `docs/tasks/T-0001-engineering-foundation/DECISIONS.md` | `0d761f5341c76fbcb4fb168fe21eb1ca2fc276b340b1a30d1aae133137c3cf24` |
| `docs/tasks/T-0001-engineering-foundation/PLAN-001.md` | `cb5f5120e1a5912071ed2d6ac073bb4de5c080abe32ab01b386a6cdf5d14c96a` |
| `docs/tasks/T-0001-engineering-foundation/SPEC-001.md` | `016701a636dc8971f7a94e67a4af72e10a60b0c11928c559f01f8d3a8ab93d78` |
| `docs/tasks/T-0001-engineering-foundation/TEST-001.md` | `0893801a9a1aa633dcbd6d9a9d22ef38e98c2ea78912cdf7f8b04d0f74c94aa7` |
| `docs/tasks/T-0001-engineering-foundation/TEST-002.md` | `8bb4ca5bad6adbe81027a5c552e08033091c252c386e1b902ffdcf87009462a9` |
| `docs/tasks/T-0001-engineering-foundation/TEST-003.md` | `45f27d559f2fde1347af48185a6405200ce70610fd3268fd156a5e2ed7eae20f` |
| `docs/tasks/T-0001-engineering-foundation/TEST-004.md` | `1db6a48ecf2d008fd9c33cce5fbfb06e6e7a04202a5d317c33ec37b2cec76a7a` |
| `package.json` | `7ace214a4ade305a2235fe922ffe78bfeafca3a151432da48c558dd3e6bdde8d` |

动态索引、任务状态、修复台账、检查点及实施/审查/验收报告按路径另核。原未跟踪 [审计报告](../../../AUDIT-001.md) 不属候选，其他 worktree 不会自动收到未提交内容。

## 自检与边界

AC-001/002：核实业务和暂存均不变，开发说明与当前检查范围相符。AC-003：14 个合成自测及语法通过；项目门禁仍为真实退出 1、与干净 HEAD 同样的 4 条历史诊断。AC-004：原 [恢复演练](TEST-001.md) 不变，真实修复也保留了旧指针和候选适用范围。AC-005：候选实施证据绑定，独立复验仍未得出结论，未出正式验收。

不把静态声明检查当成完整语言解释或业务安全证明。锁包离线仍不齐；HTTP/WS、PWA/浏览器、容器与托管 CI 未执行。回退只处理经授权且经路径/指纹确认的差异，不清理原审计或他人工作。
