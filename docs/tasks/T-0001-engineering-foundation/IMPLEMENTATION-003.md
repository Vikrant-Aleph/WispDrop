# IMPLEMENTATION-003｜工程候选复交：唯一声明与实际选项

任务：T-0001｜主开发 Agent｜日期：2026-12-04 Asia/Shanghai｜适用 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`，dev-custom，未提交。

本版取代 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 作为当前入口，保留 C01/C02 历史及两轮审查；C03 继续采用原规则、任务协议、验证命令、只读 CI 和已完成的隔离恢复演练。未改业务、依赖、许可证或发布流程。

## 本轮实际修复

- R-002：先识别活跃源码中的目标赋值，再校验唯一且为字面量；支持本项目的直接和字面属性访问，多个候选或不支持的表达式报错，不选一个碰巧可解析的参考清单。
- R-003：只在 Notifications._notify 实际传给 Notification 的字面选项读取图标；其他对象无关。支持直接键、字符串键和字符串计算键；拒绝找不到、重复或非字面图标。
- R-005：按 HTML 起始标签扫描、跳过原始文本，并解码数值及常见属性字符引用。保持直接静态声明的范围，不替代浏览器解析和运行验证。
- [检查器](../../../dev/checks/check-project.mjs)、[自测](../../../dev/checks/check-project.test.mjs)、[开发说明](../../development.md)及 [TEST-003](TEST-003.md) 是相对 C02 的变化；首审/复审历史见[台账](FIXES.md)。

## 候选身份 C03

工作区 `D:\project\WispDrop`；相对 HEAD 只修改跟踪的 `package.json`（未暂存），表内其余为未跟踪。路径字典序，每行 `path + TAB + lowercaseSha256 + LF`；哈希用实际文件字节。聚合 SHA-256：`b8cd319559711ad2236a825daa81893973d550ff2aefadf4fb118936fecc2158`。

| 路径 | SHA-256 |
| --- | --- |
| `.github/workflows/engineering-checks.yml` | `1bd9b41cf3755a23eb28d2044db15e9118a19071d914e219b8238b67e8215d81` |
| `AGENTS.md` | `ab7ea93793c8700121c9d77dfae2eca79274c67c1077fe8a70113d8c6f30cfb3` |
| `dev/checks/check-project.mjs` | `a52bb50913586b6eff28811f095828ec734ea0adad9dee53abdfb46efd27433b` |
| `dev/checks/check-project.test.mjs` | `d2f1d5365188b25672a4f47459bb7589a0ab54df6369a19a93b3b03d0582ac93` |
| `docs/architecture.md` | `a31ea49219a7453856d1ea022702e48848b273f2332ef6d859d345d2fc423cf7` |
| `docs/development.md` | `817a0f29a4cba8b49b2a2c7939c4fd1e0b42ad2fec0143de0687c248707117af` |
| `docs/tasks/PROTOCOL.md` | `bf94eb7fd59bb75a2291d4b3dab1d93c26a5df275e2727008cfcb75d69a8ec07` |
| `docs/tasks/T-0001-engineering-foundation/DECISIONS.md` | `0d761f5341c76fbcb4fb168fe21eb1ca2fc276b340b1a30d1aae133137c3cf24` |
| `docs/tasks/T-0001-engineering-foundation/PLAN-001.md` | `cb5f5120e1a5912071ed2d6ac073bb4de5c080abe32ab01b386a6cdf5d14c96a` |
| `docs/tasks/T-0001-engineering-foundation/SPEC-001.md` | `016701a636dc8971f7a94e67a4af72e10a60b0c11928c559f01f8d3a8ab93d78` |
| `docs/tasks/T-0001-engineering-foundation/TEST-001.md` | `0893801a9a1aa633dcbd6d9a9d22ef38e98c2ea78912cdf7f8b04d0f74c94aa7` |
| `docs/tasks/T-0001-engineering-foundation/TEST-002.md` | `8bb4ca5bad6adbe81027a5c552e08033091c252c386e1b902ffdcf87009462a9` |
| `docs/tasks/T-0001-engineering-foundation/TEST-003.md` | `45f27d559f2fde1347af48185a6405200ce70610fd3268fd156a5e2ed7eae20f` |
| `package.json` | `7ace214a4ade305a2235fe922ffe78bfeafca3a151432da48c558dd3e6bdde8d` |

动态索引、状态、台账、实施/审查/验收报告和检查点按路径另核，不进入此哈希表。原未跟踪 [审计](../../../AUDIT-001.md) 不属于候选，保持原字节不变。其他工作区不能凭相同 HEAD 自动获得本候选。

## 自检与适用性

AC-001/002：工作区与文档边界保持，补充实际范围说明。AC-003：12 个合成用例通过、静态门禁仍以退出 1 报出完全相同的 4 条历史诊断，未降门禁；详见 [TEST-003](TEST-003.md)。AC-004：原 [隔离演练](TEST-001.md) 仍适用，且真实任务已经历两次历史保留和候选重新绑定。AC-005：待独立审查确认 C03 及相关问题，当前不是验收结论。

应用依赖仍无法从本地缓存取得。HTTP/WS、业务浏览器、托管 CI、容器和外部验证未执行。回退先核对候选路径和未提交归属；不操作原审计、他人修改或远程。
