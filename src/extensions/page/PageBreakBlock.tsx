'use client';

import { focusNode } from '../../blocks/void/select-node';
import type { BlockRenderProps } from '../../view';

/** A page break: a dashed rule with its name, the last thing on its page. */
export function PageBreakBlock({ block, controller, label }: BlockRenderProps & { label: string }) {
  return (
    <div className="quoin-page-break" contentEditable={false} onClick={() => focusNode(controller, block.id)}>
      <span>{label}</span>
    </div>
  );
}
