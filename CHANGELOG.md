# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

## Version 2026.12.30

### Security
- **domutils 安全警示修復**：以 pnpm `overrides` 將傳遞相依 `domutils`（經 `svgo` → `css-select` 5.2.2）強制升至 `4.1.0`，清除 Dependabot 警示 GHSA-42h4-gpjh-8xhf、GHSA-pvqx-4ghw-x6gp、GHSA-qx47-vpjg-465w。新增 `patches/css-select@5.2.2.patch`（pnpm `patchedDependencies`），將 domutils 4.x 移除、css-select 預設 adapter 仍需要的 `isTag`（來自 `domhandler`）補回，涵蓋其 CJS 與 ESM 兩種 build，乾淨安裝時自動套用。

## Version 2026.12.29

### Dependencies
- **Node.js 執行環境 (`26.13.1` → `26.15.1`)**：同步更新 `.nvmrc` 與 `Dockerfile`。
- **PNPM 正式相依自動更新**：`@tiptap/pm` (`3.34.0` → `3.35.3`), `@tiptap/starter-kit` (`3.34.0` → `3.35.3`), `@tiptap/vue-3` (`3.34.0` → `3.35.3`), `@vueuse/core` (`15.0.0` → `15.1.0`), `@vueuse/router` (`15.0.0` → `15.1.0`), `@vueuse/shared` (`15.0.0` → `15.1.0`), `@huggingface/transformers` (`4.3.2` → `4.4.0`), `@tabler/icons-vue` (`3.52.0` → `3.63.0`), `@unhead/vue` (`3.4.3` → `3.5.5`), `colord` (`2.13.0` → `2.14.1`), `cronstrue` (`3.41.0` → `3.71.0`), `dompurify` (`3.5.1` → `3.5.2`), `figlet` (`1.12.0` → `1.13.2`), `highlight.js` (`11.12.0` → `11.13.0`), `html5-qrcode` (`2.3.8` → `2.3.9`), `ibantools` (`4.5.4` → `4.5.7`), `js-base64` (`3.9.6` → `3.9.11`), `libphonenumber-js` (`1.13.16` → `1.13.19`), `markdown-it` (`15.0.3` → `15.2.2`), `marked` (`18.2.1` → `18.4.4`), `mathjs` (`15.2.0` → `15.3.0`), `netmask` (`2.1.1` → `2.1.3`), `node-forge` (`1.4.4` → `1.6.0`), `onnxruntime-web` (`1.21.0` → `1.31.1`), `oui-data` (`2.1.60` → `2.1.89`), `pinia` (`4.1.0` → `4.1.1`), `sql-formatter` (`15.9.0` → `15.10.1`), `ua-parser-js` (`2.0.10` → `2.0.11`), `vue` (`3.5.45` → `3.5.48`), `vue-i18n` (`11.4.27` → `11.7.2`), `vue-router` (`5.5.1` → `5.7.7`), `xml-formatter` (`3.7.1` → `3.8.1`)。
- **PNPM 開發相依自動更新**：`@intlify/unplugin-vue-i18n` (`11.2.8` → `11.3.0`), `@playwright/test` (`1.65.1` → `1.66.1`), `@types/lodash` (`4.17.27` → `4.17.28`), `@types/netmask` (`2.0.6` → `2.1.1`), `@types/node` (`26.6.6` → `26.6.12`), `@unocss/eslint-config` (`66.13.0` → `66.15.0`), `@vitejs/plugin-vue` (`6.0.11` → `6.1.2`), `@vitejs/plugin-vue-jsx` (`5.1.6` → `5.1.8`), `@vue/compiler-sfc` (`3.5.45` → `3.5.48`), `@vue/runtime-dom` (`3.5.45` → `3.5.48`), `eslint` (`10.15.0` → `10.17.0`), `jsdom` (`31.0.1` → `31.3.0`), `prettier` (`3.10.1` → `3.10.3`), `unocss` (`66.13.0` → `66.15.0`), `unplugin-icons` (`24.0.0` → `24.0.1`), `vite` (`8.3.8` → `8.4.6`), `vitest` (`5.1.0` → `5.1.2`), `vue-tsc` (`3.3.14` → `3.4.5`)。
- **PNPM overrides 自動更新**：`tar` (`8.1.10` → `8.2.3`), `ip-address` (`10.7.4` → `10.7.8`), `zod` (`4.6.6` → `4.6.7`), `minimatch` (`11.0.10` → `11.0.30`), `dompurify` (`3.5.1` → `3.5.2`), `katex` (`0.19.1` → `0.19.4`), `@intlify/shared` (`11.4.27` → `11.7.2`), `@intlify/core-base` (`11.4.27` → `11.7.2`), `terser` (`5.51.3` → `5.51.4`), `node-forge` (`1.4.4` → `1.6.0`)。

## Version 2026.12.26

### Bug Fixes
- **全站輸入法（IME）組字與 Safari 選字確認防護 (`src/utils/ime.ts`)**：
  - 建立共用 IME 防護模組（`isImeComposing`、`createImeGuard()`、`useImeComposition()`），整合 `event.isComposing`、`event.keyCode === 229`、`compositionstart`/`compositionend` 狀態追蹤，以及 Safari `compositionend` 後 100ms 內緊接派發 `Enter`/`Escape`/`ArrowUp`/`ArrowDown` 的單次消費時間窗防護。
  - **P2P 聊天室 (`src/tools/p2p-chat/p2p-chat.vue`, `src/tools/p2p-chat/p2p-chat.protocol.ts`)**：更新 `shouldSendMessageOnEnter()` 與訊息輸入框追蹤組字及剛結束視窗，避免 Safari 按 `Enter` 選字時直接送出訊息。
  - **全域指令搜尋面板 (`src/modules/command-palette/command-palette.vue`)**：追蹤組字狀態，在組字期間及剛結束瞬間不觸發 `Enter` 開啟項目、不攔截 `ArrowUp`/`ArrowDown`，亦不於組字期間觸發 `Escape` 關閉面板。
  - **通用可搜尋下拉選單 (`src/ui/c-select/c-select.vue`)**：搜尋 `<input>` 於組字期間暫緩重設 `focusIndex` 並於 `compositionend` 更新，同時保護 `Enter`、`ArrowUp`/`ArrowDown` 與 `Escape` 關閉操作。
  - **工具表單與全域快捷鍵**：修補 `src/tools/benchmark-builder/dynamic-values.vue`（`@keydown.enter`）、`src/tools/data-deidentification/ui/process-view.ts`（`Ctrl/Cmd + Enter`）、`src/tools/data-deidentification/ui/patterns-view.ts`（組字期間暫緩 RegExp 即時比對，於 `compositionend` 執行 `preview()`）、`src/plugins/suite-bridge.plugin.ts`（`Escape`）與 `src/tools/image-annotator/image-annotator.vue`（`Ctrl/Cmd + Z`）。

### Verification
- 新增 `src/utils/ime.test.ts`、`src/ui/c-select/c-select.test.ts`、`src/modules/command-palette/command-palette.test.ts`，並擴充 `p2p-chat.protocol.test.ts`、`patterns-view.test.ts` 與 `suite-bridge.plugin.test.ts`。

## Version 2026.12.23

### Features
- **888 套件跨站聯動 (`src/plugins/suite-bridge.plugin.ts`)**：
  - 支援 `?embed=1&origin=wiki` 內嵌模式，透過嚴格同源 `postMessage`（`888tools:input` / `888tools:result`）接收 `888wiki` 編輯器選取文字並提供「**↩ 回填至 888wiki**」浮動按鈕。
  - 獨立開啟時自動掛載 **⊞ 888 套件切換器（App Switcher）**。

## Version 2026.12.20

### Bug Fixes & Hardening (Impeccable + EGM Audit Remediation)
- **修復 `<c-button>` API 錯配導致 3 處執行期崩潰與靜默失效**：
  - 將 `id-photo-maker`、`image-collage`、`image-upscaler` 及全部 10 個 `888imgtools` 工具的操作按鈕遷移至 `<n-button>`，修復 `type="info|success"` 在 `c-button.theme.ts` 讀取 `undefined.textColor` 拋出 `TypeError` 的崩潰，並恢復全部 `#icon`、`:loading` 與 `secondary` 狀態顯示。
  - `src/ui/c-button/c-button.vue` 補上原生 `type="button"`、`:disabled`、`:aria-disabled` 與安全 `variantTheme` fallback，並停止將 `:href`/`:to` 洩漏到 `<button>`。
- **PWA 自動恢復斷路器與 `PwaUpdatePrompt` 修復**：
  - `index.html` 的 `autoRecover()` 加入 `sessionStorage` 單次防迴圈保護（60 秒窗口）、離線檢查，改為僅清除 `workbox-*` 快取（避免誤刪已下載 AI 模型），並移除已廢棄的 `location.reload(true)`；`404.page.vue` 同步收斂並改用 i18n 鍵值與品牌色票。
  - `src/main.ts` 改於 `router.isReady()` 後掛載應用；`PwaUpdatePrompt.vue` 將 `hasEditedPageData` 限定於工具頁且切頁自動重置，移除無效 `offline` 監聽與未用參數，加入 5 秒套用逾時提示，並修正深色模式錯誤文字對比度（`#fca5a5` / `#b42318`）。
- **影像服務層與記憶體／並行安全加固 (`src/services/image/canvas.ts`, `src/services/image/ai.ts`)**：
  - `canvas.ts` 新增 `fitWithinCanvasLimits()`（上限 8192px / 16.7 MP，保護 iOS Safari）、`dedupeZipNames()`（`downloadZip` 內建防檔名覆寫）、排除 `image/svg+xml` 誤判，並支援 `.heif`。
  - `ai.ts` 建立單例序列推論佇列、多監聽者進度廣播與 `removeBackgroundWithImgly()`（自動 WebGPU → CPU/WASM fallback）；修正 `MODNet` EXIF 方向錯位與 alpha 乘算（並於 `finally` 釋放中間 tensor）；修正 `Swin2SR` 單通道灰階圖誤讀鄰近像素問題。
- **10 個影像工具全面修補**：
  - `image-annotator`：歷史快照移出 Vue deep reactivity 並加入 160 MB / 12 筆上限、`requestAnimationFrame` 節流、`pointercancel`/`lostpointercapture` 正確還原筆畫、`Ctrl/Cmd+Z` 快捷鍵與除零防護。
  - `gif-maker`：修復 `seeked` 在 `currentTime === targetTime` 時永久掛起的問題，加入 5 秒逾時／錯誤處理／影片元素釋放、`AbortController` 取消、影片預覽播放器、300 幀上限與 `releaseFrames` 串流釋放記憶體。
  - `remove-background` & `id-photo-maker`：改為序列處理避免 WASM/GPU OOM、補齊 `engine` 切換監聽與 generation 防競態；`id-photo-maker` 寫入真實 JPEG JFIF 300 DPI 標頭；`remove-background` 修復深色模式白底遮罩與 `inset: 0`。
  - `exif-cleaner`：改採單檔獨立 `try/catch` 與重試按鈕（消除單檔失敗導致整批永久轉圈）、支援 `.heic/.heif` 解碼並加上 generation 防護。
  - `image-watermark`、`image-collage`、`image-compression`、`image-upscaler`、`social-cover-maker`：補齊旋轉平鋪對角線覆蓋、響應式切圖格線、WebP 編碼支援偵測、本地字型 `'Gen Jyuu Gothic'`、i18n 預設文案、ZIP 例外處理、`watchDebounced` 與 `generateRandomId()` 重用。

