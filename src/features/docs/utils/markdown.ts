import { defaultSchema } from 'rehype-sanitize';
import type { WorkspacePreferences } from '../types/document';

export const SAMPLE_README = `# Make 2 PDF

**Turn Markdown into beautifully formatted documents.**

Make 2 PDF is a free, browser-based Markdown studio built for developers and AI users. Paste a README, refine its design, and export a print-ready PDF or an editable Word document — all locally in your browser.

> Your documents never leave your device. There is no backend, no account, and no upload.

## Features

- **Live document preview** with real paper proportions
- **Design inspector** with document themes and fine-grained design controls
- **CodeMirror 6 editor** with syntax highlighting, folding, search, and shortcuts
- **Export to PDF** via native browser printing (vector, searchable text)
- **Export to DOCX** as a real editable Word document
- **Local library** backed by IndexedDB with autosave and snapshots

### Supported Markdown

1. Headings, paragraphs, and **bold** / *italic* / ~~strikethrough~~ text
2. Ordered and nested lists:
   - First level item
     1. Nested ordered item
     2. Another nested item
   - [x] Completed task
   - [ ] Open task
3. GitHub Flavored Markdown tables, blockquotes, and fenced code blocks
4. [Links](https://commonmark.org) and inline \`code\`

## Installation

\`\`\`bash
git clone https://github.com/example/make-2-pdf.git
cd make-2-pdf
pnpm install
pnpm dev
\`\`\`

Then open **http://localhost:3000** in your browser.

## Configuration

| Option | Description | Default |
| --- | --- | --- |
| Page size | A4 or US Letter | A4 |
| Theme | Editorial, Classic, Modern, Minimal, Academic, Technical, Elegant, Dark | Editorial |
| Page padding | Margin applied to the printed page | 18mm |
| Custom CSS | Scoped exclusively to the document preview | None |

## Quick start

1. Edit the Markdown in the **Editor** panel on the left.
2. Open the **Design** panel on the right to choose a theme or adjust tokens.
3. Click **Export PDF** and choose **Save as PDF** in your browser print dialog.
4. Use **Export Word** to download a \`.docx\` file with editable styles.

---

Made with care for clean documents. [Learn more about Markdown](https://commonmark.org/help/).
`;

export const DEFAULT_PREFERENCES: WorkspacePreferences = {
  appTheme: 'light',
  tabOrder: ['editor', 'preview', 'design'],
  editorWidth: 31,
  previewWidth: 44,
  inspectorCollapsed: false,
  activeMobileTab: 'editor',
  activeSection: 'themes',
};

/** Rehype sanitize schema: strict protocols, no raw HTML, task-list support. */
export const sanitizeSchema: typeof defaultSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    table: [...(defaultSchema.attributes?.table ?? []), ['className', 'doc-file-table']],
    hr: [['className', 'manual-page-break']],
  },
  protocols: {
    ...defaultSchema.protocols,
    href: ['http', 'https', 'mailto'],
    src: ['http', 'https'],
    cite: ['http', 'https'],
  },
};

const ALLOWED_PROTOCOLS = ['http:', 'https:', 'mailto:'];

/** Returns a safe URL or '#' when the protocol is not allowed. */
export function safeHref(url: string | undefined): string {
  if (!url) return '#';
  const trimmed = url.trim();
  if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed, 'https://make2pdf.local');
    if (ALLOWED_PROTOCOLS.includes(parsed.protocol)) return trimmed;
  } catch {
    return '#';
  }
  return '#';
}

export function extractDocumentName(
  markdown: string,
  fallback = 'Untitled.md'
): string {
  const h1 = markdown.match(/^#{1,6}\s+(.+)$/m)?.[1]?.trim();
  if (!h1) return fallback;
  return `${h1.replace(/[\\/:*?"<>|]/g, '').slice(0, 60) || 'Untitled'}.md`;
}

export function toSafeFilename(name: string, extension: string): string {
  const base = name.replace(/\.(md|markdown)$/i, '').replace(/[\\/:*?"<>|]/g, '');
  return `${base || 'document'}.${extension}`;
}

export function getDocumentStats(content: string) {
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  return {
    words,
    characters: content.length,
    lines: content ? content.split('\n').length : 0,
    readingMinutes: Math.max(1, Math.ceil(words / 220)),
    estimatedPages: Math.max(1, Math.ceil(words / 450)),
  };
}
