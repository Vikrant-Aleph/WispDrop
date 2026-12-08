# NAT 统计字段可行性证据（throwaway probe）

2026-12-08（Asia/Shanghai）｜主开发 Agent｜仅用于 [SPEC-003](../../SPEC-003.md) 影响分析；不是产品代码、不是 CI 测试、不进入候选指纹（位于任务目录内）。

## 问题

SPEC-003 的 NAT4-like/cone-like 判定要求「同一个 `RTCPeerConnection` 内，按同一本地基（`relatedPort`/`relatedAddress`）分组的 `srflx` 候选」。需要先确认 Chromium 是否真的提供这些字段，以及「同一映射」能否被计数。

## 方法

- `probe-multi-server.mjs`：本机回环 HTTP 页面 + 两个/三个本机回环 UDP STUN responder（固定 XOR-MAPPED-ADDRESS，可模拟相同或不同映射）；rtcp 连接配置只含这些本机 STUN，`getStats()` 读取 `local-candidate`；无公网、无 DNS、无代理转发。运行：`node probe-multi-server.mjs`。
- `probe-mdns-flag.mjs`：同一场景，通过 `EXPLICIT_LOCAL_IPS=1` 决定是否传 `--disable-features=WebRtcHideLocalIpsWithMdns`；用于对照 Chromium 默认 mDNS 本地地址隐藏。

## 结果

1. `result-multi-server-mdns-default.txt`（Chromium 默认，feature 开启）：
   - 两个服务器映射不同 → 2 条 `srflx`，`distinctMapped` 2 条；**没有** `relatedAddress`/`relatedPort` 字段。
   - 两个服务器映射相同 → 只有 **1 条** `srflx`（相同映射被去重）。
   - 三个服务器（两个相同 + 一个不同）→ 2 条 `srflx`；无法区分「两个相同服务器都回应」与「只有一个回应」。
   - 单服务器 → 1 条 `srflx`，与「相同映射」不可区分。
2. `result-mdns-on.txt` / `result-mdns-off.txt`：
   - 默认（on）：`srflx` 无 `relatedAddress`/`relatedPort`，host 候选地址为空。
   - `--disable-features=WebRtcHideLocalIpsWithMdns`（off）：`relatedAddress=172.18.0.1`、`relatedPort` 存在，两条 `srflx` 同一本地基。
3. 同一次探测中 `onicecandidate` 事件计数为 4（含 1 次 null 结束事件），但可用的 `candidate.candidate` 字符串为 0 条；因此「解析 candidate 字符串的 `raddr/rport`」在本机 Chromium 158 未取得可用数据。

## 对 SPEC-003 的影响（待负责人确认）

- `srflx` 统计在默认 Chromium 下**不提供本地基**，按同一本地基分组的 NAT4-like 判定无法在默认用户环境中可靠执行；只能得到 `inconclusive`。
- 「同一映射 → cone-like」无法实现：相同映射会被 Chrome 去重为 1 条候选，与「只有一个服务器可用」不可区分。因此页脚徽标不应显示 `cone-like`。
- 若要保留 NAT4-like 启发式，需要把判定改为「≥2 个不同映射端点且来自 ≥2 个不同 STUN URL」并接受多网卡/多本地端口可能造成的假阳性；这偏离 SPEC-003 §4.1 的「同一本地基」约束，须批准后才能实施。
- 本机为无头 Chromium 158、回环来源；目标公网源的实际字段仍需在批准前用真实 origin 复核一次。该实验不能证明任何公网 STUN 可达性或 NAT 穿透能力。

## 复跑

在本目录运行 `node probe-multi-server.mjs`，或 `$env:EXPLICIT_LOCAL_IPS='1'; node probe-mdns-flag.mjs`（PowerShell）。脚本只启动本机回环服务与临时 profile；运行结束会清理临时 profile。任何公网域名都不会被解析（`--host-resolver-rules` 阻断）。