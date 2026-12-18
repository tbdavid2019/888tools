<script setup lang="ts">
import { removeBackground } from '@imgly/background-removal';
import { Download, LayoutGrid, Trash, Wand } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
import { removeBackgroundWithModnet } from '@/services/image/ai';
import {
  canvasToBlob,
  createCanvas,
  downloadBlob,
  get2dContext,
  getBaseName,
  loadImageFromBlob,
} from '@/services/image/canvas';

interface IdSizePreset {
  key: string;
  width: number;
  height: number;
}

const ID_SIZES: IdSizePreset[] = [
  { key: '1inch', width: 295, height: 413 },
  { key: '2inch', width: 413, height: 531 },
  { key: 'passport', width: 413, height: 531 },
  { key: 'headshot', width: 600, height: 800 },
  { key: 'square2x2', width: 600, height: 600 },
];

const BG_PRESETS = [
  { key: 'white', color: '#ffffff' },
  { key: 'blue', color: '#438edb' },
  { key: 'red', color: '#d32f2f' },
  { key: 'gray', color: '#e8e8e8' },
];

const { t } = useI18n();
const message = useMessage();

const engine = ref<'modnet' | 'isnet'>('modnet');
const selectedSizeKey = ref('2inch');
const bgColor = ref('#ffffff');
const scale = ref(100);
const offsetX = ref(0);
const offsetY = ref(0);

const sourceFile = ref<File | null>(null);
const cutoutCanvas = ref<HTMLCanvasElement | null>(null);
const previewCanvasRef = ref<HTMLCanvasElement | null>(null);
const isProcessing = ref(false);
const statusText = ref('');

const sizeOptions = computed(() =>
  ID_SIZES.map(preset => ({
    label: `${t(`tools.id-photo-maker.sizes.${preset.key}`)} (${preset.width}×${preset.height})`,
    value: preset.key,
  })),
);

const engineOptions = computed(() => [
  {
    label: t('tools.id-photo-maker.engines.modnet'),
    value: 'modnet',
  },
  {
    label: t('tools.id-photo-maker.engines.isnet'),
    value: 'isnet',
  },
]);

const activePreset = computed(() =>
  ID_SIZES.find(preset => preset.key === selectedSizeKey.value) ?? ID_SIZES[1],
);

function renderComposite(targetCanvas: HTMLCanvasElement): void {
  const cutout = cutoutCanvas.value;
  const preset = activePreset.value;
  targetCanvas.width = preset.width;
  targetCanvas.height = preset.height;
  const ctx = get2dContext(targetCanvas);

  ctx.fillStyle = bgColor.value;
  ctx.fillRect(0, 0, preset.width, preset.height);

  if (!cutout) {
    return;
  }
  const s = Math.max(preset.width / cutout.width, preset.height / cutout.height) * (scale.value / 100);
  const drawW = cutout.width * s;
  const drawH = cutout.height * s;
  const dx = (preset.width - drawW) / 2 + preset.width * (offsetX.value / 100);
  const dy = (preset.height - drawH) / 2 + preset.height * (offsetY.value / 100);
  ctx.drawImage(cutout, dx, dy, drawW, drawH);
}

function redrawPreview(): void {
  if (!previewCanvasRef.value || !cutoutCanvas.value) {
    return;
  }
  renderComposite(previewCanvasRef.value);
}

