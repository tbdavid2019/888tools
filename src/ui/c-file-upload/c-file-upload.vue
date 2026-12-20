<script lang="ts" setup>
import _ from 'lodash';
import { useI18n } from 'vue-i18n';
import { useStyleStore } from '@/stores/style.store';
import { kanagawaDarkPalette, kanagawaLightPalette } from '@/theme/palette';

const props = withDefaults(defineProps<{
  multiple?: boolean
  accept?: string
  title?: string
}>(), {
  multiple: false,
  accept: undefined,
  title: undefined,
});

const emit = defineEmits<{
  (event: 'filesUpload', files: File[]): void
  (event: 'fileUpload', file: File): void
}>();

const { t } = useI18n();
const styleStore = useStyleStore();
const palette = computed(() => (styleStore.isDarkTheme ? kanagawaDarkPalette : kanagawaLightPalette));
const ctaTextColor = computed(() => (styleStore.isDarkTheme ? '#2B251A' : '#FFF9E8'));
const { multiple } = toRefs(props);

const displayTitle = computed(() => props.title ?? t('components.fileUpload.title', 'Drag and drop files here, or click to select files'));
const orLabel = computed(() => t('components.fileUpload.or', 'or'));
const browseLabel = computed(() => t('components.fileUpload.browse', 'Browse files'));

const isOverDropZone = ref(false);
let dragCounter = 0;

const fileInput = ref<HTMLInputElement | null>(null);

function triggerFileInput() {
  fileInput.value?.click();
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    triggerFileInput();
  }
}

function handleFileInput(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = input.files;
  handleUpload(files);
  input.value = '';
}

function onDragEnter(event: DragEvent) {
  event.preventDefault();
  dragCounter++;
  isOverDropZone.value = true;
}

function onDragOver(event: DragEvent) {
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'copy';
  }
}

function onDragLeave(event: DragEvent) {
  event.preventDefault();
  dragCounter--;
  if (dragCounter <= 0) {
    dragCounter = 0;
    isOverDropZone.value = false;
  }
}

function handleDrop(event: DragEvent) {
  event.preventDefault();
  dragCounter = 0;
  isOverDropZone.value = false;
  const files = event.dataTransfer?.files;

  handleUpload(files);
}

function handleUpload(files: FileList | null | undefined) {
  if (_.isNil(files) || _.isEmpty(files)) {
    return;
  }

  if (multiple.value) {
    emit('filesUpload', Array.from(files));
    return;
  }

  emit('fileUpload', files[0]);
}
</script>

<template>
  <div
    role="button"
    tabindex="0"
    :aria-label="displayTitle"
    class="c-file-upload"
    :class="{ 'is-over': isOverDropZone }"
    @click="triggerFileInput"
    @keydown="onKeydown"
    @dragenter="onDragEnter"
    @dragover.prevent="onDragOver"
    @dragleave="onDragLeave"
    @drop.prevent="handleDrop"
  >
    <input
      ref="fileInput"
      type="file"
      class="hidden"
      tabindex="-1"
      aria-hidden="true"
      :multiple="multiple"
      :accept="accept"
      @change="handleFileInput"
    >
    <div class="c-file-upload__inner">
      <slot>
        <span class="c-file-upload__title">
          {{ displayTitle }}
        </span>

        <div class="c-file-upload__divider" aria-hidden="true">
          <div class="c-file-upload__line" />
          <span class="c-file-upload__or">
            {{ orLabel }}
          </span>
          <div class="c-file-upload__line" />
        </div>

        <span class="c-file-upload__cta">
          {{ browseLabel }}
        </span>
      </slot>
    </div>
  </div>
</template>

<style scoped>
.c-file-upload {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  border-radius: 12px;
  border: 2px dashed v-bind('palette.border');
  color: v-bind('palette.text');
  background-color: v-bind('palette.surface');
  cursor: pointer;
  transition: border-color 180ms ease, background-color 180ms ease, transform 180ms ease;
}

.c-file-upload:hover {
  border-color: v-bind('palette.accent');
}

.c-file-upload:focus-visible {
  outline: 2px solid v-bind('palette.accent');
  outline-offset: 2px;
  border-color: v-bind('palette.accent');
}

.c-file-upload.is-over {
  border-color: v-bind('palette.accent');
  background-color: v-bind('palette.background');
  transform: scale(1.006);
}

.c-file-upload__inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  pointer-events: none;
}

.c-file-upload__title {
  text-align: center;
  font-weight: 500;
  color: v-bind('palette.text');
}

.c-file-upload__divider {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  margin: 1rem 0;
}

.c-file-upload__line {
  flex: 1;
  max-width: 100px;
  height: 1px;
  background-color: v-bind('palette.border');
}

.c-file-upload__or {
  margin: 0 0.5rem;
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: v-bind('palette.textMuted');
}

.c-file-upload__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 0 18px;
  border-radius: 6px;
  font-weight: 600;
  color: v-bind('ctaTextColor');
  background-color: v-bind('palette.button');
}

@media (prefers-reduced-motion: reduce) {
  .c-file-upload {
    transition: none;
  }
  .c-file-upload.is-over {
    transform: none;
  }
}
</style>
