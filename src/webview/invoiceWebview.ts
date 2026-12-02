import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

interface InvoiceMessage {
  type?: string;
  xml?: string;
  fileName?: string;
}

const api = acquireVsCodeApi();
const NONE = '—';

function byId(id: string): HTMLElement | null {
  return document.getElementById(id);
}

function put(id: string, value: string): void {
  const el = byId(id);
  if (el) {
    el.textContent = value && value !== NONE ? value : NONE;
  }
}

function setStatus(text: string): void {
  const el = byId('exportStatus');
  if (el) {
    el.textContent = text;
  }
}

function first(tag: string, root: Element | Document | null): Element | null {
  const scope = root || document;
  return (
    scope.getElementsByTagName(tag)[0] ||
    scope.getElementsByTagNameNS('*', tag)[0] ||
    null
  );
}

function all(tag: string, root: Element | Document | null): Element[] {
  const scope = root || document;
  const found = scope.getElementsByTagName(tag);
  if (found.length) {
    return Array.from(found);
  }
  const ns = scope.getElementsByTagNameNS('*', tag);
  if (ns.length) {
    return Array.from(ns);
  }
  return Array.from(scope.getElementsByTagName('*')).filter(
    (el) => el.localName === tag
  );
}

function text(tag: string, root: Element | Document | null): string {
  const el = first(tag, root);
  return el && el.textContent ? el.textContent.trim() : NONE;
}

function labelName(tag: string, root: Element | Document | null): string {
  const holder = first(tag, root);
  return holder ? text('LabelName', holder) : NONE;
}

function joinFields(...values: string[]): string {
  const parts = values.filter((v) => v && v !== NONE);
  return parts.length ? parts.join(' ') : NONE;
}

function money(raw: string): string {
  if (!raw || raw === NONE) {
    return NONE;
  }
  const n = Number(raw);
  if (!isFinite(n)) {
    return raw;
  }
  return (
    '¥' +
    n.toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  );
}

function percent(raw: string): string {
  if (!raw || raw === NONE) {
    return NONE;
  }
  const n = Number(raw);
  if (!isFinite(n)) {
    return raw;
  }
  return (n * 100).toFixed(2).replace(/\.00$/, '') + '%';
}

function addCell(row: HTMLElement, value: string, className?: string): void {
  const cell = document.createElement('span');
  cell.textContent = value && value !== '' ? value : NONE;
  if (className) {
    cell.className = className;
  }
  row.appendChild(cell);
}

/** 按发票号码生成一个确定性的方格图案，仅作查验码示意，不承载真实数据。 */
function renderQr(seed: string): void {
  const holder = byId('invQr');
  if (!holder) {
    return;
  }
  clear(holder);
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const finder = (col: number, row: number): number | null => {
    const inBox = (c0: number, r0: number): number | null => {
      if (col < c0 || col > c0 + 6 || row < r0 || row > r0 + 6) {
        return null;
      }
      const dx = Math.abs(col - (c0 + 3));
      const dy = Math.abs(row - (r0 + 3));
      return dx === 3 || dy === 3 || dx <= 1 || dy <= 1 ? 1 : 0;
    };
    return inBox(0, 0) ?? inBox(14, 0) ?? inBox(0, 14);
  };
  for (let row = 0; row < 21; row++) {
    for (let col = 0; col < 21; col++) {
      const cell = document.createElement('i');
      hash = (Math.imul(hash, 1103515245) + 12345) & 0x7fffffff;
      const pattern = finder(col, row);
      const on = pattern === null ? (hash >> 8) % 100 < 45 : pattern === 1;
      if (on) {
        cell.className = 'on';
      }
      holder.appendChild(cell);
    }
  }
}

