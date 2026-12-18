import { ShieldOff } from '@vicons/tabler';
import { translate } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: translate('tools.exif-cleaner.title'),
  path: '/exif-cleaner',
  description: translate('tools.exif-cleaner.description'),
  keywords: [
    'exif',
    'metadata',
    'gps',
    'privacy',
    'strip',
    'remove',
    'clean',
    'image',
  ],
  component: () => import('./exif-cleaner.vue'),
  icon: ShieldOff,
  createdAt: new Date('2026-12-18'),
});
