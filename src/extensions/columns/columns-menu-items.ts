import { runCommands } from '../../engine/commands/run-commands';
import { setSelection } from '../../engine/commands/selection-commands';
import { blockRangeSelection } from '../../engine';
import type { BlockMenuAction } from '../../gutter/block-menu-items';
import { runOnBlocks } from '../../gutter/run-on-blocks';
import { Columns2, Columns3 } from '../../icons';
import type { SlashItem } from '../ui-types';
import type { ColumnsLabels } from './columns-labels';
import { insertColumns, isInColumns } from './insert-columns';
import { NextColumn, PreviousColumn } from './column-arrows';
import { moveToColumn } from './move-to-column';

const KEYWORDS = ['columns', 'side by side', 'layout', 'grid', 'split'];

/** Two and three columns, which put a group of empty columns where the slash was, outside any other group. */
export const columnsSlashItems = (labels: ColumnsLabels): SlashItem[] =>
  ([2, 3] as const).map((count) => ({
    id: `columns-${count}`,
    title: count === 2 ? labels.twoColumns : labels.threeColumns,
    description: count === 2 ? labels.twoColumnsDescription : labels.threeColumnsDescription,
    group: 'advanced',
    icon: count === 2 ? Columns2 : Columns3,
    keywords: KEYWORDS,
    available: (state) => !isInColumns(state),
    command: () => insertColumns(count),
  }));

/** The block menu's moves to the column before or after the block's own, offered inside a group of columns. */
export const columnsMenuItems = (labels: ColumnsLabels): BlockMenuAction[] =>
  ([-1, 1] as const).map((direction) => {
    const command = moveToColumn(direction);
    return {
      id: direction < 0 ? 'move-to-previous-column' : 'move-to-next-column',
      label: direction < 0 ? labels.moveToPreviousColumn : labels.moveToNextColumn,
      icon: direction < 0 ? PreviousColumn : NextColumn,
      run: (controller, blockIds) => runOnBlocks(controller, blockIds, command),
      available: (state, blockIds) =>
        blockIds.every((id) => state.doc.index.has(id)) &&
        runCommands(state, [setSelection(blockRangeSelection(blockIds[0], blockIds[blockIds.length - 1])), command]).ok,
    };
  });
