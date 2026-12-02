import * as vscode from 'vscode';

/**
 * 生成 Webview 的 HTML 外壳。票样元素由 invoiceWebview.ts 按官方版式
 * 以百分比坐标绝对定位生成，数据通过 postMessage 传入。
 * 提供两种展示样式：官方票面 / 字段明细卡片（首次提交版本），可切换。
 */
export function getInvoiceHtml(
  webview: vscode.Webview,
  scriptUri: vscode.Uri,
  nonce: string,
  showMockInvoice: boolean
): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob: ${webview.cspSource}; style-src 'nonce-${nonce}' 'unsafe-inline' ${webview.cspSource}; script-src 'nonce-${nonce}' ${webview.cspSource}; font-src data: ${webview.cspSource};">
<title>xml格式数电发票预览插件</title>
<style nonce="${nonce}">
  :root {
    --fg: var(--vscode-editor-foreground);
    --muted: var(--vscode-descriptionForeground, #888);
    --bg: var(--vscode-editor-background);
    --panel: var(--vscode-editorWidget-background, var(--vscode-editor-background));
    --border: var(--vscode-panel-border, rgba(128,128,128,0.35));
    --accent: var(--vscode-textLink-foreground, #3794ff);
    --input: var(--vscode-input-background, transparent);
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
    display: flex; align-items: stretch; gap: 12px;
    padding: 8px 0 12px; margin-bottom: 4px;
    background: var(--bg);
  }
  .toolbar button {
    flex: 0 0 140px; width: 140px; align-self: stretch;
    display: flex; align-items: center; justify-content: center;
    white-space: nowrap;
    background: var(--vscode-button-background, #0e639c);
    color: var(--vscode-button-foreground, #fff);
    border: none; border-radius: 4px; padding: 6px 12px; cursor: pointer;
    font-family: inherit; font-size: 12px; line-height: 1.4;
  }
  .toolbar button:hover { background: var(--vscode-button-hoverBackground, #1177bb); }
  .notice {
    flex: 1 1 auto;
    border: 1px solid var(--vscode-inputValidation-warningBorder, #b8952a);
    background: var(--vscode-inputValidation-warningBackground, rgba(184,149,42,.12));
    color: var(--vscode-inputValidation-warningForeground, var(--fg));
    border-radius: 6px; padding: 6px 12px; font-size: 12px; line-height: 1.5;
  }
  .notice strong { color: var(--vscode-inputValidation-errorForeground, var(--red)); }
  .setting-hint { display: block; margin-top: 2px; color: var(--muted); font-size: 11px; }
  .error {
    border: 1px solid var(--vscode-inputValidation-errorBorder, #be1100);
    background: var(--vscode-inputValidation-errorBackground, rgba(190,17,0,.1));
    padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; overflow-wrap: anywhere;
  }
  .hidden { display: none; }

  /* 所有内容共用同一宽度容器，全屏下也保持一致 */
  .page { max-width: 1200px; margin: 0 auto; }
  .topbar-wrap, .view-area { width: 100%; }
  .topbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin: 0 0 12px; }

  /* ── 样式一：官方票面 210:140 比例，坐标按官方 mm 折算为票宽百分比 ── */
  .sheet-wrap {
    overflow: hidden; padding-bottom: 20px;
    max-height: 1400px; opacity: 1;
    transition: max-height .32s ease, opacity .24s ease;
  }
  .sheet-wrap.collapsed { max-height: 0; opacity: 0; padding-bottom: 0; }
  .invoice {
    position: relative; width: 100%; height: auto; aspect-ratio: 210 / 140;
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

  /* ── 字段明细卡片 ── */
  .wrap { width: 100%; }
  .topbar h1 { font-size: 20px; font-weight: 650; margin: 0; }
  .badge {
    display: inline-block; padding: 4px 12px; border-radius: 999px;
    border: 1px solid var(--accent); color: var(--accent);
    background: var(--input); white-space: nowrap; font-size: 12px;
  }
  .card {
    border: 1px solid var(--border); border-radius: 8px;
    background: var(--panel); padding: 18px 22px; margin-bottom: 16px;
  }
  .card h2 {
    font-size: 12px; text-transform: uppercase; letter-spacing: .08em;
    color: var(--muted); font-weight: 600; margin: 0 0 16px;
  }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px 20px; }
  /* 基本信息：列宽按字段内容自适应，字段之间的空隙平分 */
  .basic-grid { grid-template-columns: repeat(6, max-content); justify-content: space-between; gap: 18px 20px; }
  /* 签章区四个字段一行，同样按内容定宽、空隙平分 */
  .signature-grid { display: grid; grid-template-columns: repeat(4, max-content); justify-content: space-between; gap: 14px 20px; }
  .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .field span { color: var(--muted); font-size: 11px; }
  .field strong { font-weight: 600; overflow-wrap: anywhere; }
  /* 签名值默认折叠，展开后可点击复制 */
  .signature-more { margin-top: 14px; }
  .signature-more > summary {
    cursor: pointer; color: var(--muted); font-size: 11px;
    list-style: none; user-select: none; display: inline-block;
  }
  .signature-more > summary::-webkit-details-marker { display: none; }
  .signature-more > .signature-value { margin-top: 10px; }
  .signature-value {
    font-family: var(--vscode-editor-font-family, monospace); font-size: 11px;
    line-height: 1.6; word-break: break-all; overflow-wrap: anywhere;
  }
  /* 购销双方固定两列平分，避免 auto-fit 被跨列标题挤到左侧 */
  .parties { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
  .parties h2 { grid-column: 1 / -1; margin-bottom: 0; }
  @media (max-width: 760px) {
    .basic-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); justify-content: normal; }
    .signature-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); justify-content: normal; }
    .parties { grid-template-columns: minmax(0, 1fr); }
  }
  .party { border-left: 2px solid var(--accent); padding-left: 14px; }
  .party h3 { margin: 0 0 10px; font-size: 14px; font-weight: 650; }
  .party-more { margin-top: 10px; }
  .party-more > summary {
    cursor: pointer; color: var(--muted); font-size: 11px;
    list-style: none; user-select: none; display: inline-block;
  }
  .party-more > summary::-webkit-details-marker { display: none; }
  .party-more > summary::before { content: '▸ '; }
  .party-more[open] > summary::before { content: '▾ '; }
  .party-more > .grid { margin-top: 10px; }
  .totals { display: grid; grid-template-columns: repeat(3, minmax(140px, 1fr)); gap: 16px; }
  .totals > div { display: flex; flex-direction: column; gap: 4px; }
  .totals > div > span { color: var(--muted); font-size: 11px; }
  .totals strong { font-size: 18px; font-variant-numeric: tabular-nums; }
  /* 金额数字放在 strong 内的 span 里，勿被上面的标签规则压成 11px */
  .totals strong .copyable { color: inherit; font-size: inherit; }
  .totals .grand strong { color: var(--accent); }
  .copyable {
    cursor: pointer; width: fit-content;
    border-bottom: 1px dashed var(--muted);
  }
  .copyable:hover { color: var(--accent); border-bottom-color: var(--accent); }
  .copy-toast {
    position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
    background: var(--vscode-button-background, #0e639c);
    color: var(--vscode-button-foreground, #fff);
    padding: 6px 14px; border-radius: 6px; font-size: 12px; z-index: 10;
  }
  .chinese { margin-top: 12px; color: var(--muted); font-size: 12px; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--border); font-size: 12px; vertical-align: top; }
  th { color: var(--muted); font-weight: 600; white-space: nowrap; }
  td:first-child { min-width: 180px; }
  .empty { color: var(--muted); text-align: center; }

</style>
</head>
<body data-show-mock="${showMockInvoice ? 'true' : 'false'}">
<div class="page">
<div class="topbar-wrap">
<header class="topbar">
  <h1>xml格式数电发票预览插件</h1>
  <span class="badge" id="typeBadge">—</span>
</header>
</div>

<div class="toolbar">
  <div class="notice">
    <strong>仅供展示核对，不能作为报销或记账凭证。</strong>
    二维码为依据 XML 内容推断生成，校验位统一填充 <code>FFFF</code>，
    并非税务部门签发的查验码，扫描或在线验证可能失败。
    点击右侧按钮即视为您已知晓上述说明。
    <span class="setting-hint">如需默认展开模拟发票样式，可在设置中把 <code>invoiceViewer.showMockInvoiceByDefault</code> 改为 true。</span>
  </div>
  <button id="showMock" type="button">查看模拟发票样式</button>
</div>

<div id="errorBox" class="error hidden"></div>

<div class="view-area">
<!-- 模拟发票样式：默认收起，点击免责声明里的按钮展开 -->
<div id="invoiceView" class="sheet-wrap collapsed">
  <article id="invoiceSheet" class="invoice"></article>
</div>

<!-- 字段明细卡片：常显 -->
<div id="detailView" class="wrap">
  <section class="card">
    <h2>基本信息</h2>
    <div class="grid basic-grid">
      <div class="field"><span>发票号码</span><strong id="invoiceNumber" class="copyable" title="点击复制">—</strong></div>
      <div class="field"><span>开票日期</span><strong id="issueDate">—</strong></div>
      <div class="field"><span>发票种类</span><strong id="invoiceKind">—</strong></div>
      <div class="field"><span>纳税人类型</span><strong id="taxpayerType">—</strong></div>
      <div class="field"><span>开具方式</span><strong id="issueMethod">—</strong></div>
      <div class="field"><span>开票人</span><strong id="drawer">—</strong></div>
    </div>
  </section>

  <section class="card parties">
    <h2>购销双方</h2>
    <div class="party">
      <h3>购买方</h3>
      <div class="grid">
        <div class="field"><span>名称</span><strong id="buyerName" class="copyable" title="点击复制">—</strong></div>
        <div class="field"><span>纳税人识别号</span><strong id="buyerId" class="copyable" title="点击复制">—</strong></div>
      </div>
      <details class="party-more">
        <summary>地址、电话、开户行及账号</summary>
        <div class="grid">
          <div class="field"><span>地址</span><strong id="buyerAddr">—</strong></div>
          <div class="field"><span>电话</span><strong id="buyerTel">—</strong></div>
          <div class="field"><span>开户行</span><strong id="buyerBank">—</strong></div>
          <div class="field"><span>账号</span><strong id="buyerAccount">—</strong></div>
        </div>
      </details>
    </div>
    <div class="party">
      <h3>销售方</h3>
      <div class="grid">
        <div class="field"><span>名称</span><strong id="sellerName" class="copyable" title="点击复制">—</strong></div>
        <div class="field"><span>纳税人识别号</span><strong id="sellerId" class="copyable" title="点击复制">—</strong></div>
      </div>
      <details class="party-more">
        <summary>地址、电话、开户行及账号</summary>
        <div class="grid">
          <div class="field"><span>地址</span><strong id="sellerAddr">—</strong></div>
          <div class="field"><span>电话</span><strong id="sellerTel">—</strong></div>
          <div class="field"><span>开户行</span><strong id="sellerBank">—</strong></div>
          <div class="field"><span>账号</span><strong id="sellerAccount">—</strong></div>
        </div>
      </details>
    </div>
  </section>

  <section class="card">
    <h2>金额合计</h2>
    <div class="totals">
      <div><span>不含税金额</span><strong>¥<span id="totalWithoutTax" class="copyable" title="点击复制">—</span></strong></div>
      <div><span>税额</span><strong>¥<span id="totalTax" class="copyable" title="点击复制">—</span></strong></div>
      <div class="grand"><span>价税合计</span><strong>¥<span id="totalIncluded" class="copyable" title="点击复制">—</span></strong></div>
    </div>
    <div class="chinese">大写：<span id="amountChinese" class="copyable" title="点击复制">—</span></div>
  </section>

  <section class="card">
    <h2>项目明细</h2>
    <table>
      <thead>
        <tr><th>项目名称</th><th>单位</th><th>数量</th><th>单价</th><th>金额</th><th>税率</th><th>税额</th><th>价税合计</th></tr>
      </thead>
      <tbody id="itemsBody"></tbody>
    </table>
  </section>

  <section class="card">
    <h2>签章与监管</h2>
    <div class="signature-grid">
      <div class="field"><span>主管税务机关</span><strong id="taxBureau">—</strong></div>
      <div class="field"><span>请求开票时间</span><strong id="requestTime">—</strong></div>
      <div class="field"><span>签名时间</span><strong id="signatureTime">—</strong></div>
      <div class="field"><span>签名算法</span><strong id="signatureAlgorithm">—</strong></div>
    </div>
    <details class="signature-more">
      <summary>签名值（点击展开）</summary>
      <div id="signatureValue" class="signature-value copyable" title="点击复制">—</div>
    </details>
  </section>
</div>
</div>
</div>

<div id="copyToast" class="copy-toast hidden">已复制</div>

<script src="${scriptUri}" nonce="${nonce}"></script>
</body>
</html>`;
}
