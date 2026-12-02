import * as crypto from 'crypto';
import * as path from 'path';
import * as vscode from 'vscode';
import { getInvoiceHtml } from './webview/invoiceHtml';

interface InvoiceMessage {
  type?: string;
  data?: string;
}

/**
 * 数电票 XML 的自定义编辑器 Provider。
 * 负责创建 Webview、开启脚本，把 XML 发给 Webview 渲染，
 * 并把 Webview 生成的 PDF 保存到用户选择的位置。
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
    webviewPanel.webview.html = getInvoiceHtml(
      webviewPanel.webview,
      webviewPanel.webview.asWebviewUri(scriptUri),
      nonce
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
      async (message: InvoiceMessage) => {
        if (message && message.type === 'ready') {
          postXml();
          return;
        }
        if (message && message.type === 'exportPdf' && typeof message.data === 'string') {
          await this.savePdf(message.data, document, webviewPanel.webview);
        }
      }
    );

    webviewPanel.onDidDispose(() => {
      changeSubscription.dispose();
      messageSubscription.dispose();
    });

    postXml();
  }

  private async savePdf(
    base64: string,
    document: vscode.TextDocument,
    webview: vscode.Webview
  ): Promise<void> {
    const baseName = path.basename(document.uri.fsPath, path.extname(document.uri.fsPath));
    const defaultUri = vscode.Uri.file(
      path.join(path.dirname(document.uri.fsPath), baseName + '.pdf')
    );
    const target = await vscode.window.showSaveDialog({
      defaultUri,
      filters: { PDF: ['pdf'] },
      title: '导出数电票 PDF'
    });
    if (!target) {
      webview.postMessage({ type: 'exportSaved', fileName: '' });
      return;
    }

    try {
      const bytes = Buffer.from(base64, 'base64');
      await vscode.workspace.fs.writeFile(target, bytes);
      webview.postMessage({
        type: 'exportSaved',
        fileName: path.basename(target.fsPath)
      });
      vscode.window.showInformationMessage('PDF 已导出：' + path.basename(target.fsPath));
    } catch (error) {
      webview.postMessage({ type: 'exportSaved', fileName: '' });
      vscode.window.showErrorMessage('导出 PDF 失败：' + String(error));
    }
  }
}
