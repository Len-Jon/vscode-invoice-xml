# xml格式数电发票预览插件

一个 VS Code 扩展：用 **自定义编辑器（Custom Editor）** 把 xml 格式的数电发票在本地渲染成电子发票票面（或字段明细卡片），可在两种展示样式间切换。英文名 / 仓库名沿用目录名 `vscode-invoice-xml`。

> **免责声明**：本插件只做渲染展示，不会校验，一切渲染操作只在本地进行。
> 页面仅供展示核对，**不能作为报销或记账凭证**。二维码为依据 XML 内容推断生成，校验位统一填充 `FFFF`，并非税务部门签发的查验码，扫描或在线验证可能失败。

- `viewType`: `invoiceViewer.preview`
- `displayName`（插件名）：xml格式数电发票预览插件
- `selector`: `*.xml`
- `priority`: `option`（作为备选打开方式，不抢占默认的文本编辑器）

## 安装（从 Release 下载 VSIX）

1. 到本仓库的 [Releases](https://github.com/Len-Jon/vscode-invoice-xml/releases) 页面下载最新的 `.vsix` 文件。
2. 安装方式任选其一：
   - **图形界面**：VS Code 中按 `Ctrl/Cmd + Shift + X` 打开扩展视图 → 右上角 `…` 菜单 → **Install from VSIX…（从 VSIX 安装）** → 选择下载的文件。
   - **命令行**：`code --install-extension vscode-invoice-xml-0.0.1.vsix`（换成实际文件名）。
3. 安装后重启 VS Code 即可使用。卸载用扩展视图中的 **Uninstall**，或 `code --uninstall-extension Len-Jon.vscode-invoice-xml`。

## 使用

打开 XML 后，用下面任一方式进入本预览：

- **资源管理器右键**：右键一个 XML 文件 → **数电发票预览**。
- **编辑器右键**：在已打开的 XML 文本编辑器里右键 → **数电发票预览**。
- **打开方式**：右键 → **Open With…（打开方式…）** → **数电发票预览**；或命令面板执行 `View: Reopen Editor With...` 后选择该编辑器。

打开含 `<EInvoice>` 的 XML 时还会按设置弹出推荐提示（见下方）。

> 资源管理器右键菜单对所有 `.xml` 文件显示（VS Code 的 `when` 只能按扩展名判断，读不到文件内容）；编辑器右键菜单对语言模式为 XML 的编辑器显示。非数电发票的 XML 打开后只显示原始内容。

- 顶部有**醒目警示条**，说明仅供展示核对、二维码为推断生成且校验位统一填充 `FFFF`、在线验证可能失败。
- 点 **切换展示样式** 按钮在两种样式间切换：
  - **票面样式**（默认）：按官方 210×140mm 版式还原 `EInvoice`——红色细线、监制章与税务机关、竖排购销方标签、项目明细、价税合计大写/小写、备注、开票人。
  - **明细样式**：字段卡片展示——基本信息、购销双方、金额合计、项目明细表、签章与监管。购销双方按官方票面顺序排列（购买方在前、销售方在后），默认只显示名称与纳税人识别号，点「地址、电话、开户行及账号」可展开其余信息。发票号码、购销双方的名称与纳税人识别号、「金额合计」里的三个数字，以及大写金额都可点击复制（数字金额复制纯数值，不带 ¥ 与千分位；大写金额复制其中文大写文本）。
  - 两种样式底部都可展开查看原始 XML；XML 变更时自动刷新。
- **二维码**：依据 XML 内容按官方 8 段式 `01,32,,发票号码,价税合计,YYYYMMDD,,FFFF` 推断生成，末段校验位统一填 `FFFF`；视觉上叠加官方样式的白底圆角 Logo，黄色「税」字取自官方 OFD 中的二维码原图（内置资源，无需运行时提供 OFD）。这只是视觉还原，并非税务部门签发的查验码。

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
- 关闭弹窗不影响手动打开：在资源管理器或 XML 编辑器中右键 → **数电发票预览**（或 **Open With…（打开方式…）** → **数电发票预览**）。通过右键菜单主动打开也算「已接受」，本会话内不再提示。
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

## 本地开发

```bash
cd vscode-invoice-xml
npm install          # 安装依赖（含 qrcode）
npm run compile      # 先清理 dist，再 Webpack 编译两个 bundle
npm run watch        # 可选：监听文件变化并自动重新编译
npm run typecheck    # 可选：仅做 TypeScript 类型检查
npm run package      # 生产模式打包
```

用 VS Code 打开本项目目录，按 `F5`（或运行调试配置「运行扩展（Run Extension）」）启动**扩展开发宿主**。在弹出的新窗口（标题带 `[Extension Development Host]`）中，按上面的「使用」步骤打开你自己的发票 XML 即可调试。

目录结构：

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

## 许可证

本项目采用 [MIT](LICENSE) 许可证开源。
