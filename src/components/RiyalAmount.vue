<template>
  <!-- The single way an amount is shown (QA 2026-12-12, item 9): «1,234.50 د.أ» — the number (left to right), a space,
       then the currency. In Arabic the currency sits on the left of the number, in English on its right; copied text
       always reads "number currency". -->
  <bdi class="amount-with-currency" :dir="isAr ? 'rtl' : 'ltr'" data-testid="money"><bdi dir="ltr" class="money-number">{{ prefix }}{{ formatted }}</bdi>{{ ' ' }}<span class="money-currency">{{ cur }}</span></bdi>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useCurrencyLabel } from '../composables/useCurrencyLabel';
import { formatMoneyNumber, MONEY_DECIMALS } from '../utils/money';

const props = defineProps({
  value: { type: [Number, String], default: 0 },
  // A sign written before the number: '-' for a discount, '+' / '−' for wallet movements.
  prefix: { type: String, default: '' },
  decimals: { type: Number, default: MONEY_DECIMALS },
});

const { locale } = useI18n();
const { cur } = useCurrencyLabel();
const isAr = computed(() => locale.value !== 'en');
const formatted = computed(() => formatMoneyNumber(props.value, props.decimals));
</script>

<style scoped>
.amount-with-currency { display: inline-block; white-space: nowrap; unicode-bidi: isolate; }
.money-number { font-variant-numeric: tabular-nums; }
.money-currency { font-size: 0.85em; font-weight: 600; }
</style>
