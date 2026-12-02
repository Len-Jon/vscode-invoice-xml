import * as vscode from 'vscode';
import { InvoiceEditorProvider } from './invoiceEditorProvider';

type RecommendMode = 'prompt' | 'auto' | 'off';

const SCAN_LIMIT = 4096;
const EINVOICE_TAG = /<(?:[\w.-]+:)?EInvoice(?=[\s/>])/;

/**
 * 扩展入口：注册自定义文本编辑器 Provider，并在打开含 <EInvoice> 的 XML 时推荐本插件。
 * viewType 与 package.json 的 contributes.customEditors[0].viewType 保持一致。
 */
export function activate(context: vscode.ExtensionContext): void {
  const provider = new InvoiceEditorProvider(context);

  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(
      InvoiceEditorProvider.viewType,
      provider,
      {
        webviewOptions: {
          retainContextWhenHidden: true
        },
        supportsMultipleEditorsPerDocument: false
      }
    )
  );

  // 声明式 selector 只能按文件名匹配，无法按内容筛选；这里在文档打开时检测根标签。
  const recommended = new Set<string>();

  const isEInvoiceXml = (document: vscode.TextDocument): boolean => {
    if (document.languageId !== 'xml' && !/\.xml$/i.test(document.fileName)) {
      return false;
    }
    const range = new vscode.Range(
      document.positionAt(0),
      document.positionAt(Math.min(SCAN_LIMIT, document.getText().length))
    );
    return EINVOICE_TAG.test(document.getText(range));
  };

  const recommend = async (document: vscode.TextDocument): Promise<void> => {
    const uri = document.uri.toString();
    if (recommended.has(uri) || !isEInvoiceXml(document)) {
      return;
    }
    const mode = vscode.workspace
      .getConfiguration('invoiceViewer')
      .get<RecommendMode>('recommendOnEInvoice', 'prompt');
    if (mode === 'off') {
      return;
    }
    recommended.add(uri);

    const open = (): void => {
      void vscode.commands.executeCommand(
        'vscode.openWith',
        document.uri,
        InvoiceEditorProvider.viewType
      );
    };

    if (mode === 'auto') {
      open();
      return;
    }

    const choice = await vscode.window.showInformationMessage(
      '检测到数电票 XML（<EInvoice>），是否使用「数电票 XML 预览」打开？',
      '打开预览'
    );
    if (choice === '打开预览') {
      open();
    }
  };

  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((document) => {
      void recommend(document);
    })
  );

  // 扩展激活时已打开的 EInvoice 文档也检查一遍（onLanguage:xml 触发激活的场景）。
  for (const document of vscode.workspace.textDocuments) {
    void recommend(document);
  }
}

export function deactivate(): void {
  // 无需清理：所有监听器都在 resolveCustomTextEditor 中随 panel 销毁而释放。
}
