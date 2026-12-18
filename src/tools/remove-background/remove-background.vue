<script setup lang="ts">
import type { Config } from '@imgly/background-removal';
import { removeBackground } from '@imgly/background-removal';
import { Download, Eye, EyeOff, FileZip, Trash } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
import { removeBackgroundWithModnet } from '@/services/image/ai';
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

const engine = ref<'isnet' | 'modnet'>('isnet');
const bgMode = ref<'transparent' | 'solid'>('transparent');
const bgColor = ref('#ffffff');
const showOriginal = ref(false);
const isZipping = ref(false);
const items = ref<BgImageItem[]>([]);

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
  items.value.filter(item => item.status === 'done' && item.outputBlob !== null),
);

const imglyConfig: Config = {
  device: 'gpu',
  model: 'isnet',
  output: {
    format: 'image/png',
    quality: 1,
  },
};

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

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
    ctx.drawImage(loaded.img, 0, 0);
    return await canvasToBlob(canvas, 'image/png');
  }
  finally {
    loaded.revoke();
  }
}

async function refreshOutputs(): Promise<void> {
  for (const item of items.value) {
    if (!item.cutoutBlob) {
      continue;
    }
    const finalBlob = await applyBackground(item.cutoutBlob);
    if (item.outputUrl) {
      URL.revokeObjectURL(item.outputUrl);
    }
    item.outputBlob = finalBlob;
    item.outputUrl = URL.createObjectURL(finalBlob);
  }
}

async function processItem(item: BgImageItem): Promise<void> {
  if (item.status === 'processing') {
    return;
  }
  item.status = 'processing';
  item.progress = 0;
  item.statusText = '';

  try {
    let cutoutBlob: Blob;
    if (engine.value === 'modnet') {
      const canvas = await removeBackgroundWithModnet(item.file, (update) => {
        if (update.percent !== undefined) {
          item.progress = update.percent;
        }
        item.statusText = update.stage === 'downloading'
          ? t('tools.remove-background.downloadingModel')
          : update.stage === 'inferring'
            ? t('tools.remove-background.inferring')
            : '';
      });
      cutoutBlob = await canvasToBlob(canvas, 'image/png');
    }
    else {
      cutoutBlob = await removeBackground(item.file, {
        ...imglyConfig,
        progress: (_key: string, current: number, total: number) => {
          if (total > 0) {
            item.progress = Math.round((current / total) * 100);
          }
        },
      });
    }

    item.cutoutBlob = cutoutBlob;
    const finalBlob = await applyBackground(cutoutBlob);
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
    console.error('Processing failed:', err);
    item.status = 'error';
    item.statusText = '';
    message.error(`${item.name}: ${err instanceof Error
      ? err.message
      : 'Failed'}`);
  }
}

async function handleFilesUpload(files: File[]): Promise<void> {
  const imageFiles = files.filter(file => isSupportedImageFile(file));
  if (imageFiles.length === 0) {
    return;
  }

  for (const file of imageFiles) {
    const item: BgImageItem = {
      id: generateId(),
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
    processItem(item);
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
      blob: item.outputBlob!,
      name: `${getBaseName(item.name)}_nobg.png`,
    }));
    await downloadZip(entries, 'removed-background.zip');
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
  for (const item of items.value) {
    URL.revokeObjectURL(item.originalUrl);
    if (item.outputUrl) {
      URL.revokeObjectURL(item.outputUrl);
    }
  }
  items.value = [];
}

watch([bgMode, bgColor], () => {
  if (items.value.some(item => item.cutoutBlob !== null)) {
    refreshOutputs();
  }
});

onBeforeUnmount(() => {
  clearAll();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-card>
      <div class="flex flex-wrap items-end gap-4">
        <div class="min-w-240px flex-1">
          <div class="mb-1 text-sm font-medium">
            {{ t('tools.remove-background.modelLabel') }}
          </div>
          <n-select v-model:value="engine" :options="engineOptions" />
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
      <c-button @click="showOriginal = !showOriginal">
        <template #icon>
          <n-icon :component="showOriginal ? EyeOff : Eye" />
        </template>
        {{ showOriginal ? t('tools.remove-background.showResult') : t('tools.remove-background.showOriginal') }}
      </c-button>
      <c-button
        v-if="doneItems.length > 1"
        type="primary"
        :loading="isZipping"
        @click="downloadAllZip"
      >
        <template #icon>
          <n-icon :component="FileZip" />
        </template>
        {{ t('tools.remove-background.downloadZip', { count: doneItems.length }) }}
      </c-button>
      <c-button type="error" secondary @click="clearAll">
        <template #icon>
          <n-icon :component="Trash" />
        </template>
        {{ t('tools.remove-background.clearAll') }}
      </c-button>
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
          <div v-if="item.status === 'processing'" class="loading-overlay">
            <n-spin size="medium" />
            <span class="mt-2 text-xs">{{ item.statusText || `${item.progress}%` }}</span>
          </div>
          <div v-if="item.status === 'error'" class="error-overlay">
            {{ t('tools.remove-background.failed') }}
          </div>
        </div>

        <div class="mt-2.5">
          <div class="mb-1.5 truncate text-xs font-medium" :title="item.name">
            {{ item.name }}
          </div>
          <div class="flex items-center justify-between">
            <n-button
              size="tiny"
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
            <n-button size="tiny" quaternary circle type="error" @click="removeItem(item.id)">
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
  background-color: #f4f4f5;
  display: flex;
  align-items: center;
  justify-content: center;
}

.bg-checker {
  background-image: linear-gradient(45deg, #ccc 25%, transparent 25%),
    linear-gradient(-45deg, #ccc 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #ccc 75%),
    linear-gradient(-45deg, transparent 75%, #ccc 75%);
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
  inset: 0;
  background: rgba(255, 255, 255, 0.78);
  color: #111827;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-weight: 600;
}
</style>
