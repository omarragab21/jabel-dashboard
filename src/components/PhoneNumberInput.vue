<template>
  <PhoneCountryInput
    :model-value="national"
    :country="country"
    :error="error"
    :dir="dir"
    :country-label="countryLabel"
    :input-id="inputId"
    :plain-label="plainLabel"
    @update:model-value="onNumber"
    @update:country="onCountry"
  />
</template>

<script setup>
// A phone field whose value is the whole number ("+962791234567"): the country picker and the number are split only on
// screen. Use this one in every new form; PhoneCountryInput is for forms that keep the country on its own.
import { ref, watch } from 'vue';
import PhoneCountryInput from './PhoneCountryInput.vue';
import { joinPhone, splitPhone } from '../utils/phone';

const props = defineProps({
  modelValue: { type: String, default: '' },
  error: { type: Boolean, default: false },
  dir: { type: String, default: 'rtl' },
  countryLabel: { type: String, default: '' },
  inputId: { type: String, default: '' },
  /** Allows a number without a country code (free and unified numbers); see PhoneCountryInput. */
  plainLabel: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue']);

// '' is «no country code»: only for a stored number written without one, where the form allows it.
const split = (value, fallback) => {
  const text = String(value || '').trim();
  return props.plainLabel && text && !/^(\+|00)/.test(text) ? { country: '', national: text } : splitPhone(text, fallback || undefined);
};
const start = split(props.modelValue);
const country = ref(start.country);
const national = ref(start.national);
let sent = props.modelValue;

const send = () => {
  if (!/\d/.test(national.value)) sent = '';
  else sent = country.value ? joinPhone(country.value, national.value) : national.value.trim();
  emit('update:modelValue', sent);
};
const onNumber = (value) => {
  national.value = value;
  // A whole number pasted with its code ("+44 7911 …") picks its own country.
  if (/^\s*(\+|00)/.test(value) && value.replace(/\D/g, '').length >= 9) {
    const parts = splitPhone(value, country.value);
    country.value = parts.country;
    national.value = parts.national;
  }
  send();
};
const onCountry = (value) => { country.value = value; send(); };

// A value set by the page (a loaded profile, a cleared form), not the one just typed here.
watch(() => props.modelValue, (value) => {
  if ((value || '') === (sent || '')) return;
  sent = value;
  const parts = split(value, country.value);
  country.value = parts.country;
  national.value = parts.national;
});
</script>
