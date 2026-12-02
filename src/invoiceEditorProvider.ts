import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { getInvoiceHtml } from './webview/invoiceHtml';

/**
 * 数电票 XML 的自定义编辑器 Provider。
 * 负责创建 Webview、开启脚本，并把文档内容通过 postMessage 发给 Webview 渲染。
 */
export class InvoiceEditorProvider implements vscode.CustomTextEditorProvider {
  public static readonly viewType = 'invoiceViewer.preview';

  constructor(private readonly context: vscode.ExtensionContext) {}

  public async resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
    _token: vscode.CancellationToken
  ): Promise<void> {
    // 允许 Webview 执行脚本（前端用它解析 XML），并限制可加载的本地资源范围。
    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.context.extensionUri]
    };

    // CSP nonce：只允许本页面内联的 style/script 执行，降低注入风险。
    const nonce = crypto.randomBytes(16).toString('base64');
    webviewPanel.webview.html = getInvoiceHtml(webviewPanel.webview, nonce);

    const postXml = (): void => {
      webviewPanel.webview.postMessage({
        type: 'update',
        xml: document.getText()
      });
    };

    // 编辑器内容发生变化时同步刷新预览。
    const changeSubscription = vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.document.uri.toString() === document.uri.toString()) {
        postXml();
      }
    });

    // Webview 加载完成后会回一条 ready 消息，此时再发一次内容，避免首帧消息丢失。
    const messageSubscription = webviewPanel.webview.onDidReceiveMessage((message: { type?: string }) => {
      if (message && message.type === 'ready') {
        postXml();
      }
    });

    webviewPanel.onDidDispose(() => {
      changeSubscription.dispose();
      messageSubscription.dispose();
    });

    postXml();
  }
}
