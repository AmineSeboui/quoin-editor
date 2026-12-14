import type { ComponentType } from 'react';
import type { RegionProps } from '../../types';
import type { DeclaredRegion } from './region-declarations';

type RegionListProps = {
  declared: readonly DeclaredRegion[];
  /** How many entries a repeated region holds. */
  entries: (region: DeclaredRegion) => number;
  Region: ComponentType<RegionProps>;
};

/** Every region of a block one under the other, for a definition with no component that places them. */
export function RegionList({ declared, entries, Region }: RegionListProps) {
  return (
    <div>
      {declared.flatMap(({ name, repeat }, order) =>
        repeat
          ? Array.from({ length: entries(declared[order]) }, (_, index) => (
              <Region key={`${name}:${index}`} name={name} index={index} label={`${name} ${index + 1}`} />
            ))
          : [<Region key={name} name={name} />],
      )}
    </div>
  );
}
