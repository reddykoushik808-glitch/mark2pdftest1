import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import type { Root } from 'mdast';
import { remarkFileTables } from './file-tables';
import { PAGE_BREAK, type DocumentRecord, type DocumentTokens, type LocalImage } from '../types/document';

export function remarkPageBreaks() {
  return (tree: Root) => {
    tree.children = tree.children.map(node => node.type === 'html' && node.value.trim() === PAGE_BREAK
      ? { type: 'thematicBreak', position: node.position, data: { hProperties: { className: ['manual-page-break'] } } }
      : node);
  };
}

export function parseMarkdownAst(markdown: string): Root {
  const processor = unified().use(remarkParse).use(remarkGfm).use(remarkFileTables).use(remarkPageBreaks);
  return processor.runSync(processor.parse(markdown));
}

export const templateFields = (source: string) =>
  [...new Set([...source.matchAll(/\{\{\s*([\w -]+?)\s*\}\}/g)].map(match => match[1]))];

export function fillTemplate(source: string, values: Record<string, string>) {
  return source.replace(/\{\{\s*([\w -]+?)\s*\}\}/g, (placeholder, key: string) => {
    const value = Object.hasOwn(values, key) ? values[key].trim() : '';
    return value ? value.replace(/[\\`*_{}[\]()#+!<>|&~-]/g, '\\$&') : placeholder;
  });
}

export interface Finding {
  message: string;
  line?: number;
}

function luminance(color: string) {
  const match = /^#([a-f0-9]{3}|[a-f0-9]{6})$/i.exec(color);
  if (!match) return undefined;
  const hex = match[1].length === 3 ? match[1].replace(/./g, '$&$&') : match[1];
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
    const channel = parseInt(hex.slice(index * 2, index * 2 + 2), 16) / 255;
    return sum + weight * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  }, 0);
}

export function inspectDocument(doc: DocumentRecord, tokens: DocumentTokens, tree = parseMarkdownAst(doc.content)) {
  const findings: Finding[] = [];
  let depth = 0;
  function walk(node: Root | Root['children'][number]) {
    const line = node.position?.start.line;
    if (node.type === 'heading') {
      if (node.depth > depth + 1) findings.push({ message: 'Heading skips a level.', line });
      depth = node.depth;
    }
    if (node.type === 'image' || node.type === 'imageReference') {
      if (!node.alt?.trim()) findings.push({ message: 'Image is missing alt text.', line });
      if (node.type === 'image' && node.url.startsWith('mark2pdf-images/') && !doc.images?.[node.url]) {
        findings.push({ message: 'Local image is missing from this document.', line });
      }
    }
    if ('children' in node) {
      for (const child of node.children) walk(child as Root['children'][number]);
    }
  }
  walk(tree);
  const lines = doc.content.split('\n');
  for (const field of templateFields(doc.content)) {
    findings.push({ message: `Fill in “${field}”.`, line: lines.findIndex(line => templateFields(line).includes(field)) + 1 });
  }
  const background = luminance(tokens.bg);
  for (const [label, foreground] of [['Body', tokens.text], ['Heading', tokens.heading], ['Link', tokens.link]]) {
    const light = luminance(foreground);
    if (light !== undefined && background !== undefined && (Math.max(light, background) + 0.05) / (Math.min(light, background) + 0.05) < 4.5) {
      findings.push({ message: `${label} color has low contrast against the paper.` });
    }
  }
  return findings;
}

export async function readLocalImage(file: File): Promise<LocalImage> {
  if (!['image/png', 'image/jpeg', 'image/gif', 'image/bmp'].includes(file.type)) {
    throw new Error('Choose a PNG, JPEG, GIF, or BMP image.');
  }
  if (file.size > 10_000_000) throw new Error('Choose an image under 10 MB.');
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read this image.'));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = data;
  await image.decode();
  if (image.naturalWidth > 50_000 || image.naturalHeight > 50_000) throw new Error('Image dimensions are too large.');
  return { data, width: image.naturalWidth, height: image.naturalHeight };
}
