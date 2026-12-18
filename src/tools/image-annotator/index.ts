import { Brush } from '@vicons/tabler';
import { translate } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: translate('tools.image-annotator.title'),
  path: '/image-annotator',
  description: translate('tools.image-annotator.description'),
  keywords: [
    'annotate',
    'mosaic',
    'blur',
    'pixelate',
    'redact',
    'privacy',
    'draw',
    'rectangle',
    'image',
  ],
  component: () => import('./image-annotator.vue'),
  icon: Brush,
  createdAt: new Date('2026-12-18'),
});
