import { enforceBatchLimit, escapeHtml, MAX_BATCH_NOVELS, parseNovel } from './parser.mjs';
import { buildPrintableBookHtml } from './pdf-engine.mjs';

const LS_LIB = 'novelpdf.library.v1';
const LS_CFG = 'novelpdf.settings.v1';

let library = [];
let selectedIds = new Set();
let settings = { theme: 'paper', fontSizePt: 13, lineHeight: 1.9, includeCover: true, includeToc: true, pageBreakPerChapter: true };
let activeNovelId = null;

function loadState() {
  try { library = JSON.parse(localStorage.getItem(LS_LIB) || '[]'); } catch { library = []; }
  try { settings = { ...settings, ...JSON.parse(localStorage.getItem(LS_CFG) || '{}') }; } catch {}
}
function saveLibrary() {
  try { localStorage.setItem(LS_LIB, JSON.stringify(library)); } catch { alert('مساحة المتصفح ممتلئة — احذف بعض الروايات القديمة'); }
}
function saveSettings() {
  localStorage.setItem(LS_CFG, JSON.stringify(settings));
}

function openPrintPdf(html) {
  const win = window.open('', '_blank');
  if (!win) {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `novel-pdf-${Date.now()}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 350);
}

function renderLibrary() {
  const el = document.getElementById('library');
  document.getElementById('selectedCount').textContent = `${selectedIds.size} محددة`;
  document.getElementById('btnBatchPdf').disabled = selectedIds.size === 0;
  if (!library.length) {
    el.innerHTML = '<div class="card"><p class="muted" style="margin:0;text-align:center">المكتبة فارغة حالياً — استورد حتى 100 رواية أو اضغط «أضف رواية تجريبية» للتجربة فوراً.</p></div>';
    return;
  }
  el.innerHTML = library.map((n) => `
    <div class="novel-card" data-id="${escapeHtml(n.id)}">
      <div class="novel-meta">
        <input type="checkbox" class="nov-chk" ${selectedIds.has(n.id) ? 'checked' : ''} />
        <div>
          <b>${escapeHtml(n.title)}</b>
          <div class="muted">${n.chapters.length} فصل${n.author ? ` · ${escapeHtml(n.author)}` : ''}</div>
        </div>
      </div>
      <div class="row wrap">
        <button class="btn primary" data-export-one>📄 استخراج PDF</button>
        <button class="btn danger" data-del-one>🗑️</button>
      </div>
    </div>
  `).join('');

  for (const card of el.querySelectorAll('.novel-card')) {
    const id = card.dataset.id;
    card.querySelector('.nov-chk').onchange = (e) => {
      if (e.target.checked) {
        if (selectedIds.size >= MAX_BATCH_NOVELS) { e.target.checked = false; alert(`الحد الأقصى للدفعة الواحدة هو ${MAX_BATCH_NOVELS} رواية`); return; }
        selectedIds.add(id);
      } else {
        selectedIds.delete(id);
      }
      document.getElementById('selectedCount').textContent = `${selectedIds.size} محددة`;
      document.getElementById('btnBatchPdf').disabled = selectedIds.size === 0;
    };
    card.querySelector('[data-export-one]').onclick = () => openChapterPicker(id);
    card.querySelector('[data-del-one]').onclick = () => {
      library = library.filter((x) => x.id !== id);
      selectedIds.delete(id);
      saveLibrary();
      renderLibrary();
    };
  }
}

function openChapterPicker(novelId) {
  const novel = library.find((n) => n.id === novelId);
  if (!novel) return;
  activeNovelId = novelId;
  const modal = document.getElementById('chapterModal');
  document.getElementById('cmTitle').textContent = `📄 استخراج PDF — ${novel.title}`;
  document.getElementById('cmFrom').value = 1;
  document.getElementById('cmFrom').max = novel.chapters.length;
  document.getElementById('cmTo').value = novel.chapters.length;
  document.getElementById('cmTo').max = novel.chapters.length;
  const listEl = document.getElementById('cmList');
  listEl.innerHTML = novel.chapters.map((c, idx) => `
    <label class="ch-item"><input type="checkbox" class="ch-chk" data-idx="${idx}" checked /> <span>${escapeHtml(c.title)}</span></label>
  `).join('');
  const updateCount = () => {
    const n = listEl.querySelectorAll('.ch-chk:checked').length;
    document.getElementById('cmCount').textContent = `محدد ${n} من ${novel.chapters.length} فصل`;
  };
  listEl.onchange = updateCount;
  updateCount();
  modal.showModal();
}

// Wire controls
document.getElementById('fileInput').onchange = async (e) => {
  const files = [...(e.target.files || [])];
  const { items, truncated } = enforceBatchLimit(files, MAX_BATCH_NOVELS);
  if (truncated > 0) alert(`تم قبول أول ${MAX_BATCH_NOVELS} ملف فقط (تجاهل ${truncated}).`);
  for (const f of items) {
    const content = await f.text();
    library.unshift(parseNovel({ fileName: f.name, content }));
  }
  saveLibrary();
  renderLibrary();
  e.target.value = '';
};

document.getElementById('selectAll').onchange = (e) => {
  selectedIds.clear();
  if (e.target.checked) {
    for (const n of library.slice(0, MAX_BATCH_NOVELS)) selectedIds.add(n.id);
  }
  renderLibrary();
};

document.getElementById('btnBatchPdf').onclick = async () => {
  const chosen = library.filter((n) => selectedIds.has(n.id)).slice(0, MAX_BATCH_NOVELS);
  if (!chosen.length) return;
  const prog = document.getElementById('batchProgress');
  const fill = document.getElementById('batchFill');
  const label = document.getElementById('batchLabel');
  prog.hidden = false;
  fill.style.width = '30%';
  label.textContent = `جاري تجميع وتنسيق ${chosen.length} رواية في PDF منظم...`;
  await new Promise((r) => setTimeout(r, 120));
  const html = buildPrintableBookHtml(chosen, settings);
  fill.style.width = '100%';
  label.textContent = `تم تجهيز ${chosen.length} رواية للطباعة / الحفظ كـ PDF ✅`;
  openPrintPdf(html);
  setTimeout(() => { prog.hidden = true; }, 2500);
};

document.getElementById('btnClearLib').onclick = () => {
  if (!library.length || !confirm('مسح كل الروايات من المكتبة المحلية؟')) return;
  library = [];
  selectedIds.clear();
  saveLibrary();
  renderLibrary();
};

document.getElementById('btnSample').onclick = () => {
  const sample = `الفصل 1: بوابة الفجر\nفي فجرٍ هادئ فوق ضفاف النيل، بدأ الكاتب أول سطر من حكايته الجديدة.\n\nالفصل 2: المخطوطة المفقودة\nوجدت البطلة خريطة قديمة داخل مكتبة الإسكندرية تقود إلى سرٍ عظيم.\n\nالفصل 3: العودة\nوانتهت الرحلة ببداية جديدة أكثر إشراقاً.`;
  library.unshift(parseNovel({ fileName: 'رحلة النور.txt', author: 'نموذج تجريبي', content: sample }));
  saveLibrary();
  renderLibrary();
};

// Chapter modal buttons
document.getElementById('cmClose').onclick = () => document.getElementById('chapterModal').close();
document.getElementById('cmAll').onclick = () => { document.querySelectorAll('#cmList .ch-chk').forEach((c) => { c.checked = true; }); document.getElementById('cmList').dispatchEvent(new Event('change')); };
document.getElementById('cmNone').onclick = () => { document.querySelectorAll('#cmList .ch-chk').forEach((c) => { c.checked = false; }); document.getElementById('cmList').dispatchEvent(new Event('change')); };
document.getElementById('cmApplyRange').onclick = () => {
  const from = Math.max(1, Number(document.getElementById('cmFrom').value) || 1);
  const to = Math.max(from, Number(document.getElementById('cmTo').value) || from);
  document.querySelectorAll('#cmList .ch-chk').forEach((c) => {
    const num = Number(c.dataset.idx) + 1;
    c.checked = num >= from && num <= to;
  });
  document.getElementById('cmList').dispatchEvent(new Event('change'));
};
document.getElementById('cmExport').onclick = () => {
  const novel = library.find((n) => n.id === activeNovelId);
  if (!novel) return;
  const indices = [...document.querySelectorAll('#cmList .ch-chk:checked')].map((c) => Number(c.dataset.idx));
  if (!indices.length) return alert('اختر فصلاً واحداً على الأقل');
  const filtered = { ...novel, chapters: indices.map((i) => novel.chapters[i]) };
  document.getElementById('chapterModal').close();
  openPrintPdf(buildPrintableBookHtml([filtered], settings));
};

// Settings modal
document.getElementById('btnSettings').onclick = () => {
  document.getElementById('setTheme').value = settings.theme;
  document.getElementById('setSize').value = settings.fontSizePt;
  document.getElementById('setLine').value = settings.lineHeight;
  document.getElementById('setCover').checked = settings.includeCover;
  document.getElementById('setToc').checked = settings.includeToc;
  document.getElementById('setBreak').checked = settings.pageBreakPerChapter;
  document.getElementById('settingsModal').showModal();
};
document.getElementById('smClose').onclick = () => document.getElementById('settingsModal').close();
document.getElementById('smSave').onclick = () => {
  settings = {
    theme: document.getElementById('setTheme').value,
    fontSizePt: Number(document.getElementById('setSize').value) || 13,
    lineHeight: Number(document.getElementById('setLine').value) || 1.9,
    includeCover: document.getElementById('setCover').checked,
    includeToc: document.getElementById('setToc').checked,
    pageBreakPerChapter: document.getElementById('setBreak').checked,
  };
  saveSettings();
  document.getElementById('settingsModal').close();
};

// Paste modal
document.getElementById('btnPaste').onclick = () => document.getElementById('pasteModal').showModal();
document.getElementById('pmClose').onclick = () => document.getElementById('pasteModal').close();
document.getElementById('pmAdd').onclick = () => {
  const title = document.getElementById('pmTitle').value.trim() || 'رواية جديدة';
  const author = document.getElementById('pmAuthor').value.trim();
  const body = document.getElementById('pmBody').value.trim();
  if (!body) return alert('اكتب نص الرواية أولاً');
  library.unshift(parseNovel({ fileName: `${title}.txt`, author, content: body }));
  saveLibrary();
  renderLibrary();
  document.getElementById('pmTitle').value = '';
  document.getElementById('pmAuthor').value = '';
  document.getElementById('pmBody').value = '';
  document.getElementById('pasteModal').close();
};

loadState();
renderLibrary();
