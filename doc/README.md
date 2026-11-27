# PJ1 Phase 2 项目说明

## 1. 交付概览

Phase 2 保留 Phase 1 的命令、SVG 读写和 undo/redo 行为，同时把原先集中在 `CommandDispatcher`、`ShapeFactory` 和 `TreeRenderer` 中的变化点改造成插件注册表。新增 VSCode 扩展为普通 `.svg` 文件提供 Explorer `[]` 标记，并将 SVG 元素以 `tag#id` 形式映射到原生 Outline。

可复现验证结果：CLI 20/20、VSCode 解析 3/3；其中 Phase 1 的 11 个测试全部继续通过。详细输出见 `docs/verification/test-results.md`。

## 2. 扩展点设计

四类扩展点统一定义在 `src/extensions/ExtensionContracts.ts`，由 `PluginHost` 管理。插件先向临时事务注册，激活完成后再检查清单和全局重名；任一步失败都不提交该插件的任何贡献。

| 扩展点 | 主要接口 | 核心调用位置 | 已有实现 | 明确约束/错误 |
|---|---|---|---|---|
| 图形 | `ShapeProvider` | `ShapeFactory.create/fromSvg` | 六种内置图形、`box` | 名称重复拒绝；插件已加载时畸形 box 拒绝读取；未加载时按普通 `g` 降级 |
| CLI 命令 | `CliCommand` | `CommandDispatcher.dispatch` | Phase 1 命令、`stats`、`dir` | 未注册命令返回 `unknown command`；同名命令拒绝 |
| 树标签 | `TreeDecorator` | `TreeRenderer.decorate` | `box-type-label`、`modified-star` | 标签按注册顺序拼接；装饰器只能返回文本，不修改文档 |
| 属性行为 | `AttributeHandler` | `EditorSession.applyAttribute` | `box-attributes` | 同一属性命中多个处理器时拒绝；失败由 `SnapshotCommand` 整体回滚 |

`SvgPlugin.manifest.contributes` 必须与激活期间的实际注册逐项一致。缺注册、多注册、重复注册或 `activate` 抛错都会产生稳定错误，且不污染已有注册表。这一约束让配置加载器能够记录失败、继续加载后续插件，并保证内置功能仍可启动。

### 新增插件验证

- `stats`：遍历组合树，统计叶子图形和容器数量，验证命令扩展与既有模型遍历复用。
- `dir`：通过 `DirectoryPort` 读取当前目录，验证命令插件、端口替身、真实适配器、空目录、排序及失败路径。
- `box`：同时贡献图形、属性行为和树标签。它由受保护的 rect 与 text 组成，支持创建、嵌套、移动、读写和整体 undo/redo。
- `modified-star`：比较当前序列化结果与最近一次 `init/read/save` 的基线，为根、变化节点和祖先追加 `*`。

## 3. 插件装配

### 代码装配

`src/composition/createHost.ts` 先激活 `BuiltinShapesPlugin` 和 `BuiltinCommandsPlugin`，再按顺序激活四个示例插件。该方式类型明确，适合发行版的固定插件集合。

### 配置装配

`ConfigPluginLoader` 读取根目录 `plugins.config.json`：

```json
{
  "plugins": [
    { "module": "./dist/plugins/stats/index.js" },
    { "module": "./dist/plugins/dir/index.js", "enabled": true },
    { "module": "./dist/plugins/box/index.js", "options": {} }
  ]
}
```

`module` 可使用相对路径、绝对路径或包名；`enabled: false` 跳过插件，`options` 原样传给 `activate`。加载器覆盖配置损坏、模块不存在、无 default export、导出形状错误、清单不一致、激活异常和重复注册，并在单个插件失败后继续。

测试证明代码装配和配置装配执行同一命令序列时得到逐字节一致的 SVG。

## 4. 重构前后架构

### Phase 1

```plantuml
@startuml
[CLI Dispatcher] --> [按命令名 switch]
[EditorSession] --> [ShapeFactory switch]
[ShapeFactory switch] --> [固定 Shape 类]
[TreeRenderer] --> [固定树文本]
[EditorSession] --> FilePort
[FileGateway] ..|> FilePort
@enduml
```

### Phase 2

```plantuml
@startuml
skinparam componentStyle rectangle
package "Composition" {
  [createHost]
  [ConfigPluginLoader]
}
package "Plugin Kernel" {
  [PluginHost]
  interface ShapeProvider
  interface CliCommand
  interface TreeDecorator
  interface AttributeHandler
}
package "Core" {
  [CommandDispatcher]
  [EditorSession]
  [ShapeFactory]
  [TreeRenderer]
  [SVG Parser / Serializer]
}
package "Plugins" {
  [Built-ins]
  [stats / dir]
  [box]
  [modified-star]
}
[createHost] --> [PluginHost]
[ConfigPluginLoader] --> [PluginHost]
[Built-ins] ..> ShapeProvider
[Built-ins] ..> CliCommand
[stats / dir] ..> CliCommand
[box] ..> ShapeProvider
[box] ..> AttributeHandler
[box] ..> TreeDecorator
[modified-star] ..> TreeDecorator
[CommandDispatcher] --> [PluginHost]
[EditorSession] --> [PluginHost]
[ShapeFactory] --> [PluginHost]
[TreeRenderer] --> TreeDecorator
@enduml
```

变化的关键不是把 `switch` 换成另一组条件，而是让核心只依赖契约：增加命令或图形时新增插件即可，不修改分发器和工厂。内置能力也走同一注册路径，避免“内置特权分支”。Phase 1 的领域模型、Composite 遍历、命令历史、解析器框架、序列化器和 `FilePort` 均被复用。

## 5. 关键设计决策

