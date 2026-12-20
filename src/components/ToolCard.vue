<script setup lang="ts">
import { useThemeVars } from 'naive-ui';
import FavoriteButton from './FavoriteButton.vue';
import type { Tool } from '@/tools/tools.types';
import { useToolStore } from '@/tools/tools.store';
import { useStyleStore } from '@/stores/style.store';

const props = defineProps<{ tool: Tool & { category: string } }>();
const { tool } = toRefs(props);
const theme = useThemeVars();
const toolStore = useToolStore();
const styleStore = useStyleStore();
</script>

<template>
  <router-link :to="tool.path" class="decoration-none" @click="toolStore.addToolToRecent(tool.path)">
    <c-card class="tool-card h-full transition transition-duration-0.5s !border-2px !hover:border-primary dark:!hover:border-saffron">
      <div flex items-center justify-between>
        <n-icon class="tool-icon" size="40" :component="tool.icon" />

        <div flex items-center gap-8px>
          <div
            v-if="tool.isNew"
            class="rounded-full px-8px py-3px text-xs new-badge"
          >
            {{ $t('toolCard.new') }}
          </div>

          <FavoriteButton :tool="tool" />
        </div>
      </div>

      <div class="tool-title truncate my-8px">
        {{ tool.name }}
      </div>

      <div class="tool-description line-clamp-2">
        {{ tool.description }}
      </div>
    </c-card>
  </router-link>
</template>

<style scoped lang="less">
.tool-icon {
  color: v-bind('styleStore.isDarkTheme ? "#FFB010" : "#17324D"');
  transition: color 0.2s ease;
}

.new-badge {
  background-color: #FFB010;
  color: #2B251A;
  border: 1.5px solid #2B251A;
  font-weight: 700;
  font-size: var(--type-meta);
}

.tool-card {
  min-height: 246px;
}

.tool-title {
  color: v-bind('theme.textColor1');
  font-weight: 700;
  font-size: var(--type-section-title);
  line-height: 1.25;
}

.tool-description {
  color: v-bind('theme.textColor2');
  font-size: var(--type-body);
  line-height: 1.7;
}

@media (max-width: 900px) {
  .tool-card {
    min-height: 220px;
  }

  .tool-title {
    font-size: var(--type-section-title);
  }

  .tool-description {
    font-size: var(--type-control);
    line-height: 1.6;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tool-card,
  .tool-icon {
    transition: none;
  }
}
</style>
