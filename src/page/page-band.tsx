import type { CSSProperties } from 'react';
import type { PageGeometry } from './page-geometry';
import type { PageSlot } from './page-slot';

const pt = (points: number) => `${points}pt`;

type PageBandProps = { kind: 'header' | 'footer'; slot: PageSlot | undefined; geometry: PageGeometry };

/** A header or footer in the top or bottom margin of the printed page, which print.css fixes on every page it should be on. */
export function PageBand({ kind, slot, geometry: { height, margin } }: PageBandProps) {
  if (!slot) return null;
  const pages = slot.pages ?? 'every';
  // physical: a sheet of paper has a left and a right margin whichever way its lines run.
  const style: CSSProperties = {
    height: pt(kind === 'header' ? margin.top : margin.bottom),
    paddingLeft: pt(margin.left),
    paddingRight: pt(margin.right),
  };
  if (kind === 'footer' && pages === 'first') style.top = pt(height - margin.bottom);
  return (
    <div className={`quoin-print-${kind}`} data-pages={pages} style={style}>
      {slot.content}
    </div>
  );
}
