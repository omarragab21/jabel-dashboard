// A customer's wallet (العملاء → customer → المحفظة):
//   GET  /v1/dashboard/users/{id}/wallet               balance, totals and the transaction history
//   POST /v1/dashboard/users/{id}/wallet/transactions  an admin credit / debit / adjustment (reason is kept for audit)
// The server rounds every amount to 2 decimals, refuses a debit above the balance (422) and a reason shorter than
// 3 or longer than 255 characters (422); the form checks the same rules first so the admin sees them before sending.

export const REASON_MIN = 3;
export const REASON_MAX = 255;
export const AMOUNT_MAX = 1000000;

export const TRANSACTION_TYPES = ['deposit', 'withdrawal', 'adjustment'];
export const ADJUSTMENT_DIRECTIONS = ['add', 'deduct'];

const money = (value) => Math.round((Number(value) || 0) * 100) / 100;
const text = (value) => String(value ?? '').trim();
const list = (value) => (Array.isArray(value) ? value : []);

const TYPE_TEXT = {
  deposit: ['إيداع', 'Deposit'],
  withdrawal: ['سحب', 'Withdrawal'],
  adjustment: ['تسوية', 'Adjustment'],
  refund: ['استرداد', 'Refund'],
  refund_hold: ['استرداد معلّق', 'Pending refund'],
  refund_release: ['إلغاء استرداد معلّق', 'Released refund'],
  purchase: ['شراء', 'Purchase'],
  payment: ['دفع', 'Payment'],
};

/** The label of a transaction type; a type this screen does not know is shown as the server sent it. */
export const transactionTypeLabel = (type, lang = 'ar') => {
  const pair = TYPE_TEXT[String(type || '').toLowerCase()];
  return pair ? pair[lang === 'en' ? 1 : 0] : text(type) || '—';
};

// A return refund waits on the wallet first: "refund_hold" (meta.pending_refund) records the amount without touching
// the balance, then "refund" (meta.settled_from_pending) adds it, or "refund_release" cancels the hold.
const PENDING_TYPES = ['refund_hold', 'refund_release'];
const isPendingRow = (raw = {}) => PENDING_TYPES.includes(String(raw.type || '').toLowerCase()) || raw.meta?.pending_refund === true;

/**
 * Whether a transaction raised or lowered the balance: 'credit' | 'debit' | 'pending'. The balance before and after
 * are the truth; a pending refund that left the balance as it was is 'pending' (not money the customer can spend);
 * then the meta, then the type.
 */
export const transactionDirection = (raw = {}) => {
  const before = Number(raw.balance_before);
  const after = Number(raw.balance_after);
  const known = raw.balance_before != null && raw.balance_after != null && Number.isFinite(before) && Number.isFinite(after);
  if (known && before !== after) return after > before ? 'credit' : 'debit';
  if (isPendingRow(raw)) return 'pending';
  const direction = String(raw.meta?.direction || '').toLowerCase();
  if (['add', 'credit'].includes(direction)) return 'credit';
  if (['deduct', 'debit'].includes(direction)) return 'debit';
  return String(raw.type || '').toLowerCase() === 'withdrawal' ? 'debit' : 'credit';
};

/** 'return' for App\Models\OrderReturn, 'order' for App\Models\Order, '' for anything else. */
export const walletReferenceType = (value) => {
  const name = String(value || '').split('\\').pop();
  if (name === 'OrderReturn') return 'return';
  if (name === 'Order') return 'order';
  return '';
};

export const toWalletTransaction = (raw = {}) => {
  const amount = money(Math.abs(Number(raw.amount) || 0));
  const direction = transactionDirection(raw);
  const type = String(raw.type || '').toLowerCase();
  return {
    id: raw.id,
    type,
    direction,
    amount,
    // A pending refund did not change the balance.
    signedAmount: direction === 'debit' ? -amount : direction === 'pending' ? 0 : amount,
    referenceType: walletReferenceType(raw.reference_type),
    referenceId: raw.reference_id ?? null,
    isPendingRefund: Boolean(raw.meta?.pending_refund) || type === 'refund_hold',
    settledFromPending: Boolean(raw.meta?.settled_from_pending),
    balanceBefore: money(raw.balance_before),
    balanceAfter: money(raw.balance_after),
    reason: text(raw.reason),
    adminName: text(raw.meta?.admin_name),
    createdAt: raw.created_at || '',
    date: raw.created_at ? String(raw.created_at).slice(0, 10) : '',
    time: raw.created_at ? String(raw.created_at).slice(11, 16) : '',
  };
};

