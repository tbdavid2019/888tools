<script setup lang="ts">
import { Download, Eye, EyeOff, FileZip, Refresh, Trash } from '@vicons/tabler';
import { watchDebounced } from '@vueuse/core';
import { useMessage } from 'naive-ui';
import { removeBackgroundWithImgly, removeBackgroundWithModnet } from '@/services/image/ai';
import {
  canvasToBlob,
  createCanvas,
  downloadBlob,
  downloadZip,
  get2dContext,
  getBaseName,
  isSupportedImageFile,
  loadImageFromBlob,
} from '@/services/image/canvas';
import { useStyleStore } from '@/stores/style.store';
import { kanagawaDarkPalette, kanagawaLightPalette } from '@/theme/palette';
import { generateRandomId } from '@/utils/random';

interface BgImageItem {
  id: string;
  name: string;
  file: File;
  originalUrl: string;
  cutoutBlob: Blob | null;
  outputUrl: string | null;
  outputBlob: Blob | null;
  status: 'idle' | 'processing' | 'done' | 'error';
  progress: number;
  statusText: string;
}

const { t } = useI18n();
const message = useMessage();
const styleStore = useStyleStore();
const palette = computed(() => (styleStore.isDarkTheme ? kanagawaDarkPalette : kanagawaLightPalette));
const overlayBg = computed(() => (styleStore.isDarkTheme ? 'rgba(16, 27, 39, 0.84)' : 'rgba(255, 249, 232, 0.88)'));
const checkerColor = computed(() => (styleStore.isDarkTheme ? 'rgba(255, 255, 255, 0.12)' : 'rgba(23, 50, 77, 0.12)'));

const engine = ref<'isnet' | 'modnet'>('isnet');
const bgMode = ref<'transparent' | 'solid'>('transparent');
const bgColor = ref('#ffffff');
const showOriginal = ref(false);
const isZipping = ref(false);
const items = ref<BgImageItem[]>([]);
let refreshGeneration = 0;
let isUnmounted = false;

const engineOptions = computed(() => [
  {
    label: t('tools.remove-background.engines.isnet'),
    value: 'isnet',
  },
  {
    label: t('tools.remove-background.engines.modnet'),
    value: 'modnet',
  },
]);

const doneItems = computed(() =>
  items.value.filter((item): item is BgImageItem & { outputBlob: Blob } => item.status === 'done' && item.outputBlob !== null),
);

async function applyBackground(cutoutBlob: Blob): Promise<Blob> {
  if (bgMode.value === 'transparent') {
    return cutoutBlob;
  }
  const loaded = await loadImageFromBlob(cutoutBlob);
  try {
    const canvas = createCanvas(loaded.width, loaded.height);
    const ctx = get2dContext(canvas);
    ctx.fillStyle = bgColor.value;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(loaded.img, 0, 0, canvas.width, canvas.height);
    return await canvasToBlob(canvas, 'image/png');
  }
  finally {
    loaded.revoke();
  }
}

async function refreshOutputs(): Promise<void> {
  const generation = ++refreshGeneration;
  for (const item of [...items.value]) {
    if (isUnmounted || generation !== refreshGeneration || !item.cutoutBlob) {
      continue;
    }
    try {
      const finalBlob = await applyBackground(item.cutoutBlob);
      if (isUnmounted || generation !== refreshGeneration || !items.value.some(i => i.id === item.id)) {
        return;
      }
      if (item.outputUrl) {
        URL.revokeObjectURL(item.outputUrl);
      }
      item.outputBlob = finalBlob;
      item.outputUrl = URL.createObjectURL(finalBlob);
    }
    catch (err) {
      if (!isUnmounted) {
        message.error(err instanceof Error ? err.message : t('tools.remove-background.failed'));
      }
    }
  }
}

