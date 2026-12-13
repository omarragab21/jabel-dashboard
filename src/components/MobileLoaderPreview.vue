<script setup>
// The mobile app's loading indicator, drawn with CSS so the dashboard shows what the phone will show
// (mobile/dr_jabel/lib/core/appearance/app_loader.dart draws the same five shapes).
import { computed } from 'vue';

const props = defineProps({
  shape: { type: String, default: 'arc' },
  color: { type: String, default: '#1B851B' },
  track: { type: String, default: '#F2F4F7' },
  size: { type: [Number, String], default: 44 },
});

const px = computed(() => Math.max(16, Math.min(96, Number(props.size) || 44)));
const stroke = computed(() => Math.max(2, Math.round(px.value / 11)));
const vars = computed(() => ({
  '--ml-color': props.color,
  '--ml-track': props.track,
  '--ml-size': `${px.value}px`,
  '--ml-stroke': `${stroke.value}px`,
}));
</script>

<template>
  <span class="ml" :class="`ml--${shape}`" :style="vars" role="img" :aria-label="shape" :data-shape="shape">
    <template v-if="shape === 'dots'">
      <i></i><i></i><i></i>
    </template>
    <template v-else-if="shape === 'bar'">
      <i></i>
    </template>
    <template v-else-if="shape === 'pulse'">
      <i></i><i></i>
    </template>
  </span>
</template>

<style scoped>
.ml { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }

/* Spinning arc: a light full ring and a quarter arc on top (the app's current loader). */
.ml--arc {
  width: var(--ml-size); height: var(--ml-size); border-radius: 50%;
  border: var(--ml-stroke) solid var(--ml-track);
  border-top-color: var(--ml-color);
  animation: ml-spin 0.9s linear infinite;
}

/* Material circle: the arc grows and shrinks while it turns, on a light track. */
.ml--ring {
  width: var(--ml-size); height: var(--ml-size); border-radius: 50%;
  border: var(--ml-stroke) solid var(--ml-track);
  border-top-color: var(--ml-color); border-right-color: var(--ml-color);
  animation: ml-spin 1.1s cubic-bezier(.5,.1,.5,.9) infinite, ml-breathe 1.1s ease-in-out infinite;
}

/* Three dots. */
.ml--dots { gap: calc(var(--ml-size) / 7); height: var(--ml-size); }
.ml--dots i {
  width: calc(var(--ml-size) / 4); height: calc(var(--ml-size) / 4); border-radius: 50%;
  background: var(--ml-color); animation: ml-dot 1s ease-in-out infinite;
}
.ml--dots i:nth-child(2) { animation-delay: .16s; }
.ml--dots i:nth-child(3) { animation-delay: .32s; }

/* Pulse: a filled dot with a ring that swells and fades. */
.ml--pulse { position: relative; width: var(--ml-size); height: var(--ml-size); }
.ml--pulse i { position: absolute; inset: 0; border-radius: 50%; background: var(--ml-color); }
.ml--pulse i:first-child { inset: 30%; }
.ml--pulse i:last-child { animation: ml-pulse 1.2s ease-out infinite; }

/* Bar: a track with a moving coloured part. */
.ml--bar {
  position: relative; overflow: hidden; width: calc(var(--ml-size) * 2.6); height: var(--ml-stroke);
  border-radius: 999px; background: var(--ml-track);
}
.ml--bar i {
  position: absolute; top: 0; bottom: 0; width: 40%; border-radius: inherit; background: var(--ml-color);
  animation: ml-bar 1.2s ease-in-out infinite;
}

@keyframes ml-spin { to { transform: rotate(360deg); } }
@keyframes ml-breathe { 0%, 100% { border-right-color: var(--ml-track); } 50% { border-right-color: var(--ml-color); } }
@keyframes ml-dot { 0%, 80%, 100% { transform: scale(.45); opacity: .5; } 40% { transform: scale(1); opacity: 1; } }
@keyframes ml-pulse { 0% { transform: scale(.3); opacity: .7; } 100% { transform: scale(1); opacity: 0; } }
@keyframes ml-bar { 0% { left: -40%; } 100% { left: 100%; } }

@media (prefers-reduced-motion: reduce) {
  .ml, .ml i { animation-duration: 3s !important; }
}
</style>
