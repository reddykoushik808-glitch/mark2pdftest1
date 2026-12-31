import type {
  DocumentTokens,
  PageSize,
  ThemeId,
  ThemePreset,
  TokenOverrides,
} from '../types/document';

export const DEFAULT_TOKENS: DocumentTokens = {
  bg: '#ffffff',
  text: '#242424',
  heading: '#171717',
  muted: '#6b7280',
  link: '#176b39',
  border: '#e1e3e1',
  codeBg: '#edf2e9',
  codeText: '#1f1f1f',
  tableHeaderBg: '#e4eddf',
  quoteAccent: '#176b39',
  accent: '#176b39',
  fontFamily: 'Inter, "Google Sans Text", "Segoe UI", Roboto, Arial, sans-serif',
  fontSize: 11,
  headingScale: 1.24,
  lineHeight: 1.7,
  headingWeight: 700,
  paragraphSpacing: 12,
  codeFontFamily: '"JetBrains Mono", "SFMono-Regular", Consolas, monospace',
  codeFontSize: 9.5,
  pagePadding: 18,
  contentWidth: 640,
  headingSpacing: 20,
  borderRadius: 8,
  tableCellPadding: 9,
};

export const THEME_PRESETS: Record<ThemeId, ThemePreset> = {
  editorial: {
    id: 'editorial',
    name: 'Editorial',
    description: 'Georgia typography, sage accents, and warm table headers.',
    tokens: {
      ...DEFAULT_TOKENS,
      fontFamily: 'Georgia, "Times New Roman", serif',
      headingScale: 1.36,
      lineHeight: 1.55,
      accent: '#587252',
      link: '#46634c',
      quoteAccent: '#587252',
      border: '#d9d3c7',
      tableHeaderBg: '#eee8dd',
    },
  },
  classic: {
    id: 'classic',
    name: 'Classic',
    description: 'Timeless serif typography for reports and prose.',
    tokens: {
      ...DEFAULT_TOKENS,
      fontFamily: 'Georgia, "Times New Roman", Cambria, serif',
      fontSize: 11.5,
      headingScale: 1.26,
      headingWeight: 700,
      link: '#176b39',
      accent: '#176b39',
      heading: '#111827',
      border: '#d9dde3',
      quoteAccent: '#247447',
    },
  },
  modern: {
    id: 'modern',
    name: 'Modern',
    description: 'Clean sans-serif with muted green accents.',
    tokens: {
      ...DEFAULT_TOKENS,
      fontFamily: 'Inter, "Google Sans Text", "Segoe UI", Roboto, sans-serif',
      heading: '#1f1f1f',
      link: '#176b39',
      accent: '#237343',
      quoteAccent: '#176b39',
      headingWeight: 650,
      lineHeight: 1.65,
      borderRadius: 10,
    },
  },
  minimal: {
    id: 'minimal',
    name: 'Minimal',
    description: 'Restrained monochrome with generous whitespace.',
    tokens: {
      ...DEFAULT_TOKENS,
      fontFamily: '"Google Sans Text", Inter, Roboto, Arial, sans-serif',
      heading: '#1f1f1f',
      text: '#292929',
      muted: '#727676',
      link: '#1f1f1f',
      accent: '#444746',
      quoteAccent: '#727676',
      border: '#e1e3e1',
      codeBg: '#f8fafd',
      tableHeaderBg: '#f8fafd',
      borderRadius: 2,
      tableCellPadding: 8,
    },
  },
  academic: {
    id: 'academic',
    name: 'Academic',
    description: 'Structured serif layout for papers and theses.',
    tokens: {
      ...DEFAULT_TOKENS,
      fontFamily: '"Times New Roman", Georgia, Cambria, serif',
      fontSize: 12,
      lineHeight: 1.85,
      headingScale: 1.22,
      headingWeight: 700,
      heading: '#152e4d',
      link: '#247447',
      accent: '#247447',
      quoteAccent: '#247447',
      contentWidth: 620,
      paragraphSpacing: 14,
      borderRadius: 0,
    },
  },
  developer: {
    id: 'developer',
    name: 'Developer',
    description: 'Technical documentation with crisp code blocks.',
    tokens: {
      ...DEFAULT_TOKENS,
      fontFamily: '"Google Sans Text", Inter, "Segoe UI", Roboto, sans-serif',
      fontSize: 10.5,
      lineHeight: 1.6,
      headingScale: 1.2,
      heading: '#001944',
      link: '#176b39',
      accent: '#247447',
      quoteAccent: '#247447',
      codeBg: '#edf2e9',
      codeText: '#001944',
      codeFontSize: 9,
      tableHeaderBg: '#e9eef6',
      border: '#dde3ea',
      borderRadius: 6,
    },
  },
  elegant: {
    id: 'elegant',
    name: 'Elegant',
    description: 'Warm editorial tones with refined contrast.',
    tokens: {
      ...DEFAULT_TOKENS,
      fontFamily: 'Georgia, "Iowan Old Style", "Palatino Linotype", serif',
      fontSize: 11.5,
      lineHeight: 1.75,
      headingScale: 1.28,
      heading: '#3a2315',
      text: '#352c26',
      muted: '#7c6b60',
      link: '#96490a',
      accent: '#96490a',
      quoteAccent: '#9a4600',
      border: '#e8dcd1',
      codeBg: '#faf3ec',
      codeText: '#3a2315',
      tableHeaderBg: '#faf3ec',
      borderRadius: 4,
    },
  },
  'dark-document': {
    id: 'dark-document',
    name: 'Dark Document',
    description: 'Low-glare dark paper for screen reading.',
    tokens: {
      ...DEFAULT_TOKENS,
      bg: '#131314',
      text: '#e3e3e3',
      heading: '#f2f2f2',
      muted: '#a8a9ad',
      link: '#a8c7fa',
      accent: '#a8c7fa',
      quoteAccent: '#a8c7fa',
      border: '#3c4043',
      codeBg: '#1e1f20',
      codeText: '#e3e3e3',
      tableHeaderBg: '#1e1f20',
    },
  },
};