async function processItem(item: BgImageItem): Promise<void> {
  if (item.status === 'processing' || isUnmounted || !items.value.some(i => i.id === item.id)) {
    return;
  }
  item.status = 'processing';
  item.progress = 0;
  item.statusText = '';

  const onProgress = (update: { stage: string; percent?: number }) => {
    if (isUnmounted || !items.value.some(i => i.id === item.id)) {
      return;
    }
    if (update.percent !== undefined) {
      item.progress = update.percent;
    }
    item.statusText = update.stage === 'downloading'
      ? t('tools.remove-background.downloadingModel')
      : update.stage === 'inferring'
        ? t('tools.remove-background.inferring')
        : '';
  };

  try {
    let cutoutBlob: Blob;
    if (engine.value === 'modnet') {
      const canvas = await removeBackgroundWithModnet(item.file, onProgress);
      cutoutBlob = await canvasToBlob(canvas, 'image/png');
    }
    else {
      cutoutBlob = await removeBackgroundWithImgly(item.file, onProgress);
    }

    if (isUnmounted || !items.value.some(i => i.id === item.id)) {
      return;
    }
    item.cutoutBlob = cutoutBlob;
    const finalBlob = await applyBackground(cutoutBlob);
    if (isUnmounted || !items.value.some(i => i.id === item.id)) {
      return;
    }
    if (item.outputUrl) {
      URL.revokeObjectURL(item.outputUrl);
    }
    item.outputBlob = finalBlob;
    item.outputUrl = URL.createObjectURL(finalBlob);
    item.status = 'done';
    item.progress = 100;
    item.statusText = '';
  }
  catch (err) {
    if (isUnmounted || !items.value.some(i => i.id === item.id)) {
      return;
    }
    item.status = 'error';
    item.statusText = '';
    message.error(`${item.name}: ${err instanceof Error
      ? err.message
      : t('tools.remove-background.failed')}`);
  }
}

async function handleFilesUpload(files: File[]): Promise<void> {
  const imageFiles = files.filter(file => isSupportedImageFile(file));
  if (imageFiles.length === 0) {
    return;
  }

  const created: BgImageItem[] = [];
  for (const file of imageFiles) {
    const item: BgImageItem = {
      id: generateRandomId(),
      name: file.name,
      file,
      originalUrl: URL.createObjectURL(file),
      cutoutBlob: null,
      outputUrl: null,
      outputBlob: null,
      status: 'idle',
      progress: 0,
      statusText: '',
    };
    items.value.push(item);
    created.push(item);
  }

  // Process sequentially so multiple large images do not exhaust WASM/GPU memory.
  for (const item of created) {
    if (isUnmounted || !items.value.some(i => i.id === item.id)) {
      break;
    }
    await processItem(item);
  }
}

function downloadItem(item: BgImageItem): void {
  if (!item.outputBlob) {
    return;
  }
  downloadBlob(item.outputBlob, `${getBaseName(item.name)}_nobg.png`);
}

async function downloadAllZip(): Promise<void> {
  if (doneItems.value.length === 0) {
    return;
  }
  isZipping.value = true;
  try {
    const entries = doneItems.value.map(item => ({
      blob: item.outputBlob,
      name: `${getBaseName(item.name)}_nobg.png`,
    }));
    await downloadZip(entries, 'removed-background.zip');
  }
  catch (err) {
    message.error(err instanceof Error ? err.message : t('tools.remove-background.failed'));
  }
  finally {
    isZipping.value = false;
  }
}

function removeItem(id: string): void {
  const idx = items.value.findIndex(item => item.id === id);
  if (idx === -1) {
    return;
  }
  const [removed] = items.value.splice(idx, 1);
  URL.revokeObjectURL(removed.originalUrl);
  if (removed.outputUrl) {
    URL.revokeObjectURL(removed.outputUrl);
  }
}

function clearAll(): void {
  refreshGeneration++;
  for (const item of items.value) {
    URL.revokeObjectURL(item.originalUrl);
    if (item.outputUrl) {
      URL.revokeObjectURL(item.outputUrl);
    }
  }
  items.value = [];
}

watchDebounced(
  [bgMode, bgColor],
  () => {
    if (items.value.some(item => item.cutoutBlob !== null)) {
      void refreshOutputs();
    }
  },
  { debounce: 120 },
);

watch(engine, async () => {
  if (items.value.length === 0) {
    return;
  }
  for (const item of [...items.value]) {
    if (isUnmounted) {
      break;
    }
    if (item.status !== 'processing') {
      item.cutoutBlob = null;
      await processItem(item);
    }
  }
});

