<script setup lang="ts">
import { ArrowDown, ArrowUp, Download, Movie, Photo, PlayerPlay, Trash, X } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
import {
  createCanvas,
  downloadBlob,
  drawImageCover,
  formatBytes,
  get2dContext,
  getBaseName,
  isSupportedImageFile,
  loadImageFromBlob,
} from '@/services/image/canvas';
import { generateRandomId } from '@/utils/random';
import { encodeCanvasesToGif } from './gif-encoder';

interface FrameImageItem {
  id: string;
  name: string;
  file: File;
  url: string;
  width: number;
  height: number;
}

const MAX_GIF_FRAMES = 300;
const SEEK_TIMEOUT_MS = 5000;

const { t } = useI18n();
const message = useMessage();

const activeTab = ref<'images' | 'video'>('images');

// Images -> GIF state
const imageItems = ref<FrameImageItem[]>([]);
const imageDelayMs = ref(200);
const imageWidth = ref(480);
const imageBgColor = ref('#ffffff');

// Video -> GIF state
const videoFile = ref<File | null>(null);
const videoUrl = ref<string | null>(null);
const videoMeta = ref<{ width: number; height: number; duration: number } | null>(null);
const videoStart = ref(0);
const videoDuration = ref(3);
const videoFps = ref(10);
const videoWidth = ref(400);

// Output state
const isEncoding = ref(false);
const progressPercent = ref(0);
const statusText = ref('');
const gifUrl = ref<string | null>(null);
const gifBlob = ref<Blob | null>(null);
const gifMeta = ref<{ width: number; height: number; frames: number; size: number; filename: string } | null>(null);
let activeAbortController: AbortController | null = null;
let isUnmounted = false;

function cancelEncoding(): void {
  activeAbortController?.abort();
}

function clearGifResult(): void {
  if (gifUrl.value) {
    URL.revokeObjectURL(gifUrl.value);
    gifUrl.value = null;
  }
  gifBlob.value = null;
  gifMeta.value = null;
}

async function handleImagesUpload(files: File[]): Promise<void> {
  const valid = files.filter(f => isSupportedImageFile(f));
  let failedCount = 0;
  for (const file of valid) {
    try {
      const loaded = await loadImageFromBlob(file);
      if (isUnmounted) {
        loaded.revoke();
        return;
      }
      imageItems.value.push({
        id: generateRandomId(),
        name: file.name,
        file,
        url: loaded.url,
        width: loaded.width,
        height: loaded.height,
      });
    }
    catch {
      failedCount++;
    }
  }
  if (failedCount > 0) {
    message.warning(`${failedCount} image(s) failed to load`);
  }
}

function moveImage(index: number, delta: -1 | 1): void {
  const target = index + delta;
  if (target < 0 || target >= imageItems.value.length) {
    return;
  }
  const [item] = imageItems.value.splice(index, 1);
  imageItems.value.splice(target, 0, item);
}

function removeImage(index: number): void {
  const [removed] = imageItems.value.splice(index, 1);
  URL.revokeObjectURL(removed.url);
}

function clearImages(): void {
  for (const item of imageItems.value) {
    URL.revokeObjectURL(item.url);
  }
  imageItems.value = [];
}