async function generateCutout(): Promise<void> {
  if (!sourceFile.value || isProcessing.value) {
    return;
  }
  isProcessing.value = true;
  statusText.value = t('tools.id-photo-maker.processing');

  try {
    if (engine.value === 'modnet') {
      cutoutCanvas.value = await removeBackgroundWithModnet(sourceFile.value, (update) => {
        if (update.stage === 'downloading') {
          statusText.value = t('tools.id-photo-maker.downloadingModel', { percent: update.percent ?? 0 });
        }
        else if (update.stage === 'inferring') {
          statusText.value = t('tools.id-photo-maker.inferring');
        }
      });
    }
    else {
      const blob = await removeBackground(sourceFile.value, {
        device: 'gpu',
        model: 'isnet',
        output: { format: 'image/png', quality: 1 },
        progress: (_key: string, current: number, total: number) => {
          if (total > 0) {
            statusText.value = `${Math.round((current / total) * 100)}%`;
          }
        },
      });
      const loaded = await loadImageFromBlob(blob);
      try {
        const canvas = createCanvas(loaded.width, loaded.height);
        get2dContext(canvas).drawImage(loaded.img, 0, 0);
        cutoutCanvas.value = canvas;
      }
      finally {
        loaded.revoke();
      }
    }

    await nextTick();
    redrawPreview();
    statusText.value = t('tools.id-photo-maker.ready');
  }
  catch (err) {
    console.error('ID photo failed:', err);
    const msg = err instanceof Error
      ? err.message
      : String(err);
    statusText.value = msg;
    message.error(msg);
  }
  finally {
    isProcessing.value = false;
  }
}

function handleFileUpload(file: File): void {
  sourceFile.value = file;
  cutoutCanvas.value = null;
  statusText.value = '';
  generateCutout();
}

async function downloadSingle(): Promise<void> {
  if (!cutoutCanvas.value || !sourceFile.value) {
    return;
  }
  const preset = activePreset.value;
  const out = createCanvas(preset.width, preset.height);
  renderComposite(out);
  const blob = await canvasToBlob(out, 'image/jpeg', 0.95);
  downloadBlob(blob, `${getBaseName(sourceFile.value.name)}-id-${preset.key}.jpg`);
}

async function downloadPrintSheet(): Promise<void> {
  if (!cutoutCanvas.value || !sourceFile.value) {
    return;
  }
  // 4x6 inch photo print sheet at 300dpi = 1800 x 1200 px
  const sheetW = 1800;
  const sheetH = 1200;
  const preset = activePreset.value;
  const single = createCanvas(preset.width, preset.height);
  renderComposite(single);

  const sheet = createCanvas(sheetW, sheetH);
  const ctx = get2dContext(sheet);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sheetW, sheetH);

  const gap = 24;
  const cols = Math.max(1, Math.floor((sheetW - gap) / (preset.width + gap)));
  const rows = Math.max(1, Math.floor((sheetH - gap) / (preset.height + gap)));
  const totalW = cols * preset.width + (cols - 1) * gap;
  const totalH = rows * preset.height + (rows - 1) * gap;
  const startX = Math.floor((sheetW - totalW) / 2);
  const startY = Math.floor((sheetH - totalH) / 2);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = startX + c * (preset.width + gap);
      const y = startY + r * (preset.height + gap);
      ctx.drawImage(single, x, y);
      ctx.strokeStyle = '#d1d5db';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, preset.width, preset.height);
    }
  }

  const blob = await canvasToBlob(sheet, 'image/jpeg', 0.95);
  downloadBlob(blob, `${getBaseName(sourceFile.value.name)}-id-sheet-4x6.jpg`);
}

function clearAll(): void {
  sourceFile.value = null;
  cutoutCanvas.value = null;
  statusText.value = '';
}

watch([
  selectedSizeKey,
  bgColor,
  scale,
  offsetX,
  offsetY,
], () => {
  redrawPreview();
});

