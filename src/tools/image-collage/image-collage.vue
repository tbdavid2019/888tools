<script setup lang="ts">
import { ArrowDown, ArrowUp, Download, FileZip, LayoutGrid, Scissors, SpacingVertical, Trash } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
import {
  canvasToBlob,
  createCanvas,
  downloadBlob,
  downloadZip,
  drawImageCover,
  get2dContext,
  getBaseName,
  isSupportedImageFile,
  loadImageFromBlob,
} from '@/services/image/canvas';
import { generateRandomId } from '@/utils/random';

interface CollageFileItem {
  id: string;
  name: string;
  file: File;
  url: string;
}

interface SplitCell {
  index: number;
  name: string;
  url: string;
  blob: Blob;
}

const { t } = useI18n();
const message = useMessage();

const activeTab = ref<'collage' | 'stitch' | 'split'>('collage');

// Shared multi-image list for collage & stitch
const multiFiles = ref<CollageFileItem[]>([]);

// Collage options
const collageCols = ref(3);
const collageGap = ref(8);
const collageCellW = ref(600);
const collageRatio = ref<'4:3' | '1:1' | '3:4' | '16:9'>('4:3');
const collageBg = ref('#ffffff');

// Stitch options
const stitchDir = ref<'v' | 'h'>('v');
const stitchGap = ref(0);
const stitchBg = ref('#ffffff');

// Output preview for collage & stitch
const outputUrl = ref<string | null>(null);
const outputBlob = ref<Blob | null>(null);
const outputDims = ref<{ width: number; height: number } | null>(null);
const outputFilename = ref('collage.png');
const isBuilding = ref(false);

// Split (Nine-grid / M x N) state
const splitFile = ref<File | null>(null);
const splitRows = ref(3);
const splitCols = ref(3);
const splitSquareCrop = ref(true);
const splitCells = ref<SplitCell[]>([]);
const isSplitting = ref(false);
const isZipping = ref(false);
let splitGeneration = 0;
let isUnmounted = false;

const ratioOptions = [
  { label: '4:3', value: '4:3' },
  { label: '1:1', value: '1:1' },
  { label: '3:4', value: '3:4' },
  { label: '16:9', value: '16:9' },
];

const directionOptions = computed(() => [
  {
    label: t('tools.image-collage.vertical'),
    value: 'v',
  },
  {
    label: t('tools.image-collage.horizontal'),
    value: 'h',
  },
]);

function clearOutput(): void {
  if (outputUrl.value) {
    URL.revokeObjectURL(outputUrl.value);
    outputUrl.value = null;
  }
  outputBlob.value = null;
  outputDims.value = null;
}

function clearSplitCells(): void {
  for (const cell of splitCells.value) {
    URL.revokeObjectURL(cell.url);
  }
  splitCells.value = [];
}

function handleMultiUpload(files: File[]): void {
  const valid = files.filter(f => isSupportedImageFile(f));
  for (const file of valid) {
    multiFiles.value.push({
      id: generateRandomId(),
      name: file.name,
      file,
      url: URL.createObjectURL(file),
    });
  }
}

function moveMultiItem(index: number, delta: -1 | 1): void {
  const target = index + delta;
  if (target < 0 || target >= multiFiles.value.length) {
    return;
  }
  const [item] = multiFiles.value.splice(index, 1);
  multiFiles.value.splice(target, 0, item);
}

function removeMultiItem(index: number): void {
  const [removed] = multiFiles.value.splice(index, 1);
  URL.revokeObjectURL(removed.url);
}

function clearMultiFiles(): void {
  for (const item of multiFiles.value) {
    URL.revokeObjectURL(item.url);
  }
  multiFiles.value = [];
  clearOutput();
}

function getRatioFactor(): number {
  switch (collageRatio.value) {
    case '1:1':
      return 1;
    case '3:4':
      return 4 / 3;
    case '16:9':
      return 9 / 16;
    case '4:3':
    default:
      return 0.75;
  }
}

