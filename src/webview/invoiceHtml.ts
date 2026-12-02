import * as vscode from 'vscode';

/**
 * 生成 Webview 的 HTML。XML 内容不作为字符串拼进 HTML，
 * 而是由 Provider 在运行时通过 postMessage 传入（见 invoiceEditorProvider.ts）。
 */
export function getInvoiceHtml(webview: vscode.Webview, nonce: string): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<title>数电票 XML 预览</title>
<style nonce="${nonce}">
  :root {
    --fg: var(--vscode-editor-foreground);
    --muted: var(--vscode-descriptionForeground, #888);
    --bg: var(--vscode-editor-background);
    --panel: var(--vscode-editorWidget-background, var(--vscode-editor-background));
    --border: var(--vscode-panel-border, rgba(128,128,128,0.35));
    --accent: var(--vscode-textLink-foreground, #3794ff);
    --input: var(--vscode-input-background, transparent);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 20px 24px 40px;
    color: var(--fg); background: var(--bg);
    font-family: var(--vscode-font-family);
    font-size: var(--vscode-font-size, 13px);
    line-height: 1.5;
  }
  .wrap { max-width: 1080px; margin: 0 auto; }
  .topbar { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 20px; }
  .eyebrow { color: var(--muted); font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
  h1 { font-size: 20px; font-weight: 650; margin: 4px 0 0; }
  .badge {
    display: inline-block; padding: 4px 12px; border-radius: 999px;
    border: 1px solid var(--accent); color: var(--accent);
    background: var(--input); white-space: nowrap; font-size: 12px;
  }
  .card {
    border: 1px solid var(--border); border-radius: 8px;
    background: var(--panel); padding: 16px 18px; margin-bottom: 16px;
  }
  .card h2 {
    font-size: 12px; text-transform: uppercase; letter-spacing: .08em;
    color: var(--muted); font-weight: 600; margin: 0 0 14px;
  }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px 20px; }
  .field { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .field span { color: var(--muted); font-size: 11px; }
  .field strong { font-weight: 600; overflow-wrap: anywhere; }
  .parties { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px; }
  .parties h2 { grid-column: 1 / -1; margin-bottom: 0; }
  .party { border-left: 2px solid var(--accent); padding-left: 14px; }
  .party h3 { margin: 0 0 10px; font-size: 14px; font-weight: 650; }
  .totals { display: grid; grid-template-columns: repeat(3, minmax(140px, 1fr)); gap: 16px; }
  .totals > div { display: flex; flex-direction: column; gap: 4px; }
  .totals span { color: var(--muted); font-size: 11px; }
  .totals strong { font-size: 18px; font-variant-numeric: tabular-nums; }
  .totals .grand strong { color: var(--accent); }
  .chinese { margin-top: 12px; color: var(--muted); font-size: 12px; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--border); font-size: 12px; vertical-align: top; }
  th { color: var(--muted); font-weight: 600; white-space: nowrap; }
  td:first-child { min-width: 180px; }
  .empty { color: var(--muted); text-align: center; }
  details.card { padding: 0; }
  details.card summary { cursor: pointer; padding: 14px 18px; color: var(--muted); font-size: 12px; }
  pre {
    margin: 0; padding: 14px 18px; border-top: 1px solid var(--border);
    white-space: pre-wrap; overflow-wrap: anywhere; max-height: 420px; overflow: auto;
    font-family: var(--vscode-editor-font-family, monospace); font-size: 11px;
  }
  .error {
    border: 1px solid var(--vscode-inputValidation-errorBorder, #be1100);
    background: var(--vscode-inputValidation-errorBackground, rgba(190,17,0,.1));
    padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; overflow-wrap: anywhere;
  }
  .hidden { display: none; }
</style>
</head>
<body>
<div class="wrap">
  <header class="topbar">
    <div>
      <div class="eyebrow">数电票 · XML 预览</div>
      <h1 id="invoiceTitle">正在读取发票…</h1>
    </div>
    <span class="badge" id="typeBadge">—</span>
  </header>

  <div id="errorBox" class="error hidden"></div>

  <section class="card">
    <h2>基本信息</h2>
    <div class="grid">
      <div class="field"><span>发票号码</span><strong id="invoiceNumber">—</strong></div>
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
      <h3>销售方</h3>
      <div class="grid">
        <div class="field"><span>名称</span><strong id="sellerName">—</strong></div>
        <div class="field"><span>纳税人识别号</span><strong id="sellerId">—</strong></div>
        <div class="field"><span>地址</span><strong id="sellerAddr">—</strong></div>
        <div class="field"><span>电话</span><strong id="sellerTel">—</strong></div>
        <div class="field"><span>开户行</span><strong id="sellerBank">—</strong></div>
        <div class="field"><span>账号</span><strong id="sellerAccount">—</strong></div>
      </div>
    </div>
    <div class="party">
      <h3>购买方</h3>
      <div class="grid">
        <div class="field"><span>名称</span><strong id="buyerName">—</strong></div>
        <div class="field"><span>纳税人识别号</span><strong id="buyerId">—</strong></div>
        <div class="field"><span>地址</span><strong id="buyerAddr">—</strong></div>
        <div class="field"><span>电话</span><strong id="buyerTel">—</strong></div>
        <div class="field"><span>开户行</span><strong id="buyerBank">—</strong></div>
        <div class="field"><span>账号</span><strong id="buyerAccount">—</strong></div>
      </div>
    </div>
  </section>

  <section class="card">
    <h2>金额合计</h2>
    <div class="totals">
      <div><span>不含税金额</span><strong id="totalWithoutTax">—</strong></div>
      <div><span>税额</span><strong id="totalTax">—</strong></div>
      <div class="grand"><span>价税合计</span><strong id="totalIncluded">—</strong></div>
    </div>
    <div class="chinese">大写：<span id="amountChinese">—</span></div>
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
    <div class="grid">
      <div class="field"><span>主管税务机关</span><strong id="taxBureau">—</strong></div>
      <div class="field"><span>请求开票时间</span><strong id="requestTime">—</strong></div>
      <div class="field"><span>签名时间</span><strong id="signatureTime">—</strong></div>
      <div class="field"><span>签名算法</span><strong id="signatureAlgorithm">—</strong></div>
      <div class="field"><span>签名值（截断显示）</span><strong id="signatureValue">—</strong></div>
    </div>
  </section>

  <details class="card">
    <summary>查看原始 XML</summary>
    <pre id="rawXml"></pre>
  </details>
</div>

<script nonce="${nonce}">
(function () {
  var api = acquireVsCodeApi();
  var NONE = '—';
  function byId(id) { return document.getElementById(id); }
  function put(id, value) {
    var el = byId(id);
    if (el) { el.textContent = (value === undefined || value === null || value === '') ? NONE : value; }
  }
  function first(tag, root) {
    var scope = root || document;
    return scope.getElementsByTagName(tag)[0] || scope.getElementsByTagNameNS('*', tag)[0] || null;
  }
  function all(tag, root) {
    var scope = root || document;
    var found = scope.getElementsByTagName(tag);
    if (found.length) { return Array.prototype.slice.call(found); }
    var ns = scope.getElementsByTagNameNS('*', tag);
    if (ns.length) { return Array.prototype.slice.call(ns); }
    return Array.prototype.filter.call(scope.getElementsByTagName('*'), function (el) { return el.localName === tag; });
  }
  function text(tag, root) {
    var el = first(tag, root);
    return el && el.textContent ? el.textContent.trim() : NONE;
  }
  function labelName(tag, root) {
    var holder = first(tag, root);
    return holder ? text('LabelName', holder) : NONE;
  }
  function money(raw) {
    var value = String(raw);
    if (!value || value === NONE) { return NONE; }
    var n = Number(value);
    if (!isFinite(n)) { return value; }
    return '¥' + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function percent(raw) {
    var value = String(raw);
    if (!value || value === NONE) { return NONE; }
    var n = Number(value);
    if (!isFinite(n)) { return value; }
    return (n * 100).toFixed(2).replace(/\\.00$/, '') + '%';
  }
  function addCell(row, value) {
    var td = document.createElement('td');
    td.textContent = (value === undefined || value === null || value === '') ? NONE : value;
    row.appendChild(td);
  }
  function clear(node) {
    while (node.firstChild) { node.removeChild(node.firstChild); }
  }

  function render(xml) {
    var source = typeof xml === 'string' ? xml : '';
    byId('errorBox').classList.add('hidden');
    byId('rawXml').textContent = source.length > 50000 ? source.substring(0, 50000) + '\\n…（已截断）' : source;

    var doc = new DOMParser().parseFromString(source, 'application/xml');
    var parseError = doc.getElementsByTagName('parsererror')[0];
    if (parseError || !doc.documentElement) {
      byId('errorBox').textContent = 'XML 解析失败：' + (parseError ? parseError.textContent.substring(0, 300) : '空文档');
      byId('errorBox').classList.remove('hidden');
      return;
    }
    if (doc.documentElement.localName !== 'EInvoice') {
      byId('errorBox').textContent = '该 XML 不是数电票（EInvoice）文档，仅展示原始内容。';
      byId('errorBox').classList.remove('hidden');
      return;
    }

    var root = doc.documentElement;
    var header = first('Header', root);
    var data = first('EInvoiceData', root);
    var taxInfo = first('TaxSupervisionInfo', root);
    var signature = first('TaxBureauSignature', root);
    var basic = first('BasicInformation', data);
    var seller = first('SellerInformation', data);
    var buyer = first('BuyerInformation', data);

    var eiid = text('EIid', header);
    var number = text('InvoiceNumber', taxInfo);
    put('invoiceTitle', '发票号码 ' + (number !== NONE ? number : eiid));
    var kind = labelName('GeneralOrSpecialVAT', header);
    put('typeBadge', kind);
    put('invoiceNumber', number !== NONE ? number : eiid);
    put('issueDate', text('IssueTime', taxInfo));
    put('invoiceKind', kind);
    put('taxpayerType', labelName('TaxpayerType', header));
    put('issueMethod', text('LabelName', first('UndefinedLabel', header)));
    put('drawer', text('Drawer', basic));

    put('sellerName', text('SellerName', seller));
    put('sellerId', text('SellerIdNum', seller));
    put('sellerAddr', text('SellerAddr', seller));
    put('sellerTel', text('SellerTelNum', seller));
    put('sellerBank', text('SellerBankName', seller));
    put('sellerAccount', text('SellerBankAccNum', seller));
    put('buyerName', text('BuyerName', buyer));
    put('buyerId', text('BuyerIdNum', buyer));
    put('buyerAddr', text('BuyerAddr', buyer));
    put('buyerTel', text('BuyerTelNum', buyer));
    put('buyerBank', text('BuyerBankName', buyer));
    put('buyerAccount', text('BuyerBankAccNum', buyer));

    put('totalWithoutTax', money(text('TotalAmWithoutTax', basic)));
    put('totalTax', money(text('TotalTaxAm', basic)));
    put('totalIncluded', money(text('TotalTax-includedAmount', basic)));
    put('amountChinese', text('TotalTax-includedAmountInChinese', basic));

    var tbody = byId('itemsBody');
    clear(tbody);
    var items = all('IssuItemInformation', data);
    if (!items.length) {
      var emptyRow = document.createElement('tr');
      var emptyCell = document.createElement('td');
      emptyCell.colSpan = 8;
      emptyCell.className = 'empty';
      emptyCell.textContent = '暂无明细';
      emptyRow.appendChild(emptyCell);
      tbody.appendChild(emptyRow);
    }
    items.forEach(function (item) {
      var row = document.createElement('tr');
      addCell(row, text('ItemName', item));
      addCell(row, text('MeaUnits', item));
      addCell(row, text('Quantity', item));
      addCell(row, money(text('UnPrice', item)));
      addCell(row, money(text('Amount', item)));
      addCell(row, percent(text('TaxRate', item)));
      addCell(row, money(text('ComTaxAm', item)));
      addCell(row, money(text('TotaltaxIncludedAmount', item)));
      tbody.appendChild(row);
    });

    put('taxBureau', text('TaxBureauName', taxInfo));
    put('requestTime', text('RequestTime', basic));
    put('signatureTime', text('SignatureTime', signature));
    put('signatureAlgorithm', text('SignatureAlgorithm', signature));
    var sig = text('SignatureValue', signature);
    put('signatureValue', sig === NONE ? NONE : sig.substring(0, 32) + '…');
  }

  window.addEventListener('message', function (event) {
    var message = event.data;
    if (message && message.type === 'update') { render(message.xml); }
  });

  api.postMessage({ type: 'ready' });
})();
</script>
</body>
</html>`;
}
