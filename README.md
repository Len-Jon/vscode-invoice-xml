# vscode-invoice-xml

一个 VS Code 扩展：用 **自定义编辑器（Custom Editor）** 把数电票 XML 渲染成电子发票票面，并支持导出 PDF。

- `viewType`: `invoiceViewer.preview`
- `displayName`: 数电票 XML 预览
- `selector`: `*.xml`
- `priority`: `option`（作为备选打开方式，不抢占默认的文本编辑器）

## 目录结构

```
.
├── src/
│   ├── extension.ts                 # 扩展入口，注册 CustomTextEditorProvider
│   ├── invoiceEditorProvider.ts     # Provider：发送 XML、接收并保存 PDF
│   └── webview/
│       ├── invoiceHtml.ts           # Webview 页面结构与票面 CSS
│       └── invoiceWebview.ts        # 前端：解析 XML、渲染票面、导出 PDF
├── dist/                            # Webpack 打包产物（git 忽略）
│   ├── extension.js
│   └── webview/invoiceWebview.js    # 自包含前端 bundle（html2canvas + jsPDF）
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
npm install          # 安装依赖（含 html2canvas / jsPDF）
npm run compile      # 先清理 dist，再 Webpack 编译两个 bundle
npm run watch        # 可选：监听文件变化并自动重新编译
npm run typecheck    # 可选：仅做 TypeScript 类型检查
npm run package      # 生产模式打包（发布前 / prepublish 自动执行）
```

## 运行与预览

1. 用 VS Code 打开本项目目录。
2. 按 `F5`（或运行调试配置「运行扩展（Run Extension）」）启动扩展开发宿主。
3. 在弹出的**新窗口**（标题带 `[Extension Development Host]`）中，右键 `temp/` 下的任一示例 XML，选择 **Open With…（打开方式…）** → **数电票 XML 预览**；
   也可以在命令面板执行 `View: Reopen Editor With...` 后选择该编辑器。
4. Webview 按**官方 210×140mm 版式**把 `EInvoice` 还原成票样：按票宽百分比绝对定位的红色细线、左上角二维码（按「发票号码 + 开票日期 + 价税合计」生成，byte 模式 / ECC-L / 掩码 0 / 2 模块静区，与参考票样一致）、标题处的监制章与税务机关、竖排「购买方信息 / 销售方信息」、项目名称/规格型号/单位/数量/单价/金额/税率/税额明细、价税合计大写/小写、备注格、开票人；底部可展开查看原始 XML。XML 变更时票面自动刷新。
5. 点击票面右上方的 **导出 PDF**：生成 **210×140mm 横向**单页 PDF（与票样同版式），弹出保存对话框，默认文件名为同名 `.pdf`。

> `priority` 为 `option`，因此双击 XML 仍默认使用文本编辑器；需要通过「打开方式」选择本预览器。

## 关于导出的 PDF

- 由 `html2canvas` 把票面渲染为高清图像（2 倍像素密度），再由 `jsPDF` 写入 210×140mm 横向 PDF；视觉还原度高，典型样本约 190 KB。
- 这份 PDF 是**图像型 PDF**，文字不可选中/搜索。若需要可选中文字的 PDF，需要改为服务端或嵌入中文字体的 pdfkit 方案。
- 二维码由「发票号码 + 开票日期 + 价税合计」生成，仅用于视觉还原，不代表税务部门签发的查验码；监制章文字取自 XML 的税务机关字段，不代表真实签章或发票法律效力。

## 许可证

本项目采用 [MIT](LICENSE) 许可证开源。
