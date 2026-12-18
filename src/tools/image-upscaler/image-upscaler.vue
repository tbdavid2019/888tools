<script setup lang="ts">
import { ArrowsMaximize, Download, Trash, Wand } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
import { upscaleImage2x } from '@/services/image/ai';
import {
  canvasToBlob,
  downloadBlob,
  formatBytes,
  getBaseName,
  loadImageFromBlob,
} from '@/services/image/canvas';

const { t } = useI18n();
const message = useMessage();

const sourceFile = ref<File | null>(null);
const originalUrl = ref<string | null>(null);
const originalDims = ref<{ width: number; height: number; size: number } | null>(null);
const upscaledUrl = ref<string | null>(null);
const upscaledBlob = ref<Blob | null>(null);
const upscaledDims = ref<{ width: number; height: number; size: number } | null>(null);

const isProcessing = ref(false);
const progressPercent = ref(0);
const statusText = ref('');
const comparePos = ref(50);

const isLargeInput = computed(() =>
  originalDims.value !== null && Math.max(originalDims.value.width, originalDims.value.height) > 1024,
);

function clearOutputs(): void {
  if (upscaledUrl.value) {
    URL.revokeObjectURL(upscaledUrl.value);
    upscaledUrl.value = null;
  }
  upscaledBlob.value = null;
  upscaledDims.value = null;
}

function clearAll(): void {
  if (originalUrl.value) {
    URL.revokeObjectURL(originalUrl.value);
    originalUrl.value = null;
  }
  clearOutputs();
  sourceFile.value = null;
  originalDims.value = null;
  progressPercent.value = 0;
  statusText.value = '';
}

async function handleFileUpload(file: File): Promise<void> {
  clearAll();
  try {
    const loaded = await loadImageFromBlob(file);
    sourceFile.value = file;
    originalUrl.value = loaded.url;
    originalDims.value = {
      width: loaded.width,
      height: loaded.height,
      size: file.size,
    };
  }
  catch (err) {
    message.error(err instanceof Error
      ? err.message
      : t('tools.image-upscaler.decodeError'));
  }
}

async function runUpscale(): Promise<void> {
  if (!sourceFile.value || isProcessing.value) {
    return;
  }
  isProcessing.value = true;
  progressPercent.value = 0;
  statusText.value = t('tools.image-upscaler.loadingRuntime');
  clearOutputs();

  try {
    const canvas = await upscaleImage2x(sourceFile.value, (update) => {
      if (update.stage === 'loading-runtime') {
        statusText.value = t('tools.image-upscaler.loadingRuntime');
      }
      else if (update.stage === 'downloading') {
        progressPercent.value = update.percent ?? 0;
        statusText.value = t('tools.image-upscaler.downloadingModel', {
          percent: update.percent ?? 0,
        });
      }
      else {
        progressPercent.value = 100;
        statusText.value = t('tools.image-upscaler.inferring');
      }
    });

    const blob = await canvasToBlob(canvas, 'image/png');
    upscaledBlob.value = blob;
    upscaledUrl.value = URL.createObjectURL(blob);
    upscaledDims.value = {
      width: canvas.width,
      height: canvas.height,
      size: blob.size,
    };
    statusText.value = t('tools.image-upscaler.completed');
  }
  catch (err) {
    console.error('Upscale failed:', err);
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

function downloadResult(): void {
  if (!upscaledBlob.value || !sourceFile.value) {
    return;
  }
  downloadBlob(upscaledBlob.value, `${getBaseName(sourceFile.value.name)}-2x.png`);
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

onBeforeUnmount(() => {
  clearAll();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <n-alert type="info" :show-icon="false">
      {{ t('tools.image-upscaler.modelInfo') }}
    </n-alert>

    <c-file-upload
      accept="image/*,.png,.jpg,.jpeg,.webp"
      :title="t('tools.image-upscaler.dropTitle')"
      @file-upload="handleFileUpload"
    />

    <c-card v-if="sourceFile && originalDims">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="text-sm">
          <div class="font-medium">
            {{ sourceFile.name }}
          </div>
          <div class="text-xs opacity-75">
            {{ originalDims.width }}×{{ originalDims.height }} ({{ formatBytes(originalDims.size) }})
            <template v-if="upscaledDims">
              → {{ upscaledDims.width }}×{{ upscaledDims.height }} ({{ formatBytes(upscaledDims.size) }})
            </template>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <c-button type="primary" :loading="isProcessing" @click="runUpscale">
            <template #icon>
              <n-icon :component="Wand" />
            </template>
            {{ t('tools.image-upscaler.upscaleBtn') }}
          </c-button>
          <c-button v-if="upscaledBlob" type="success" @click="downloadResult">
            <template #icon>
              <n-icon :component="Download" />
            </template>
            {{ t('tools.image-upscaler.download') }}
          </c-button>
          <c-button type="error" secondary :disabled="isProcessing" @click="clearAll">
            <template #icon>
              <n-icon :component="Trash" />
            </template>
            {{ t('tools.image-upscaler.clear') }}
          </c-button>
        </div>
      </div>

      <n-alert v-if="isLargeInput" type="warning" class="mt-3">
        {{ t('tools.image-upscaler.largeWarning') }}
      </n-alert>

      <div v-if="isProcessing || statusText" class="mt-3">
        <n-progress
          v-if="isProcessing"
          type="line"
          :percentage="progressPercent"
          indicator-placement="inside"
          processing
        />
        <div class="mt-1 text-xs opacity-80">
          {{ statusText }}
        </div>
      </div>

      <div v-if="originalUrl" class="mt-4">
        <div
          v-if="upscaledUrl"
          class="compare-container"
          @mousedown="updateCompareFromClientX($event.clientX, $event.currentTarget)"
          @mousemove="e => { if (e.buttons === 1) updateCompareFromClientX(e.clientX, e.currentTarget); }"
          @touchmove.prevent="e => { if (e.touches[0]) updateCompareFromClientX(e.touches[0].clientX, e.currentTarget); }"
        >
          <img :src="originalUrl" class="compare-img" alt="Original">
          <img
            :src="upscaledUrl"
            class="compare-img compare-overlay"
            :style="{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }"
            alt="Upscaled 2x"
          >
          <div class="slider-handle" :style="{ left: `${comparePos}%` }">
            <div class="slider-button">
              <n-icon :component="ArrowsMaximize" />
            </div>
          </div>
          <span class="compare-badge left">2× AI</span>
          <span class="compare-badge right">1×</span>
        </div>

        <img
          v-else
          :src="originalUrl"
          class="mx-auto max-h-420px border border-gray-200 rounded-lg object-contain dark:border-zinc-700"
          alt="Preview"
        >
      </div>
    </c-card>
  </div>
</template>

<style scoped>
.compare-container {
  position: relative;
  width: 100%;
  max-height: 520px;
  border-radius: 8px;
  overflow: hidden;
  cursor: col-resize;
  user-select: none;
  border: 1px solid var(--n-border-color);
  background: #11182710;
}

.compare-img {
  display: block;
  width: 100%;
  max-height: 520px;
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
