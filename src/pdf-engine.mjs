// Print-Ready RTL Arabic Book & Omnibus PDF HTML Generator (zero external dependencies)
import { escapeHtml } from './parser.mjs';

const THEMES = {
  paper: { bg: '#ffffff', text: '#18181b', muted: '#52525b', accent: '#b45309', border: '#e4e4e7' },
  sepia: { bg: '#f8f2e4', text: '#2c2219', muted: '#6b5946', accent: '#9a3412', border: '#e6d8be' },
  night: { bg: '#111318', text: '#e5e7eb', muted: '#9ca3af', accent: '#f59e0b', border: '#272b36' },
};

function renderParagraphs(body) {
  return String(body ?? '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

/**
 * Build a complete print-ready Arabic RTL HTML document for 1 novel (selected chapters)
 * or a Batch Omnibus of up to 100 novels, ready for native browser PDF export (window.print / Save as PDF).
 */
export function buildPrintableBookHtml(novels, opts = {}) {
  const {
    theme = 'paper',
    fontFamily = "'Amiri', 'Cairo', 'IBM Plex Sans Arabic', Georgia, serif",
    fontSizePt = 13,
    lineHeight = 1.9,
    includeCover = true,
    includeToc = true,
    pageBreakPerChapter = true,
  } = opts;

  const t = THEMES[theme] || THEMES.paper;
  const list = (Array.isArray(novels) ? novels : [novels]).filter((n) => n && n.chapters?.length);
  const isBatch = list.length > 1;
  const docTitle = isBatch ? `مجموعة روايات (${list.length} رواية)` : (list[0]?.title || 'رواية PDF');

  const coverHtml = includeCover
    ? `<section class="cover">
        <div class="cover-badge">NovelPDF Studio</div>
        <h1>${escapeHtml(docTitle)}</h1>
        ${!isBatch && list[0]?.author ? `<p class="author">بقلم: ${escapeHtml(list[0].author)}</p>` : ''}
        <p class="meta">${isBatch ? `${list.length} رواية · ${list.reduce((s, n) => s + n.chapters.length, 0)} فصل` : `${list[0]?.chapters.length ?? 0} فصل`}</p>
      </section>`
    : '';

  const tocHtml = includeToc
    ? `<section class="toc">
        <h2>فهرس المحتويات</h2>
        <ol>
          ${list.map((n, ni) =>
            isBatch
              ? `<li class="toc-novel"><a href="#nov-${ni}"><b>${escapeHtml(n.title)}</b> <span>(${n.chapters.length} فصل)</span></a></li>`
              : n.chapters.map((c, ci) => `<li><a href="#ch-${ni}-${ci}">${escapeHtml(c.title)}</a></li>`).join('')
          ).join('\n')}
        </ol>
      </section>`
    : '';

  const bodyHtml = list.map((n, ni) => `
    <article class="novel" id="nov-${ni}">
      ${isBatch ? `<header class="novel-divider"><h2>${escapeHtml(n.title)}</h2>${n.author ? `<p class="author">${escapeHtml(n.author)}</p>` : ''}</header>` : ''}
      ${n.chapters.map((c, ci) => `
        <section class="chapter ${pageBreakPerChapter ? 'brk' : ''}" id="ch-${ni}-${ci}">
          <h3>${escapeHtml(c.title)}</h3>
          <div class="prose">${renderParagraphs(c.body)}</div>
        </section>
      `).join('\n')}
    </article>
  `).join('\n');

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page { size: A4; margin: 18mm 16mm 20mm 16mm; }
    * { box-sizing: border-box; }
    body { margin: 0; background: ${t.bg}; color: ${t.text}; font-family: ${fontFamily}; font-size: ${fontSizePt}pt; line-height: ${lineHeight}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .cover { min-height: 92vh; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; border: 2px solid ${t.border}; border-radius: 16px; padding: 32px; page-break-after: always; }
    .cover-badge { font-size: 11pt; color: ${t.accent}; font-weight: 700; letter-spacing: 1px; margin-bottom: 18px; }
    .cover h1 { font-size: 28pt; margin: 0 0 12px; line-height: 1.35; }
    .author { font-size: 14pt; color: ${t.muted}; margin: 0 0 10px; }
    .meta { font-size: 11pt; color: ${t.muted}; }
    .toc { page-break-after: always; padding: 12px 0; }
    .toc h2 { color: ${t.accent}; border-bottom: 1px solid ${t.border}; padding-bottom: 8px; }
    .toc ol { padding-right: 22px; display: grid; gap: 6px; }
    .toc a { color: inherit; text-decoration: none; }
    .novel-divider { page-break-before: always; text-align: center; padding: 28px 0 16px; border-bottom: 2px solid ${t.accent}; margin-bottom: 18px; }
    .chapter.brk { page-break-before: always; }
    .chapter h3 { color: ${t.accent}; font-size: 17pt; margin: 0 0 14px; border-bottom: 1px solid ${t.border}; padding-bottom: 6px; }
    .prose p { margin: 0 0 10pt; text-align: justify; }
    @media screen { body { max-width: 780px; margin: 24px auto; padding: 0 18px 48px; } }
  </style>
</head>
<body>
  ${coverHtml}
  ${tocHtml}
  ${bodyHtml}
</body>
</html>`;
}
