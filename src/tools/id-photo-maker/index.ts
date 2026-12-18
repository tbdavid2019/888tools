import { Id } from '@vicons/tabler';
import { translate } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: translate('tools.id-photo-maker.title'),
  path: '/id-photo-maker',
  description: translate('tools.id-photo-maker.description'),
  keywords: [
    'id',
    'photo',
    'passport',
    'headshot',
    'background',
    'crop',
    '300dpi',
  ],
  component: () => import('./id-photo-maker.vue'),
  icon: Id,
  createdAt: new Date('2026-12-18'),
});
