// Chosen product options travel with each order item, in `items[].description`:
//   { "choices": [ { "quantity": 1, "options": [ { "id": 119, "attribute": "اللون", "name": "أسود ملكي" } ] } ] }
// Older orders carry them in the notes:  [MG-OPTIONS]{"v":1,"items":[{"p":75,"q":1,"o":[119]}]}[/MG-OPTIONS]
// The notes otherwise hold the customer's text and, once cancelled, the reason ([MG-CANCEL]).
//
// Written by the website (website/src/domain/order/orderOptions.js); keep the
// format in sync. The dashboard only reads it.

const BLOCK = /\s*\[MG-OPTIONS\]([\s\S]*?)\[\/MG-OPTIONS\]\s*/;

/** Notes without the options block (what the customer actually wrote). */
export const stripOrderOptions = (notes) => String(notes ?? '').replace(BLOCK, '\n').replace(/\s*\[MG-CANCEL\][\s\S]*?\[\/MG-CANCEL\]\s*/, '\n').trim();

// A cancellation reason travels in the notes too, because the order API does not keep a
// `cancellation_reason` field:  [MG-CANCEL]why[/MG-CANCEL]
const CANCEL_OPEN = '[MG-CANCEL]';
const CANCEL_CLOSE = '[/MG-CANCEL]';
const CANCEL_BLOCK = /\s*\[MG-CANCEL\]([\s\S]*?)\[\/MG-CANCEL\]\s*/;
const NOTES_LIMIT = 1000;

/** The cancellation reason stored in an order's notes ('' when there is none). */
export const parseCancelReason = (notes) => {
  const match = String(notes ?? '').match(CANCEL_BLOCK);
  return match ? match[1].trim() : '';
};

/**
 * Notes with the cancellation reason added (or replaced). The customer's text is shortened first when the
 * API limit (1000 characters) is tight; the options block and the reason are kept.
 */
export const withCancelReason = (notes, reason) => {
  const cleanReason = String(reason ?? '').replace(/\[\/?MG-CANCEL\]/g, '').trim();
  const withoutCancel = String(notes ?? '').replace(CANCEL_BLOCK, '\n').trim();
  if (!cleanReason) return withoutCancel;
  const optionsMatch = withoutCancel.match(BLOCK);
  const optionsBlock = optionsMatch ? optionsMatch[0].trim() : '';
  let text = withoutCancel.replace(BLOCK, '\n').trim();
  const block = `${CANCEL_OPEN}${cleanReason}${CANCEL_CLOSE}`;
  const join = (customerText) => [customerText, optionsBlock, block].filter(Boolean).join('\n\n');
  let result = join(text);
  if (result.length > NOTES_LIMIT) {
    text = text.slice(0, Math.max(0, text.length - (result.length - NOTES_LIMIT))).trim();
    result = join(text);
  }
  return result.length > NOTES_LIMIT ? result.slice(0, NOTES_LIMIT - CANCEL_CLOSE.length) + CANCEL_CLOSE : result;
};

/** [{ p, q, o }] from an order's notes; [] when there is no valid block. */
export const parseOrderOptions = (notes) => {
  const match = String(notes ?? '').match(BLOCK);
  if (!match) return [];
  try {
    const data = JSON.parse(match[1]);
    return (Array.isArray(data?.items) ? data.items : [])
      .map((entry) => ({
        p: Number(entry?.p),
        q: Math.max(1, Math.floor(Number(entry?.q) || 1)),
        o: (Array.isArray(entry?.o) ? entry.o : []).map(Number).filter(Number.isFinite),
      }))
      .filter((entry) => Number.isFinite(entry.p) && entry.o.length);
  } catch {
    return [];
  }
};

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * The chosen options of one order item: [{ quantity, options: [{ id, group, name, hex }] }].
 * Read from the item's `description`; older orders fall back to the notes block (`entries`).
 * Names come from the product's options in the language the order was fetched in, else as stored.
 */