export const FONT_OPTIONS = [
  { label: 'Inter / Google Sans Text', value: DEFAULT_TOKENS.fontFamily },
  { label: 'Georgia (Serif)', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Georgia, serif' },
  { label: 'System UI', value: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
  { label: 'Roboto / Arial', value: 'Roboto, Arial, Helvetica, sans-serif' },
] as const;

export const CODE_FONT_OPTIONS = [
  { label: 'JetBrains Mono', value: DEFAULT_TOKENS.codeFontFamily },
  { label: 'SF Mono / Consolas', value: '"SFMono-Regular", Consolas, monospace' },
  { label: 'Courier New', value: '"Courier New", Courier, monospace' },
] as const;

/** Precedence: default tokens -> selected theme -> user overrides. */
export function resolveTokens(
  themeId: ThemeId,
  overrides: TokenOverrides = {}
): DocumentTokens {
  const theme = THEME_PRESETS[themeId] ?? THEME_PRESETS.modern;
  const merged: DocumentTokens = { ...DEFAULT_TOKENS, ...theme.tokens };
  for (const key of Object.keys(overrides) as (keyof DocumentTokens)[]) {
    const value = overrides[key];
    if (value !== undefined && value !== null && value !== '') {
      // TypeScript cannot narrow indexed assignment across union value types.
      (merged as unknown as Record<string, unknown>)[key] = value;
    }
  }
  return merged;
}

export const PAGE_WIDTH_MM: Record<PageSize, number> = {
  A4: 210,
  Letter: 215.9,
};

export function tokensToCssVariables(
  tokens: DocumentTokens,
  pageSize: PageSize
): Record<string, string> {
  const h = (step: number) => `${(tokens.headingScale ** step).toFixed(3)}em`;
  return {
    '--doc-bg': tokens.bg,
    '--doc-text': tokens.text,
    '--doc-heading': tokens.heading,
    '--doc-muted': tokens.muted,
    '--doc-link': tokens.link,
    '--doc-border': tokens.border,
    '--doc-code-bg': tokens.codeBg,
    '--doc-code-text': tokens.codeText,
    '--doc-table-header-bg': tokens.tableHeaderBg,
    '--doc-quote-accent': tokens.quoteAccent,
    '--doc-accent': tokens.accent,
    '--doc-font-family': tokens.fontFamily,
    '--doc-font-size': `${tokens.fontSize}pt`,
    '--doc-line-height': String(tokens.lineHeight),
    '--doc-heading-weight': String(tokens.headingWeight),
    '--doc-paragraph-spacing': `${tokens.paragraphSpacing}px`,
    '--doc-code-font-family': tokens.codeFontFamily,
    '--doc-code-font-size': `${tokens.codeFontSize}pt`,
    '--doc-page-width': `${PAGE_WIDTH_MM[pageSize]}mm`,
    '--doc-page-padding': `${tokens.pagePadding}mm`,
    '--doc-content-width': `${tokens.contentWidth}px`,
    '--doc-heading-spacing': `${tokens.headingSpacing}px`,
    '--doc-border-radius': `${tokens.borderRadius}px`,
    '--doc-table-cell-padding': `${tokens.tableCellPadding}px`,
    '--doc-h1-size': h(4),
    '--doc-h2-size': h(2.7),
    '--doc-h3-size': h(2),
    '--doc-h4-size': h(1.5),
    '--doc-h5-size': h(1.2),
    '--doc-h6-size': h(1),
  };
}

/**
 * Scope user CSS to `.doc-scope` and block escape vectors (@import, url(),
 * expression, javascript:, </style>). Returns safe CSS text for a <style> node.
 */
export function scopeCustomCss(input: string, scope = '.doc-scope'): string {
  if (!input || !input.trim()) return '';
  const cleaned = input
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/url\s*\([^)]*\)/gi, '');

  return scopeBlock(cleaned, scope);
}

