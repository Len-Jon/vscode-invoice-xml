import * as vscode from 'vscode';
import { InvoiceEditorProvider } from './invoiceEditorProvider';

/**
 * 扩展入口：注册自定义文本编辑器 Provider。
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
}

export function deactivate(): void {
  // 无需清理：所有监听器都在 resolveCustomTextEditor 中随 panel 销毁而释放。
}
