'use client';

import { useMemo, type ComponentType } from 'react';
import type { EngineBlock } from '../../engine';
import type { RegionProps } from '../../types';
import { EditableRegion } from '../../view/react/EditableRegion';
import { placedRegion, type DeclaredRegion } from './region-declarations';

function regionComponent(id: string, type: string, declared: readonly DeclaredRegion[]): ComponentType<RegionProps> {
  return function Region({ name, index, placeholder, label, className }: RegionProps) {
    const key = placedRegion(type, declared, name, index)?.key;
    if (key === undefined) return null;
    return (
      <EditableRegion
        block={id}
        region={key}
        label={label ?? placeholder ?? name}
        placeholder={placeholder}
        className={className}
      />
    );
  };
}

/** The `Region` a block's components place its regions with, the same one for as long as the block keeps its id. */
export function useRegion({ id, type }: EngineBlock, declared: readonly DeclaredRegion[] | undefined) {
  return useMemo(() => declared && regionComponent(id, type, declared), [id, type, declared]);
}
