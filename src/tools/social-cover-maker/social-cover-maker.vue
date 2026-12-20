<script setup lang="ts">
import { Download, Trash } from '@vicons/tabler';
import { useMessage } from 'naive-ui';
import {
  canvasToBlob,
  createCanvas,
  downloadBlob,
  drawImageCover,
  get2dContext,
  isSupportedImageFile,
  loadImageFromBlob,
} from '@/services/image/canvas';

interface CoverPreset {
  key: string;
  width: number;
  height: number;
}

const COVER_PRESETS: CoverPreset[] = [
  { key: '3:4', width: 1080, height: 1440 },
  { key: '1:1', width: 1080, height: 1080 },
  { key: '16:9', width: 1920, height: 1080 },
];

const { t } = useI18n();
const message = useMessage();

const COVER_FONT_STACK = '\'Gen Jyuu Gothic\', \'Noto Sans TC\', \'PingFang TC\', \'Microsoft JhengHei\', sans-serif';
const sizeKey = ref('3:4');
const titleText = ref(t('tools.social-cover-maker.defaultTitle', 'Title goes here'));
const subtitleText = ref(t('tools.social-cover-maker.defaultSubtitle', 'Subtitle text'));
const textColor = ref('#ffffff');
const bgColor = ref('#17324D');
const dimPercent = ref(35);
let isUnmounted = false;

const bgImageFile = ref<File | null>(null);
const loadedBg = ref<Awaited<ReturnType<typeof loadImageFromBlob>> | null>(null);
const previewCanvasRef = ref<HTMLCanvasElement | null>(null);

const sizeOptions = computed(() =>
  COVER_PRESETS.map(p => ({
    label: `${t(`tools.social-cover-maker.sizes.${p.key}`)} (${p.width}×${p.height})`,
    value: p.key,
  })),
);

const activePreset = computed(() =>
  COVER_PRESETS.find(p => p.key === sizeKey.value) ?? COVER_PRESETS[0],
);

function wrapText(
  ctx: CanvasRenderingContext2D,
  txt: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  font: string,
  lineHeight: number,
): number {
  ctx.font = font;
  const paragraphs = txt.split('\n');
  let y = startY;

  for (const para of paragraphs) {
    const chars = [...para];
    let line = '';
    for (const ch of chars) {
      if (ctx.measureText(line + ch).width > maxWidth && line) {
        ctx.fillText(line, centerX, y);
        y += lineHeight;
        line = ch;
      }
      else {
        line += ch;
      }
    }
    if (line) {
      ctx.fillText(line, centerX, y);
      y += lineHeight;
    }
  }
  return y;
}