1. 插件激活使用两阶段事务；清单验证和冲突检查都在提交前完成。
2. 属性处理器零命中时回退到图形原生属性，单命中时委托插件，多命中时明确拒绝，避免结果依赖加载顺序。
3. `box` 序列化为带 `data-kind="box"` 的标准 `<g>`。未加载插件时保持数据可读；插件存在但结构不满足两个必要子节点时拒绝，防止静默破坏不变量。
4. dirty 标记与最近 IO 保存点比较，而非简单记录“执行过命令”；因此 undo 回到保存点时 `*` 会消失，子节点变化会传播到祖先。
5. `dir` 依赖应用层 `DirectoryPort`，基础设施 `DirectoryGateway` 适配 `node:fs`；插件测试不依赖真实磁盘，另有真实临时目录集成测试。

完整论证见 `docs/adr/0001-transactional-plugin-registration.md`、`0002-box-persistence.md`、`0003-dirty-tree-decoration.md` 和 `0004-attribute-handler-dispatch.md`。

## 6. VSCode 扩展

扩展只负责编辑器集成，不复用 CLI 的可变领域对象：

- `SvgFileDecorationProvider` 接收 VSCode 的 URI，通过 `workspace.fs.stat` 确认为普通文件，并对大小写不敏感的 `.svg` 返回 `[]`。
- `SvgDocumentSymbolProvider` 每次由 VSCode 回调时读取当前 `TextDocument`，调用无副作用的 `parseSvgOutline`，递归构造 `DocumentSymbol`。
- 每个符号显示 `tag#id` 或 `tag`，范围和选择范围都映射回源码；编辑后下一次请求重新解析。
- XML 尚未输入完整或结构不合法时返回空数组，避免扩展宿主崩溃。

注册/回调过程：

```plantuml
@startuml
participant VSCode
participant activate
participant FileDecorationProvider
participant DocumentSymbolProvider
participant parseSvgOutline
VSCode -> activate: 激活扩展
activate -> VSCode: 注册两个 provider
VSCode -> FileDecorationProvider: provideFileDecoration(uri)
FileDecorationProvider --> VSCode: [] 或 undefined
VSCode -> DocumentSymbolProvider: provideDocumentSymbols(document)
DocumentSymbolProvider -> parseSvgOutline: 当前文本
parseSvgOutline --> DocumentSymbolProvider: 嵌套节点
DocumentSymbolProvider --> VSCode: DocumentSymbol[]
@enduml
```

File Decoration 在结构上使用 VSCode 的 Provider/Adapter SPI：扩展把文件系统 URI 和 SVG 判定适配成 VSCode 要求的 `FileDecoration`。它与经典 Decorator 的共同点是“为已有资源附加展示信息”；差异是它没有包装原对象，也不改变对象调用链，因此更准确地说是框架回调中的 decoration provider，而非 GoF 对象 Decorator。CLI 的 `TreeDecorator` 则更接近可组合的展示装饰策略。

CLI 的完整 SVG 解析器面向受支持图形、ID 唯一性和领域对象构造；VSCode Outline 只需容忍编辑中的半成品 XML并提供偏移区间。两者需求不同，因此只复用了“栈式层级解析”的思想，没有强行共享模型；这避免扩展依赖 CLI 插件装配，也避免输入半成品时抛出领域错误。

## 7. 测试与验证

| 验证项 | 结果 |
|---|---|
| Phase 1 命令、历史、SVG 往返回归 | 11/11 |
| 插件、端口、双装配、属性回滚 | 9/9 |
| VSCode 文件匹配和 Outline 解析 | 3/3 |
| TypeScript 严格编译 | CLI 与扩展均通过 |
| Extension Development Host | 已启动并打开示例 SVG，截图见 `docs/images/vscode-extension-running.png` |

CLI 回放见 `doc/transcript/`；指标由 `scripts/generate-metrics.mjs` 从当前源码和 `final..HEAD` Git 差异生成，见 `docs/metrics/`。扩展截图的复现方式是打开 `vscode-extension`、按 F5，再打开 `examples/outline-demo.svg`；仓库内 `.vscode/settings.json` 强制用文本编辑器打开 SVG，以便查看 Outline。

## 8. AI 协作检查与修正

AI 用于拆分扩展点、生成候选测试和文档初稿，但所有结论都经过编译、自动化测试或实际 Extension Host 验证。主要检查和修正如下：

| AI 初始建议/实现风险 | 人工与测试检查 | 最终修正 |
|---|---|---|
| 激活时直接写全局注册表 | 构造“先注册后抛错”插件，发现会留下半个插件 | 改为临时注册事务，验证完成后一次提交 |
| 属性插件可按顺序取第一个匹配 | 两个插件同时声明同一属性时结果依赖加载顺序 | 多匹配明确报 `ambiguous attribute handler` |
| box 可完全隐藏为自定义 XML | 未安装插件时无法读回，兼容性差 | 使用标准 `g + data-kind`，无插件降级为 `g` |
| dirty 用布尔值记录 | undo 回保存点仍可能显示星号 | 保存序列化基线，按当前状态比较并向祖先传播 |
| dir 直接调用 `node:fs` | 单元测试依赖机器目录且违反依赖方向 | 增加 `DirectoryPort` / `DirectoryGateway` Adapter |
| 仅测试成功加载 | 缺少清单错误、默认导出、重复注册和回滚证据 | 增加加载器失败矩阵并验证后续插件继续加载 |
| SVG Outline 复用严格领域解析器 | 编辑一半的 XML 会频繁抛错 | 提取容错、无副作用的轻量 Outline 解析器 |

最终没有把未经验证的 AI 输出直接当作事实：测试数由 Node test runner 输出，指标由脚本生成，Git 标签在完整检查后创建。
