import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { getInvoiceHtml } from './webview/invoiceHtml';

interface InvoiceMessage {
  type?: string;
  text?: string;
}

/**
 * 数电发票 XML 的自定义编辑器 Provider。
 * 只负责创建 Webview、开启脚本并把 XML 发给 Webview 渲染。
 * 所有操作都在本地进行，不做任何校验或网络请求。
 */
export class InvoiceEditorProvider implements vscode.CustomTextEditorProvider {
  public static readonly viewType = 'invoiceViewer.preview';

  constructor(private readonly context: vscode.ExtensionContext) {}

  public async resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
    _token: vscode.CancellationToken
  ): Promise<void> {
    // 允许 Webview 执行脚本；本地只允许加载扩展目录内的资源（webview 打包脚本）。
    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.context.extensionUri]
    };

    const scriptUri = vscode.Uri.joinPath(
      this.context.extensionUri,
      'dist',
      'webview',
      'invoiceWebview.js'
    );
    const nonce = crypto.randomBytes(16).toString('base64');
    const showMockInvoice = vscode.workspace
      .getConfiguration('invoiceViewer')
      .get<boolean>('showMockInvoiceByDefault', false);
    webviewPanel.webview.html = getInvoiceHtml(
      webviewPanel.webview,
      webviewPanel.webview.asWebviewUri(scriptUri),
      nonce,
      showMockInvoice
    );

    const postXml = (): void => {
      webviewPanel.webview.postMessage({
        type: 'update',
        xml: document.getText()
      });
    };

    // 编辑器内容变化时同步刷新预览。
    const changeSubscription = vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.document.uri.toString() === document.uri.toString()) {
        postXml();
      }
    });

    // Webview 加载完成后回一条 ready 消息，避免首帧消息丢失。
    const messageSubscription = webviewPanel.webview.onDidReceiveMessage(
      (message: InvoiceMessage) => {
        if (message && message.type === 'ready') {
          postXml();
        } else if (message && message.type === 'copy' && typeof message.text === 'string') {
          void vscode.env.clipboard.writeText(message.text).then(() => {
            webviewPanel.webview.postMessage({ type: 'copied', text: message.text });
          });
        }
      }
    );

    webviewPanel.onDidDispose(() => {
      changeSubscription.dispose();
      messageSubscription.dispose();
    });

    postXml();
  }
}
