<script setup lang="ts">
import { Download, LayoutGrid, Trash, Wand } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
import { removeBackgroundWithImgly, removeBackgroundWithModnet } from '@/services/image/ai';
import {
  canvasToBlob,
  createCanvas,
  downloadBlob,
  get2dContext,
  getBaseName,
  isSupportedImageFile,
  loadImageFromBlob,
} from '@/services/image/canvas';
import { useStyleStore } from '@/stores/style.store';
import { kanagawaDarkPalette, kanagawaLightPalette } from '@/theme/palette';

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
const styleStore = useStyleStore();
const palette = computed(() => (styleStore.isDarkTheme ? kanagawaDarkPalette : kanagawaLightPalette));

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
let cutoutGeneration = 0;
let isUnmounted = false;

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

/** Write JFIF APP0 density metadata (DPI) into a JPEG Blob when present. */
async function stampJpegDpi(blob: Blob, dpi = 300): Promise<Blob> {
  if (blob.type !== 'image/jpeg') {
    return blob;
  }
  const buffer = new Uint8Array(await blob.arrayBuffer());
  // Verify SOI + JFIF APP0 marker (FF D8 FF E0 .. .. 'J' 'F' 'I' 'F' 00)
  if (
    buffer.length > 20
    && buffer[0] === 0xFF && buffer[1] === 0xD8
    && buffer[2] === 0xFF && buffer[3] === 0xE0
    && buffer[6] === 0x4A && buffer[7] === 0x46 && buffer[8] === 0x49 && buffer[9] === 0x46 && buffer[10] === 0x00
  ) {
    buffer[13] = 1; // dots per inch
    buffer[14] = (dpi >> 8) & 0xFF;
    buffer[15] = dpi & 0xFF;
    buffer[16] = (dpi >> 8) & 0xFF;
    buffer[17] = dpi & 0xFF;
    return new Blob([buffer], { type: 'image/jpeg' });
  }
  return blob;
}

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
  if (!sourceFile.value) {
    return;
  }
  const activeFile = sourceFile.value;
  const generation = ++cutoutGeneration;
  isProcessing.value = true;
  statusText.value = t('tools.id-photo-maker.processing');

  const onProgress = (update: { stage: string; percent?: number }) => {
    if (isUnmounted || generation !== cutoutGeneration) {
      return;
    }
    if (update.stage === 'downloading') {
      statusText.value = t('tools.id-photo-maker.downloadingModel', { percent: update.percent ?? 0 });
    }
    else if (update.stage === 'inferring') {
      statusText.value = t('tools.id-photo-maker.inferring');
    }
    else {
      statusText.value = t('tools.id-photo-maker.processing');
    }
  };

  try {
    let resultCanvas: HTMLCanvasElement;
    if (engine.value === 'modnet') {
      resultCanvas = await removeBackgroundWithModnet(activeFile, onProgress);
    }
    else {
      const blob = await removeBackgroundWithImgly(activeFile, onProgress);
      const loaded = await loadImageFromBlob(blob);
      try {
        resultCanvas = createCanvas(loaded.width, loaded.height);
        get2dContext(resultCanvas).drawImage(loaded.img, 0, 0);
      }
      finally {
        loaded.revoke();
      }
    }

    if (isUnmounted || generation !== cutoutGeneration) {
      return;
    }
    cutoutCanvas.value = resultCanvas;
    await nextTick();
    redrawPreview();
    statusText.value = t('tools.id-photo-maker.ready');
  }
  catch (err) {
    if (isUnmounted || generation !== cutoutGeneration) {
      return;
    }
    const msg = err instanceof Error
      ? err.message
      : String(err);
    statusText.value = msg;
    message.error(msg);
  }
  finally {
    if (generation === cutoutGeneration) {
      isProcessing.value = false;
    }
  }
}

function handleFileUpload(file: File): void {
  if (!isSupportedImageFile(file)) {
    message.warning(t('tools.id-photo-maker.processing'));
    return;
  }
  sourceFile.value = file;
  cutoutCanvas.value = null;
  statusText.value = '';
  void generateCutout();
}

async function downloadSingle(): Promise<void> {
  if (!cutoutCanvas.value || !sourceFile.value) {
    return;
  }
  try {
    const preset = activePreset.value;
    const out = createCanvas(preset.width, preset.height);
    renderComposite(out);
    const rawBlob = await canvasToBlob(out, 'image/jpeg', 0.95);
    const blob = await stampJpegDpi(rawBlob, 300);
    downloadBlob(blob, `${getBaseName(sourceFile.value.name)}-id-${preset.key}.jpg`);
  }
  catch (err) {
    message.error(err instanceof Error ? err.message : String(err));
  }
}

