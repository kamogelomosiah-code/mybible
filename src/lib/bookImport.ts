export interface ImportedBook {
  title: string;
  author: string;
  description: string;
  coverUrl: string;
  chapters: string[];
}

const textContent = (node: Element | null): string =>
  (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

function xmlDocument(source: string): Document {
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('This EPUB has invalid book metadata.');
  return doc;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unpack EPUB files.');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzipEntries(file: File): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = Math.max(0, bytes.length - 65_557); i <= bytes.length - 22; i++) {
    if (view.getUint32(i, true) === 0x06054b50) eocd = i;
  }
  if (eocd < 0) throw new Error('This EPUB is not a valid ZIP book.');
  const entries = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  let inflated = 0;
  if (entries > 5000) throw new Error('This EPUB contains too many files.');
  const decoder = new TextDecoder();
  const files = new Map<string, Uint8Array>();
  for (let n = 0; n < entries; n++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error('This EPUB archive is incomplete.');
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength)).replace(/\\/g, '/');
    cursor += 46 + nameLength + extraLength + commentLength;
    if (!name || name.endsWith('/')) continue;
    if (flags & 1) throw new Error('Password-protected EPUB files are not supported.');
    if (compressedSize > 8_000_000 || uncompressedSize > 8_000_000 || localOffset + 30 > bytes.length) throw new Error('This EPUB contains a file that is too large or damaged.');
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error('This EPUB archive is incomplete.');
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const data = bytes.subarray(start, start + compressedSize);
    const content = method === 0 ? data : method === 8 ? await inflateRaw(data) : null;
    if (!content) throw new Error('This EPUB uses an unsupported compression format.');
    if (content.length > 8_000_000) throw new Error('This EPUB contains an uncompressed file that is too large.');
    inflated += content.length;
    if (inflated > 16_000_000) throw new Error('This EPUB expands to too much data to import safely.');
    files.set(name, content);
  }
  return files;
}

function resolvePath(baseFile: string, relative: string): string {
  const path: string[] = baseFile.split('/').filter(Boolean);
  for (const raw of relative.split('/')) {
    const part = decodeURIComponent(raw);
    if (part === '.' || !part) continue;
    if (part === '..') {
      if (!path.length) throw new Error('This EPUB contains an invalid file path.');
      path.pop();
    } else path.push(part);
  }
  return path.join('/');
}

