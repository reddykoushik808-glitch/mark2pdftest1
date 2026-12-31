import { z } from 'zod';

export const THEME_IDS = [
  'classic',
  'modern',
  'minimal',
  'academic',
  'developer',
  'elegant',
  'dark-document',
  'editorial',
] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const PAGE_SIZES = ['A4', 'Letter'] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export const INSPECTOR_SECTIONS = [
  'themes',
  'colors',
  'typography',
  'layout',
  'css',
] as const;
export type InspectorSection = (typeof INSPECTOR_SECTIONS)[number];

export const PANEL_TABS = ['editor', 'preview', 'design'] as const;
export type PanelTab = (typeof PANEL_TABS)[number];

export type AppTheme = 'light' | 'dark';
export type SaveStatus = 'saved' | 'saving' | 'error';
export type ExportKind = 'pdf' | 'md' | 'docx';

/** Centralized, strongly typed document design tokens. */
export interface DocumentTokens {
  // Colors
  bg: string;
  text: string;
  heading: string;
  muted: string;
  link: string;
  border: string;
  codeBg: string;
  codeText: string;
  tableHeaderBg: string;
  quoteAccent: string;
  accent: string;

  // Typography
  fontFamily: string;
  fontSize: number; // pt
  headingScale: number; // multiplier per heading step
  lineHeight: number;
  headingWeight: number;
  paragraphSpacing: number; // px
  codeFontFamily: string;
  codeFontSize: number; // pt

  // Layout
  pagePadding: number; // mm
  contentWidth: number; // px max width of content column
  headingSpacing: number; // px
  borderRadius: number; // px
  tableCellPadding: number; // px
}

export type TokenOverrides = Partial<DocumentTokens>;

export interface ThemePreset {
  id: ThemeId;
  name: string;
  description: string;
  tokens: DocumentTokens;
}

export interface DocumentRecord {
  id: string;
  name: string;
  content: string;
  themeId: ThemeId;
  overrides: TokenOverrides;
  customCss: string;
  pageSize: PageSize;
  createdAt: number;
  updatedAt: number;
  layout?: Partial<PrintLayout>;
  images?: Record<string, LocalImage>;
}

export const marginSides = ['top', 'right', 'bottom', 'left'] as const;
export type Margins = Record<(typeof marginSides)[number], number>;
const marginSchema = z.number().min(0).max(50);
const marginsSchema = z.object({ top: marginSchema, right: marginSchema, bottom: marginSchema, left: marginSchema });
const printLayoutSchema = z.object({
  margins: marginsSchema,
  pageNumbers: z.boolean(),
  showPageBreaks: z.boolean(),
  repeatTableHeaders: z.boolean(),
});
export type PrintLayout = z.infer<typeof printLayoutSchema>;
const localImageSchema = z.object({
  data: z.string().regex(/^data:image\/(png|jpeg|gif|bmp);base64,[A-Za-z0-9+/]+={0,2}$/).max(15_000_000),
  width: z.number().int().positive().max(50_000),
  height: z.number().int().positive().max(50_000),
});
export type LocalImage = z.infer<typeof localImageSchema>;
export const localImagesSchema = z.record(z.string().regex(/^mark2pdf-images\/[a-z0-9-]+$/i), localImageSchema);

export function resolvePrintLayout(layout: DocumentRecord['layout'], padding: number): PrintLayout {
  return {
    margins: { top: padding, right: padding, bottom: padding, left: padding },
    pageNumbers: false,
    showPageBreaks: true,
    repeatTableHeaders: true,
    ...layout,
  };
}

export const PAGE_BREAK = '<!-- pagebreak -->';

export interface DocumentMeta {
  id: string;
  name: string;
  updatedAt: number;
  createdAt: number;
}

export interface WorkspacePreferences {
  appTheme: AppTheme;
  tabOrder: PanelTab[];
  editorWidth: number; // percentage of workspace width
  previewWidth: number; // percentage of workspace width
  inspectorCollapsed: boolean;
  activeMobileTab: PanelTab;
  activeSection: InspectorSection;
}

const tokensSchema = z.object({
  bg: z.string().min(1),
  text: z.string().min(1),
  heading: z.string().min(1),
  muted: z.string().min(1),
  link: z.string().min(1),
  border: z.string().min(1),
  codeBg: z.string().min(1),
  codeText: z.string().min(1),
  tableHeaderBg: z.string().min(1),
  quoteAccent: z.string().min(1),
  accent: z.string().min(1),
  fontFamily: z.string().min(1),
  fontSize: z.number().min(7).max(30),
  headingScale: z.number().min(1).max(1.8),
  lineHeight: z.number().min(1).max(2.5),
  headingWeight: z.number().min(300).max(900),
  paragraphSpacing: z.number().min(0).max(48),
  codeFontFamily: z.string().min(1),
  codeFontSize: z.number().min(7).max(20),
  pagePadding: z.number().min(0).max(50),
  contentWidth: z.number().min(400).max(1000),
  headingSpacing: z.number().min(0).max(48),
  borderRadius: z.number().min(0).max(24),
  tableCellPadding: z.number().min(2).max(24),
});

export const tokenOverridesSchema = tokensSchema.partial();

export const documentRecordSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  content: z.string(),
  themeId: z.enum(THEME_IDS),
  overrides: tokenOverridesSchema,
  customCss: z.string().max(100_000),
  pageSize: z.enum(PAGE_SIZES),
  createdAt: z.number(),
  updatedAt: z.number(),
  layout: printLayoutSchema.partial().optional(),
  images: localImagesSchema.optional(),
});

export const preferencesSchema = z.object({
  appTheme: z.enum(['light', 'dark']),
  tabOrder: z.array(z.enum(PANEL_TABS)).length(3),
  editorWidth: z.number().min(20).max(60),
  previewWidth: z.number().min(25).max(65),
  inspectorCollapsed: z.boolean(),
  activeMobileTab: z.enum(PANEL_TABS),
  activeSection: z.enum(INSPECTOR_SECTIONS),
});
