<script setup lang="ts">
import { ArrowsMaximize, Download, FileZip, Photo, Trash } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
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
}

const { t } = useI18n();
const message = useMessage();

const quality = ref(82);
const maxWidth = ref(0);
const targetFormat = ref('image/webp');
const avifSupported = computed(() => isCanvasMimeSupported('image/avif'));

const formatOptions = computed(() => [
  {
    label: t('tools.image-compression.formats.original'),
    value: 'original',
  },
  { label: 'WebP', value: 'image/webp' },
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

const selectedItem = computed(() =>
  items.value.find(item => item.id === selectedId.value) ?? items.value[0] ?? null,
);

const doneItems = computed(() =>
  items.value.filter(item => item.status === 'done' && item.compressedBlob !== null),
);

const totalOriginalSize = computed(() =>
  items.value.reduce((sum, item) => sum + item.originalSize, 0),
);

const totalCompressedSize = computed(() =>
  doneItems.value.reduce((sum, item) => sum + item.compressedSize, 0),
);

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function decodeSourceBlob(file: File): Promise<{ blob: Blob; type: string }> {
  const isHeic = file.name.toLowerCase().endsWith('.heic') || file.type === 'image/heic';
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
    ].includes(originalType)) {
      return originalType;
    }
    return 'image/png';
  }
  return targetFormat.value;
}

