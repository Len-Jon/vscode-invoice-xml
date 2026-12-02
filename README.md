# vscode-invoice-xml

一个 VS Code 扩展：用 **自定义编辑器（Custom Editor）** 预览数电票 XML 文件。

- `viewType`: `invoiceViewer.preview`
- `displayName`: 数电票 XML 预览
- `selector`: `*.xml`
- `priority`: `option`（作为备选打开方式，不抢占默认的文本编辑器）

## 目录结构

```
.
├── src/
│   ├── extension.ts                 # 扩展入口，注册 CustomTextEditorProvider
│   ├── invoiceEditorProvider.ts     # Provider：把 XML 文本 postMessage 给 Webview
│   └── webview/
│       └── invoiceHtml.ts           # Webview 的 HTML / CSS / 前端脚本
├── dist/                            # Webpack 打包产物（git 忽略）
├── temp/                            # 样本发票（git 忽略）
├── .vscode/                         # launch.json / tasks.json
├── package.json
├── tsconfig.json
├── webpack.config.js
├── .gitignore
└── .vscodeignore
```

## 安装依赖与编译

```bash
cd vscode-invoice-xml
npm install          # 安装依赖
npm run compile      # Webpack 开发模式编译，产物在 dist/extension.js
npm run watch        # 可选：监听文件变化并自动重新编译
npm run typecheck    # 可选：仅做 TypeScript 类型检查
npm run package      # 生产模式打包（发布前 / prepublish 自动执行）
```

## 运行与预览

1. 用 VS Code 打开本项目目录。
2. 按 `F5`（或运行调试配置「运行扩展（Run Extension）」）启动扩展开发宿主。
3. 在弹出的新窗口中，右键 `temp/` 下的任一示例 XML 文件，选择 **Open With…（打开方式…）** → **数电票 XML 预览**；
   也可以在命令面板执行 `View: Reopen Editor With...` 后选择该编辑器。
4. Webview 会解析 `EInvoice` 结构，展示发票基本信息、购销双方信息、金额合计、项目明细与签章信息；
   底部可展开查看原始 XML。XML 文本发生变更时预览会自动刷新。

> `priority` 为 `option`，因此双击 XML 仍默认使用文本编辑器；需要通过「打开方式」选择本预览器。
