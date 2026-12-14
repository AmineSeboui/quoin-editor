'use client';

import type { CSSProperties, Ref } from 'react';
import type { PageSlot } from '../../page/page-slot';
import { SHEET_GAP, type Paper } from './page-style';

type PageSheetsProps = { box: Ref<HTMLDivElement>; paper: Paper; pages: number; header?: PageSlot; footer?: PageSlot };

const shownOn = (slot: PageSlot | undefined, page: number): slot is PageSlot =>
  slot !== undefined && (slot.pages !== 'first' || page === 0);

// physical: a sheet of paper has a left and a right margin whichever way its lines run.
const band = (height: number, { left, right }: Paper): CSSProperties => ({ height, paddingLeft: left, paddingRight: right });

/** The sheets of paper behind the text on screen, each with its header and footer. */
export function PageSheets({ box, paper, pages, header, footer }: PageSheetsProps) {
  return (
    <div ref={box} className="quoin-page-sheets" aria-hidden="true">
      {Array.from({ length: pages }, (_, page) => (
        <div key={page} className="quoin-page-sheet" style={{ top: page * (paper.height + SHEET_GAP), height: paper.height }}>
          {shownOn(header, page) && (
            <div className="quoin-page-header" style={band(paper.top, paper)}>
              {header.content}
            </div>
          )}
          {shownOn(footer, page) && (
            <div className="quoin-page-footer" style={band(paper.bottom, paper)}>
              {footer.content}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