### Accessibility, Theming & UI Architecture
- **共用 `<ImageCompareSlider>` 元件 (`src/components/ImageCompareSlider.vue`)**：統一 `image-compression` 與 `image-upscaler` 比較滑桿，支援 Pointer Events、`touch-action: none`、`pointercancel` 清理與鍵盤 `role="slider"` 操作，並移除 `inset: 0` 相容 Smart TV。
- **無障礙與對比度修復**：
  - `src/ui/c-file-upload/c-file-upload.vue`：加入 `role="button"`、`tabindex="0"`、Enter/Space 鍵盤操作、移除巢狀按鈕、i18n 化並改用高對比品牌色票（解決 10 個影像工具路由實測的 `1.7:1–3.6:1` `low-contrast`）。
  - `src/components/NavbarButtons.vue`：語系選單改為 `trigger="click"`（修復觸控與鍵盤無法切換 8 種語系）；`CollapsibleToolMenu.vue` 分類標題改為原生 `<button :aria-expanded>`；`FavoriteButton.vue` 補齊 `aria-label` 與 `aria-pressed`；`Home.page.vue` 補齊 `<h1>`→`<h2>` 層級；`ToolCard.vue` 修復 `truncat` 拼字錯誤。
  - `src/themes.ts` 與 `src/ui/theme/themes.ts`：分離 `successColor`（`#1B6B4A` / `#5FD3A0`）與 `warningColor`（`#9E3F17` / `#FFB010`），移除舊橄欖綠殘留。
  - `src/plugins/i18n.plugin.ts`：`fallbackLocale` 改為 `en` 優先再回退 `zh-TW`；`locale-selector.vue` 移除無效 `ru` 項目；`tool.layout.vue` 渲染 `toolDescription` 並改用確定性推薦排序。

### Infrastructure, Cleanup & Docs
- **Nginx 與 Vite PWA 優化**：`nginx.conf` 新增 `/assets/` `=404` 與 `immutable` 快取、app shell / `sw.js` `no-cache`；`vite.config.ts` manifest 色彩對齊 `#FFB010` / `#FFF0CC` 並將 precache 上限調降至 `8 MiB`。
- **移除重複工具與雜物**：下線已被 `image-compression` 覆蓋的 `src/tools/image-converter/`（保留 `redirectFrom: ['/image-converter']`），刪除根目錄 `debug_tongwen_length.{js,ts}` 與 `image.png`。
- **探索檔與文件同步**：`scripts/generate-discovery.mjs` 自動產生 `public/SKILL.md`（修正線上 404 與舊版漏工具／程式碼誤植問題）；同步更新 `docs/architecture.md`、`docs/webmcp.md`、`README.md`、`README.zh-TW.md`、`SKILL.md`、`index.html`（`lang="zh-TW"` 與誠實揭露模型下載）與 `color-contrast-checker/README.md`。
- **修復 19 項 `tar` Dependabot 漏洞（18 high / 1 moderate）**：`package.json` `pnpm.overrides` 將 `tar` 從 `7.5.21` 升級至 `8.1.10`（涵蓋 `node-tar` OOM / symlink traversal / PAX header 等全部已回報問題）。
- **移除 `flow.aiurl.tw` 第三方追蹤腳本**：從 `index.html` 徹底移除 `https://flow.aiurl.tw/script.js` 外部統計腳本。
- **OpenSpec `p2p-file-transfer` 規格對齊與歸檔**：依實際 `src/tools/p2p-file-transfer/p2p-file-transfer.vue` 實作對齊規格（PeerJS 單一信令模式、`?connect=<peerId>` 自動連線連結、收端同意流程、`CHUNK_SIZE = 16384` (16 KB) 與 `MAX_BUFFER = 65536` (64 KB)），同步建立主規格 `openspec/specs/p2p-file-transfer/spec.md` 並將變更歸檔至 `openspec/changes/archive/2026-12-20-p2p-file-transfer/`。
- **測試補齊**：擴充 `src/services/image/canvas.test.ts` 與 `src/components/PwaUpdatePrompt.test.ts`，並新增 `src/services/image/ai.test.ts` 與 `src/tools/gif-maker/gif-encoder.test.ts`。

## Version 2026.12.18

### Features
- **整合 `888imgtools` 圖片工具組（純前端瀏覽器本地處理）**：
  - **AI 高清放大 (`image-upscaler`)**：整合 `@huggingface/transformers` + `Xenova/swin2SR-lightweight-x2-64`（Apache-2.0），支援本地 WASM 2× 超解析放大與左右滑桿對比。
  - **證件照換底製作 (`id-photo-maker`)**：結合 AI 人像去背（可選 `MODNet` 或 `ISNet`）、純色底替換（白／藍／紅／淺灰／自訂）、縮放與 XY 位移微調，支援 1 吋、2 吋、身分證/護照、大頭照與 2×2 吋 300dpi 輸出及 4×6 沖洗排版匯出。
  - **GIF 動圖製作 (`gif-maker`)**：新增 `gifenc` 依賴，支援多圖序列合成 GIF（含幀順序調整）與影片片段擷取轉 GIF。
  - **圖片標註與馬賽克打碼 (`image-annotator`)**：支援 Canvas 即時拖曳框選馬賽克、畫筆與矩形方框標註，並改採 `ImageData` 快照實作多步復原與重設。
  - **拼圖、長圖拼接與九宮格切圖 (`image-collage`)**：整合格狀拼圖、直向/橫向長圖拼接與 3×3／自訂行列切圖及 ZIP 打包下載。
  - **批量圖片加浮水印 (`image-watermark`)**：支援多圖文字浮水印（角落、置中、斜向全圖平鋪）與 ZIP 打包下載。
  - **EXIF 隱私資訊清除 (`exif-cleaner`)**：透過 Canvas 重繪清除 EXIF/GPS/相機中繼資料，可選 PNG（無損）、JPEG 或 WebP 輸出與 ZIP 打包。
  - **社群封面排版工具 (`social-cover-maker`)**：支援 3:4（1080×1440）、1:1 與 16:9 社群封面、背景壓暗與中英自動換行標題排版。

### Enhancements
- **圖片壓縮 (`image-compression`)**：升級為支援多圖批量壓縮、AVIF 輸出偵測、HEIC 解碼、不限制最大寬度選項與 ZIP 打包下載，並改用 `clip-path` 修正對比滑桿縮放對齊。
- **圖片去背 (`remove-background`)**：新增 `Xenova/modnet`（Apache-2.0，人像髮絲優化）模型切換、純色背景替換預覽與多圖 ZIP 打包下載。

### Bug Fixes
- **PWA 舊快取導致新工具路由誤判 404 (`PwaUpdatePrompt.vue`, `App.vue`)**：當瀏覽器因舊版 Service Worker 快取住舊路由表而導向 `NotFound` (`404`) 頁面時，自動檢查並套用待更新的新版 Service Worker 重載一次（搭配 `sessionStorage` 單次防重整迴圈保護），保留工具編輯頁面的手動更新保護同時解決新上線工具頁面的快取 404 問題。

### Refactoring & Dependencies
- **共用圖片處理與 AI 服務層 (`src/services/image/`)**：抽出 `canvas.ts`（圖片解碼、Canvas 編碼、Cover 裁切、ZIP 打包與檔案類型判斷）與 `ai.ts`（`MODNet` 與 `Swin2SR` 單例載入與 WASM 推論快取）。
- 新增依賴 `gifenc` (`^1.0.3`) 與型別宣告 `src/types/gifenc.d.ts`。

## Version 2026.11.20

### Bug Fixes (`epub-editor` & `txt-to-epub`)
- **書籍資訊寫回與封面清單一致性**：修復「書籍資訊修改」分頁僅存入本地歷史紀錄而未更新 EPUB 的問題，匯出時透過 DOM 安全寫回 OPF `<dc:title>` / `<dc:creator>` 與 NCX `<docTitle>`；修正封面移除／替換時遺留 EPUB 2/3 `<manifest>` 死連結及 `../` 相對路徑偵測失敗。
- **DOM 級別 OpenCC 轉換與非 UTF-8 安全解碼**：將原始 XML/XHTML 字串盲轉改為 DOM 文字節點（及 `alt`/`title`/OPF metadata）轉換，避免破壞 `href`/`src`/`id`/`<code>`/`<pre>`；全面於解碼階段以自動編碼偵測讀取（Big5 / GBK / UTF-16），消除 `repairKindleEpub` 先期強制 UTF-8 解碼覆寫造成不可逆亂碼。
- **Kindle 相容性修復準確度**：將 `kindle-fixer` 的 OPF / NCX / NAV 改寫從脆弱正則遷移至 `DOMParser` / `XMLSerializer`，正確處理巢狀 `<navPoint>` / `<li>` 目錄、`%20` URI 編碼與跨子目錄 `../` 相對路徑，豁免 `.xpgt`/`.plist`/`.rdf` 非 HTML XML 資產，並修復 UTF-8 BOM 與 `<body id>` 閉合邏輯。
- **OCF 規範、字型格式與多次匯出冪等性**：`epub-editor` 改採唯讀來源 ZIP + 每次新建輸出套件，並與 `txt-to-epub` 共同確保 `mimetype` 為 ZIP 第一個未壓縮（`STORE`）項目且使用合法 DOS 時間戳；修正 OTF(CFF) 子集與 `gen-jyuu`（WOFF2）在嵌入時的 MIME / `@font-face` 格式標記錯配，並修復 `txt-to-epub` 的 `convertToTraditional` 開關未傳遞至 `generateEpub()` 的缺陷。
- **直排預覽分頁、記憶體洩漏與 IndexedDB 可靠性**：修正直排預覽捲動容器錯位導致無法翻頁的問題；補齊封面／下載／預覽資源 `URL.revokeObjectURL` 釋放、自訂字型非同步競態與 `unmount` 防護、以及 IndexedDB 交易 `onabort`/`onerror` 與儲存空間不足處理。
- **Kindle 與一般 EPUB 閱讀器直排翻頁方向與 `primary-writing-mode` 同步**：於 `epub-editor` 與 `txt-to-epub` 新增可獨立設定的翻頁方向選項（`auto` 跟隨排版 / `rtl` 右至左 / `ltr` 左至右），輸出時同步寫入 OPF `<meta name="primary-writing-mode">`（`vertical-rl` / `horizontal-lr`）、`<spine page-progression-direction="...">` 與語系屬性（`<dc:language>`、`xml:lang` / `lang` 鏡像與簡繁轉碼語系標準化），並讓直排預覽分頁按鈕與鍵盤 ←／→ 方向隨設定同步切換。

### Refactoring & Architecture
- **共用 EPUB 核心服務層 (`src/services/epub/`)**：抽出 `encoding.ts`、`font-core.ts`、`font-subset.worker.ts`、`fonts.ts`、`xml.ts` 與 `download.ts`，並將 `convertPunctuation` 整合至 `opencc.service.ts`，消除 `epub-editor` 與 `txt-to-epub` 重複邏輯並移除未使用的 `src/tools/txt-to-epub/utils/`。
- **本機 Web Worker 字型子集化**：移除對外部 CDN `harfbuzzjs` WASM 的雙份依賴，統一採用本機 `fonteditor-core`（含靜態 `public/wasm/woff2.wasm`）於 Web Worker 離線執行 `.ttf`/`.otf`/`.woff`/`.woff2` 子集化與非 BMP 字元保留，並加入 IndexedDB 內建字型快取。
- **隔離沙盒 `<iframe sandbox>` 即時預覽與元件拆解**：將核心載入／封裝管線抽出至 `epub-processor.ts`，主上傳區複用 `c-file-upload`，並新增 `preview-renderer.ts` 以 `DomPurify` 淨化後於 `<iframe sandbox="allow-same-origin">` 內渲染真實 `<spine>` 章節、圖片與實際輸出 CSS。
- **OpenSpec 規格同步**：更新 `openspec/specs/epub-tools/spec.md` 以反映最新 EPUB 工具規格與架構。

