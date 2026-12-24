<template>
  <button
    type="button"
    class="field-visibility"
    :class="{ off: hidden }"
    role="switch"
    :aria-checked="!hidden"
    :aria-label="`${tx('إظهار', 'Show')}: ${label}`"
    :data-testid="`visibility-${field}`"
    @click="$emit('update:modelValue', withHidden(modelValue, field, !hidden))"
  >
    <span class="track" aria-hidden="true"><span class="thumb"></span></span>
    <span>{{ hidden ? tx('مخفي', 'Hidden') : tx('ظاهر', 'Shown') }}</span>
  </button>
</template>

<script setup>
// The shown / hidden switch of an optional settings field. The value is the whole list of hidden fields.
import { computed } from 'vue';
import { useAdminText } from '../composables/useAdminText';
import { isHidden, withHidden } from '../domain/settingsRules';

const props = defineProps({
  modelValue: { type: String, default: '' },
  field: { type: String, required: true },
  label: { type: String, default: '' },
});
defineEmits(['update:modelValue']);
const { tx } = useAdminText();
const hidden = computed(() => isHidden(props.modelValue, props.field));
</script>

<style scoped>
.field-visibility { display: inline-flex; align-items: center; gap: 6px; padding: 2px 4px; border: 0; border-radius: 6px; background: none; color: #166534; font-family: inherit; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
.field-visibility.off { color: #6b7280; }
.field-visibility:focus-visible { outline: 2px solid #660033; outline-offset: 2px; }
.track { display: inline-flex; width: 30px; height: 18px; padding: 2px; box-sizing: border-box; border-radius: 9px; background: #16a34a; transition: background 0.15s; justify-content: flex-end; }
.thumb { width: 14px; height: 14px; border-radius: 50%; background: #fff; }
.off .track { background: #9ca3af; justify-content: flex-start; }
.dark .field-visibility { color: #86efac; }
.dark .field-visibility.off { color: #94a3b8; }
</style>
