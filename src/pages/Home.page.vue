<script setup lang="ts">
import { IconDragDrop, IconHeart } from '@tabler/icons-vue';
import { useHead } from '@unhead/vue';
import { computed } from 'vue';
import Draggable from 'vuedraggable';
import ColoredCard from '../components/ColoredCard.vue';
import ToolCard from '../components/ToolCard.vue';
import { useToolStore } from '@/tools/tools.store';
import { useStyleStore } from '@/stores/style.store';
import { kanagawaDarkPalette, kanagawaLightPalette } from '@/theme/palette';
import { config } from '@/config';

const toolStore = useToolStore();
const styleStore = useStyleStore();
const activePalette = computed(() => (styleStore.isDarkTheme ? kanagawaDarkPalette : kanagawaLightPalette));

const headerBackgroundColor = computed(() => {
  const opacity = styleStore.isDarkTheme
    ? Math.max(styleStore.cardOpacity, 0.88)
    : Math.max(styleStore.cardOpacity, 0.94);
  return `rgba(${activePalette.value.glassBackgroundRgb}, ${opacity})`;
});

const { locale } = useI18n();

const pageTitle = computed(() => {
  return '888 TOOL';
});

const pageDescription = computed(() => {
  const isZh = locale.value.startsWith('zh');
  return isZh
    ? '888 TOOL - 整合文字處理、影音剪輯、格式轉換、生活密碼與日常辦公的綜合工具箱，無廣告、注重隱私，核心工具於瀏覽器端運行（部分 AI 工具需下載開源模型）。'
    : '888 TOOL - A comprehensive toolkit for text processing, media editing, format conversion, and daily work utilities. Ad-free and privacy-focused; core tools run locally in your browser (some AI tools download open-source models).';
});

useHead(computed(() => ({
  title: pageTitle.value,
  link: [
    {
      rel: 'canonical',
      href: `${config.app.siteOrigin}/`,
    },
  ],
  meta: [
    {
      name: 'description',
      content: pageDescription.value,
    },
    {
      property: 'og:url',
      content: `${config.app.siteOrigin}/`,
    },
    {
      property: 'og:title',
      content: pageTitle.value,
    },
    {
      property: 'og:description',
      content: pageDescription.value,
    },
    {
      name: 'twitter:title',
      content: pageTitle.value,
    },
    {
      name: 'twitter:description',
      content: pageDescription.value,
    },
  ],
})));
const { t } = useI18n();

const favoriteTools = computed(() => toolStore.favoriteTools);

// Update favorite tools order when drag is finished
function onUpdateFavoriteTools() {
  toolStore.updateFavoriteTools(favoriteTools.value); // Update the store with the new order
}
</script>