### Verification
- 補齊 `epub-processor.test.ts`、`preview-renderer.test.ts`、`epubGenerator.test.ts` 與強化 `kindle-fixer.test.ts`、`style-generator.test.ts`、`preview-chapters.test.ts`（共 8 個測試檔 31 項測試通過，`vue-tsc --noEmit` 與目標範圍 `eslint` 通過）。

## Version 2026.11.12

### Runtime & Security Hardening
- **容器建置基底與 Node.js 執行期升級至 Node.js 26 (`v26.13.1`)**:
  - `Dockerfile` 建置階段基底更新為 `node:26.13.1-alpine`。
  - `.nvmrc` 更新為 `26.13.1`，同步升級 GitHub Pages CI/CD 建置環境。
  - 完整防護 Node.js 官方 2026-11-11 安全版本修補（包含多項 High severity 安全性漏洞加固）。


## Version 2026.11.02

### Features
- **online-clock**: 新增六款時鐘樣式：放射圓點（Minimalist Radial Dot Clock）、農曆桌曆（Skeuomorphic Lunar Desk Calendar）、立體積木（Blocky Digital Clock）、百年時輪（100-Year Clock Wheel）、像素方塊（Blocks Clock with Pixel Art）與 Braun 彩針（Braun × Paul Smith）。加上原有數位、類比、翻頁與中文字，共十種樣式可切換。
- **online-clock**: 六款樣式共用時區、網路校時、秒數與全螢幕設定；農曆桌曆使用所選時區計算農曆，百年時輪依實際月份天數排列日期。支援樣式網址分享與偏好記憶。
- **docs**: 中英文 README 新增時鐘功能展示、六款實際截圖、快速體驗連結及操作指南，並保留設計參考作者與來源。

### Improvements
- **pwa**: 移除全站右下角常駐的「版本／檢查更新」標籤，保留自動檢查及新版就緒時的更新提示。
- **online-clock**: 使用明確 SVG 樣式避免 UnoCSS 屬性規則改變字級、尺寸及透明度；立體積木動畫支援減少動態效果偏好。

### Verification
- 擴充時鐘樣式切換與網址測試，更新 PWA 標籤移除的測試；部署工作流程改為執行完整線上時鐘測試，覆蓋 12／24 小時制與六款新樣式。

## Version 2026.10.27

### Features & Enhancements
- **徹底清除冗餘贅字與重複標題 (Eliminate Redundant Boilerplate & Duplicate Titles)**:
  - **移除重複卡片標題**：移除 `<c-card>` 內部重複顯示的「同文堂繁簡轉換器」卡片標題，標題全頁唯一由頂部 H1 統率，杜絕雙重疊床架屋。
  - **清除冗餘套版贅詞**：移除頁面頂部套版廢話說明（如「使用同文堂映射在簡體與繁體中文之間轉換文本。」）與黃色分割線，大幅縮減頂部空隙（由 40px 緊湊收縮至 16px），讓真正的輸入與操作工具頂格呈現，貼近 2md 直覺極速的操作體驗。
- **全站全面改版為 2md.aiurl.tw / 2md.david888.com 品牌設計語彙 (Full-Site 2md Design System Adoption)**:
  - **以下方卡片大字規格為全站基準**：徹底消除組件間割裂與字體忽大忽小，將工具卡片的大氣大字（標題 `1.85rem`、內文 `1.02rem`）推廣為全站排版標準。
  - **全站基底元件重構**：
    - 全域 Naive UI 主題 (`themes.ts`)：全站 `fontSize` 調升為 `16.5px`，選單高度 `44px`，按鈕與輸入框高度擴大為 `42px`~`50px`，邊框圓角標準化。
    - 全域卡片元件 (`c-card.vue`)：全面採用 2md 暖金色 (`#C9AD6A`) 1.5px/2px 邊框、柔和投影 (`0 8px 24px rgba(79, 58, 14, 0.08)`)、內文字級調升至 `1.02rem`、標題提升至 `1.45rem` (700 粗體)。
    - 全域輸入元件 (`c-input-text.vue`)：輸入框與文字區塊字級統一升至 `1.05rem`（約 17.3px），標籤升至 `1.05rem` 700 粗體，邊框改為 1.5px 2md 質感邊框。
    - 全域按鈕規格 (`c-button.theme.ts`)：中型按鈕調升至 `16.5px` (高 42px)，大型按鈕調升至 `18px` (高 48px)。
  - **側邊導航全面 2md 化 (`CollapsibleToolMenu.vue` & `base.layout.vue`)**：
    - 分類標題提升至 **`1.15rem`（約 19px，750 粗體）**，文字大氣清晰。
    - 工具項目提升至 **`1.05rem`（約 17.3px，600/750 粗體）**，選中狀態以 Saffron 番紅花黃高亮突顯。
    - 統計標籤升級為 `0.88rem`，麵包屑與工具總數皆擴大至 `1.05rem`。
  - **工具版面與推薦區塊全域大字化 (`tool.layout.vue`)**：
    - 頁面大標調至 `2.3rem` (750 粗體)，說明文字調至 `1.08rem`，暖金分割線加厚至 3px。
    - 推薦工具大標調至 `1.75rem`，副標題「再試試這些工具，探索更多可能。」調至 `1.05rem`，與卡片大字完美和諧。
  - **同文堂轉換器 (`tongwen-converter.vue`) 全面呼應**：
    - 附註說明 (`.note-text`) 放大至 **`1.02rem`（約 17px，600 粗體）**，文字顏色與下方卡片說明等同清晰。
    - 文本輸入框、操作鈕、分段膠囊按鈕全數採用 `1.05rem` ~ `1.15rem` 大字規格。
- **同文堂繁簡轉換器 (`tongwen-converter`) UX 現代化重構**:
  - **全站中英文字體統一重構**：嚴格依規範設定全站中文字型採用 `Gen Jyuu Gothic`（源柔黑體），英文字型與數字優先採用 `'JetBrains Mono', 'Maple Mono'`。更新 `index.html` 關鍵字型預載入 (`preload`)、全域 `App.vue`、`themes.ts` Naive UI 全域字型設定及各工具字體堆疊。
  - **嚴格整合 2md.aiurl.tw / david888.com 品牌設計語彙**：全站調色盤深度綁定 `activePalette`（淺色模式暖奶油 `#FFF9E8`、2md 濃墨黑 `#2B251A`、2md 深海軍藍 `#17324D`、暖金邊框 `#C9AD6A`；深色模式午夜藍 `#101B27`、番紅花黃 `#FFB010`、海軍藍卡片 `#172636`），徹底移除 Tailwind Slate/Zinc/Amber 雜色，達到全站視覺和諧統一與 WCAG AAA 頂級可讀性對比度。
  - **貼上自動切換至結果 (Auto-switch on Paste)**：不論是快捷鍵貼上 (`Cmd+V / Ctrl+V`) 或點擊 `[ 貼上剪貼簿 ]`，皆自動轉換並立即切換至結果頁面，使用者貼上後複製按鈕即刻映入眼簾，達成「貼上 $\rightarrow$ 複製」極短物理鏈。
  - **平鋪式方向切換 (Tiled Direction Buttons)**：徹底揚棄層層堆疊的下拉選單，改用直覺平鋪之分段膠囊按鈕（`簡體 ➔ 繁體` / `繁體 ➔ 簡體` 及 `⇄` 對調鈕），一鍵即刻切換。
  - **單一統合控制頂列 (Unified Header)**：消除破碎割裂的多層嵌套標籤與控制列，將方向切換與視圖切換（`原始文` / `轉換結果 ✓`）收斂至同一水平行，大幅降低垂直視野干擾。
  - **移除失控之 `autosize`**：全面改為受控高度（`min-height: 320px; max-height: 55vh; overflow-y: auto !important`），徹底杜絕貼上數千行文章時撐爆瀏覽器與版面的問題。
  - **即時文本 HUD 統計**：於工具列即時顯示行數與字符數（`X 行 · Y 字`），分頁標籤動態反映行數與完成標記（`✓`）。
  - **使用者偏好持久化**：使用 `@vueuse/core` 之 `useStorage` 記憶繁簡轉換方向，下次開啟頁面無需重新設定。
  - **完備單元測試**：更新測試套件並覆蓋平鋪按鈕、貼上自動切換、剪貼簿讀取與 HUD 統計。

## Version 2026.10.25

### Runtime & Security Hardening
- **容器建置基底與 Node.js 執行期升級至 Node.js 26 (`v26.12.1`)**:
  - `Dockerfile` 建置階段基底更新為 `node:26.12.1-alpine`。
  - `.nvmrc` 更新為 `26.12.1`，同步升級 GitHub Pages CI/CD 建置環境。
  - 全面啟用最新 V8 引擎，加速 Vite 前端打包與靜態預渲染（Prerender）建置流程。
  - 完整防護 October 2026 官方安全公告 CVE（包含 CVE-2026-111497 Brotli 解碼器越界寫入 RCE 漏洞、CVE-2026-105482 DNS 截斷、CVE-2026-105483/106069 TLS 主機名檢查繞過）。

## Version 2026.10.22

### Features & Enhancements
- **WCAG 色彩對比檢測器 (`color-contrast-checker`)**:
  - 新增「設計色彩 (`design`)」分類專業工具：嚴格依據 W3C WCAG 2.1 標準即時檢測前景色與背景色的相對亮度與色彩對比度（1.00:1 ~ 21.00:1）。
  - **五大 WCAG 指標即時判讀**：涵蓋 AA 大字體 (`≥ 3:1`)、AA 一般文字 (`≥ 4.5:1`)、AAA 大字體 (`≥ 4.5:1`)、AAA 一般文字 (`≥ 7:1`) 及 WCAG 2.1 SC 1.4.11 非文字 UI 元件與圖示 (`≥ 3:1`)，嚴格修正邊界門檻判定 (`>=`)。
  - **智慧極端低對比防護底襯 (`isPoorContrast`)**：當色彩對比度 `< 3:1` 時，主看板自動啟用高對比安全底襯，確保在同色或極端配色下依然 100% 清晰可讀。
  - **雙模式 (HSL / RGB) 精確微調與取色**：支援原生取色器、HEX 即時鍵入、點擊複製色碼、Chromium 螢幕吸管 API (`window.EyeDropper`)，以及 HSL（色相彩虹軌道、飽和度、明度）與 RGB 雙向無縫即時聯動。
  - **智慧無障礙修正建議 (Smart Auto-Fix Suggestions)**：未達標時保持原始色相 (Hue) 與飽和度 (Saturation)，以步進演算法搜尋距離最近且能通過 AA (4.5:1) 與 AAA (7.0:1) 的推薦前景色與推薦背景色，支援一鍵點擊快速修正套用。
  - **常用色票庫與自訂儲存**：內建 4 組 2md 與經典無障礙配色，支援使用 `@vueuse/core` 本地持久化儲存 (`useStorage`)、一鍵對調色彩 (`Reverse colours`)、複製標準 CSS 變數，並可單鍵刪除色票。
  - **即時排版與 UI 元件預覽**：提供可直接編輯之 24px 大字體、16px 正文、實心按鈕、外框按鈕、狀態標籤與輸入框即時視覺預覽，完全符合 `impeccable` 工藝品質規範。
  - **單元測試與型別安全**：全套模型純函式覆蓋 28 組單元測試，包含邊界門檻與自動修正演算法，並達成 TypeScript 零錯誤。

