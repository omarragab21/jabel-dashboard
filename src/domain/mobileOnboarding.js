// The welcome screens the app shows once, right after the splash (Mobile settings > Welcome screens).
//
// Kept in one site setting, `mobile_onboarding_pages`: a list of { id, builtin, image, title_ar, title_en, text_ar,
// text_en, is_active } in display order. `builtin` (1-3) marks a screen that shows one of the app's own pictures while
// it has no uploaded one. Nothing saved: the app shows its own three screens, which are the defaults below
// (mobile/dr_jabel/assets/translations/*.json > onboarding).
export const ONBOARDING_KEY = 'mobile_onboarding_pages';
export const ONBOARDING_MAX = 6;
export const TITLE_MAX = 60;
export const TEXT_MAX = 160;

export const DEFAULT_ONBOARDING = Object.freeze([
  {
    id: 'page1', builtin: 1, image: '', is_active: true,
    title_ar: 'صيدليتك أقرب مما تتخيل', title_en: 'Your pharmacy is closer than you think',
    text_ar: 'اطلب أدويتك ومنتجات العناية بسهولة، واختر ما يناسبك من أقرب صيدلية.', text_en: 'Order your medicines and care products easily, and choose from the nearest pharmacy.',
  },
  {
    id: 'page2', builtin: 2, image: '', is_active: true,
    title_ar: 'ارفع وصفتك في ثوانٍ', title_en: 'Upload your prescription in seconds',
    text_ar: 'صوّر الوصفة الطبية وأرسلها بأمان، وسيتولى الصيدلي مراجعتها وتجهيز طلبك.', text_en: 'Snap your prescription and send it securely, and the pharmacist will review it and prepare your order.',
  },
  {
    id: 'page3', builtin: 3, image: '', is_active: true,
    title_ar: 'دواؤك في موعده دائمًا', title_en: 'Your medicine, always on time',
    text_ar: 'فعّل تذكيرات الجرعات وتابع طلبك حتى يصلك بسرعة إلى بابك.', text_en: 'Turn on dose reminders and track your order until it quickly reaches your door.',
  },
]);

const str = (value) => (value === undefined || value === null ? '' : String(value).trim());
const WEB_ADDRESS = /^https?:\/\/\S+$/i;
const ARABIC_LETTERS = /[؀-ۿ]/;
const isOn = (value) => !(value === false || ['0', 'false'].includes(str(value)));

export const defaultOnboarding = () => DEFAULT_ONBOARDING.map((page) => ({ ...page }));

const clean = (page, index = 0) => ({
  id: str(page?.id) || `page-${index}`,
  builtin: [1, 2, 3].includes(Number(page?.builtin)) ? Number(page.builtin) : 0,
  image: WEB_ADDRESS.test(str(page?.image)) ? str(page.image) : '',
  is_active: isOn(page?.is_active),
  title_ar: str(page?.title_ar), title_en: str(page?.title_en),
  text_ar: str(page?.text_ar), text_en: str(page?.text_en),
});

/** The screens as the page edits them; the app's own ones while nothing was saved. */
export const parseOnboarding = (value) => {
  let list = value;
  if (typeof list === 'string') {
    try { list = JSON.parse(list); } catch { list = null; }
  }
  if (!Array.isArray(list) || !list.length) return defaultOnboarding();
  return list.map(clean);
};

export const emptyOnboardingPage = (id) => ({ id, builtin: 0, image: '', is_active: true, title_ar: '', title_en: '', text_ar: '', text_en: '' });

/** { field: [arabic, english] } of what stops one screen from being saved. `hasFile`: a picture waits to be uploaded. */
export const onboardingPageProblems = (page, hasFile = false) => {
  const found = {};
  if (!str(page.title_ar)) found.title_ar = ['العنوان بالعربي مطلوب', 'The Arabic title is required'];
  if (ARABIC_LETTERS.test(str(page.title_en))) found.title_en = ['اكتب العنوان الإنجليزي بالإنجليزية فقط', 'Use English letters only in the English title'];
  if (ARABIC_LETTERS.test(str(page.text_en))) found.text_en = ['اكتب النص الإنجليزي بالإنجليزية فقط', 'Use English letters only in the English text'];
  if (!page.image && !page.builtin && !hasFile) found.image = ['اختر صورة للشاشة', 'Choose a picture for the screen'];
  return found;
};

/** What stops the whole list from being saved, as [arabic, english], or null. */
export const onboardingListProblem = (pages) => (pages.some((page) => page.is_active)
  ? null
  : ['يجب أن تبقى شاشة واحدة ظاهرة على الأقل', 'At least one screen must stay shown']);

/** The value to save: null while the list is exactly the app's own (so the app keeps following its built-in one). */
export const onboardingValue = (pages) => {
  const list = pages.map(clean);
  return JSON.stringify(list) === JSON.stringify(DEFAULT_ONBOARDING.map(clean)) ? null : list;
};
