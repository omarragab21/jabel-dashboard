<template>
  <div class="bce" :class="{ 'is-invalid': invalid, 'is-source': sourceMode }" :data-testid="testid">
    <div class="bce-toolbar" role="toolbar" :aria-label="tx('أدوات التنسيق', 'Formatting')" @mousedown="keepSelection">
      <select class="bce-block" :disabled="sourceMode" :value="block" :aria-label="tx('نوع الفقرة', 'Paragraph style')" :data-testid="`${testid}-block`" @change="setBlock($event.target.value)">
        <option value="p">{{ tx('نص عادي', 'Paragraph') }}</option>
        <option value="h2">{{ tx('عنوان كبير', 'Heading') }}</option>
        <option value="h3">{{ tx('عنوان فرعي', 'Subheading') }}</option>
        <option value="blockquote">{{ tx('اقتباس', 'Quote') }}</option>
      </select>
      <span class="bce-sep" aria-hidden="true" />
      <button v-for="tool in INLINE_TOOLS" :key="tool.cmd" type="button" class="bce-btn" :class="{ on: active[tool.cmd] }" :disabled="sourceMode" :title="tx(...tool.label)" :aria-label="tx(...tool.label)" :aria-pressed="!!active[tool.cmd]" :data-testid="`${testid}-${tool.cmd}`" @click="run(tool.cmd)">
        <span class="bce-ico" v-html="tool.icon" />
      </button>
      <span class="bce-sep" aria-hidden="true" />
      <button type="button" class="bce-btn" :class="{ on: linkOpen }" :disabled="sourceMode" :title="tx('رابط', 'Link')" :aria-label="tx('رابط', 'Link')" :data-testid="`${testid}-link`" @click="openLink">
        <span class="bce-ico" v-html="ICONS.link" />
      </button>
      <button type="button" class="bce-btn" :disabled="sourceMode || uploading" :title="tx('إضافة صورة', 'Add a picture')" :aria-label="tx('إضافة صورة', 'Add a picture')" :data-testid="`${testid}-image`" @click="pickImage">
        <span v-if="uploading" class="bce-spin" aria-hidden="true" />
        <span v-else class="bce-ico" v-html="ICONS.image" />
      </button>
      <button type="button" class="bce-btn" :disabled="sourceMode" :title="tx('خط فاصل', 'Divider')" :aria-label="tx('خط فاصل', 'Divider')" @click="run('insertHorizontalRule')">
        <span class="bce-ico" v-html="ICONS.hr" />
      </button>
      <button type="button" class="bce-btn" :disabled="sourceMode" :title="tx('إزالة التنسيق', 'Clear formatting')" :aria-label="tx('إزالة التنسيق', 'Clear formatting')" @click="clearFormat">
        <span class="bce-ico" v-html="ICONS.clear" />
      </button>
      <span class="bce-sep" aria-hidden="true" />
      <button type="button" class="bce-btn" :disabled="sourceMode" :title="tx('تراجع', 'Undo')" :aria-label="tx('تراجع', 'Undo')" @click="run('undo')"><span class="bce-ico" v-html="ICONS.undo" /></button>
      <button type="button" class="bce-btn" :disabled="sourceMode" :title="tx('إعادة', 'Redo')" :aria-label="tx('إعادة', 'Redo')" @click="run('redo')"><span class="bce-ico" v-html="ICONS.redo" /></button>
      <button type="button" class="bce-btn bce-source" :class="{ on: sourceMode }" :title="tx('عرض كود HTML', 'Show the HTML')" :aria-pressed="sourceMode" :data-testid="`${testid}-source`" @click="toggleSource">HTML</button>
    </div>

    <div v-if="linkOpen" class="bce-linkbar" :data-testid="`${testid}-linkbar`">
      <input ref="linkInput" v-model.trim="linkUrl" type="url" dir="ltr" class="bce-link-input" placeholder="https://example.com" :data-testid="`${testid}-link-url`" @keydown.enter.prevent="applyLink" @keydown.esc.prevent="linkOpen = false" />
      <button type="button" class="bce-link-btn" :data-testid="`${testid}-link-apply`" @click="applyLink">{{ tx('إضافة الرابط', 'Add link') }}</button>
      <button type="button" class="bce-link-btn is-ghost" @click="removeLink">{{ tx('إزالة الرابط', 'Remove link') }}</button>
      <span v-if="linkError" class="bce-link-error">{{ linkError }}</span>
    </div>

    <div
      v-show="!sourceMode"
      ref="area"
      class="bce-area blog-prose"
      contenteditable="true"
      :dir="dir"
      :lang="dir === 'rtl' ? 'ar' : 'en'"
      role="textbox"
      aria-multiline="true"
      :aria-label="label"
      :data-placeholder="placeholder"
      :data-testid="`${testid}-area`"
      @input="emitFromArea"
      @paste="onPaste"
      @drop="onDrop"
      @keyup="refreshState"
      @mouseup="refreshState"
      @blur="onBlur"
    />
    <textarea
      v-if="sourceMode"
      v-model="sourceText"
      class="bce-sourcearea"
      dir="ltr"
      spellcheck="false"
      :aria-label="tx('كود HTML', 'HTML code')"
      :data-testid="`${testid}-html`"
      @input="$emit('update:modelValue', sourceText)"
    />
    <p class="bce-hint">
      {{ sourceMode
        ? tx('هذا هو كود HTML الذي يُحفظ ويُرسل للموقع. عند الرجوع للمحرر يُنظَّف من أي وسوم غير مسموحة.', 'This is the HTML that is saved and sent to the website. Going back to the editor cleans out any tag that is not allowed.')
        : tx('اكتب الموضوع وأضف الصور من زر الصورة. يمكنك لصق نص من Word أو موقع آخر، وسيُحذف التنسيق غير المسموح.', 'Write the post and add pictures with the picture button. Text pasted from Word or a website is cleaned of formatting that is not allowed.') }}
    </p>
    <input ref="fileInput" type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif,image/avif" :data-testid="`${testid}-file`" @change="onFile" />
  </div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useAdminText } from '../composables/useAdminText';
