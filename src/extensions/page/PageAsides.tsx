'use client';

import type { CSSProperties } from 'react';
import type { EditorState } from '../../engine';
import { useRootDirection } from '../../ui/use-root-direction';
import type { ViewController } from '../../view';
import { useEditorState } from '../../view/react/use-editor-state';
import type { PageLayout } from './paginate-blocks';
import type { PageSettings } from './page-settings';
import { SHEET_GAP, type Paper } from './page-style';

type PageAsidesProps = {
  controller: ViewController;
  layout: PageLayout;
  paper: Paper;
  aside: NonNullable<PageSettings['blockAside']>;
};

const docOf = (state: EditorState) => state.doc;

/** What the host draws in the margin at the end of each line beside a block, level with it on screen and on paper. */
export function PageAsides({ controller, layout, paper, aside }: PageAsidesProps) {
  useEditorState(controller, docOf);
  const direction = useRootDirection(controller);
  const width = direction === 'rtl' ? paper.left : paper.right;
  return controller.editor.getBlocks().map((block) => {
    const placed = layout.placed.get(block.id);
    const drawn = placed && aside(block);
    if (!placed || drawn === undefined || drawn === null || drawn === false) return null;
    const top = paper.top + placed.page * (paper.height + SHEET_GAP) + placed.y;
    const style = {
      width,
      '--quoin-page-aside-top': `${top}px`,
      '--quoin-page-aside-print-top': `${top - placed.page * SHEET_GAP}px`,
    } as CSSProperties;
    return (
      <div key={block.id} className="quoin-page-aside" data-block={block.id} style={style}>
        {drawn}
      </div>
    );
  });
}
