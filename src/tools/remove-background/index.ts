import { Eraser } from '@vicons/tabler';
import { translate } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: translate('tools.remove-background.title'),
  path: '/remove-background',
  description: translate('tools.remove-background.description'),
  keywords: [
    'remove',
    'background',
    'ai',
    'modnet',
    'isnet',
    'image',
    'photo',
    'clean',
    'transparent',
    'zip',
  ],
  component: () => import('./remove-background.vue'),
  icon: Eraser,
  createdAt: new Date('2026-01-21'),
});
