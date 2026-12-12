<template>
  <div class="loc-page" data-testid="rules-page">
    <!-- The list; the add / edit form replaces it as a page of its own (/admin/discount-rules/new, /:id/edit) -->
    <div v-show="!showForm" class="list-view" style="display: contents">
      <header class="loc-header">
        <div>
          <h1 class="loc-title page-title">{{ tx('أكواد الخصم', 'Discount Codes') }}</h1>
          <p class="loc-subtitle page-subtitle">{{ tx('طريقة حساب خصم تُستخدم في العروض وأكواد الخصم: نسبة أو مبلغ، مع حد أقصى وأقل طلب.', 'How a discount is calculated, reused by offers and discount codes: a percentage or an amount, with a cap and a minimum order.') }}</p>
        </div>
        <div class="loc-header-actions">
          <button type="button" class="loc-btn loc-btn-ghost" :disabled="loading" @click="load">{{ tx('تحديث', 'Refresh') }}</button>
          <button type="button" class="loc-btn loc-btn-primary" data-testid="rule-add" @click="openCreate">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
            {{ tx('قاعدة جديدة', 'New rule') }}
          </button>
        </div>
      </header>

      <div class="loc-card">
        <div v-if="loadError" class="loc-state is-error" data-testid="rules-error">
          <div class="loc-state-title">{{ tx('تعذر تحميل قواعد الخصم', 'Could not load the discount rules') }}</div>
          <div class="loc-state-text">{{ loadError }}</div>
          <button type="button" class="loc-btn loc-btn-primary" @click="load">{{ tx('إعادة المحاولة', 'Try again') }}</button>
        </div>
        <div v-else class="loc-table-wrap">
          <table class="loc-table" data-testid="rules-table">
            <thead>
              <tr>
                <th>{{ tx('القاعدة', 'Rule') }}</th>
                <th>{{ tx('الخصم', 'Discount') }}</th>
                <th>{{ tx('أقصى خصم', 'Cap') }}</th>
                <th>{{ tx('أقل طلب', 'Minimum order') }}</th>
                <th>{{ tx('مستخدمة في', 'Used by') }}</th>
                <th>{{ tx('الحالة', 'Status') }}</th>
                <th class="loc-th-actions">{{ tx('الإجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody v-if="loading && !rules.length">
              <tr v-for="n in 3" :key="n" class="loc-skeleton"><td v-for="c in 7" :key="c"><span /></td></tr>
            </tbody>
            <tbody v-else>
              <tr v-for="rule in rules" :key="rule.id" :class="{ 'is-off': !rule.is_active }" :data-testid="`rule-row-${rule.id}`">
                <td>#{{ rule.id }} · {{ rule.type === 'fixed' ? tx('مبلغ ثابت', 'Fixed amount') : tx('نسبة مئوية', 'Percentage') }}</td>
                <td><strong dir="ltr">{{ ruleLabel(rule, cur) }}</strong></td>
                <td>{{ rule.max_discount_amount === null ? '—' : `${rule.max_discount_amount} ${cur}` }}</td>
                <td>{{ rule.min_order_amount === null ? '—' : `${rule.min_order_amount} ${cur}` }}</td>
                <td>{{ tx(`${rule.offers_count} عرض · ${rule.discount_codes_count} كود`, `${rule.offers_count} offers · ${rule.discount_codes_count} codes`) }}</td>
                <td>
                  <label class="loc-switch" :class="{ 'is-busy': isPending(rule.id) }" :data-testid="`rule-toggle-${rule.id}`">
                    <input type="checkbox" :checked="rule.is_active" :disabled="isPending(rule.id)" :aria-label="tx('تفعيل القاعدة', 'Enable the rule')" @change="toggle(rule)" />
                    <span class="loc-switch-track" aria-hidden="true"></span>
                    <span class="loc-switch-text" :class="rule.is_active ? 'is-on' : 'is-off'">{{ rule.is_active ? tx('مفعلة', 'On') : tx('متوقفة', 'Off') }}</span>
                  </label>
                </td>
                <td>
                  <div class="loc-actions">
                    <button type="button" class="loc-icon-btn" :title="tx('تعديل', 'Edit')" :data-testid="`rule-edit-${rule.id}`" @click="openEdit(rule)">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>
                    </button>
                    <button type="button" class="loc-icon-btn is-danger" :title="tx('حذف', 'Delete')" :data-testid="`rule-delete-${rule.id}`" @click="remove(rule)">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="!loading && !rules.length">
                <td colspan="7">
                  <div class="loc-state" data-testid="rules-empty">
                    <div class="loc-state-title">{{ tx('لا توجد قواعد خصم بعد', 'No discount rules yet') }}</div>
                    <button type="button" class="loc-btn loc-btn-primary" @click="openCreate">{{ tx('قاعدة جديدة', 'New rule') }}</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div><!-- /list-view -->

    <EditorPage
      v-if="showForm"
      testid="rule-editor"
      :back-label="tx('أكواد الخصم', 'Discount Codes')"
      :title="editing ? tx('تعديل القاعدة', 'Edit rule') : tx('قاعدة جديدة', 'New rule')"
      :subtitle="tx('القيمة مطلوبة، والباقي اختياري', 'The value is required, the rest is optional')"
      @back="closeForm"
    >
      <form class="loc-editor" data-testid="rule-form" novalidate @submit.prevent="submit">
        <div class="loc-dialog-body">
          <div v-if="formError" class="loc-banner" role="alert" data-testid="rule-form-error">{{ formError }}</div>
          <div class="loc-row">
            <div class="loc-field">
              <label class="loc-label" for="rule-type">{{ tx('نوع الحساب', 'Calculation') }}</label>
              <select id="rule-type" v-model="form.type" class="loc-select" data-testid="rule-type">
                <option value="percentage">{{ tx('نسبة مئوية %', 'Percentage %') }}</option>
                <option value="fixed">{{ tx('مبلغ ثابت', 'Fixed amount') }}</option>
              </select>
            </div>
            <div class="loc-field">
              <label class="loc-label" for="rule-value">{{ form.type === 'fixed' ? tx('مبلغ الخصم', 'Amount') : tx('نسبة الخصم %', 'Percent') }} <span class="loc-req">*</span></label>
              <input id="rule-value" v-model="form.value" class="loc-input" :class="{ 'is-invalid': errors.value }" type="number" step="any" min="0" data-testid="rule-value" />
              <p v-if="errors.value" class="loc-error" data-testid="rule-value-error">{{ errors.value === 'too_high' ? tx('النسبة لا يمكن أن تزيد عن 100%', 'The percentage cannot be more than 100%') : tx('اكتب قيمة أكبر من صفر', 'Enter a value above zero') }}</p>
            </div>
          </div>
          <div class="loc-row">
            <div v-if="form.type === 'percentage'" class="loc-field">
              <label class="loc-label" for="rule-cap">{{ tx('أقصى مبلغ خصم (اختياري)', 'Maximum discount (optional)') }}</label>
              <input id="rule-cap" v-model="form.max_discount_amount" class="loc-input" :class="{ 'is-invalid': errors.max_discount_amount }" type="number" step="any" min="0" data-testid="rule-cap" />
              <p v-if="errors.max_discount_amount" class="loc-error">{{ tx('لا يمكن أن يكون سالبًا', 'Cannot be negative') }}</p>
            </div>
            <div class="loc-field">
              <label class="loc-label" for="rule-min">{{ tx('أقل قيمة للطلب (اختياري)', 'Minimum order (optional)') }}</label>
              <input id="rule-min" v-model="form.min_order_amount" class="loc-input" :class="{ 'is-invalid': errors.min_order_amount }" type="number" step="any" min="0" data-testid="rule-min" />
              <p v-if="errors.min_order_amount" class="loc-error">{{ tx('لا يمكن أن يكون سالبًا', 'Cannot be negative') }}</p>
            </div>
          </div>
          <label class="loc-switch" data-testid="rule-active">
            <input v-model="form.is_active" type="checkbox" />
            <span class="loc-switch-track" aria-hidden="true"></span>
            <span class="loc-switch-text" :class="form.is_active ? 'is-on' : 'is-off'">{{ form.is_active ? tx('مفعلة', 'On') : tx('متوقفة', 'Off') }}</span>
          </label>
        </div>
        <div class="loc-dialog-foot">
          <button type="button" class="loc-btn loc-btn-ghost" @click="closeForm">{{ tx('إلغاء', 'Cancel') }}</button>
          <button type="submit" class="loc-btn loc-btn-primary" :disabled="saving" data-testid="rule-submit">{{ saving ? tx('جاري الحفظ...', 'Saving...') : tx('حفظ', 'Save') }}</button>
        </div>
      </form>
    </EditorPage>

    <div class="alert-toast" :class="[toast.type, { show: toast.show }]" role="status" data-testid="rules-toast">{{ toast.message }}</div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import EditorPage from '../components/EditorPage.vue';
import { useEditorRoute } from '../composables/useEditorRoute';
import { useLocationPage } from '../composables/useLocationPage';
import { useCurrencyLabel } from '../composables/useCurrencyLabel';
import adminCatalogService from '../application/adminCatalogService';
import { emptyRuleForm, ruleFormFrom, ruleLabel, toRulePayload, validateRuleForm } from '../domain/offers/offers';
import '../assets/locations.css';

const { tx, toast, notify, errorText, isPending, toggleRow, confirmDelete } = useLocationPage();
const { cur } = useCurrencyLabel();

const rules = ref([]);
const loading = ref(false);
const loadError = ref('');

const load = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    rules.value = await adminCatalogService.listDiscountRules({ per_page: 100 });
  } catch (error) {
    loadError.value = errorText(error);
  } finally {
    loading.value = false;
  }
};
onMounted(load);

const showForm = ref(false);
const editing = ref(null);
const form = ref(emptyRuleForm());
const errors = ref({});
const formError = ref('');
const saving = ref(false);

const open = (rule) => {
  editing.value = rule;
  form.value = rule ? ruleFormFrom(rule) : emptyRuleForm();
  errors.value = {};
  formError.value = '';
  showForm.value = true;
};
const openCreate = () => open(null);
const openEdit = (rule) => open(rule);
const closeForm = () => { if (!saving.value) showForm.value = false; };

useEditorRoute({
  base: '/admin/discount-rules',
  isOpen: showForm,
  editId: () => editing.value?.id,
  openAdd: openCreate,
  openEdit,
  close: () => { showForm.value = false; },
  findItem: async (id) => {
    if (!rules.value.length) await load();
    return rules.value.find((rule) => String(rule.id) === id) || null;
  },
  notFound: () => notify(tx('القاعدة غير موجودة', 'Rule not found'), 'error'),
});

const submit = async () => {
  if (saving.value) return;
  formError.value = '';
  errors.value = validateRuleForm(form.value);
  if (Object.keys(errors.value).length) return;
  saving.value = true;
  try {
    const payload = toRulePayload(form.value);
    if (editing.value) await adminCatalogService.updateDiscountRule(editing.value.id, payload);
    else await adminCatalogService.createDiscountRule(payload);
    notify(tx('تم حفظ القاعدة', 'Rule saved'));
    showForm.value = false;
    load();
  } catch (error) {
    formError.value = errorText(error, tx('تعذر حفظ القاعدة', 'Could not save the rule'));
  } finally {
    saving.value = false;
  }
};

const toggle = (rule) => toggleRow(rule, async (id, previous) => {
  await adminCatalogService.toggleDiscountRule(id);
  return !previous;
});

const remove = async (rule) => {
  const used = rule.offers_count + rule.discount_codes_count;
  const message = used
    ? tx(`القاعدة مستخدمة في ${rule.offers_count} عرض و${rule.discount_codes_count} كود. حذفها قد يوقف خصمها. متابعة؟`, `This rule is used by ${rule.offers_count} offers and ${rule.discount_codes_count} codes. Deleting it may stop their discount. Continue?`)
    : tx(`سيتم حذف القاعدة #${rule.id} نهائيًا.`, `Rule #${rule.id} will be deleted permanently.`);
  if (!(await confirmDelete(message))) return;
  try {
    await adminCatalogService.deleteDiscountRule(rule.id);
    rules.value = rules.value.filter((item) => item.id !== rule.id);
    notify(tx('تم حذف القاعدة', 'Rule deleted'));
  } catch (error) {
    notify(errorText(error, tx('تعذر حذف القاعدة', 'Could not delete the rule')), 'error');
  }
};
</script>
