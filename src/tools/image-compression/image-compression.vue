<script setup lang="ts">
import { Download, FileZip, Photo, Trash } from '@vicons/tabler';
import { watchDebounced } from '@vueuse/core';
import { useMessage } from 'naive-ui';
import NumberFlow from '@number-flow/vue';
import ImageCompareSlider from '@/components/ImageCompareSlider.vue';
import {
  canvasToBlob,
  createCanvas,
  downloadBlob,
  downloadZip,
  formatBytes,
  get2dContext,
  getBaseName,
  getExtensionForMime,
  isCanvasMimeSupported,
  isSupportedImageFile,
  loadImageFromBlob,
} from '@/services/image/canvas';
import { useStyleStore } from '@/stores/style.store';
import { kanagawaDarkPalette, kanagawaLightPalette } from '@/theme/palette';
import { generateRandomId } from '@/utils/random';

interface CompressionItem {
  id: string;
  name: string;
  sourceBlob: Blob;
  originalUrl: string;
  originalSize: number;
  originalWidth: number;
  originalHeight: number;
  originalType: string;
  compressedUrl: string | null;
  compressedBlob: Blob | null;
  compressedSize: number;
  outputWidth: number;
  outputHeight: number;
  outputMime: string;
  status: 'pending' | 'processing' | 'done' | 'error';
  errorMessage?: string;
}

const { t } = useI18n();
const message = useMessage();
const styleStore = useStyleStore();
const palette = computed(() => (styleStore.isDarkTheme ? kanagawaDarkPalette : kanagawaLightPalette));
const savedColor = computed(() => (styleStore.isDarkTheme ? '#5FD3A0' : '#1B6B4A'));
const grewColor = computed(() => (styleStore.isDarkTheme ? '#FFB010' : '#9E3F17'));
const errorColor = computed(() => (styleStore.isDarkTheme ? '#fca5a5' : '#b42318'));

const quality = ref(82);
const maxWidth = ref(0);
const webpSupported = computed(() => isCanvasMimeSupported('image/webp'));
const avifSupported = computed(() => isCanvasMimeSupported('image/avif'));
const targetFormat = ref(webpSupported.value ? 'image/webp' : 'image/jpeg');

const formatOptions = computed(() => [
  {
    label: t('tools.image-compression.formats.original'),
    value: 'original',
  },
  {
    label: webpSupported.value ? 'WebP' : 'WebP (Unsupported)',
    value: 'image/webp',
    disabled: !webpSupported.value,
  },
  { label: 'JPEG', value: 'image/jpeg' },
  { label: 'PNG', value: 'image/png' },
  {
    label: avifSupported.value
      ? 'AVIF'
      : t('tools.image-compression.formats.avifUnsupported'),
    value: 'image/avif',
    disabled: !avifSupported.value,
  },
]);

const items = ref<CompressionItem[]>([]);
const selectedId = ref<string | null>(null);
const comparePos = ref(50);
const isBatchProcessing = ref(false);
const isZipping = ref(false);
let compressGeneration = 0;
let isUnmounted = false;

const selectedItem = computed(() =>
  items.value.find(item => item.id === selectedId.value) ?? items.value[0] ?? null,
);

const doneItems = computed(() =>
  items.value.filter((item): item is CompressionItem & { compressedBlob: Blob } => item.status === 'done' && item.compressedBlob !== null),
);

const totalOriginalSize = computed(() =>
  items.value.reduce((sum, item) => sum + item.originalSize, 0),
);

const totalCompressedSize = computed(() =>
  doneItems.value.reduce((sum, item) => sum + item.compressedSize, 0),
);

async function decodeSourceBlob(file: File): Promise<{ blob: Blob; type: string }> {
  const isHeic = /\.(?:heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type);
  if (!isHeic) {
    return { blob: file, type: file.type || 'image/jpeg' };
  }
  const { default: heic2any } = await import('heic2any');
  const converted = await heic2any({ blob: file, toType: 'image/jpeg' });
  const jpgBlob = Array.isArray(converted)
    ? converted[0]
    : converted;
  return { blob: jpgBlob, type: 'image/jpeg' };
}

function resolveOutputMime(originalType: string): string {
  if (targetFormat.value === 'original') {
    if ([
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif',
    ].includes(originalType) && isCanvasMimeSupported(originalType)) {
      return originalType;
    }
    return 'image/png';
  }
  return targetFormat.value;
}

