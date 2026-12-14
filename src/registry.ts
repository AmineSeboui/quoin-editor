import type { ComponentType } from 'react';
import type { RegionDeclarations } from './blocks/regions/region-declarations';
import { devWarn } from './dev-warn';
import type { BlockEditorProps, BlockPreviewProps, RegionProps } from './types';

/** The fields every block definition carries, whatever it can do with its data. */
type BlockDefinitionCommon<D extends object> = {
  type: string;
  label: string;
  /** Any icon component, such as a lucide one, that takes a class name and can be hidden from assistive technology. */
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  /**
   * Called when a new block of this type is inserted, to seed its data.
   * `NoInfer` keeps `D` inferred from `editor` and `preview` alone, so the seed is checked
   * against the editor's data type instead of widening it.
   */
  initialData?: () => NoInfer<D>;
  /**
   * Reads stored data into the shape `preview` and `editor` take, filling required fields and migrating older shapes.
   * Runs when the block is drawn and never writes the document itself: the first `onChange` stores the parsed shape.
   * A block inserted without `initialData` is seeded with `parse({})`. A throw draws the block's error fallback.
   */
  parse?: (data: Record<string, unknown>) => NoInfer<D>;
  /** Whether the block is offered in the slash palette and inserter; defaults to true. */
  inSlashPalette?: boolean;
  /**
   * Renders this block's editor permanently instead of a preview you click to edit.
   * Also supply a `preview`: a read-only canvas draws the preview rather than the editor,
   * so without one the block's content is invisible there.
   */
  alwaysEditing?: boolean;
  /** What `QuoinPrint` draws for the block on paper, in place of `preview`, such as a static figure for a live chart. */
  print?: ComponentType<BlockPreviewProps<D>>;
};

/**
 * Describes one block type: how to label it, how to draw it at rest, how to edit it.
 *
 * Supply `editor`, `preview`, or both, and the canvas does the rest. A definition with no
 * `preview` is edit-only: a read-only canvas has nothing to draw for it but its label.
 * A definition with no `editor` can never be edited in the canvas, which is what a block
 * whose content belongs to a server-side record wants; the card offers no edit affordance
 * for it and a click goes through to whatever the preview itself renders.
 *
 * Omitting both is a type error, because such a block would only ever draw its own label.
 *
 * A definition of a type the canvas draws itself, other than Quoin's own, draws that type as a void block: `DIVIDER`
 * everywhere, and `MARKDOWN`, `CALLOUT` and `TOGGLE` only on a read-only canvas, since an editable one types into them
 * in place.
 */
export type BlockDefinition<D extends object = Record<string, unknown>> =
  | (BlockDefinitionCommon<D> & {
      editor: ComponentType<BlockEditorProps<D>>;
      /**
       * What the block shows when it is not being edited. Optional so a host can register an
       * edit-only block type, and overridable so a host can supply rich rendering (a full
       * markdown pipeline, a chart) without Quoin depending on one.
       */
      preview?: ComponentType<BlockPreviewProps<D>>;
    })
  | (BlockDefinitionCommon<D> & {
      /** Omitted: this block is never editable in the canvas. */
      editor?: undefined;
      /** Required here, because it is the only thing that can draw the block. */
      preview: ComponentType<BlockPreviewProps<D>>;
    });

type WithRegion = { Region: ComponentType<RegionProps> };

// A definition that declares regions: its components, `print` included, place them with `Region`, and with neither the
// canvas draws them one under the other. `regions` is optional here so that a definition without it that fails to type
// fails here as it does on its own, and its error is reported where it lies.
type RegionDefinition<D extends object> = Omit<BlockDefinitionCommon<D>, 'print'> & {
  /** What `QuoinPrint` draws for the block on paper, in place of `preview`, placing the regions with `Region` too. */
  print?: ComponentType<BlockPreviewProps<D> & WithRegion>;
  /**
   * The regions of text the block holds, by name, in reading order. Each is typed in place with the marks, math and
   * other inline content of a paragraph, and stored in `data` under its name as markdown, a repeated one as an array of
   * strings. The components get a `Region` to place each one, and the block is drawn always editing unless
   * `alwaysEditing` is false. A definition with regions may leave out both components: the canvas then draws its regions
   * one under the other. The canvas reads them when it mounts. A name is not empty and holds no colon. In a shared
   * document a block's regions are kept by their place in the definition, so add new ones at the end and do not
   * reorder, rename or remove them.
   */
  regions?: RegionDeclarations;
} & (
    | {
        editor: ComponentType<BlockEditorProps<D> & WithRegion>;
        preview?: ComponentType<BlockPreviewProps<D> & WithRegion>;
      }
    | { editor?: undefined; preview: ComponentType<BlockPreviewProps<D> & WithRegion> }
    | { regions: RegionDeclarations; editor?: undefined; preview?: undefined }
  );