import { cleanBlogHtml } from '../domain/blog/blogHtml';
import { validateAdminImageFile } from '../utils/adminSecurity';

// The body of a blog post: a small WYSIWYG editor whose value (v-model) is an HTML string.
const props = defineProps({
  modelValue: { type: String, default: '' },
  dir: { type: String, default: 'rtl' },
  label: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  invalid: { type: Boolean, default: false },
  testid: { type: String, default: 'blog-editor' },
  /** (file) => Promise<url>: uploads a picture and returns its URL (the HTML stores the URL, never the file). */
  uploadImage: { type: Function, required: true },
});
const emit = defineEmits(['update:modelValue', 'error']);
const { tx } = useAdminText();

const svg = (body) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICONS = {
  bold: svg('<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>'),
  italic: svg('<path d="M14 5h-4M14 19h-4M14 5l-4 14"/>'),
  underline: svg('<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>'),
  strikeThrough: svg('<path d="M5 12h14M16 7a4 3 0 0 0-4-2c-2.2 0-4 1.2-4 3M8 17a4 3 0 0 0 4 2c2.2 0 4-1.2 4-3"/>'),
  insertUnorderedList: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
  insertOrderedList: svg('<path d="M10 6h10M10 12h10M10 18h10M4 5h1v4M4 9h2M4 15h2l-2 3h2"/>'),
  link: svg('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
  image: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>'),
  hr: svg('<path d="M3 12h18"/>'),
  clear: svg('<path d="M4 7V4h16v3M9 20h6M12 4l-3 16M3 3l18 18"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};
const INLINE_TOOLS = [
  { cmd: 'bold', icon: ICONS.bold, label: ['عريض', 'Bold'] },
  { cmd: 'italic', icon: ICONS.italic, label: ['مائل', 'Italic'] },
  { cmd: 'underline', icon: ICONS.underline, label: ['تسطير', 'Underline'] },
  { cmd: 'strikeThrough', icon: ICONS.strikeThrough, label: ['يتوسطه خط', 'Strikethrough'] },
  { cmd: 'insertUnorderedList', icon: ICONS.insertUnorderedList, label: ['قائمة نقطية', 'Bulleted list'] },
  { cmd: 'insertOrderedList', icon: ICONS.insertOrderedList, label: ['قائمة مرقمة', 'Numbered list'] },
];

const area = ref(null);
const fileInput = ref(null);
const linkInput = ref(null);
const sourceMode = ref(false);
const sourceText = ref('');
const uploading = ref(false);
const linkOpen = ref(false);
const linkUrl = ref('');
const linkError = ref('');
const block = ref('p');
const active = reactive({});
let savedRange = null;

const exec = (command, value = null) => document.execCommand(command, false, value);

// ---- Value in / out
const setArea = (html) => { if (area.value && area.value.innerHTML !== html) area.value.innerHTML = html; };
const emitFromArea = () => { emit('update:modelValue', area.value.innerHTML); refreshState(); };
// The value from outside (opening another post) replaces the text, but typing never re-renders the area.
watch(() => props.modelValue, (html) => {
  if (sourceMode.value) { if (html !== sourceText.value) sourceText.value = html; return; }
  if (document.activeElement !== area.value) setArea(html || '');
});
onMounted(() => {
  setArea(props.modelValue || '');
  try { exec('defaultParagraphSeparator', 'p'); } catch { /* old browsers */ }
  document.addEventListener('selectionchange', onSelectionChange);
});
onBeforeUnmount(() => document.removeEventListener('selectionchange', onSelectionChange));
// Leaving the editor cleans the HTML once (not while typing, which would move the caret). Not when the window lost the
// focus (the file picker of the picture button, another app) or a picture is on its way: rewriting the text then would
// lose the place where the picture goes.
let picking = false;
const onBlur = () => {
  if (picking || uploading.value || !document.hasFocus()) return;
  const clean = cleanBlogHtml(area.value.innerHTML);
  if (clean !== area.value.innerHTML) { area.value.innerHTML = clean; emit('update:modelValue', clean); }
};

// ---- Selection (the toolbar must not steal it)
const inArea = (node) => Boolean(area.value && node && area.value.contains(node));
const saveRange = () => {
  const selection = window.getSelection();
  if (selection?.rangeCount && inArea(selection.anchorNode)) savedRange = selection.getRangeAt(0).cloneRange();
};
const restoreRange = () => {
  area.value.focus();
  if (!savedRange) return;
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(savedRange);
};
const keepSelection = (event) => {
  saveRange();
  // Clicking a button would move the focus out of the text; selects and inputs still need their own focus.
  if (!['SELECT', 'INPUT', 'OPTION'].includes(event.target.tagName)) event.preventDefault();
};
const onSelectionChange = () => { if (inArea(window.getSelection()?.anchorNode)) { saveRange(); refreshState(); } };
const refreshState = () => {
  INLINE_TOOLS.forEach(({ cmd }) => { try { active[cmd] = document.queryCommandState(cmd); } catch { active[cmd] = false; } });
  let tag = '';
  try { tag = String(document.queryCommandValue('formatBlock') || '').toLowerCase().replace(/[<>]/g, ''); } catch { tag = ''; }
  block.value = ['h2', 'h3', 'blockquote'].includes(tag) ? tag : 'p';
};

// ---- Commands
const run = (command) => { restoreRange(); exec(command); emitFromArea(); };
const setBlock = (tag) => { restoreRange(); exec('formatBlock', `<${tag}>`); emitFromArea(); };
const clearFormat = () => { restoreRange(); exec('removeFormat'); exec('formatBlock', '<p>'); emitFromArea(); };

const openLink = () => {
  linkOpen.value = !linkOpen.value;
  linkError.value = '';
  const anchor = window.getSelection()?.anchorNode?.parentElement?.closest?.('a');
  linkUrl.value = anchor && inArea(anchor) ? anchor.getAttribute('href') || '' : '';
  if (linkOpen.value) nextTick(() => linkInput.value?.focus());
};
const applyLink = () => {
  const url = linkUrl.value;
  if (!/^(https?:\/\/[^\s]+|mailto:[^\s]+|tel:[+\d\s-]+|\/[^/\\\s][^\s]*)$/i.test(url)) {
    linkError.value = tx('اكتب رابطًا كاملًا يبدأ بـ https://', 'Enter a full link starting with https://');
    return;
  }
  restoreRange();
  if (window.getSelection()?.isCollapsed) exec('insertHTML', `<a href="${url.replace(/"/g, '&quot;')}">${url.replace(/</g, '&lt;')}</a>`);
  else exec('createLink', url);
  linkOpen.value = false;
  emitFromArea();
};
const removeLink = () => { restoreRange(); exec('unlink'); linkOpen.value = false; emitFromArea(); };

// ---- Pictures: uploaded first, then only the URL goes into the HTML.
const pickImage = () => {
  saveRange();
  picking = true;
  // The picker gives the focus back without a change event when it is cancelled.
  window.addEventListener('focus', () => setTimeout(() => { picking = false; }, 300), { once: true });
  fileInput.value?.click();
};
const escapeAttr = (text) => String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const insertPicture = async (file) => {
  const check = validateAdminImageFile(file);
  if (!check.valid) { emit('error', check.error); return; }
  uploading.value = true;
  try {
    const url = await props.uploadImage(file);
    restoreRange();
    const alt = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim();
    exec('insertHTML', `<figure><img src="${escapeAttr(url)}" alt="${escapeAttr(alt)}"></figure><p><br></p>`);
    emitFromArea();
  } catch (error) {
    emit('error', error?.message ? tx('تعذر رفع الصورة', 'Could not upload the picture') : error);
  } finally {
    uploading.value = false;
  }
};
const onFile = (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  picking = false;
  if (file) insertPicture(file);
};
// Pasted / dropped content: pictures are uploaded, HTML is cleaned (Word, other sites), plain text stays text.
const onPaste = (event) => {
  const data = event.clipboardData;
  if (!data) return;
  const image = [...(data.files || [])].find((file) => file.type.startsWith('image/'));
  event.preventDefault();
  if (image) { saveRange(); insertPicture(image); return; }
  const html = data.getData('text/html');
  if (html) exec('insertHTML', cleanBlogHtml(html.replace(/<img\b[^>]*\bsrc=["']?data:[^>]*>/gi, '')));
  else exec('insertText', data.getData('text/plain'));
  emitFromArea();
};
const onDrop = (event) => {
  const image = [...(event.dataTransfer?.files || [])].find((file) => file.type.startsWith('image/'));
  if (!image) return;
  event.preventDefault();
  saveRange();
  insertPicture(image);
};

// ---- HTML view
const pretty = (html) => String(html || '').replace(/(<\/(p|h[2-4]|li|blockquote|figure|ul|ol)>|<hr>)/g, '$1\n').replace(/(<(ul|ol)>)/g, '$1\n').trim();
const toggleSource = () => {
  if (!sourceMode.value) {
    sourceText.value = pretty(cleanBlogHtml(area.value.innerHTML));
    emit('update:modelValue', sourceText.value);
    sourceMode.value = true;
    return;
  }
  const clean = cleanBlogHtml(sourceText.value.replace(/\n/g, ''));
  sourceMode.value = false;
  nextTick(() => { setArea(clean); emit('update:modelValue', clean); });
};
</script>

<style scoped>
.bce { border: 1px solid var(--border-color, #e5e7eb); border-radius: 12px; background: var(--bg-card, #fff); overflow: hidden; }
.bce.is-invalid { border-color: #dc2626; box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.08); }
.bce-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.2rem; padding: 0.45rem 0.55rem; border-bottom: 1px solid var(--border-color, #e5e7eb); background: #fafafa; position: sticky; top: 0; z-index: 2; }
.bce-block { height: 32px; border: 1px solid var(--border-color, #e5e7eb); border-radius: 8px; background: #fff; font-family: inherit; font-size: 0.8rem; padding: 0 0.5rem; color: #111827; cursor: pointer; }
.bce-btn { min-width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border: none; border-radius: 8px; background: transparent; color: #374151; cursor: pointer; font-family: inherit; transition: background 0.15s, color 0.15s; }
.bce-btn:hover:not(:disabled) { background: #f3f4f6; }
.bce-btn.on { background: #f6e9ef; color: #660033; }
.bce-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.bce-ico { display: inline-flex; }
.bce-source { font-size: 0.72rem; font-weight: 800; letter-spacing: 0.03em; padding: 0 0.6rem; margin-inline-start: auto; border: 1px solid var(--border-color, #e5e7eb); }
.bce-sep { width: 1px; height: 20px; background: #e5e7eb; margin: 0 0.25rem; }
.bce-spin { width: 14px; height: 14px; border: 2px solid #e5e7eb; border-top-color: #660033; border-radius: 50%; animation: bce-spin 0.7s linear infinite; }
@keyframes bce-spin { to { transform: rotate(360deg); } }

.bce-linkbar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.55rem; border-bottom: 1px solid var(--border-color, #e5e7eb); background: #fff; }
.bce-link-input { flex: 1; min-width: 200px; height: 34px; border: 1px solid #d1d5db; border-radius: 8px; padding: 0 0.7rem; font-family: inherit; font-size: 0.82rem; outline: none; }
.bce-link-input:focus { border-color: #660033; }
.bce-link-btn { height: 34px; padding: 0 0.8rem; border: none; border-radius: 8px; background: #660033; color: #fff; font-family: inherit; font-weight: 700; font-size: 0.78rem; cursor: pointer; }
.bce-link-btn.is-ghost { background: #f3f4f6; color: #374151; }
.bce-link-error { width: 100%; color: #dc2626; font-size: 0.75rem; font-weight: 600; }

.bce-area { min-height: 320px; max-height: 70vh; overflow-y: auto; padding: 1rem 1.2rem; outline: none; font-size: 0.95rem; line-height: 1.9; color: #111827; }
.bce-area:empty::before { content: attr(data-placeholder); color: #9ca3af; pointer-events: none; }
.bce-sourcearea { display: block; width: 100%; box-sizing: border-box; min-height: 320px; max-height: 70vh; border: none; padding: 1rem; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.78rem; line-height: 1.6; color: #e5e7eb; background: #111827; outline: none; resize: vertical; unicode-bidi: plaintext; }
.bce-hint { margin: 0; padding: 0.5rem 0.8rem; font-size: 0.72rem; color: #6b7280; border-top: 1px solid var(--border-color, #e5e7eb); background: #fafafa; }

/* What the text looks like (close to the website). */
.blog-prose :deep(h2) { font-size: 1.35rem; font-weight: 800; margin: 1.1rem 0 0.5rem; line-height: 1.5; }
.blog-prose :deep(h3) { font-size: 1.1rem; font-weight: 800; margin: 0.9rem 0 0.4rem; }
.blog-prose :deep(p) { margin: 0 0 0.7rem; }
.blog-prose :deep(ul), .blog-prose :deep(ol) { margin: 0 0 0.7rem; padding-inline-start: 1.5rem; }
.blog-prose :deep(blockquote) { margin: 0.8rem 0; padding: 0.6rem 1rem; border-inline-start: 4px solid #660033; background: #faf5f7; color: #4b5563; border-radius: 6px; }
.blog-prose :deep(a) { color: #660033; text-decoration: underline; }
.blog-prose :deep(figure) { margin: 1rem 0; }
.blog-prose :deep(img) { max-width: 100%; height: auto; border-radius: 10px; display: block; }
.blog-prose :deep(figcaption) { font-size: 0.8rem; color: #6b7280; margin-top: 0.35rem; text-align: center; }
.blog-prose :deep(hr) { border: none; border-top: 1px solid #e5e7eb; margin: 1.2rem 0; }
</style>
