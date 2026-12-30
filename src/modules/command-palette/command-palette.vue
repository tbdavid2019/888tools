<script setup lang="ts">
import { storeToRefs } from 'pinia';
import _ from 'lodash';
import { useCommandPaletteStore } from './command-palette.store';
import type { PaletteOption } from './command-palette.types';
import { useAppTheme } from '@/ui/theme/themes';
import { useStyleStore } from '@/stores/style.store';
import { kanagawaDarkPalette, kanagawaLightPalette } from '@/theme/palette';
import { useImeComposition } from '@/utils/ime';

const props = withDefaults(defineProps<{ compact?: boolean; inline?: boolean }>(), {
  compact: false,
  inline: false,
});

const isModalOpen = ref(false);
const inputRef = ref();
const router = useRouter();
const isMac = computed(() => window.navigator.userAgent.toLowerCase().includes('mac'));
const appTheme = useAppTheme();
const styleStore = useStyleStore();
const activePalette = computed(() => (styleStore.isDarkTheme ? kanagawaDarkPalette : kanagawaLightPalette));

const commandPaletteStore = useCommandPaletteStore();
const { searchPrompt, filteredSearchResult } = storeToRefs(commandPaletteStore);

const {
  isComposing,
  onCompositionStart,
  onCompositionEnd,
  reset: resetIme,
  shouldIgnoreKeydown,
} = useImeComposition();

let ignoreEscapeKey = false;
let ignoreShortcutKey = false;
const keys = useMagicKeys({
  passive: false,
  onEventFired(e) {
    if (e.type === 'keydown' && e.key === 'Escape') {
      ignoreEscapeKey = shouldIgnoreKeydown(e);
      return;
    }

    if (e.type === 'keyup' && e.key === 'Escape') {
      ignoreEscapeKey = false;
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      if (e.type === 'keydown') {
        ignoreShortcutKey = shouldIgnoreKeydown(e);
        if (ignoreShortcutKey) {
          return;
        }
        e.preventDefault();
      }
      else if (e.type === 'keyup') {
        ignoreShortcutKey = false;
      }
      return;
    }

    if (shouldIgnoreKeydown(e)) {
      return;
    }
  },
});

whenever(isModalOpen, () => inputRef.value?.focus());
watch(isModalOpen, (opened) => {
  if (!opened) {
    ignoreEscapeKey = false;
    ignoreShortcutKey = false;
    resetIme();
  }
});

whenever(keys.ctrl_k, () => {
  if (!isComposing.value && !ignoreShortcutKey) {
    open();
  }
});
whenever(keys.meta_k, () => {
  if (!isComposing.value && !ignoreShortcutKey) {
    open();
  }
});
whenever(keys.escape, () => {
  if (!isModalOpen.value) {
    return;
  }

  if (ignoreEscapeKey || isComposing.value || shouldIgnoreKeydown({ key: 'Escape' })) {
    ignoreEscapeKey = false;
    return;
  }

  close();
});

const selectedOptionIndex = ref(0);
const resultsContainerRef = ref<HTMLElement | null>(null);

const flattenedOptions = computed<PaletteOption[]>(() =>
  _.chain(filteredSearchResult.value).values().flatten().value(),
);

watch(searchPrompt, () => {
  selectedOptionIndex.value = 0;
});

watch(selectedOptionIndex, () => {
  nextTick(() => {
    const activeEl = resultsContainerRef.value?.querySelector('[aria-selected="true"]') as HTMLElement | null;
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  });
});

function open() {
  return isModalOpen.value = true;
}

function close() {
  isModalOpen.value = false;
  searchPrompt.value = '';
}

function handleKeydown(event: KeyboardEvent) {
  const { key } = event;
  const isEnterPressed = key === 'Enter';
  const isArrowUpOrDown = ['ArrowUp', 'ArrowDown'].includes(key);
  const isArrowDown = key === 'ArrowDown';

  if (!isEnterPressed && !isArrowUpOrDown) {
    return;
  }

  if (shouldIgnoreKeydown(event)) {
    return;
  }

  if (isArrowUpOrDown) {
    event.preventDefault();
    const increment = isArrowDown ? 1 : -1;
    const maxIndex = Math.max(flattenedOptions.value.length - 1, 0);

    selectedOptionIndex.value = Math.min(Math.max(selectedOptionIndex.value + increment, 0), maxIndex);

    return;
  }

  if (isEnterPressed) {
    const option = flattenedOptions.value[selectedOptionIndex.value];

    activateOption(option);
  }
}

