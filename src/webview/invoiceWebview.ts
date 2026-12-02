import QRCode from 'qrcode';

declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

interface InvoiceMessage {
  type?: string;
  xml?: string;
  text?: string;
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

function byId(id: string): HTMLElement | null {
  return document.getElementById(id);
}

function put(id: string, value: string): void {
  const el = byId(id);
  if (el) {
    el.textContent = value && value !== NONE ? value : NONE;
  }
}

/** 填入文本并保存副本用于点击复制（发票号码、名称、纳税人识别号等）。 */
function putCopyable(id: string, value: string): void {
  const el = byId(id);
  if (!el) {
    return;
  }
  const shown = value && value !== NONE ? value : NONE;
  el.textContent = shown;
  el.dataset.copy = shown === NONE ? '' : shown;
}

/** 填入显示文本（带 ¥ / 千分位），同时保存可复制的纯数值。 */
function putMoney(id: string, raw: string): void {
  const el = byId(id);
  if (!el) {
    return;
  }
  const numeric = money(raw);
  el.textContent = numeric !== NONE ? yuan(raw) : NONE;
  el.dataset.copy = numeric !== NONE ? numeric : '';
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

function dateParts(raw: string): [string, string, string] | null {
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? [match[1], match[2], match[3]] : null;
}

function formatDate(raw: string): string {
  const parts = dateParts(raw);
  return parts ? parts[0] + '年' + parts[1] + '月' + parts[2] + '日' : raw;
}

function compactDate(raw: string): string {
  const parts = dateParts(raw);
  return parts ? parts.join('') : raw.replace(/[^\d]/g, '');
}

function money(raw: string): string {
  const n = parseFloat(raw);
  return isNaN(n) ? raw : n.toFixed(2);
}

function yuan(raw: string): string {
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

/** 税率格式化；empty 用于指定空值时的占位符。 */
function rate(raw: string, empty: string): string {
  if (!raw || raw === NONE) {
    return empty;
  }
  const n = Number(raw);
  if (!isFinite(n)) {
    return raw;
  }
  return (n * 100).toFixed(2).replace(/\.00$/, '') + '%';
}

// 从官方 OFD（*_ewm.png）中抠出的黄色「税」字，透明背景，仅用于视觉还原。
const TAX_GLYPH =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADEAAAAxCAYAAABznEEcAAADKElEQVR4nO1ZPWgUQRT+bnPFYCWCIESmEINiIZGINoI22gimEQxIKkVwsBBBUQTTWAgiWMjYxEZQFEUwWIgB8TCNElEUA4IgDgqpBBudwqBsshfm3u3Mzs7u3l3ifbAw8+7N+7n5efPeAH38J9BK/g0YMxyP00o+8uGvBVnWrnQPAMW4UAbtHoAjzT7johbqOMsYW89v8qKSUwDOAxg0yL8BrHGMuc64OO0hewMh3c8a4/RQK8kBnEi+9VnC6D+W9x8NHVMvYw0n+E4JsQGmvLjtMkoruSvvLMSIchpKFeyOjUq+jQ6+ZWglzzhkvjI7jIuxUCd+kv4CgJtEeGz0GOPidZaCFEOupfFpJS8T0gV4om05MS7WWpScRDiOAriTwXOR2HHFV3iR5eQNxsXdpDmRtid0+z4cyiM/6OzO2JzDAN6ifIwyLqY6NRObK5DplNuR5VQ16h3QcbXA2LM+TEHBzsLziXGxlRIZF+d8DEmDVtLLiTKX0xZ0CRFW6Z64lUI7RvoNAJ8J7Sm6hDolMC6OU5pWssUJxsU+9BCiLAat5Db0OCIPnvdYBU4MOFLS3ndCK/nEQv8D4KVW8htWQMQ+mDE7g1rJWcbFTpuAApli8ZnQSt72TBNHCG9PLadxW3aWchUf10oeRi8tJ63kC6M7ncZDiwAAHsT5CePiIc1TCN804+IA+X3SDKh5alSumdhrCGxRSB1xGGtDWl4+T3J6FHKCGPLGQ8aopW0Dva4URuSKzq5Tx+CZSiokDVv6WLUTddL/mHERTIWtQmLhnUFVM6GVnM26CIZAK3kIFSMy2iNGe0eJOh6jU06wpZNmsZ7KuHhXkT7vql4akjeL+Htm3dhxPTXvGe0CiTe5qnoZ2K+VvNSp9HQ53gD4UrLsucqdSHln2LSinNDtkftDjuEDPkyMi7lKimfJy9JXQl5gXGzPGDrvIbslBJgozYkkQTLf8BbBuPDR8bxIDlJ4OTWfay0O1PIuDU+05Ddl7Im4lE/RCDiqJ3wZaX5TyvsEmf4hxkXwJU8vJVfxt84g/wAww7i4ESq3KfxXM2Jafm+Jon300Qe6hn8npTMRiz4ywQAAAABJRU5ErkJggg==';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * 生成推断版二维码：按官方 8 段式，末段校验位统一填充 FFFF。
 * 视觉上叠加官方样式的白底圆角 Logo，「税」字取自 OFD 官方二维码原图，
 * 仅用于展示还原，不代表官方查验码。
 */
async function makeQr(invoiceNo: string, total: string, issueTime: string): Promise<string> {
  const qrText = [
    '01',
    '32',
    '',
    invoiceNo,
    money(total),
    compactDate(issueTime),
    '',
    'FFFF'
  ].join(',');
  try {
    const size = 300;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    await QRCode.toCanvas(
      canvas,
      [{ mode: 'byte', data: new TextEncoder().encode(qrText) }],
      {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: size,
        color: { dark: '#000000', light: '#ffffff' }
      }
    );
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // 中心白底圆角方块
      const logo = Math.round(size * 0.24);
      const x = (size - logo) / 2;
      const y = (size - logo) / 2;
      const radius = Math.round(logo * 0.1);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + logo, y, x + logo, y + logo, radius);
      ctx.arcTo(x + logo, y + logo, x, y + logo, radius);
      ctx.arcTo(x, y + logo, x, y, radius);
      ctx.arcTo(x, y, x + logo, y, radius);
      ctx.closePath();
      ctx.fill();
      // 官方 OFD 抠出的黄色「税」字
      const glyph = await loadImage(TAX_GLYPH);
      const glyphSize = Math.round(logo * 0.62);
      ctx.drawImage(glyph, (size - glyphSize) / 2, (size - glyphSize) / 2, glyphSize, glyphSize);
    }
    return canvas.toDataURL('image/png');
  } catch (_) {
    return '';
  }
}

/** 样式一：官方票面（按官方 210×140mm 版式绝对定位）。 */
async function renderInvoiceSheet(
  header: Element | null,
  data: Element | null,
  taxInfo: Element | null,
  basic: Element | null,
  seller: Element | null,
  buyer: Element | null,
  paper: HTMLElement,
  token: number
): Promise<void> {
  const eiid = text('EIid', header);
  const number = text('InvoiceNumber', taxInfo);
  const kind = labelName('GeneralOrSpecialVAT', header);
  const invoiceNo = number !== NONE ? number : eiid;
  const bureau = text('TaxBureauName', taxInfo).replace(/^国家税务总局/, '');
  const issueDate = formatDate(text('IssueTime', taxInfo));
  const total = text('TotalTax-includedAmount', basic);

  const qrUrl = await makeQr(invoiceNo, total, text('IssueTime', taxInfo));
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
      text: rate(text('TaxRate', item), '')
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

/** 样式二：字段明细卡片（首次提交版本）。 */
function renderDetail(
  header: Element | null,
  data: Element | null,
  taxInfo: Element | null,
  signature: Element | null,
  basic: Element | null,
  seller: Element | null,
  buyer: Element | null
): void {
  const eiid = text('EIid', header);
  const number = text('InvoiceNumber', taxInfo);
  const invoiceNo = number !== NONE ? number : eiid;
  const kind = labelName('GeneralOrSpecialVAT', header);

  put('invoiceTitle', '发票预览');
  put('typeBadge', kind);
  putCopyable('invoiceNumber', invoiceNo);
  put('issueDate', text('IssueTime', taxInfo));
  put('invoiceKind', kind);
  put('taxpayerType', labelName('TaxpayerType', header));
  put('issueMethod', text('LabelName', first('UndefinedLabel', header)));
  put('drawer', text('Drawer', basic));

  putCopyable('sellerName', text('SellerName', seller));
  putCopyable('sellerId', text('SellerIdNum', seller));
  put('sellerAddr', text('SellerAddr', seller));
  put('sellerTel', text('SellerTelNum', seller));
  put('sellerBank', text('SellerBankName', seller));
  put('sellerAccount', text('SellerBankAccNum', seller));
  putCopyable('buyerName', text('BuyerName', buyer));
  putCopyable('buyerId', text('BuyerIdNum', buyer));
  put('buyerAddr', text('BuyerAddr', buyer));
  put('buyerTel', text('BuyerTelNum', buyer));
  put('buyerBank', text('BuyerBankName', buyer));
  put('buyerAccount', text('BuyerBankAccNum', buyer));

  putMoney('totalWithoutTax', text('TotalAmWithoutTax', basic));
  putMoney('totalTax', text('TotalTaxAm', basic));
  putMoney('totalIncluded', text('TotalTax-includedAmount', basic));
  putCopyable('amountChinese', text('TotalTax-includedAmountInChinese', basic));

  const tbody = byId('itemsBody');
  if (tbody) {
    clear(tbody);
    const items = all('IssuItemInformation', data);
    if (!items.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 8;
      cell.className = 'empty';
      cell.textContent = '暂无明细';
      row.appendChild(cell);
      tbody.appendChild(row);
    }
    items.forEach((item) => {
      const row = document.createElement('tr');
      const cells = [
        text('ItemName', item),
        text('MeaUnits', item),
        text('Quantity', item),
        yuan(text('UnPrice', item)),
        yuan(text('Amount', item)),
        rate(text('TaxRate', item), NONE),
        yuan(text('ComTaxAm', item)),
        yuan(text('TotaltaxIncludedAmount', item))
      ];
      cells.forEach((cellValue) => {
        const td = document.createElement('td');
        td.textContent = cellValue && cellValue !== NONE ? cellValue : NONE;
        row.appendChild(td);
      });
      tbody.appendChild(row);
    });
  }

  put('taxBureau', text('TaxBureauName', taxInfo));
  put('requestTime', text('RequestTime', basic));
  put('signatureTime', text('SignatureTime', signature));
  put('signatureAlgorithm', text('SignatureAlgorithm', signature));
  const sig = text('SignatureValue', signature);
  put('signatureValue', sig === NONE ? NONE : sig.substring(0, 32) + '…');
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
      errorBox.textContent = '该 XML 不是数电发票（EInvoice）文档，仅展示原始内容。';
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

  renderDetail(header, data, taxInfo, signature, basic, seller, buyer);
  await renderInvoiceSheet(header, data, taxInfo, basic, seller, buyer, paper, token);
}

let toastTimer: number | undefined;
function copyToast(message: string): void {
  const toast = byId('copyToast');
  if (!toast) {
    return;
  }
  toast.textContent = message;
  toast.classList.remove('hidden');
  if (toastTimer !== undefined) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => toast.classList.add('hidden'), 1500);
}

// 明细样式中带 .copyable 的字段（发票号码、名称、纳税人识别号、金额数字）：
// 点击后由扩展写入系统剪贴板，金额复制的是纯数值（不带 ¥ 与千分位）。
document.querySelectorAll<HTMLElement>('.copyable').forEach((el) => {
  el.addEventListener('click', () => {
    const value = el.dataset.copy || '';
    if (!value) {
      return;
    }
    api.postMessage({ type: 'copy', text: value });
  });
});

let detailShown = false;
function toggleStyle(): void {
  detailShown = !detailShown;
  const invoiceView = byId('invoiceView');
  const detailView = byId('detailView');
  const button = byId('toggleStyle') as HTMLButtonElement | null;
  if (invoiceView) {
    invoiceView.classList.toggle('hidden', detailShown);
  }
  if (detailView) {
    detailView.classList.toggle('hidden', !detailShown);
  }
  if (button) {
    button.textContent = detailShown ? '切换为票面样式' : '切换展示样式';
  }
  // 原始 XML 区域跟随当前样式的板块宽度对齐。
  document.querySelector('details.raw')?.classList.toggle('wide', detailShown);
}

window.addEventListener('message', (event: MessageEvent<InvoiceMessage>) => {
  const message = event.data;
  if (message && message.type === 'update') {
    void render(message.xml || '');
  } else if (message && message.type === 'copied') {
    copyToast('已复制：' + (message.text || ''));
  }
});

byId('toggleStyle')?.addEventListener('click', toggleStyle);

api.postMessage({ type: 'ready' });
