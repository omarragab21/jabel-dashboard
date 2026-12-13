// Mobile app settings (sidebar > Mobile settings).
//
// Every value is an ordinary site setting saved through POST /v1/dashboard/settings/bulk, under its own `mobile_`
// key, so nothing the website reads changes. The app reads them from GET /v1/mobile/settings (which returns every
// saved key) when it starts, keeps the last answer on the phone, and falls back to its built-in look for any key
// that is empty. The defaults below are exactly that built-in look (mobile/dr_jabel/lib/core/theme/app_colors.dart,
// the splash page and the loading overlay), so "Default" in the dashboard means "what the app ships with".

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export const MOBILE_SECTIONS = Object.freeze(['splash', 'loading', 'currency']);

/** The loader shapes the app can draw (mobile/dr_jabel/lib/core/appearance/app_loader.dart). */
export const LOADER_STYLES = Object.freeze([
  { value: 'arc', label: ['دائرة بقوس دوّار', 'Spinning arc'], hint: ['الشكل الحالي للتطبيق: حلقة فاتحة وقوس ملوّن يدور.', 'The app\'s current look: a light ring with a coloured arc that turns.'] },
  { value: 'ring', label: ['دائرة متحركة', 'Material circle'], hint: ['دائرة يطول قوسها ويقصر وهو يدور.', 'A circle whose arc grows and shrinks as it turns.'] },
  { value: 'dots', label: ['ثلاث نقاط', 'Three dots'], hint: ['ثلاث نقاط تكبر وتصغر بالتتابع.', 'Three dots that grow and shrink in turn.'] },
  { value: 'pulse', label: ['نبض', 'Pulse'], hint: ['دائرة تتسع وتختفي مثل النبض.', 'A circle that swells and fades like a pulse.'] },
  { value: 'bar', label: ['شريط', 'Bar'], hint: ['شريط أفقي يتحرك فيه جزء ملوّن.', 'A horizontal bar with a moving coloured part.'] },
]);

export const CURRENCY_POSITIONS = Object.freeze([
  { value: 'after', label: ['بعد السعر', 'After the price'], sample: '25.00 د.أ' },
  { value: 'before', label: ['قبل السعر', 'Before the price'], sample: 'د.أ 25.00' },
]);

/** Each field: its key, its kind, and the app's built-in value. */
export const MOBILE_FIELDS = Object.freeze({
  splash: [
    { key: 'mobile_splash_bg_color', type: 'color', default: '#267B00' },
    { key: 'mobile_splash_text_color', type: 'color', default: '#FFFFFF' },
    { key: 'mobile_splash_logo_bg_color', type: 'color', default: '#FFFFFF' },
    // The picture in the middle (a web address from POST /v1/dashboard/site-images); empty = the app's own icon.
    { key: 'mobile_splash_logo', type: 'image', default: '' },
    // How much of the white box an uploaded picture fills, in %. The app's own icon keeps its design size.
    { key: 'mobile_splash_logo_scale', type: 'number', default: '60', min: 30, max: 100, step: 5 },
    { key: 'mobile_splash_title_ar', type: 'text', default: 'دكتور جبل', max: 40 },
    { key: 'mobile_splash_title_en', type: 'text', default: 'Dr Jabal', max: 40 },
    { key: 'mobile_splash_tagline_ar', type: 'text', default: 'رعاية صحية موثوقة في الأردن', max: 80 },
    { key: 'mobile_splash_tagline_en', type: 'text', default: 'Trusted healthcare in Jordan', max: 80 },
    { key: 'mobile_splash_footer_ar', type: 'text', default: 'صنع في الأردن بكل حب ❤️', max: 80 },
    { key: 'mobile_splash_footer_en', type: 'text', default: 'Made in Jordan with love ❤️', max: 80 },
    { key: 'mobile_splash_duration', type: 'number', default: '2', min: 1, max: 8, step: 0.5 },
    { key: 'mobile_splash_show_loader', type: 'bool', default: '0' },
  ],
  loading: [
    { key: 'mobile_loader_style', type: 'choice', default: 'arc', choices: LOADER_STYLES.map((item) => item.value) },
    { key: 'mobile_loader_color', type: 'color', default: '#1B851B' },
    { key: 'mobile_loader_track_color', type: 'color', default: '#F2F4F7' },
    { key: 'mobile_loader_size', type: 'number', default: '44', min: 24, max: 80, step: 2 },
    { key: 'mobile_loader_overlay_color', type: 'color', default: '#161616' },
    { key: 'mobile_loader_overlay_opacity', type: 'number', default: '70', min: 0, max: 95, step: 5 },
    { key: 'mobile_loader_text_ar', type: 'text', default: '', max: 40 },
    { key: 'mobile_loader_text_en', type: 'text', default: '', max: 40 },
    { key: 'mobile_skeleton_base_color', type: 'color', default: '#EAECF0' },
    { key: 'mobile_skeleton_highlight_color', type: 'color', default: '#F6F7F9' },
  ],
  currency: [
    { key: 'mobile_currency_symbol_ar', type: 'text', default: 'د.أ', max: 8 },
    { key: 'mobile_currency_symbol_en', type: 'text', default: 'JOD', max: 8 },
    { key: 'mobile_currency_position', type: 'choice', default: 'after', choices: CURRENCY_POSITIONS.map((item) => item.value) },
  ],
});

export const ALL_MOBILE_FIELDS = Object.freeze(Object.values(MOBILE_FIELDS).flat());
const FIELD_BY_KEY = Object.freeze(Object.fromEntries(ALL_MOBILE_FIELDS.map((field) => [field.key, field])));

export const isMobileKey = (key) => Object.hasOwn(FIELD_BY_KEY, key);
export const fieldOf = (key) => FIELD_BY_KEY[key];
export const defaultOf = (key) => FIELD_BY_KEY[key]?.default ?? '';

