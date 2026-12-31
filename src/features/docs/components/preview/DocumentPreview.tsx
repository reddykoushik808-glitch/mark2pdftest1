'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { PAGE_ASPECT, PaperPage } from './PaperPage';
import { remarkFileTables } from '../../utils/file-tables';
import { safeHref, sanitizeSchema } from '../../utils/markdown';
import type { LocalImage, PageSize, PrintLayout } from '../../types/document';
import { remarkPageBreaks, type Finding } from '../../utils/publishing';
import { PAGE_WIDTH_MM } from '../../themes/tokens';

interface Props {
  content: string;
  cssVariables: CSSProperties;
  scopedCss: string;
  pageSize: PageSize;
  onPageCountChange?: (pages: number) => void;
  onFindings?: (findings: Finding[]) => void;
  layout?: PrintLayout;
  images?: Record<string, LocalImage>;
}

export function DocumentPreview({
  content,
  cssVariables,
  scopedCss,
  pageSize,
  onPageCountChange,
  onFindings,
  layout,
  images,
}: Props) {
  const articleRef = useRef<HTMLElement>(null);
  const [pageHeight, setPageHeight] = useState(1123);
  const [estimatedPages, setEstimatedPages] = useState(1);

  // Read-only measurement: never mutate React-managed children of the article.
  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    let lastWidth = 0;
    const measure = () => {
      const width = article.clientWidth;
      if (width && width !== lastWidth) {
        lastWidth = width;
        const height = Math.round(width * PAGE_ASPECT[pageSize]);
        setPageHeight(height);
      }
      const pages = Math.max(1, Math.ceil(article.scrollHeight / pageHeight));
      setEstimatedPages((current) => (current === pages ? current : pages));
      onPageCountChange?.(pages);
      if (!onFindings || !width) return;
      const findings: Finding[] = [];
      const top = article.getBoundingClientRect().top;
      const physicalScale = width / PAGE_WIDTH_MM[pageSize];
      const footerSpace = (layout?.margins.bottom ?? 18) * physicalScale;
      const contentStart = (layout?.margins.top ?? 18) * physicalScale;
      article.querySelectorAll<HTMLElement>('.doc-table-scroll, img, h1, h2, h3, h4, h5, h6').forEach(element => {
        const line = Number(element.dataset.sourceLine) || undefined;
        if (element.matches('.doc-table-scroll') && element.scrollWidth > element.clientWidth + 1) {
          findings.push({ message: 'Wide table may be squeezed in print. Try narrower margins.', line });
        }
        if (element instanceof HTMLImageElement && element.complete && !element.naturalWidth) {
          findings.push({ message: 'An image could not be loaded.', line });
        }
        if (/^H[1-6]$/.test(element.tagName)) {
          const bottom = (element.getBoundingClientRect().bottom - top) % pageHeight;
          const next = element.nextElementSibling;
          if (next && bottom > contentStart && bottom + footerSpace + Math.min(42, next.clientHeight) > pageHeight) {
            findings.push({ message: 'Heading may land at the bottom of a printed page.', line });
          }
        }
      });
      onFindings(findings);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(article);
    article.addEventListener('load', measure, true);
    article.addEventListener('error', measure, true);
    return () => {
      observer.disconnect();
      article.removeEventListener('load', measure, true);
      article.removeEventListener('error', measure, true);
    };
  }, [content, pageSize, pageHeight, onPageCountChange, onFindings, layout, images]);

  const style = {
    ...cssVariables,
    ...Object.fromEntries(Object.entries(layout?.margins ?? {}).map(([side, size]) => [
      `--paper-${side}`, `${100 * size / PAGE_WIDTH_MM[pageSize]}cqw`,
    ])),
    '--doc-page-height': `${pageHeight}px`,
  } as CSSProperties;

  const guides = Array.from({ length: Math.max(0, estimatedPages - 1) }, (_, i) => i + 1);

  return (
    <PaperPage pageSize={pageSize} style={style} articleRef={articleRef}>
      {scopedCss ? <style>{scopedCss}</style> : null}
      <div className="doc-page-guides" aria-hidden="true">
        {layout?.showPageBreaks !== false && guides.map((page) => (
          <span key={page} style={{ top: `${page * pageHeight - 18}px` }}>
            Page {page + 1}
          </span>
        ))}
      </div>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkFileTables, remarkPageBreaks]}
        rehypePlugins={[[rehypeSanitize, sanitizeSchema]]}
        components={{
          table({ node, children, ...props }) {
            return (
              <div className="doc-table-scroll" data-source-line={node?.position?.start.line} role="region" aria-label="Document table" tabIndex={0}>
                <table {...props}>{children}</table>
              </div>
            );
          },
          a({ node: _node, href, children, ...props }) {
            const safe = safeHref(href);
            const external = /^https?:/i.test(safe);
            return (
              <a
                {...props}
                href={safe}
                target={external ? '_blank' : undefined}
                rel={external ? 'noopener noreferrer' : undefined}
              >
                {children}
              </a>
            );
          },
          ...Object.fromEntries((['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map(Tag => [Tag,
            ({ node, ...props }: React.ComponentProps<typeof Tag> & { node?: { position?: { start: { line: number } } } }) =>
              <Tag {...props} data-source-line={node?.position?.start.line} />,
          ])),
          img({ node, src, alt, ...props }) {
            const path = typeof src === 'string' ? src : '';
            const safe = path.startsWith('mark2pdf-images/') ? images?.[path]?.data ?? '#' : safeHref(path);
            if (safe === '#') {
              return (
                <span className="doc-image-blocked">
                  [Image: {alt || 'blocked source'}]
                </span>
              );
            }
            // eslint-disable-next-line @next/next/no-img-element
            return <img {...props} src={safe} alt={alt || ''} data-source-line={node?.position?.start.line} />;
          },
        }}
      >
        {content}
      </ReactMarkdown>
      {layout?.pageNumbers && <div className="preview-page-number" aria-hidden="true">1</div>}
    </PaperPage>
  );
}