onBeforeUnmount(() => {
  isUnmounted = true;
  clearAll();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-card>
      <div class="flex flex-wrap items-end gap-4">
        <div class="min-w-220px flex-1">
          <label for="remove-bg-engine" class="mb-1 block text-sm font-medium">
            {{ t('tools.remove-background.modelLabel') }}
          </label>
          <n-select
            v-model:value="engine"
            :input-props="{ id: 'remove-bg-engine' }"
            :options="engineOptions"
          />
        </div>
        <div class="min-w-180px">
          <div class="mb-1 text-sm font-medium">
            {{ t('tools.remove-background.backgroundLabel') }}
          </div>
          <n-radio-group v-model:value="bgMode" size="medium">
            <n-radio-button value="transparent">
              {{ t('tools.remove-background.transparent') }}
            </n-radio-button>
            <n-radio-button value="solid">
              {{ t('tools.remove-background.solidColor') }}
            </n-radio-button>
          </n-radio-group>
        </div>
        <div v-if="bgMode === 'solid'" class="w-140px">
          <div class="mb-1 text-sm font-medium">
            {{ t('tools.remove-background.colorLabel') }}
          </div>
          <n-color-picker v-model:value="bgColor" :modes="['hex']" :show-alpha="false" />
        </div>
      </div>
    </c-card>

    <c-file-upload
      multiple
      accept="image/*,.png,.jpg,.jpeg,.webp,.bmp"
      :title="t('tools.remove-background.dropTitle')"
      @files-upload="handleFilesUpload"
    />

    <div v-if="items.length > 0" class="flex flex-wrap justify-end gap-2">
      <n-button @click="showOriginal = !showOriginal">
        <template #icon>
          <n-icon :component="showOriginal ? EyeOff : Eye" />
        </template>
        {{ showOriginal ? t('tools.remove-background.showResult') : t('tools.remove-background.showOriginal') }}
      </n-button>
      <n-button
        v-if="doneItems.length > 1"
        type="primary"
        :loading="isZipping"
        @click="downloadAllZip"
      >
        <template #icon>
          <n-icon :component="FileZip" />
        </template>
        {{ t('tools.remove-background.downloadZip', { count: doneItems.length }) }}
      </n-button>
      <n-button type="error" secondary @click="clearAll">
        <template #icon>
          <n-icon :component="Trash" />
        </template>
        {{ t('tools.remove-background.clearAll') }}
      </n-button>
    </div>

    <div v-if="items.length > 0" class="image-grid">
      <n-card v-for="item in items" :key="item.id" size="small">
        <div class="image-wrapper" :class="{ 'bg-checker': !showOriginal && bgMode === 'transparent' }">
          <img
            :src="showOriginal ? item.originalUrl : item.outputUrl || item.originalUrl"
            class="preview-image"
            :class="{ 'opacity-50': item.status === 'processing' }"
            :alt="item.name"
          >
          <div v-if="item.status === 'processing'" class="loading-overlay" aria-live="polite">
            <n-spin size="medium" />
            <span class="mt-2 text-xs">{{ item.statusText || `${item.progress}%` }}</span>
          </div>
          <div v-if="item.status === 'error'" class="error-overlay" role="alert">
            <span>{{ t('tools.remove-background.failed') }}</span>
            <n-button size="small" secondary class="mt-2" @click="processItem(item)">
              <template #icon>
                <n-icon :component="Refresh" />
              </template>
              {{ t('tools.remove-background.retry', 'Retry') }}
            </n-button>
          </div>
        </div>

        <div class="mt-2.5">
          <div class="mb-1.5 truncate text-xs font-medium" :title="item.name">
            {{ item.name }}
          </div>
          <div class="flex items-center justify-between gap-2">
            <n-button
              size="small"
              secondary
              type="primary"
              :disabled="item.status !== 'done'"
              @click="downloadItem(item)"
            >
              <template #icon>
                <n-icon :component="Download" />
              </template>
              {{ t('tools.remove-background.download') }}
            </n-button>
            <n-button
              size="small"
              quaternary
              circle
              type="error"
              :aria-label="`${t('tools.remove-background.clearAll')}: ${item.name}`"
              @click="removeItem(item.id)"
            >
              <template #icon>
                <n-icon :component="Trash" />
              </template>
            </n-button>
          </div>
        </div>
      </n-card>
    </div>
  </div>
</template>

<style scoped>
.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 15px;
}

.image-wrapper {
  position: relative;
  aspect-ratio: 1;
  border-radius: 6px;
  overflow: hidden;
  background-color: v-bind('palette.background');
  display: flex;
  align-items: center;
  justify-content: center;
}

.bg-checker {
  background-image: linear-gradient(45deg, v-bind('checkerColor') 25%, transparent 25%),
    linear-gradient(-45deg, v-bind('checkerColor') 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, v-bind('checkerColor') 75%),
    linear-gradient(-45deg, transparent 75%, v-bind('checkerColor') 75%);
  background-size: 20px 20px;
  background-position: 0 0, 0 10px, 10px -10px, -10px 0;
}

.preview-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.loading-overlay,
.error-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: v-bind('overlayBg');
  color: v-bind('palette.text');
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-weight: 600;
}
</style>
