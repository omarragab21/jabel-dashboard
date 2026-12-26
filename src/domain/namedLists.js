// Short lists of names (Arabic + English) kept in one site setting each, edited by views/NamedListView.vue.

/** «نوع الدعم» in the website's contact form. Keep equal to website/src/domain/site/contactSubjects.js. */
export const DEFAULT_CONTACT_SUBJECTS = Object.freeze([
  { id: 'product', name_ar: 'استفسار عن منتج', name_en: 'Product Inquiry' },
  { id: 'maintenance', name_ar: 'طلب صيانة وتركيب', name_en: 'Maintenance & Installation' },
  { id: 'order', name_ar: 'استفسار عن طلب أو شحنة', name_en: 'Order or Shipment Inquiry' },
  { id: 'complaint', name_ar: 'شكوى أو اقتراح', name_en: 'Complaint or Suggestion' },
  { id: 'other', name_ar: 'أخرى', name_en: 'Other' },
]);

export const NAMED_LISTS = Object.freeze({
  contactSubjects: {
    key: 'contact_subjects',
    defaults: DEFAULT_CONTACT_SUBJECTS,
    minimum: 1, // the subject is a required field of the form
    title: ['موضوعات الرسائل', 'Message subjects'],
    subtitle: ['الاختيارات التي تظهر للزائر في خانة «نوع الدعم» بصفحة «اتصل بنا»، بنفس الترتيب. اسحب الصف لتغيير ترتيبه.', 'The choices a visitor sees in the “Support type” field of the contact page, in this order. Drag a row to move it.'],
    item: ['الموضوع', 'Subject'],
    add: ['إضافة موضوع', 'Add subject'],
    empty: ['أضف موضوعًا واحدًا على الأقل.', 'Add at least one subject.'],
  },
});

const str = (value) => (typeof value === 'string' ? value.trim() : '');

/** The stored list; the defaults while nothing was ever saved. */
export const parseNamedList = (value, { defaults }) => {
  let list = value;
  if (typeof list === 'string' && list.trim()) {
    try { list = JSON.parse(list); } catch { list = null; }
  }
  if (!Array.isArray(list)) return defaults.map((item) => ({ ...item }));
  const rows = list
    .map((item, index) => ({ id: String(item?.id || `item-${index}`), name_ar: str(item?.name_ar), name_en: str(item?.name_en) }))
    .filter((item) => item.name_ar || item.name_en);
  // An empty list is what the website shows its defaults for.
  return rows.length ? rows : defaults.map((item) => ({ ...item }));
};
