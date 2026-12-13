'use client';

import { useCallback, useId, useRef, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { useClosing } from '../../blocks/image/use-closing';
import { useOutsidePress } from '../../blocks/image/use-outside-press';
import { isFocusKey } from '../../menus/floating/use-focus-key';
import { bubblePart } from '../../toolbar/bubble-part';
import { useRovingFocus } from '../../toolbar/use-roving-focus';
import type { MenuSide, VirtualAnchor } from '../../menus/floating/virtual-anchor';
import { Button } from '../../ui/button';
import { FieldLabel } from '../../ui/field';
import { Popover, PopoverAnchor, PopoverContent } from '../../ui/popover';
import { Textarea } from '../../ui/textarea';
import { preventDefault } from '../../ui/prevent-default';
import type { ViewController } from '../../view';
import { isComposingKey } from '../../view/input/keydown';
import type { MathFeature } from './math-feature';
import { MathOutput } from './MathOutput';
import { MathPalette } from './MathPalette';
import { useLatexDraft } from './use-latex-draft';

type MathEditorPopoverProps = {
  controller: ViewController;
  feature: MathFeature;
  anchor: RefObject<VirtualAnchor | null>;
  side: MenuSide;
  latex: string;
  /** A block's display formula, stored with Mod+Enter, rather than a formula in a line, stored with Enter. */
  displayMode: boolean;
  /** Writes the LaTeX, `refocus` when focus is handed back right after. */
  onStore(latex: string, refocus: boolean): void;
  onClose(): void;
  /** Hands focus back to what the popover edits. */
  onReturn(): void;
};

const withMod = (event: KeyboardEvent, isMac: boolean): boolean =>
  isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;

/**
 * The LaTeX of a formula with a palette of templates and a live preview. Save, Enter for a formula in a line
 * (Shift+Enter breaks the line) or Mod+Enter for a block (Enter breaks the line), and Tab out of either end store it and
 * hand focus back; Escape hands focus back keeping what was there. In the field, Tab and Shift+Tab first move through
 * the placeholders of the last template inserted, and Alt+F10 moves to the palette keeping the caret. A press
 * elsewhere, or a script moving focus elsewhere, stores it and leaves focus where that puts it. A host's `mathInput`
 * takes the place of the field and the palette.
 */
export function MathEditorPopover(props: MathEditorPopoverProps) {
  const { controller, feature, anchor, side, latex, displayMode, onStore, onClose, onReturn } = props;
  const { labels, input: HostInput } = feature;
  const showPalette = feature.palette && HostInput === undefined;
  const fieldId = useId();
  const labelId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const hostInput = useRef<HTMLDivElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const roving = useRovingFocus();
  const { draft, change, replace, insert, moveToStop } = useLatexDraft(latex, field);
  const { close } = useClosing(controller, {
    store: (refocus) => draft !== latex && onStore(draft, refocus),
    onClose,
    onReturn,
  });
  const content = useRef<HTMLDivElement>(null);
  const ownerDocument = useCallback(() => controller.root?.ownerDocument ?? document, [controller]);
  useOutsidePress(content, ownerDocument, () => close(true, false));
  const save = (event: FormEvent) => {
    event.preventDefault();
    close(true);
  };
  const focusField = () => (HostInput ? ownerDocument().getElementById(fieldId) : field.current)?.focus();
  const isField = (target: EventTarget | null) =>
    HostInput ? target instanceof Node && hostInput.current?.contains(target) === true : target === field.current;
  // Tab moves through the palette, the field and Save, which WebKit's own Tab skips, and out of either end stores the
  // formula: the popover is drawn at the end of the page, where Tab out of it would leave the page.
  const moveFocus = (target: EventTarget | null, back: boolean) => {
    const places = [...(showPalette ? [roving.focusCurrent] : []), focusField, () => saveButton.current?.focus()];
    const here = isField(target) ? places.length - 2 : roving.owns(target) ? 0 : places.length - 1;
    const next = places[here + (back ? -1 : 1)];
    if (next) next();
    else close(true);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.defaultPrevented || isComposingKey(controller, event.nativeEvent)) return;
    const fromField = isField(event.target);
    if (showPalette && fromField && isFocusKey(event.nativeEvent)) {
      event.preventDefault();
      event.stopPropagation();
      return roving.focusCurrent();
    }
    if (event.altKey) return;
    if (event.key === 'Enter' && fromField && !event.shiftKey) {
      const mod = withMod(event, controller.isMac);
      if (displayMode ? !mod : event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      if (!(fromField && moveToStop(!event.shiftKey))) moveFocus(event.target, event.shiftKey);
    }
  };

  return (
    <Popover
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open) close(true, false);
      }}
    >
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent
        ref={content}
        aria-label={labels.editEquation}
        side={side}
        align="start"
        className="w-96 max-w-[calc(100vw-2rem)] p-3"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (HostInput) return focusField();
          const end = field.current?.value.length ?? 0;
          field.current?.focus();
          field.current?.setSelectionRange(end, end);
        }}
        onCloseAutoFocus={preventDefault}
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          if (!isComposingKey(controller, event)) close(false);
        }}
        {...bubblePart(controller)}
      >
        <form noValidate className="quoin-math-editor" onSubmit={save} onKeyDown={onKeyDown}>
          <FieldLabel id={labelId} htmlFor={fieldId}>
            {labels.latex}
          </FieldLabel>
          {showPalette && <MathPalette labels={labels} roving={roving} onInsert={insert} />}
          {HostInput ? (
            <div ref={hostInput} className="quoin-math-input">
              <HostInput id={fieldId} labelId={labelId} value={draft} onChange={replace} displayMode={displayMode} />
            </div>
          ) : (
            <Textarea
              ref={field}
              id={fieldId}
              dir="ltr"
              aria-keyshortcuts={showPalette ? 'Alt+F10' : undefined}
              rows={displayMode ? 4 : 2}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              className={displayMode ? 'quoin-math-field min-h-24 resize-y' : 'quoin-math-field resize-y'}
              value={draft}
              onChange={(event) => change(event.target.value)}
            />
          )}
          <div role="group" aria-label={labels.preview} className="quoin-math-preview">
            <MathOutput feature={feature} latex={draft} displayMode={displayMode} />
          </div>
          <Button ref={saveButton} type="submit" size="sm">
            {labels.save}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
