<script setup lang="ts">
import { ArrowBackUp, Download, Refresh, Trash } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
import {
  canvasToBlob,
  createCanvas,
  downloadBlob,
  fitWithinCanvasLimits,
  get2dContext,
  getBaseName,
  isSupportedImageFile,
  loadImageFromBlob,
} from '@/services/image/canvas';
import { isImeComposing } from '@/utils/ime';

type DrawMode = 'mosaic' | 'pen' | 'rect';

const MAX_HISTORY_BYTES = 160 * 1024 * 1024;
const MAX_HISTORY_ITEMS = 12;

const { t } = useI18n();
const message = useMessage();

const mode = ref<DrawMode>('mosaic');
const mosaicSize = ref(16);
const strokeWidth = ref(6);
const strokeColor = ref('#ff3b30');

const sourceFile = ref<File | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
// Keep large ImageData snapshots outside Vue reactivity to prevent memory and proxy overhead.
const historyStack: ImageData[] = [];
const historyCount = ref(0);
const hasOriginal = ref(false);
let originalSnapshot: ImageData | null = null;
let dragStart: { x: number; y: number } | null = null;
let strokePreviewBase: ImageData | null = null;
let pendingPoint: { x: number; y: number } | null = null;
let rafId: number | null = null;
let historyBytes = 0;

const modeOptions = computed(() => [
  {
    label: t('tools.image-annotator.modes.mosaic'),
    value: 'mosaic',
  },
  {
    label: t('tools.image-annotator.modes.pen'),
    value: 'pen',
  },
  {
    label: t('tools.image-annotator.modes.rect'),
    value: 'rect',
  },
]);

function clearHistory(): void {
  historyStack.length = 0;
  historyBytes = 0;
  historyCount.value = 0;
}

async function handleFileUpload(file: File): Promise<void> {
  if (!isSupportedImageFile(file)) {
    message.warning(t('tools.image-annotator.loadError', 'Unsupported image file'));
    return;
  }
  try {
    const loaded = await loadImageFromBlob(file);
    try {
      sourceFile.value = file;
      await nextTick();
      const canvas = canvasRef.value;
      if (!canvas) {
        return;
      }
      const fitted = fitWithinCanvasLimits(loaded.width, loaded.height);
      canvas.width = fitted.width;
      canvas.height = fitted.height;
      const ctx = get2dContext(canvas);
      ctx.drawImage(loaded.img, 0, 0, canvas.width, canvas.height);
      originalSnapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
      hasOriginal.value = true;
      clearHistory();
    }
    finally {
      loaded.revoke();
    }
  }
  catch (err) {
    message.error(err instanceof Error
      ? err.message
      : t('tools.image-annotator.loadError', 'Failed to load image'));
  }
}

function getCanvasPoint(event: PointerEvent): { x: number; y: number } | null {
  const canvas = canvasRef.value;
  if (!canvas) {
    return null;
  }
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  return {
    x: ((event.clientX - rect.left) * canvas.width) / rect.width,
    y: ((event.clientY - rect.top) * canvas.height) / rect.height,
  };
}

function pushSnapshot(): void {
  const canvas = canvasRef.value;
  if (!canvas) {
    return;
  }
  const snap = get2dContext(canvas).getImageData(0, 0, canvas.width, canvas.height);
  historyStack.push(snap);
  historyBytes += snap.data.byteLength;
  while (historyStack.length > MAX_HISTORY_ITEMS || (historyStack.length > 2 && historyBytes > MAX_HISTORY_BYTES)) {
    const dropped = historyStack.shift();
    if (dropped) {
      historyBytes -= dropped.data.byteLength;
    }
  }
  historyCount.value = historyStack.length;
}

function popSnapshot(): ImageData | undefined {
  const prev = historyStack.pop();
  if (prev) {
    historyBytes -= prev.data.byteLength;
  }
  historyCount.value = historyStack.length;
  return prev;
}

function applyMosaic(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, x: number, y: number, w: number, h: number): void {
  const sx = Math.max(0, Math.floor(x));
  const sy = Math.max(0, Math.floor(y));
  const sw = Math.min(canvas.width - sx, Math.ceil(w));
  const sh = Math.min(canvas.height - sy, Math.ceil(h));
  if (sw < 2 || sh < 2) {
    return;
  }

  const block = Math.max(4, mosaicSize.value);
  const small = createCanvas(Math.max(1, Math.round(sw / block)), Math.max(1, Math.round(sh / block)));
  get2dContext(small).drawImage(canvas, sx, sy, sw, sh, 0, 0, small.width, small.height);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, small.width, small.height, sx, sy, sw, sh);
  ctx.restore();
}

