// Smart Arabic & English Novel Chapter Parser (TXT, MD, HTML, JSON)
export const MAX_BATCH_NOVELS = 100;

const CHAPTER_HEADING_RE = /^(?:#{1,3}\s+.+|(?:الفصل|فصل|الباب|باب|الجزء|جزء|المقدمة|الخاتمة|تمهيد|برولوج)(?=\s|$|:)[^\n]{0,120}|(?:chapter|part|prologue|epilogue)(?=\s|$|:)[^\n]{0,120})$/i;

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function stripHtmlToText(html) {
  let s = String(html ?? '');
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:p|div|h[1-6]|li)>/gi, '\n\n');
  let prev = '';
  for (let i = 0; i < 4 && s !== prev; i++) {
    prev = s;
    s = s.replace(/<[^>]*>/g, '');
  }
  return s.replace(/[<>]/g, '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Parse raw text, markdown, HTML, or JSON into a structured Novel with selectable chapters. */
export function parseNovel({ fileName = 'رواية بدون عنوان.txt', content = '', author = '' }) {
  const baseTitle = fileName.replace(/\.(txt|md|html|htm|json)$/i, '').replace(/[_-]+/g, ' ').trim() || 'رواية جديدة';
  const raw = String(content ?? '').trim();

  // Structured JSON novel format: { title, author, chapters: [{ title, body }] }
  if (fileName.toLowerCase().endsWith('.json') || (raw.startsWith('{') && raw.endsWith('}'))) {
    try {
      const obj = JSON.parse(raw);
      if (Array.isArray(obj.chapters) && obj.chapters.length > 0) {
        return {
          id: `nov_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          title: String(obj.title || baseTitle).trim(),
          author: String(obj.author || author || '').trim(),
          addedAt: new Date().toISOString(),
          chapters: obj.chapters.map((ch, idx) => ({
            index: idx + 1,
            title: String(ch.title || `الفصل ${idx + 1}`).trim(),
            body: String(ch.body || ch.content || ch.text || '').trim(),
          })).filter((c) => c.body.length > 0),
        };
      }
    } catch {
      // Fallback to plain text parsing
    }
  }

  const text = /<html|<body|<p\b/i.test(raw) ? stripHtmlToText(raw) : raw.replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  const chapters = [];
  let curTitle = null;
  let curLines = [];

  const flush = () => {
    const body = curLines.join('\n').trim();
    if (!body) return;
    chapters.push({
      index: chapters.length + 1,
      title: curTitle || `الفصل ${chapters.length + 1}`,
      body,
    });
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed && CHAPTER_HEADING_RE.test(trimmed)) {
      flush();
      curTitle = trimmed.replace(/^#{1,3}\s+/, '').trim();
      curLines = [];
    } else {
      curLines.push(rawLine);
    }
  }
  flush();

  if (chapters.length === 0 && text.length > 0) {
    chapters.push({ index: 1, title: 'الفصل 1', body: text });
  }

  return {
    id: `nov_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: baseTitle,
    author: String(author || '').trim(),
    addedAt: new Date().toISOString(),
    chapters,
  };
}

export function enforceBatchLimit(novels, max = MAX_BATCH_NOVELS) {
  const list = Array.isArray(novels) ? novels : [];
  return {
    items: list.slice(0, max),
    truncated: Math.max(0, list.length - max),
    max,
  };
}
