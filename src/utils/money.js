// One way to write an amount everywhere in the dashboard (QA 2026-12-12, item 9: the screens showed
// «12.00 د.أ», «6,095د.أ», «د.أ45», «85 د.أ»). Always: the number with thousands separators and 2 decimals, a space,
// then the currency («د.أ» in Arabic, «JOD» in English). components/RiyalAmount.vue renders it in templates; this
// file gives the same text for strings (labels, tooltips, CSV).
export const MONEY_DECIMALS = 2;

/** 1234.5 → "1,234.50" (Latin digits, as on the website and in the API). */
export const formatMoneyNumber = (value, decimals = MONEY_DECIMALS) => {
  const number = Number(value);
  return (Number.isFinite(number) ? number : 0).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};

/** 1234.5, "د.أ" → "1,234.50 د.أ". */
export const formatMoneyText = (value, currency, decimals = MONEY_DECIMALS) => `${formatMoneyNumber(value, decimals)} ${currency}`.trim();
