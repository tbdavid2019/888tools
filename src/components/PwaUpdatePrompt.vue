<script setup lang="ts">
import { IconRefresh } from '@tabler/icons-vue';
import { registerSW } from 'virtual:pwa-register';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useStyleStore } from '@/stores/style.store';
import { kanagawaDarkPalette, kanagawaLightPalette } from '@/theme/palette';

const props = withDefaults(defineProps<{ isHomePage?: boolean; isNotFound?: boolean }>(), {
  isHomePage: true,
  isNotFound: false,
});

const styleStore = useStyleStore();
const palette = computed(() => styleStore.isDarkTheme ? kanagawaDarkPalette : kanagawaLightPalette);
const errorColor = computed(() => (styleStore.isDarkTheme ? '#fca5a5' : '#b42318'));
const isVisible = ref(false);
const isUpdating = ref(false);
const isChecking = ref(false);
const hasEditedPageData = ref(false);
const hasVisitedToolPage = ref(!props.isHomePage && !props.isNotFound);
const updateError = ref(false);
const NOT_FOUND_RELOAD_PREFIX = 'pwa-not-found-reloaded:';
let checkTimer: ReturnType<typeof setInterval> | undefined;
let updateTimeoutTimer: ReturnType<typeof setTimeout> | undefined;
let registration: ServiceWorkerRegistration | undefined;
let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined;

async function checkForUpdates(reopenWaiting = false) {
  if (reopenWaiting && registration?.waiting) {
    isVisible.value = true;
  }
  if (!navigator.onLine || !registration || registration.installing || isChecking.value) {
    return;
  }
  isChecking.value = true;
  try {
    await registration.update();
  }
  catch {
    // Retry on the next scheduled check or when the app returns online.
  }
  finally {
    isChecking.value = false;
  }
}

function hasActiveEditor() {
  const activeElement = document.activeElement;
  return activeElement instanceof HTMLElement
    && (activeElement.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(activeElement.tagName));
}

function getNotFoundReloadKey() {
  return `${NOT_FOUND_RELOAD_PREFIX}${window.location.pathname}`;
}

function canAutoReloadNotFound() {
  if (!props.isNotFound || hasEditedPageData.value || hasActiveEditor()) {
    return false;
  }
  try {
    return window.sessionStorage.getItem(getNotFoundReloadKey()) !== '1';
  }
  catch {
    return false;
  }
}

function markNotFoundAutoReloaded() {
  try {
    window.sessionStorage.setItem(getNotFoundReloadKey(), '1');
  }
  catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function handleUpdateReady() {
  if (canAutoReloadNotFound()) {
    markNotFoundAutoReloaded();
    void applyUpdate();
    return;
  }
  if (!props.isHomePage || hasVisitedToolPage.value || hasEditedPageData.value || hasActiveEditor()) {
    isVisible.value = true;
    return;
  }
  void applyUpdate();
}

function markPageDataEdited(event: Event) {
  if (props.isHomePage || props.isNotFound) {
    return;
  }
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
    hasEditedPageData.value = true;
  }
}

function checkWhenVisible() {
  if (document.visibilityState === 'visible') {
    void checkForUpdates(true);
  }
}

function checkWhenOnline() {
  if (navigator.onLine) {
    void checkForUpdates(true);
  }
}

async function applyUpdate() {
  if (!updateSW || isUpdating.value) {
    return;
  }
  isUpdating.value = true;
  updateError.value = false;
  if (updateTimeoutTimer) {
    clearTimeout(updateTimeoutTimer);
  }
  updateTimeoutTimer = setTimeout(() => {
    if (isUpdating.value) {
      isUpdating.value = false;
      updateError.value = true;
      isVisible.value = true;
    }
  }, 5000);
  try {
    await updateSW(true);
  }
  catch {
    if (updateTimeoutTimer) {
      clearTimeout(updateTimeoutTimer);
      updateTimeoutTimer = undefined;
    }
    updateError.value = true;
    isVisible.value = true;
    isUpdating.value = false;
  }
}