async function buildGifFromImages(): Promise<void> {
  if (imageItems.value.length < 2) {
    message.warning(t('tools.gif-maker.needTwoImages'));
    return;
  }
  const abortController = new AbortController();
  activeAbortController = abortController;
  isEncoding.value = true;
  progressPercent.value = 0;
  statusText.value = t('tools.gif-maker.preparingFrames');
  clearGifResult();

  const loadedImages: Awaited<ReturnType<typeof loadImageFromBlob>>[] = [];
  try {
    for (const item of imageItems.value) {
      if (abortController.signal.aborted) {
        return;
      }
      loadedImages.push(await loadImageFromBlob(item.file));
    }

    const first = loadedImages[0];
    const width = Math.max(64, Number(imageWidth.value) || 480);
    const height = Math.max(64, Math.round((width * first.height) / first.width));
    const delayMs = Math.max(20, Number(imageDelayMs.value) || 200);

    const frames = loadedImages.map((loaded) => {
      const canvas = createCanvas(width, height);
      const ctx = get2dContext(canvas);
      ctx.fillStyle = imageBgColor.value;
      ctx.fillRect(0, 0, width, height);
      drawImageCover(ctx, loaded.img, 0, 0, width, height);
      return canvas;
    });

    const blob = await encodeCanvasesToGif(frames, {
      delayMs,
      signal: abortController.signal,
      releaseFrames: true,
      onProgress: (cur, total) => {
        progressPercent.value = Math.round((cur / total) * 100);
        statusText.value = t('tools.gif-maker.encodingFrame', { current: cur, total });
      },
    });

    if (isUnmounted || abortController.signal.aborted) {
      return;
    }
    gifBlob.value = blob;
    gifUrl.value = URL.createObjectURL(blob);
    gifMeta.value = {
      width,
      height,
      frames: frames.length,
      size: blob.size,
      filename: 'animation.gif',
    };
    statusText.value = t('tools.gif-maker.completed');
  }
  catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return;
    }
    message.error(err instanceof Error
      ? err.message
      : 'GIF encoding failed');
  }
  finally {
    loadedImages.forEach(item => item.revoke());
    if (activeAbortController === abortController) {
      activeAbortController = null;
      isEncoding.value = false;
    }
  }
}

function clearVideo(): void {
  if (videoUrl.value) {
    URL.revokeObjectURL(videoUrl.value);
    videoUrl.value = null;
  }
  videoFile.value = null;
  videoMeta.value = null;
}

async function handleVideoUpload(file: File): Promise<void> {
  clearVideo();
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Failed to load video metadata'));
    });
    if (isUnmounted) {
      URL.revokeObjectURL(url);
      return;
    }
    videoFile.value = file;
    videoUrl.value = url;
    videoMeta.value = {
      width: video.videoWidth || 640,
      height: video.videoHeight || 360,
      duration: Number.isFinite(video.duration)
        ? video.duration
        : 10,
    };
    videoStart.value = 0;
    videoDuration.value = Math.min(3, Math.max(0.5, Number(videoMeta.value.duration.toFixed(1))));
  }
  catch (err) {
    URL.revokeObjectURL(url);
    message.error(err instanceof Error
      ? err.message
      : 'Invalid video file');
  }
  finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}

function seekVideoFrame(video: HTMLVideoElement, targetTime: number, signal: AbortSignal): Promise<void> {
  if (Math.abs(video.currentTime - targetTime) < 0.001) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('Timed out while seeking video frame'));
    }, SEEK_TIMEOUT_MS);

    const onSeeked = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('Failed to seek video frame'));
    };
    const onAbort = () => {
      cleanup();
      reject(new DOMException('GIF encoding cancelled', 'AbortError'));
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      signal.removeEventListener('abort', onAbort);
    };

    video.addEventListener('seeked', onSeeked, { once: true });
    video.addEventListener('error', onError, { once: true });
    signal.addEventListener('abort', onAbort, { once: true });
    video.currentTime = targetTime;
  });
}

