<template>
  <!-- A date field that always reads day / month / year (QA 2026-12-12, item 12). The browser's own date input
       follows the computer's language (mm/dd/yyyy on an English Windows or Mac) whatever the page says, so it is
       kept for its calendar and keyboard, invisible, over a face that shows the date the Arabic way. -->
  <span class="date-input" :class="[$attrs.class, { empty: !modelValue }]" :style="$attrs.style">
    <span class="date-input-face" aria-hidden="true">
      <bdi dir="ltr" class="date-input-text">{{ display || placeholderText }}</bdi>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
    </span>
    <input
      ref="nativeInput"
      v-bind="nativeAttrs"
      type="date"
      class="date-input-native"
      :value="modelValue"
      :aria-label="ariaLabel || display || placeholderText"
      @input="$emit('update:modelValue', $event.target.value)"
      @change="$emit('update:modelValue', $event.target.value)"
      @click="openPicker"
    />
  </span>
</template>

<script setup>
import { computed, ref, useAttrs } from 'vue';
import { useAdminText } from '../composables/useAdminText';

defineOptions({ inheritAttrs: false });
const props = defineProps({
  modelValue: { type: String, default: '' },
  ariaLabel: { type: String, default: '' },
  placeholder: { type: String, default: '' },
});
defineEmits(['update:modelValue']);

const attrs = useAttrs();
const { tx } = useAdminText();
const nativeInput = ref(null);

// Everything but class / style goes on the real input (min, max, required, data-testid…).
const nativeAttrs = computed(() => Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')));

/** "2026-12-05" → "05/12/2026"; '' when not a full date. */
const display = computed(() => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(props.modelValue || ''));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
});
const placeholderText = computed(() => props.placeholder || tx('يوم/شهر/سنة', 'dd/mm/yyyy'));

const openPicker = () => {
  try { nativeInput.value?.showPicker?.(); } catch { /* not allowed here: the field still takes typing */ }
};
</script>

<style scoped>
.date-input { position: relative; display: inline-flex; align-items: center; min-width: 8.5rem; cursor: pointer; }
.date-input-face { display: inline-flex; align-items: center; justify-content: space-between; gap: 0.5rem; width: 100%; pointer-events: none; color: inherit; }
.date-input-text { font-variant-numeric: tabular-nums; white-space: nowrap; }
.date-input.empty .date-input-text { color: #6b7280; }
.date-input-face svg { flex: none; color: #660033; }
.date-input-native { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; opacity: 0; cursor: pointer; font: inherit; }
.date-input-native::-webkit-calendar-picker-indicator { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.date-input:focus-within { outline: 2px solid #660033; outline-offset: 2px; border-radius: 6px; }
</style>
