# vscode-invoice-xml

一个 VS Code 扩展：用 **自定义编辑器（Custom Editor）** 把数电票 XML 渲染成电子发票票面，并支持导出 PDF。

> **免责声明**：本插件只做渲染展示，不会校验，一切渲染操作只在本地进行。

- `viewType`: `invoiceViewer.preview`
- `displayName`: 数电票 XML 预览
- `selector`: `*.xml`
- `priority`: `option`（作为备选打开方式，不抢占默认的文本编辑器）

## 目录结构

```
.
├── src/
│   ├── extension.ts                 # 扩展入口，注册 CustomTextEditorProvider
│   ├── invoiceEditorProvider.ts     # Provider：发送 XML/二维码、接收并保存 PDF
│   ├── ofdQr.ts                     # 解析 OFD（ZIP），提取官方二维码原图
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
4. Webview 按**官方 210×140mm 版式**把 `EInvoice` 还原成票样：按票宽百分比绝对定位的红色细线、标题处的监制章与税务机关、竖排「购买方信息 / 销售方信息」、项目名称/规格型号/单位/数量/单价/金额/税率/税额明细、价税合计大写/小写、备注格、开票人；底部可展开查看原始 XML。XML 变更时票面自动刷新。
5. **二维码**：打开 XML 时会自动在同目录查找包含相同发票号的 `.ofd` 文件，提取其中的官方二维码原图（含中心「税」字 Logo）；若没有 OFD，也可点工具栏的 **从 OFD 加载二维码** 手动选择。两者都没有时，回退到按官方 8 段式 `01,32,,发票号码,价税合计,YYYYMMDD,,随机码` 代码生成（末段随机码因 XML 中不存在而留空）。
6. 点击票面右上方的 **导出 PDF**：生成 **210×140mm 横向**单页 PDF（与票样同版式），弹出保存对话框，默认文件名为同名 `.pdf`。

> `priority` 为 `option`，因此双击 XML 仍默认使用文本编辑器；需要通过「打开方式」选择本预览器。

## 关于导出的 PDF

- 由 `html2canvas` 把票面渲染为高清图像（2 倍像素密度），再由 `jsPDF` 写入 210×140mm 横向 PDF；视觉还原度高，典型样本约 190 KB。
- 这份 PDF 是**图像型 PDF**，文字不可选中/搜索。若需要可选中文字的 PDF，需要改为服务端或嵌入中文字体的 pdfkit 方案。
- **二维码来源优先级**：① XML 同目录的 OFD（按发票号匹配）→ ② 手动选择的 OFD → ③ 代码生成的 8 段式。OFD 中的 `_ewm.png` 是税务部门签发的原始二维码，含中心「税」字 Logo，解码内容为 `01,32,,发票号码,价税合计,开票日期,,随机码`（第 8 段随机码仅 OFD 中有）。
- 仅有 XML、无 OFD 时生成的二维码第 8 段随机码留空、也无中心 Logo；它仅用于视觉还原，不是原始查验码。监制章文字取自 XML 的税务机关字段，不代表真实签章或发票法律效力。

## 许可证

本项目采用 [MIT](LICENSE) 许可证开源。

## 发布 Release 与上架 VS Code 扩展市场

### 1. 准备发布者

1. 用 Microsoft 账号登录 [Visual Studio Marketplace 发布者管理页](https://marketplace.visualstudio.com/manage)，创建发布者。
2. `package.json` 中的 `publisher` 必须与 Marketplace 的发布者 ID **完全一致（区分大小写）**。当前已设为 `Len-Jon`；如果 Marketplace 上用的是别的 ID，发布前先改这里。
3. 到 Azure DevOps → Personal access tokens 创建 PAT：
   - Scopes 选择 **Marketplace → Manage**
   - 设置过期时间并复制 token（只显示一次）
4. 安装打包发布工具（任选其一）：

```bash
npm install -g @vscode/vsce
# 或每次临时调用：npx --yes @vscode/vsce@latest
```

### 2. 打 GitHub Release

本地仓库已配置远程：`git@github.com:Len-Jon/vscode-invoice-xml.git`。

```bash
cd vscode-invoice-xml
git add -A && git commit -m "release: v0.0.1"
git tag v0.0.1
git push -u origin main
git push origin v0.0.1
```

然后打开 GitHub 仓库 → **Releases** → **Draft a new release**，选择 `v0.0.1` 标签，填写标题和变更说明。可以把第 3 步生成的 `.vsix` 作为附件上传，方便用户不经 Marketplace 直接安装。

### 3. 生成 VSIX

```bash
npm install
npm run package                        # 生产模式构建 dist/（vscode:prepublish 也会调用）
npx --yes @vscode/vsce@latest ls       # 查看会被打进扩展的文件，确认没有把 temp/ 等打进去
npx --yes @vscode/vsce@latest package  # 生成 vscode-invoice-xml-0.0.1.vsix
```

> `vsce package` 会自动执行 `vscode:prepublish`（即 `npm run package`）。首次打包若提示缺少 README/LICENSE/icon，可补充；icon 不是必需，但建议在 `package.json` 加 `"icon": "images/icon.png"`（128×128 PNG）。

### 4. 发布到 Marketplace

首次登录：

```bash
npx --yes @vscode/vsce@latest login Len-Jon
# 按提示粘贴上一步创建的 PAT
```

然后任选一种方式发布：

```bash
# 方式 A：命令行一键发布（会自动 prepublish + package + upload）
npx --yes @vscode/vsce@latest publish

# 方式 B：显式指定 PAT，适合 CI
npx --yes @vscode/vsce@latest publish --pat <你的 PAT>

# 方式 C：先 package 再上传指定 VSIX
npx --yes @vscode/vsce@latest publish --packagePath ./vscode-invoice-xml-0.0.1.vsix
```

也可以在 Marketplace 发布者管理页手动上传 `.vsix`。发布后访问：

```text
https://marketplace.visualstudio.com/items?itemName=Len-Jon.vscode-invoice-xml
```

确认页面已生效。扩展 ID 格式是 `publisher.name`，即 `Len-Jon.vscode-invoice-xml`。

### 5. 后续发版

1. 按 semver 更新 `package.json` 里的 `version`。
2. 重复第 2～4 步；`vsce publish patch|minor|major` 可自动升版本并发布。
3. GitHub Release 的 tag 建议与 `version` 保持一致（如 `v0.0.2`）。
