import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { Packer } from 'docx';
import {
  buildDocxBuffer,
  buildDocument,
  parseMarkdownAst,
} from '../src/features/docs/export/markdown-to-docx.ts';
import { resolveTokens } from '../src/features/docs/themes/tokens.ts';
import { SAMPLE_README } from '../src/features/docs/utils/markdown.ts';

/** Minimal ZIP local-header reader for verifying generated DOCX XML in tests. */
function readZipEntry(buffer, entryName) {
  let offset = 0;
  while (offset + 30 < buffer.length) {
    if (buffer.readUInt32LE(offset) !== 0x04034b50) break;
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const name = buffer.toString('utf8', offset + 30, offset + 30 + nameLen);
    const dataStart = offset + 30 + nameLen + extraLen;
    if (name === entryName) {
      const data = buffer.subarray(dataStart, dataStart + compressedSize);
      return method === 8 ? inflateRawSync(data).toString('utf8') : data.toString('utf8');
    }
    offset = dataStart + compressedSize;
  }
  return null;
}

test('parses Markdown AST with GFM tables and task lists', () => {
  const ast = parseMarkdownAst(SAMPLE_README);
  const types = ast.children.map((n) => n.type);
  assert.ok(types.includes('heading'));
  assert.ok(types.includes('paragraph'));
  assert.ok(types.includes('table'));
  assert.ok(types.includes('code'));
  assert.ok(types.includes('blockquote'));
  assert.ok(types.includes('list'));
});

test('exports the file listing with outside borders and interior grid lines', async () => {
  const input = '~~~text\n.env  Local settings\nserver/\n  index.js  API routes\n~~~';
  const buffer = await buildDocxBuffer(input, resolveTokens('modern'));
  const xml = readZipEntry(buffer, 'word/document.xml');
  assert.equal(xml.match(/<w:tr>/g)?.length, 4);
  assert.match(xml, /API routes/);
  const borders = xml.match(/<w:tblBorders>(.*?)<\/w:tblBorders>/s)?.[1];
  for (const edge of ['top', 'bottom', 'left', 'right', 'insideH', 'insideV']) {
    assert.match(borders, new RegExp('<w:' + edge + ' [^>]*w:val="single"'));
  }
});

test('builds a valid, non-empty editable DOCX containing formatted content', async () => {
  const tokens = resolveTokens('modern', { link: '#0b57d0' });
  const doc = buildDocument(SAMPLE_README, tokens, 'A4');
  assert.ok(doc);

  const buffer = await buildDocxBuffer(SAMPLE_README, tokens, 'A4');
  assert.equal(buffer.subarray(0, 2).toString('ascii'), 'PK');
  assert.ok(buffer.length > 2000, 'DOCX should contain real content');

  const documentXml = readZipEntry(buffer, 'word/document.xml');
  assert.ok(documentXml, 'word/document.xml must exist');
  assert.match(documentXml, /Make 2 PDF/);
  assert.match(documentXml, /Project title|Features/);
  assert.match(documentXml, /<w:tbl>/, 'table should be represented');
  assert.match(documentXml, /pnpm install/, 'code block should be present');
  assert.match(documentXml, /0B57D0|0b57d0/, 'design token color should be applied');
});

test('embeds local images, manual breaks, numbered footers and asymmetric margins', async () => {
  const path = 'mark2pdf-images/logo';
  const content = '# Proposal\n\n![](' + path + ')\n\n<!-- pagebreak -->\n\n| A | B |\n| --- | --- |\n| C | D |';
  const result = buildDocument(content, resolveTokens('editorial'), 'A4', {
    images: { [path]: { data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aE90AAAAASUVORK5CYII=', width: 1, height: 1 } },
    layout: { margins: { top: 12, bottom: 18, left: 25, right: 30 }, pageNumbers: true, repeatTableHeaders: false },
  });
  const buffer = await Packer.toBuffer(result);
  const xml = readZipEntry(buffer, 'word/document.xml');
  assert.match(xml, /<w:drawing>/);
  assert.match(xml, /<w:br w:type="page"/);
  assert.match(xml, /w:left="1417"/);
  assert.match(xml, /w:right="1701"/);
  assert.match(xml, /<w:tblHeader w:val="off"\/>/);
  assert.match(readZipEntry(buffer, 'word/footer1.xml'), /PAGE/);
});

test('maps Letter page size and custom font tokens into DOCX styles', async () => {
  const tokens = resolveTokens('academic', {
    fontFamily: 'Georgia, serif',
    pagePadding: 25,
    fontSize: 12,
  });
  const buffer = await buildDocxBuffer('# Title\n\nBody text', tokens, 'Letter');
  const documentXml = readZipEntry(buffer, 'word/document.xml');
  assert.ok(documentXml);
  assert.match(documentXml, /Title/);
  assert.match(documentXml, /Body text/);
  const stylesXml = readZipEntry(buffer, 'word/styles.xml');
  assert.ok(stylesXml);
  assert.match(stylesXml, /Georgia/);
});
