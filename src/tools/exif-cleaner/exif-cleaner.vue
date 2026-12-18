<script setup lang="ts">
import { Download, FileZip, ShieldCheck, Trash } from '@vicons/tabler';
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
}

const { t } = useI18n();
const message = useMessage();

const outputFormat = ref<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
const items = ref<CleanImageItem[]>([]);
const isProcessing = ref(false);
const isZipping = ref(false);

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

const doneItems = computed(() => items.value.filter(i => i.outputBlob !== null));

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function cleanItem(item: CleanImageItem): Promise<void> {
  const loaded = await loadImageFromBlob(item.file);
  try {
    const canvas = createCanvas(loaded.width, loaded.height);
    const ctx = get2dContext(canvas);
    if (outputFormat.value === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(loaded.img, 0, 0);

    const quality = outputFormat.value === 'image/png'
      ? undefined
      : 0.95;
    const blob = await canvasToBlob(canvas, outputFormat.value, quality);

    if (item.outputUrl) {
      URL.revokeObjectURL(item.outputUrl);
    }
    item.width = loaded.width;
    item.height = loaded.height;
    item.outputBlob = blob;
    item.outputUrl = URL.createObjectURL(blob);
    item.outputMime = blob.type || outputFormat.value;
  }
  finally {
    loaded.revoke();
  }
}

async function processAll(): Promise<void> {
  if (items.value.length === 0) {
    return;
  }
  isProcessing.value = true;
  try {
    for (const item of items.value) {
      await cleanItem(item);
    }
  }
  catch (err) {
    message.error(err instanceof Error
      ? err.message
      : 'Failed to strip metadata');
  }
  finally {
    isProcessing.value = false;
  }
}

async function handleFilesUpload(files: File[]): Promise<void> {
  const valid = files.filter(f => isSupportedImageFile(f));
  if (valid.length === 0) {
    return;
  }
  for (const file of valid) {
    items.value.push({
      id: generateId(),
      name: file.name,
      file,
      originalSize: file.size,
      width: 0,
      height: 0,
      outputUrl: null,
      outputBlob: null,
      outputMime: outputFormat.value,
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
        blob: item.outputBlob!,
        name: buildFilename(item),
      })),
      'exif-cleaned.zip',
    );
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
  for (const item of items.value) {
    if (item.outputUrl) {
      URL.revokeObjectURL(item.outputUrl);
    }
  }
  items.value = [];
}

watch(outputFormat, () => {
  if (items.value.length > 0) {
    processAll();
  }
});

onBeforeUnmount(() => {
  clearAll();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-card>
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="min-w-260px flex-1">
          <div class="mb-1 text-sm font-medium">
            {{ t('tools.exif-cleaner.outputFormat') }}
          </div>
          <n-select v-model:value="outputFormat" :options="formatOptions" />
        </div>
        <div v-if="items.length > 0" class="flex flex-wrap gap-2">
          <c-button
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
          </c-button>
          <c-button type="error" secondary @click="clearAll">
            <template #icon>
              <n-icon :component="Trash" />
            </template>
            {{ t('tools.exif-cleaner.clear') }}
          </c-button>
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
      accept="image/*,.png,.jpg,.jpeg,.webp"
      :title="t('tools.exif-cleaner.dropTitle')"
      @files-upload="handleFilesUpload"
    />

    <div v-if="items.length > 0" class="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:grid-cols-2">
      <n-card v-for="item in items" :key="item.id" size="small">
        <div class="aspect-square flex items-center justify-center overflow-hidden rounded bg-gray-100 dark:bg-zinc-900">
          <img
            v-if="item.outputUrl"
            :src="item.outputUrl"
            class="max-h-full max-w-full object-contain"
            :alt="item.name"
          >
          <n-spin v-else size="medium" />
        </div>
        <div class="mt-2.5 flex flex-col gap-1">
          <div class="truncate text-xs font-medium" :title="item.name">
            {{ item.name }}
          </div>
          <div v-if="item.outputBlob" class="text-xs opacity-75">
            {{ item.width }}×{{ item.height }} · {{ formatBytes(item.originalSize) }} → {{ formatBytes(item.outputBlob.size) }}
          </div>
          <div class="mt-1 flex items-center justify-between">
            <n-button
              size="tiny"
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
            <n-button size="tiny" quaternary type="error" @click="removeItem(item.id)">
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
