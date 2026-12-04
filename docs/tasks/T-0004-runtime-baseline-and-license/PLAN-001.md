# T-0004 / PLAN-001

- 任务：T-0004｜日期：2026-12-05（Asia/Shanghai）｜状态：`APPROVED`｜绑定 [SPEC-001](SPEC-001.md)｜基准：`dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42` 加既有未提交工作。
- 方法：先复现四条门禁问题并确认现存资产，再做最小引用/清单修正；依赖安装和运行验证在独立临时目录/端口进行；许可元数据只改声明不改许可证文本；分发核对以静态构建输入和工作流为证据，不伪造未构建产物。

| 工作项 | 依赖 | 文件与验收 |
| --- | --- | --- |
| W-001 静态/PWA 修复 | 无 | `public/index.html`、`public/scripts/ui.js`、`public/service-worker.js`；运行 `npm run check`、`npm run test:check`、`git diff --check`。 |
| W-002 许可元数据 | W-001 可并行 | `package.json`、`package-lock.json`；根 `LICENSE` 不变；`npm run check` 的包/锁字段比较通过。 |
| W-003 分发通知与工作流 | W-002 | 根 `THIRD-PARTY-NOTICES.md`、`licenses/MIT-qrcode-svg`、`.dockerignore`、`Dockerfile`、`.github/workflows/docker-image.yml`、`github-image.yml`、`zip-release.yml`、`README.md`、`docs/development.md`；静态核对包含关系与 commit 记录。 |
| W-004 本地运行验证 | W-001 | 独立临时 RTC 配置、回环端口；`npm ci`；HTTP/WS 探针；两个独立 Chrome + CDP 的发现/文本/文件探针；记录退出码、响应和文件 SHA-256。 |
| W-005 记录收尾 | W-001–W-004 | `PROGRESS.md`、`IMPLEMENTATION-001.md`、任务索引；只记录实测，不提交/发布。 |

回滚/边界：若运行验证需要改动业务配置或写入用户数据，停止并标注未验证；不使用真实凭据、生产地址或个人数据。Docker 不可用时不安装工具链、不把静态检查写成构建通过。
