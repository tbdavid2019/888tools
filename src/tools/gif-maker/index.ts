import { LivePhoto } from '@vicons/tabler';
import { translate } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: translate('tools.gif-maker.title'),
  path: '/gif-maker',
  description: translate('tools.gif-maker.description'),
  keywords: [
    'gif',
    'animation',
    'video',
    'convert',
    'frames',
    'maker',
    'image',
  ],
  component: () => import('./gif-maker.vue'),
  icon: LivePhoto,
  createdAt: new Date('2026-12-18'),
});
