<script setup lang="ts">
import { Download, FileZip, Trash } from '@vicons/tabler';
import { watchDebounced } from '@vueuse/core';
import { useMessage } from 'naive-ui';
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
import { generateRandomId } from '@/utils/random';

type WatermarkPos = 'br' | 'bl' | 'tr' | 'tl' | 'c' | 'tile';

interface WatermarkItem {
  id: string;
  name: string;
  file: File;
  outputUrl: string | null;
  outputBlob: Blob | null;
}

const { t } = useI18n();
const message = useMessage();

const text = ref('© 888 TOOL');
const position = ref<WatermarkPos>('br');
const opacity = ref(50);
const sizePercent = ref(4);
const color = ref('#ffffff');
const items = ref<WatermarkItem[]>([]);
const isProcessing = ref(false);
const isZipping = ref(false);
let renderGeneration = 0;
let isUnmounted = false;

const positionOptions = computed(() => [
  {
    label: t('tools.image-watermark.positions.br'),
    value: 'br',
  },
  {
    label: t('tools.image-watermark.positions.bl'),
    value: 'bl',
  },
  {
    label: t('tools.image-watermark.positions.tr'),
    value: 'tr',
  },
  {
    label: t('tools.image-watermark.positions.tl'),
    value: 'tl',
  },
  {
    label: t('tools.image-watermark.positions.c'),
    value: 'c',
  },
  {
    label: t('tools.image-watermark.positions.tile'),
    value: 'tile',
  },
]);

const doneItems = computed(() => items.value.filter((i): i is WatermarkItem & { outputBlob: Blob } => i.outputBlob !== null));

async function renderItem(item: WatermarkItem, generation: number): Promise<void> {
  const loaded = await loadImageFromBlob(item.file);
  try {
    const canvas = createCanvas(loaded.width, loaded.height);
    const ctx = get2dContext(canvas);
    ctx.drawImage(loaded.img, 0, 0, canvas.width, canvas.height);

    const fontSize = Math.max(12, (canvas.width * sizePercent.value) / 100);
    ctx.font = `600 ${fontSize}px 'Gen Jyuu Gothic', 'Noto Sans TC', sans-serif`;
    ctx.fillStyle = color.value;
    ctx.globalAlpha = opacity.value / 100;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = fontSize / 8;

    const label = text.value || '';
    const textWidth = ctx.measureText(label).width;
    const pad = fontSize * 0.6;

    if (position.value === 'tile') {
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(-Math.PI / 7);
      // Cover the full diagonal so tall/narrow screenshots never leave blank corners.
      const diag = Math.hypot(canvas.width, canvas.height);
      const stepY = fontSize * 4;
      const stepX = Math.max(fontSize * 3, textWidth + fontSize * 3);
      for (let y = -diag; y < diag; y += stepY) {
        for (let x = -diag; x < diag; x += stepX) {
          ctx.fillText(label, x, y);
        }
      }
      ctx.restore();
    }
    else {
      ctx.textBaseline = position.value === 'c' ? 'middle' : 'alphabetic';
      const x = position.value.includes('r')
        ? canvas.width - textWidth - pad
        : position.value === 'c'
          ? (canvas.width - textWidth) / 2
          : pad;
      const y = position.value.startsWith('t')
        ? fontSize + pad
        : position.value === 'c'
          ? canvas.height / 2
          : canvas.height - pad;
      ctx.fillText(label, x, y);
    }

    const blob = await canvasToBlob(canvas, 'image/png');
    if (isUnmounted || generation !== renderGeneration || !items.value.some(i => i.id === item.id)) {
      return;
    }
    if (item.outputUrl) {
      URL.revokeObjectURL(item.outputUrl);
    }
    item.outputBlob = blob;
    item.outputUrl = URL.createObjectURL(blob);
  }
  finally {
    loaded.revoke();
  }
}

async function applyAll(): Promise<void> {
  if (items.value.length === 0) {
    return;
  }
  const generation = ++renderGeneration;
  isProcessing.value = true;
  try {
    for (const item of [...items.value]) {
      if (isUnmounted || generation !== renderGeneration) {
        break;
      }
      if (!items.value.some(i => i.id === item.id)) {
        continue;
      }
      await renderItem(item, generation);
    }
  }
  catch (err) {
    if (!isUnmounted && generation === renderGeneration) {
      message.error(err instanceof Error
        ? err.message
        : t('tools.image-watermark.failed', 'Watermark failed'));
    }
  }
  finally {
    if (generation === renderGeneration) {
      isProcessing.value = false;
    }
  }
}