async function compressSingleItem(item: CompressionItem, generation: number): Promise<void> {
  item.status = 'processing';
  item.errorMessage = undefined;
  try {
    const loaded = await loadImageFromBlob(item.sourceBlob);
    try {
      let width = loaded.width;
      let height = loaded.height;
      if (maxWidth.value > 0 && width > maxWidth.value) {
        const ratio = maxWidth.value / width;
        width = maxWidth.value;
        height = Math.max(1, Math.round(height * ratio));
      }

      const canvas = createCanvas(width, height);
      const ctx = get2dContext(canvas);
      const mime = resolveOutputMime(item.originalType);

      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(loaded.img, 0, 0, canvas.width, canvas.height);

      const blob = await canvasToBlob(canvas, mime, mime === 'image/png'
        ? undefined
        : quality.value / 100);
      if (isUnmounted || generation !== compressGeneration || !items.value.some(i => i.id === item.id)) {
        return;
      }

      if (item.compressedUrl) {
        URL.revokeObjectURL(item.compressedUrl);
      }
      item.compressedBlob = blob;
      item.compressedUrl = URL.createObjectURL(blob);
      item.compressedSize = blob.size;
      item.outputWidth = canvas.width;
      item.outputHeight = canvas.height;
      item.outputMime = blob.type || mime;
      item.status = 'done';
    }
    finally {
      loaded.revoke();
    }
  }
  catch (err) {
    if (!isUnmounted && generation === compressGeneration) {
      item.status = 'error';
      item.errorMessage = err instanceof Error ? err.message : t('tools.image-compression.failed');
    }
  }
}

async function compressAll(): Promise<void> {
  if (items.value.length === 0) {
    return;
  }
  const generation = ++compressGeneration;
  isBatchProcessing.value = true;
  try {
    for (const item of [...items.value]) {
      if (isUnmounted || generation !== compressGeneration) {
        return;
      }
      if (!items.value.some(i => i.id === item.id)) {
        continue;
      }
      await compressSingleItem(item, generation);
    }
  }
  finally {
    if (generation === compressGeneration) {
      isBatchProcessing.value = false;
    }
  }
}

async function handleFilesUpload(files: File[]): Promise<void> {
  const imageFiles = files.filter(file => isSupportedImageFile(file, true));
  if (imageFiles.length === 0) {
    message.error(t('tools.image-compression.invalidFile'));
    return;
  }

  const generation = compressGeneration;
  const added: CompressionItem[] = [];

  for (const file of imageFiles) {
    try {
      const { blob, type } = await decodeSourceBlob(file);
      const loaded = await loadImageFromBlob(blob);
      if (isUnmounted || generation !== compressGeneration) {
        loaded.revoke();
        return;
      }
      const item: CompressionItem = {
        id: generateRandomId(),
        name: file.name,
        sourceBlob: blob,
        originalUrl: loaded.url,
        originalSize: file.size,
        originalWidth: loaded.width,
        originalHeight: loaded.height,
        originalType: type,
        compressedUrl: null,
        compressedBlob: null,
        compressedSize: 0,
        outputWidth: loaded.width,
        outputHeight: loaded.height,
        outputMime: resolveOutputMime(type),
        status: 'pending',
      };
      items.value.push(item);
      added.push(item);
      if (!selectedId.value) {
        selectedId.value = item.id;
      }
    }
    catch (err) {
      message.error(`${file.name}: ${err instanceof Error
        ? err.message
        : t('tools.image-compression.failed')}`);
    }
  }

  if (added.length > 0 && !isUnmounted && generation === compressGeneration) {
    isBatchProcessing.value = true;
    try {
      for (const item of added) {
        if (isUnmounted || generation !== compressGeneration) {
          return;
        }
        await compressSingleItem(item, generation);
      }
    }
    finally {
      if (generation === compressGeneration) {
        isBatchProcessing.value = false;
      }
    }
  }
}

function buildOutputFilename(item: CompressionItem): string {
  const ext = getExtensionForMime(item.outputMime);
  return `${getBaseName(item.name)}-compressed.${ext}`;
}

function downloadSingle(item: CompressionItem): void {
  if (!item.compressedBlob) {
    return;
  }
  downloadBlob(item.compressedBlob, buildOutputFilename(item));
}

