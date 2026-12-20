<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useHead } from '@unhead/vue';
import { useI18n } from 'vue-i18n';
import { useStyleStore } from '@/stores/style.store';
import { kanagawaDarkPalette, kanagawaLightPalette } from '@/theme/palette';

const { t } = useI18n();
const styleStore = useStyleStore();
const palette = computed(() => (styleStore.isDarkTheme ? kanagawaDarkPalette : kanagawaLightPalette));

useHead({ title: computed(() => `${t('404.notFound')} - 888 TOOL`) });

const route = useRoute();
const router = useRouter();
const isClearing = ref(false);

async function forceClearCacheAndReload() {
  isClearing.value = true;
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map(registration => registration.unregister()));
    }
    if (window.caches) {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(name => name.startsWith('workbox-'))
          .map(name => caches.delete(name)),
      );
    }
  }
  catch {
    // Proceed with reload even if cache clearing partially fails.
  }
  finally {
    window.location.reload();
  }
}

function goHome() {
  router.push('/');
}
</script>

<template>
  <div class="not-found-page">
    <div class="not-found-card">
      <div class="not-found-icon" aria-hidden="true">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>

      <div class="space-y-2">
        <h1 class="not-found-title">
          {{ $t('404.notFound') }}
        </h1>
        <div v-if="route.fullPath" class="not-found-path">
          {{ route.fullPath }}
        </div>
      </div>

      <div class="not-found-copy">
        <p class="font-medium">
          {{ $t('404.sorry') }}
        </p>
        <p class="not-found-hint">
          {{ $t('404.maybe') }}
        </p>
      </div>

      <div class="not-found-actions">
        <n-button type="primary" :loading="isClearing" @click="forceClearCacheAndReload">
          {{ $t('404.clearCacheAndReload') }}
        </n-button>
        <n-button @click="goHome">
          {{ $t('404.backHome') }}
        </n-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.not-found-page {
  min-height: 70vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.not-found-card {
  width: 100%;
  max-width: 28rem;
  padding: 2rem;
  border-radius: 1.25rem;
  border: 1px solid v-bind('palette.border');
  background-color: v-bind('palette.surface');
  color: v-bind('palette.text');
  box-shadow: 0 18px 40px rgb(0 0 0 / 12%);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
}

.not-found-icon {
  display: inline-flex;
  padding: 1rem;
  border-radius: 1rem;
  border: 1px solid v-bind('palette.border');
  background-color: v-bind('palette.background');
  color: v-bind('palette.accent');
}

.not-found-title {
  margin: 0;
  font-size: var(--type-page-title, 1.75rem);
  font-weight: 800;
  color: v-bind('palette.text');
}

.not-found-path {
  display: inline-block;
  max-width: 100%;
  padding: 0.375rem 0.75rem;
  border-radius: 0.5rem;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.75rem;
  word-break: break-all;
  background-color: v-bind('palette.background');
  color: v-bind('palette.textMuted');
  border: 1px solid v-bind('palette.border');
}

.not-found-copy {
  font-size: 0.875rem;
  line-height: 1.6;
  color: v-bind('palette.text');
}

.not-found-copy p {
  margin: 0;
}

.not-found-hint {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: v-bind('palette.textMuted');
}

.not-found-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding-top: 0.25rem;
}
</style>
