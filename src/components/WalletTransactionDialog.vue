<script setup>
import { computed, ref, watch } from 'vue';
import { useAdminText } from '../composables/useAdminText';
import adminManagementService from '../application/adminManagementService';
import {
  REASON_MAX, REASON_MIN, transactionErrorText, transactionTypeLabel, validateTransaction,
} from '../domain/customers/wallet';

// Add a manual credit, debit or adjustment to a customer's wallet (POST /users/{id}/wallet/transactions).
const props = defineProps({
  open: { type: Boolean, default: false },
  customer: { type: Object, default: null }, // { id, name }
  balance: { type: Number, default: 0 },
  currency: { type: String, default: '' },
});
const emit = defineEmits(['close', 'done']);

const { tx, locale } = useAdminText();
const blank = () => ({ type: 'deposit', direction: 'add', amount: '', reason: '' });
const form = ref(blank());
const touched = ref(false);
const saving = ref(false);
const serverError = ref('');

watch(() => [props.open, props.customer?.id], ([open]) => {
  if (!open) return;
  form.value = blank();
  touched.value = false;
  serverError.value = '';
}, { immediate: true });

const types = [
  { key: 'deposit', hint: ['إضافة رصيد للعميل', 'Add funds to the customer'] },
  { key: 'withdrawal', hint: ['خصم رصيد من العميل', 'Take funds from the customer'] },
  { key: 'adjustment', hint: ['تصحيح محاسبي بإضافة أو خصم', 'An accounting correction, add or deduct'] },
];

const isDebit = computed(() => form.value.type === 'withdrawal' || (form.value.type === 'adjustment' && form.value.direction === 'deduct'));
const errors = computed(() => (touched.value ? validateTransaction(form.value, props.balance) : {}));
const amountNumber = computed(() => {
  const raw = String(form.value.amount ?? '').trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(raw) ? Math.round(Number(raw) * 100) / 100 : null;
});
const balanceAfter = computed(() => {
  if (!amountNumber.value || amountNumber.value <= 0) return null;
  return Math.round((props.balance + (isDebit.value ? -amountNumber.value : amountNumber.value)) * 100) / 100;
});
const money = (value) => Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ERROR_TEXT = {
  type: { invalid: ['اختر نوع المعاملة', 'Choose the transaction type'] },
  direction: { required: ['اختر إضافة أو خصم', 'Choose add or deduct'], invalid: ['الاتجاه غير صحيح', 'Invalid direction'] },
  amount: {
    required: ['أدخل المبلغ', 'Enter the amount'],
    number: ['المبلغ لازم يكون رقم', 'The amount must be a number'],
    positive: ['المبلغ لازم يكون أكبر من صفر', 'The amount must be more than zero'],
    too_large: ['المبلغ كبير جداً', 'The amount is too large'],
  },
  reason: {
    required: ['اكتب سبب المعاملة', 'Enter the reason'],
    too_short: [`السبب ${REASON_MIN} أحرف على الأقل`, `At least ${REASON_MIN} characters`],
    too_long: [`السبب بحد أقصى ${REASON_MAX} حرف`, `At most ${REASON_MAX} characters`],
  },
};
const errorText = (field) => {
  const code = errors.value[field];
  if (!code) return '';
  if (field === 'amount' && code === 'exceeds') return tx(`المبلغ أكبر من رصيد المحفظة (${money(props.balance)})`, `More than the wallet balance (${money(props.balance)})`);
  const pair = ERROR_TEXT[field]?.[code];
  return pair ? tx(pair[0], pair[1]) : '';
};

const close = () => { if (!saving.value) emit('close'); };

