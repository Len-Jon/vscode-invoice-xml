import * as vscode from 'vscode';

/**
 * 生成 Webview 的 HTML 外壳。票样元素由 invoiceWebview.ts 按官方版式
 * 以百分比坐标绝对定位生成，数据通过 postMessage 传入。
 */
export function getInvoiceHtml(
  webview: vscode.Webview,
  scriptUri: vscode.Uri,
  nonce: string
): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob: ${webview.cspSource}; style-src 'nonce-${nonce}' 'unsafe-inline' ${webview.cspSource}; script-src 'nonce-${nonce}' ${webview.cspSource}; frame-src ${webview.cspSource} blob: about:; worker-src blob:; font-src data: ${webview.cspSource};">
<title>数电票 XML 预览</title>
<style nonce="${nonce}">
  :root {
    --fg: var(--vscode-editor-foreground);
    --muted: var(--vscode-descriptionForeground, #888);
    --bg: var(--vscode-editor-background);
    --panel: var(--vscode-editorWidget-background, var(--vscode-editor-background));
    --border: var(--vscode-panel-border, rgba(128,128,128,0.35));
    --red: #B42A2A;
    --seal: #D4332C;
    --ink: #1A1A1A;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 12px 20px 40px;
    color: var(--fg); background: var(--bg);
    font-family: var(--vscode-font-family);
    font-size: var(--vscode-font-size, 13px);
    line-height: 1.5;
  }
  .toolbar {
    position: sticky; top: 0; z-index: 5;
    display: flex; align-items: center; gap: 12px;
    padding: 8px 0 12px; margin-bottom: 4px;
    background: var(--bg);
  }
  .toolbar .hint { color: var(--muted); font-size: 11px; margin-right: auto; }
  .toolbar button {
    background: var(--vscode-button-background, #0e639c);
    color: var(--vscode-button-foreground, #fff);
    border: none; border-radius: 4px; padding: 6px 14px; cursor: pointer;
    font-family: inherit; font-size: 12px;
  }
  .toolbar button:hover { background: var(--vscode-button-hoverBackground, #1177bb); }
  .toolbar button:disabled { opacity: .6; cursor: default; }
  .status {
    color: var(--muted); font-size: 11px; min-width: 80px; max-width: 220px;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .disclaimer {
    color: var(--muted); font-size: 11px; margin-bottom: 12px;
  }
  .error {
    border: 1px solid var(--vscode-inputValidation-errorBorder, #be1100);
    background: var(--vscode-inputValidation-errorBackground, rgba(190,17,0,.1));
    padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; overflow-wrap: anywhere;
  }
  .hidden { display: none; }
  .sheet-wrap { overflow-x: auto; padding-bottom: 20px; }

  /* ── 票样：210:140 比例，坐标按官方 mm 折算为票宽百分比 ── */
  .invoice {
    position: relative; width: 794px; height: 529px; margin: 0 auto;
    background: #fff; color: var(--ink);
    font-family: KaiTi, "Kaiti SC", STKaiti, "楷体", serif;
    container-type: inline-size;
  }
  .invoice * { position: absolute; white-space: nowrap; }
  .inv-r { color: var(--red); }
  .line-h { background: var(--red); height: 1px; }
  .line-v { background: var(--red); width: 1px; }
  .inv-title { font-weight: 700; text-align: center; transform: translateX(-50%); }
  .seal { border: 0.55cqw solid var(--seal); border-radius: 50%; opacity: .95; }
  .seal-t { color: var(--seal); text-align: center; width: 100%; font-weight: 700; }
  .qr { image-rendering: pixelated; }
  .vlabel { color: var(--red); text-align: center; transform: translateX(-50%); line-height: 1.6; }
  .tc { transform: translateX(-50%); }
  .num { font-family: "Times New Roman", SimSun, serif; }
  .fs-body { font-size: 1.51cqw; }
  .fs-tax { font-size: 1.8cqw; letter-spacing: .04em; }
  .fs-title { font-size: 3.37cqw; }
  .fs-small { font-size: 1.34cqw; }
  .fs-seal { font-size: 1.0cqw; }

  details.raw {
    max-width: 794px; margin: 0 auto; border: 1px solid var(--border);
    border-radius: 8px; background: var(--panel);
  }
  details.raw summary { cursor: pointer; padding: 12px 16px; color: var(--muted); font-size: 12px; }
  pre {
    margin: 0; padding: 14px 16px; border-top: 1px solid var(--border);
    white-space: pre-wrap; overflow-wrap: anywhere; max-height: 420px; overflow: auto;
    font-family: var(--vscode-editor-font-family, monospace); font-size: 11px;
  }
</style>
</head>
<body>
<div class="toolbar">
  <span class="hint">只读预览 · 按官方 210×140mm 版式还原 · PDF 为票面高清图像</span>
  <span class="status" id="exportStatus"></span>
  <button id="pickOfd" type="button">从 OFD 加载二维码</button>
  <button id="exportPdf" type="button">导出 PDF</button>
</div>

<div class="disclaimer">免责声明：本插件只做渲染展示，不会校验，一切渲染操作只在本地进行。</div>

<div id="errorBox" class="error hidden"></div>

<div class="sheet-wrap">
  <article id="invoiceSheet" class="invoice"></article>
</div>

<details class="raw">
  <summary>查看原始 XML</summary>
  <pre id="rawXml"></pre>
</details>

<script src="${scriptUri}" nonce="${nonce}"></script>
</body>
</html>`;
}