function drawPreviewFrame(): void {
  rafId = null;
  if (!dragStart || !pendingPoint || !canvasRef.value || !strokePreviewBase) {
    return;
  }
  const canvas = canvasRef.value;
  const ctx = get2dContext(canvas);
  ctx.putImageData(strokePreviewBase, 0, 0);

  const x = Math.min(dragStart.x, pendingPoint.x);
  const y = Math.min(dragStart.y, pendingPoint.y);
  const w = Math.abs(pendingPoint.x - dragStart.x);
  const h = Math.abs(pendingPoint.y - dragStart.y);

  if (mode.value === 'mosaic') {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(2, canvas.width / 400);
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }
  else if (mode.value === 'rect') {
    ctx.save();
    ctx.strokeStyle = strokeColor.value;
    ctx.lineWidth = Math.max(2, strokeWidth.value * (canvas.width / 800));
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }
}

function onPointerDown(event: PointerEvent): void {
  const canvas = canvasRef.value;
  const pt = getCanvasPoint(event);
  if (!canvas || !pt) {
    return;
  }
  pushSnapshot();
  dragStart = pt;
  pendingPoint = pt;
  if (mode.value !== 'pen') {
    strokePreviewBase = get2dContext(canvas).getImageData(0, 0, canvas.width, canvas.height);
  }
  try {
    canvas.setPointerCapture(event.pointerId);
  }
  catch {
    // Ignore pointer capture errors on synthetic events.
  }
}

function onPointerMove(event: PointerEvent): void {
  if (!dragStart || !canvasRef.value) {
    return;
  }
  const current = getCanvasPoint(event);
  if (!current) {
    return;
  }
  const canvas = canvasRef.value;
  const ctx = get2dContext(canvas);

  if (mode.value === 'pen') {
    ctx.strokeStyle = strokeColor.value;
    ctx.lineWidth = Math.max(1, strokeWidth.value * (canvas.width / 800));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(dragStart.x, dragStart.y);
    ctx.lineTo(current.x, current.y);
    ctx.stroke();
    dragStart = current;
    return;
  }

  pendingPoint = current;
  if (rafId === null) {
    rafId = window.requestAnimationFrame(drawPreviewFrame);
  }
}

function cancelActiveStroke(): void {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (dragStart && canvasRef.value) {
    const prev = popSnapshot();
    if (strokePreviewBase) {
      get2dContext(canvasRef.value).putImageData(strokePreviewBase, 0, 0);
    }
    else if (prev) {
      get2dContext(canvasRef.value).putImageData(prev, 0, 0);
    }
  }
  dragStart = null;
  pendingPoint = null;
  strokePreviewBase = null;
}

function onPointerUp(event: PointerEvent): void {
  if (!dragStart || !canvasRef.value) {
    return;
  }
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  const canvas = canvasRef.value;
  const ctx = get2dContext(canvas);
  const current = getCanvasPoint(event) ?? pendingPoint;

  if (mode.value !== 'pen' && strokePreviewBase && current) {
    ctx.putImageData(strokePreviewBase, 0, 0);
    const x = Math.min(dragStart.x, current.x);
    const y = Math.min(dragStart.y, current.y);
    const w = Math.abs(current.x - dragStart.x);
    const h = Math.abs(current.y - dragStart.y);

    if (w > 4 && h > 4) {
      if (mode.value === 'mosaic') {
        applyMosaic(ctx, canvas, x, y, w, h);
      }
      else if (mode.value === 'rect') {
        ctx.save();
        ctx.strokeStyle = strokeColor.value;
        ctx.lineWidth = Math.max(2, strokeWidth.value * (canvas.width / 800));
        ctx.strokeRect(x, y, w, h);
        ctx.restore();
      }
    }
    else {
      popSnapshot();
    }
  }

  dragStart = null;
  pendingPoint = null;
  strokePreviewBase = null;
}

