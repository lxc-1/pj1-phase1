# Phase 2 验证结果

验证日期：2026-11-27（Asia/Shanghai）

## 自动化检查

```text
CLI / plugin tests: 20 passed, 0 failed
VSCode outline tests: 3 passed, 0 failed
TypeScript compilation: CLI passed; extension passed
```

CLI 的 20 个测试包含 Phase 1 原有 11 个回归测试，以及 box、modified-star、dir、DirectoryGateway、双装配一致性、属性失败回滚和配置加载失败矩阵。

扩展的 3 个测试覆盖：大小写不敏感的 SVG 文件匹配；根节点、嵌套组、带/不带 id 的 Outline；编辑后重新解析与不完整 XML 的安全空结果。

## 复现命令

```bash
npm test
npm run test:extension
# 等价的一次性入口
npm run check
```

若 Windows 当前终端没有 npm，可直接使用 Node：

```text
node node_modules/typescript/bin/tsc -p tsconfig.json
node --test dist/test/editor.commands.test.js dist/test/persistence.test.js dist/test/plugins.integration.test.js dist/test/plugin.loader.test.js
node node_modules/typescript/bin/tsc -p vscode-extension/tsconfig.json
node --test vscode-extension/out/test/svgOutline.test.js
```

## 人工运行证据

- CLI 回放：`doc/transcript/cli-1.txt`、`cli-box.txt`、`cli-plugins.txt`
- Extension Development Host 截图：`docs/images/vscode-extension-running.png`
- 示例 SVG：`vscode-extension/examples/outline-demo.svg`

截图记录了 Extension Development Host 成功加载扩展并打开示例 SVG。文件标签旁显示扩展提供的 `[]` decoration；打开 Explorer 与 Outline 后可检查同一文件的层级符号。解析层级本身另由 3 个自动化测试固定。