async function generateCollage(): Promise<void> {
  if (multiFiles.value.length === 0 || isBuilding.value) {
    return;
  }
  isBuilding.value = true;
  clearOutput();

  const loaded: Awaited<ReturnType<typeof loadImageFromBlob>>[] = [];
  try {
    for (const item of multiFiles.value) {
      loaded.push(await loadImageFromBlob(item.file));
    }

    const cols = Math.max(1, Number(collageCols.value) || 3);
    const gap = Math.max(0, Number(collageGap.value) || 0);
    const cellW = Math.max(100, Number(collageCellW.value) || 600);
    const cellH = Math.round(cellW * getRatioFactor());
    const rows = Math.ceil(loaded.length / cols);

    const rawW = cols * cellW + (cols + 1) * gap;
    const rawH = rows * cellH + (rows + 1) * gap;
    const canvas = createCanvas(rawW, rawH);
    const scaleX = canvas.width / rawW;
    const scaleY = canvas.height / rawH;
    const ctx = get2dContext(canvas);
    ctx.fillStyle = collageBg.value;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    loaded.forEach((item, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = (gap + col * (cellW + gap)) * scaleX;
      const y = (gap + row * (cellH + gap)) * scaleY;
      drawImageCover(ctx, item.img, x, y, cellW * scaleX, cellH * scaleY);
    });

    const blob = await canvasToBlob(canvas, 'image/png');
    if (isUnmounted) {
      return;
    }
    outputBlob.value = blob;
    outputUrl.value = URL.createObjectURL(blob);
    outputDims.value = { width: canvas.width, height: canvas.height };
    outputFilename.value = 'collage.png';
  }
  catch (err) {
    message.error(err instanceof Error
      ? err.message
      : 'Collage generation failed');
  }
  finally {
    loaded.forEach(item => item.revoke());
    isBuilding.value = false;
  }
}

async function generateStitch(): Promise<void> {
  if (multiFiles.value.length === 0 || isBuilding.value) {
    return;
  }
  isBuilding.value = true;
  clearOutput();

  const loaded: Awaited<ReturnType<typeof loadImageFromBlob>>[] = [];
  try {
    for (const item of multiFiles.value) {
      loaded.push(await loadImageFromBlob(item.file));
    }

    const gap = Math.max(0, Number(stitchGap.value) || 0);
    let canvas: HTMLCanvasElement;

    if (stitchDir.value === 'v') {
      const maxW = Math.max(...loaded.map(i => i.width));
      const heights = loaded.map(i => Math.max(1, Math.round((i.height * maxW) / i.width)));
      const totalH = heights.reduce((sum, h) => sum + h, 0) + gap * Math.max(0, loaded.length - 1);
      canvas = createCanvas(maxW, totalH);
      const scale = canvas.height / totalH;
      const drawW = canvas.width;
      const ctx = get2dContext(canvas);
      ctx.fillStyle = stitchBg.value;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      let y = 0;
      loaded.forEach((item, idx) => {
        const h = heights[idx] * scale;
        ctx.drawImage(item.img, 0, y, drawW, h);
        y += h + gap * scale;
      });
    }
    else {
      const maxH = Math.max(...loaded.map(i => i.height));
      const widths = loaded.map(i => Math.max(1, Math.round((i.width * maxH) / i.height)));
      const totalW = widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, loaded.length - 1);
      canvas = createCanvas(totalW, maxH);
      const scale = canvas.width / totalW;
      const drawH = canvas.height;
      const ctx = get2dContext(canvas);
      ctx.fillStyle = stitchBg.value;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      let x = 0;
      loaded.forEach((item, idx) => {
        const w = widths[idx] * scale;
        ctx.drawImage(item.img, x, 0, w, drawH);
        x += w + gap * scale;
      });
    }

    const blob = await canvasToBlob(canvas, 'image/png');
    if (isUnmounted) {
      return;
    }
    outputBlob.value = blob;
    outputUrl.value = URL.createObjectURL(blob);
    outputDims.value = { width: canvas.width, height: canvas.height };
    outputFilename.value = 'stitched.png';
  }
  catch (err) {
    message.error(err instanceof Error
      ? err.message
      : 'Stitch failed');
  }
  finally {
    loaded.forEach(item => item.revoke());
    isBuilding.value = false;
  }
}

async function generateGridSplit(): Promise<void> {
  if (!splitFile.value) {
    return;
  }
  const activeFile = splitFile.value;
  const generation = ++splitGeneration;
  isSplitting.value = true;
  clearSplitCells();

  let loaded: Awaited<ReturnType<typeof loadImageFromBlob>> | null = null;
  try {
    loaded = await loadImageFromBlob(activeFile);
    if (isUnmounted || generation !== splitGeneration) {
      return;
    }
    const rows = Math.max(1, Math.min(6, Number(splitRows.value) || 3));
    const cols = Math.max(1, Math.min(6, Number(splitCols.value) || 3));

    let srcX = 0;
    let srcY = 0;
    let srcW = loaded.width;
    let srcH = loaded.height;

    if (splitSquareCrop.value && rows === cols) {
      const side = Math.min(loaded.width, loaded.height);
      srcX = (loaded.width - side) / 2;
      srcY = (loaded.height - side) / 2;
      srcW = side;
      srcH = side;
    }

    const cellW = Math.max(1, Math.floor(srcW / cols));
    const cellH = Math.max(1, Math.floor(srcH / rows));
    const base = getBaseName(activeFile.name);
    const created: SplitCell[] = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (isUnmounted || generation !== splitGeneration) {
          created.forEach(cell => URL.revokeObjectURL(cell.url));
          return;
        }
        const index = r * cols + c + 1;
        const cellCanvas = createCanvas(cellW, cellH);
        get2dContext(cellCanvas).drawImage(
          loaded.img,
          srcX + c * cellW,
          srcY + r * cellH,
          cellW,
          cellH,
          0,
          0,
          cellW,
          cellH,
        );
        const blob = await canvasToBlob(cellCanvas, 'image/png');
        created.push({
          index,
          name: `${base}-${index}.png`,
          url: URL.createObjectURL(blob),
          blob,
        });
      }
    }
    if (isUnmounted || generation !== splitGeneration) {
      created.forEach(cell => URL.revokeObjectURL(cell.url));
      return;
    }
    splitCells.value = created;
  }
  catch (err) {
    if (!isUnmounted && generation === splitGeneration) {
      message.error(err instanceof Error
        ? err.message
        : 'Grid split failed');
    }
  }
  finally {
    loaded?.revoke();
    if (generation === splitGeneration) {
      isSplitting.value = false;
    }
  }
}

