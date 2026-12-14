'use client';

import { useId, useRef } from 'react';
import { PageBand } from '../../page/page-band';
import type { ViewController } from '../../view';
import { PageAsides } from './PageAsides';
import type { PageSettings } from './page-settings';
import { pageCss, paperOf } from './page-style';
import { PageSheets } from './PageSheets';
import { usePageLayout } from './use-page-layout';

type PageOverlayProps = { controller: ViewController; settings: PageSettings };

/** The canvas in pages: its style, the sheets behind it, the header and footer it prints, and the asides in its margin. */
export function PageOverlay({ controller, settings }: PageOverlayProps) {
  const scope = useId();
  const sheets = useRef<HTMLDivElement>(null);
  const layout = usePageLayout(controller, sheets, scope, settings);
  const { geometry, header, footer, blockAside } = settings;
  const paper = paperOf(geometry);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: pageCss(scope, geometry, layout) }} />
      <PageSheets box={sheets} paper={paper} pages={layout.pages} header={header} footer={footer} />
      <div className="quoin-page-print">
        <PageBand kind="header" slot={header} geometry={geometry} />
        <PageBand kind="footer" slot={footer} geometry={geometry} />
      </div>
      {blockAside && <PageAsides controller={controller} layout={layout} paper={paper} aside={blockAside} />}
    </>
  );
}
