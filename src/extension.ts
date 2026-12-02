import * as vscode from 'vscode';
import { InvoiceEditorProvider } from './invoiceEditorProvider';

type RecommendMode = 'prompt' | 'auto' | 'off';
type Decision = 'accepted' | 'declined';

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

  // 声明式 selector 只能按文件名匹配，无法按内容筛选；这里在文档打开或重新切回时检测根标签。
  const decisions = new Map<string, Decision>();
  const pending = new Set<string>();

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

  // 该文档已用本插件打开预览（包括右键打开）时不再提示。
  const hasPreviewTab = (uri: vscode.Uri): boolean => {
    const target = uri.toString();
    return vscode.window.tabGroups.all.some((group) =>
      group.tabs.some(
        (tab) =>
          tab.input instanceof vscode.TabInputCustom &&
          tab.input.viewType === InvoiceEditorProvider.viewType &&
          tab.input.uri.toString() === target
      )
    );
  };

  const recommend = async (document: vscode.TextDocument): Promise<void> => {
    const uri = document.uri.toString();
    if (
      pending.has(uri) ||
      decisions.has(uri) ||
      hasPreviewTab(document.uri) ||
      !isEInvoiceXml(document)
    ) {
      return;
    }

    const mode = vscode.workspace
      .getConfiguration('invoiceViewer')
      .get<RecommendMode>('recommendOnEInvoice', 'prompt');
    if (mode === 'off') {
      return;
    }

    const open = (): void => {
      void vscode.commands.executeCommand(
        'vscode.openWith',
        document.uri,
        InvoiceEditorProvider.viewType
      );
    };

    if (mode === 'auto') {
      decisions.set(uri, 'accepted');
      open();
      return;
    }

    // 尚未决定时，每次回到这个文档都会提示；一旦接受或拒绝就不再提示。
    pending.add(uri);
    try {
      const choice = await vscode.window.showInformationMessage(
        '检测到数电发票，是否查看预览?',
        '打开预览',
        '不打开'
      );
      if (choice === '打开预览') {
        decisions.set(uri, 'accepted');
        open();
      } else {
        // 「不打开」或手动关闭弹窗（返回 undefined）：不再提示，但仍可右键打开预览。
        decisions.set(uri, 'declined');
      }
    } finally {
      pending.delete(uri);
    }
  };

  const recommendActiveEditor = (): void => {
    const editor = vscode.window.activeTextEditor;
    if (editor) {
      void recommend(editor.document);
    }
  };

  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((document) => {
      void recommend(document);
    }),
    // 从其他标签页切回该 XML 时重新检查。
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      if (editor) {
        void recommend(editor.document);
      }
    }),
    // 预览标签页打开/关闭后重新检查当前文本编辑器：关闭预览且未决定时会再提示。
    vscode.window.tabGroups.onDidChangeTabs(recommendActiveEditor)
  );

  // 扩展激活时已打开的 EInvoice 文档也检查一遍（onLanguage:xml 触发激活的场景）。
  for (const document of vscode.workspace.textDocuments) {
    void recommend(document);
  }
}

export function deactivate(): void {
  // 无需清理：所有监听器都在 resolveCustomTextEditor 中随 panel 销毁而释放。
}