const text = (value) => (value === undefined || value === null ? '' : String(value).trim());
const WEB_ADDRESS = /^https?:\/\/\S+$/i;

/** The picture kinds the splash logo accepts, and the largest file. */
// No SVG: the site-images endpoint refuses it (422 "must be an image").
export const LOGO_TYPES = Object.freeze(['image/png', 'image/jpeg', 'image/webp']);
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
/** Why a chosen file cannot be the splash logo, as [arabic, english], or null. */
export const logoFileProblem = (file) => {
  if (!file) return null;
  if (!LOGO_TYPES.includes(file.type)) return ['اختر صورة PNG أو JPG أو WebP', 'Choose a PNG, JPG or WebP picture'];
  if (file.size > LOGO_MAX_BYTES) return ['حجم الصورة أكبر من 2 ميجابايت', 'The picture is larger than 2 MB'];
  return null;
};

/** The value the form shows for a key as the API stored it ('' = not set, the app uses its default). */
export const readValue = (key, raw) => {
  const field = FIELD_BY_KEY[key];
  if (!field) return '';
  const value = text(raw);
  if (!value) return '';
  switch (field.type) {
    case 'color': return HEX_COLOR.test(value) ? value.toUpperCase() : '';
    case 'bool': return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase()) ? '1' : '0';
    case 'choice': return field.choices.includes(value) ? value : '';
    case 'number': return Number.isFinite(Number(value)) ? String(Number(value)) : '';
    case 'image': return WEB_ADDRESS.test(value) ? value : '';
    default: return value;
  }
};

/** Every mobile key, read out of the settings list the dashboard API returns ([{ key, value }]). */
export const formFromSettings = (list = []) => {
  const form = Object.fromEntries(ALL_MOBILE_FIELDS.map((field) => [field.key, '']));
  for (const item of Array.isArray(list) ? list : []) {
    if (item && isMobileKey(item.key)) form[item.key] = readValue(item.key, item.value);
  }
  return form;
};

/** The form as the pages show it: a key nobody set is filled with what the app shows today. */
export const filledForm = (form) => Object.fromEntries(
  ALL_MOBILE_FIELDS.map((field) => [field.key, form?.[field.key] || field.default]),
);

/** What the app will actually use for a key: the saved value, else its built-in default. */
export const effectiveValue = (form, key) => {
  const value = readValue(key, form?.[key]);
  return value === '' ? defaultOf(key) : value;
};

/**
 * The first problem in one section, as [arabic, english], or null when it can be saved.
 * Empty fields are fine: they mean "use the app's default".
 */
export const sectionProblem = (section, form) => {
  for (const field of MOBILE_FIELDS[section] || []) {
    const value = text(form?.[field.key]);
    if (!value) continue;
    if (field.type === 'color' && !HEX_COLOR.test(value)) {
      return ['اللون يجب أن يكون بصيغة #RRGGBB مثل #267B00', 'A colour must look like #RRGGBB, for example #267B00'];
    }
    if (field.type === 'number') {
      const number = Number(value);
      if (!Number.isFinite(number) || number < field.min || number > field.max) {
        return [`القيمة يجب أن تكون بين ${field.min} و ${field.max}`, `The value must be between ${field.min} and ${field.max}`];
      }
    }
    if (field.type === 'image' && !WEB_ADDRESS.test(value)) {
      return ['رابط الصورة غير صالح، ارفع الصورة مرة أخرى', 'The picture link is not valid; upload the picture again'];
    }
    if (field.type === 'choice' && !field.choices.includes(value)) {
      return ['اختر واحداً من الخيارات المتاحة', 'Pick one of the offered options'];
    }
    if (field.max && field.type === 'text' && value.length > field.max) {
      return [`النص أطول من ${field.max} حرفاً`, `The text is longer than ${field.max} characters`];
    }
  }
  if (section === 'currency') {
    const ar = text(form?.mobile_currency_symbol_ar);
    const en = text(form?.mobile_currency_symbol_en);
    // One language with a symbol and the other without would show a price with no currency at all.
    if (Boolean(ar) !== Boolean(en)) {
      return ['اكتب رمز العملة بالعربي والإنجليزي معاً، أو اترك الاثنين فارغين للرمز الافتراضي', 'Write the currency symbol in both Arabic and English, or leave both empty for the default'];
    }
  }
  return null;
};

/**
 * The bulk payload for one section: only that section's keys, so saving the splash page can never touch the
 * website settings (or another mobile page). An empty field is sent as null: the app then uses its default.
 */
export const sectionPayload = (section, form) => (MOBILE_FIELDS[section] || []).map((field) => {
  const value = text(form?.[field.key]);
  let stored = value || null;
  if (stored && field.type === 'color') stored = stored.toUpperCase();
  if (stored && field.type === 'number') stored = String(Number(stored));
  return { key: field.key, group: 'general', value: stored, is_active: true };
});

/** A price as the app writes it with these settings. */
export const formatPrice = (form, amount, lang = 'ar') => {
  const symbol = effectiveValue(form, lang === 'en' ? 'mobile_currency_symbol_en' : 'mobile_currency_symbol_ar');
  const number = Number(amount).toFixed(2);
  return effectiveValue(form, 'mobile_currency_position') === 'before' ? `${symbol} ${number}` : `${number} ${symbol}`;
};

/** #RRGGBB + 0..100 → rgba() for the preview of the dim layer. */
export const rgba = (hex, percent) => {
  const value = HEX_COLOR.test(hex || '') ? hex : '#161616';
  const n = Number.parseInt(value.slice(1), 16);
  const alpha = Math.min(100, Math.max(0, Number(percent) || 0)) / 100;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};