watch(() => [props.isHomePage, props.isNotFound] as const, ([isHomePage, isNotFound], [prevHome, prevNotFound]) => {
  if (isHomePage !== prevHome || isNotFound !== prevNotFound) {
    hasEditedPageData.value = false;
  }
  if (!isHomePage && !isNotFound) {
    hasVisitedToolPage.value = true;
  }
  if (isNotFound) {
    if (registration?.waiting && navigator.serviceWorker?.controller) {
      handleUpdateReady();
      return;
    }
    void checkForUpdates(true);
  }
});

onMounted(() => {
  document.addEventListener('input', markPageDataEdited, true);
  document.addEventListener('change', markPageDataEdited, true);
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh: handleUpdateReady,
    onRegisteredSW(_swUrl, registered) {
      registration = registered;
      if (registration) {
        if (registration.waiting && navigator.serviceWorker?.controller) {
          handleUpdateReady();
        }
        checkTimer = setInterval(() => void checkForUpdates(), 60 * 60 * 1000);
        document.addEventListener('visibilitychange', checkWhenVisible);
        window.addEventListener('online', checkWhenOnline);
        void checkForUpdates();
      }
    },
  });
});

onBeforeUnmount(() => {
  if (checkTimer) {
    clearInterval(checkTimer);
  }
  if (updateTimeoutTimer) {
    clearTimeout(updateTimeoutTimer);
  }
  document.removeEventListener('visibilitychange', checkWhenVisible);
  window.removeEventListener('online', checkWhenOnline);
  document.removeEventListener('input', markPageDataEdited, true);
  document.removeEventListener('change', markPageDataEdited, true);
});
</script>

<template>
  <Transition name="pwa-update">
    <aside v-if="isVisible" class="pwa-update-prompt" role="status" aria-live="polite">
      <div class="pwa-update-prompt__icon" aria-hidden="true">
        <IconRefresh :size="22" />
      </div>
      <div class="pwa-update-prompt__content">
        <strong>{{ $t('pwaUpdate.title') }}</strong>
        <p>{{ $t('pwaUpdate.description') }}</p>
        <p v-if="updateError" class="pwa-update-prompt__error" role="alert">
          {{ $t('pwaUpdate.applyFailed') }}
        </p>
        <div class="pwa-update-prompt__actions">
          <n-button size="small" :disabled="isUpdating" @click="isVisible = false">
            {{ $t('pwaUpdate.later') }}
          </n-button>
          <n-button size="small" type="primary" :loading="isUpdating" @click="applyUpdate">
            {{ $t('pwaUpdate.now') }}
          </n-button>
        </div>
      </div>
    </aside>
  </Transition>
</template>

<style scoped>
.pwa-update-prompt {
  position: fixed;
  right: max(20px, env(safe-area-inset-right));
  bottom: max(20px, env(safe-area-inset-bottom));
  z-index: 3000;
  display: flex;
  gap: 14px;
  width: min(380px, calc(100vw - 32px));
  padding: 18px;
  color: v-bind('palette.text');
  background: v-bind('palette.surface');
  border: 1px solid v-bind('palette.border');
  border-radius: 16px;
  box-shadow: 0 12px 36px rgb(0 0 0 / 18%);
}

.pwa-update-prompt__icon {
  display: grid;
  flex: 0 0 42px;
  width: 42px;
  min-width: 0;
  place-items: center;
  height: 42px;
  color: v-bind('palette.accent');
  background: v-bind('palette.background');
  border-radius: 12px;
}

.pwa-update-prompt__icon svg {
  width: 22px;
  height: 22px;
}

.pwa-update-prompt__content { min-width: 0; }
.pwa-update-prompt strong { font-size: var(--type-body); }
.pwa-update-prompt p { margin: 5px 0 16px; font-size: var(--type-meta); line-height: 1.5; }
.pwa-update-prompt__error { color: v-bind('errorColor'); }
.pwa-update-prompt__actions { display: flex; justify-content: flex-end; gap: 8px; }
.pwa-update-enter-active, .pwa-update-leave-active { transition: opacity 180ms ease, transform 180ms ease; }
.pwa-update-enter-from, .pwa-update-leave-to { opacity: 0; transform: translateY(12px); }

@media (max-width: 480px) {
  .pwa-update-prompt { right: 16px; bottom: max(16px, env(safe-area-inset-bottom)); }
}

@media (prefers-reduced-motion: reduce) {
  .pwa-update-enter-active, .pwa-update-leave-active { transition: none; }
}
</style>
