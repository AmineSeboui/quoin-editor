'use client';

import { useEffect } from 'react';
import { defineExtension, type Extension } from '../../engine';
import type { ExtensionUI } from '../../extensions/ui-types';
import type { AnyBlockDefinition } from '../../registry';
import type { KeyInterceptor, ViewController } from '../../view';
import { interceptKeys } from '../../view/input/intercept-keys';
import { isComposingKey } from '../../view/input/keydown';
import { useReadOnly } from '../../view/react/use-read-only';
import { moveBetweenRegions } from './region-arrows';
import type { RegionKinds } from './region-caret';
import { regionKeymap } from './region-commands';
import { regionKinds } from './region-kinds';
import { regionBlockSpec } from './region-spec';

// Above the core keys, so that Enter and Tab move between regions instead of splitting or indenting the block.
const ABOVE_CORE_KEYS = 200;

function useRegionArrows(controller: ViewController, kinds: RegionKinds): void {
  const readOnly = useReadOnly(controller);
  useEffect(() => {
    if (readOnly) return;
    const intercept: KeyInterceptor = (event) => {
      if (isComposingKey(controller, event)) return false;
      const handled = moveBetweenRegions(controller, kinds, event);
      if (handled) event.preventDefault();
      return handled;
    };
    return interceptKeys(controller, intercept);
  }, [controller, kinds, readOnly]);
}

/** The block types whose definitions declare regions: each region typed in place, with keys that move between them. */
export function regionBlocksExtension(definitions: readonly AnyBlockDefinition[]): Extension {
  const kinds = regionKinds(definitions);
  if (kinds.size === 0) return defineExtension({ name: 'regions' });
  const RegionArrows = ({ controller }: { controller: ViewController }) => {
    useRegionArrows(controller, kinds);
    return null;
  };
  const ui: ExtensionUI = { overlays: [RegionArrows] };
  return defineExtension({
    name: 'regions',
    priority: ABOVE_CORE_KEYS,
    blocks: [...kinds].map(([type, declared]) => regionBlockSpec(type, declared)),
    keymap: regionKeymap(kinds),
    ui,
  });
}
