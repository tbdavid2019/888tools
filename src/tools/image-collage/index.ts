import { LayoutGrid } from '@vicons/tabler';
import { translate } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: translate('tools.image-collage.title'),
  path: '/image-collage',
  description: translate('tools.image-collage.description'),
  keywords: [
    'collage',
    'grid',
    'nine',
    'split',
    'stitch',
    'long',
    'merge',
    'image',
  ],
  component: () => import('./image-collage.vue'),
  icon: LayoutGrid,
  createdAt: new Date('2026-12-18'),
});
