'use client';

import { DirectionProvider } from '@radix-ui/react-direction';
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { coreBlocks } from '../blocks/core';
import { regionBlocksExtension } from '../blocks/regions/region-extension';
import { VoidEditingContext } from '../blocks/void/use-void-editing';
import { createVoidEditing } from '../blocks/void/void-editing';
import { QuoinProvider } from '../context';
import { coreExtensions } from '../engine';
import { BlockContextMenu } from '../gutter/BlockContextMenu';
import { coreBlockMenuActions, menuActions } from '../gutter/block-menu-items';
import { blockMenuKeymap } from '../gutter/block-menu-keymap';
import { ExtensionBlockNames } from '../gutter/extension-block-names';
import { Gutter } from '../gutter/Gutter';
import { englishLabels } from '../i18n/english-labels';
import { bubbleExtension, BubbleItemsProvider } from '../menus/bubble/bubble-extension';
import { linkExtension } from '../menus/link/link-extension';
import { slashExtension, SlashItemsProvider } from '../menus/slash/slash-extension';
import { MobileToolbar } from '../mobile/MobileToolbar';
import { shortcutsExtension, shortcutsSlashItem } from '../shortcuts/shortcuts-extension';
import { toError } from '../to-error';
import { cn } from '../ui/cn';
import { useRootDirection } from '../ui/use-root-direction';
import { EditorView, useQuoinEditor, type BlockPlaceholder } from '../view';
import { defaultBlockLink } from './block-link';
import type { BlockCanvasProps, QuoinEditorHandle } from './canvas-props';
import { collectUi } from './collect-ui';
import { insertUploads } from './insert-uploads';
import { placeholderFor } from './placeholders';
import { selectedBlockLabel } from './selected-block-label';
import { CanvasUiProvider, createCanvasUiStore } from './ui-store';
import { useBlockLinkTarget } from './use-block-link-target';
import { useDeleteReporter } from './use-delete-reporter';
import { uploadInlinePictures } from './upload-inline-pictures';
import { uploadPastedImages } from './upload-pasted-images';
import { useStableLabels } from './use-stable-labels';
import { useStructureAnnouncements } from './use-structure-announcements';
import { useDefinitionWarnings } from './use-definition-warnings';

// Room at the start of every line for the gutter: two small controls, or on a touch screen one 44 px handle.
const GUTTER_ROOM = 'ps-12';

/**
 * The editor with the whole canvas UI: the slash menu, the bubble toolbar, the block menu, drag handles, the mobile
 * tools and the shortcuts dialog. The document is controlled, `blocks` in and `onChange` out, as an input's value is.
 */