function handleSplitUpload(file: File): void {
  if (!isSupportedImageFile(file)) {
    message.warning('Unsupported image file');
    return;
  }
  splitFile.value = file;
  void generateGridSplit();
}

async function downloadSplitZip(): Promise<void> {
  if (splitCells.value.length === 0) {
    return;
  }
  isZipping.value = true;
  try {
    await downloadZip(
      splitCells.value.map(cell => ({ blob: cell.blob, name: cell.name })),
      'grid-split.zip',
    );
  }
  catch (err) {
    message.error(err instanceof Error ? err.message : 'ZIP export failed');
  }
  finally {
    isZipping.value = false;
  }
}

function downloadSingleOutput(): void {
  if (!outputBlob.value) {
    return;
  }
  downloadBlob(outputBlob.value, outputFilename.value);
}

onBeforeUnmount(() => {
  isUnmounted = true;
  splitGeneration++;
  clearMultiFiles();
  clearSplitCells();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-file-upload
      v-if="activeTab !== 'split'"
      multiple
      accept="image/*,.png,.jpg,.jpeg,.webp"
      :title="t('tools.image-collage.dropMultiple')"
      @files-upload="handleMultiUpload"
    />
    <c-file-upload
      v-else
      accept="image/*,.png,.jpg,.jpeg,.webp"
      :title="t('tools.image-collage.dropSingle')"
      @file-upload="handleSplitUpload"
    />

    <c-card>
      <n-tabs v-model:value="activeTab" type="line" animated>
        <n-tab-pane name="collage">
          <template #tab>
            <div class="flex items-center gap-1.5">
              <n-icon :component="LayoutGrid" />
              <span>{{ t('tools.image-collage.tabs.collage') }}</span>
            </div>
          </template>

          <div class="mt-3 flex flex-col gap-4">
            <div class="grid grid-cols-2 gap-4 md:grid-cols-5">
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.image-collage.columns') }}
                </div>
                <n-input-number v-model:value="collageCols" :min="1" :max="10" />
              </div>
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.image-collage.gapPx') }}
                </div>
                <n-input-number v-model:value="collageGap" :min="0" :max="100" />
              </div>
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.image-collage.cellWidth') }}
                </div>
                <n-input-number v-model:value="collageCellW" :min="100" :max="2000" :step="50" />
              </div>
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.image-collage.cellRatio') }}
                </div>
                <n-select v-model:value="collageRatio" :options="ratioOptions" />
              </div>
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.image-collage.bgColor') }}
                </div>
                <n-color-picker v-model:value="collageBg" :modes="['hex']" :show-alpha="false" />
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <n-button type="primary" :loading="isBuilding" :disabled="multiFiles.length === 0" @click="generateCollage">
                {{ t('tools.image-collage.generateCollage') }}
              </n-button>
              <n-button v-if="multiFiles.length > 0" type="error" secondary @click="clearMultiFiles">
                <template #icon>
                  <n-icon :component="Trash" />
                </template>
                {{ t('tools.image-collage.clear') }}
              </n-button>
            </div>
          </div>
        </n-tab-pane>

        <n-tab-pane name="stitch">
          <template #tab>
            <div class="flex items-center gap-1.5">
              <n-icon :component="SpacingVertical" />
              <span>{{ t('tools.image-collage.tabs.stitch') }}</span>
            </div>
          </template>

          <div class="mt-3 flex flex-col gap-4">
            <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.image-collage.direction') }}
                </div>
                <n-select v-model:value="stitchDir" :options="directionOptions" />
              </div>
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.image-collage.gapPx') }}
                </div>
                <n-input-number v-model:value="stitchGap" :min="0" :max="100" />
              </div>
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.image-collage.bgColor') }}
                </div>
                <n-color-picker v-model:value="stitchBg" :modes="['hex']" :show-alpha="false" />
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <n-button type="primary" :loading="isBuilding" :disabled="multiFiles.length === 0" @click="generateStitch">
                {{ t('tools.image-collage.generateStitch') }}
              </n-button>
              <n-button v-if="multiFiles.length > 0" type="error" secondary @click="clearMultiFiles">
                <template #icon>
                  <n-icon :component="Trash" />
                </template>
                {{ t('tools.image-collage.clear') }}
              </n-button>
            </div>
          </div>
        </n-tab-pane>

        <n-tab-pane name="split">
          <template #tab>
            <div class="flex items-center gap-1.5">
              <n-icon :component="Scissors" />
              <span>{{ t('tools.image-collage.tabs.split') }}</span>
            </div>
          </template>

          <div class="mt-3 flex flex-col gap-4">
            <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.image-collage.rows') }}
                </div>
                <n-input-number v-model:value="splitRows" :min="1" :max="6" />
              </div>
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.image-collage.columns') }}
                </div>
                <n-input-number v-model:value="splitCols" :min="1" :max="6" />
              </div>
              <div class="flex items-end pb-1">
                <n-checkbox v-model:checked="splitSquareCrop">
                  {{ t('tools.image-collage.squareCrop') }}
                </n-checkbox>
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <n-button type="primary" :loading="isSplitting" :disabled="!splitFile" @click="generateGridSplit">
                {{ t('tools.image-collage.generateSplit') }}
              </n-button>
              <n-button v-if="splitCells.length > 0" type="success" :loading="isZipping" @click="downloadSplitZip">
                <template #icon>
                  <n-icon :component="FileZip" />
                </template>
                {{ t('tools.image-collage.downloadZip') }}
              </n-button>
            </div>
          </div>
        </n-tab-pane>
      </n-tabs>
    </c-card>

    <c-card v-if="activeTab !== 'split' && multiFiles.length > 0" :title="t('tools.image-collage.orderTitle', { count: multiFiles.length })">
      <div class="grid grid-cols-2 gap-3 md:grid-cols-5 sm:grid-cols-3">
        <div
          v-for="(item, idx) in multiFiles"
          :key="item.id"
          class="flex flex-col gap-1.5 rounded-lg bg-background p-2"
        >
          <img :src="item.url" class="h-20 w-full rounded object-cover" :alt="item.name">
          <div class="truncate text-xs" :title="item.name">
            #{{ idx + 1 }} {{ item.name }}
          </div>
          <div class="flex items-center justify-between">
            <div class="flex gap-1">
              <n-button
                size="small"
                quaternary
                :disabled="idx === 0"
                :aria-label="`Move up ${item.name}`"
                @click="moveMultiItem(idx, -1)"
              >
                <template #icon>
                  <n-icon :component="ArrowUp" />
                </template>
              </n-button>
              <n-button
                size="small"
                quaternary
                :disabled="idx === multiFiles.length - 1"
                :aria-label="`Move down ${item.name}`"
                @click="moveMultiItem(idx, 1)"
              >
                <template #icon>
                  <n-icon :component="ArrowDown" />
                </template>
              </n-button>
            </div>
            <n-button
              size="small"
              quaternary
              type="error"
              :aria-label="`Remove ${item.name}`"
              @click="removeMultiItem(idx)"
            >
              <template #icon>
                <n-icon :component="Trash" />
              </template>
            </n-button>
          </div>
        </div>
      </div>
    </c-card>

    <c-card v-if="activeTab !== 'split' && outputUrl && outputDims" :title="`${t('tools.image-collage.result')} (${outputDims.width}×${outputDims.height})`">
      <div class="flex flex-col items-center gap-3">
        <img :src="outputUrl" class="max-h-520px rounded-lg object-contain" :alt="outputFilename">
        <n-button type="primary" @click="downloadSingleOutput">
          <template #icon>
            <n-icon :component="Download" />
          </template>
          {{ t('tools.image-collage.download') }}
        </n-button>
      </div>
    </c-card>

    <c-card v-if="activeTab === 'split' && splitCells.length > 0" :title="t('tools.image-collage.splitResults', { count: splitCells.length })">
      <div class="grid grid-cols-2 gap-3 md:grid-cols-4 sm:grid-cols-3">
        <div
          v-for="cell in splitCells"
          :key="cell.index"
          class="flex flex-col items-center gap-2 rounded-lg bg-background p-2"
        >
          <img :src="cell.url" class="w-full rounded object-cover" :alt="cell.name">
          <n-button size="small" secondary type="primary" @click="downloadBlob(cell.blob, cell.name)">
            <template #icon>
              <n-icon :component="Download" />
            </template>
            #{{ cell.index }}
          </n-button>
        </div>
      </div>
    </c-card>
  </div>
</template>
