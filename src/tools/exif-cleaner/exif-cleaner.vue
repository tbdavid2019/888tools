<script setup lang="ts">
import { Download, FileZip, Refresh, ShieldCheck, Trash } from '@vicons/tabler';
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
  isSupportedImageFile,
  loadImageFromBlob,
} from '@/services/image/canvas';
import { generateRandomId } from '@/utils/random';

interface CleanImageItem {
  id: string;
  name: string;
  file: File;
  originalSize: number;
  width: number;
  height: number;
  outputUrl: string | null;
  outputBlob: Blob | null;
  outputMime: string;
  status: 'processing' | 'done' | 'error';
  errorMessage?: string;
}

const { t } = useI18n();
const message = useMessage();

const outputFormat = ref<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
const items = ref<CleanImageItem[]>([]);
const isProcessing = ref(false);
const isZipping = ref(false);
let processGeneration = 0;
let isUnmounted = false;

const formatOptions = computed(() => [
  {
    label: t('tools.exif-cleaner.formats.png'),
    value: 'image/png',
  },
  {
    label: t('tools.exif-cleaner.formats.jpeg'),
    value: 'image/jpeg',
  },
  {
    label: t('tools.exif-cleaner.formats.webp'),
    value: 'image/webp',
  },
]);

const doneItems = computed(() => items.value.filter((i): i is CleanImageItem & { outputBlob: Blob } => i.outputBlob !== null));

async function decodeFileForClean(file: File): Promise<Blob> {
  const isHeic = /heic|heif/i.test(file.type) || /\.(?:heic|heif)$/i.test(file.name);
  if (!isHeic) {
    return file;
  }
  const { default: heic2any } = await import('heic2any');
  const converted = await heic2any({ blob: file, toType: 'image/png', quality: 0.95 });
  return Array.isArray(converted) ? converted[0] : converted;
}