function undo(): void {
  const prev = popSnapshot();
  if (!prev || !canvasRef.value) {
    return;
  }
  get2dContext(canvasRef.value).putImageData(prev, 0, 0);
}

function resetImage(): void {
  if (!originalSnapshot || !canvasRef.value) {
    return;
  }
  pushSnapshot();
  get2dContext(canvasRef.value).putImageData(originalSnapshot, 0, 0);
}

async function downloadResult(): Promise<void> {
  if (!canvasRef.value || !sourceFile.value) {
    return;
  }
  try {
    const blob = await canvasToBlob(canvasRef.value, 'image/png');
    downloadBlob(blob, `${getBaseName(sourceFile.value.name)}-annotated.png`);
  }
  catch (err) {
    message.error(err instanceof Error
      ? err.message
      : t('tools.image-annotator.loadError', 'Export failed'));
  }
}

function clearAll(): void {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  sourceFile.value = null;
  clearHistory();
  originalSnapshot = null;
  hasOriginal.value = false;
  dragStart = null;
  pendingPoint = null;
  strokePreviewBase = null;
}

function onWindowKeydown(event: KeyboardEvent): void {
  if (!sourceFile.value || historyCount.value === 0) {
    return;
  }
  if (isImeComposing(event)) {
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
    event.preventDefault();
    undo();
  }
}

onMounted(() => {
  window.addEventListener('keydown', onWindowKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onWindowKeydown);
  clearAll();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-file-upload
      accept="image/*,.png,.jpg,.jpeg,.webp"
      :title="t('tools.image-annotator.dropTitle')"
      @file-upload="handleFileUpload"
    />

    <template v-if="sourceFile">
      <c-card>
        <div class="flex flex-wrap items-end gap-4">
          <div class="min-w-180px">
            <label for="annotator-mode" class="mb-1 block text-sm font-medium">
              {{ t('tools.image-annotator.modeLabel') }}
            </label>
            <n-select
              v-model:value="mode"
              :input-props="{ id: 'annotator-mode' }"
              :options="modeOptions"
            />
          </div>

          <div v-if="mode === 'mosaic'" class="w-150px">
            <div class="mb-1 text-sm font-medium">
              {{ t('tools.image-annotator.mosaicSize') }}
            </div>
            <n-input-number v-model:value="mosaicSize" :min="4" :max="64" :step="2" />
          </div>

          <template v-else>
            <div class="w-140px">
              <div class="mb-1 text-sm font-medium">
                {{ t('tools.image-annotator.strokeWidth') }}
              </div>
              <n-input-number v-model:value="strokeWidth" :min="1" :max="40" />
            </div>
            <div class="w-130px">
              <div class="mb-1 text-sm font-medium">
                {{ t('tools.image-annotator.colorLabel') }}
              </div>
              <n-color-picker v-model:value="strokeColor" :modes="['hex']" :show-alpha="false" />
            </div>
          </template>

          <div class="ml-auto flex flex-wrap gap-2">
            <n-button :disabled="historyCount === 0" @click="undo">
              <template #icon>
                <n-icon :component="ArrowBackUp" />
              </template>
              {{ t('tools.image-annotator.undo') }}
            </n-button>
            <n-button :disabled="!hasOriginal" @click="resetImage">
              <template #icon>
                <n-icon :component="Refresh" />
              </template>
              {{ t('tools.image-annotator.reset') }}
            </n-button>
            <n-button type="primary" @click="downloadResult">
              <template #icon>
                <n-icon :component="Download" />
              </template>
              {{ t('tools.image-annotator.download') }}
            </n-button>
            <n-button type="error" secondary @click="clearAll">
              <template #icon>
                <n-icon :component="Trash" />
              </template>
              {{ t('tools.image-annotator.clear') }}
            </n-button>
          </div>
        </div>
      </c-card>

      <c-card>
        <div class="mb-2 text-xs opacity-80">
          {{ t('tools.image-annotator.canvasHint') }}
        </div>
        <div class="flex justify-center overflow-auto rounded-lg bg-background p-2">
          <canvas
            ref="canvasRef"
            :aria-label="t('tools.image-annotator.canvasHint')"
            class="max-h-600px max-w-full cursor-crosshair touch-none rounded shadow-sm"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="cancelActiveStroke"
            @lostpointercapture="cancelActiveStroke"
          />
        </div>
      </c-card>
    </template>
  </div>
</template>
