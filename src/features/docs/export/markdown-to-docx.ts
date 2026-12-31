import { parseMarkdownAst } from '../utils/publishing';
export { parseMarkdownAst } from '../utils/publishing';
import {
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  Footer,
  ImageRun,
  PageBreak,
  PageNumber,
  AlignmentType,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type {
  BlockContent,
  DefinitionContent,
  Heading,
  List,
  ListItem,
  Paragraph as MdastParagraph,
  PhrasingContent,
  Table as MdastTable,
} from 'mdast';
import { safeHref } from '../utils/markdown';
import { resolvePrintLayout, type DocumentRecord, type DocumentTokens, type PageSize } from '../types/document';
import { PAGE_WIDTH_MM } from '../themes/tokens';

type Child = BlockContent | DefinitionContent;

const HEADING_LEVELS: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  1: HeadingLevel.HEADING_1,
  2: HeadingLevel.HEADING_2,
  3: HeadingLevel.HEADING_3,
  4: HeadingLevel.HEADING_4,
  5: HeadingLevel.HEADING_5,
  6: HeadingLevel.HEADING_6,
};

const MM_TO_TWIPS = 56.6929;
const PX_TO_TWIPS = 15;

function hex(color: string): string {
  return color.replace('#', '').slice(0, 6).toUpperCase();
}

function halfPoints(pt: number): number {
  return Math.max(8, Math.round(pt * 2));
}

type WordOptions = Pick<DocumentRecord, 'images' | 'layout'>;
type Run = TextRun | ExternalHyperlink | ImageRun;
interface ExportContext {
  images: DocumentRecord['images'];
  maxImageWidth: number;
  maxImageHeight: number;
  repeatTableHeaders: boolean;
}

interface RunContext {
  bold?: boolean;
  italics?: boolean;
  strike?: boolean;
  code?: boolean;
  color?: string;
  output?: ExportContext;
  size?: number;
}

function inlineRuns(
  nodes: PhrasingContent[],
  tokens: DocumentTokens,
  context: RunContext = {}
): Run[] {
  const result: Run[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case 'text':
        result.push(
          new TextRun({
            text: node.value,
            bold: context.bold,
            italics: context.italics,
            strike: context.strike,
            font: context.code ? tokens.codeFontFamily : tokens.fontFamily,
            size: halfPoints(
              context.size ?? (context.code ? tokens.codeFontSize : tokens.fontSize)
            ),
            color: hex(context.color ?? tokens.text),
          })
        );
        break;
      case 'strong':
        result.push(...inlineRuns(node.children, tokens, { ...context, bold: true }));
        break;
      case 'emphasis':
        result.push(...inlineRuns(node.children, tokens, { ...context, italics: true }));
        break;
      case 'delete':
        result.push(...inlineRuns(node.children, tokens, { ...context, strike: true }));
        break;
      case 'inlineCode':
        result.push(
          new TextRun({
            text: node.value,
            font: tokens.codeFontFamily,
            size: halfPoints(tokens.codeFontSize),
            color: hex(tokens.codeText),
            shading: {
              type: ShadingType.CLEAR,
              fill: hex(tokens.codeBg),
              color: 'auto',
            },
          })
        );
        break;
      case 'link': {
        const href = safeHref(node.url);
        const children = inlineRuns(node.children, tokens, {
          ...context,
          color: tokens.link,
        });
        const runs = children.filter((c): c is TextRun => c instanceof TextRun);
        if (href !== '#' && runs.length) {
          result.push(new ExternalHyperlink({ link: href, children: runs }), ...children.filter(child => child instanceof ImageRun));
        } else {
          result.push(...children);
        }
        break;
      }
      case 'image': {
        const alt = node.alt || node.title || 'Image';
        const image = context.output?.images?.[node.url];
        if (image && context.output) {
          const type = image.data.slice(11, image.data.indexOf(';')) as 'png' | 'jpeg' | 'gif' | 'bmp';
          const width = Math.max(1, Math.floor(Math.min(image.width, context.output.maxImageWidth, context.output.maxImageHeight * image.width / image.height)));
          result.push(new ImageRun({
            type: type === 'jpeg' ? 'jpg' : type,
            data: Uint8Array.from(atob(image.data.split(',')[1]), character => character.charCodeAt(0)),
            transformation: { width, height: Math.max(1, Math.round(width * image.height / image.width)) },
            altText: { name: alt, title: alt, description: node.alt ?? '' },
          }));
          break;
        }
        result.push(
          new TextRun({
            text: `[Image: ${alt}${safeHref(node.url) !== '#' ? ` — ${node.url}` : ''}]`,
            italics: true,
            color: hex(tokens.muted),
            size: halfPoints(tokens.fontSize),
          })
        );
        break;
      }
      case 'break':
        result.push(new TextRun({ break: 1 }));
        break;
      case 'html':
        // Raw HTML is intentionally ignored for security.
        break;
      default:
        if ('children' in node && Array.isArray(node.children)) {
          result.push(
            ...inlineRuns(node.children as PhrasingContent[], tokens, context)
          );
        }
    }
  }
  return result;
}

