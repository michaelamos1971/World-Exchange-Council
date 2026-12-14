import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

export async function readPropertyPdf(file) {
  if (!/\.pdf$/i.test(file.name) || file.size > 10 * 1024 * 1024) {
    throw new Error('Choose a PDF no larger than 10 MB.');
  }
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
    enableXfa: false,
    useWasm: false,
    stopAtErrors: true,
  });
  try {
    const document = await task.promise;
    if (document.numPages > 30) throw new Error('Choose a PDF with no more than 30 pages.');
    const pages = [];
    for (let i = 1; i <= document.numPages; i += 1) {
      const page = await document.getPage(i);
      const { items } = await page.getTextContent();
      pages.push(items.map((item) => typeof item.str === 'string' ? item.str + (item.hasEOL ? '\n' : '') : '').join(''));
      page.cleanup();
    }
    const text = pages.join('\n').trim();
    if (!text) throw new Error('This PDF has no selectable text. Enter the property details manually.');
    return text;
  } finally {
    await task.destroy();
  }
}
