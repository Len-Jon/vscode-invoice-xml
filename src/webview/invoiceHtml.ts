import * as vscode from 'vscode';

/**
 * 生成 Webview 的 HTML 外壳。发票数据通过 postMessage 传入，
 * 渲染与 PDF 导出逻辑在 dist/webview/invoiceWebview.js 中。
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
  .error {
    border: 1px solid var(--vscode-inputValidation-errorBorder, #be1100);
    background: var(--vscode-inputValidation-errorBackground, rgba(190,17,0,.1));
    padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; overflow-wrap: anywhere;
  }
  .hidden { display: none; }
  .sheet-wrap { overflow-x: auto; padding-bottom: 20px; }
  .sheet {
    width: 794px; min-height: 1123px; margin: 0 auto;
    background: #fff; color: #1b1b1b;
    padding: 34px 40px 28px;
    border: 1px solid #b9b9b9;
    font-family: "PingFang SC", "Microsoft YaHei", "SimSun", sans-serif;
  }
  .sheet-top {
    display: grid; grid-template-columns: 118px 1fr 260px;
    align-items: center; gap: 10px;
    border-bottom: 2px solid #9c1c1c; padding-bottom: 12px;
  }
  .brand { color: #9c1c1c; font-size: 12px; letter-spacing: .14em; line-height: 1.6; }
  .sheet h1 { margin: 0; font-size: 23px; font-weight: 700; color: #9c1c1c; text-align: center; letter-spacing: .04em; }
  .subtitle { text-align: center; font-size: 11px; color: #777; margin-top: 4px; }
  .meta { font-size: 12px; line-height: 1.9; text-align: right; }
  .meta strong { font-variant-numeric: tabular-nums; }
  .parties { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #6f6f6f; margin-top: 14px; }
  .party-box { padding: 10px 12px; min-width: 0; }
  .party-box + .party-box { border-left: 1px solid #6f6f6f; }
  .party-label { color: #9c1c1c; font-size: 12px; font-weight: 700; margin-bottom: 6px; }
  .party-row { display: flex; gap: 8px; font-size: 12px; margin: 3px 0; }
  .party-row span { color: #666; min-width: 76px; flex: none; }
  .party-row b { font-weight: 600; overflow-wrap: anywhere; }
  table.items { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 12px; }
  table.items th, table.items td { border: 1px solid #6f6f6f; padding: 7px 6px; text-align: left; vertical-align: top; }
  table.items th { background: #f7f3f3; color: #7a1f1f; font-weight: 700; white-space: nowrap; }
  table.items td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .code { display: block; color: #888; font-size: 10px; margin-top: 3px; }
  .totals {
    display: flex; justify-content: flex-end; gap: 28px;
    border: 1px solid #6f6f6f; border-top: none; padding: 8px 12px; font-size: 12px;
  }
  .totals b { font-variant-numeric: tabular-nums; }
  .grand {
    display: flex; align-items: baseline; gap: 10px;
    border: 1px solid #6f6f6f; border-top: none; padding: 10px 12px; font-size: 13px;
  }
  .grand .label { color: #555; white-space: nowrap; }
  .grand .cn { flex: 1; font-weight: 600; overflow-wrap: anywhere; }
  .grand .money { color: #9c1c1c; font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .footer { position: relative; margin-top: 20px; min-height: 165px; font-size: 12px; line-height: 1.9; }
  .footer-row { display: flex; gap: 26px; flex-wrap: wrap; }
  .footer b { font-weight: 600; }
  .remark { color: #444; }
  .seal {
    position: absolute; right: 12px; bottom: 4px;
    width: 132px; height: 132px; border: 3px double rgba(160, 28, 28, .72); border-radius: 50%;
    color: rgba(160, 28, 28, .85); text-align: center;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    transform: rotate(-14deg); font-size: 12px; pointer-events: none;
  }
  .seal .seal-name { font-size: 11px; max-width: 110px; line-height: 1.3; overflow-wrap: anywhere; }
  .seal .seal-text { font-size: 16px; font-weight: 700; margin-top: 6px; letter-spacing: .1em; }
  .seal .seal-note { font-size: 9px; margin-top: 4px; }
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
  <span class="hint">只读预览 · 数据来自 XML · PDF 为票面高清图像</span>
  <span class="status" id="exportStatus"></span>
  <button id="exportPdf" type="button">导出 PDF</button>
</div>

<div id="errorBox" class="error hidden"></div>

<div class="sheet-wrap">
  <article id="invoiceSheet" class="sheet">
    <header class="sheet-top">
      <div class="brand">数 电 票<br>电子发票</div>
      <div>
        <h1 id="invoiceTitle">电子发票</h1>
        <div class="subtitle">全面数字化的电子发票</div>
      </div>
      <div class="meta">
        <div>发票号码：<strong id="invoiceNumber">—</strong></div>
        <div>开票日期：<strong id="issueDate">—</strong></div>
        <div>发票种类：<strong id="invoiceKind">—</strong></div>
      </div>
    </header>

    <section class="parties">
      <div class="party-box">
        <div class="party-label">购买方</div>
        <div class="party-row"><span>名称</span><b id="buyerName">—</b></div>
        <div class="party-row"><span>纳税人识别号</span><b id="buyerId">—</b></div>
        <div class="party-row"><span>地址电话</span><b id="buyerAddrTel">—</b></div>
        <div class="party-row"><span>开户行及账号</span><b id="buyerBankAccount">—</b></div>
      </div>
      <div class="party-box">
        <div class="party-label">销售方</div>
        <div class="party-row"><span>名称</span><b id="sellerName">—</b></div>
        <div class="party-row"><span>纳税人识别号</span><b id="sellerId">—</b></div>
        <div class="party-row"><span>地址电话</span><b id="sellerAddrTel">—</b></div>
        <div class="party-row"><span>开户行及账号</span><b id="sellerBankAccount">—</b></div>
      </div>
    </section>

    <table class="items">
      <thead>
        <tr>
          <th>项目名称</th><th>单位</th><th>数量</th><th>单价</th>
          <th>金额</th><th>税率</th><th>税额</th><th>价税合计</th>
        </tr>
      </thead>
      <tbody id="itemsBody"></tbody>
    </table>

    <div class="totals">
      <div>合计金额：<b id="totalWithoutTax">—</b></div>
      <div>合计税额：<b id="totalTax">—</b></div>
    </div>
    <div class="grand">
      <span class="label">价税合计（大写）</span>
      <span class="cn" id="amountChinese">—</span>
      <span class="label">（小写）</span>
      <span class="money" id="totalIncluded">—</span>
    </div>

    <footer class="footer">
      <div class="remark">备注：<span id="remark">—</span></div>
      <div class="footer-row">
        <span>开票人：<b id="drawer">—</b></span>
        <span>复核人：<b id="reviewer">—</b></span>
        <span>收款人：<b id="payee">—</b></span>
        <span>纳税人类型：<b id="taxpayerType">—</b></span>
      </div>
      <div>主管税务机关：<span id="taxBureau">—</span></div>
      <div>签名时间：<span id="signatureTime">—</span> · 签名算法：<span id="signatureAlgorithm">—</span></div>
      <div class="seal" id="seal">
        <span class="seal-name" id="sealName">—</span>
        <span class="seal-text">电子签章</span>
        <span class="seal-note">示意 · 非真实签章</span>
      </div>
    </footer>
  </article>
</div>

<details class="raw">
  <summary>查看原始 XML</summary>
  <pre id="rawXml"></pre>
</details>

<script src="${scriptUri}" nonce="${nonce}"></script>
</body>
</html>`;
}