// A customer's note on an order line rides at the end of its description, after the options
// ("Size: L | ملاحظة: gift wrap", or "ملاحظة: gift wrap" alone); see website domain/cart/cartNotes.js.
const ITEM_NOTE_PART = /(?:^|\s*\|\s*)(?:ملاحظة|Note):\s*([\s\S]*)$/;
/** The customer's note on an order item, or ''. */
export const orderItemNote = (orderItem) => {
  const text = typeof orderItem?.description === 'string' ? orderItem.description : '';
  const match = text.match(ITEM_NOTE_PART);
  return match ? match[1].trim() : '';
};
/**
 * The add-ons of an order item (gift wrapping...), as the order API returns them in `items[].addons`:
 * [{ id, name, unitPrice, total, text }] — text is what the customer wrote (a gift message), '' when none.
 */
export const orderItemAddons = (orderItem) => (Array.isArray(orderItem?.addons) ? orderItem.addons : [])
  .filter((addon) => addon && (addon.addon_name || addon.name))
  .map((addon, index) => {
    const name = addon.addon_name ?? addon.name;
    const unitPrice = Number(addon.unit_price_impact ?? 0) || 0;
    return {
      id: addon.id ?? addon.addon_id ?? index,
      name: typeof name === 'object' ? (name.ar || name.en || '') : String(name),
      unitPrice,
      total: Number(addon.total_price_impact ?? unitPrice * (Number(orderItem.quantity) || 1)) || 0,
      text: String(addon.input_value ?? '').trim(),
    };
  });
const withoutItemNote = (text) => String(text ?? '').replace(ITEM_NOTE_PART, '').trim();

export const orderItemChoices = (orderItem, entries = [], lang = '') => {
  const productId = Number(orderItem?.product_id ?? orderItem?.product?.id);
  const productOptions = orderItem?.product?.options ?? orderItem?.options;
  const available = new Map(
    (Array.isArray(productOptions) ? productOptions : [])
      .map((option) => [Number(option.id), option]),
  );
  const resolve = (id, stored = {}) => {
    const option = available.get(Number(id));
    if (!option && !stored.name) return null;
    const code = String(option?.value_code ?? '');
    return {
      id: Number(id),
      group: String(option?.attribute?.translations?.[lang]?.name ?? option?.attribute_name ?? stored.attribute ?? ''),
      name: String(option?.translations?.[lang]?.name ?? option?.name ?? stored.name ?? ''),
      hex: option && (option.type === 'color_swatch' || HEX.test(code)) ? code : null,
    };
  };

  // The API keeps the chosen variant as plain text on the item ("Pack Size: 30 ml, Colour: Black") and as
  // `variant_details`; read whichever is there so the admin sees which variant to pack.
  const variantDetails = Array.isArray(orderItem?.variant_details) ? orderItem.variant_details : [];
  const text = withoutItemNote(typeof orderItem?.description === 'string' ? orderItem.description : '');
  const fromText = text && text !== '-'
    ? text.split(', ').map((part) => {
      const at = part.indexOf(': ');
      return at > 0 ? { id: 0, group: part.slice(0, at), name: part.slice(at + 2), hex: null } : { id: 0, group: '', name: part, hex: null };
    }).filter((option) => option.name)
      // An item without options is stored with its own name as the description: that is not a variant.
      .filter((option) => option.group || ![orderItem.name, orderItem.product_name, orderItem.product?.name].some((name) => name && String(name).trim().toLowerCase() === option.name.trim().toLowerCase()))
    : [];
  const fromDetails = variantDetails
    .map((detail) => ({ id: Number(detail?.id) || 0, group: String(detail?.attribute_name ?? ''), name: String(detail?.option_name ?? ''), hex: /^#[0-9a-f]{3,8}$/i.test(String(detail?.value_code ?? '')) ? detail.value_code : null }))
    .filter((option) => option.name);
  const flat = fromDetails.length ? fromDetails : fromText;
  if (flat.length) return [{ quantity: Math.max(1, Math.floor(Number(orderItem?.quantity) || 1)), options: flat }];

  const described = orderItem?.description?.choices;
  if (Array.isArray(described)) {
    return described
      .map((choice) => ({
        quantity: Math.max(1, Math.floor(Number(choice?.quantity) || 1)),
        options: (Array.isArray(choice?.options) ? choice.options : []).map((option) => resolve(option?.id, option)).filter(Boolean),
      }))
      .filter((choice) => choice.options.length);
  }

  return entries
    .filter((entry) => entry.p === productId)
    .map((entry) => ({ quantity: entry.q, options: entry.o.map((id) => resolve(id)).filter(Boolean) }))
    .filter((choice) => choice.options.length);
};