function readableHtml(source: string): string {
  const doc = new DOMParser().parseFromString(source, 'text/html');
  doc.querySelectorAll('script,style,svg,nav,iframe,object').forEach((node) => node.remove());
  return (doc.body.textContent ?? '').replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function dataUrl(type: string, bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(binary)}`;
}

export async function importEpub(file: File): Promise<ImportedBook> {
  const files = await unzipEntries(file);
  const decoder = new TextDecoder();
  const container = files.get('META-INF/container.xml');
  if (!container) throw new Error('This EPUB is missing its book manifest.');
  const containerDoc = xmlDocument(decoder.decode(container));
  const packagePath = containerDoc.getElementsByTagName('rootfile')[0]?.getAttribute('full-path');
  if (!packagePath || !files.has(packagePath)) throw new Error('This EPUB is missing its book metadata.');
  const opf = xmlDocument(decoder.decode(files.get(packagePath)!));
  const base = packagePath.split('/').slice(0, -1).join('/');
  const metadata = opf.getElementsByTagNameNS('*', 'metadata')[0];
  const title = textContent(metadata?.getElementsByTagNameNS('*', 'title')[0] ?? null);
  const author = textContent(metadata?.getElementsByTagNameNS('*', 'creator')[0] ?? null);
  const description = textContent(metadata?.getElementsByTagNameNS('*', 'description')[0] ?? null);
  const manifest = new Map<string, Element>();
  for (const item of Array.from(opf.getElementsByTagName('item'))) {
    const id = item.getAttribute('id');
    if (id) manifest.set(id, item);
  }
  const coverItem = [...manifest.values()].find((item) => item.getAttribute('properties')?.split(/\s+/).includes('cover-image'))
    ?? manifest.get(metadata?.querySelector('meta[name="cover"]')?.getAttribute('content') ?? '');
  let coverUrl = '';
  if (coverItem) {
    const href = coverItem.getAttribute('href');
    const path = href ? resolvePath(base, href) : '';
    const cover = files.get(path);
    const type = coverItem.getAttribute('media-type') ?? '';
    if (cover && cover.length <= 400_000 && ['image/jpeg', 'image/png', 'image/webp'].includes(type)) coverUrl = dataUrl(type, cover);
  }
  const chapters: string[] = [];
  for (const ref of Array.from(opf.getElementsByTagName('itemref'))) {
    const item = manifest.get(ref.getAttribute('idref') ?? '');
    const href = item?.getAttribute('href');
    if (!href || !/application\/(?:xhtml\+xml|xml)/i.test(item?.getAttribute('media-type') ?? '')) continue;
    const path = resolvePath(base, href);
    const source = files.get(path);
    if (!source) continue;
    const chapter = readableHtml(decoder.decode(source));
    if (chapter) chapters.push(chapter);
  }
  if (!chapters.length) throw new Error('No readable chapters were found in this EPUB.');
  if (!title || !author) throw new Error('This EPUB needs a title and author in its metadata before it can be imported.');
  return { title, author, description, coverUrl, chapters };
}

export async function importPdf(file: File, onProgress: (page: number, total: number) => void): Promise<ImportedBook> {
  const pdfjs = await loadPdfJs();
  const pdfDoc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  if (pdfDoc.numPages > 5000) throw new Error('PDF books are limited to 5,000 pages.');
  const metadata = await pdfDoc.getMetadata().catch(() => null);
  const info = metadata?.info;
  const pages: string[] = [];
  let coverUrl = '';
  for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber++) {
    const page = await pdfDoc.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map((item: { str?: string }) => item.str ?? '').join(' ').replace(/\s+/g, ' ').trim());
    if (pageNumber === 1) {
      const viewport = page.getViewport({ scale: 0.6 });
      const canvas = globalThis.document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
      coverUrl = canvas.toDataURL('image/png');
      if (coverUrl.length > 400_000) coverUrl = '';
    }
    onProgress(pageNumber, pdfDoc.numPages);
  }
  const source = pages.join('\n\n');
  let chapters = splitChapters(source);
  if (chapters.length === 1 && pages.length > 1) {
    const groupSize = Math.max(1, Math.ceil(pages.length / 200));
    chapters = [];
    for (let i = 0; i < pages.length; i += groupSize) chapters.push(pages.slice(i, i + groupSize).filter(Boolean).join('\n\n'));
  }
  if (!chapters.length || !chapters.some((part) => part.trim())) throw new Error('No selectable text was found in this PDF. Scanned pages need OCR before import.');
  return {
    title: String(info?.Title ?? '').trim() || file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '),
    author: String(info?.Author ?? '').trim() || 'Unknown author',
    description: String(info?.Subject ?? '').trim(),
    coverUrl,
    chapters,
  };
}

function splitChapters(source: string): string[] {
  const normalized = source.replace(/\r\n?/g, '\n').trim();
  const matches = [...normalized.matchAll(/^\s*(?:chapter\s+\d+(?:\s*[:.-].*)?|#{1,2}\s+.+)\s*$/gim)];
  if (matches.length < 2) return [normalized];
  const chapters: string[] = [];
  for (let index = 0; index < matches.length; index++) {
    const start = matches[index].index! + matches[index][0].length;
    const end = matches[index + 1]?.index ?? normalized.length;
    const chapter = normalized.slice(start, end).trim();
    if (chapter) chapters.push(chapter);
  }
  return chapters.length ? chapters : [normalized];
}

type PdfJs = {
  getDocument(options: { data: ArrayBuffer }): { promise: Promise<{
    numPages: number;
    getMetadata(): Promise<{ info?: { Title?: string; Author?: string; Subject?: string } }>;
    getPage(number: number): Promise<{
      getTextContent(): Promise<{ items: { str?: string }[] }>;
      getViewport(options: { scale: number }): { width: number; height: number };
      render(options: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }): { promise: Promise<void> };
    }>;
  }> };
  GlobalWorkerOptions: { workerSrc: string };
};

async function loadPdfJs(): Promise<PdfJs> {
  const url = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  const worker = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  if (!window.pdfjsLib) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load the PDF reader. Check your connection and try again.'));
      document.head.append(script);
    });
  }
  const pdfjs = window.pdfjsLib as PdfJs | undefined;
  if (!pdfjs) throw new Error('The PDF reader could not start.');
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  return pdfjs;
}

declare global {
  interface Window {
    pdfjsLib?: PdfJs;
  }
}