function paragraphOptions(tokens: DocumentTokens) {
  return {
    spacing: {
      after: Math.round(tokens.paragraphSpacing * PX_TO_TWIPS),
      line: Math.round(tokens.lineHeight * 240),
      lineRule: 'auto' as const,
    },
  };
}

function headingFontSize(depth: number, tokens: DocumentTokens): number {
  return tokens.fontSize * tokens.headingScale ** (5 - depth);
}

function convertBlocks(
  children: Child[],
  tokens: DocumentTokens,
  output: ExportContext,
  listLevel = 0
): Array<Paragraph | Table> {
  const blocks: Array<Paragraph | Table> = [];

  for (const node of children) {
    switch (node.type) {
      case 'heading': {
        const heading = node as Heading;
        blocks.push(
          new Paragraph({
            keepNext: true,
            heading: HEADING_LEVELS[heading.depth] ?? HeadingLevel.HEADING_6,
            spacing: {
              before: Math.round(tokens.headingSpacing * PX_TO_TWIPS),
              after: Math.round(tokens.paragraphSpacing * PX_TO_TWIPS),
              line: Math.round(tokens.lineHeight * 240),
              lineRule: 'auto',
            },
            children: inlineRuns(heading.children, tokens, {
              output,
              color: tokens.heading,
              bold: true,
              size: Math.min(30, headingFontSize(heading.depth, tokens)),
            }),
          })
        );
        break;
      }
      case 'paragraph': {
        const paragraph = node as MdastParagraph;
        blocks.push(
          new Paragraph({
            ...paragraphOptions(tokens),
            children: inlineRuns(paragraph.children, tokens, { output }),
          })
        );
        break;
      }
      case 'blockquote':
        for (const child of node.children as Child[]) {
          if (child.type === 'paragraph') {
            blocks.push(
              new Paragraph({
                ...paragraphOptions(tokens),
                indent: { left: Math.round(tokens.paragraphSpacing * PX_TO_TWIPS) },
                border: {
                  left: {
                    style: BorderStyle.SINGLE,
                    size: 12,
                    color: hex(tokens.quoteAccent),
                    space: 8,
                  },
                },
                children: inlineRuns((child as MdastParagraph).children, tokens, { output }),
              })
            );
          } else {
            blocks.push(...convertBlocks([child], tokens, output));
          }
        }
        break;
      case 'code':
        for (const line of node.value.split('\n')) {
          blocks.push(
            new Paragraph({
              spacing: { after: 0, line: 240, lineRule: 'auto' },
              shading: {
                type: ShadingType.CLEAR,
                fill: hex(tokens.codeBg),
                color: 'auto',
              },
              indent: { left: 120, right: 120 },
              children: [
                new TextRun({
                  text: line || ' ',
                  font: tokens.codeFontFamily,
                  size: halfPoints(tokens.codeFontSize),
                  color: hex(tokens.codeText),
                }),
              ],
            })
          );
        }
        break;
      case 'list': {
        const list = node as List;
        const indent = Math.round((listLevel + 1) * 360);
        let orderedIndex = list.start ?? 1;
        for (const item of list.children as ListItem[]) {
          const [first, ...rest] = item.children as Child[];
          const isTask = typeof item.checked === 'boolean';
          const marker = isTask
            ? item.checked
              ? '☑ '
              : '☐ '
            : list.ordered
              ? `${orderedIndex++}. `
              : '• ';

          if (first && first.type === 'paragraph') {
            blocks.push(
              new Paragraph({
                ...paragraphOptions(tokens),
                indent: { left: indent, hanging: 240 },
                children: [
                  new TextRun({
                    text: marker,
                    color: hex(tokens.accent),
                    font: tokens.fontFamily,
                    size: halfPoints(tokens.fontSize),
                  }),
                  ...inlineRuns((first as MdastParagraph).children, tokens, { output }),
                ],
              })
            );
          } else if (first) {
            blocks.push(
              ...convertBlocks([first], tokens, output, listLevel + 1)
            );
          }
          if (rest.length) {
            blocks.push(...convertBlocks(rest, tokens, output, listLevel + 1));
          }
        }
        break;
      }
      case 'table': {
        const table = node as MdastTable;
        const colCount = table.align?.length || 1;
        const rows = table.children.map((row, rowIndex) =>
          new TableRow({
            tableHeader: output.repeatTableHeaders && rowIndex === 0,
            children: row.children.map((cell) => {
              const children = inlineRuns(cell.children as PhrasingContent[], tokens, {
                output,
                color: rowIndex === 0 ? tokens.heading : tokens.text,
              });
              return new TableCell({
                shading:
                  rowIndex === 0
                    ? {
                        type: ShadingType.CLEAR,
                        fill: hex(tokens.tableHeaderBg),
                        color: 'auto',
                      }
                    : undefined,
                margins: {
                  top: Math.round(tokens.tableCellPadding * PX_TO_TWIPS),
                  bottom: Math.round(tokens.tableCellPadding * PX_TO_TWIPS),
                  left: Math.round(tokens.tableCellPadding * PX_TO_TWIPS),
                  right: Math.round(tokens.tableCellPadding * PX_TO_TWIPS),
                },
                children: [
                  new Paragraph({
                    spacing: { after: 0, line: 240, lineRule: 'auto' },
                    children: children.length
                      ? children
                      : [new TextRun({ text: '' })],
                  }),
                ],
              });
            }),
          })
        );
        if (rows.length) {
          const rule = { style: BorderStyle.SINGLE, size: 6, color: hex(tokens.muted) };
          blocks.push(
            new Table({
              borders: {
                top: rule, bottom: rule, left: rule, right: rule,
                insideHorizontal: rule, insideVertical: rule,
              },
              width: { size: 100, type: WidthType.PERCENTAGE },
              columnWidths: Array.from({ length: colCount }, () =>
                Math.floor(100 / colCount)
              ),
              rows,
            })
          );
        }
        break;
      }
      case 'thematicBreak':
        if (node.data?.hProperties?.className?.includes('manual-page-break')) {
          blocks.push(new Paragraph({ children: [new PageBreak()] }));
          break;
        }
        blocks.push(
          new Paragraph({
            spacing: { before: 120, after: 120 },
            border: {
              bottom: {
                style: BorderStyle.SINGLE,
                size: 4,
                color: hex(tokens.border),
                space: 1,
              },
            },
            children: [new TextRun({ text: '' })],
          })
        );
        break;
      case 'definition':
      case 'footnoteDefinition':
      case 'html':
        // Ignored intentionally (raw HTML is untrusted).
        break;
      default:
        break;
    }
  }
  return blocks;
}

