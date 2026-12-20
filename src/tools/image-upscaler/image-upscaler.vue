<script setup lang="ts">
import { Download, Trash, Wand } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
import ImageCompareSlider from '@/components/ImageCompareSlider.vue';
import { upscaleImage2x } from '@/services/image/ai';
import {
  canvasToBlob,
  downloadBlob,
  formatBytes,
  getBaseName,
  isSupportedImageFile,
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
let upscaleGeneration = 0;
let isUnmounted = false;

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
  upscaleGeneration++;
  if (originalUrl.value) {
    URL.revokeObjectURL(originalUrl.value);
    originalUrl.value = null;
  }
  clearOutputs();
  sourceFile.value = null;
  originalDims.value = null;
  progressPercent.value = 0;
  statusText.value = '';
  isProcessing.value = false;
}

async function handleFileUpload(file: File): Promise<void> {
  if (!isSupportedImageFile(file)) {
    message.warning(t('tools.image-upscaler.decodeError'));
    return;
  }
  clearAll();
  const generation = upscaleGeneration;
  try {
    const loaded = await loadImageFromBlob(file);
    if (isUnmounted || generation !== upscaleGeneration) {
      loaded.revoke();
      return;
    }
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
  const activeFile = sourceFile.value;
  const generation = ++upscaleGeneration;
  isProcessing.value = true;
  progressPercent.value = 0;
  statusText.value = t('tools.image-upscaler.loadingRuntime');
  clearOutputs();

  try {
    const canvas = await upscaleImage2x(activeFile, (update) => {
      if (isUnmounted || generation !== upscaleGeneration) {
        return;
      }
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
    if (isUnmounted || generation !== upscaleGeneration) {
      return;
    }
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
    if (isUnmounted || generation !== upscaleGeneration) {
      return;
    }
    const msg = err instanceof Error
      ? err.message
      : String(err);
    statusText.value = msg;
    message.error(msg);
  }
  finally {
    if (generation === upscaleGeneration) {
      isProcessing.value = false;
    }
  }
}

function downloadResult(): void {
  if (!upscaledBlob.value || !sourceFile.value) {
    return;
  }
  downloadBlob(upscaledBlob.value, `${getBaseName(sourceFile.value.name)}-2x.png`);
}

onBeforeUnmount(() => {
  isUnmounted = true;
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
          <div class="text-xs opacity-80">
            {{ originalDims.width }}×{{ originalDims.height }} ({{ formatBytes(originalDims.size) }})
            <template v-if="upscaledDims">
              → {{ upscaledDims.width }}×{{ upscaledDims.height }} ({{ formatBytes(upscaledDims.size) }})
            </template>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <n-button type="primary" :loading="isProcessing" @click="runUpscale">
            <template #icon>
              <n-icon :component="Wand" />
            </template>
            {{ t('tools.image-upscaler.upscaleBtn') }}
          </n-button>
          <n-button v-if="upscaledBlob" type="success" @click="downloadResult">
            <template #icon>
              <n-icon :component="Download" />
            </template>
            {{ t('tools.image-upscaler.download') }}
          </n-button>
          <n-button type="error" secondary @click="clearAll">
            <template #icon>
              <n-icon :component="Trash" />
            </template>
            {{ t('tools.image-upscaler.clear') }}
          </n-button>
        </div>
      </div>

      <n-alert v-if="isLargeInput" type="warning" class="mt-3">
        {{ t('tools.image-upscaler.largeWarning') }}
      </n-alert>

      <div v-if="isProcessing || statusText" class="mt-3" aria-live="polite">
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
        <ImageCompareSlider
          v-if="upscaledUrl"
          v-model="comparePos"
          :before-src="upscaledUrl"
          :after-src="originalUrl"
          before-label="2× AI"
          after-label="1×"
          :before-alt="t('tools.image-upscaler.title')"
          :after-alt="sourceFile.name"
          :aria-label="t('tools.image-upscaler.title')"
        />

        <img
          v-else
          :src="originalUrl"
          class="mx-auto max-h-420px rounded-lg object-contain"
          :alt="sourceFile.name"
        >
      </div>
    </c-card>
  </div>
</template>