/** A definition with its data type erased, so definitions of different shapes compose in one array. */
export type AnyBlockDefinition = BlockDefinition<Record<string, unknown>>;

/**
 * Types `data` inside your editor component, then erases the generic on the way out.
 * The erasure is deliberate: `D` appears in both covariant and contravariant positions
 * on `editor`, so without it an array of differently-shaped definitions will not typecheck.
 * `initialData` is checked against the editor's data type. That relies on `NoInfer`, so
 * TypeScript 5.4 or later is required.
 *
 * `D` defaults to `Record<string, unknown>`, so a definition whose components take no
 * annotation still gets a usable `data` rather than a bare `object`.
 *
 * A definition that declares `regions` gives its components a `Region` to place each one.
 */
export function defineBlock<D extends object = Record<string, unknown>>(
  definition: BlockDefinition<D> & { regions?: undefined },
): AnyBlockDefinition;
export function defineBlock<D extends object = Record<string, unknown>>(definition: RegionDefinition<D>): AnyBlockDefinition;
export function defineBlock(definition: object): AnyBlockDefinition {
  return definition as AnyBlockDefinition;
}

/** The definition for a type, or undefined; the last registration of a type wins, so a host can override a core block. */
export function blockByType(
  definitions: readonly AnyBlockDefinition[],
  type: string,
): AnyBlockDefinition | undefined {
  for (let i = definitions.length - 1; i >= 0; i -= 1) {
    if (definitions[i].type === type) return definitions[i];
  }
  return undefined;
}

/** The regions a definition declares, which its type leaves out so that definitions without them keep their shape. */
export const regionsOf = (definition: AnyBlockDefinition): RegionDeclarations | undefined =>
  (definition as { regions?: RegionDeclarations }).regions;

/** The data a definition's `preview` and `editor` receive for what a block stores. */
export function parsedData(definition: AnyBlockDefinition, data: Record<string, unknown>): Record<string, unknown> {
  return definition.parse ? definition.parse(data) : data;
}

/**
 * The data a newly inserted block of this definition starts with, or undefined to start empty. Null when seeding threw,
 * as a `parse` that refuses `{}` does: the error goes to `onError`, or to a development warning without one, and the
 * block is not inserted.
 */
export function seedData(
  definition: AnyBlockDefinition | undefined,
  onError?: (error: Error) => void,
): Record<string, unknown> | undefined | null {
  try {
    return definition?.initialData?.() ?? definition?.parse?.({});
  } catch (thrown) {
    const error = thrown instanceof Error ? thrown : new Error(String(thrown));
    if (onError) onError(error);
    else devWarn(`a block of type "${definition?.type}" was not inserted, because seeding its data threw: ${error.message}`);
    return null;
  }
}

/** The definitions offered in the slash palette, in registration order, one per type, with the last registration of a type winning. */
export function paletteBlocks(definitions: AnyBlockDefinition[]): AnyBlockDefinition[] {
  const seen = new Set<string>();
  const out: AnyBlockDefinition[] = [];
  for (let i = definitions.length - 1; i >= 0; i -= 1) {
    const d = definitions[i];
    if (seen.has(d.type)) continue;
    // Claim the type BEFORE honouring the opt-out, so a hidden override suppresses the
    // definition it replaces instead of letting the earlier one reappear. Without this,
    // the palette can offer a block that `blockByType` resolves to a different definition.
    seen.add(d.type);
    if (d.inSlashPalette === false) continue;
    out.push(d);
  }
  return out.reverse();
}
