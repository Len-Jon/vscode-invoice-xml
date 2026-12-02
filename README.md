# vscode-invoice-xml

一个 VS Code 扩展：用 **自定义编辑器（Custom Editor）** 把数电发票 XML 在本地渲染成电子发票票面（或字段明细卡片），可在两种展示样式间切换。

> **免责声明**：本插件只做渲染展示，不会校验，一切渲染操作只在本地进行。
> 页面仅供展示核对，**不能作为报销或记账凭证**。二维码为依据 XML 内容推断生成，校验位统一填充 `FFFF`，并非税务部门签发的查验码，扫描或在线验证可能失败。

- `viewType`: `invoiceViewer.preview`
- `displayName`: 数电发票 XML 预览
- `selector`: `*.xml`
- `priority`: `option`（作为备选打开方式，不抢占默认的文本编辑器）

## 目录结构

```
.
├── src/
│   ├── extension.ts                 # 扩展入口，注册 CustomTextEditorProvider
│   ├── invoiceEditorProvider.ts     # Provider：创建 Webview、通过 postMessage 发送 XML
│   └── webview/
│       ├── invoiceHtml.ts           # Webview 页面结构、警示条、两种样式的 CSS
│       └── invoiceWebview.ts        # 前端：解析 XML、渲染两种样式、切换、推断二维码
├── dist/                            # Webpack 打包产物（git 忽略）
│   ├── extension.js
│   └── webview/invoiceWebview.js    # 自包含前端 bundle（qrcode）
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
npm install          # 安装依赖（含 qrcode）
npm run compile      # 先清理 dist，再 Webpack 编译两个 bundle
npm run watch        # 可选：监听文件变化并自动重新编译
npm run typecheck    # 可选：仅做 TypeScript 类型检查
npm run package      # 生产模式打包（发布前 / prepublish 自动执行）
```

## 运行与预览

1. 用 VS Code 打开本项目目录。
2. 按 `F5`（或运行调试配置「运行扩展（Run Extension）」）启动扩展开发宿主。
3. 在弹出的**新窗口**（标题带 `[Extension Development Host]`）中，准备一个你自己的数电发票 XML 文件（例如从税务系统下载或收到的发票 XML），右键该文件选择 **Open With…（打开方式…）** → **数电发票 XML 预览**；
   也可以在命令面板执行 `View: Reopen Editor With...` 后选择该编辑器。
   - 此外，扩展会在打开 XML 时读取开头内容：若发现 `<EInvoice>` 根标签，会按设置推荐用本插件打开（见下方「打开 EInvoice 时的推荐行为」）。
4. 页面顶部有**醒目警示条**（与切换按钮并排），说明仅供展示核对、二维码为推断生成且校验位统一填充 `FFFF`、在线验证可能失败。
5. Webview 提供**两种展示样式**，点顶部 **切换展示样式** 按钮互相切换：
   - **票面样式**（默认）：按官方 210×140mm 版式把 `EInvoice` 还原成票样——红色细线、监制章与税务机关、竖排购销方标签、项目明细、价税合计大写/小写、备注、开票人。
   - **明细样式**：首次提交版本的字段卡片展示——基本信息、购销双方、金额合计、项目明细表、签章与监管。
   - 两种方式底部都可展开查看原始 XML；XML 变更时自动刷新。
6. **二维码**：依据 XML 内容按官方 8 段式 `01,32,,发票号码,价税合计,YYYYMMDD,,FFFF` 推断生成，**末段校验位统一填 `FFFF`**；视觉上叠加官方样式的白底圆角 Logo，其中黄色「税」字取自官方 OFD 中的二维码原图（作为内置资源，无需运行时提供 OFD）。这只是视觉还原，并非税务部门签发的查验码，扫描/在线验证可能失败。

> `priority` 为 `option`，因此双击 XML 仍默认使用文本编辑器；可通过「打开方式」选择本预览器，或开启下面的自动推荐。

## 打开 EInvoice 时的推荐行为

VS Code 的声明式 `selector` 只能按文件名匹配，无法按 XML 内容筛选。因此扩展在文档打开或重新切回该文档时读取开头 4 KB，检测 `<EInvoice>` 根标签（含命名空间前缀），再按设置项 `invoiceViewer.recommendOnEInvoice` 处理：

| 值 | 行为 |
|---|---|
| `prompt`（默认） | 弹出确认框「检测到数电发票，是否查看预览?」。点「打开预览」切换到预览且此后不再提示；点「不打开」或手动关闭弹窗后也不再提示 |
| `auto` | 检测到后直接切换到本预览器，此后不再提示 |
| `off` | 不检测、不推荐 |

提示状态是**按文件、按本次会话**记录的：

- 「打开预览」或「不打开」（含手动关闭弹窗）只作用于**当前这个 XML 文件**，不会影响其他文件——A 文件选了「不打开」，B 文件仍会正常提示。
- 该状态只在**本次 VS Code 会话**内有效，保存在扩展进程内存里；**重启 VS Code 或重新加载窗口后会重新激活**，所有文件都会重新提示。
- 只要该文档仍有预览标签页打开，或本会话内已对它做过决定，就不再提示；尚未决定且未打开预览时，每次重新回到该 XML 文件都会提示。
- 关闭弹窗不影响手动打开：右键该 XML → **Open With…（打开方式…）** → **数电发票 XML 预览**。
- 不含 `<EInvoice>` 的 XML 与其他语言文件不受影响。

修改设置：VS Code 设置中搜索 `invoiceViewer.recommendOnEInvoice`，或在 `settings.json` 中写：

```json
{
  "invoiceViewer.recommendOnEInvoice": "auto"
}
```

## 关于凭证与验证

- 本页面**仅供展示核对，不能作为报销或记账凭证**；监制章仅在票面样式中作视觉示意，取自 XML 的税务机关字段，不代表真实签章或发票法律效力。
- 二维码由 XML 推断生成，第 8 段校验位统一填充 `FFFF`，并非真实查验码；扫描或在线验证可能失败。如需真实查验，请使用税务部门官方渠道或原始 PDF/OFD。
- 本插件**不提供导出 PDF**，所有渲染只在本地 Webview 中显示，不做任何校验或网络请求。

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
npx --yes @vscode/vsce@latest ls       # 查看会被打进扩展的文件，确认没有把本地样本、个人文件等打进去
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
