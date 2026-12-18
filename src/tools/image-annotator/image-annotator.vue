<script setup lang="ts">
import { ArrowBackUp, Download, Refresh, Trash } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
import {
  canvasToBlob,
  createCanvas,
  downloadBlob,
  get2dContext,
  getBaseName,
  loadImageFromBlob,
} from '@/services/image/canvas';

type DrawMode = 'mosaic' | 'pen' | 'rect';

const { t } = useI18n();
const message = useMessage();

const mode = ref<DrawMode>('mosaic');
const mosaicSize = ref(16);
const strokeWidth = ref(6);
const strokeColor = ref('#ff3b30');

const sourceFile = ref<File | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const history = ref<ImageData[]>([]);
const originalSnapshot = ref<ImageData | null>(null);

let dragStart: { x: number; y: number } | null = null;
let strokePreviewBase: ImageData | null = null;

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

async function handleFileUpload(file: File): Promise<void> {
  try {
    const loaded = await loadImageFromBlob(file);
    try {
      sourceFile.value = file;
      await nextTick();
      const canvas = canvasRef.value;
      if (!canvas) {
        return;
      }
      canvas.width = loaded.width;
      canvas.height = loaded.height;
      const ctx = get2dContext(canvas);
      ctx.drawImage(loaded.img, 0, 0);
      originalSnapshot.value = ctx.getImageData(0, 0, canvas.width, canvas.height);
      history.value = [];
    }
    finally {
      loaded.revoke();
    }
  }
  catch (err) {
    message.error(err instanceof Error
      ? err.message
      : 'Failed to load image');
  }
}

function getCanvasPoint(event: PointerEvent): { x: number; y: number } {
  const canvas = canvasRef.value!;
  const rect = canvas.getBoundingClientRect();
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
  const ctx = get2dContext(canvas);
  history.value.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  if (history.value.length > 25) {
    history.value.shift();
  }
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

function onPointerDown(event: PointerEvent): void {
  const canvas = canvasRef.value;
  if (!canvas) {
    return;
  }
  pushSnapshot();
  dragStart = getCanvasPoint(event);
  if (mode.value !== 'pen') {
    strokePreviewBase = get2dContext(canvas).getImageData(0, 0, canvas.width, canvas.height);
  }
  canvas.setPointerCapture(event.pointerId);
}

function onPointerMove(event: PointerEvent): void {
  if (!dragStart || !canvasRef.value) {
    return;
  }
  const canvas = canvasRef.value;
  const ctx = get2dContext(canvas);
  const current = getCanvasPoint(event);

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

  if (!strokePreviewBase) {
    return;
  }
  ctx.putImageData(strokePreviewBase, 0, 0);

  const x = Math.min(dragStart.x, current.x);
  const y = Math.min(dragStart.y, current.y);
  const w = Math.abs(current.x - dragStart.x);
  const h = Math.abs(current.y - dragStart.y);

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

function onPointerUp(event: PointerEvent): void {
  if (!dragStart || !canvasRef.value) {
    return;
  }
  const canvas = canvasRef.value;
  const ctx = get2dContext(canvas);
  const current = getCanvasPoint(event);

  if (mode.value !== 'pen' && strokePreviewBase) {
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
      history.value.pop();
    }
  }

  dragStart = null;
  strokePreviewBase = null;
}

function undo(): void {
  const prev = history.value.pop();
  if (!prev || !canvasRef.value) {
    return;
  }
  get2dContext(canvasRef.value).putImageData(prev, 0, 0);
}

function resetImage(): void {
  if (!originalSnapshot.value || !canvasRef.value) {
    return;
  }
  pushSnapshot();
  get2dContext(canvasRef.value).putImageData(originalSnapshot.value, 0, 0);
}

async function downloadResult(): Promise<void> {
  if (!canvasRef.value || !sourceFile.value) {
    return;
  }
  const blob = await canvasToBlob(canvasRef.value, 'image/png');
  downloadBlob(blob, `${getBaseName(sourceFile.value.name)}-annotated.png`);
}

function clearAll(): void {
  sourceFile.value = null;
  history.value = [];
  originalSnapshot.value = null;
  dragStart = null;
  strokePreviewBase = null;
}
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
            <div class="mb-1 text-sm font-medium">
              {{ t('tools.image-annotator.modeLabel') }}
            </div>
            <n-select v-model:value="mode" :options="modeOptions" />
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
            <c-button :disabled="history.length === 0" @click="undo">
              <template #icon>
                <n-icon :component="ArrowBackUp" />
              </template>
              {{ t('tools.image-annotator.undo') }}
            </c-button>
            <c-button :disabled="!originalSnapshot" @click="resetImage">
              <template #icon>
                <n-icon :component="Refresh" />
              </template>
              {{ t('tools.image-annotator.reset') }}
            </c-button>
            <c-button type="primary" @click="downloadResult">
              <template #icon>
                <n-icon :component="Download" />
              </template>
              {{ t('tools.image-annotator.download') }}
            </c-button>
            <c-button type="error" secondary @click="clearAll">
              <template #icon>
                <n-icon :component="Trash" />
              </template>
              {{ t('tools.image-annotator.clear') }}
            </c-button>
          </div>
        </div>
      </c-card>

      <c-card>
        <div class="mb-2 text-xs opacity-75">
          {{ t('tools.image-annotator.canvasHint') }}
        </div>
        <div class="flex justify-center overflow-auto rounded-lg bg-gray-100/70 p-2 dark:bg-zinc-900/60">
          <canvas
            ref="canvasRef"
            class="max-h-600px max-w-full cursor-crosshair touch-none border border-gray-300 rounded shadow-sm dark:border-zinc-700"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
          />
        </div>
      </c-card>
    </template>
  </div>
</template>