async function downloadAllZip(): Promise<void> {
  if (doneItems.value.length === 0) {
    return;
  }
  isZipping.value = true;
  try {
    await downloadZip(
      doneItems.value.map(item => ({
        blob: item.compressedBlob,
        name: buildOutputFilename(item),
      })),
      'compressed-images.zip',
    );
  }
  catch (err) {
    message.error(err instanceof Error ? err.message : t('tools.image-compression.failed'));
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
  if (removed.compressedUrl) {
    URL.revokeObjectURL(removed.compressedUrl);
  }
  if (selectedId.value === id) {
    selectedId.value = items.value[0]?.id ?? null;
  }
}

function clearAll(): void {
  compressGeneration += 1;
  for (const item of items.value) {
    URL.revokeObjectURL(item.originalUrl);
    if (item.compressedUrl) {
      URL.revokeObjectURL(item.compressedUrl);
    }
  }
  items.value = [];
  selectedId.value = null;
  isBatchProcessing.value = false;
}

function reductionPercent(item: CompressionItem): string {
  if (!item.originalSize || !item.compressedSize) {
    return '0.0';
  }
  return (((item.originalSize - item.compressedSize) / item.originalSize) * 100).toFixed(1);
}

watchDebounced(
  [quality, maxWidth, targetFormat],
  () => {
    if (items.value.length > 0) {
      void compressAll();
    }
  },
  { debounce: 150 },
);

onBeforeUnmount(() => {
  isUnmounted = true;
  clearAll();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-file-upload
      multiple
      accept="image/*,.png,.jpg,.jpeg,.webp,.avif,.gif,.heic,.heif"
      :title="t('tools.image-compression.dropTitle')"
      @files-upload="handleFilesUpload"
    />

    <template v-if="items.length > 0">
      <n-grid x-gap="16" y-gap="16" cols="1 l:12" responsive="screen">
        <n-gi span="1 l:5">
          <c-card :title="t('tools.image-compression.settings')">
            <div class="flex flex-col gap-4">
              <div>
                <label for="compression-format" class="mb-1 block text-sm">
                  {{ t('tools.image-compression.format') }}
                </label>
                <n-select
                  v-model:value="targetFormat"
                  :input-props="{ id: 'compression-format' }"
                  :options="formatOptions"
                />
              </div>

              <div>
                <div class="mb-1 flex items-center justify-between text-sm">
                  <span>{{ t('tools.image-compression.quality') }}</span>
                  <span class="font-mono">{{ targetFormat === 'image/png' ? 'PNG' : `${quality}%` }}</span>
                </div>
                <n-slider
                  v-model:value="quality"
                  :min="1"
                  :max="100"
                  :step="1"
                  :disabled="targetFormat === 'image/png'"
                />
              </div>

              <div>
                <div class="mb-1 flex items-center justify-between text-sm">
                  <span>{{ t('tools.image-compression.maxWidth') }}</span>
                  <span class="font-mono">{{ maxWidth === 0 ? t('tools.image-compression.noLimit') : `${maxWidth} px` }}</span>
                </div>
                <div class="flex items-center gap-3">
                  <n-slider v-model:value="maxWidth" :min="0" :max="4096" :step="32" class="flex-1" />
                  <n-input-number v-model:value="maxWidth" :min="0" :max="20000" :step="100" size="small" style="width: 110px" />
                </div>
              </div>

              <n-alert type="info" :show-icon="false">
                {{ t('tools.image-compression.exifNote') }}
              </n-alert>

              <div class="grid grid-cols-2 gap-3 rounded-lg bg-background p-3">
                <n-statistic :label="t('tools.image-compression.originalTotal')" :value="formatBytes(totalOriginalSize)" />
                <n-statistic :label="t('tools.image-compression.compressedTotal')" :value="formatBytes(totalCompressedSize)" />
              </div>

              <div class="flex flex-wrap gap-2">
                <n-button
                  v-if="doneItems.length === 1"
                  type="primary"
                  class="flex-1"
                  :disabled="isBatchProcessing"
                  @click="downloadSingle(doneItems[0])"
                >
                  <template #icon>
                    <n-icon :component="Download" />
                  </template>
                  {{ t('tools.image-compression.download') }}
                </n-button>
                <n-button
                  v-else
                  type="primary"
                  class="flex-1"
                  :loading="isZipping"
                  :disabled="doneItems.length === 0 || isBatchProcessing"
                  @click="downloadAllZip"
                >
                  <template #icon>
                    <n-icon :component="FileZip" />
                  </template>
                  {{ t('tools.image-compression.downloadZip', { count: doneItems.length }) }}
                </n-button>
                <n-button type="error" secondary @click="clearAll">
                  <template #icon>
                    <n-icon :component="Trash" />
                  </template>
                  {{ t('tools.image-compression.clearAll') }}
                </n-button>
              </div>
            </div>
          </c-card>
        </n-gi>

        <n-gi span="1 l:7">
          <c-card v-if="selectedItem" :title="`${t('tools.image-compression.preview')} — ${selectedItem.name}`">
            <ImageCompareSlider
              v-model="comparePos"
              :before-src="selectedItem.compressedUrl || selectedItem.originalUrl"
              :after-src="selectedItem.originalUrl"
              :before-label="t('tools.image-compression.compressed')"
              :after-label="t('tools.image-compression.original')"
              :aria-label="`${t('tools.image-compression.preview')}: ${selectedItem.name}`"
            />

            <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs opacity-80">
              <span>
                {{ selectedItem.originalWidth }}×{{ selectedItem.originalHeight }} → {{ selectedItem.outputWidth }}×{{ selectedItem.outputHeight }}
              </span>
              <span v-if="selectedItem.status === 'done'">
                {{ formatBytes(selectedItem.originalSize) }} → {{ formatBytes(selectedItem.compressedSize) }}
                (<NumberFlow
                  :value="-Number(reductionPercent(selectedItem))"
                  :format="{ minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'always' }"
                  suffix="%"
                />)
              </span>
            </div>
          </c-card>
        </n-gi>
      </n-grid>

      <c-card :title="t('tools.image-compression.batchList', { count: items.length })">
        <div class="grid grid-cols-1 gap-3 lg:grid-cols-3 md:grid-cols-2">
          <div
            v-for="item in items"
            :key="item.id"
            role="button"
            tabindex="0"
            class="batch-item"
            :class="{ 'is-selected': selectedItem?.id === item.id }"
            @click="selectedId = item.id"
            @keydown.enter.prevent="selectedId = item.id"
            @keydown.space.prevent="selectedId = item.id"
          >
            <img
              :src="item.compressedUrl || item.originalUrl"
              class="h-14 w-14 flex-shrink-0 rounded bg-background object-cover"
              alt=""
            >
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm font-medium" :title="item.name">
                {{ item.name }}
              </div>
              <div class="text-xs opacity-80">
                <template v-if="item.status === 'done'">
                  {{ formatBytes(item.originalSize) }} → {{ formatBytes(item.compressedSize) }}
                  <span
                    class="ml-1 font-semibold"
                    :style="{ color: item.compressedSize <= item.originalSize ? savedColor : grewColor }"
                  >
                    (<NumberFlow
                      :value="-Number(reductionPercent(item))"
                      :format="{ minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'always' }"
                      suffix="%"
                    />)
                  </span>
                </template>
                <template v-else-if="item.status === 'processing'">
                  {{ t('tools.image-compression.processing') }}
                </template>
                <template v-else-if="item.status === 'error'">
                  <span :style="{ color: errorColor }" :title="item.errorMessage">
                    {{ t('tools.image-compression.failed') }}<template v-if="item.errorMessage">: {{ item.errorMessage }}</template>
                  </span>
                </template>
                <template v-else>
                  <n-icon :component="Photo" class="mr-1 align-middle" />{{ formatBytes(item.originalSize) }}
                </template>
              </div>
            </div>
            <div class="flex items-center gap-1" @click.stop @keydown.stop>
              <n-button
                size="small"
                secondary
                type="primary"
                :disabled="item.status !== 'done'"
                :aria-label="`${t('tools.image-compression.download')}: ${item.name}`"
                @click="downloadSingle(item)"
              >
                <template #icon>
                  <n-icon :component="Download" />
                </template>
              </n-button>
              <n-button
                size="small"
                quaternary
                type="error"
                :aria-label="`${t('tools.image-compression.clearAll')}: ${item.name}`"
                @click="removeItem(item.id)"
              >
                <template #icon>
                  <n-icon :component="Trash" />
                </template>
              </n-button>
            </div>
          </div>
        </div>
      </c-card>
    </template>
  </div>
</template>

<style scoped>
.batch-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.625rem;
  border-radius: 0.5rem;
  border: 1px solid v-bind('palette.border');
  cursor: pointer;
  transition: border-color 150ms ease, background-color 150ms ease;
}

.batch-item.is-selected {
  border-color: v-bind('palette.accent');
  background-color: v-bind('palette.background');
}

.batch-item:focus-visible {
  outline: 2px solid v-bind('palette.accent');
  outline-offset: 2px;
}
</style>