async function downloadPrintSheet(): Promise<void> {
  if (!cutoutCanvas.value || !sourceFile.value) {
    return;
  }
  try {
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

    const rawBlob = await canvasToBlob(sheet, 'image/jpeg', 0.95);
    const blob = await stampJpegDpi(rawBlob, 300);
    downloadBlob(blob, `${getBaseName(sourceFile.value.name)}-id-sheet-4x6.jpg`);
  }
  catch (err) {
    message.error(err instanceof Error ? err.message : String(err));
  }
}

function clearAll(): void {
  cutoutGeneration++;
  sourceFile.value = null;
  cutoutCanvas.value = null;
  statusText.value = '';
  isProcessing.value = false;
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
    void generateCutout();
  }
});

onBeforeUnmount(() => {
  isUnmounted = true;
  cutoutGeneration++;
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
              <label for="id-photo-engine" class="mb-1 block text-sm font-medium">
                {{ t('tools.id-photo-maker.modelLabel') }}
              </label>
              <n-select
                v-model:value="engine"
                :input-props="{ id: 'id-photo-engine' }"
                :options="engineOptions"
                :disabled="isProcessing"
              />
            </div>

            <div>
              <label for="id-photo-size" class="mb-1 block text-sm font-medium">
                {{ t('tools.id-photo-maker.sizeLabel') }}
              </label>
              <n-select
                v-model:value="selectedSizeKey"
                :input-props="{ id: 'id-photo-size' }"
                :options="sizeOptions"
              />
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
                  class="preset-chip"
                  :class="{ 'is-active': bgColor.toLowerCase() === preset.color }"
                  :aria-pressed="bgColor.toLowerCase() === preset.color ? 'true' : 'false'"
                  @click="bgColor = preset.color"
                >
                  <span
                    class="inline-block h-3.5 w-3.5 border rounded-full"
                    :style="{ backgroundColor: preset.color, borderColor: palette.border }"
                    aria-hidden="true"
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
              <n-button :loading="isProcessing" @click="generateCutout">
                <template #icon>
                  <n-icon :component="Wand" />
                </template>
                {{ t('tools.id-photo-maker.rerun') }}
              </n-button>
              <n-button type="primary" :disabled="!cutoutCanvas || isProcessing" @click="downloadSingle">
                <template #icon>
                  <n-icon :component="Download" />
                </template>
                {{ t('tools.id-photo-maker.downloadSingle') }}
              </n-button>
              <n-button type="info" secondary :disabled="!cutoutCanvas || isProcessing" @click="downloadPrintSheet">
                <template #icon>
                  <n-icon :component="LayoutGrid" />
                </template>
                {{ t('tools.id-photo-maker.downloadSheet') }}
              </n-button>
              <n-button type="error" secondary @click="clearAll">
                <template #icon>
                  <n-icon :component="Trash" />
                </template>
                {{ t('tools.id-photo-maker.clear') }}
              </n-button>
            </div>
          </div>
        </c-card>
      </n-gi>

      <n-gi span="1 m:6">
        <c-card :title="`${t('tools.id-photo-maker.preview')} (${activePreset.width}×${activePreset.height}px, 300dpi)`">
          <div class="min-h-360px flex flex-col items-center justify-center gap-3 rounded-lg bg-background p-4" aria-live="polite">
            <div v-if="isProcessing" class="flex flex-col items-center gap-2 py-12">
              <n-spin size="large" />
              <span class="text-xs opacity-80">{{ statusText }}</span>
            </div>
            <canvas
              v-show="cutoutCanvas && !isProcessing"
              ref="previewCanvasRef"
              :aria-label="t('tools.id-photo-maker.preview')"
              class="max-h-420px max-w-full rounded shadow-sm"
            />
            <div v-if="!isProcessing && statusText" class="text-xs opacity-80">
              {{ statusText }}
            </div>
          </div>
        </c-card>
      </n-gi>
    </n-grid>
  </div>
</template>

<style scoped>
.preset-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 0.75rem;
  cursor: pointer;
  color: v-bind('palette.text');
  background: v-bind('palette.surface');
  border: 1px solid v-bind('palette.border');
  transition: border-color 150ms ease;
}

.preset-chip.is-active {
  border-color: v-bind('palette.accent');
  font-weight: 700;
}

.preset-chip:focus-visible {
  outline: 2px solid v-bind('palette.accent');
  outline-offset: 2px;
}
</style>
