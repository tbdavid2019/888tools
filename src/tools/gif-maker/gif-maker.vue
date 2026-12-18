<script setup lang="ts">
import { ArrowDown, ArrowUp, Download, Movie, Photo, PlayerPlay, Trash } from '@vicons/tabler';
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
import { encodeCanvasesToGif } from './gif-encoder';

interface FrameImageItem {
  id: string;
  name: string;
  file: File;
  url: string;
  width: number;
  height: number;
}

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

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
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
  for (const file of valid) {
    try {
      const loaded = await loadImageFromBlob(file);
      imageItems.value.push({
        id: generateId(),
        name: file.name,
        file,
        url: loaded.url,
        width: loaded.width,
        height: loaded.height,
      });
    }
    catch (err) {
      console.error(err);
    }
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
  isEncoding.value = true;
  progressPercent.value = 0;
  statusText.value = t('tools.gif-maker.preparingFrames');
  clearGifResult();

  const loadedImages: Awaited<ReturnType<typeof loadImageFromBlob>>[] = [];
  try {
    for (const item of imageItems.value) {
      loadedImages.push(await loadImageFromBlob(item.file));
    }

    const first = loadedImages[0];
    const width = Math.max(64, imageWidth.value);
    const height = Math.max(64, Math.round((width * first.height) / first.width));

    const frames = loadedImages.map((loaded) => {
      const canvas = createCanvas(width, height);
      const ctx = get2dContext(canvas);
      ctx.fillStyle = imageBgColor.value;
      ctx.fillRect(0, 0, width, height);
      drawImageCover(ctx, loaded.img, 0, 0, width, height);
      return canvas;
    });

    const blob = await encodeCanvasesToGif(frames, imageDelayMs.value, (cur, total) => {
      progressPercent.value = Math.round((cur / total) * 100);
      statusText.value = t('tools.gif-maker.encodingFrame', { current: cur, total });
    });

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
    console.error(err);
    message.error(err instanceof Error
      ? err.message
      : 'GIF encoding failed');
  }
  finally {
    loadedImages.forEach(item => item.revoke());
    isEncoding.value = false;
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
}

async function buildGifFromVideo(): Promise<void> {
  if (!videoFile.value || !videoUrl.value || !videoMeta.value) {
    return;
  }
  isEncoding.value = true;
  progressPercent.value = 0;
  statusText.value = t('tools.gif-maker.capturingFrames');
  clearGifResult();

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.src = videoUrl.value;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('Failed to decode video'));
    });

    const maxDuration = Math.max(0.5, videoMeta.value.duration - videoStart.value);
    const clipDur = Math.min(videoDuration.value, maxDuration);
    const count = Math.max(1, Math.round(clipDur * videoFps.value));
    const width = Math.max(64, videoWidth.value);
    const height = Math.max(64, Math.round((width * videoMeta.value.height) / videoMeta.value.width));

    const frames: HTMLCanvasElement[] = [];
    for (let i = 0; i < count; i++) {
      const targetTime = Math.min(videoMeta.value.duration, videoStart.value + i / videoFps.value);
      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked);
        video.currentTime = targetTime;
      });
      const canvas = createCanvas(width, height);
      get2dContext(canvas).drawImage(video, 0, 0, width, height);
      frames.push(canvas);

      progressPercent.value = Math.round(((i + 1) / count) * 50);
      statusText.value = t('tools.gif-maker.capturingFrame', { current: i + 1, total: count });
    }

    const blob = await encodeCanvasesToGif(frames, Math.round(1000 / videoFps.value), (cur, total) => {
      progressPercent.value = 50 + Math.round((cur / total) * 50);
      statusText.value = t('tools.gif-maker.encodingFrame', { current: cur, total });
    });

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
    console.error(err);
    message.error(err instanceof Error
      ? err.message
      : 'Video to GIF conversion failed');
  }
  finally {
    isEncoding.value = false;
  }
}

function downloadGif(): void {
  if (!gifBlob.value || !gifMeta.value) {
    return;
  }
  downloadBlob(gifBlob.value, gifMeta.value.filename);
}

