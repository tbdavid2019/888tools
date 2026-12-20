import { LayersIntersect } from '@vicons/tabler';
import { translate } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: translate('tools.image-compression.title'),
  path: '/image-compression',
  redirectFrom: ['/image-converter'],
  description: translate('tools.image-compression.description'),
  keywords: [
    'image',
    'compression',
    'compress',
    'reduce',
    'size',
    'optimize',
    'batch',
    'zip',
    'jpeg',
    'png',
    'webp',
    'avif',
    'heic',
  ],
  component: () => import('./image-compression.vue'),
  icon: LayersIntersect,
  createdAt: new Date('2026-01-21'),
});