async function handleFilesUpload(files: File[]): Promise<void> {
  const valid = files.filter(f => isSupportedImageFile(f));
  if (valid.length === 0) {
    return;
  }
  for (const file of valid) {
    items.value.push({
      id: generateRandomId(),
      name: file.name,
      file,
      outputUrl: null,
      outputBlob: null,
    });
  }
  await applyAll();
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
        name: `${getBaseName(item.name)}-watermark.png`,
      })),
      'watermarked-images.zip',
    );
  }
  catch (err) {
    message.error(err instanceof Error ? err.message : t('tools.image-watermark.failed', 'ZIP export failed'));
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
  renderGeneration++;
  for (const item of items.value) {
    if (item.outputUrl) {
      URL.revokeObjectURL(item.outputUrl);
    }
  }
  items.value = [];
  isProcessing.value = false;
}

watchDebounced(
  [text, position, opacity, sizePercent, color],
  () => {
    if (items.value.length > 0) {
      void applyAll();
    }
  },
  { debounce: 180 },
);

onBeforeUnmount(() => {
  isUnmounted = true;
  clearAll();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-card :title="t('tools.image-watermark.settings')">
      <div class="grid grid-cols-1 gap-4 md:grid-cols-5">
        <div class="md:col-span-2">
          <div class="mb-1 text-sm">
            {{ t('tools.image-watermark.textLabel') }}
          </div>
          <c-input-text v-model:value="text" />
        </div>
        <div>
          <label for="watermark-position" class="mb-1 block text-sm">
            {{ t('tools.image-watermark.positionLabel') }}
          </label>
          <n-select
            v-model:value="position"
            :input-props="{ id: 'watermark-position' }"
            :options="positionOptions"
          />
        </div>
        <div>
          <div class="mb-1 text-sm">
            {{ t('tools.image-watermark.opacityLabel') }} ({{ opacity }}%)
          </div>
          <n-slider v-model:value="opacity" :min="5" :max="100" />
        </div>
        <div>
          <div class="mb-1 text-sm">
            {{ t('tools.image-watermark.sizeLabel') }} ({{ sizePercent }}%)
          </div>
          <n-slider v-model:value="sizePercent" :min="1" :max="25" />
        </div>
      </div>
      <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <span class="text-sm">{{ t('tools.image-watermark.colorLabel') }}</span>
          <div class="w-130px">
            <n-color-picker v-model:value="color" :modes="['hex']" :show-alpha="false" />
          </div>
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
            {{ t('tools.image-watermark.downloadZip', { count: doneItems.length }) }}
          </n-button>
          <n-button type="error" secondary @click="clearAll">
            <template #icon>
              <n-icon :component="Trash" />
            </template>
            {{ t('tools.image-watermark.clear') }}
          </n-button>
        </div>
      </div>
    </c-card>

    <c-file-upload
      multiple
      accept="image/*,.png,.jpg,.jpeg,.webp"
      :title="t('tools.image-watermark.dropTitle')"
      @files-upload="handleFilesUpload"
    />

    <div v-if="items.length > 0" class="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:grid-cols-2">
      <n-card v-for="item in items" :key="item.id" size="small">
        <div class="aspect-square flex items-center justify-center overflow-hidden rounded bg-background p-1">
          <img
            v-if="item.outputUrl"
            :src="item.outputUrl"
            class="max-h-full max-w-full object-contain"
            :alt="item.name"
          >
          <n-spin v-else size="medium" />
        </div>
        <div class="mt-2.5 flex items-center justify-between gap-2">
          <span class="truncate text-xs font-medium" :title="item.name">{{ item.name }}</span>
          <div class="flex items-center gap-1">
            <n-button
              size="small"
              secondary
              type="primary"
              :disabled="!item.outputBlob"
              :aria-label="`${t('tools.image-watermark.download', 'Download')}: ${item.name}`"
              @click="item.outputBlob && downloadBlob(item.outputBlob, `${getBaseName(item.name)}-watermark.png`)"
            >
              <template #icon>
                <n-icon :component="Download" />
              </template>
            </n-button>
            <n-button
              size="small"
              quaternary
              type="error"
              :aria-label="`${t('tools.image-watermark.clear')}: ${item.name}`"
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
