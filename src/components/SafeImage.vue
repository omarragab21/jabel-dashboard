<template>
  <!-- An image that never leaves an empty grey box (QA 2026-12-12, item 5): with no URL, or when the URL fails to
       load, it shows a picture icon (and an optional caption) in its place. -->
  <img
    v-if="url && !failed"
    v-bind="$attrs"
    :src="url"
    :alt="alt"
    :loading="eager ? 'eager' : 'lazy'"
    decoding="async"
    data-testid="safe-image"
    @error="failed = true"
  />
  <span
    v-else
    v-bind="$attrs"
    class="safe-image-fallback"
    role="img"
    :aria-label="alt || tx('لا توجد صورة', 'No image')"
    :title="url ? tx('تعذر تحميل الصورة', 'The image could not be loaded') : tx('لا توجد صورة', 'No image')"
    data-testid="safe-image-fallback"
    :data-failed="url ? 'true' : 'false'"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
      <line v-if="url" x1="3" y1="3" x2="21" y2="21" />
    </svg>
    <small v-if="caption">{{ url ? tx('تعذر تحميل الصورة', 'Image unavailable') : tx('لا توجد صورة', 'No image') }}</small>
  </span>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useAdminText } from '../composables/useAdminText';
import { resolveAssetUrl } from '../utils/adminSecurity';

defineOptions({ inheritAttrs: false });

const props = defineProps({
  src: { type: String, default: '' },
  alt: { type: String, default: '' },
  // Show "no image" / "image unavailable" under the icon (large frames).
  caption: { type: Boolean, default: false },
  eager: { type: Boolean, default: false },
});

const { tx } = useAdminText();
const url = computed(() => resolveAssetUrl(props.src));
const failed = ref(false);
watch(url, () => { failed.value = false; });
</script>

<style scoped>
.safe-image-fallback {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  width: 100%;
  height: 100%;
  min-width: 24px;
  min-height: 24px;
  box-sizing: border-box;
  background: #f5eef1;
  color: #7a2e52;
  text-align: center;
}
.safe-image-fallback svg { width: 40%; max-width: 40px; min-width: 14px; height: auto; }
.safe-image-fallback small { font-size: 0.75rem; font-weight: 600; color: #5b2340; }
</style>
