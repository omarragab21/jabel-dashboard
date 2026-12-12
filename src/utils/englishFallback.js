// English is optional everywhere in the dashboard, but the API refuses a new record without it (`name_en`, `title_en`,
// ...). So a request that carries the Arabic text and no English sends the Arabic as the English too, and the store in
// English shows it instead of an empty name.
const ARABIC = /[؀-ۿ]/;

const text = (value) => String(value ?? '').trim();

/** What an English input starts with: the stored English, or nothing when it is only the copy of the Arabic text. */
export const ownEnglish = (en, ar) => (text(en) === text(ar) && ARABIC.test(text(en)) ? '' : String(en ?? ''));

// News lines are a single text, held in `description`; elsewhere a description is optional on the server.
const fieldsFor = (url) => (/new-paper-lines/.test(url) ? ['name', 'title', 'description'] : ['name', 'title']);

/** The body of a dashboard write with the missing English names filled from the Arabic. */
export const withEnglishFallback = (url, data) => {
  if (!data || typeof data !== 'object') return data;
  const isForm = typeof FormData !== 'undefined' && data instanceof FormData;
  const read = (key) => (isForm ? data.get(key) : data[key]);
  let next = data;
  fieldsFor(String(url || '')).forEach((field) => {
    const ar = read(`${field}_ar`);
    if (!text(ar) || text(read(`${field}_en`))) return;
    if (isForm) data.set(`${field}_en`, ar);
    else next = { ...next, [`${field}_en`]: ar };
  });
  return next;
};
