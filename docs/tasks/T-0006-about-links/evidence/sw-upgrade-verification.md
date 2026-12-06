# T-0006 R-002 旧缓存升级验证

- 日期：2026-12-06（Asia/Shanghai）；环境：Windows、Node `24.18.0`、Chrome `158.0.8127.108`。
- 授权：用户 2026-12-06 在本轮问答中明确选择“递增 cacheVersion 并验证（推荐）”。首次将 `v1.11.3-wispdrop.7` 升至 `.8`；用户随后追加语言包/FAQ/上游链接范围后，将同一未发布候选的缓存版本再升至 `.9`，避免已加载 `.8` 的本地 profile 继续使用旧语言包。
- 隔离条件：仅绑定 `127.0.0.1:31880`；使用临时 Chrome profile、临时 `git archive HEAD public` 旧快照和临时静态服务；不访问外网或生产数据。

## 步骤与结果

1. 从 `HEAD` 生成旧版 `public/` 快照，旧 `cacheVersion` 为 `v1.11.3-wispdrop.7`；旧 `index.html` 含 `github.com/schlagmichdoch/pairdrop`、`buymeacoffee`、`x-twitter-btn` 等旧内容。
2. 用同一临时 Chrome profile 加载旧版 `http://127.0.0.1:31880/#about`，等待 Service Worker 安装。CDP 读取：
   ```json
   {"readyState":"complete","keys":["pairdrop-cache-v1.11.3-wispdrop.7"],"registration":true,"controller":true,"oldRepoLink":true,"donation":true}
   ```
3. 停止旧静态服务，在同一 origin/端口启动当时工作区 `public/`（`.8`）。同一 profile 执行 `registration.update()`，轮询新缓存并刷新：
   ```json
   {"upgrade":{"beforeKeys":["pairdrop-cache-v1.11.3-wispdrop.7"],"registration":true,"afterKeys":["pairdrop-cache-v1.11.3-wispdrop.8"],"fetchedNew":true,"fetchedOld":false,"fetchedDonation":false,"controller":true},"final":{"keys":["pairdrop-cache-v1.11.3-wispdrop.8"],"links":["https://github.com/Vikrant-Aleph/WispDrop","https://github.com/Vikrant-Aleph/WispDrop/blob/master/docs/faq.md"],"oldButtons":[],"controller":true}}
   ```
4. 用户追加语言包、FAQ 与上游链接范围后，将缓存版本升至 `.9`；使用已缓存 `.8`（旧语言包）的 profile、同一 origin/端口加载当前 `public/`，执行升级探针：
   ```json
   {"upgrade":{"beforeKeys":["pairdrop-cache-v1.11.3-wispdrop.8","pairdrop-cache-v1.11.3-wispdrop.9"],"registration":true,"afterKeys":["pairdrop-cache-v1.11.3-wispdrop.9"],"fetchedNew":true,"fetchedOld":false,"fetchedDonation":false,"langGitHubTitle":"WispDrop 在 GitHub 上开源","controller":true},"final":{"keys":["pairdrop-cache-v1.11.3-wispdrop.9"],"links":["https://github.com/Vikrant-Aleph/WispDrop","https://github.com/Vikrant-Aleph/WispDrop/blob/master/docs/faq.md"],"oldButtons":[],"githubTitle":"WispDrop 在 GitHub 上开源","controller":true}}
   ```
5. 结论：`.7` → `.8` 与 `.8` → `.9` 两次升级均验证了旧缓存删除、新 SW 接管和关于页新链接；`.9` 还验证了本地语言包缓存更新为 `WispDrop on GitHub`。最终候选的 `cacheVersion` 为 `.9`；未直接重跑 `.7` → `.9` 单跳，升级路径机制与已测两段相同。首次已加载页面仍需刷新或下次访问才渲染新 DOM；真实安装 PWA 的浏览器 UI 提示未验证。

## 复验提示

该验证是发布路径证据，不是常设门禁；需要使用旧 profile 和同一 origin/端口的旧/新服务顺序复现。CDP 探针与临时静态服务为一次性隔离工具，未写入业务源码或 CI。