<template>
  <div class="home-page-container">
    <h1 class="sr-only">
      888 TOOL
    </h1>
    <div v-if="config.showBanner" class="grid grid-cols-1 gap-14px lg:grid-cols-3 md:grid-cols-3 sm:grid-cols-2 xl:grid-cols-4">
      <ColoredCard :title="$t('home.follow.title')" :icon="IconHeart">
        {{ $t('home.follow.p1') }}
        <a
          href="https://github.com/tbdavid2019/888tools"
          rel="noopener"
          target="_blank"
          :aria-label="$t('home.follow.githubRepository')"
        >GitHub</a>
        {{ $t('home.follow.thankYou') }}
        <n-icon :component="IconHeart" />
      </ColoredCard>
    </div>

    <transition name="height">
      <div v-if="toolStore.favoriteTools.length > 0">
        <div class="section-header">
          <h2 class="section-title">
            <span>{{ $t('home.categories.favoriteTools') }}</span>
            <c-tooltip :tooltip="$t('home.categories.favoritesDndToolTip')">
              <n-icon :component="IconDragDrop" size="18" />
            </c-tooltip>
          </h2>
        </div>
        <Draggable
          :list="favoriteTools"
          class="grid grid-cols-1 gap-14px lg:grid-cols-3 md:grid-cols-3 sm:grid-cols-2 xl:grid-cols-4"
          ghost-class="ghost-favorites-draggable"
          item-key="name"
          @end="onUpdateFavoriteTools"
        >
          <template #item="{ element: tool }">
            <ToolCard :tool="tool" />
          </template>
        </Draggable>
      </div>
    </transition>

    <!-- Recently Used Tools -->
    <transition name="height">
      <div v-if="toolStore.recentTools.length > 0">
        <div class="section-header">
          <h2 class="section-title">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4.5 w-4.5 text-primary inline-block shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{{ locale.startsWith('zh') ? '最近使用的工具' : 'Recently Used Tools' }}</span>
          </h2>
          <button type="button" class="clear-recent-btn" @click="toolStore.clearRecentTools">
            {{ locale.startsWith('zh') ? '清空紀錄' : 'Clear' }}
          </button>
        </div>
        <div class="grid grid-cols-1 gap-14px lg:grid-cols-3 md:grid-cols-3 sm:grid-cols-2 xl:grid-cols-4">
          <ToolCard v-for="tool in toolStore.recentTools" :key="tool.name" :tool="tool" />
        </div>
      </div>
    </transition>

    <div v-if="toolStore.newTools.length > 0">
      <div class="section-header">
        <h2 class="section-title">
          <span>{{ t('home.categories.newestTools') }}</span>
        </h2>
      </div>
      <div class="grid grid-cols-1 gap-14px lg:grid-cols-3 md:grid-cols-3 sm:grid-cols-2 xl:grid-cols-4">
        <ToolCard v-for="tool in toolStore.newTools" :key="tool.name" :tool="tool" />
      </div>
    </div>

    <div>
      <div class="section-header">
        <h2 class="section-title">
          <span>{{ $t('home.categories.allTools') }}</span>
        </h2>
      </div>
      <div class="grid grid-cols-1 gap-14px lg:grid-cols-3 md:grid-cols-3 sm:grid-cols-2 xl:grid-cols-4">
        <ToolCard v-for="tool in toolStore.tools" :key="tool.name" :tool="tool" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="less">
.height-enter-active,
.height-leave-active {
  transition: all 0.5s ease-in-out;
  overflow: hidden;
  max-height: 500px;
}

.height-enter-from,
.height-leave-to {
  max-height: 42px;
  overflow: hidden;
  opacity: 0;
  margin-bottom: 0;
}

.ghost-favorites-draggable {
  opacity: 0.4;
  background-color: #ccc;
  border: 2px dashed #666;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.2);
  transform: scale(1.1);
  animation: ghost-favorites-draggable-animation 0.2s ease-out;
}

@keyframes ghost-favorites-draggable-animation {
  0% {
    opacity: 0;
    transform: scale(0.9);
  }
  100% {
    opacity: 0.4;
    transform: scale(1.0);
  }
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 32px;
  margin-bottom: 14px;
}

.section-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 20px;
  border-radius: 9999px;
  font-size: var(--type-card-title);
  font-weight: 750;
  letter-spacing: 0.02em;
  background-color: v-bind('headerBackgroundColor');
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1.5px solid v-bind('activePalette.overlayBorder');
  box-shadow: v-bind('activePalette.shadow');
  color: v-bind('activePalette.heading');
  line-height: 1.5;
  transition: all 0.3s ease;
}

.clear-recent-btn {
  display: inline-flex;
  align-items: center;
  padding: 6px 16px;
  border-radius: 9999px;
  font-size: var(--type-control);
  font-weight: 600;
  cursor: pointer;
  background-color: v-bind('headerBackgroundColor');
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1.5px solid v-bind('activePalette.overlayBorder');
  box-shadow: v-bind('activePalette.shadow');
  color: v-bind('activePalette.textMuted');
  transition: all 0.2s ease;

  &:hover {
    color: v-bind('activePalette.button');
    border-color: v-bind('activePalette.button');
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .height-enter-active,
  .height-leave-active,
  .section-title,
  .clear-recent-btn,
  .ghost-favorites-draggable {
    transition: none;
    animation: none;
  }
}
</style>
