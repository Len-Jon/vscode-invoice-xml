import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';

declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

interface InvoiceMessage {
  type?: string;
  xml?: string;
  fileName?: string;
  dataUrl?: string;
  source?: string;
}

interface AddOptions {
  cls?: string;
  left: number;
  top: number;
  width?: number;
  height?: number;
  text?: string;
}

const api = acquireVsCodeApi();
const NONE = '—';
let renderToken = 0;
/** 官方 OFD 提取的二维码 data URL；非空时优先于代码生成的二维码。 */
let officialQrUrl = '';
/** 缓存最近一次 XML，便于二维码异步到达后重绘。 */
let lastXml = '';

function byId(id: string): HTMLElement | null {
  return document.getElementById(id);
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

function value(raw: string): string {
  return raw && raw !== NONE ? raw : '';
}

function clear(node: Element): void {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function add(parent: HTMLElement, options: AddOptions): HTMLElement {
  const node = document.createElement('div');
  if (options.cls) {
    node.className = options.cls;
  }
  node.style.left = options.left + '%';
  node.style.top = options.top + '%';
  if (options.width !== undefined) {
    node.style.width = options.width + '%';
  }
  if (options.height !== undefined) {
    node.style.height = options.height + '%';
  }
  node.textContent = options.text || '';
  parent.appendChild(node);
  return node;
}

function lineH(parent: HTMLElement, left: number, top: number, width: number): void {
  add(parent, { cls: 'line-h', left, top, width });
}

function lineV(parent: HTMLElement, left: number, top: number, height: number): void {
  add(parent, { cls: 'line-v', left, top, height });
}

function fitText(node: HTMLElement, left: number, maxRight: number): void {
  const paper = byId('invoiceSheet');
  if (!paper) {
    return;
  }
  const available = ((maxRight - left) / 100) * paper.clientWidth;
  const natural = node.getBoundingClientRect().width;
  if (natural > available && natural > 0) {
    node.style.transformOrigin = 'left center';
    node.style.transform = 'scaleX(' + (available / natural).toFixed(4) + ')';
  }
}

function formatDate(raw: string): string {
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match
    ? match[1] + '年' + match[2] + '月' + match[3] + '日'
    : raw;
}

function money(raw: string): string {
  const n = parseFloat(raw);
  return isNaN(n) ? raw : n.toFixed(2);
}

function compactDate(raw: string): string {
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? match[1] + match[2] + match[3] : raw.replace(/[^\d]/g, '');
}

function rate(raw: string): string {
  if (!raw || raw === NONE) {
    return '';
  }
  const n = Number(raw);
  if (!isFinite(n)) {
    return raw;
  }
  return (n * 100).toFixed(2).replace(/\.00$/, '') + '%';
}

async function render(xml: string): Promise<void> {
  const token = ++renderToken;
  const source = typeof xml === 'string' ? xml : '';
  const errorBox = byId('errorBox');
  if (errorBox) {
    errorBox.classList.add('hidden');
  }
  const rawHolder = byId('rawXml');
  if (rawHolder) {
    rawHolder.textContent =
      source.length > 50000
        ? source.substring(0, 50000) + '\n…（已截断）'
        : source;
  }

  const paper = byId('invoiceSheet');
  if (!paper) {
    return;
  }
  clear(paper);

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
  const invoiceNo = number !== NONE ? number : eiid;
  const bureau = text('TaxBureauName', taxInfo).replace(/^国家税务总局/, '');
  const issueDate = formatDate(text('IssueTime', taxInfo));
  const total = text('TotalTax-includedAmount', basic);

  // 优先使用 OFD 中提取的官方二维码原图（含中心“税”字 Logo）。
  // 未提供 OFD 时回退到代码生成的 8 段式二维码：
  // 01,32,,发票号码,价税合计,YYYYMMDD,,随机码（XML 不含随机码，末段留空）。
  let qrUrl = officialQrUrl;
  if (!qrUrl) {
    const qrText = [
      '01',
      '32',
      '',
      invoiceNo,
      money(total),
      compactDate(text('IssueTime', taxInfo)),
      '',
      ''
    ].join(',');
    try {
      qrUrl = await QRCode.toDataURL(
        [{ mode: 'byte', data: new TextEncoder().encode(qrText) }],
        {
          errorCorrectionLevel: 'M',
          margin: 2,
          width: 164,
          color: { dark: '#000000', light: '#ffffff' }
        }
      );
    } catch (_) {
      qrUrl = '';
    }
  }
  if (token !== renderToken) {
    return;
  }

  if (qrUrl) {
    const img = document.createElement('img');
    img.className = 'qr';
    img.src = qrUrl;
    img.style.left = '2.86%';
    img.style.top = '3.93%';
    img.style.width = '10%';
    paper.appendChild(img);
  }

  add(paper, {
    cls: 'inv-title inv-r fs-title',
    left: 48.1,
    top: 4.43,
    text: '电子发票（' + (kind !== NONE ? kind : '电子发票') + '）'
  });
  lineH(paper, 31.19, 12.86, 34.76);
  lineH(paper, 31.19, 13.71, 34.76);

  add(paper, { cls: 'seal', left: 42.86, top: 5.71, width: 14.29, height: 14.29 });
  add(paper, {
    cls: 'seal-t fs-seal',
    left: 42.86,
    top: 7.29,
    width: 14.3,
    text: '全国统一发票监制章'
  });
  add(paper, {
    cls: 'seal-t fs-seal',
    left: 42.86,
    top: 11.64,
    width: 14.3,
    text: '国家税务总局'
  });
  add(paper, {
    cls: 'seal-t fs-seal',
    left: 42.86,
    top: 16.07,
    width: 14.3,
    text: bureau
  });

  add(paper, { cls: 'inv-r fs-body', left: 73.33, top: 8.29, text: '发票号码:' });
  add(paper, { cls: 'num fs-body', left: 80.95, top: 8.29, text: invoiceNo });
  add(paper, { cls: 'inv-r fs-body', left: 73.33, top: 12.57, text: '开票日期:' });
  add(paper, {
    cls: 'num fs-body',
    left: 80.95,
    top: 12.57,
    text: issueDate
  });

  [21.43, 88.57, 37.14, 68.57, 74.29].forEach((top) =>
    lineH(paper, 2.14, top, 95.67)
  );
  lineV(paper, 2.14, 21.43, 67.14);
  lineV(paper, 97.81, 21.43, 67.14);
  lineV(paper, 5.0, 21.43, 15.71);
  lineV(paper, 50.0, 21.43, 15.71);
  lineV(paper, 52.86, 21.43, 15.71);
  lineV(paper, 26.81, 68.57, 5.71);
  lineV(paper, 5.0, 74.29, 14.29);

  ['购', '买', '方', '信', '息'].forEach((ch, i) =>
    add(paper, {
      cls: 'vlabel fs-body',
      left: 3.57,
      top: 23.43 + i * 2.43,
      text: ch
    })
  );
  ['销', '售', '方', '信', '息'].forEach((ch, i) =>
    add(paper, {
      cls: 'vlabel fs-body',
      left: 51.67,
      top: 23.43 + i * 2.43,
      text: ch
    })
  );
  ['备', '注'].forEach((ch, i) =>
    add(paper, {
      cls: 'vlabel fs-body',
      left: 3.57,
      top: 78.21 + i * 2.43,
      text: ch
    })
  );

  add(paper, { cls: 'inv-r fs-body', left: 5.24, top: 24.43, text: '名称:' });
  fitText(
    add(paper, {
      cls: 'fs-body',
      left: 9.52,
      top: 24.43,
      text: value(text('BuyerName', buyer))
    }),
    9.52,
    100.5
  );
  add(paper, {
    cls: 'inv-r fs-body',
    left: 5.24,
    top: 31.86,
    text: '统一社会信用代码/纳税人识别号:'
  });
  fitText(
    add(paper, {
      cls: 'num fs-tax',
      left: 29.76,
      top: 31.43,
      text: value(text('BuyerIdNum', buyer))
    }),
    29.76,
    100.5
  );

  add(paper, { cls: 'inv-r fs-body', left: 53.1, top: 24.43, text: '名称:' });
  fitText(
    add(paper, {
      cls: 'fs-body',
      left: 57.14,
      top: 24.43,
      text: value(text('SellerName', seller))
    }),
    57.14,
    200.9
  );
  add(paper, {
    cls: 'inv-r fs-body',
    left: 53.1,
    top: 31.86,
    text: '统一社会信用代码/纳税人识别号:'
  });
  fitText(
    add(paper, {
      cls: 'num fs-tax',
      left: 77.62,
      top: 31.43,
      text: value(text('SellerIdNum', seller))
    }),
    77.62,
    200.9
  );

  const headers: Array<[number, string]> = [
    [10.48, '项目名称'],
    [22.05, '规格型号'],
    [33.9, '单 位'],
    [46.29, '数 量'],
    [58.19, '单 价'],
    [70.33, '金 额'],
    [79.29, '税率/征收率'],
    [94.62, '税 额']
  ];
  headers.forEach(([left, label]) =>
    add(paper, {
      cls: 'inv-r fs-body tc',
      left,
      top: 38.29,
      text: label
    })
  );

  const items = all('IssuItemInformation', data);
  items.slice(0, 10).forEach((item, index) => {
    const top = 40.57 + index * 2.4;
    add(paper, {
      cls: 'fs-body',
      left: 2.29,
      top,
      text: value(text('ItemName', item))
    });
    add(paper, { cls: 'fs-body tc', left: 22.05, top, text: '' });
    add(paper, {
      cls: 'fs-body tc',
      left: 33.9,
      top,
      text: value(text('MeaUnits', item))
    });
    add(paper, {
      cls: 'num fs-body tc',
      left: 46.29,
      top,
      text: value(text('Quantity', item))
    });
    add(paper, {
      cls: 'num fs-small tc',
      left: 58.19,
      top,
      text: value(text('UnPrice', item))
    });
    add(paper, {
      cls: 'num fs-body tc',
      left: 70.33,
      top,
      text: value(text('Amount', item))
    });
    add(paper, {
      cls: 'num fs-body tc',
      left: 79.29,
      top,
      text: rate(text('TaxRate', item))
    });
    add(paper, {
      cls: 'num fs-body tc',
      left: 94.62,
      top,
      text: value(text('ComTaxAm', item))
    });
  });

  add(paper, { cls: 'inv-r fs-body', left: 9.52, top: 66, text: '合' });
  add(paper, { cls: 'inv-r fs-body', left: 17.14, top: 66, text: '计' });
  add(paper, {
    cls: 'num fs-body tc',
    left: 70.33,
    top: 65.43,
    text: '¥' + value(text('TotalAmWithoutTax', basic))
  });
  add(paper, {
    cls: 'num fs-body tc',
    left: 94.62,
    top: 65.43,
    text: '¥' + value(text('TotalTaxAm', basic))
  });

  add(paper, {
    cls: 'inv-r fs-body',
    left: 7.81,
    top: 70.43,
    text: '价税合计(大写)'
  });
  add(paper, {
    cls: 'fs-body',
    left: 28.57,
    top: 70.43,
    text: '⊗ ' + value(text('TotalTax-includedAmountInChinese', basic))
  });
  add(paper, { cls: 'inv-r fs-body', left: 68.1, top: 70.43, text: '(小写)' });
  add(paper, {
    cls: 'num fs-tax',
    left: 74.05,
    top: 70.14,
    text: '¥' + value(text('TotalTax-includedAmount', basic))
  });

  const additional = first('AdditionalInformation', data);
  const remark = text('Remark', additional);
  add(paper, {
    cls: 'fs-body',
    left: 5.24,
    top: 77.14,
    text:
      remark !== NONE
        ? remark
        : additional && additional.textContent
          ? additional.textContent.trim()
          : ''
  });

  add(paper, { cls: 'inv-r fs-body', left: 9.05, top: 92.86, text: '开票人:' });
  add(paper, {
    cls: 'fs-body',
    left: 15.24,
    top: 92.86,
    text: value(text('Drawer', basic))
  });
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
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [210, 140] });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 140);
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
    lastXml = message.xml || '';
    void render(lastXml);
  } else if (message.type === 'qrImage') {
    officialQrUrl = typeof message.dataUrl === 'string' ? message.dataUrl : '';
    if (officialQrUrl) {
      setStatus('官方二维码已加载');
    }
    if (lastXml) {
      void render(lastXml);
    }
  } else if (message.type === 'exportSaved') {
    setStatus('已保存 ' + (message.fileName || 'PDF'));
  }
});

byId('exportPdf')?.addEventListener('click', () => {
  void exportPdf();
});

byId('pickOfd')?.addEventListener('click', () => {
  api.postMessage({ type: 'pickOfd' });
});

api.postMessage({ type: 'ready' });
