import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { createHead } from '@unhead/vue/client';

import shadow from 'vue-shadow-dom';
import { plausible } from './plugins/plausible.plugin';
import { installGoogleAnalytics } from './plugins/google-analytics.plugin';
import { webmcpPlugin } from './plugins/webmcp.plugin';
import { suiteBridgePlugin } from './plugins/suite-bridge.plugin';

import 'virtual:uno.css';

import { naive } from './plugins/naive.plugin';

import App from './App.vue';
import router from './router';
import { i18nPlugin } from './plugins/i18n.plugin';

const app = createApp(App);

app.use(createPinia());
app.use(createHead());
app.use(i18nPlugin);
app.use(router);
installGoogleAnalytics(router);
app.use(naive);
app.use(plausible);
app.use(webmcpPlugin);
app.use(suiteBridgePlugin);
app.use(shadow);

void router.isReady().then(() => {
  app.mount('#app');
});