/** Build a real editable Word document from Markdown and design tokens. */
export function buildDocument(
  markdown: string,
  tokens: DocumentTokens,
  pageSize: PageSize = 'A4',
  options: WordOptions = {}
): Document {
  const tree = parseMarkdownAst(markdown);
  const layout = resolvePrintLayout(options.layout, tokens.pagePadding);
  const margin = Object.fromEntries(Object.entries(layout.margins).map(([side, size]) => [side, Math.round(size * MM_TO_TWIPS)]));
  const maxImageWidth = Math.floor((PAGE_WIDTH_MM[pageSize] - layout.margins.left - layout.margins.right) * MM_TO_TWIPS / PX_TO_TWIPS);
  const height = pageSize === 'A4' ? 297 : 279.4;
  const maxImageHeight = Math.floor((height - layout.margins.top - layout.margins.bottom) * MM_TO_TWIPS / PX_TO_TWIPS);
  return new Document({
    creator: 'Make 2 PDF',
    title: 'Make 2 PDF Document',
    styles: {
      default: {
        document: {
          run: {
            font: tokens.fontFamily,
            size: halfPoints(tokens.fontSize),
            color: hex(tokens.text),
          },
          paragraph: paragraphOptions(tokens),
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size:
              pageSize === 'Letter'
                ? { width: 12240, height: 15840 }
                : { width: 11906, height: 16838 },
            margin: { ...margin, footer: Math.round(layout.margins.bottom * MM_TO_TWIPS / 2) },
          },
        },
        footers: layout.pageNumbers ? { default: new Footer({ children: [new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ children: [PageNumber.CURRENT] })],
        })] }) } : undefined,
        children: convertBlocks(tree.children as Child[], tokens, { images: options.images, maxImageWidth, maxImageHeight, repeatTableHeaders: layout.repeatTableHeaders }),
      },
    ],
  });
}

export async function buildDocxBuffer(
  markdown: string,
  tokens: DocumentTokens,
  pageSize: PageSize = 'A4'
): Promise<Buffer> {
  return Packer.toBuffer(buildDocument(markdown, tokens, pageSize));
}
