# IMPLEMENTATION-002｜静态门禁修复后的工程候选

任务：T-0001｜实施者：主开发 Agent｜日期：2026-12-04 Asia/Shanghai｜适用 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`，`dev-custom`，`D:\project\WispDrop`。本次重交替代 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 作为当前实施入口；原候选 `C01` 及 [REVIEW-001](REVIEW-001.md) 不改写。实施、集成、发布独立：未提交、未合并、未发布。

## 新的实施与旧范围适用性

- [检查器](../../../dev/checks/check-project.mjs)按实际 HTML 起始标签读取带/不带引号的属性及合法的引号内 `>`，保留第一个重复属性；覆盖原范围内的 `src`、资源 `link` 和图片 Meta。对 JS，使用等长掩码排除注释、字符串中的文本示例，要求唯一可解析的字面清单；通知字段不依赖换行，未找到或非字面路径时明确失败。未引入全语法解析器或依赖。
- 锁检查补顶层包名/版本一致性与必需直接依赖解析记录；不替代 `npm ci` 对完整解析图的检查。[合成测试](../../../dev/checks/check-project.test.mjs)新增四例分别绑定 `R-001`—`R-004`。开发说明只声明实际覆盖；修复详情见 [FIXES](FIXES.md)。
- [原实施报告](IMPLEMENTATION-001.md)中根规则、架构、任务协议、npm 命令、只读 CI、恢复演练及 Git/授权边界均延续；静态检查器与验证结论由本卷和 [TEST-002](TEST-002.md)替代。新的需求、计划、业务行为、依赖、镜像或旧发布工作流均未改变。

## 候选身份 C02

仅 `package.json` 是相对 HEAD 的已跟踪修改（未暂存）；其他候选文件为新增未跟踪。按路径 Ordinal 排序，每行 `path + TAB + lowercaseSha256 + LF`，以实际文件字节 SHA-256 组成 UTF-8 清单。聚合指纹：`74f2878060ef65e0e49e46f4d9d691ad8aaa59e3486c0d13090c16937dab75f3`。

| 路径 | SHA-256 |
| --- | --- |
| `.github/workflows/engineering-checks.yml` | `1bd9b41cf3755a23eb28d2044db15e9118a19071d914e219b8238b67e8215d81` |
| `AGENTS.md` | `ab7ea93793c8700121c9d77dfae2eca79274c67c1077fe8a70113d8c6f30cfb3` |
| `dev/checks/check-project.mjs` | `cee4c8876fb41786b85db2a1846e64449280fa076c7e3fa83ce2348a2afa3746` |
| `dev/checks/check-project.test.mjs` | `c5afc64e05798985f52d637bbab12ef053e08d59b95d719df0419cf6e317d512` |
| `docs/architecture.md` | `a31ea49219a7453856d1ea022702e48848b273f2332ef6d859d345d2fc423cf7` |
| `docs/development.md` | `55a5dad04eb215f560336c465435152d0ff7ddbda49edff8af1db5ada4e66c4d` |
| `docs/tasks/PROTOCOL.md` | `bf94eb7fd59bb75a2291d4b3dab1d93c26a5df275e2727008cfcb75d69a8ec07` |
| `docs/tasks/T-0001-engineering-foundation/DECISIONS.md` | `0d761f5341c76fbcb4fb168fe21eb1ca2fc276b340b1a30d1aae133137c3cf24` |
| `docs/tasks/T-0001-engineering-foundation/PLAN-001.md` | `cb5f5120e1a5912071ed2d6ac073bb4de5c080abe32ab01b386a6cdf5d14c96a` |
| `docs/tasks/T-0001-engineering-foundation/SPEC-001.md` | `016701a636dc8971f7a94e67a4af72e10a60b0c11928c559f01f8d3a8ab93d78` |
| `docs/tasks/T-0001-engineering-foundation/TEST-001.md` | `0893801a9a1aa633dcbd6d9a9d22ef38e98c2ea78912cdf7f8b04d0f74c94aa7` |
| `docs/tasks/T-0001-engineering-foundation/TEST-002.md` | `8bb4ca5bad6adbe81027a5c552e08033091c252c386e1b902ffdcf87009462a9` |
| `package.json` | `7ace214a4ade305a2235fe922ffe78bfeafca3a151432da48c558dd3e6bdde8d` |

排除动态状态文件、实施和审查报告、检查点、验收报告和原未跟踪审计：逐项核入口、版本、真实范围与归属，不以清单代替。复审和交接须直接访问上述 worktree，不能用 HEAD 或另一工作区替代。

## 自检和审查重点

AC-001/002：仍无业务和暂存差异；说明更新为新的实际检查范围。AC-003：`node --check` 与 9 个合成自测通过；`npm run check` 如实退出 1，新的候选检查器对 Git 原基线与当前工作区的输出逐条相同（4 条历史资产问题）；未运行托管 CI。AC-004：根入口、工作区方案和隔离演练未改变，历史部分继续适用。AC-005：本卷用于重交自检证据，待未参与修复的独立复审决定是否验收。见 [TEST-001](TEST-001.md)、[TEST-002](TEST-002.md)。

锁定依赖仍缺本地缓存，未验证 HTTP/WS、真实浏览器、容器和外网；不把项目静态门禁标绿。请独立审查者重算 C02 并验证原反例；不获授权不修历史资产或对外发布。回退前以实际清单定位授权差异，不清理原审计及他人工作。
