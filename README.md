# PJ1 Phase 2：插件式 SVG 编辑器

本仓库在 Phase 1 的 TypeScript CLI SVG 编辑器上完成插件式重构，并提供一个 VSCode 扩展：在 Explorer 中为 SVG 文件显示 `[]` 标记，在 Outline 中展示 SVG 元素层级。

## 环境与运行

- Node.js 20+
- npm 或 pnpm

```bash
npm install
npm run cli
```

CLI 默认按代码装配 `stats`、`dir`、`box`、`modified-star` 四个插件；配置装配示例见 `plugins.config.json`。

```bash
npm run build
node dist/cli/main.js --config plugins.config.json
```

## 测试

```bash
npm test
npm run test:extension
# 或一次运行全部检查
npm run check
```

当前自动化验证包括 20 个 CLI/插件测试和 3 个 VSCode SVG 解析测试，并保留 Phase 1 的 11 个回归测试。

## VSCode 扩展

1. 在 VSCode 中打开 `vscode-extension`。
2. 执行 `npm install`（根目录依赖已安装时可直接编译）。
3. 按 `F5` 启动 Extension Development Host。
4. 打开 `examples/outline-demo.svg`，在 Explorer 查看 `[]` 标记，在 Outline 查看 `tag#id` 树。

扩展的解析逻辑测试可通过 `npm run test:extension` 运行。详细架构、扩展点、装配方式、ADR、AI 协作记录和验证证据见 [doc/README.md](doc/README.md)。

## 目录

| 路径 | 内容 |
|---|---|
| `src/extensions` | 插件契约与事务式注册中心 |
| `src/composition`、`src/loader` | 代码装配与配置装配 |
| `src/plugins` | 内置能力及 Phase 2 示例插件 |
| `vscode-extension` | Explorer 标记与 SVG Outline 扩展 |
| `doc` | 项目报告和 CLI 回放记录 |
| `docs/adr` | 架构决策记录 |
| `docs/metrics` | 脚本生成的文件与复杂度指标 |
| `docs/verification` | 测试结果与截图索引 |
