import * as fs from 'fs/promises';
import * as path from 'path';
import JSZip from 'jszip';

/** OFD 文件体积上限，防止异常大文件占用过多内存。 */
const MAX_OFD_BYTES = 20 * 1024 * 1024;

export interface OfdQrResult {
  /** data:image/png;base64,... 形式，可直接作为 img.src */
  dataUrl: string;
  /** 来源 OFD 文件名，用于状态提示 */
  fileName: string;
}

/**
 * 从 OFD 文件（本质是 ZIP 包）中提取官方二维码原图。
 * 数电票 OFD 的二维码固定放在 Doc_0/Res/*_ewm.png（ewm = 二维码）。
 */
export async function extractQrFromOfd(ofdPath: string): Promise<OfdQrResult | null> {
  try {
    const stat = await fs.stat(ofdPath);
    if (stat.size > MAX_OFD_BYTES) {
      return null;
    }
    const buf = await fs.readFile(ofdPath);
    return await extractQrFromBuffer(buf, path.basename(ofdPath));
  } catch (_) {
    return null;
  }
}

/** 从 OFD 字节流中提取二维码，供文件对话框等场景使用。 */
export async function extractQrFromBuffer(
  buf: Buffer,
  fileName: string
): Promise<OfdQrResult | null> {
  try {
    const zip = await JSZip.loadAsync(buf);
    const names = Object.keys(zip.files)
      .filter((name) => /_ewm\.png$/i.test(name) && !zip.files[name].dir)
      .sort();
    if (!names.length) {
      return null;
    }
    const png = await zip.files[names[0]].async('nodebuffer');
    if (!png.length || png.length > MAX_OFD_BYTES) {
      return null;
    }
    return {
      dataUrl: 'data:image/png;base64,' + png.toString('base64'),
      fileName
    };
  } catch (_) {
    return null;
  }
}

/**
 * 在 XML 同目录查找与发票号匹配的 OFD。
 * 数电票 OFD 文件名通常包含发票号码（如 dzfp_<发票号>_...ofd）。
 */
export async function findMatchingOfd(
  xmlPath: string,
  invoiceNumber: string
): Promise<string | null> {
  if (!invoiceNumber || invoiceNumber === '—') {
    return null;
  }
  try {
    const dir = path.dirname(xmlPath);
    const entries = await fs.readdir(dir);
    const candidates = entries
      .filter((name) => /\.ofd$/i.test(name) && name.includes(invoiceNumber))
      .sort();
    if (!candidates.length) {
      return null;
    }
    // 同名发票有多个 OFD 时取最新的一个
    return path.join(dir, candidates[candidates.length - 1]);
  } catch (_) {
    return null;
  }
}

/** 从 XML 文本中提取发票号码。 */
export function parseInvoiceNumber(xml: string): string {
  const match = xml.match(/<InvoiceNumber>([^<]+)<\/InvoiceNumber>/);
  return match ? match[1].trim() : '';
}
