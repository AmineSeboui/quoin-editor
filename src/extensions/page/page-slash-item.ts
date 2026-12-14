import { insertBlockToWrite } from '../../blocks/insert-blocks';
import type { SlashItem } from '../ui-types';
import { PAGE_BREAK } from './measured-blocks';
import { PageBreakIcon } from './page-break-icon';
import type { PageLabels } from './page-labels';

/** Page break, which ends the page and goes on in a new line at the top of the next. */
export const pageBreakSlashItem = (labels: Required<PageLabels>): SlashItem => ({
  id: 'page-break',
  title: labels.pageBreak,
  description: labels.pageBreakDescription,
  group: 'basic',
  icon: PageBreakIcon,
  keywords: ['page', 'break', 'new page', 'pagebreak'],
  command: () => insertBlockToWrite({ type: PAGE_BREAK }, false),
});