export const BlockCanvas = forwardRef<QuoinEditorHandle, BlockCanvasProps>(function BlockCanvas(
  {
    blocks,
    onChange,
    onDelete,
    blockTypes = coreBlocks,
    extensions,
    upload,
    resolveAssetUrl,
    onError,
    highlight,
    readOnly = false,
    autoFocus = false,
    placeholder,
    labels: labelOverrides,
    blockLink = defaultBlockLink,
    className,
    id,
    'aria-label': ariaLabel,
  },
  ref,
) {
  const [voidEditing] = useState(createVoidEditing);
  const [uiStore] = useState(createCanvasUiStore);
  const [allExtensions] = useState(() => [
    ...coreExtensions(),
    regionBlocksExtension(blockTypes),
    voidEditing.extension,
    blockMenuKeymap(uiStore),
    slashExtension(),
    bubbleExtension(),
    linkExtension(uiStore),
    shortcutsExtension(uiStore),
    ...(extensions ?? []),
  ]);
  const labels = useStableLabels(labelOverrides);
  const latestOnError = useRef(onError);
  latestOnError.current = onError;
  const ui = useMemo(
    () => collectUi(allExtensions, blockTypes, readOnly, () => latestOnError.current),
    [allExtensions, blockTypes, readOnly],
  );
  useDefinitionWarnings(blockTypes, readOnly);
  const [focusOnMount] = useState(autoFocus);
  const controller = useQuoinEditor({
    blocks,
    onChange,
    readOnly,
    extensions: allExtensions,
    render: ui.render,
    onTransaction(tr, state) {
      if (!upload) return;
      const host = {
        upload,
        resolveAssetUrl: resolveAssetUrl ?? String,
        onError: onError ?? console.error,
        failed: labels.uploadFailed,
        tooLarge: labels.pastedPictureTooLarge ?? englishLabels.pastedPictureTooLarge,
      };
      uploadPastedImages(controller, tr, state, host);
      uploadInlinePictures(controller, tr, host);
    },
    onFiles(files, at) {
      const report = onError ?? console.error;
      void insertUploads(controller, files, at, {
        upload,
        resolveAssetUrl: resolveAssetUrl ?? String,
        onError: report,
        unavailable: labels.uploadsUnavailable,
        failed: labels.uploadFailed,
      }).catch((reason: unknown) => report(toError(reason)));
    },
  });
  useDeleteReporter(controller, onDelete);
  useBlockLinkTarget(controller, focusOnMount);
  useStructureAnnouncements(controller, labels);
  const actions = useMemo(() => {
    const onCopied = () => controller.announce(labels.copied);
    const onCopyFailed = () => controller.announce(labels.copyFailed ?? englishLabels.copyFailed);
    const core = coreBlockMenuActions(labels, { blockLink, onCopied, onCopyFailed, resolveAssetUrl });
    return menuActions(core, ui.blockMenuItems);
  }, [controller, labels, blockLink, resolveAssetUrl, ui.blockMenuItems]);
  const slashItems = useMemo(
    () => [shortcutsSlashItem(labels, uiStore), ...ui.slashItems],
    [labels, uiStore, ui.slashItems],
  );
  const blockLabel = useMemo(
    () => selectedBlockLabel(labels, blockTypes, ui.blockNames),
    [labels, blockTypes, ui.blockNames],
  );
  const blockPlaceholder = useMemo<BlockPlaceholder>(() => {
    const placeholderLabels = placeholder === undefined ? labels : { ...labels, placeholderEmpty: placeholder };
    return (state, block) => placeholderFor(state, block, placeholderLabels);
  }, [labels, placeholder]);

  const direction = useRootDirection(controller);

  useImperativeHandle(
    ref,
    () => ({
      editor: controller.editor,
      controller,
      focus: (target) => controller.focus(target),
      toMarkdown: (options) => controller.editor.toMarkdown({ comments: options?.comments, resolveAssetUrl }),
    }),
    [controller, resolveAssetUrl],
  );

  return (
    <DirectionProvider dir={direction}>
      <QuoinProvider value={{ blockTypes, upload, resolveAssetUrl, onError, highlight, controller, labels }}>
        <VoidEditingContext.Provider value={voidEditing}>
          <SlashItemsProvider value={slashItems}>
            <BubbleItemsProvider value={ui.bubbleItems}>
              <CanvasUiProvider value={uiStore}>
                <EditorView
                  controller={controller}
                  renderers={ui.renderers}
                  className={cn(GUTTER_ROOM, className)}
                  id={id}
                  aria-label={ariaLabel ?? labels.document}
                  hint={labels.editorHint}
                  rendererLabels={labels}
                  paragraphLabel={labels.paragraph}
                  selectedContentLabel={labels.selectedContent}
                  blockLabel={blockLabel}
                  unsupportedBlockLabel={labels.unsupportedBlock}
                  blockErrorLabel={labels.blockError}
                  onBlockError={onError}
                  placeholder={placeholder ?? labels.placeholderEmpty}
                  blockPlaceholder={blockPlaceholder}
                  blocksSelectedLabel={labels.blocksSelected}
                >
                  <ExtensionBlockNames.Provider value={ui.blockNames}>
                    {!readOnly && (
                      <>
                        <Gutter controller={controller} store={uiStore} actions={actions} />
                        <BlockContextMenu controller={controller} store={uiStore} actions={actions} />
                      </>
                    )}
                    <MobileToolbar controller={controller} />
                  </ExtensionBlockNames.Provider>
                  {ui.overlays.map((Overlay, index) => (
                    <Overlay key={index} controller={controller} />
                  ))}
                </EditorView>
              </CanvasUiProvider>
            </BubbleItemsProvider>
          </SlashItemsProvider>
        </VoidEditingContext.Provider>
      </QuoinProvider>
    </DirectionProvider>
  );
});
