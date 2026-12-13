'use client';

import type { ComponentType } from 'react';
import { defineExtension, type Extension } from '../../engine';
import type { BlockRenderProps, ViewController } from '../../view';
import { atomKeymap } from '../atoms/atom-keymap';
import { selectedAtomDecorations } from '../atoms/selected-atom-decorations';
import type { ExtensionUI } from '../ui-types';
import { inlineMathRenderer } from './InlineMath';
import { MathBlock } from './MathBlock';
import { MathEditorOverlay } from './MathEditorOverlay';
import { MATH_ATOMS, type MathFeature, type MathInputProps, type RenderMath } from './math-feature';
import { resolveMathLabels, type MathLabels } from './math-labels';
import { inlineMathRule } from './math-rules';
import { mathSlashItems } from './math-slash-items';

export type MathOptions = {
  /**
   * Draws the LaTeX of every block and formula as HTML, which is trusted and inserted as it is, as KaTeX's
   * `renderToString` does. Without it the LaTeX shows as text.
   */
  renderMath?: RenderMath;
  /** Every string the feature shows or speaks, English by default. A key left out stays English. */
  labels?: Partial<MathLabels>;
  /**
   * Edits the LaTeX in place of the field and its palette, such as a visual editor like MathLive, which brings keys of
   * its own. Enter, Mod+Enter, Tab and Escape keep their meaning unless it handles them first.
   */
  mathInput?: ComponentType<MathInputProps>;
  /** Shows a palette of templates over the LaTeX field, which Tab moves through once one is inserted; true by default. */
  palette?: boolean;
};

// Above the core keys, so that Backspace right after a formula selects it before the core one would delete it.
const ABOVE_CORE_KEYS = 200;

/**
 * Math: MATH blocks and math formulas in a line drawn by the host's `renderMath` or as their LaTeX, edited in a popover
 * with a live preview and a palette of templates, formulas typed between dollars as the markdown reads them, and slash
 * commands for both.
 */
export function mathExtension(options: MathOptions = {}): Extension {
  const feature: MathFeature = {
    labels: resolveMathLabels(options.labels),
    renderMath: options.renderMath,
    input: options.mathInput,
    palette: options.palette !== false,
  };
  const MathRenderer = (props: BlockRenderProps) => <MathBlock {...props} feature={feature} />;
  const EditorOverlay = ({ controller }: { controller: ViewController }) => (
    <MathEditorOverlay controller={controller} feature={feature} />
  );
  const ui: ExtensionUI = {
    slashItems: mathSlashItems(feature.labels),
    renderers: { MATH: MathRenderer },
    blockNames: { MATH: feature.labels.equation },
    render: { atoms: { math: inlineMathRenderer(feature) } },
    overlays: [EditorOverlay],
  };
  return defineExtension({
    name: 'math',
    priority: ABOVE_CORE_KEYS,
    inputRules: [inlineMathRule],
    keymap: atomKeymap(MATH_ATOMS),
    decorations: selectedAtomDecorations(MATH_ATOMS),
    ui,
  });
}