async function buildGifFromVideo(): Promise<void> {
  if (!videoFile.value || !videoUrl.value || !videoMeta.value) {
    return;
  }
  const abortController = new AbortController();
  activeAbortController = abortController;
  isEncoding.value = true;
  progressPercent.value = 0;
  statusText.value = t('tools.gif-maker.capturingFrames');
  clearGifResult();

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.src = videoUrl.value;

  const frames: HTMLCanvasElement[] = [];
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('Failed to decode video'));
    });

    const safeStart = Math.max(0, Number(videoStart.value) || 0);
    const safeFps = Math.max(1, Math.min(30, Number(videoFps.value) || 10));
    const maxDuration = Math.max(0.5, videoMeta.value.duration - safeStart);
    const clipDur = Math.min(Math.max(0.5, Number(videoDuration.value) || 3), maxDuration);
    const count = Math.min(MAX_GIF_FRAMES, Math.max(1, Math.round(clipDur * safeFps)));
    const width = Math.max(64, Math.min(1200, Number(videoWidth.value) || 400));
    const height = Math.max(64, Math.round((width * videoMeta.value.height) / videoMeta.value.width));

    for (let i = 0; i < count; i++) {
      if (abortController.signal.aborted) {
        return;
      }
      const targetTime = Math.min(videoMeta.value.duration, safeStart + i / safeFps);
      await seekVideoFrame(video, targetTime, abortController.signal);
      const canvas = createCanvas(width, height);
      get2dContext(canvas).drawImage(video, 0, 0, width, height);
      frames.push(canvas);

      progressPercent.value = Math.round(((i + 1) / count) * 50);
      statusText.value = t('tools.gif-maker.capturingFrame', { current: i + 1, total: count });
    }

    const blob = await encodeCanvasesToGif(frames, {
      delayMs: Math.round(1000 / safeFps),
      signal: abortController.signal,
      releaseFrames: true,
      onProgress: (cur, total) => {
        progressPercent.value = 50 + Math.round((cur / total) * 50);
        statusText.value = t('tools.gif-maker.encodingFrame', { current: cur, total });
      },
    });

    if (isUnmounted || abortController.signal.aborted) {
      return;
    }
    gifBlob.value = blob;
    gifUrl.value = URL.createObjectURL(blob);
    gifMeta.value = {
      width,
      height,
      frames: count,
      size: blob.size,
      filename: `${getBaseName(videoFile.value.name)}.gif`,
    };
    statusText.value = t('tools.gif-maker.completed');
  }
  catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return;
    }
    message.error(err instanceof Error
      ? err.message
      : 'Video to GIF conversion failed');
  }
  finally {
    for (const frame of frames) {
      frame.width = 0;
      frame.height = 0;
    }
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (activeAbortController === abortController) {
      activeAbortController = null;
      isEncoding.value = false;
    }
  }
}

function downloadGif(): void {
  if (!gifBlob.value || !gifMeta.value) {
    return;
  }
  downloadBlob(gifBlob.value, gifMeta.value.filename);
}