const submit = async () => {
  touched.value = true;
  serverError.value = '';
  if (Object.keys(validateTransaction(form.value, props.balance)).length) return;
  saving.value = true;
  try {
    const result = await adminManagementService.createWalletTransaction(props.customer.id, form.value);
    emit('done', result);
  } catch (error) {
    serverError.value = transactionErrorText(error, locale.value) || tx('تعذّر حفظ المعاملة، حاول مرة أخرى', 'Could not save the transaction, please try again');
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <div v-if="open && customer" class="modal-overlay" @click.self="close">
    <div class="modal-content" role="dialog" aria-modal="true" aria-labelledby="wallet-dialog-title" data-testid="wallet-dialog">
      <button class="modal-close" type="button" :aria-label="tx('إغلاق', 'Close')" @click="close">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
      <div class="dialog-head">
        <span class="head-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></svg>
        </span>
        <div>
          <h2 id="wallet-dialog-title">{{ tx('معاملة جديدة على المحفظة', 'New wallet transaction') }}</h2>
          <p data-testid="wallet-dialog-customer">{{ customer.name }} ({{ tx('الرصيد', 'Balance') }}: <b dir="ltr">{{ money(balance) }} {{ currency }}</b>)</p>
        </div>
      </div>

      <form class="dialog-body" novalidate @submit.prevent="submit">
        <div class="form-group">
          <span class="form-label">{{ tx('نوع المعاملة', 'Transaction type') }} <span class="req">*</span></span>
          <div class="segments" role="radiogroup" :aria-label="tx('نوع المعاملة', 'Transaction type')">
            <button
              v-for="type in types" :key="type.key" type="button" role="radio" class="segment"
              :class="{ active: form.type === type.key }" :aria-checked="form.type === type.key" :data-testid="`wallet-type-${type.key}`"
              :title="tx(type.hint[0], type.hint[1])" @click="form.type = type.key"
            >{{ transactionTypeLabel(type.key, locale) }}</button>
          </div>
          <span v-if="errors.type" class="field-error" data-testid="error-type">{{ errorText('type') }}</span>
        </div>

        <div v-if="form.type === 'adjustment'" class="form-group" data-testid="wallet-direction-group">
          <span class="form-label">{{ tx('اتجاه التسوية', 'Adjustment direction') }} <span class="req">*</span></span>
          <div class="segments" role="radiogroup">
            <button type="button" role="radio" class="segment" :class="{ active: form.direction === 'add' }" :aria-checked="form.direction === 'add'" data-testid="wallet-direction-add" @click="form.direction = 'add'">{{ tx('إضافة', 'Add') }}</button>
            <button type="button" role="radio" class="segment" :class="{ active: form.direction === 'deduct' }" :aria-checked="form.direction === 'deduct'" data-testid="wallet-direction-deduct" @click="form.direction = 'deduct'">{{ tx('خصم', 'Deduct') }}</button>
          </div>
          <span v-if="errors.direction" class="field-error" data-testid="error-direction">{{ errorText('direction') }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="wallet-amount">{{ tx('المبلغ', 'Amount') }} <span class="req">*</span></label>
          <input
            id="wallet-amount" v-model="form.amount" type="text" inputmode="decimal" dir="ltr" autocomplete="off"
            class="form-control" :class="{ invalid: errors.amount }" :placeholder="tx('مثال: 50', 'e.g. 50')" maxlength="12"
            data-testid="wallet-amount"
          />
          <span v-if="errors.amount" class="field-error" data-testid="error-amount">{{ errorText('amount') }}</span>
          <span v-else-if="balanceAfter !== null" class="after-hint" :class="{ warn: balanceAfter < 0 }" data-testid="wallet-after">
            {{ tx('الرصيد بعد الحفظ', 'Balance after saving') }}: <b dir="ltr">{{ money(balanceAfter) }} {{ currency }}</b>
          </span>
        </div>

        <div class="form-group">
          <label class="form-label" for="wallet-reason">{{ tx('السبب (يُحفظ للمراجعة)', 'Reason (kept for audit)') }} <span class="req">*</span></label>
          <textarea
            id="wallet-reason" v-model="form.reason" rows="3" class="form-control textarea" :class="{ invalid: errors.reason }"
            :placeholder="tx('مثال: مكافأة ولاء', 'e.g. loyalty reward')" data-testid="wallet-reason"
          ></textarea>
          <span v-if="errors.reason" class="field-error" data-testid="error-reason">{{ errorText('reason') }}</span>
        </div>

        <div v-if="serverError" class="server-error" role="alert" data-testid="wallet-server-error">{{ serverError }}</div>

        <div class="dialog-foot">
          <button type="button" class="btn-cancel" :disabled="saving" data-testid="wallet-cancel" @click="close">{{ tx('إلغاء', 'Cancel') }}</button>
          <button type="submit" class="btn-save" :disabled="saving" data-testid="wallet-save">
            <span v-if="saving" class="spinner"></span>
            {{ tx('حفظ المعاملة', 'Save transaction') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.modal-overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.55); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 1rem; }
.modal-content { background: #fff; border-radius: 12px; width: 100%; max-width: 480px; position: relative; box-shadow: 0 20px 60px rgba(0,0,0,0.25); max-height: 95vh; overflow-y: auto; font-family: 'IBM Plex Sans Arabic', sans-serif; }
.modal-close { position: absolute; top: 1.1rem; inset-inline-end: 1.1rem; background: transparent; color: #6b7280; border: none; width: 28px; height: 28px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.modal-close:hover { background: #f3f4f6; }
.dialog-head { display: flex; align-items: center; gap: 0.8rem; padding: 1.3rem 1.5rem 1rem; border-bottom: 1px solid #e5e7eb; }
.dialog-head h2 { margin: 0; font-size: 1.08rem; font-weight: 800; color: #111827; }
.dialog-head p { margin: 0.15rem 0 0; font-size: 0.8rem; color: #6b7280; }
.head-icon { width: 42px; height: 42px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; background: rgba(102, 0, 51, 0.08); color: #660033; }
.dialog-body { padding: 1.1rem 1.5rem 1.4rem; display: flex; flex-direction: column; gap: 0.95rem; }
.form-group { display: flex; flex-direction: column; gap: 0.35rem; }
.form-label { font-size: 0.8rem; font-weight: 700; color: #374151; }
.req { color: #660033; }
.segments { display: flex; gap: 0.4rem; background: #f3f4f6; padding: 0.25rem; border-radius: 10px; }
.segment { flex: 1; padding: 0.5rem 0.4rem; border: none; border-radius: 8px; background: transparent; font-family: inherit; font-size: 0.83rem; font-weight: 700; color: #6b7280; cursor: pointer; }
.segment.active { background: #fff; color: #660033; box-shadow: 0 1px 3px rgba(0,0,0,0.12); }
.form-control { width: 100%; box-sizing: border-box; height: 42px; padding: 0 0.9rem; border: 1px solid #e5e7eb; border-radius: 8px; font-family: inherit; font-size: 0.85rem; color: #111827; background: #f9fafb; outline: none; }
.form-control:focus { background: #fff; border-color: #660033; box-shadow: 0 0 0 3px rgba(102, 0, 51, 0.12); }
.form-control.invalid { border-color: #dc2626; background: #fef2f2; }
.textarea { height: auto; padding: 0.6rem 0.9rem; resize: vertical; }
.field-error { color: #dc2626; font-size: 0.74rem; font-weight: 600; }
.after-hint { font-size: 0.76rem; color: #374151; }
.after-hint.warn { color: #ea580c; }
.server-error { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; border-radius: 8px; padding: 0.65rem 0.85rem; font-size: 0.8rem; font-weight: 600; }
.dialog-foot { display: flex; gap: 0.6rem; justify-content: flex-end; padding-top: 0.4rem; border-top: 1px solid #f3f4f6; margin-top: 0.2rem; }
.btn-cancel { padding: 0.6rem 1.1rem; border-radius: 8px; border: 1px solid #e5e7eb; background: #fff; color: #374151; font-family: inherit; font-weight: 700; font-size: 0.85rem; cursor: pointer; }
.btn-save { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.6rem 1.3rem; border-radius: 8px; border: none; background: #660033; color: #fff; font-family: inherit; font-weight: 700; font-size: 0.85rem; cursor: pointer; }
.btn-save:hover:not(:disabled) { background: #4d0026; }
.btn-save:disabled, .btn-cancel:disabled { opacity: 0.6; cursor: not-allowed; }
.spinner { width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.45); border-top-color: #fff; border-radius: 50%; animation: spin 0.7s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (max-width: 520px) {
  .dialog-foot button { flex: 1; justify-content: center; }
}
</style>
