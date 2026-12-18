import { ZoomIn } from '@vicons/tabler';
import { translate } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: translate('tools.image-upscaler.title'),
  path: '/image-upscaler',
  description: translate('tools.image-upscaler.description'),
  keywords: [
    'ai',
    'upscale',
    'super resolution',
    'enlarge',
    '2x',
    'swin2sr',
    'enhance',
    'image',
  ],
  component: () => import('./image-upscaler.vue'),
  icon: ZoomIn,
  createdAt: new Date('2026-12-18'),
});