- **WCAG AA/AAA 色彩方案與 2md 設計語彙整合 (`2md.aiurl.tw`)**:
  - 重構全站淺色與深色調色盤 (`src/theme/palette.ts`)，引進 `https://2md.aiurl.tw` 經典番紅花黃 (`#FFB010` Saffron)、暖奶油 (`#FFF9E8` Warm Cream)、米黃畫布 (`#FFF0CC` Canvas)、深青海軍藍 (`#17324D` Deep Blue)、陶土磚紅 (`#A9471D` Clay) 與濃墨黑 (`#2B251A` Ink)。
  - 全站文字色彩嚴格符合 WCAG AA/AAA 標準（主要內文對比度達 14.45:1，次要文字 ≥ 7.0:1，黃底黑字對比度達 8.30:1，杜絕任何淺色背景低對比或黃底白字問題）。
  - 深色模式採用深邃午夜海軍藍 (`#101B27` 背景 / `#172636` 卡片表面)，搭配暖奶油白文字 (13.5:1) 與番紅花黃高對比按鈕/文字 (8.39:1)。
  - 桌布預設改為關閉（儲存鍵升級為 `isBingWallpaperEnabled:v2`，預設為 `false`，預設呈現乾淨暖雅之 2md 米黃畫布底色），預設卡片透明度提升至 `0.95`。
  - 優化 UnoCSS 配置、選單、按鈕、卡片 (`c-card`)、工具卡片 (`ToolCard`)、彩色卡片 (`ColoredCard`) 與指令面板 (`CommandPalette`)，全面消除低對比文字與透明度過低問題。

- **智慧電視 (Smart TV) 瀏覽器深度相容性優化**:
  - **建置目標相容性升級**：`vite.config.ts` 建置目標調整為 `['es2020', 'chrome80', 'safari14']`，兼顧含 BigInt 字面值之離線 OCR 模組與舊型智慧電視 WebView / 舊版瀏覽器核心。
  - **全域關鍵 Polyfill**：`index.html` 內嵌 `globalThis`、`Object.hasOwn`、`String.prototype.replaceAll`、`Array.prototype.at`、`String.prototype.at`、`Promise.allSettled` 與防崩潰之 `ResizeObserver` 輕量相容層。
  - **WebMCP 外掛非同步延遲載入**：將 40 組重型 WebMCP 工具延遲至首屏渲染後非同步註冊並增加例外防護，避免電視晶片卡頓或加密函式庫例外導致應用白畫面。
  - **時區解析防崩潰**：以純函數 `getZonedTimeParts` 取代高頻率 `new Date(toLocaleString())`，安全處理 `formatToParts`，快取 `Intl.DateTimeFormat` 實例，時鐘指針 60fps 平滑旋轉零記憶體震盪；加入安全時區驗證與回退，防止 `localStorage` 異常時區導致 `RangeError: Invalid time value`。
  - **TV 全螢幕回退相容 (Pseudo-Fullscreen)**：針對多數電視瀏覽器限制原生 `requestFullscreen` 的問題，實作視窗置頂全螢幕回退模式，支援遙控器移動游標、觸控或按鍵喚醒控制列，並支援 `Escape` 鍵退出。
  - **CSS 相容性降級處理**：移除 `inset`，補充 `top/right/bottom/left`；在所有 `clamp()`、`min()` 與 `aspect-ratio` 前加入固定像素與視窗單位回退尺寸；時鐘指針以直接行內樣式 `rotate(${deg}deg)` 取代 CSS 變數插值，支援所有舊版 Webkit/Blink 電視瀏覽器。
  - **網址結尾斜線相容**：強化 GitHub Pages 路由尾斜線 (`/online-clock/`) 正規化比對，防止推薦清單與最近使用工具判定失效。

- **搜尋體驗優化 (搜尋「time」精準召回線上時鐘)**：
  - 擴充 `online-clock` 關鍵字，納入 `time`、`clock`、`online-clock`、`timer`、`watch`、`digital`、`analog`、`flip`、`timezone`、`ntp`、`時鐘`、`時間`、`線上時鐘`、`翻頁時鐘`、`數位時鐘`、`模擬時鐘`、`電子鐘`、`網路校時`。
  - 在分類導航中將 `onlineClock` 調整至「測量度量」(measurement) 分類首位。
  - `useFuzzySearch` 支援響應式 `MaybeRef<Data[]>` 資料源。
  - 指令面板 (Command Palette) 搜尋結果提升權重與排序邏輯，對完全吻合與前綴吻合進行 Tier 0/1 優先置頂，分類上限擴充至 12 筆並支援長清單滾動。

## Version 2026.10.18

### Features
- **data-deidentification**: 全新整合移植開源專案 `dean9703111/data-deidentification`（MIT 授權，由 Dean Lin 原創），打造 100% 純前端、零伺服器外傳之「文件個資去識別化與雙向還原」專業工具：
  - **台灣在地與國際格式個資偵測**：支援台灣繁體中文姓名（語境排查與停用詞）、身分證字號（檢核碼）、手機/市話、台灣地址、統一編號（新舊制檢核碼）、公司行號名稱；國際格式支援電話（`libphonenumber-js`）、信用卡（Luhn 檢核）、美國 SSN、IBAN 銀行帳號、IPv4/IPv6、出生日期等 15 種標準規則，並支援自訂正則表達式（RegExp）與即時測試。
  - **多元遮罩模式與統計保留**：支援隨機防偽編碼（`[類別:hex]`）、類別佔位（`[類別]`）、公文式空白佔位（`○○○`，保留字數節奏與符號），以及統計用部分保留（如身分證前兩碼、手機前四碼、Email 網域 `@gmail.com`）。
  - **多格式無損排版改寫**：支援純文字/Markdown、Word (`.docx`，直接改寫文字節點，表格與樣式不破壞)、Excel (`.xlsx`，儲存格字串清洗與共用字串回收)、PDF (文字座標擷取與重建，內嵌 Noto Sans TC 稀疏字型子集防止檔案膨脹)。
  - **掃描檔 OCR 與版面重建**：針對無文字層之掃描 PDF，整合瀏覽器端離線 Tesseract（繁中 `chi_tra` + 英文 `eng` 模型），具備自動傾斜校正 (Deskew)、表格框線重繪、勾選框（☐/☑）幾何重繪與保留非文字圖片功能。
  - **可逆雙向還原機制**：支援產生符合 RFC 4180 標準且含 UTF-8 BOM 之 CSV 對照表（`*.mapping.csv`）；日後上傳去識別化文件與 CSV 編碼表，即可原位還原原始資料。
  - **批量打包與人工覆核**：支援單次最多 10 個文件混合處理、單檔 100MB 記憶體上限防呆、視覺化所見即所得預覽、點擊取消/加回、圈選文字手動標記、整批共用編碼與 ZIP 打包下載。
  - **相容與效能優化**：CSS 樣式完全命名空間隔離，防止影響全站；支援深色/淺色主題自適應；11 套單元與整合測試（199 個測試案例）全數綠燈通過。
  - **UX 優化 (導航與上傳體驗)**：在去識別化工作區頂部顯眼處新增「← 返回上傳區」導航按鈕，隨時可返回初始上傳與範例頁；新增「＋ 上傳新檔案」快捷按鈕，在工作區內即可直接開啟原生選檔視窗並置換/新增檔案；支援全工作區直接拖曳放開 (Drag & Drop) 檔案載入；載入體驗範例時免除未下載彈窗警告，解決原專案進入後無法輕易跳離或重新選檔的困擾。
  - **UX 優化 (內建使用說明與介面乾淨化)**：新增全內建式「使用說明」分頁，完整收錄情境說明、方案比較表、操作步驟與 12 則常見問答，完全移除所有外部跳轉連結；全面移除頁尾外連與開源改編字樣，保持工具介面極簡、專業與站內一致體驗。

## Version 2026.10.16

### Features
- **design**: 新增「設計色彩」(Design & Colors) 一級分類導航，將調色盤靈感庫 (`find-color`) 與色彩轉換器 (`color-converter`) 移入專屬分類，並支援 9 國語系國際化。
- **find-color**: 
  - **2000–2026 潘通年度代表色 (Color of the Year)**：收錄 2000 年 Cerulean Blue 至 2026 年 Cloud Dancer 共 27 款官方年度色，並為每一款量身打造 Light / Dark 模式兼備的情境網頁配色方案。
  - **7 大色系族群 (Color Families)**：擴充收錄紅 (Reds)、橙 (Oranges)、黃 (Yellows)、綠 (Greens)、藍 (Blues)、紫 (Purples)、中性色 (Neutrals) 7 大核心色系，提供頂級設計與插畫靈感。
  - **側欄浮動釘選與懸浮預覽窗 (Sticky Floating Preview)**：修復滾動時預覽模型消失問題，透過 `align-items: start` 與 `align-self: start` 確保側欄在長清單瀏覽時全程保持吸頂浮動；並新增「展開懸浮大窗」互動彈窗與右下角常駐浮動操作按鈕 (FAB)，手機與桌面端均可隨時呼叫預覽。
  - **潘通關鍵字搜尋**：新增「潘通」、「年度色」、「流行色」、「pantone」、「coty」以及年份數字的即時中文與多欄位檢索。
- **color-converter**:
  - **CSS 英文色名精確標註與近似色警告 (CSS Color Name Precision & Approximation)**：精準區分 W3C CSS 官方 148 款標準命名色彩與非標準色彩之近似色。當輸入非標準色（如 `#3498DB`、`#1B4429`、`#1EA54C`、`#AABBCC`、`#FA4616`、`#0033A0`）時，欄位明確標示為「`NAME (近似):`」，並於下方呈現高識別度警告卡片，展示該色名標準定義色碼（如 `dodgerblue` 標準為 `#1E90FF`）、輸入色 vs 標準色之並列色塊、與 CIEDE2000 色差 $\Delta E$ 數值，明確提醒開發者若直接在 CSS 中撰寫色名，瀏覽器將渲染標準色碼而非原輸入色，並提供一鍵「套用標準色碼」、「複製純色名」、「複製標準 HEX」操作；若輸入完全吻合標準 CSS 色名則標註為「`NAME (精確):`」並以綠色徽章標明可安全於 CSS 中使用。
  - **純前端 CIEDE2000 (Delta E 2000) 演算法**：完全於瀏覽器端基於 Sharma 等人 (2005) 標準公式計算色差，毫秒級匹配標準塗布配方色庫 (Formula Guide Coated) 與年度代表色。
  - **色彩差異感知評級與雙拼色塊**：提供輸入色 vs 潘通建議色之 Split Swatch 對比預覽，呈現 Delta E 數值與「極高 / 佳 / 接近 / 感知有色差」感知評級，並支援一鍵套用與色號/Hex 快速複製。
  - **螢幕吸色滴管 (Screen EyeDropper API)**：整合原生 EyeDropper API，支援一鍵直接在桌面任意螢幕畫面上吸取色彩。
  - **畫布截圖滴管 (Canvas Screenshot Dropper & 8x 放大鏡)**：支援拖曳上傳截圖或以 `Cmd+V` / `Ctrl+V` 貼上剪貼簿截圖，搭配 8 倍像素級放大鏡輔助微調，精準擷取任意像素色彩與記錄歷史選色。

