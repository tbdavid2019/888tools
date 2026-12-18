import { Copyright } from '@vicons/tabler';
import { translate } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: translate('tools.image-watermark.title'),
  path: '/image-watermark',
  description: translate('tools.image-watermark.description'),
  keywords: [
    'watermark',
    'text',
    'copyright',
    'tile',
    'batch',
    'stamp',
    'image',
  ],
  component: () => import('./image-watermark.vue'),
  icon: Copyright,
  createdAt: new Date('2026-12-18'),
});
