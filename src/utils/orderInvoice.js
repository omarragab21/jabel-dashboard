// Printable invoice for one order, opened from the order details window (QA V4 2026-12-18, item 09).
// buildOrderInvoiceHtml only builds the page text (so it can be tested); printOrderInvoice opens it and prints.
import { escapeHtml, sanitizeUrl } from './sanitize';
import { formatMoneyText } from './money';

const TEXT = {
  ar: {
    title: 'فاتورة', order: 'رقم الطلب', date: 'التاريخ', status: 'الحالة', customer: 'العميل', phone: 'الجوال',
    email: 'البريد', address: 'العنوان', product: 'المنتج', qty: 'الكمية', unit: 'سعر الوحدة', total: 'الإجمالي',
    subtotal: 'المجموع الفرعي', shipping: 'الشحن', free: 'مجاني', discount: 'الخصم', tax: 'الضريبة',
    grand: 'الإجمالي المستحق', payment: 'طريقة الدفع', notes: 'ملاحظات',
  },
  en: {
    title: 'Invoice', order: 'Order number', date: 'Date', status: 'Status', customer: 'Customer', phone: 'Phone',
    email: 'Email', address: 'Address', product: 'Product', qty: 'Qty', unit: 'Unit price', total: 'Total',
    subtotal: 'Subtotal', shipping: 'Shipping', free: 'Free', discount: 'Discount', tax: 'Tax',
    grand: 'Total due', payment: 'Payment method', notes: 'Notes',
  },
};

const choiceLines = (product) => (product.choices || [])
  .map((choice) => (choice.options || []).map((option) => `${option.group}: ${option.name}`).join(' · '))
  .filter(Boolean);

// Add-ons (gift wrapping...) and what the customer wrote with them, so whoever packs the order sees it.
const addonLines = (product) => (product.addons || [])
  .map((addon) => `+ ${addon.name}${addon.text ? `: «${addon.text}»` : ''}`);

export const buildOrderInvoiceHtml = ({ order, locale = 'ar', currency = '', siteName = '', logo = '', statusText = '', paymentText = '' }) => {
  const isAr = locale !== 'en';
  const L = TEXT[isAr ? 'ar' : 'en'];
  const e = escapeHtml;
  const money = (value, sign = '') => `<bdi dir="ltr">${e(sign)}${e(formatMoneyText(value, currency))}</bdi>`;
  const o = order || {};
  const ref = e(o.orderNumber || o.id || '');
  const logoUrl = logo ? sanitizeUrl(logo) : '';

  const rows = (o.products || []).map((p) => {
    const quantity = Number(p.quantity) || 1;
    const unit = Number(p.price) || 0;
    return `<tr>
      <td><div class="p-name">${e(p.name)}</div>${[...choiceLines(p), ...addonLines(p)].map((line) => `<div class="p-opt">${e(line)}</div>`).join('')}</td>
      <td class="num">${e(quantity)}</td>
      <td class="num">${money(unit)}</td>
      <td class="num">${money(unit * quantity)}</td>
    </tr>`;
  }).join('');

  const shipping = Number(o.shipping) || 0;
  const discount = Number(o.discount) || 0;
  const line = (label, value, cls = '') => `<div class="t-row ${cls}"><span>${label}</span><span>${value}</span></div>`;

  return `<!DOCTYPE html>
<html dir="${isAr ? 'rtl' : 'ltr'}" lang="${isAr ? 'ar' : 'en'}">
<head>
<meta charset="utf-8" />
<title>${e(L.title)} #${ref}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px; font-family: 'IBM Plex Sans Arabic', Tahoma, Arial, sans-serif; color: #111827; font-size: 13px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 2px solid #111827; padding-bottom: 14px; }
  .head h1 { margin: 0 0 6px; font-size: 22px; }
  .head p { margin: 2px 0; color: #374151; }
  .brand { text-align: end; }
  .brand img { max-height: 56px; max-width: 160px; object-fit: contain; }
  .brand .name { font-weight: 700; margin-top: 4px; }
  .party { margin: 16px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 4px 24px; }
  .party p { margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { padding: 8px 6px; border-bottom: 1px solid #e5e7eb; text-align: start; vertical-align: top; }
  th { background: #f3f4f6; font-size: 12px; }
  .num { text-align: center; white-space: nowrap; }
  .p-name { font-weight: 600; }
  .p-opt { color: #6b7280; font-size: 12px; }
  .totals { margin-top: 14px; margin-inline-start: auto; width: 320px; max-width: 100%; }
  .t-row { display: flex; justify-content: space-between; padding: 4px 0; }
  .t-grand { border-top: 2px solid #111827; margin-top: 6px; padding-top: 8px; font-weight: 800; font-size: 15px; }
  .foot { margin-top: 18px; color: #374151; }
  @media print { body { padding: 10px; } }
</style>
</head>
<body>
  <div class="head">
    <div>
      <h1>${e(L.title)}</h1>
      <p>${e(L.order)}: <bdi dir="ltr" style="unicode-bidi:isolate;white-space:nowrap" data-testid="invoice-order-number">#${ref}</bdi></p>
      <p>${e(L.date)}: <bdi dir="ltr">${e([o.date, o.time].filter(Boolean).join(' '))}</bdi></p>
      ${statusText ? `<p>${e(L.status)}: ${e(statusText)}</p>` : ''}
    </div>
    <div class="brand">
      ${logoUrl ? `<img src="${logoUrl}" alt="" />` : ''}
      ${siteName ? `<div class="name">${e(siteName)}</div>` : ''}
    </div>
  </div>
  <div class="party">
    <p><b>${e(L.customer)}:</b> ${e(o.customerName || '—')}</p>
    <p><b>${e(L.phone)}:</b> <bdi dir="ltr">${e(o.customerPhone || '—')}</bdi></p>
    <p><b>${e(L.email)}:</b> ${e(o.customerEmail || '—')}</p>
    <p><b>${e(L.address)}:</b> ${e(o.customerAddress || '—')}</p>
  </div>
  <table>
    <thead><tr><th>${e(L.product)}</th><th class="num">${e(L.qty)}</th><th class="num">${e(L.unit)}</th><th class="num">${e(L.total)}</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    ${line(e(L.subtotal), money(o.subtotal))}
    ${line(e(L.shipping), shipping > 0 ? money(shipping) : e(L.free))}
    ${discount > 0 ? line(`${e(L.discount)}${o.couponCode ? ` (${e(o.couponCode)})` : ''}`, money(discount, '-')) : ''}
    ${line(e(L.tax), money(o.tax))}
    ${line(e(L.grand), money(o.total), 't-grand')}
  </div>
  <div class="foot">
    ${paymentText ? `<p>${e(L.payment)}: ${e(paymentText)}</p>` : ''}
    ${o.notes ? `<p>${e(L.notes)}: ${e(o.notes)}</p>` : ''}
  </div>
</body>
</html>`;
};

/** Opens the invoice in a new window and starts printing. Returns false when the browser blocked the window. */
export const printOrderInvoice = (options) => {
  const win = window.open('', '_blank');
  if (!win) return false;
  win.opener = null;
  win.document.write(buildOrderInvoiceHtml(options));
  win.document.close();
  win.focus();
  // Wait for the logo so it is on the printed page.
  const images = [...win.document.images];
  const ready = images.map((img) => (img.complete ? Promise.resolve() : new Promise((done) => { img.onload = done; img.onerror = done; })));
  Promise.race([Promise.all(ready), new Promise((done) => setTimeout(done, 1500))]).then(() => win.print());
  return true;
};
