import test from 'node:test';
import assert from 'node:assert/strict';
import { enforceBatchLimit, MAX_BATCH_NOVELS, parseNovel } from '../src/parser.mjs';
import { buildPrintableBookHtml } from '../src/pdf-engine.mjs';

test('splits Arabic chapters accurately from raw text', () => {
  const novel = parseNovel({
    fileName: 'رحلة_النور.txt',
    content: 'الفصل 1: البداية\nنص الفصل الأول.\n\nالفصل 2: النهاية\nنص الفصل الثاني.',
  });
  assert.equal(novel.title, 'رحلة النور');
  assert.equal(novel.chapters.length, 2);
  assert.equal(novel.chapters[0].title, 'الفصل 1: البداية');
  assert.equal(novel.chapters[1].title, 'الفصل 2: النهاية');
});

test('enforces 100-novel batch limit cleanly', () => {
  const many = Array.from({ length: 125 }, (_, i) => ({ id: i }));
  const res = enforceBatchLimit(many);
  assert.equal(res.max, MAX_BATCH_NOVELS);
  assert.equal(res.items.length, 100);
  assert.equal(res.truncated, 25);
});

test('builds print-ready RTL HTML/PDF with cover, TOC, and escaped text', () => {
  const n1 = parseNovel({ fileName: 'رواية 1.txt', content: 'الفصل 1\n<script>alert(1)</script> مرحباً' });
  const html = buildPrintableBookHtml([n1], { theme: 'sepia', includeCover: true, includeToc: true });
  assert.ok(html.includes('dir="rtl"'));
  assert.ok(html.includes('فهرس المحتويات'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});
