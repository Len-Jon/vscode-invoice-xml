import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import {
  extractQrFromBuffer,
  extractQrFromOfd,
  findMatchingOfd,
  parseInvoiceNumber
} from './ofdQr';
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

    // 自动在 XML 同目录查找匹配发票号的 OFD，提取官方二维码原图。
    // 找不到也不影响渲染——Webview 会回退到代码生成的二维码。
    const postQr = async (): Promise<void> => {
      const xml = document.getText();
      const invoiceNumber = parseInvoiceNumber(xml);
      const ofdPath = await findMatchingOfd(document.uri.fsPath, invoiceNumber);
      const result = ofdPath ? await extractQrFromOfd(ofdPath) : null;
      webviewPanel.webview.postMessage({
        type: 'qrImage',
        dataUrl: result ? result.dataUrl : '',
        source: result ? result.fileName : ''
      });
    };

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
          await postQr();
          return;
        }
        if (message && message.type === 'pickOfd') {
          await this.pickOfd(webviewPanel.webview);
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
    void postQr();
  }

  /** 让用户手动选择 OFD 文件，提取其中的官方二维码原图。 */
  private async pickOfd(webview: vscode.Webview): Promise<void> {
    const picked = await vscode.window.showOpenDialog({
      canSelectFiles: true,
      canSelectMany: false,
      filters: { OFD: ['ofd'] },
      title: '选择数电票 OFD 文件（用于提取官方二维码）'
    });
    if (!picked || !picked.length) {
      return;
    }
    const uri = picked[0];
    let result: Awaited<ReturnType<typeof extractQrFromOfd>> = null;
    try {
      const bytes = await fs.readFile(uri.fsPath);
      result = await extractQrFromBuffer(bytes, path.basename(uri.fsPath));
    } catch (_) {
      result = null;
    }
    webview.postMessage({
      type: 'qrImage',
      dataUrl: result ? result.dataUrl : '',
      source: result ? result.fileName : ''
    });
    if (!result) {
      vscode.window.showWarningMessage('该 OFD 中未找到二维码图片（*_ewm.png）。');
    }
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
