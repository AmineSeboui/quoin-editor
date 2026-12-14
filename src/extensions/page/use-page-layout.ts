'use client';

import { useState, type RefObject } from 'react';
import type { ViewController } from '../../view';
import { useIsomorphicLayoutEffect } from '../../view/react/use-isomorphic-layout-effect';
import { LAID_OUT, measuredBlocks } from './measured-blocks';
import { paginateBlocks, type PageLayout } from './paginate-blocks';
import { pageStartsTransaction } from './page-plugin';
import type { PageSettings } from './page-settings';
import { paperOf, sheetSize } from './page-style';
import { markRowStarts } from './row-starts';

const FIRST: PageLayout = { starts: [], pages: 1, placed: new Map() };

const startsKey = ({ starts }: PageLayout) => JSON.stringify(starts);
const layoutKey = (layout: PageLayout) => JSON.stringify([layout.pages, [...layout.placed]]);

function watchShells(root: HTMLElement, observer: ResizeObserver, watched: Set<Element>): void {
  const shells = new Set<Element>(root.querySelectorAll(LAID_OUT));
  for (const shell of watched) if (!shells.has(shell)) observer.unobserve(shell);
  for (const shell of shells) if (!watched.has(shell)) observer.observe(shell);
  watched.clear();
  for (const shell of shells) watched.add(shell);
}

/**
 * Lays out in pages the canvas an element is drawn in, again after every change, resize and font load: marks the blocks
 * that start a page, and gives where each block lands. It marks the canvas with `scope`, which its style is written for.
 */
export function usePageLayout(
  controller: ViewController,
  box: RefObject<HTMLElement | null>,
  scope: string,
  settings: PageSettings,
): PageLayout {
  const [layout, setLayout] = useState(FIRST);
  useIsomorphicLayoutEffect(() => {
    const root = box.current?.parentElement;
    const view = root?.ownerDocument.defaultView;
    if (!root || !view) return undefined;
    const paper = paperOf(settings.geometry);
    const size = sheetSize(paper);
    const watched = new Set<Element>();
    let frame = 0;
    let drawn = [startsKey(FIRST), layoutKey(FIRST)];
    let alive = true;
    const measure = () => {
      if (!alive) return;
      watchShells(root, observer, watched);
      const next = paginateBlocks(measuredBlocks(root, paper.top, settings.splitBlocks), size);
      const keys = [startsKey(next), layoutKey(next)];
      if (keys[1] !== drawn[1] || keys[0] !== drawn[0]) setLayout(next);
      const starts = new Map(next.starts.map(({ id, page }) => [id, page]));
      markRowStarts(root, starts);
      if (keys[0] !== drawn[0]) controller.editor.dispatch(pageStartsTransaction(controller.editor.state, starts));
      drawn = keys;
    };
    const later = () => {
      view.cancelAnimationFrame(frame);
      frame = view.requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(later);
    root.setAttribute('data-quoin-page', scope);
    observer.observe(root);
    measure();
    const unsubscribe = controller.editor.subscribe(later);
    void view.document.fonts?.ready.then(later);
    return () => {
      alive = false;
      view.cancelAnimationFrame(frame);
      unsubscribe();
      observer.disconnect();
      markRowStarts(root, new Map());
      root.removeAttribute('data-quoin-page');
    };
  }, [controller, box, scope, settings]);
  return layout;
}