// Newest first by time, then by id, so transactions made in the same second keep a fixed order.
const newestFirst = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || Number(b.id) - Number(a.id);

// The history is paginated (15 rows by default, `per_page` and `page` are honoured). The pagination info may come as
// `transactions_meta` next to a plain array, as `transactions: { data, meta }`, or not at all (stage sends none).
const transactionRows = (raw) => (Array.isArray(raw?.transactions) ? raw.transactions : list(raw?.transactions?.data));

/** { total, lastPage, perPage, currentPage } from the wallet answer, or null when the server sends no pagination info. */
export const walletTransactionsMeta = (raw) => {
  const meta = raw?.transactions_meta ?? (Array.isArray(raw?.transactions) ? null : raw?.transactions?.meta);
  if (!meta || typeof meta !== 'object') return null;
  const number = (value) => (Number.isFinite(Number(value)) && value !== null && value !== '' ? Number(value) : null);
  const result = { total: number(meta.total), lastPage: number(meta.last_page), perPage: number(meta.per_page), currentPage: number(meta.current_page) };
  return Object.values(result).some((value) => value !== null) ? result : null;
};

/** The wallet as the screen shows it. `null` in, `null` out: no wallet answer is different from an empty wallet. */
export const toWallet = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const rows = transactionRows(raw);
  const meta = walletTransactionsMeta(raw);
  return {
    id: raw.id,
    userId: raw.user_id,
    balance: money(raw.balance),
    pendingRefunds: money(raw.pending_refunds_balance),
    totalDeposited: money(raw.total_deposited),
    totalSpent: money(raw.total_spent),
    totalRefunded: money(raw.total_refunded),
    isActive: raw.is_active !== false && raw.is_active !== 0,
    lastTransactionAt: raw.last_transaction_at || '',
    transactions: rows.map(toWalletTransaction).sort(newestFirst),
    // How many transactions the wallet has in all (the server's count when it sends one, else the rows read).
    transactionsTotal: Math.max(meta?.total ?? 0, rows.length),
  };
};

export const WALLET_PAGE_SIZE = 50;
export const WALLET_MAX_PAGES = 50;

/**
 * Reads every page of the history. `fetchPage({ page, per_page })` resolves with the wallet object of that page.
 * With pagination info it reads up to `last_page`; without it, it keeps going while a page comes back as full as the
 * first one (the server may cap `per_page`), and stops at a short or empty page, or a page that adds nothing new.
 * Rows are de-duplicated by id (a transaction made between two reads shifts the pages). The totals come from page 1.
 */
export const loadWalletPages = async (fetchPage, { perPage = WALLET_PAGE_SIZE, maxPages = WALLET_MAX_PAGES } = {}) => {
  const first = await fetchPage({ page: 1, per_page: perPage });
  if (!first || typeof first !== 'object') return null;
  const meta = walletTransactionsMeta(first);
  const rows = [...transactionRows(first)];
  const seen = new Set(rows.map((row) => row?.id));
  const fullPage = rows.length;
  const lastPage = Math.min(meta?.lastPage ?? maxPages, maxPages);
  let previous = rows.length;
  for (let page = 2; page <= lastPage; page += 1) {
    if (!meta?.lastPage && (previous === 0 || previous < fullPage)) break;
    const next = transactionRows(await fetchPage({ page, per_page: perPage }));
    const fresh = next.filter((row) => !seen.has(row?.id));
    fresh.forEach((row) => seen.add(row?.id));
    rows.push(...fresh);
    previous = next.length;
    if (!meta?.lastPage && !fresh.length) break;
  }
  return toWallet({ ...first, transactions: rows, transactions_meta: meta ? { total: meta.total ?? rows.length } : null });
};

/**
 * Errors: type invalid; direction required|invalid (adjustment only);
 * amount required|number|positive|too_large; reason required|too_short|too_long;
 * balance exceeds (a debit above the balance, when the balance is known).
 */