onBeforeUnmount(() => {
  clearImages();
  clearVideo();
  clearGifResult();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-card>
      <n-tabs v-model:value="activeTab" type="line" animated>
        <n-tab-pane name="images" :tab="t('tools.gif-maker.tabs.images')">
          <template #tab>
            <div class="flex items-center gap-1.5">
              <n-icon :component="Photo" />
              <span>{{ t('tools.gif-maker.tabs.images') }}</span>
            </div>
          </template>
          <div class="mt-3 flex flex-col gap-4">
            <c-file-upload
              multiple
              accept="image/*,.png,.jpg,.jpeg,.webp,.gif"
              :title="t('tools.gif-maker.dropImages')"
              @files-upload="handleImagesUpload"
            />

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
              <div class="text-xs opacity-75">
                {{ t('tools.gif-maker.frameOrderHint', { count: imageItems.length }) }}
              </div>
              <div class="grid grid-cols-2 gap-3 md:grid-cols-6 sm:grid-cols-4">
                <div
                  v-for="(item, idx) in imageItems"
                  :key="item.id"
                  class="flex flex-col gap-1.5 border border-gray-200 rounded-lg p-2 dark:border-zinc-700"
                >
                  <img :src="item.url" class="h-20 w-full rounded object-cover" :alt="item.name">
                  <div class="truncate text-xs" :title="item.name">
                    #{{ idx + 1 }} {{ item.name }}
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="flex gap-1">
                      <n-button size="tiny" quaternary :disabled="idx === 0" @click="moveImage(idx, -1)">
                        <template #icon>
                          <n-icon :component="ArrowUp" />
                        </template>
                      </n-button>
                      <n-button size="tiny" quaternary :disabled="idx === imageItems.length - 1" @click="moveImage(idx, 1)">
                        <template #icon>
                          <n-icon :component="ArrowDown" />
                        </template>
                      </n-button>
                    </div>
                    <n-button size="tiny" quaternary type="error" @click="removeImage(idx)">
                      <template #icon>
                        <n-icon :component="Trash" />
                      </template>
                    </n-button>
                  </div>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <c-button type="primary" :loading="isEncoding" :disabled="imageItems.length < 2" @click="buildGifFromImages">
                <template #icon>
                  <n-icon :component="PlayerPlay" />
                </template>
                {{ t('tools.gif-maker.createGif') }}
              </c-button>
              <c-button v-if="imageItems.length > 0" type="error" secondary :disabled="isEncoding" @click="clearImages">
                <template #icon>
                  <n-icon :component="Trash" />
                </template>
                {{ t('tools.gif-maker.clear') }}
              </c-button>
            </div>
          </div>
        </n-tab-pane>

        <n-tab-pane name="video" :tab="t('tools.gif-maker.tabs.video')">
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

            <c-file-upload
              accept="video/*"
              :title="t('tools.gif-maker.dropVideo')"
              @file-upload="handleVideoUpload"
            />

            <div v-if="videoFile && videoMeta" class="flex flex-col gap-4">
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
                <c-button type="primary" :loading="isEncoding" @click="buildGifFromVideo">
                  <template #icon>
                    <n-icon :component="PlayerPlay" />
                  </template>
                  {{ t('tools.gif-maker.convertVideo') }}
                </c-button>
                <c-button type="error" secondary :disabled="isEncoding" @click="clearVideo">
                  <template #icon>
                    <n-icon :component="Trash" />
                  </template>
                  {{ t('tools.gif-maker.clear') }}
                </c-button>
              </div>
            </div>
          </div>
        </n-tab-pane>
      </n-tabs>
    </c-card>

    <c-card v-if="isEncoding || gifUrl">
      <div v-if="isEncoding" class="flex flex-col gap-2">
        <n-progress type="line" :percentage="progressPercent" indicator-placement="inside" processing />
        <div class="text-xs opacity-80">
          {{ statusText }}
        </div>
      </div>

      <div v-if="gifUrl && gifMeta" class="flex flex-col items-center gap-3">
        <img :src="gifUrl" class="max-h-420px border border-gray-200 rounded-lg dark:border-zinc-700" alt="Generated GIF">
        <div class="text-xs opacity-80">
          {{ gifMeta.width }}×{{ gifMeta.height }} · {{ gifMeta.frames }} {{ t('tools.gif-maker.framesLabel') }} · {{ formatBytes(gifMeta.size) }}
        </div>
        <c-button type="primary" @click="downloadGif">
          <template #icon>
            <n-icon :component="Download" />
          </template>
          {{ t('tools.gif-maker.downloadGif') }}
        </c-button>
      </div>
    </c-card>
  </div>
</template>