function clear(node: Element): void {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function render(xml: string): void {
  const source = typeof xml === 'string' ? xml : '';
  const errorBox = byId('errorBox');
  if (errorBox) {
    errorBox.classList.add('hidden');
  }
  byId('rawXml')!.textContent =
    source.length > 50000
      ? source.substring(0, 50000) + '\n…（已截断）'
      : source;

  const doc = new DOMParser().parseFromString(source, 'application/xml');
  const parseError = doc.getElementsByTagName('parsererror')[0];
  if (parseError || !doc.documentElement) {
    if (errorBox) {
      errorBox.textContent =
        'XML 解析失败：' +
        (parseError ? parseError.textContent.substring(0, 300) : '空文档');
      errorBox.classList.remove('hidden');
    }
    return;
  }
  if (doc.documentElement.localName !== 'EInvoice') {
    if (errorBox) {
      errorBox.textContent = '该 XML 不是数电票（EInvoice）文档，仅展示原始内容。';
      errorBox.classList.remove('hidden');
    }
    return;
  }

  const root = doc.documentElement;
  const header = first('Header', root);
  const data = first('EInvoiceData', root);
  const taxInfo = first('TaxSupervisionInfo', root);
  const signature = first('TaxBureauSignature', root);
  const basic = first('BasicInformation', data);
  const seller = first('SellerInformation', data);
  const buyer = first('BuyerInformation', data);

  const eiid = text('EIid', header);
  const number = text('InvoiceNumber', taxInfo);
  const kind = labelName('GeneralOrSpecialVAT', header);
  renderQr(number !== NONE ? number : eiid);
  put('invoiceTitle', kind !== NONE ? '电子发票（' + kind + '）' : '电子发票');
  put('invoiceNumber', number !== NONE ? number : eiid);
  put('issueDate', text('IssueTime', taxInfo));
  put('invoiceKind', kind);
  put('taxpayerType', labelName('TaxpayerType', header));

  put('buyerName', text('BuyerName', buyer));
  put('buyerId', text('BuyerIdNum', buyer));
  put(
    'buyerAddrTel',
    joinFields(text('BuyerAddr', buyer), text('BuyerTelNum', buyer))
  );
  put(
    'buyerBankAccount',
    joinFields(text('BuyerBankName', buyer), text('BuyerBankAccNum', buyer))
  );
  put('sellerName', text('SellerName', seller));
  put('sellerId', text('SellerIdNum', seller));
  put(
    'sellerAddrTel',
    joinFields(text('SellerAddr', seller), text('SellerTelNum', seller))
  );
  put(
    'sellerBankAccount',
    joinFields(text('SellerBankName', seller), text('SellerBankAccNum', seller))
  );
  put('sealName', text('SellerName', seller));

  const tbody = byId('itemsBody')!;
  clear(tbody);
  const items = all('IssuItemInformation', data);
  if (!items.length) {
    const row = document.createElement('div');
    row.className = 'tr item';
    const cell = document.createElement('span');
    cell.style.gridColumn = '1 / -1';
    cell.textContent = '暂无明细';
    row.appendChild(cell);
    tbody.appendChild(row);
  }
  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'tr item';
    const nameCell = document.createElement('td');
    nameCell.textContent = text('ItemName', item);
    const code = text('TaxClassificationCode', item);
    if (code !== NONE) {
      const codeSpan = document.createElement('span');
      codeSpan.className = 'code';
      codeSpan.textContent = '税收分类编码：' + code;
      nameCell.appendChild(codeSpan);
    }
    row.appendChild(nameCell);
    addCell(row, text('MeaUnits', item));
    addCell(row, text('Quantity', item), 'num');
    addCell(row, money(text('UnPrice', item)), 'num');
    addCell(row, money(text('Amount', item)), 'num');
    addCell(row, percent(text('TaxRate', item)), 'num');
    addCell(row, money(text('ComTaxAm', item)), 'num');
    addCell(row, money(text('TotaltaxIncludedAmount', item)), 'num');
    tbody.appendChild(row);
  });

  put('totalWithoutTax', money(text('TotalAmWithoutTax', basic)));
  put('totalTax', money(text('TotalTaxAm', basic)));
  put('totalIncluded', money(text('TotalTax-includedAmount', basic)));
  put('amountChinese', text('TotalTax-includedAmountInChinese', basic));

  const additional = first('AdditionalInformation', data);
  const remarkFromTag = text('Remark', additional);
  put(
    'remark',
    remarkFromTag !== NONE
      ? remarkFromTag
      : additional && additional.textContent
        ? additional.textContent.trim()
        : NONE
  );
  put('drawer', text('Drawer', basic));
  put('reviewer', text('Reviewer', basic));
  put('payee', text('Payee', basic));
  put('taxBureau', text('TaxBureauName', taxInfo));
  put('signatureTime', text('SignatureTime', signature));
  put('signatureAlgorithm', text('SignatureAlgorithm', signature));
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += Array.from(bytes.subarray(i, i + chunkSize))
      .map((b) => String.fromCharCode(b))
      .join('');
  }
  return btoa(binary);
}

async function exportPdf(): Promise<void> {
  const button = byId('exportPdf') as HTMLButtonElement | null;
  const sheet = byId('invoiceSheet');
  if (!button || !sheet) {
    return;
  }
  button.disabled = true;
  setStatus('生成中…');
  try {
    const canvas = await html2canvas(sheet, {
      scale: 2,
      backgroundColor: '#ffffff',
      logging: false,
      useCORS: true
    });

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const margin = 8;
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imageWidth = pageWidth - margin * 2;
    const pxPerMm = canvas.width / imageWidth;
    const pageHeightPx = (pageHeight - margin * 2) * pxPerMm;

    let sourceY = 0;
    let page = 0;
    while (sourceY < canvas.height) {
      const sliceHeight = Math.min(pageHeightPx, canvas.height - sourceY);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = Math.ceil(sliceHeight);
      const ctx = slice.getContext('2d');
      if (!ctx) {
        throw new Error('无法创建 Canvas 上下文');
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(
        canvas,
        0,
        sourceY,
        canvas.width,
        sliceHeight,
        0,
        0,
        canvas.width,
        sliceHeight
      );
      if (page > 0) {
        pdf.addPage();
      }
      pdf.addImage(
        slice.toDataURL('image/jpeg', 0.95),
        'JPEG',
        margin,
        margin,
        imageWidth,
        sliceHeight / pxPerMm
      );
      sourceY += sliceHeight;
      page++;
    }

    const bytes = new Uint8Array(pdf.output('arraybuffer'));
    api.postMessage({ type: 'exportPdf', data: toBase64(bytes) });
    setStatus('等待保存…');
  } catch (error) {
    setStatus('导出失败');
    console.error(error);
  } finally {
    button.disabled = false;
  }
}

window.addEventListener('message', (event: MessageEvent<InvoiceMessage>) => {
  const message = event.data;
  if (!message) {
    return;
  }
  if (message.type === 'update') {
    render(message.xml || '');
  } else if (message.type === 'exportSaved') {
    setStatus('已保存 ' + (message.fileName || 'PDF'));
  }
});

byId('exportPdf')?.addEventListener('click', () => {
  void exportPdf();
});

api.postMessage({ type: 'ready' });
