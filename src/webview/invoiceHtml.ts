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
    --red: #b42a2a;
    --seal: #d4332c;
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

  /* 官方版式票样：210:140mm 横向，红细线，楷体 */
  .invoice {
    position: relative; width: 794px; height: 529px; margin: 0 auto;
    background: #fff; color: #1a1a1a; border: 1px solid var(--red);
    font-family: KaiTi, STKaiti, "楷体", SimSun, serif; font-size: 11px;
  }
  .inv-top { height: 86px; display: grid; grid-template-columns: 110px 1fr 230px; }
  .inv-qr {
    width: 63px; height: 63px; margin: 8px 0 0 12px;
    display: grid; grid-template-columns: repeat(21, 3px); grid-template-rows: repeat(21, 3px);
  }
  .inv-qr i { display: block; }
  .inv-qr i.on { background: #111; }
  .qr-note { font-size: 9px; color: #555; margin: 2px 0 0 12px; }
  .inv-titles { text-align: center; padding-top: 12px; }
  .inv-titles h1 {
    margin: 0; display: inline-block; font-size: 22px; font-weight: 700; color: var(--red);
    border-bottom: 2px solid var(--red); padding-bottom: 2px; letter-spacing: .04em;
  }
  .inv-sub { font-size: 10px; color: #777; margin-top: 4px; }
  .inv-meta { font-size: 11px; line-height: 1.8; padding: 12px 12px 0 0; text-align: right; }
  .inv-meta b { font-weight: 600; }
  .inv-body { height: calc(100% - 86px); border-top: 1px solid var(--red); display: flex; flex-direction: column; }
  .party-row { display: grid; grid-template-columns: 20px 1fr 20px 1fr; height: 64px; border-bottom: 1px solid var(--red); }
  .vlabel {
    writing-mode: vertical-rl; text-orientation: upright; color: var(--red);
    text-align: center; border-right: 1px solid var(--red);
    font-size: 10px; letter-spacing: 2px; padding: 4px 0;
  }
  .pinfo { padding: 5px 8px; border-right: 1px solid var(--red); line-height: 1.55; overflow: hidden; }
  .pinfo .sub { color: #444; }
  .pinfo b { font-weight: 600; }
  .grid-table { flex: 1; display: flex; flex-direction: column; min-height: 0; }
  .tr { display: grid; grid-template-columns: 2.2fr 1fr .5fr .5fr .9fr .9fr .9fr .9fr; border-bottom: 1px solid var(--red); }
  .tr > * { border-right: 1px solid var(--red); padding: 4px 5px; overflow: hidden; }
  .tr > *:last-child { border-right: none; }
  .tr.head { color: var(--red); height: 22px; }
  .tr.item { min-height: 24px; }
  .tr .code { display: block; font-size: 9px; color: #777; }
  .tr.spacer { flex: 1; border-bottom: 1px solid var(--red); }
  .tr.sum { height: 22px; }
  .tr.grand { height: 23px; grid-template-columns: 1.1fr 2fr .8fr 1.2fr; }
  .tr.grand .label { color: #444; }
  .tr.grand .money { color: var(--red); font-weight: 700; font-size: 13px; }
  .tr.remark { height: 76px; grid-template-columns: 20px 1fr; }
  .tr.signer { height: 22px; grid-template-columns: 1fr 1fr; }
  .tr.signer b { font-weight: 600; }
  .seal {
    position: absolute; left: 49%; top: 16px;
    width: 78px; height: 78px; border: 3px double var(--seal); border-radius: 50%;
    color: var(--seal); display: flex; flex-direction: column;
    align-items: center; justify-content: center; text-align: center;
    transform: rotate(-12deg); pointer-events: none; opacity: .92;
  }
  .seal .n { font-size: 9px; max-width: 76px; line-height: 1.25; overflow-wrap: anywhere; }
  .seal .t { font-size: 14px; font-weight: 700; margin-top: 4px; }
  .seal .s { font-size: 8px; margin-top: 3px; }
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
  <button id="exportPdf" type="button">导出 PDF</button>
</div>

<div id="errorBox" class="error hidden"></div>

<div class="sheet-wrap">
  <article id="invoiceSheet" class="invoice">
    <header class="inv-top">
      <div>
        <div class="inv-qr" id="invQr"></div>
        <div class="qr-note">查验码示意</div>
      </div>
      <div class="inv-titles">
        <h1 id="invoiceTitle">电子发票</h1>
        <div class="inv-sub">全面数字化的电子发票 · <span id="invoiceKind">—</span></div>
      </div>
      <div class="inv-meta">
        <div>发票号码：<b id="invoiceNumber">—</b></div>
        <div>开票日期：<b id="issueDate">—</b></div>
      </div>
    </header>

    <div class="inv-body">
      <div class="party-row">
        <div class="vlabel">购买方信息</div>
        <div class="pinfo">
          <div>名称：<b id="buyerName">—</b></div>
          <div>统一社会信用代码/纳税人识别号：<b id="buyerId">—</b></div>
          <div class="sub">地址电话：<b id="buyerAddrTel">—</b></div>
          <div class="sub">开户行及账号：<b id="buyerBankAccount">—</b></div>
        </div>
        <div class="vlabel">销售方信息</div>
        <div class="pinfo">
          <div>名称：<b id="sellerName">—</b></div>
          <div>统一社会信用代码/纳税人识别号：<b id="sellerId">—</b></div>
          <div class="sub">地址电话：<b id="sellerAddrTel">—</b></div>
          <div class="sub">开户行及账号：<b id="sellerBankAccount">—</b></div>
        </div>
      </div>

      <div class="grid-table">
        <div class="tr head">
          <span>项目名称</span><span>规格型号</span><span>单位</span><span>数量</span>
          <span>单价</span><span>金额</span><span>税率/征收率</span><span>税额</span>
        </div>
        <div id="itemsBody" class="items-area"></div>
        <div class="tr spacer"></div>
        <div class="tr sum">
          <span></span><span></span><span></span><span></span><span></span><span></span>
          <span id="totalWithoutTax">—</span><span id="totalTax">—</span>
        </div>
        <div class="tr grand">
          <span class="label">价税合计（大写）</span>
          <span id="amountChinese">—</span>
          <span class="label">（小写）</span>
          <span class="money" id="totalIncluded">—</span>
        </div>
        <div class="tr remark">
          <span class="vlabel">备注</span>
          <span id="remark">—</span>
        </div>
        <div class="tr signer">
          <span>开票人：<b id="drawer">—</b></span>
          <span>签名时间：<b id="signatureTime">—</b></span>
        </div>
      </div>
    </div>

    <div class="seal" id="seal">
      <span class="n" id="sealName">—</span>
      <span class="t">电子签章</span>
      <span class="s">示意 · 非真实签章</span>
    </div>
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
