import { Template } from '@vicons/tabler';
import { translate } from '@/plugins/i18n.plugin';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: translate('tools.social-cover-maker.title'),
  path: '/social-cover-maker',
  description: translate('tools.social-cover-maker.description'),
  keywords: [
    'cover',
    'social',
    'instagram',
    'xiaohongshu',
    'poster',
    'title',
    'thumbnail',
    'image',
  ],
  component: () => import('./social-cover-maker.vue'),
  icon: Template,
  createdAt: new Date('2026-12-18'),
});
