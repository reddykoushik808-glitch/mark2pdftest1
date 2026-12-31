import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPageCss } from '../src/features/docs/export/pdf.ts';
import { createDocument } from '../src/features/docs/storage/database.ts';
import { resolveTokens } from '../src/features/docs/themes/tokens.ts';
import { resolvePrintLayout } from '../src/features/docs/types/document.ts';
import { fillTemplate, inspectDocument, parseMarkdownAst, templateFields } from '../src/features/docs/utils/publishing.ts';

test('fills repeated fields and reports unresolved fields, alt text, and heading levels', () => {
  const source = '# {{Client name}}\n\n{{Client name}}\n\n### {{Project title}}\n\n![](mark2pdf-images/missing)';
  assert.deepEqual(templateFields(source), ['Client name', 'Project title']);
  const content = fillTemplate(source, { 'Client name': 'Example Co' });
  assert.equal(content.match(/Example Co/g).length, 2);
  const findings = inspectDocument(createDocument({ content }), resolveTokens('editorial', { text: '#eeeeee' }));
  assert.deepEqual(findings.map(finding => finding.line), [5, 7, 7, 5, undefined]);
});

test('keeps literal break markers in code and applies PDF margin and numbering rules', () => {
  const root = parseMarkdownAst('~~~md\n<!-- pagebreak -->\n~~~\n\n<!-- pagebreak -->');
  assert.equal(root.children[0].type, 'code');
  assert.deepEqual(root.children[1].data.hProperties.className, ['manual-page-break']);
  const tokens = resolveTokens('editorial');
  const layout = resolvePrintLayout({ margins: { top: 10, right: 20, bottom: 30, left: 40 }, pageNumbers: true }, tokens.pagePadding);
  const css = buildPageCss('A4', tokens, layout);
  assert.match(css, /margin: 10mm 20mm 30mm 40mm/);
  assert.match(css, /counter\(page\)/);
  assert.match(css, /table-header-group/);
});