async function compressSingleItem(item: CompressionItem, generation: number): Promise<void> {
  item.status = 'processing';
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
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(loaded.img, 0, 0, width, height);

      const blob = await canvasToBlob(canvas, mime, mime === 'image/png'
        ? undefined
        : quality.value / 100);
      if (generation !== compressGeneration) {
        return;
      }

      if (item.compressedUrl) {
        URL.revokeObjectURL(item.compressedUrl);
      }
      item.compressedBlob = blob;
      item.compressedUrl = URL.createObjectURL(blob);
      item.compressedSize = blob.size;
      item.outputWidth = width;
      item.outputHeight = height;
      item.outputMime = blob.type || mime;
      item.status = 'done';
    }
    finally {
      loaded.revoke();
    }
  }
  catch (err) {
    if (generation === compressGeneration) {
      item.status = 'error';
      console.error('Compression failed:', err);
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
    for (const item of items.value) {
      if (generation !== compressGeneration) {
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
      const item: CompressionItem = {
        id: generateId(),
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
      console.error(err);
      message.error(`${file.name}: ${err instanceof Error
        ? err.message
        : 'Decode failed'}`);
    }
  }

  if (added.length > 0) {
    isBatchProcessing.value = true;
    try {
      for (const item of added) {
        if (generation !== compressGeneration) {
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
    const usedNames = new Set<string>();
    const entries = doneItems.value.map((item) => {
      let name = buildOutputFilename(item);
      let idx = 1;
      while (usedNames.has(name)) {
        const ext = getExtensionForMime(item.outputMime);
        name = `${getBaseName(item.name)}-compressed-${idx++}.${ext}`;
      }
      usedNames.add(name);
      return {
        blob: item.compressedBlob!,
        name,
      };
    });
    await downloadZip(entries, 'compressed-images.zip');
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
}

function reductionPercent(item: CompressionItem): string {
  if (!item.originalSize || !item.compressedSize) {
    return '0.0';
  }
  return (((item.originalSize - item.compressedSize) / item.originalSize) * 100).toFixed(1);
}

function updateCompareFromClientX(clientX: number, target: EventTarget | null): void {
  if (!(target instanceof HTMLElement)) {
    return;
  }
  const rect = target.getBoundingClientRect();
  if (rect.width <= 0) {
    return;
  }
  const pos = ((clientX - rect.left) / rect.width) * 100;
  comparePos.value = Math.max(0, Math.min(100, pos));
}

let recompressTimer: number | null = null;
watch([quality, maxWidth, targetFormat], () => {
  if (items.value.length === 0) {
    return;
  }
  if (recompressTimer !== null) {
    window.clearTimeout(recompressTimer);
  }
  recompressTimer = window.setTimeout(() => {
    compressAll();
  }, 150);
});

onBeforeUnmount(() => {
  if (recompressTimer !== null) {
    window.clearTimeout(recompressTimer);
  }
  clearAll();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-file-upload
      multiple
      accept="image/*,.png,.jpg,.jpeg,.webp,.avif,.gif,.heic"
      :title="t('tools.image-compression.dropTitle')"
      @files-upload="handleFilesUpload"
    />

    <template v-if="items.length > 0">
      <n-grid x-gap="16" y-gap="16" cols="1 l:12" responsive="screen">
        <n-gi span="1 l:5">
          <c-card :title="t('tools.image-compression.settings')">
            <div class="flex flex-col gap-4">
              <div>
                <div class="mb-1 flex items-center justify-between text-sm">
                  <span>{{ t('tools.image-compression.format') }}</span>
                </div>
                <n-select v-model:value="targetFormat" :options="formatOptions" />
              </div>

              <div>
                <div class="mb-1 flex items-center justify-between text-sm">
                  <span>{{ t('tools.image-compression.quality') }}</span>
                  <span class="font-mono">{{ targetFormat === 'image/png' ? 'Lossless' : `${quality}%` }}</span>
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

              <div class="grid grid-cols-2 gap-3 rounded-lg bg-gray-100/60 p-3 dark:bg-zinc-800/60">
                <n-statistic :label="t('tools.image-compression.originalTotal')" :value="formatBytes(totalOriginalSize)" />
                <n-statistic :label="t('tools.image-compression.compressedTotal')" :value="formatBytes(totalCompressedSize)" />
              </div>

              <div class="flex flex-wrap gap-2">
                <c-button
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
                </c-button>
                <c-button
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
                </c-button>
                <c-button type="error" secondary @click="clearAll">
                  <template #icon>
                    <n-icon :component="Trash" />
                  </template>
                  {{ t('tools.image-compression.clearAll') }}
                </c-button>
              </div>
            </div>
          </c-card>
        </n-gi>

        <n-gi span="1 l:7">
          <c-card v-if="selectedItem" :title="`${t('tools.image-compression.preview')} — ${selectedItem.name}`">
            <div
              class="compare-container"
              @mousedown="updateCompareFromClientX($event.clientX, $event.currentTarget)"
              @mousemove="e => { if (e.buttons === 1) updateCompareFromClientX(e.clientX, e.currentTarget); }"
              @touchmove.prevent="e => { if (e.touches[0]) updateCompareFromClientX(e.touches[0].clientX, e.currentTarget); }"
            >
              <img :src="selectedItem.originalUrl" class="compare-img" alt="Original">
              <img
                :src="selectedItem.compressedUrl || selectedItem.originalUrl"
                class="compare-img compare-overlay"
                :style="{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }"
                alt="Compressed"
              >
              <div class="slider-handle" :style="{ left: `${comparePos}%` }">
                <div class="slider-line" />
                <div class="slider-button">
                  <n-icon :component="ArrowsMaximize" />
                </div>
              </div>
              <span class="compare-badge left">{{ t('tools.image-compression.compressed') }}</span>
              <span class="compare-badge right">{{ t('tools.image-compression.original') }}</span>
            </div>

            <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs opacity-80">
              <span>
                {{ selectedItem.originalWidth }}×{{ selectedItem.originalHeight }} → {{ selectedItem.outputWidth }}×{{ selectedItem.outputHeight }}
              </span>
              <span v-if="selectedItem.status === 'done'">
                {{ formatBytes(selectedItem.originalSize) }} → {{ formatBytes(selectedItem.compressedSize) }}
                ({{ Number(reductionPercent(selectedItem)) >= 0 ? `-${reductionPercent(selectedItem)}%` : `+${Math.abs(Number(reductionPercent(selectedItem)))}%` }})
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
            class="flex cursor-pointer items-center gap-3 border rounded-lg p-2.5 transition-colors"
            :class="selectedItem?.id === item.id ? 'border-primary bg-primary/5' : 'border-gray-200 dark:border-zinc-700'"
            @click="selectedId = item.id"
          >
            <img
              :src="item.compressedUrl || item.originalUrl"
              class="h-14 w-14 flex-shrink-0 rounded bg-gray-100 object-cover dark:bg-zinc-800"
              alt=""
            >
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm font-medium" :title="item.name">
                {{ item.name }}
              </div>
              <div class="text-xs opacity-75">
                <template v-if="item.status === 'done'">
                  {{ formatBytes(item.originalSize) }} → {{ formatBytes(item.compressedSize) }}
                  <span class="ml-1 font-semibold" :class="item.compressedSize <= item.originalSize ? 'text-green-600' : 'text-amber-500'">
                    ({{ Number(reductionPercent(item)) >= 0 ? `-${reductionPercent(item)}%` : `+${Math.abs(Number(reductionPercent(item)))}%` }})
                  </span>
                </template>
                <template v-else-if="item.status === 'processing'">
                  {{ t('tools.image-compression.processing') }}
                </template>
                <template v-else-if="item.status === 'error'">
                  <span class="text-red-500">{{ t('tools.image-compression.failed') }}</span>
                </template>
                <template v-else>
                  <n-icon :component="Photo" class="mr-1 align-middle" />{{ formatBytes(item.originalSize) }}
                </template>
              </div>
            </div>
            <div class="flex items-center gap-1" @click.stop>
              <n-button
                size="tiny"
                secondary
                type="primary"
                :disabled="item.status !== 'done'"
                @click="downloadSingle(item)"
              >
                <template #icon>
                  <n-icon :component="Download" />
                </template>
              </n-button>
              <n-button size="tiny" quaternary type="error" @click="removeItem(item.id)">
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
.compare-container {
  position: relative;
  width: 100%;
  max-height: 460px;
  border-radius: 8px;
  overflow: hidden;
  cursor: col-resize;
  user-select: none;
  border: 1px solid var(--n-border-color);
  background: repeating-conic-gradient(#d4d4d8 0% 25%, transparent 0% 50%) 50% / 16px 16px;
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
  inset: 0;
  width: 100%;
  height: 100%;
}

.slider-handle {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #fff;
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);
  transform: translateX(-1px);
  pointer-events: none;
}

.slider-button {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 30px;
  height: 30px;
  border-radius: 9999px;
  background: #fff;
  color: #111827;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
}

.compare-badge {
  position: absolute;
  bottom: 10px;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  color: #fff;
  background: rgba(0, 0, 0, 0.6);
  pointer-events: none;
}

.compare-badge.left {
  left: 10px;
}

.compare-badge.right {
  right: 10px;
}
</style>