watch(engine, () => {
  if (sourceFile.value) {
    generateCutout();
  }
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-file-upload
      accept="image/*,.png,.jpg,.jpeg,.webp"
      :title="t('tools.id-photo-maker.dropTitle')"
      @file-upload="handleFileUpload"
    />

    <n-grid v-if="sourceFile" x-gap="16" y-gap="16" cols="1 m:12" responsive="screen">
      <n-gi span="1 m:6">
        <c-card :title="t('tools.id-photo-maker.settings')">
          <div class="flex flex-col gap-4">
            <div>
              <div class="mb-1 text-sm font-medium">
                {{ t('tools.id-photo-maker.modelLabel') }}
              </div>
              <n-select v-model:value="engine" :options="engineOptions" :disabled="isProcessing" />
            </div>

            <div>
              <div class="mb-1 text-sm font-medium">
                {{ t('tools.id-photo-maker.sizeLabel') }}
              </div>
              <n-select v-model:value="selectedSizeKey" :options="sizeOptions" />
            </div>

            <div>
              <div class="mb-1.5 text-sm font-medium">
                {{ t('tools.id-photo-maker.bgLabel') }}
              </div>
              <div class="mb-2 flex flex-wrap gap-2">
                <button
                  v-for="preset in BG_PRESETS"
                  :key="preset.key"
                  type="button"
                  class="flex cursor-pointer items-center gap-1.5 border rounded-md px-2.5 py-1 text-xs transition-colors"
                  :class="bgColor.toLowerCase() === preset.color ? 'border-primary font-semibold' : 'border-gray-300 dark:border-zinc-700'"
                  @click="bgColor = preset.color"
                >
                  <span
                    class="inline-block h-3.5 w-3.5 border border-gray-300 rounded-full"
                    :style="{ backgroundColor: preset.color }"
                  />
                  {{ t(`tools.id-photo-maker.colors.${preset.key}`) }}
                </button>
              </div>
              <n-color-picker v-model:value="bgColor" :modes="['hex']" :show-alpha="false" />
            </div>

            <div>
              <div class="mb-1 flex justify-between text-sm">
                <span>{{ t('tools.id-photo-maker.scaleLabel') }}</span>
                <span class="font-mono">{{ scale }}%</span>
              </div>
              <n-slider v-model:value="scale" :min="40" :max="250" :step="1" />
            </div>

            <div>
              <div class="mb-1 flex justify-between text-sm">
                <span>{{ t('tools.id-photo-maker.offsetXLabel') }}</span>
                <span class="font-mono">{{ offsetX }}%</span>
              </div>
              <n-slider v-model:value="offsetX" :min="-50" :max="50" :step="1" />
            </div>

            <div>
              <div class="mb-1 flex justify-between text-sm">
                <span>{{ t('tools.id-photo-maker.offsetYLabel') }}</span>
                <span class="font-mono">{{ offsetY }}%</span>
              </div>
              <n-slider v-model:value="offsetY" :min="-50" :max="50" :step="1" />
            </div>

            <div class="flex flex-wrap gap-2">
              <c-button :loading="isProcessing" @click="generateCutout">
                <template #icon>
                  <n-icon :component="Wand" />
                </template>
                {{ t('tools.id-photo-maker.rerun') }}
              </c-button>
              <c-button type="primary" :disabled="!cutoutCanvas || isProcessing" @click="downloadSingle">
                <template #icon>
                  <n-icon :component="Download" />
                </template>
                {{ t('tools.id-photo-maker.downloadSingle') }}
              </c-button>
              <c-button type="info" secondary :disabled="!cutoutCanvas || isProcessing" @click="downloadPrintSheet">
                <template #icon>
                  <n-icon :component="LayoutGrid" />
                </template>
                {{ t('tools.id-photo-maker.downloadSheet') }}
              </c-button>
              <c-button type="error" secondary @click="clearAll">
                <template #icon>
                  <n-icon :component="Trash" />
                </template>
                {{ t('tools.id-photo-maker.clear') }}
              </c-button>
            </div>
          </div>
        </c-card>
      </n-gi>

      <n-gi span="1 m:6">
        <c-card :title="`${t('tools.id-photo-maker.preview')} (${activePreset.width}×${activePreset.height}px, 300dpi)`">
          <div class="min-h-360px flex flex-col items-center justify-center gap-3 rounded-lg bg-gray-100/70 p-4 dark:bg-zinc-900/50">
            <div v-if="isProcessing" class="flex flex-col items-center gap-2 py-12">
              <n-spin size="large" />
              <span class="text-xs opacity-80">{{ statusText }}</span>
            </div>
            <canvas
              v-show="cutoutCanvas && !isProcessing"
              ref="previewCanvasRef"
              class="max-h-420px max-w-full border border-gray-300 rounded shadow-sm dark:border-zinc-700"
            />
            <div v-if="!isProcessing && statusText" class="text-xs opacity-75">
              {{ statusText }}
            </div>
          </div>
        </c-card>
      </n-gi>
    </n-grid>
  </div>
</template>