function getOptionIndex(option: PaletteOption) {
  return flattenedOptions.value.indexOf(option);
}

async function activateOption(option?: PaletteOption) {
  if (!option) {
    return;
  }

  const { closeOnSelect } = option;

  if (option.action) {
    option.action();

    if (closeOnSelect) {
      close();
    }

    return;
  }

  const closeAfterNavigation = closeOnSelect || _.isUndefined(closeOnSelect);

  if (option.to) {
    await router.push(option.to);

    if (closeAfterNavigation) {
      close();
    }
    return;
  }

  if (option.href) {
    window.open(option.href, '_blank');

    if (closeAfterNavigation) {
      close();
    }
  }
}
</script>

<template>
  <div :class="props.compact ? 'compact-shell' : props.inline ? 'inline-shell' : 'w-full flex-1'">
    <c-tooltip v-if="props.compact" :tooltip="$t('search.label')" position="right">
      <c-button circle @click="isModalOpen = true">
        <icon-mdi-search />
      </c-button>
    </c-tooltip>

    <c-button v-else-if="props.inline" round size="small" class="inline-search-btn" :aria-label="$t('search.label')" @click="isModalOpen = true">
      <span class="inline-search-content" :style="{ color: activePalette.text }">
        <span class="inline-search-left">
          <icon-mdi-search />
          <span>{{ $t('search.label') }}</span>
        </span>
        <span class="inline-search-kbd" :style="{ borderColor: activePalette.border, color: activePalette.textMuted }">
          {{ isMac ? 'Cmd' : 'Ctrl' }}&nbsp;+&nbsp;K
        </span>
      </span>
    </c-button>

    <c-button v-else w-full important:justify-start @click="isModalOpen = true">
      <span flex items-center gap-3 font-medium :style="{ color: activePalette.text }">

        <icon-mdi-search />
        {{ $t('search.label') }}

        <span hidden flex-1 border border-current rounded border-solid px-5px py-3px sm:inline :style="{ opacity: 0.85 }">
          {{ isMac ? 'Cmd' : 'Ctrl' }}&nbsp;+&nbsp;K
        </span>
      </span>
    </c-button>

    <c-modal
      v-model:open="isModalOpen"
      class="palette-modal"
      :style="{ backgroundColor: appTheme.background, opacity: 1 }"
      shadow-xl
      important:max-w-650px
      important:pa-12px
      @keydown="handleKeydown"
      @compositionstart="onCompositionStart"
      @compositionend="onCompositionEnd"
    >
      <c-input-text ref="inputRef" v-model:value="searchPrompt" raw-text placeholder="Type to search a tool or a command..." autofocus clearable />

      <div ref="resultsContainerRef" class="results-container max-h-65vh overflow-y-auto pr-1">
        <div v-for="(options, category) in filteredSearchResult" :key="category">
          <div ml-3 mt-3 text-sm font-bold :style="{ color: styleStore.isDarkTheme ? '#FFB010' : '#17324D' }">
            {{ category }}
          </div>
          <command-palette-option v-for="option in options" :key="option.name" :option="option" :selected="selectedOptionIndex === getOptionIndex(option)" @activated="activateOption" />
        </div>
      </div>
    </c-modal>
  </div>
</template>

<style scoped lang="less">
.compact-shell {
  display: flex;
  justify-content: center;
}

.inline-shell {
  display: flex;
  align-items: center;
}

.inline-search-btn {
  height: 34px;
  padding: 0 12px;
  border: 1px solid v-bind('activePalette.border');
  background-color: v-bind('styleStore.isDarkTheme ? "rgba(33, 53, 75, 0.72)" : "rgba(255, 255, 255, 0.72)"');

  @media (min-width: 640px) {
    min-width: 216px;
    padding: 0 10px 0 12px;
  }
}

.inline-search-content {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  width: 100%;
  font-weight: 500;
}

.inline-search-left {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.inline-search-kbd {
  display: none;
  font-size: 11px;
  line-height: 1;
  padding: 3px 6px;
  border-radius: 6px;
  border: 1px solid;
  opacity: 0.9;

  @media (min-width: 640px) {
    display: inline-flex;
    align-items: center;
  }
}

.c-input-text {
  font-size: var(--type-subheading);

  ::v-deep(.input-wrapper) {
      padding: 4px;
      padding-left: 18px;
  }
}

.c-modal--overlay {
  align-items: flex-start !important;
  padding-top: 80px;
}
</style>
