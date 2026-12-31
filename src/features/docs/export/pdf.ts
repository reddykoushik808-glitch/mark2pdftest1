'use client';

import { resolvePrintLayout, type DocumentTokens, type PageSize, type PrintLayout } from '../types/document';
import { PAGE_WIDTH_MM } from '../themes/tokens';

const STYLE_ID = 'make2pdf-dynamic-page-rules';

/** Build the dynamic @page rules shared by print and PDF export. */
export function buildPageCss(
  pageSize: PageSize,
  tokens: DocumentTokens,
  layout: PrintLayout = resolvePrintLayout(undefined, tokens.pagePadding)
): string {
  const { top, right, bottom, left } = layout.margins;
  const numbering = layout.pageNumbers ? '@bottom-center { content: counter(page); }' : '';
  return `@page { size: ${pageSize}; margin: ${top}mm ${right}mm ${bottom}mm ${left}mm; ${numbering} }
@media print {
  .doc-scope { background: var(--doc-bg) !important; color: var(--doc-text) !important; }
  .doc-paper { width: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; }
  .doc-page-guides, .doc-paper::before { display: none !important; }
  .doc-heading, h1, h2, h3, h4, h5, h6 { break-after: avoid; page-break-after: avoid; }
  .manual-page-break, .batch-paper + .batch-paper { break-before: page; }
  .manual-page-break { height: 0; border: 0; margin: 0; }
  pre, blockquote, figure, tr { break-inside: avoid; page-break-inside: avoid; }
  thead { display: ${layout.repeatTableHeaders ? 'table-header-group' : 'table-row-group'}; }
  pre, .doc-scope code { white-space: pre-wrap; overflow: visible; }
  .doc-scope * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;
}

export const PRINT_HINT =
  'In the print dialog, choose Save as PDF and enable Background graphics if you use a colored theme.';

/** Apply live @page rules and trigger browser-native vector PDF printing. */
export async function exportPdf(pageSize: PageSize, tokens: DocumentTokens, layout?: PrintLayout, batch = false): Promise<void> {
  if (typeof document === 'undefined') return;
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = buildPageCss(pageSize, tokens, layout);
  document.documentElement.setAttribute('data-make2pdf-print', 'true');
  if (batch) document.documentElement.dataset.printBatch = 'true';
  await new Promise<void>((resolve, reject) => {
    const restore = () => {
      clearTimeout(timeout);
      document.documentElement.removeAttribute('data-make2pdf-print');
      delete document.documentElement.dataset.printBatch;
      style?.remove();
      window.removeEventListener('afterprint', restore);
      resolve();
    };
    const timeout = setTimeout(restore, 60_000);
    window.addEventListener('afterprint', restore, { once: true });
    try {
      window.print();
    } catch (error) {
      reject(error);
      restore();
    }
  });
}

export function describePage(pageSize: PageSize, tokens: DocumentTokens): string {
  return `${pageSize} · ${PAGE_WIDTH_MM[pageSize]}mm · ${tokens.pagePadding}mm margins`;
}
