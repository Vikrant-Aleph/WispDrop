# Contributing to WispDrop

## Priorities

- WispDrop should be extremely simple, clean, and easy to use.
- The main user flow should never be obstructed!
- New features must be tested thoroughly before we are able to merge them.
- Stability always comes first!

## Agenda

WispDrop 是一个坚持极简主义的项目。界面极其简洁，功能选择非常谨慎，因为复杂度会呈二次方增长——每个功能都可能干扰其他功能。我们的目标非常狭窄：即时文件传输。

我们不试图为某些边缘案例优化。我们优化的是普通用户的用户流程。如果因追求极简而拒绝了你的功能请求，请不要难过。

如果你想了解极简主义，可以阅读 [Insanely Simple: The Obsession that Drives Apple's Success](https://www.amazon.com/Insanely-Simple-Ken-Segall-audiobook/dp/B007Z9686O) 或 [Thinking, Fast and Slow](https://www.amazon.com/Thinking-Fast-Slow-Daniel-Kahneman/dp/0374533555)。

## 你可以帮助什么

- **Bug 修复** - 协助识别并修复代码中的问题
- **功能建议** - 提出新功能或改进
- **文档改进** - 改进文档或翻译
- **翻译** - 协助将 WispDrop 翻译成其他语言
- **测试** - 测试新功能并报告问题
- **设计** - 协助改进用户界面和体验

## 快速开始

1. Fork 本仓库
2. 创建你的功能分支（`git checkout -b feature/amazing-feature`）
3. 提交你的改动（`git commit -m 'Add some amazing feature'`）
4. 推送到分支（`git push origin feature/amazing-feature`）
5. 开启一个 Pull Request

## 开发环境

```bash
npm ci
npm start -- --localhost-only
```

打开 <http://127.0.0.1:3000> 测试你的改动。静态门禁与测试命令见 [开发说明](docs/development.md)。

## Pull Request 指南

- PR 应专注于单一问题或功能
- 新增或改变行为需通过仓库既有门禁：`npm run check` 与 `npm run test:check`。仓库没有单独的 Lint、类型检查或业务 `npm test`，需要时按 [开发说明](docs/development.md) 在 `dev/checks/` 补充检查
- 按需更新文档
- 遵循现有代码约定

## 开 issue 或 PR 前请检查

以下指引起点来自上游 PairDrop。提交前请先确认：

- 请先检查问题或 PR 是否已存在（[issues](https://github.com/Vikrant-Aleph/WispDrop/issues/new/choose) / [pull requests](https://github.com/Vikrant-Aleph/WispDrop/pulls)）
- 不接受依赖包更新的 PR，[Dependabot](https://github.com/Vikrant-Aleph/WispDrop/blob/master/.github/dependabot.yml) 会自动检查
- 如果不确定如何贡献或不懂 JavaScript/Node.js，仍可通过 issue 提出想法，或帮忙检查项目中的拼写错误

## 翻译

WispDrop 的翻译请提交到本仓库的 `public/lang/` 文件修正。上游 [Weblate 项目](https://hosted.weblate.org/engage/pairdrop/) 仅用于 PairDrop 维护的字符串。