export const validateTransaction = ({ type = '', direction = '', amount = '', reason = '' } = {}, balance = null) => {
  const errors = {};
  if (!TRANSACTION_TYPES.includes(type)) errors.type = 'invalid';
  if (type === 'adjustment') {
    if (!text(direction)) errors.direction = 'required';
    else if (!ADJUSTMENT_DIRECTIONS.includes(direction)) errors.direction = 'invalid';
  }
  const raw = text(amount);
  if (!raw) errors.amount = 'required';
  else if (!/^-?\d+([.,]\d+)?$/.test(raw)) errors.amount = 'number';
  else {
    const value = Number(raw.replace(',', '.'));
    if (value <= 0 || money(value) <= 0) errors.amount = 'positive';
    else if (value > AMOUNT_MAX) errors.amount = 'too_large';
  }
  const debit = type === 'withdrawal' || (type === 'adjustment' && direction === 'deduct');
  const known = balance !== null && balance !== undefined && Number.isFinite(Number(balance));
  if (!errors.amount && debit && known && money(Number(raw.replace(',', '.'))) > Number(balance)) errors.amount = 'exceeds';
  const why = text(reason);
  if (!why) errors.reason = 'required';
  else if (why.length < REASON_MIN) errors.reason = 'too_short';
  else if (why.length > REASON_MAX) errors.reason = 'too_long';
  return errors;
};

/** The POST body. `direction` is sent for an adjustment only. */
export const toTransactionPayload = ({ type, direction, amount, reason } = {}) => ({
  type,
  ...(type === 'adjustment' ? { direction } : {}),
  amount: money(Number(text(amount).replace(',', '.'))),
  reason: text(reason),
});

/** The server's message in the admin's language, or '' when there is nothing useful to show. */
export const transactionErrorText = (error, lang = 'ar') => {
  const status = error?.response?.status;
  const data = error?.response?.data;
  const first = data?.errors ? Object.values(data.errors).flat()[0] : '';
  const raw = String(first || data?.message || '');
  const en = lang === 'en';
  const insufficient = raw.match(/Insufficient wallet balance\. Current balance: ([\d.]+)/i);
  if (insufficient) return en ? `Not enough balance: the wallet has ${insufficient[1]}.` : `الرصيد غير كافٍ: رصيد المحفظة ${insufficient[1]}.`;
  if (/reason field must be at least/i.test(raw)) return en ? `The reason must be at least ${REASON_MIN} characters.` : `السبب لازم يكون ${REASON_MIN} أحرف على الأقل.`;
  if (/reason field must not be greater/i.test(raw)) return en ? `The reason must be at most ${REASON_MAX} characters.` : `السبب بحد أقصى ${REASON_MAX} حرف.`;
  if (/reason field is required/i.test(raw)) return en ? 'Enter the reason.' : 'اكتب السبب.';
  if (/amount field must be greater than 0/i.test(raw)) return en ? 'The amount must be more than zero.' : 'المبلغ لازم يكون أكبر من صفر.';
  if (/amount field must be a number/i.test(raw)) return en ? 'The amount must be a number.' : 'المبلغ لازم يكون رقم.';
  if (/direction field is required/i.test(raw)) return en ? 'Choose add or deduct for an adjustment.' : 'اختر إضافة أو خصم للتسوية.';
  if (status === 404) return en ? 'This customer no longer exists.' : 'هذا العميل غير موجود.';
  if (status === 403) return en ? 'You do not have permission to change wallets.' : 'ليست لديك صلاحية لتعديل المحافظ.';
  if (status >= 500 || !raw) return '';
  return raw;
};

/** Why a wallet could not be loaded, in the admin's language. */
export const walletLoadErrorText = (error, lang = 'ar') => {
  const en = lang === 'en';
  if (error?.response?.status === 404) return en ? 'This customer has no wallet.' : 'لا توجد محفظة لهذا العميل.';
  if (error?.response?.status === 403) return en ? 'You do not have permission to view wallets.' : 'ليست لديك صلاحية لعرض المحافظ.';
  return en ? 'Failed to load the wallet.' : 'فشل تحميل المحفظة.';
};
