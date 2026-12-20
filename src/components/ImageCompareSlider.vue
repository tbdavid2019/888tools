<script setup lang="ts">
import { useStyleStore } from '@/stores/style.store';
import { kanagawaDarkPalette, kanagawaLightPalette } from '@/theme/palette';

const props = withDefaults(defineProps<{
  beforeSrc: string
  afterSrc: string
  beforeLabel: string
  afterLabel: string
  beforeAlt?: string
  afterAlt?: string
  modelValue?: number
  ariaLabel?: string
}>(), {
  beforeAlt: undefined,
  afterAlt: undefined,
  modelValue: 50,
  ariaLabel: 'Before and after image comparison slider',
});

const emit = defineEmits<{
  (event: 'update:modelValue', value: number): void
}>();

const styleStore = useStyleStore();
const palette = computed(() => (styleStore.isDarkTheme ? kanagawaDarkPalette : kanagawaLightPalette));
const containerRef = ref<HTMLDivElement | null>(null);
const isDragging = ref(false);

const position = computed(() => Math.min(100, Math.max(0, props.modelValue)));

function updateFromClientX(clientX: number) {
  const el = containerRef.value;
  if (!el) {
    return;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0) {
    return;
  }
  const next = ((clientX - rect.left) / rect.width) * 100;
  emit('update:modelValue', Math.round(Math.min(100, Math.max(0, next)) * 10) / 10);
}

function onPointerDown(event: PointerEvent) {
  isDragging.value = true;
  const el = containerRef.value;
  if (el && typeof el.setPointerCapture === 'function') {
    try {
      el.setPointerCapture(event.pointerId);
    }
    catch {
      // Ignore synthetic pointer errors.
    }
  }
  updateFromClientX(event.clientX);
}

function onPointerMove(event: PointerEvent) {
  if (!isDragging.value) {
    return;
  }
  updateFromClientX(event.clientX);
}

function stopDragging(event?: PointerEvent) {
  isDragging.value = false;
  const el = containerRef.value;
  if (el && event && typeof el.releasePointerCapture === 'function') {
    try {
      if (el.hasPointerCapture?.(event.pointerId)) {
        el.releasePointerCapture(event.pointerId);
      }
    }
    catch {
      // Ignore release errors.
    }
  }
}

function onKeydown(event: KeyboardEvent) {
  const step = event.shiftKey ? 10 : 2;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
    event.preventDefault();
    emit('update:modelValue', Math.max(0, position.value - step));
  }
  else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    event.preventDefault();
    emit('update:modelValue', Math.min(100, position.value + step));
  }
  else if (event.key === 'Home') {
    event.preventDefault();
    emit('update:modelValue', 0);
  }
  else if (event.key === 'End') {
    event.preventDefault();
    emit('update:modelValue', 100);
  }
}
</script>

<template>
  <div
    ref="containerRef"
    role="slider"
    tabindex="0"
    :aria-label="ariaLabel"
    :aria-valuemin="0"
    :aria-valuemax="100"
    :aria-valuenow="Math.round(position)"
    class="compare-container"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="stopDragging"
    @pointercancel="stopDragging"
    @lostpointercapture="stopDragging"
    @keydown="onKeydown"
  >
    <img :src="afterSrc" :alt="afterAlt ?? afterLabel" class="compare-img" draggable="false">
    <div
      class="compare-overlay"
      :style="{ clipPath: `inset(0 ${100 - position}% 0 0)` }"
    >
      <img :src="beforeSrc" :alt="beforeAlt ?? beforeLabel" class="compare-img" draggable="false">
    </div>
    <span class="compare-badge compare-badge-left" aria-hidden="true">
      {{ beforeLabel }}
    </span>
    <span class="compare-badge compare-badge-right" aria-hidden="true">
      {{ afterLabel }}
    </span>
    <div class="slider-line" :style="{ left: `${position}%` }" aria-hidden="true">
      <div class="slider-handle">
        &#8596;
      </div>
    </div>
  </div>
</template>

<style scoped>
.compare-container {
  position: relative;
  width: 100%;
  max-height: 460px;
  overflow: hidden;
  border-radius: 10px;
  border: 1px solid v-bind('palette.border');
  background-color: v-bind('palette.background');
  cursor: ew-resize;
  user-select: none;
  touch-action: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.compare-container:focus-visible {
  outline: 2px solid v-bind('palette.accent');
  outline-offset: 2px;
}

.compare-img {
  display: block;
  width: 100%;
  max-height: 460px;
  object-fit: contain;
  pointer-events: none;
}

.compare-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.compare-badge {
  position: absolute;
  top: 10px;
  z-index: 5;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 4px;
  color: #fff9e8;
  background: rgba(23, 38, 54, 0.82);
  pointer-events: none;
}

.compare-badge-left {
  left: 10px;
}

.compare-badge-right {
  right: 10px;
}

.slider-line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: v-bind('palette.surface');
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.45);
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 10;
}

.slider-handle {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: v-bind('palette.surface');
  color: v-bind('palette.text');
  border: 2px solid v-bind('palette.accent');
  font-weight: 700;
  font-size: 0.875rem;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
}
</style>
