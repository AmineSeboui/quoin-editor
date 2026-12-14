import { devWarn } from '../../dev-warn';

/** How a block definition declares one of the text regions its components place. */
export type RegionDeclaration = {
  /** A list, such as the options of a question: each entry is a region of its own, stored as one string of an array. */
  repeat?: boolean;
  /** The fewest entries a repeated region keeps, 1 by default. Backspace in an empty entry removes it down to this. */
  min?: number;
  /** The most entries Enter adds to a repeated region, no limit by default. Entries stored past it are kept. */
  max?: number;
};

/** The regions of a block type by name. A name holds no colon, and the order of the names is the order of the text. */
export type RegionDeclarations = Readonly<Record<string, RegionDeclaration>>;

export type DeclaredRegion = {
  readonly name: string;
  readonly order: number;
  readonly repeat: boolean;
  readonly min: number;
  readonly max: number;
};

// A name that is empty or holds a colon would make a key read back as another region's, so its text would be lost.
const usable = (type: string) => (name: string) => {
  if (name !== '' && !name.includes(':')) return true;
  devWarn(
    `the block type "${type}" leaves out its region "${name}", since a region's name is not empty and holds no colon.`,
  );
  return false;
};

export function declaredRegions(regions: RegionDeclarations, type: string): DeclaredRegion[] {
  return Object.keys(regions)
    .filter(usable(type))
    .map((name, order) => {
      const declaration = regions[name];
      const repeat = declaration.repeat === true;
      const min = repeat ? Math.max(0, Math.floor(declaration.min ?? 1)) : 1;
      const max = repeat ? Math.max(min, declaration.max ?? Infinity) : 1;
      return { name, order, repeat, min, max };
    });
}

export const regionKey = ({ order, name }: DeclaredRegion, index?: number): string =>
  index === undefined ? `${order}:${name}` : `${order}:${name}:${index}`;

export type PlacedRegion = { readonly region: DeclaredRegion; readonly key: string; readonly entry?: number };

/** The region a `Region` names and the entry it places, or undefined for a name the definition does not declare. */
export function placedRegion(
  type: string,
  declared: readonly DeclaredRegion[],
  name: string,
  index?: number,
): PlacedRegion | undefined {
  const region = declared.find((each) => each.name === name);
  if (region === undefined) {
    devWarn(`the block type "${type}" declares no region named "${name}", so its \`Region\` draws nothing.`);
    return undefined;
  }
  const entry = region.repeat ? (index ?? 0) : undefined;
  return { region, key: regionKey(region, entry), entry };
}
