# 文件波纹图标：微提亮预览

- 目标：沿用用户选中的[折角纸页与无线波纹设计](../wispdrop-public-identity/wispdrop-file-signal.svg)，只略微提亮背景。按此前约定，待确认最终配色再接入。
- 修改：[新 SVG](wispdrop-file-signal-light.svg)仅将原渐变两端从 `#3B2A63`、`#171D40` 提亮至 `#4D3C75`、`#292F52`；纸页与波纹的形状、前景颜色和尺寸不变。[256×256 PNG](wispdrop-file-signal-light.png)为 Chrome 渲染预览。原稿保留，新稿仅在本目录。
- 验证：本机 Chrome 无头渲染并查看 PNG；Node 逐字节核对原稿与新 SVG 除上述颜色之外一致、PNG 尺寸正确、现用主图标和产品引用未变。`git diff --check` 通过（仅有既有文件的换行提示），未改运行代码，未重跑应用测试。
- 工作区 `D:\project\WispDrop`／`master`，HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`。候选 `git hash-object`：SVG `26b2d6e937eae9fda3f87f169d949820a4af2422`，PNG `10232d3a97c2a8fdba0905edcb6351eb23256155`。未提交、推送或接入应用；未提交预览不自动跨 worktree 可见。