onBeforeUnmount(() => {
  isUnmounted = true;
  cancelEncoding();
  clearImages();
  clearVideo();
  clearGifResult();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-file-upload
      v-if="activeTab === 'images'"
      multiple
      accept="image/*,.png,.jpg,.jpeg,.webp,.gif"
      :title="t('tools.gif-maker.dropImages')"
      @files-upload="handleImagesUpload"
    />
    <c-file-upload
      v-else
      accept="video/*"
      :title="t('tools.gif-maker.dropVideo')"
      @file-upload="handleVideoUpload"
    />

    <c-card>
      <n-tabs v-model:value="activeTab" type="line" animated>
        <n-tab-pane name="images">
          <template #tab>
            <div class="flex items-center gap-1.5">
              <n-icon :component="Photo" />
              <span>{{ t('tools.gif-maker.tabs.images') }}</span>
            </div>
          </template>
          <div class="mt-3 flex flex-col gap-4">
            <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.gif-maker.delayMs') }}
                </div>
                <n-input-number v-model:value="imageDelayMs" :min="20" :max="5000" :step="20" />
              </div>
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.gif-maker.widthPx') }}
                </div>
                <n-input-number v-model:value="imageWidth" :min="64" :max="1600" :step="16" />
              </div>
              <div>
                <div class="mb-1 text-sm">
                  {{ t('tools.gif-maker.bgColor') }}
                </div>
                <n-color-picker v-model:value="imageBgColor" :modes="['hex']" :show-alpha="false" />
              </div>
            </div>

            <div v-if="imageItems.length > 0" class="flex flex-col gap-2">
              <div class="text-xs opacity-80">
                {{ t('tools.gif-maker.frameOrderHint', { count: imageItems.length }) }}
              </div>
              <div class="grid grid-cols-2 gap-3 md:grid-cols-5 sm:grid-cols-3">
                <div
                  v-for="(item, idx) in imageItems"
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
                        @click="moveImage(idx, -1)"
                      >
                        <template #icon>
                          <n-icon :component="ArrowUp" />
                        </template>
                      </n-button>
                      <n-button
                        size="small"
                        quaternary
                        :disabled="idx === imageItems.length - 1"
                        :aria-label="`Move down ${item.name}`"
                        @click="moveImage(idx, 1)"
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
                      @click="removeImage(idx)"
                    >
                      <template #icon>
                        <n-icon :component="Trash" />
                      </template>
                    </n-button>
                  </div>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <n-button type="primary" :loading="isEncoding" :disabled="imageItems.length < 2" @click="buildGifFromImages">
                <template #icon>
                  <n-icon :component="PlayerPlay" />
                </template>
                {{ t('tools.gif-maker.createGif') }}
              </n-button>
              <n-button v-if="isEncoding" secondary @click="cancelEncoding">
                <template #icon>
                  <n-icon :component="X" />
                </template>
                Cancel
              </n-button>
              <n-button v-if="imageItems.length > 0" type="error" secondary :disabled="isEncoding" @click="clearImages">
                <template #icon>
                  <n-icon :component="Trash" />
                </template>
                {{ t('tools.gif-maker.clear') }}
              </n-button>
            </div>
          </div>
        </n-tab-pane>

        <n-tab-pane name="video">
          <template #tab>
            <div class="flex items-center gap-1.5">
              <n-icon :component="Movie" />
              <span>{{ t('tools.gif-maker.tabs.video') }}</span>
            </div>
          </template>
          <div class="mt-3 flex flex-col gap-4">
            <n-alert type="info" :show-icon="false">
              {{ t('tools.gif-maker.videoHint') }}
            </n-alert>

            <div v-if="videoFile && videoMeta && videoUrl" class="flex flex-col gap-4">
              <video
                :src="videoUrl"
                controls
                muted
                playsinline
                class="mx-auto max-h-280px max-w-full rounded-lg bg-black"
              />
              <div class="text-sm font-medium">
                {{ videoFile.name }} ({{ videoMeta.width }}×{{ videoMeta.height }}, {{ videoMeta.duration.toFixed(1) }}s)
              </div>

              <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div>
                  <div class="mb-1 text-sm">
                    {{ t('tools.gif-maker.startSec') }}
                  </div>
                  <n-input-number v-model:value="videoStart" :min="0" :max="Math.max(0, videoMeta.duration - 0.5)" :step="0.5" />
                </div>
                <div>
                  <div class="mb-1 text-sm">
                    {{ t('tools.gif-maker.durationSec') }}
                  </div>
                  <n-input-number v-model:value="videoDuration" :min="0.5" :max="30" :step="0.5" />
                </div>
                <div>
                  <div class="mb-1 text-sm">
                    FPS
                  </div>
                  <n-input-number v-model:value="videoFps" :min="1" :max="30" :step="1" />
                </div>
                <div>
                  <div class="mb-1 text-sm">
                    {{ t('tools.gif-maker.widthPx') }}
                  </div>
                  <n-input-number v-model:value="videoWidth" :min="64" :max="1200" :step="16" />
                </div>
              </div>

              <div class="flex flex-wrap gap-2">
                <n-button type="primary" :loading="isEncoding" @click="buildGifFromVideo">
                  <template #icon>
                    <n-icon :component="PlayerPlay" />
                  </template>
                  {{ t('tools.gif-maker.convertVideo') }}
                </n-button>
                <n-button v-if="isEncoding" secondary @click="cancelEncoding">
                  <template #icon>
                    <n-icon :component="X" />
                  </template>
                  Cancel
                </n-button>
                <n-button type="error" secondary :disabled="isEncoding" @click="clearVideo">
                  <template #icon>
                    <n-icon :component="Trash" />
                  </template>
                  {{ t('tools.gif-maker.clear') }}
                </n-button>
              </div>
            </div>
          </div>
        </n-tab-pane>
      </n-tabs>
    </c-card>

    <c-card v-if="isEncoding || gifUrl">
      <div v-if="isEncoding" class="flex flex-col gap-2" aria-live="polite">
        <n-progress type="line" :percentage="progressPercent" indicator-placement="inside" processing />
        <div class="text-xs opacity-80">
          {{ statusText }}
        </div>
      </div>

      <div v-if="gifUrl && gifMeta" class="flex flex-col items-center gap-3">
        <img :src="gifUrl" class="max-h-420px rounded-lg" :alt="gifMeta.filename">
        <div class="text-xs opacity-80">
          {{ gifMeta.width }}×{{ gifMeta.height }} · {{ gifMeta.frames }} {{ t('tools.gif-maker.framesLabel') }} · {{ formatBytes(gifMeta.size) }}
        </div>
        <n-button type="primary" @click="downloadGif">
          <template #icon>
            <n-icon :component="Download" />
          </template>
          {{ t('tools.gif-maker.downloadGif') }}
        </n-button>
      </div>
    </c-card>
  </div>
</template>
