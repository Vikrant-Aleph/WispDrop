# FIXES｜T-0002 审查问题台账

任务：T-0002｜更新：2026-12-04 Asia/Shanghai｜当前候选：未提交 `C04`（[IMPLEMENTATION-004](IMPLEMENTATION-004.md)，24 文件聚合 `b882238c...`）。审查：[REVIEW-001](REVIEW-001.md)（C01，`CHANGES_REQUESTED`）、[REVIEW-002](REVIEW-002.md)（C02，`PASS`）、[REVIEW-003](REVIEW-003.md)（C03，`PASS`）、[REVIEW-004](REVIEW-004.md)（C04，`PASS`）。正式验收：[REPORT-001](REPORT-001.md)。负责人 2026-12-04 已接受 D-005、确认 D-006、授权 R-009 独立 CI 作业。状态以独立复审为准；本表记录复审结论，不替代验收。

| 编号 | 严重度 | 状态 | 证据 / 处理 |
| --- | --- | --- | --- |
| R-001 | P1 | `VERIFIED` | C02 修复；REVIEW-002/003 用独立探针确认边界与超限拒绝。 |
| R-002 | P2 | `VERIFIED` | DECISIONS 固定窗口表述；REVIEW-002 复验。 |
| R-003 | P2 | `VERIFIED`（残余已记录） | 单消息秘密上限 1000，101 用例通过；>1000 仍截断，属 SEC-05，保留风险。 |
| R-004 | P2 | `VERIFIED`（记录）；D-005 已接受 | 每来源未决 50 与来源分离用例通过；D-005 的全局/NAT DoS 与发起端确认取舍已由负责人 2026-12-04 接受。 |
| R-005 | P2 | `VERIFIED` | IPv6 /64 限额 + 完整地址发现房；REVIEW-002 复验；R-013 边缘由 REVIEW-003 `VERIFIED`。 |
| R-006 | P2 | `VERIFIED` | 文档、`/ip`/非法配置说明、`test:check`/`test:security` 描述已修正；REVIEW-002 复验。 |
| R-007 | P2 | `VERIFIED` | C04 候选为严格路径排序 24 文件、聚合 `b882238c...`；24/24 与表一致（REVIEW-004）。C01–C03 旧口径保留在历史卷。 |
| R-008 | P2 | `VERIFIED`（范围回退） | `peer.js` 恢复 HEAD 的 `in`/`delete`；SEC-06 未修复，衍生 R-012。 |
| R-009 | P2 | `VERIFIED`（静态配置/授权） | 新增 [security-integration.yml](../../../.github/workflows/security-integration.yml)：固定 SHA、只读权限、`persist-credentials: false`、10 分钟超时；`npm ci --ignore-scripts --no-audit --no-fund` + `npm run test:security`；无 secrets/发布凭据/产物。REVIEW-004 静态复验。托管 CI 未运行；若失败应重开。 |
| R-010 | P2 | `VERIFIED` | 精确跳数/覆盖型/高估风险已写入文档、启动日志和单测；部署拓扑仍由运维负责。 |
| R-011 | P2 | `VERIFIED` | IMPLEMENTATION-002 限定静默丢弃范围；测试名不再声称并发竞态。 |
| R-012 | P2 | `OPEN`（SEC-06，范围外） | 恢复 HEAD 后重复 `room-secrets` 会使 `peer.roomSecrets` 增长；基线同样存在，待 SEC-06/容量任务。 |
| R-013 | P2 | `VERIFIED` | `normalizeAddress` 将点分/十六进制/展开 IPv4-mapped IPv6 归一为点分 IPv4，其他 IPv6 不剥离；C03 单测/冒烟与 REVIEW-003 复验。 |
| R-014 | P2 | `VERIFIED`（解释性决策） | 文档明确 `/ip` 完整地址、IPv6 限额键 /64；DECISIONS D-006 解释 AC-003；REVIEW-003 `VERIFIED`，负责人 2026-12-04 确认。 |
| R-015 | P2 | `FIXED`（记录收尾） | [REPORT-001](REPORT-001.md) 已生成，D-006 的链接生效；按 REVIEW-004 给出的条件收尾，不涉及代码/CI。 |
| R-016 | P2 | `FIXED`（记录收尾） | 本表头改为 C04/`b882238c...`、R-007 改为 24 文件、R-009 改为 `VERIFIED`；复审后更新，不改变候选聚合。 |

**未关闭风险：** R-012 SEC-06 数组增长、R-003 >1000 秘密截断、SEC-05–SEC-07/EXT、真实代理/浏览器/DataChannel/Docker/公网 ICE、托管 CI 与 YAML schema/actionlint、`offline-checks` 的 4 个既有 `public/` 资源问题。D-005 接受不关闭这些范围；REPORT-001 的验收不等于合并/发布。