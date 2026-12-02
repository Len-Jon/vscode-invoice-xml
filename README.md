# xml格式数电发票预览插件

一个 VS Code 扩展：在本地把 xml 格式的数电发票渲染成电子发票票面，也可切换为字段明细卡片。

> **免责声明**：本插件仅做本地渲染展示，不校验、不联网、不导出 PDF。页面**不能作为报销或记账凭证**；二维码由 XML 内容推断生成（校验位统一填 `FFFF`），**不是税务部门的查验码**，扫描或在线验证可能失败。如需查验请使用税务部门官方渠道。

## 安装

到仓库的 [Releases](https://github.com/Len-Jon/vscode-invoice-xml/releases) 页面下载最新的 `.vsix` 文件，任选一种方式安装：

- 图形界面：VS Code 扩展视图右上角 `…` → **Install from VSIX…（从 VSIX 安装）** → 选择文件。
- 命令行：`code --install-extension vscode-invoice-xml-0.0.1.vsix`（换成实际文件名）。

卸载用扩展视图的 **Uninstall**，或 `code --uninstall-extension Len-Jon.vscode-invoice-xml`。

## 使用

用以下任一方式打开（双击 XML 仍默认用文本编辑器）：

- 资源管理器右键 XML → **数电发票预览**
- 在已打开的 XML 编辑器中右键 → **数电发票预览**
- 右键 → **Open With…（打开方式…）** → **数电发票预览**

顶部有醒目警示条。点 **切换展示样式** 按钮在两种样式间切换：

- **票面样式**（默认）：按官方 210×140mm 版式还原，含购销双方、项目明细、价税合计大写/小写、监制章与税务机关、备注、开票人。
- **明细样式**：字段卡片展示。购销双方默认只显示名称与纳税人识别号，点「地址、电话、开户行及账号」展开其余信息；发票号码、名称、纳税人识别号、金额数字和大写金额都可点击复制（金额复制纯数值，不带 ¥ 与千分位；大写金额复制其中文大写文本）。

两种样式底部都可展开查看原始 XML，XML 变更时自动刷新。

## 打开 EInvoice 时的推荐行为

打开含 `<EInvoice>` 的 XML 时，按设置项 `invoiceViewer.recommendOnEInvoice` 处理：

| 值 | 行为 |
|---|---|
| `prompt`（默认） | 询问「是否查看预览?」，选择后本文件本次会话不再提示 |
| `auto` | 直接打开预览 |
| `off` | 不推荐 |

提示状态**按文件、按本次会话**记录：不同文件互不影响，重启 VS Code 或重新加载窗口后重新激活；随时可用上面的右键菜单手动打开，不受提示状态影响。

修改设置：VS Code 设置中搜索 `invoiceViewer.recommendOnEInvoice`，或在 `settings.json` 中写：

```json
{
  "invoiceViewer.recommendOnEInvoice": "auto"
}
```

## 本地开发

```bash
npm install
npm run compile      # 编译
npm run watch        # 监听文件变化自动编译
npm run typecheck    # 类型检查
npm run package      # 生产打包
```

用 VS Code 打开项目目录，按 `F5` 启动扩展开发宿主，在其中打开自己的发票 XML 即可调试。

## 许可证

本项目采用 [MIT](LICENSE) 许可证开源。
