// A copy of a settings form as it was last loaded or saved, to tell whether it was edited and to put it back.
// Picked files stay the same File object: they cannot be compared through JSON.
const isPlain = (value) => value !== null && typeof value === 'object' && !(typeof Blob !== 'undefined' && value instanceof Blob);

export const cloneForm = (value) => {
  if (!isPlain(value)) return value;
  if (Array.isArray(value)) return value.map(cloneForm);
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cloneForm(item)]));
};

/** Same content. An empty field is the same whether it is '', null or missing, and 5 is the same as '5'. */
export const sameForm = (a, b) => {
  if (a === b) return true;
  if (!isPlain(a) || !isPlain(b)) {
    const comparable = typeof (a ?? '') !== 'object' && typeof (b ?? '') !== 'object';
    return comparable && String(a ?? '') === String(b ?? '');
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((item, index) => sameForm(item, b[index]));
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => sameForm(a[key], b[key]));
};