### Bug Fixes
- **color-converter (組件白畫面修復)**：修復 `color-converter.vue` 在組件初始化階段呼叫 `updateColorValue` 時因 Temporal Dead Zone (TDZ) 存取未就緒的 `pantoneMatches` 變數導致之 `ReferenceError: Cannot access 'g' before initialization` 白畫面錯誤，徹底理順響應式變數與計算函式的宣告順序。
- **find-color (WCAG 可讀性標準修正)**：徹底修復「快速複製色組」按鈕在淺色背景下因淡黃字體 (`#ecd9ac`) 造成的視覺辨識困難問題（原對比度僅 1.2:1），重構為高對比深石板藍外觀 (`#0f172a` 背景配 `#ffffff` 純白文字，對比度達 19.5:1，遠超 WCAG AAA 7:1 標準），並針對深色模式提供精美毛玻璃白底設計與微互動效果。

## Version 2026.10.12

### Features
- **deploy**: 正式網站改由 GitHub Pages Actions 部署。每次推送至 `main` 後自動建置，支援自訂網域根路徑、預渲染網址與 Vue Router 404 備援。
- **deploy**: 移除舊託管平台設定、專用環境變數與過時部署文件，統一以 GitHub Pages workflow 管理靜態網站發布。
- **pwa**: 新增 App 風格的版本更新提示。新版下載完成後顯示「有新版本可用」，提供「稍後再說」與「立即更新」，由使用者確認後啟用新版並重新載入頁面。
- **pwa**: 開啟頁面時檢查版本，並每小時、回到前景與恢復連線時檢查更新；支援繁體中文、英文及深淺色介面。

### Bug Fixes
- **pwa**: 將 Service Worker 改為提示更新模式，移除偵測新版後自動啟用與強制重載，讓使用者能先完成目前操作。

## Version 2026.09.21

### Features
- **bip39-generator**: 新增中文助記詞規範與非英語系錢包相容性動態提示。
  - **中文單字規範說明**：依據比特幣官方 BIP-39 規範，繁體與簡體中文字庫由 2,048 個標準「單字」（單一漢字）組成並以半形空格分隔。當使用者選取中文時動態顯示說明，消除對單字而非詞彙排版的疑慮。
  - **主流錢包相容性警示**：選取非英語語系（繁中、簡中、日語、韓語、法語、西班牙語等）時動態跳出提醒，告知主流軟硬體錢包（如 MetaMask、Ledger、Trezor）主要以英文（English）為最高相容標準，強烈建議真實資產儲存優先使用英文助記詞，防止跨錢包還原時因 Unicode 正規化（NFKD）或未支援中文字庫而導致無法還原。
  - **多語系與自動化測試**：繁體中文與英文 locale 完整支援，並新增 `bip39-generator.test.ts` 測試案例，修復 WebMCP BIP-39 工具字典型別定義。
- **ocr-scanner**: 新增基於 WebGPU 與 ONNX Runtime Web 的瀏覽器端離線文字識別與 2D 表格幾何重構工具。
  - **PP-OCR 繁簡中文辨識**：採用 DBNet 文字偵測與 SVTR 文字辨識雙模型，支援純客戶端離線運算與 WebGPU 硬體加速。
  - **2D 幾何表格重構**：自動偵測表格行列交集，支援將識別結果即時匯出為 Markdown、CSV 與 HTML 表格。

## Version 2026.09.11

### Features
- **webmcp**: 大規模擴充 WebMCP (Web Model Context Protocol) 執行庫，新增 21 款高價值前端純函數 AI 工具（工具總數擴增至 39 款）。
  - **Excel 專用抗 BOM CSV (`convert_to_excel_csv`)**：支援將 CSV 文字、JSON 物件陣列或多位元組編碼二進位檔案轉換為開頭含 UTF-8 BOM (`\uFEFF`) 的 CSV，徹底根治 Windows Excel 開啟中文亂碼問題，並回傳 Base64 Data URL 供直接下載。
  - **DevOps 與設定格式轉換**：
    - `convert_docker_run_to_compose`：將 `docker run` 指令智能轉換為 `docker-compose.yml`。
    - `convert_data_format`：支援 JSON ↔ YAML ↔ TOML ↔ XML 四種主流資料與設定格式任意雙向無損互轉。
    - `prettify_sql`：支援 MySQL, PostgreSQL, SQLite, BigQuery 等多種 SQL 方言美化與關鍵字排版。
    - `convert_markdown_to_html`：將 Markdown 渲染為純淨標準 HTML。
  - **網路維運與通訊**：
    - `calculate_ipv4_subnet`：精確計算 CIDR、子網遮罩、可用主機範圍與廣播地址。
    - `parse_phone_number`：整合 Google libphonenumber，支援 E.164、國際/國內格式化與國別有效性驗證。
    - `parse_user_agent`：解析瀏覽器核心、版本、作業系統與裝置型號。
    - `lookup_http_status`：依狀態碼或關鍵字檢索標準 HTTP 狀態碼與定義。
  - **密碼學、安全與排程**：
    - `parse_crontab_expression`：驗證 Cron 表達式並生成人類易讀的時間說明。
    - `validate_iban`：校驗國際銀行帳號 (IBAN) 模數 97 檢查碼與提取 BBAN。
    - `bcrypt_tool`：支援 Bcrypt 密碼雜湊計算與明文比對。
    - `generate_hmac`：支援 SHA256 / SHA512 / SHA1 / MD5 密鑰簽章計算。
    - `totp_tool`：生成或驗證 6 位數 Google Authenticator 雙因素驗證碼，並支援密鑰生成。
  - **數據與實用工具**：
    - `diff_json`：精確比較兩份 JSON 的結構差異（新增、刪除、修改）。
    - `convert_datetime`：Unix Timestamp、ISO 8601、RFC 3339 跨格式與時區轉換。
    - `convert_list_format`：多行清單轉逗號分隔、SQL `IN (...)` 語句、排序與去重。
    - `generate_qr_code`：將文字/網址轉為 SVG 向量或 Base64 PNG QR Code。
    - `analyze_text_statistics`：統計字元數、單字數、中文字數、Byte 體積與預估閱讀時間。
    - `convert_color`：HEX、RGB、HSL、CMYK 跨格式精確轉換與對比度/明度計算。
    - `html_entities_codec`：HTML 實體字符轉義與還原。
  - **自動化測試與瀏覽器相容性**：所有新增工具均通過 Vitest 單元測試（36 項測試全數 PASS），並以純 Web API 與 Base64 實作，確保 Vite 與 PWA 前端構建零相容性問題。

## Version 2026.09.05

### Features
- **epub-editor**: 新增電子書頁面留白（邊距）自訂設定與中文垂直書寫（直排）排版留白最佳化。
  - **自訂頁面邊距 (Page Margins)**：支援「無留白 (0)」、「極窄 (0.3em/0.5em，推薦直排)」、「適中 (1.0em/1.2em)」、「寬鬆 (1.8em/2.0em)」預設檔與自訂上下/左右邊距滑桿。將 `@page` margin 與 `html` padding 歸零，只在 `body` 套用一次留白；閱讀器自身邊界仍由閱讀器設定決定。
  - **直排排版優化 (Vertical Layout Optimization)**：清除 `<p>` 四邊 margin、調整標題間距，僅解除 `body` 與直接子層排版容器的 `max-width` 限制，保留圖片等內容元素的尺寸限制。
  - **即時預覽與歷史記錄同步**：預覽與輸出共用直排段落、標題間距，無留白預覽不再額外補 padding。預覽為文字排版示意，實際頁數受原書與閱讀器影響。新轉換紀錄保存留白模式、自訂數值及直排優化設定，舊自訂紀錄標示未保存數值。
  - **既有設定相容**：讀取舊 localStorage 設定時合併新欄位預設值，保留使用者已有選項。

## Version 2026.08.19

### Features
- **webmcp**: 全面支援 W3C WebMCP (Web Model Context Protocol) 瀏覽器原生 AI Agent 執行標準。
  - **原生標準對接**：符合 W3C 草案規範與 Chrome 146+ 的 `document.modelContext` 原生標準，讓 AI Agent（如 Cloudflare BrowserRun、Browser-use、Stagehand、Chrome 內建 AI 等）進入站點後，可直接以 RPC Tool Call 呼叫前端工具函式，無需 DOM 爬取或模擬點擊。
  - **17+ 款純前端工具支援**：涵蓋同文堂繁簡轉換 (`convert_chinese_text`)、UUID (`generate_uuid`)、ULID (`generate_ulid`)、Base64 編解碼 (`base64_encode`/`base64_decode`)、雜湊計算 (`hash_text`)、命名轉換 (`convert_text_case`)、Slug 生成 (`slugify_string`)、JSON 格式化/壓縮 (`format_or_minify_json`)、JWT 解析 (`inspect_jwt`)、Chmod 權限計算 (`calculate_chmod`)、BIP39 助記詞 (`generate_bip39_mnemonic`)、RSA 金鑰 (`generate_rsa_keypair`)、SafeLink 解碼 (`decode_safelink`)、URL 編解碼 (`url_encode_decode`)、密碼強度分析 (`analyze_password_strength`)、Lorem Ipsum (`generate_lorem_ipsum`) 與全站工具檢索 (`list_888_tools`)。
  - **零伺服器開銷與 100% 本地隱私**：所有工具直接在訪客瀏覽器沙箱內 0 延遲完成計算，運算資料完全不落地。
  - **全域外掛與 Composable 支援**：提供 `src/plugins/webmcp.plugin.ts` 全域自動載入與 `useWebMcp` composable，並於 `index.html` 注入 `<meta name="webmcp:enabled" content="true" />`。
  - **AI 發現檔與技能更新**：同步更新 `public/llms.txt`、`SKILL.md` 與 `README.md`，完整描述 WebMCP 工具呼叫與 Cloudflare Dashboard Edge WebMCP 啟用步驟。

## Version 2026.08.09

### Features
- **seo/llms.txt**: 新增 `/llms.txt` 自動生成機制。
  - 在 `scripts/generate-discovery.mjs` 中整合 LLM Discovery ([llmstxt.org](https://llmstxt.org/)) 規範，每次 `pnpm build` 時自動掃描全站所有工具與語系說明，生成符合 Markdown 規範的 `public/llms.txt` 網站導覽檔，大幅提升 AI LLM、AI Agent 與 AI 搜尋引擎對全站工具的檢索與推薦能力。

## Version 2026.07.30

### Features
- **home/tools**: 新增「最近使用的工具 (Recently Used Tools)」首頁自動記憶與標題高對比顯示。
  - **自動造訪追蹤**：於 Vue Router 全域 `afterEach` 鉤子與 `ToolCard` 點擊事件自動補捉所有工具頁面路由，寫入 `localStorage` (`recentToolsPath`)，造訪過即會在首頁自動浮現「最近使用的工具」專區。
  - **標題清晰度修復**：修復「全部工具」、「最愛工具」、「最近使用的工具」標題在 Bing 背景桌布與淺/深色模式下的文字對比度 (`text-shadow` 陰影與深色字體)，解決標題文字看不清的問題。
- **fonts**: 整合預設中英文高質感字體 (`GenJyuuGothic-Medium.woff2` 源柔黑體與 `JetBrainsMono-Medium.woff2`)。
  - 將源柔黑體 (`GenJyuuGothic-Medium.woff2`) 加入專案 `public/fonts/` 目錄並設定全站 `@font-face` 預設字型族群，同時將其加入 `epub-editor` 的內建嵌入字型選項中。

### Bug Fixes
- **epub-editor**: 完全對齊 HelloRuru/tools 官方標準實作，修正直排 EPUB 翻頁方向 (`page-progression-direction="rtl"`)、輸出檔名命名與 OPF 元數據維護。
  - **OPF 元數據零破壞保護**：完全移除 `updateOpfMetadata` 對 OPF XML 的 DOMParser 重新解析與導出，保留原書所有 `<dc:title>`、`<dc:creator>` 等內部結構不被污染破壞。
  - **檔名命名修正**：改為直接基於上傳的原始 EPUB 檔名 (`file.name`) 進行簡轉繁與後綴拼接（如 `原檔名（繁・詞彙・直排）.epub`）。
  - **OPF 重構**：重構 `updatePackageDirection` 邏輯，精準只於 OPF 的 `<spine>` 元素注入 `page-progression-direction="rtl"`，不再污染根層 `<package>` 標籤（避免因相容性破壞 EPUB2 閱讀器解析）。

## Version 2026.07.28

### Bug Fixes
- **mobile/search**: 修正手機版搜尋面板被側欄限縮、半透明疊字與點選結果無法跳轉的問題；搜尋視窗改由頁面根層顯示，並確保手機任一時刻只掛載一個搜尋元件。
- **epub-editor**: 修正 EPUB 轉換為直式排版時翻頁邏輯（RTL）無效的問題。
  - 當設定為直行排版時，自動將原始 EPUB 套件版本升級為 `<package version="3.0">`，確保電子書閱讀器（如 Apple Books、Readmoo 等）能正確支援並套用 `page-progression-direction="rtl"` 由右至左翻頁規範。
  - 重構 OPF `<spine>` 屬性置換邏輯，避免舊有翻頁方向屬性殘留或置換失敗。

## Version 2026.07.13

### Features
- **p2p-chat**: 新增限時訊息撤回功能。文字、圖片與檔案發送後 2 分鐘內可由發送者撤回，並同步更新所有目前在線的聊天室成員。
  - 封包加入穩定訊息 ID，支援多人 WebRTC Mesh 廣播。
  - 撤回封包驗證來源 peer，只允許原作者撤回自己的訊息。
  - 處理 E2EE 非同步解密期間的撤回競態，並維持訊息不經伺服器儲存的設計。
  - 離線成員、已下載檔案、截圖或複製出去的內容無法被遠端收回。
- P2P 密聊改用固定 Room ID 搭配 Cloudflare Durable Object signaling：房間不再綁定房主或單一 Peer ID，A 離開或重整後，仍可透過同一房間網址重新加入；signaling 只暫存在線成員，不保存聊天內容。
- 撤回訊息改用「系統訊息」標籤、↩ 符號與虛線框顯示，與使用者實際輸入的訊息清楚區分。
- Telegram 經典塗鴉背景改用獨立模糊背景層、低透明度與半透明遮罩，避免圖案穿透干擾訊息文字。
- 背景裝飾層不再擴張聊天容器，並隱藏橫向溢出，避免主題背景造成不必要的水平捲軸。
- 補充 P2P Chat 架構文件，說明靜態前端、Cloudflare Worker、Durable Object 與瀏覽器 WebRTC 的分工，以及目前不使用 R2/KV 儲存聊天內容的原因。

## Version 2026.07.09

### Features
- **p2p-chat**: 新增「P2P 網頁即時密聊」工具，使用 PeerJS (WebRTC) 建立瀏覽器直連，整合 Web Cryptography API (AES-GCM-256) 進行本地端到端加密 (E2EE)。支援分享帶連線參數的邀請連結，並支援傳送 2MB 以下的圖片與檔案。本版本包含以下重要更新：
  - **多語系重構**：將所有硬編碼的對話提示與通知文字全面遷移至語系檔（英文/繁體中文/簡體中文），實現完美的國際化支援。
  - **多人 WebRTC Mesh 網狀連線**：支援多人同時在線！新加入成員會自動由 Host 房主廣播並建立成員間的端對端直連。
  - **聊天室線上名單**：側邊欄新增結構化的線上成員列表，標示連線狀態與 P2P 直連徽章。
  - **植物 Emoji 暱稱與快捷選擇器**：蔬菜水果暱稱自動配對相對應的 Emoji，且輸入框新增 😀 彈出式常用 Emoji 快捷網格面板。
  - **瀏覽器桌面推送通知**：新增 Web Notifications 支援，當有新訊息且頁面在背景隱藏時，會自動發送桌面通知。
  - **多行輸入與換行**：輸入框改為自動伸縮高度的 TextArea 容器，支援貼上長文，並支援 `Shift + Enter` 插入換行、`Enter` 直接送出。
  - **風鈴和弦提示音與開關**：採用 Web Audio API 重新合成了優雅的雙音階 chime 提示音，並在側邊欄提供開啟/關閉開關。
  - **邀請連結 ID 本地續存**：房主 Peer ID 會快取於本地 localStorage，網頁刷新或短暫斷線重連會自動請求沿用原 ID，確保已分享的邀請連結持續有效。
  - **Telegram 風格塗鴉對話背景**：預設採用 Telegram 經典塗鴉壁紙（自動適配深淺色模式），提供莫蘭迪藍、落櫻粉花、靜謐竹林等漸層底色，並支援輸入自定義圖片網址。
  - **貼圖與截圖黏貼傳送**：支援剪貼簿貼圖！在對話視窗內直接按下 `Ctrl+V` / `Cmd+V` 即可自動讀取剪貼簿截圖並上傳傳送。
- **branding**: 將全站標題由 `Tool.David888.com` 與 `888 Tool` 更改為 `DAVID888 TOOL`，中文語系下自動顯示為 `DAVID888 TOOL 工具箱`，並全面更新首頁、側邊欄與各工具頁的網頁標題、OG 標籤與 Meta 說明，突顯其作為「綜合工具箱」的定位。
- **seo/ssg**: 新增 build-time 預渲染流程，在打包 (`pnpm build`) 完成後，自動透過 Playwright Chromium (繁體中文/台北時區) 預渲染全站所有 115 個工具路由，產出高 SEO 友善度的 HTML。
- **seo/structured-data**: 新增自動注入 JSON-LD 結構化資料。首頁注入 `WebSite` 與 `ItemList` 結構；每個工具路由頁面注入對應的 `SoftwareApplication` 結構；About 頁注入 `AboutPage` 結構。
- **build**: 將預渲染流程整合至 `package.json` 中的 `build` 指令，保證每次打包皆會自動產生高 SEO 友善度的靜態 HTML 檔案。

## Version 2026.07.07

### Features
- **discovery**: 新增 build-time discovery 生成流程，於 `pnpm build` 自動產生 `/sitemap.xml`、`/.well-known/api-catalog` 與 `/robots.txt`。
- **seo**: 將站點 canonical source-of-truth 統一為 `https://tool.david888.com`，首頁、About 頁與各工具頁皆改為輸出一致的 canonical 與 `og:url`。
- **headers**: 在首頁回應新增 `Link: </.well-known/api-catalog>; rel="api-catalog"`，並對 `/.well-known/api-catalog` 明確輸出 `application/linkset+json`。
- **sidebar/ui**: 側邊欄改為兩態固定模式，支援「完整展開」與「窄欄 icon 模式」，不再完全隱藏；窄欄模式會保留工具 icon 導覽與最小設定入口。
- **home/ui**: 縮小左上品牌區塊、重整側欄資訊密度，並放大全站與首頁工具卡的標題/說明字級，改善掃讀與可讀性。
- **navigation/rwd**: 手機版導覽改為預設收合的 drawer，將搜尋移到上方工具列，並把 breadcrumb 移到內容區上方且補上首頁 icon。
- **repo**: 全站 GitHub 倉庫與 issue 入口統一改為 `https://github.com/tbdavid2019/888tools`，同步更新首頁、導覽列、command palette、`package.json` 與多語系文案。

### Bug Fixes
- **mobile/sidebar**: 修正手機版側欄 overlay 蓋住樹狀選單，導致 `測量`、`加密` 等分類無法正常展開的問題。
- **mobile/search**: 修正手機檢視下搜尋入口被側欄版面擠壓、難以操作的問題。
- **breadcrumb**: 放大 breadcrumb 字級並調整排列，避免工具頁上方導覽資訊過小。

### Chores
- **docs**: 補充 README 的 Agent Discovery / SEO 說明，記錄 sitemap、robots.txt、Content-Signal 與 API catalog 的生成與維護方式。
- **docs**: 補充 README 與 CHANGELOG，記錄首頁側欄兩態模式、mobile drawer / breadcrumb 調整、字級優化與倉庫路徑更新。

## Version 2026.06.25

### Features
- **meeting-captions**: `meeting-captions` 現在只保留單一 `Whisper Small` browser 路線，移除 `SenseVoice Small` 主流程與模型切換 UI。
- **meeting-captions**: 預設語言改為「中英混合 / 自動」，避免中英夾雜會議被固定中文 prompt 影響英文術語辨識。
- **meeting-captions**: 新增上傳音檔轉寫入口，支援瀏覽器可解碼的 WAV、MP3、M4A/AAC，會建立新的會議逐字稿並分段更新進度。
- **meeting-captions**: 調整介面資訊架構，將上方區塊標示為「現場字幕」，下方輸出區改為「會議逐字稿」，降低即時字幕與完整逐字稿的辨識混淆。
- **meeting-captions**: 保留 browser `Cache Storage` 持久快取，Whisper Small 首次下載後會留在本機瀏覽器；頁面維持低調的 `清模型` 與 `全清` 按鈕，並補上手機瀏覽器使用提醒。

### Bug Fixes
- **meeting-captions**: 保留 `Whisper Small` 作為舊版 fallback，不再把 WebGPU-only Whisper 當成主方案。
- **meeting-captions**: 將模型文案收斂成單一 `Whisper Small`，避免 UI 暗示還能切換其他 browser 模型。
- **app**: 移除啟動時自動 `caches.delete()` 的行為，避免每次進站都把模型 cache 清掉。

## Version 2026.06.23

### Features
- **meeting-captions**: 新增「即時會議字幕」工具，使用瀏覽器端本地 Whisper 模型進行麥克風近即時聽寫，支援延遲轉寫、上下文保留、暫停/繼續、歷史回看與 localStorage 保存。
- **meeting-captions**: 支援 Tiny/Base/Small/Medium Whisper 模型選單，頁面載入時會先預載模型，錄音開始後可直接收音並週期性轉寫。
- **meeting-captions**: 停止錄音時可自動下載完整 WAV 錄音檔，並保留逐字稿文字匯出與複製功能。
- **meeting-captions**: 新增 history 改名與清除功能，清除按鈕固定放在 history 面板底部，避免與 New 操作混在同一區。
- **meeting-captions**: 補齊繁體中文與英文 i18n 文案，包含按鈕、狀態、提示、錯誤訊息、prompt 與 confirm。
- **home**: 將 `meeting-captions`、`lyric-player`、`p2p-file-transfer`、`online-clock` 標記為最新工具，讓首頁 New / 最新工具區顯示最近 4 個工具更新。

### Bug Fixes
- **meeting-captions**: 改用 Web Audio PCM 捕捉與重採樣，避免 MediaRecorder WebM chunk concat/decode 不穩定造成轉寫失敗。
- **meeting-captions**: 修正工具頁被全站窄版 layout 壓縮的問題，改為 history + wide stage 的寬版桌面布局，並保留 RWD 單欄 fallback。
- **typecheck**: 修復多個既有工具的 TypeScript 型別問題，讓全站 `pnpm typecheck` 可通過。

## Version 2026.06.10

### Bug Fixes
- **theme**: 修正 Kanagawa Light/Dark 主題 token 映射錯誤，避免 light mode 誤用 dark palette，並讓 `c-card` 在亮色模式下改回正確的 Kanagawa 淺色玻璃背景。
- **world-clock**: 修正世界時間卡片未完整套用 Kanagawa 主題色的問題，統一本地時間卡與各洲時區卡片的背景、邊框、文字與分隔線色彩，並維持桌面版寬屏多欄排列。
- **cat-age-calculator**: 修正 dark mode 下表單標籤、單位字與結果提示字過暗導致難以閱讀的問題。
- **find-color**: 提升色票頁操作按鈕與快速複製 chip 的對比，避免淺色文字在深色卡片上難以辨識。
- **layout**: 修正 `qrcode-generator` 與 `svg-placeholder-generator` 在桌面版仍受窄欄限制的問題，改為寬屏雙欄配置。
- **sidebar/theme**: 修正 light mode 側欄、語系下拉、工具卡、輸入框、選單與程式碼區塊仍殘留 dark palette 的漏網樣式。
- **color-converter**: 修正 `Color 選擇器` 欄位在 light mode 下誤顯示深色背景，導致內容不可讀的問題。
- **fancy-text-generator**: 修正 `特殊字體產生器` 在 dark mode 下結果列硬編碼淺色背景過亮刺眼的問題。

### Features
- **svg-tools**: 重構 SVG 工具箱編輯器版面，改為寬屏雙欄配置，整理上傳/複製/下載操作區，並改善預覽區在桌面版的可用空間與 RWD 表現。

## Version 2026.05.26

### Features
- **p2p-file-transfer**: 新增「P2P 點對點傳檔」工具，支援透過 WebRTC 協定在裝置間直接傳送檔案，內建 PeerJS 自動信令與手動信令雙模式，並支援大檔案自動切割傳輸與背壓控制。
- **lyric-player**: 新增「AI 歌詞播放器」工具，支援本機 Whisper 模型下載與瀏覽器端推論，可上傳音訊後自動辨識歌詞、貼上既有歌詞做時間對齊，並支援 LRC 上傳、編輯、簡轉繁與匯出。
- **layout**: 為 `lyric-player` 新增寬版工具頁配置，避免多欄內容被全站預設 600px 版寬壓縮。
- **categories**: 將原本 `Images and videos` 拆分為「圖片」、「影片」、「音訊」，並新增「編輯區」分類，將 `Markdown to HTML` 與 `同文堂繁簡轉換器` 移入該分類。
- **ui**: 首頁側欄外觀改版，新增顯示設定區塊、統一暖色系主題、預設分類折疊、品牌字樣簡化為 `888 Tool`。
- **fonts**: 全站預設字體改為內建 `Maple Mono` variable webfont，並套用到 Naive UI 主題與全域介面。
- **layout**: 全工具頁桌面版統一改為寬版配置，改善 `svg-tools` 等多欄工具的可用空間，同時保留手機版單欄 RWD。

## Version 2026.05.20

### Features
- **editor-category**: 新增「編輯區」工具分類，並將 `html-wysiwyg-editor`（富文本編輯器）移入該分類。
- **find-color**: 新增「2026 流行色：數位色票庫」工具，提供 Pantone 2026 及 Pinterest 2026 流行色，支援 Light/Dark 模式切換、一鍵複製 HEX 色碼與首頁效果即時預覽。
- **find-color**: 擴充 Pantone 年度色資料庫，新增 2025 `Mocha Mousse` 與 2024 `Peach Fuzz` Light/Dark 配色，並將工具名稱調整為「潘通色票庫 / Pantone Palette Library」。
- **post-writer**: 新增「社群貼文排版」工具，支援 FB、IG、Threads 等社群平台的換行與排版轉換，提供 Magazine 雜誌風與 Broetry 體，支援字數限制計量與多平台行動端預覽模擬。
- **txt-to-epub**: 新增「TXT 轉 EPUB 小說產生器」工具，支援自動章節正則偵測、直書/橫書樣式、自訂封面以及字型子集化精簡與完整嵌入（滿血版）。
- **epub-editor**: 新增「EPUB 編輯器 / 轉換器」工具，支援本機解壓與打包，並全面重構為 HelloRuru 版的電子書排版優化與轉換功能：
  - 支援「繁體・詞彙（twp）」及「繁體・純字（tw）」雙 OpenCC 轉換模式。
  - 支援標點符號轉換（“...” 轉 「...」）。
  - 支援直書橫書翻頁樣式（縱書時自動寫入 spine progression rtl，CSS 注入 writing-mode 覆寫）。
  - 支援思源黑體、思源宋體、原俠正楷、jf 粉圓四款內置字型與自訂字型上傳，並提供「子集化精簡版」及「完整滿血版」嵌入模式。
  - 支援字體大小、行距、首行縮排微調。
  - 支援自訂封面圖片（預覽、替換與完全移除）。
  - 提供 HTML5 模擬閱讀器即時排版預覽，直書時可橫向滾動。
  - 保留內部原始碼編輯器與中繼資料編輯功能。
- **services**: 簡繁體轉換引擎全面升級至 OpenCC JS，新增支援字元對照與詞彙轉換兩大分支，並將其整合至同文堂繁簡轉換器、TXT 轉 EPUB 及 EPUB 編輯器中。

### Bug Fixes
- **ascii-text-drawer**: 修復當輸入框清空或在反向代理等跨域網域下，因 figlet 載入字型檔失敗而顯示「Current settings resulted in error」的錯誤。
- **epub-editor**: 修正預設字型（思源黑體、思源宋體、原俠正楷、jf 粉圓）載入失效問題，改為頁面掛載時動態注入 `@font-face` 設定，並在重設與卸載時正確清理。
- **find-color**: 改版配色展示卡，將各色角色的 HEX 色碼改為常駐顯示，新增單色快速複製與整組色票一鍵複製，並補上繁體中文與英文介面文案 fallback。
- **ui**: 修正導覽列（.navbar-wrapper）的 `z-index` 層級，確保語系選單下拉選單、搜尋面板不會被下方的 Bento 區塊阻擋。

## Version 2026.04.24

### Features
- **home**: added random Bing wallpaper background with glassmorphism effects
- **ui**: updated cards to Bento-style with 24px rounded corners and subtle shadows
- **ui**: implemented backdrop-filter blur on tool cards for better aesthetics
- **services**: added Bing wallpaper history crawler and random selection service
- **ui**: added user controls in the sidebar for Bing wallpaper (on/off) and card transparency slider
- **settings**: implemented persistent storage for user layout preferences
- **ui**: implemented global Bing wallpaper background across all 107+ tools
- **ui**: added frosted glassmorphism effect to the sidebar and top navigation for better readability
- **fix**: resolved layout rendering crash by correctly injecting store dependencies

## Version 2024.10.22-7ca5933

### Features
- **new tool**: Regex Tester (and Cheatsheet) (#1030) (f5c4ab1)
- **new tool**: Markdown to HTML (#916) (87984e2)
- **new-tool**: add email normalizer (#1243) (318fb6e)
- **new tools**: JSON to XML and XML to JSON (#1231) (f1a5489)
- **lorem-ipsum**: add button to refresh text lorem-ipsum (#1213) (e1b4f9a)
- **base64**: Base64 enhancements (#905) (30144aa)

### Bug fixes
- **favorites**: store favorites regardless of languages (#1202) (7ca5933)
- **emoji-picker**: debounced search input (#1181) (76a19d2)
- **format-transformer**: set overflow for output area width (#787) (b430bae)
- **jwt-parser**: prevent UI overflow on small screen (#1095) (dd4b7e6)

### Refactoring
- **regex-tester**: better description (7251700)

### Chores
- **sponsors**: fern sponsor banners (#1314) (f962c41)
- **readme**: updated logos (#1294) (6709498)

### Documentation
- **author**: updated author links (#1316) (1c35ac3)

## Version 2024.05.13-a0bc346

### Features
- **i18n**: added German translation (#1038) (2c2fb21)
- **new tool**: Outlook Safelink Decoder (#911) (d3b32cc)
- **new tool**: ascii art generator (#886) (fe349ad)
- **i18n**: get locales on build (#880) (dc04615)
- **i18n**: added vi tools translations (#876) (079aa21)
- **i18n**: added zh tools translations (#874) (9c6b122)
- **i18n**: added missing locale files in tools (#863) (7f5fa00)
- **i18n**: added vietnamese language (#859) (1334bff)
- **i18n**: added spanish language (#854) (85b50bb)
- **i18n**: added portuguese language (#813) (c65ffb6)
- **i18n**: added ukrainian language (#827) (693f362)
- **new-tool**: yaml formater (#779) (fc06f01)
- **new-tool**: added unicode conversion utilities (#858) (c46207f)

### Bug fixes
- **language**: English language cleanup (#1036) (221ddfa)
- **url-encoder, validation**: typo in validation of url-encoder.vue #1024 (cb5b462)
- **integer base converter**: support bigint (#872) (9eac9cb)
- **bcrypt tool**: allow salt rounds up to 100 (#987) (23f82d9)

### Refactoring
- **lint**: removed extra semi (33e5294)
- **auto-imports**: regen auto imports (1242842)
- **home**: lightened tool cards (#882) (a07806c)
- **home**: removed n-grid to prevent layout shift (#881) (10e56b3)
- **i18n**: added locales per tool (#861) (95698cb)

### Chores
- **issues**: prevent empty issues (#1078) (a0bc346)
- **issues**: removed old issue templates (#1077) (5a7b0f9)
- **node**: upgraded node version in CI workflows (b59942a)
- **version**: release 2024.05.10-33e5294 (38d5687)
- **issues**: improved issues template (2852c30)
- **issues**: improved bug issue template (#1046) (a799234)

### Documentation
- **changelog**: update changelog for 2024.05.10-33e5294 (9dfd347)

## Version 2023.12.21-5ed3693

### Features

- **i18n**: improve chinese i18n (#757) (2e56641)
- **i18n**: add tooltip and favoriteButton i18n (#756) (a1037cf)
- **i18n**: add Chinese translation base (#718) (8f99eb6)
- **new tool**: pdf signature checker (#745) (4781920)
- **new tool**: numeronym generator (#729) (e07e2ae)

### Bug fixes

- **jwt-parser**: jwt claim array support (#799) (5ed3693)
- **camera-recorder**: stop camera on navigation (#782) (80e46c9)
- **doc**: updated create new tool command in readme (#762) (7a70dbb)
- **base64-file-converter**: fix downloading of index.html content without data preambula (#750) (043e4f0)
- **docker**: rollback armv7 in docker releases (#741) (205e360)
- **eta**: corrected example (#737) (821cbea)

### Refactoring

- **about, i18n**: improved i18n dx with markdown (#753) (bd3edcb)
- **token, i18n**: complete fr translation (#752) (de1ee69)
- **uuid generator**: uuid version picker (#751) (38586ca)
- **case converter**: no split on lowercase, uppercase and mocking case (#748) (ca43a25)
- **ui**: replaced legacy n-upload with c-file-upload (#747) (7fe47b3)
- **token**: added password in token generator keywords (#746) (16ffe6b)
- **bcrypt**: fix input label align (#721) (093ff31)

### Chores

- **deps**: switched from oui to oui-data for mac address lookup (#693) (0fe9a20)
- **deps**: update unocss monorepo to ^0.57.0 (#638) (2e396d8)
- **docker**: added armv7 plateform for docker releases (#722) (fe1de8c)

## Version 2023.11.02-7d94e11

### Features

- **i18n**: language selector (#710) (e86fd96)

### Bug fixes

- **dockerfile**: revert replacement of nginx image with non-privileged one (#716) (7d94e11)
- **encryption**: alert on decryption error (#711) (02b0d0d)

### Refactoring

- **math-evaluator**: improved description (e87f4b1)
- **math-evaluator**: improved search and UX (#713) (58de897)

## Version 2023.11.01-e164afb

### Features

- **command-palette**: clear prompt on palette close (#708) (d013696)
- **command-palette**: added about page in command palette (99b1eb9)
- **new tool**: random MAC address generator (#657) (cc3425d)
- **case-converter**: added mocking case (#705) (681f7bf)
- **date-converter**: added excel date time format (#704) (f5eb7a8)
- **i18n**: token generator (#688) (02e68d3)
- **i18n**: home page (#687) (00562ed)
- **i18n**: support for i18n in .ts files (#683) (ebb4ec4)
- **i18n**: tool card (#682) (84a4a64)
- **i18n**: about page (#680) (a2b53c2)
- **i18n**: 404 page (#679) (35563b8)
- **new tool**: text to ascii converter (#669) (b2ad4f7)
- **new tool**: ULID generator (#623) (5c4d775)
- **new tool**: add wifi qr code generator (#599) (0eedce6)
- **new tool**: iban validation and parser (#591) (3a63837)
- **new tool**: text diff and comparator (#588) (81bfe57)

### Bug fixes

- **deps**: fix issue on slugify (#593) (#673) (720201a)
- **deps**: update dependency monaco-editor to ^0.43.0 (#620) (e371ef7)
- **deps**: update dependency sql-formatter to v13 (#606) (c7d4562)

### Refactoring

- **ui**: better ui demo preview menu (#664) (015c673)
- **color-converter**: improved color-converter UX (#701) (abb8335)
- **docker**: improved docker config (#700) (020e9cb)
- **c-table**: added description on c-table for accessibility (b408df8)
- **ci**: reduced timeout in e2e (#666) (88b8818)
- **ui**: new c-table ui component (#665) (ee4c853)
- **ui**: removed n-page-header component in user-agent parser (#663) (cbf58fd)
- **ui**: removed n-p components in about page (#662) (a757a51)
- **ui**: switched naive tooltip components to custom ones (#661) (025f556)
- **spelling**: minor corrections to phrasing/spelling (#596) (8a30b6b)
- **i18n**: merge tools scoped locales with global ones (#612) (233d556)
- **c-key-value-list**: got rid of table for layout (#611) (7ab9204)
- **CI**: run e2e against built app instead of a hosted deployment (#610) (18dd140)
- **bcrypt**: fix typo (#604) (e18bae1)

### Chores

- **deps**: clean unused dependencies (#709) (e164afb)
- **deps**: update docker/setup-qemu-action action to v3 (#627) (4365226)
- **deps**: update docker/setup-buildx-action action to v3 (#626) (57ecda1)
- **deps**: update docker/login-action action to v3 (#625) (d8d7a3b)
- **deps**: update docker/build-push-action action to v5 (#624) (d36b18f)
- **deps**: update dependency node to v18.18.2 (#674) (eea9f91)
- **deps**: update dependency node to v18.18.0 (#636) (2d2dffb)
- **deps**: update actions/checkout action to v4 (#613) (4972159)
- **deps**: update dependency unplugin-icons to ^0.17.0 (#609) (f035f48)
- **deps**: update dependency @intlify/unplugin-vue-i18n to ^0.13.0 (#597) (d1dff42)
- **deps**: update dependency @antfu/eslint-config to ^0.41.0 (#585) (a9cd91c)
- **deps**: update dependency typescript to ~5.2.0 (#587) (f3e14fc)

### Doc

- **readme**: added contributors list (#622) (557b304)
- **hosting**: added cloudron in the other hosting solutions section (#589) (06c3547)

## Version 2023.08.21-6f93cba

### Features

- **copy**: support legacy copy to clipboard for older browser (#581) (6f93cba)
- **new tool**: string obfuscator (#575) (c58d6e3)

### Bug fixes

- **deps**: update dependency sql-formatter to v12 (#520) (2bcb77a)

### Chores

- **deps**: switched to fucking typescript v5 (#501) (76b2761)
- **deps**: update dependency @antfu/eslint-config to ^0.40.0 (#552) (6ff9a01)
- **deps**: update dependency prettier to v3 (#564) (a2b9b15)
- **deps**: removed @typescript-eslint/parser (#563) (144f86e)
- **deps**: removed ts-pattern (#565) (0f1f659)

## Version 2023.08.16-9bd4ad4

### Features

- **Case Converter**: Add lowercase and uppercase (#534) (7b6232a)
- **new tool**: emoji picker (#551) (93f7cf0)
- **ui**: added c-select in the ui lib (#550) (dfa1ba8)
- **new-tool**: password strength analyzer (#502) (a9c7b89)
- **new-tool**: yaml to toml (e29b258)
- **new-tool**: json to toml (ea50a3f)
- **new-tool**: toml to yaml (746e5bd)
- **new-tool**: toml to json (c7d4f11)
- **command-palette**: random tool action (ec4c533)
- **config**: allow app to run in a subfolder via BASE_URL (#461) (6304595)
- **new-tool**: percentage calculator (#456) (b9406a4)
- **new-tool**: json to csv converter (69f0bd0)
- **new tool**: xml formatter (#457) (a6bbeae)
- **chmod-calculator**: added symbolic representation (#455) (f771e7a)
- **enhancement**: use system dark mode (#458) (cf7b1f0)
- **phone-parser**: searchable country code select (d2956b6)
- **new tool**: camera screenshot and recorder (34d8e5c)
- **base64-string-converter**: switch to encode and decode url safe base64 strings (#392) (0b20f1c)

### Bug fixes

- **deps**: update dependency uuid to v9 (#566) (5e12991)
- **deps**: update dependency mathjs to v11 (#519) (7924456)
- **deps**: update dependency @vueuse/router to v10 (#516) (ea0f27c)
- **copy**: prevent shorthand copy if source is present in useCopy (#559) (86e964a)
- **c-lib**: hide component library shortcut link in non-dev (#557) (56d74d0)
- **emoji picker**: fix copy button (#556) (e5d0ba7)
- **deps**: update dependency @vueuse/head to v1 (#515) (d12dd40)
- **deps**: update dependency country-code-lookup to ^0.1.0 (#493) (8c72e69)
- **deps**: update dependency @vueuse/head to ^0.9.0 (#492) (cec9dea)
- **i18n**: fallback for demo i18n (12d9e5d)
- **typos**: fixed more typos & uppercase JSON (#475) (9526ed8)
- **about**: typos and wording (#474) (7068610)
- **mime-types**: typos (#470) (c4cec9e)
- **sonar**: took down minor sonar warning (4cbd7ac)
- **readme**: typo (105b21b)
- **ipv4-range-expander**: calculate correct for ip addresses where the first octet is lower than 128 (#405) (8c92d56)
- **ipv4-converter**: removed readonly on input (7aed9c5)

### Refactoring

- **navbar**: consistent spacing in navbar buttons (#507) (30f88fc)
- **ui**: remove n-text (#506) (72c98a3)
- **ui**: replaced some n-input to c-input (#505) (05ea545)
- **json-viewer**: input monospace font (#485) (9125dcf)
- **search**: command palette design (#463) (bcb98b3)
- **c-input-text**: force usage of props with default (1e2a35b)
- **naming**: prevent auto import conflicts for git memo (45c2474)
- **imports**: removed unnecessary imports to vue (fe61f0f)
- **ui**: removed all n-space (4d2b037)
- **ui**: replaced some n-input with c-input-text (f7fc779)

### Chores

- **deps**: update dependency vitest to ^0.34.0 (#562) (9bd4ad4)
- **deps**: update dependency node to v18.17.1 (#560) (65a9474)
- **deps**: update dependency unocss to ^0.55.0 (#561) (85cc7a8)
- **deps**: update dependency @unocss/eslint-config to ^0.55.0 (#553) (4268e25)
- **deps**: update dependency @intlify/unplugin-vue-i18n to ^0.12.0 (#526) (d1c8880)
- **deps**: update docker/login-action action to v2 (#512) (99bc84c)
- **deps**: update dependency jsdom to v22 (#499) (cd5a503)
- **deps**: update dependency @vitejs/plugin-vue-jsx to v3 (#497) (1a60236)
- **deps**: update dependency @vitejs/plugin-vue to v4 (#496) (a249421)
- **deps**: update dependency vite-plugin-pwa to ^0.16.0 (#488) (6498c9b)
- **deps**: update dependency vite to v4 (#503) (f40d7ec)
- **ci**: e2e against hosted deployment (#518) (2e28c50)
- **e2e**: execute e2e against built app (#511) (cf382b5)
- **deps**: update github/codeql-action action to v2 (#513) (0152583)
- **deps**: update node.js to v18 (#514) (38cb61d)
- **deps**: switched from vite-plugin-md to vite-plugin-vue-markdown (#510) (354aed6)
- **deps**: update dependency workbox-window to v7 (#509) (6b8682f)
- **deps**: update dependency vite-svg-loader to v4 (#508) (9e8349d)
- **deps**: update dependency typescript to ~4.9.0 (#481) (f440507)
- **deps**: update dependency vue-tsc to ^0.40.0 (#490) (b0d9a3e)
- **deps**: updated unplugin-auto-import (#504) (5c3bebf)
- **deps**: removed start-server-and-test dependency (8df7cd0)
- **deps**: update dependency c8 to v8 (#498) (6bda2ca)
- **deps**: update dependency @types/jsdom to v21 (#495) (994a1c3)
- **deps**: update node.js to v16.20.1 (#491) (05edaf4)
- **deps**: update dependency vitest to ^0.32.0 (#489) (49eacea)
- **deps**: update actions/checkout action to v3 (#494) (3f7d469)
- **deps**: update dependency unplugin-vue-components to ^0.25.0 (#484) (5f21908)
- **deps**: update dependency unplugin-auto-import to ^0.16.0 (#483) (6cb0845)
- **deps**: update dependency unocss to ^0.53.0 (#482) (38710dc)
- **deps**: update dependency @unocss/eslint-config to ^0.53.0 (#478) (282cfc4)
- **deps**: added renovate.json (#477) (363c2e4)
- **i18n**: tool scoped locales (#471) (1b038c7)
- **wysiwyg-editor**: update tiptap dependencies (732da08)
- **i18n**: setup i18n plugin config (ebfb872)
- **config**: netlify deployment support (#443) (93799af)
- **ci**: shard e2e tests (962a6d6)
- **lint**: switched to a better lint config (33c9b66)

### Refacor

- **transformers**: use monospace font for JSON and SQL text areas (#476) (ba4876d)

### Documentation

- **ide**: updated vscode extensions settings (#472) (847323c)

### Chors

- **deps**: updated vueuse dependency version (8515c24)

## Version 2023.05.14-77f2efc

### Features

- **list-converter**: a small converter who deals with column based data and do some stuff with it (#387) (83a7b3b)
- **new tool**: phone parser and normalizer (ce3150c)

### Bug fixes

- **phone-parser**: use default country code (a43c546)
- **home**: prevent weird blue border on card (3f6c8f0)

### Refactoring

- **ui**: replaced some n-input with c-input-text (77f2efc)

### Chores

- **issues**: updated new tool request issue template (edae4c6)

### Ui-lib

- **new-component**: added text input component in the c-lib (aad8d84)
- **button**: size variants (401f13f)

## Version 2023.04.23-92bd835

### Features

- **ui-lib**: demo pages for c-lib components (92bd835)
- **new-tool**: diff of two json objects (362f2fa)
- **ipv4-range-expander**: expands a given IPv4 start and end address to a valid IPv4 subnet (#366) (df989e2)
- **date converter**: auto focus main input (6d22025)

### Bug fixes

- **ts**: cleaned legacy typechecking warning (e88c1d5)
- **mac-address-lookup**: added copy handler on button click (c311e38)

### Refactoring

- **ui-lib**: prevent c-button to shrink (61ece23)
- **ui**: replaced naive ui cards with custom ones (f080933)
- **clean**: removed unused lodash import (bb32513)
- **clean**: removed useless br tags (74073f5)
- **ui**: getting ride of naive ui buttons (c45bce3)

## Version 2023.04.14-dbad773

### Features

- **new-tool**: http status codes (8355bd2)

### Refactoring

- **uuid-generator**: prevent NaN in quantity (6fb4994)

### Chores

- **release**: create a github release on new version (dbad773)
- **version**: reset CHANGELOG content to support new format (85cb0ff)

## Version 2023.04.14-f9b77b7

### Features

- **new-tool**: http status codes (8355bd2)

### Refactoring

- **uuid-generator**: prevent NaN in quantity (6fb4994)

### Chores

- **release**: create a github release on new version (f9b77b7)
- **version**: reset CHANGELOG content to support new format (85cb0ff)

## Version 2023.04.14-2f0d239

### Features

- **new-tool**: http status codes (8355bd2)

### Refactoring

- **uuid-generator**: prevent NaN in quantity (6fb4994)

### Chores

- **release**: create a github release on new version (2f0d239)
- **version**: reset CHANGELOG content to support new format (85cb0ff)

## Version 2023.04.14-474cae4

### Features

- **new-tool**: http status codes (8355bd2)

### Refactoring

- **uuid-generator**: prevent NaN in quantity (6fb4994)

### Chores

- **release**: create a github release on new version (474cae4)
- **version**: reset CHANGELOG content to support new format (85cb0ff)

## Version v2023.4.13-dce9ff9

_Diff not available_