async function cleanItem(item: CleanImageItem, generation: number): Promise<void> {
  item.status = 'processing';
  item.errorMessage = undefined;
  try {
    const sourceBlob = await decodeFileForClean(item.file);
    const loaded = await loadImageFromBlob(sourceBlob);
    try {
      const canvas = createCanvas(loaded.width, loaded.height);
      const ctx = get2dContext(canvas);
      if (outputFormat.value === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(loaded.img, 0, 0, canvas.width, canvas.height);

      const quality = outputFormat.value === 'image/png'
        ? undefined
        : 0.95;
      const blob = await canvasToBlob(canvas, outputFormat.value, quality);

      if (isUnmounted || generation !== processGeneration || !items.value.some(i => i.id === item.id)) {
        return;
      }

      if (item.outputUrl) {
        URL.revokeObjectURL(item.outputUrl);
      }
      item.width = canvas.width;
      item.height = canvas.height;
      item.outputBlob = blob;
      item.outputUrl = URL.createObjectURL(blob);
      item.outputMime = blob.type || outputFormat.value;
      item.status = 'done';
    }
    finally {
      loaded.revoke();
    }
  }
  catch (err) {
    if (isUnmounted || generation !== processGeneration) {
      return;
    }
    item.status = 'error';
    item.errorMessage = err instanceof Error ? err.message : t('tools.exif-cleaner.failed', 'Failed to strip metadata');
  }
}

async function processAll(): Promise<void> {
  if (items.value.length === 0) {
    return;
  }
  const generation = ++processGeneration;
  isProcessing.value = true;
  try {
    for (const item of [...items.value]) {
      if (isUnmounted || generation !== processGeneration) {
        break;
      }
      if (!items.value.some(i => i.id === item.id)) {
        continue;
      }
      await cleanItem(item, generation);
    }
  }
  finally {
    if (generation === processGeneration) {
      isProcessing.value = false;
    }
  }
}

async function retryItem(item: CleanImageItem): Promise<void> {
  await cleanItem(item, processGeneration);
}

async function handleFilesUpload(files: File[]): Promise<void> {
  const valid = files.filter(f => isSupportedImageFile(f, true));
  if (valid.length === 0) {
    message.warning(t('tools.exif-cleaner.invalidFile', 'No supported image files selected'));
    return;
  }
  for (const file of valid) {
    items.value.push({
      id: generateRandomId(),
      name: file.name,
      file,
      originalSize: file.size,
      width: 0,
      height: 0,
      outputUrl: null,
      outputBlob: null,
      outputMime: outputFormat.value,
      status: 'processing',
    });
  }
  await processAll();
}

function buildFilename(item: CleanImageItem): string {
  return `${getBaseName(item.name)}-clean.${getExtensionForMime(item.outputMime)}`;
}

async function downloadAllZip(): Promise<void> {
  if (doneItems.value.length === 0) {
    return;
  }
  isZipping.value = true;
  try {
    await downloadZip(
      doneItems.value.map(item => ({
        blob: item.outputBlob,
        name: buildFilename(item),
      })),
      'exif-cleaned.zip',
    );
  }
  catch (err) {
    message.error(err instanceof Error ? err.message : t('tools.exif-cleaner.failed', 'Failed to create ZIP'));
  }
  finally {
    isZipping.value = false;
  }
}

function removeItem(id: string): void {
  const idx = items.value.findIndex(i => i.id === id);
  if (idx === -1) {
    return;
  }
  const [removed] = items.value.splice(idx, 1);
  if (removed.outputUrl) {
    URL.revokeObjectURL(removed.outputUrl);
  }
}

function clearAll(): void {
  processGeneration++;
  for (const item of items.value) {
    if (item.outputUrl) {
      URL.revokeObjectURL(item.outputUrl);
    }
  }
  items.value = [];
  isProcessing.value = false;
}

watch(outputFormat, () => {
  if (items.value.length > 0) {
    void processAll();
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
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="min-w-220px flex-1">
          <label for="exif-output-format" class="mb-1 block text-sm font-medium">
            {{ t('tools.exif-cleaner.outputFormat') }}
          </label>
          <n-select
            v-model:value="outputFormat"
            :input-props="{ id: 'exif-output-format' }"
            :options="formatOptions"
          />
        </div>
        <div v-if="items.length > 0" class="flex flex-wrap gap-2">
          <n-button
            v-if="doneItems.length > 1"
            type="primary"
            :loading="isZipping"
            :disabled="isProcessing"
            @click="downloadAllZip"
          >
            <template #icon>
              <n-icon :component="FileZip" />
            </template>
            {{ t('tools.exif-cleaner.downloadZip', { count: doneItems.length }) }}
          </n-button>
          <n-button type="error" secondary @click="clearAll">
            <template #icon>
              <n-icon :component="Trash" />
            </template>
            {{ t('tools.exif-cleaner.clear') }}
          </n-button>
        </div>
      </div>
      <n-alert type="success" class="mt-3" :show-icon="false">
        <div class="flex items-center gap-2 text-xs">
          <n-icon :component="ShieldCheck" size="16" />
          <span>{{ t('tools.exif-cleaner.privacyNote') }}</span>
        </div>
      </n-alert>
    </c-card>

    <c-file-upload
      multiple
      accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.heif"
      :title="t('tools.exif-cleaner.dropTitle')"
      @files-upload="handleFilesUpload"
    />

    <div v-if="items.length > 0" class="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:grid-cols-2">
      <n-card v-for="item in items" :key="item.id" size="small">
        <div class="aspect-square flex items-center justify-center overflow-hidden rounded bg-background p-1">
          <img
            v-if="item.status === 'done' && item.outputUrl"
            :src="item.outputUrl"
            class="max-h-full max-w-full object-contain"
            :alt="item.name"
          >
          <div v-else-if="item.status === 'error'" class="flex flex-col items-center gap-2 p-3 text-center text-xs">
            <span>{{ item.errorMessage }}</span>
            <n-button size="small" secondary @click="retryItem(item)">
              <template #icon>
                <n-icon :component="Refresh" />
              </template>
              {{ t('tools.exif-cleaner.retry', 'Retry') }}
            </n-button>
          </div>
          <n-spin v-else size="medium" />
        </div>
        <div class="mt-2.5 flex flex-col gap-1">
          <div class="truncate text-xs font-medium" :title="item.name">
            {{ item.name }}
          </div>
          <div v-if="item.outputBlob" class="text-xs opacity-80">
            {{ item.width }}×{{ item.height }} · {{ formatBytes(item.originalSize) }} → {{ formatBytes(item.outputBlob.size) }}
          </div>
          <div class="mt-1 flex items-center justify-between gap-2">
            <n-button
              size="small"
              secondary
              type="primary"
              :disabled="!item.outputBlob"
              @click="item.outputBlob && downloadBlob(item.outputBlob, buildFilename(item))"
            >
              <template #icon>
                <n-icon :component="Download" />
              </template>
              {{ t('tools.exif-cleaner.download') }}
            </n-button>
            <n-button
              size="small"
              quaternary
              type="error"
              :aria-label="`${t('tools.exif-cleaner.clear')}: ${item.name}`"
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