function renderCover(canvas: HTMLCanvasElement): void {
  const { width, height } = activePreset.value;
  canvas.width = width;
  canvas.height = height;
  const ctx = get2dContext(canvas);

  if (loadedBg.value) {
    drawImageCover(ctx, loadedBg.value.img, 0, 0, width, height);
  }
  else {
    ctx.fillStyle = bgColor.value;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.fillStyle = `rgba(0, 0, 0, ${dimPercent.value / 100})`;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = textColor.value;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 18;

  const titleFontSize = Math.round(width * 0.088);
  const titleLineHeight = Math.round(titleFontSize * 1.24);
  const subFontSize = Math.round(width * 0.041);
  const subLineHeight = Math.round(subFontSize * 1.32);

  const endY = wrapText(
    ctx,
    titleText.value,
    width / 2,
    height * 0.42,
    width - 160,
    `700 ${titleFontSize}px ${COVER_FONT_STACK}`,
    titleLineHeight,
  );

  if (subtitleText.value.trim()) {
    wrapText(
      ctx,
      subtitleText.value,
      width / 2,
      endY + Math.round(titleFontSize * 0.45),
      width - 180,
      `400 ${subFontSize}px ${COVER_FONT_STACK}`,
      subLineHeight,
    );
  }
}

function redrawPreview(): void {
  if (!previewCanvasRef.value) {
    return;
  }
  renderCover(previewCanvasRef.value);
}

async function handleFileUpload(file: File): Promise<void> {
  if (!isSupportedImageFile(file)) {
    message.warning(t('tools.social-cover-maker.loadError', 'Unsupported image file'));
    return;
  }
  if (loadedBg.value) {
    loadedBg.value.revoke();
    loadedBg.value = null;
  }
  try {
    const loaded = await loadImageFromBlob(file);
    if (isUnmounted) {
      loaded.revoke();
      return;
    }
    loadedBg.value = loaded;
    bgImageFile.value = file;
    redrawPreview();
  }
  catch (err) {
    message.error(err instanceof Error
      ? err.message
      : t('tools.social-cover-maker.loadError', 'Failed to load background image'));
  }
}

function clearBackgroundImage(): void {
  if (loadedBg.value) {
    loadedBg.value.revoke();
    loadedBg.value = null;
  }
  bgImageFile.value = null;
  redrawPreview();
}

async function downloadCover(): Promise<void> {
  try {
    const { width, height } = activePreset.value;
    const out = createCanvas(width, height);
    renderCover(out);
    const blob = await canvasToBlob(out, 'image/png');
    downloadBlob(blob, `cover-${width}x${height}.png`);
  }
  catch (err) {
    message.error(err instanceof Error ? err.message : t('tools.social-cover-maker.loadError', 'Export failed'));
  }
}

watch([
  sizeKey,
  titleText,
  subtitleText,
  textColor,
  bgColor,
  dimPercent,
], () => {
  redrawPreview();
});

onMounted(() => {
  redrawPreview();
});

onBeforeUnmount(() => {
  isUnmounted = true;
  if (loadedBg.value) {
    loadedBg.value.revoke();
  }
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <c-file-upload
      accept="image/*,.png,.jpg,.jpeg,.webp"
      :title="t('tools.social-cover-maker.dropTitle')"
      @file-upload="handleFileUpload"
    />

    <n-grid x-gap="16" y-gap="16" cols="1 m:12" responsive="screen">
      <n-gi span="1 m:6">
        <c-card :title="t('tools.social-cover-maker.settings')">
          <div class="flex flex-col gap-4">
            <div>
              <div class="mb-1 text-sm font-medium">
                {{ t('tools.social-cover-maker.sizeLabel') }}
              </div>
              <n-select v-model:value="sizeKey" :options="sizeOptions" />
            </div>

            <div>
              <div class="mb-1 text-sm font-medium">
                {{ t('tools.social-cover-maker.titleLabel') }}
              </div>
              <c-input-text v-model:value="titleText" multiline :rows="2" />
            </div>

            <div>
              <div class="mb-1 text-sm font-medium">
                {{ t('tools.social-cover-maker.subtitleLabel') }}
              </div>
              <c-input-text v-model:value="subtitleText" multiline :rows="2" />
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <div class="mb-1 text-sm font-medium">
                  {{ t('tools.social-cover-maker.textColor') }}
                </div>
                <n-color-picker v-model:value="textColor" :modes="['hex']" :show-alpha="false" />
              </div>
              <div>
                <div class="mb-1 text-sm font-medium">
                  {{ t('tools.social-cover-maker.fallbackBgColor') }}
                </div>
                <n-color-picker v-model:value="bgColor" :modes="['hex']" :show-alpha="false" />
              </div>
            </div>

            <div>
              <div class="mb-1 flex justify-between text-sm font-medium">
                <span>{{ t('tools.social-cover-maker.dimLabel') }}</span>
                <span class="font-mono">{{ dimPercent }}%</span>
              </div>
              <n-slider v-model:value="dimPercent" :min="0" :max="90" />
            </div>

            <div class="flex flex-wrap gap-2">
              <n-button type="primary" class="flex-1" @click="downloadCover">
                <template #icon>
                  <n-icon :component="Download" />
                </template>
                {{ t('tools.social-cover-maker.download') }}
              </n-button>
              <n-button v-if="bgImageFile" type="error" secondary @click="clearBackgroundImage">
                <template #icon>
                  <n-icon :component="Trash" />
                </template>
                {{ t('tools.social-cover-maker.clearBg') }}
              </n-button>
            </div>
          </div>
        </c-card>
      </n-gi>

      <n-gi span="1 m:6">
        <c-card :title="`${t('tools.social-cover-maker.preview')} (${activePreset.width}×${activePreset.height})`">
          <div class="min-h-420px flex items-center justify-center rounded-lg bg-background p-4">
            <canvas
              ref="previewCanvasRef"
              class="max-h-520px max-w-full rounded shadow-sm"
              :aria-label="t('tools.social-cover-maker.preview')"
            />
          </div>
        </c-card>
      </n-gi>
    </n-grid>
  </div>
</template>
