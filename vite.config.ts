import { resolve } from 'node:path';
import { URL, fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

import VueI18n from '@intlify/unplugin-vue-i18n/vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import Unocss from 'unocss/vite';
import AutoImport from 'unplugin-auto-import/vite';
import IconsResolver from 'unplugin-icons/resolver';
import Icons from 'unplugin-icons/vite';
import { NaiveUiResolver } from 'unplugin-vue-components/resolvers';
import Components from 'unplugin-vue-components/vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import markdown from 'unplugin-vue-markdown/vite';
import svgLoader from 'vite-svg-loader';
import { configDefaults } from 'vitest/config';
import { resolveSiteConfig } from './site.config.js';
import { resolveBuildGitSha } from './src/utils/build-git-sha';

const baseUrl = `${(process.env.BASE_URL ?? '/').replace(/\/?$/, '/')}`;
const { origin: siteOrigin } = resolveSiteConfig(process.env);
const ciGitSha = [
  process.env.GITHUB_SHA,
  process.env.CI_COMMIT_SHA,
  process.env.VERCEL_GIT_COMMIT_SHA,
  process.env.CIRCLE_SHA1,
  process.env.BITBUCKET_COMMIT,
  process.env.BUILDKITE_COMMIT,
  process.env.TRAVIS_COMMIT,
].find(Boolean);
let localGitSha: string | undefined;
if (!ciGitSha) {
  try {
    localGitSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  }
  catch {
    localGitSha = undefined;
  }
}
const buildGitSha = resolveBuildGitSha(ciGitSha, localGitSha);

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    {
      name: 'site-origin-html',
      transformIndexHtml(html) {
        return html
          .replaceAll('__SITE_ORIGIN__', siteOrigin)
          .replaceAll('__SITE_OG_URL__', `${siteOrigin}/`);
      },
    },
    VueI18n({
      runtimeOnly: true,
      jitCompilation: true,
      compositionOnly: true,
      fullInstall: true,
      strictMessage: false,
      include: [
        resolve(__dirname, 'locales/**'),
      ],
    }),
    AutoImport({
      imports: [
        'vue',
        'vue-router',
        '@vueuse/core',
        'vue-i18n',
        {
          'naive-ui': ['useDialog', 'useMessage', 'useNotification', 'useLoadingBar'],
        },
      ],
      vueTemplate: true,
      eslintrc: {
        enabled: true,
      },
    }),
    Icons({ compiler: 'vue3' }),
    vue({
      include: [/\.vue$/, /\.md$/],
    }),
    vueJsx(),
    markdown(),
    svgLoader(),
    VitePWA({
      registerType: 'prompt',
      strategies: 'generateSW',
      workbox: {
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        globIgnores: [
          '**/ort-wasm-simd-threaded.jsep-*.wasm',
          '**/ort-wasm-simd-threaded.asyncify-*.wasm',
          '**/sherpa-onnx-wasm-*.wasm',
        ],
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: false,
      },
      manifest: {
        name: '888 TOOL',
        short_name: '888 TOOL',
        description: '整合文字處理、影音剪輯、格式轉換與日常辦公工具的綜合工具箱。',
        display: 'standalone',
        lang: 'zh-TW',
        start_url: `${baseUrl}?utm_source=pwa&utm_medium=pwa`,
        orientation: 'any',
        theme_color: '#FFB010',
        background_color: '#FFF0CC',
        icons: [
          {
            src: `${baseUrl}favicon-16x16.png`,
            type: 'image/png',
            sizes: '16x16',
          },
          {
            src: `${baseUrl}favicon-32x32.png`,
            type: 'image/png',
            sizes: '32x32',
          },
          {
            src: `${baseUrl}android-chrome-192x192.png`,
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: `${baseUrl}android-chrome-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
    Components({
      dirs: ['src/'],
      extensions: ['vue', 'md'],
      include: [/\.vue$/, /\.vue\?vue/, /\.md$/],
      resolvers: [NaiveUiResolver(), IconsResolver({ prefix: 'icon' })],
    }),
    Unocss(),
  ],
  base: baseUrl,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  define: {
    'import.meta.env.GIT_SHA': JSON.stringify(buildGitSha),
  },
  test: {
    exclude: [...configDefaults.exclude, '**/*.e2e.spec.ts'],
    deps: {
      inline: ['iarna-toml-esm'],
    },
  },
  build: {
    target: ['es2020', 'chrome80', 'safari14'],
  },
});