function scopeBlock(css: string, scope: string): string {
  const out: string[] = [];
  let i = 0;
  const n = css.length;

  while (i < n) {
    // Skip whitespace
    while (i < n && /\s/.test(css[i])) i++;
    if (i >= n) break;

    const start = i;
    let depth = 0;
    let quote: string | null = null;
    while (i < n) {
      const ch = css[i];
      if (quote) {
        if (ch === '\\') i += 2;
        else if (ch === quote) quote = null;
        else i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        i++;
        continue;
      }
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          i++;
          break;
        }
      }
      i++;
    }
    const header = css.slice(start, i).trim();
    const open = header.indexOf('{');
    if (open === -1) continue; // Drop stray declarations / trailing text.
    const prelude = header.slice(0, open).trim();
    const body = header.slice(open + 1).replace(/\}\s*$/, '').trim();
    if (!prelude || !body) continue;

    if (prelude.startsWith('@')) {
      const atName = prelude.split(/[\s(]/)[0].toLowerCase();
      // Only conditional group at-rules may contain scoped style rules.
      if (
        atName === '@media' ||
        atName === '@supports' ||
        atName === '@container' ||
        atName === '@layer'
      ) {
        const inner = scopeBlock(body, scope);
        if (inner) out.push(`${prelude} {\n${inner}\n}`);
      }
      // @page, @keyframes, @font-face and other at-rules are intentionally ignored.
      continue;
    }

    const scopedSelectors = prelude
      .split(',')
      .map((selector) => selector.trim())
      .filter(Boolean)
      .filter((selector) => !/^(html|body|:root)$/i.test(selector))
      .map((selector) => {
        if (selector === '&' || selector.startsWith('&')) {
          return scope + selector.slice(1);
        }
        return `${scope} ${selector}`;
      })
      .join(', ');
    if (!scopedSelectors) continue;
    out.push(`${scopedSelectors} {\n${body}\n}`);
  }
  return out.join('\n');
}
