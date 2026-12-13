import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BlockCanvas, coreBlocks, type QuoinBlock } from 'quoin-editor';
import { pageExtension } from 'quoin-editor/page';
import 'quoin-editor/styles.css';

const params = new URLSearchParams(location.search);
if (params.get('dir') === 'rtl') document.documentElement.dir = 'rtl';

const WORDS = Array.from({ length: 40 }, () => 'words').join(' ');

const paragraph = (at: number): QuoinBlock => ({
  id: `p${at}`,
  type: 'MARKDOWN',
  data: { markdown: `Start${at}x ${WORDS} End${at}x` },
});

// Three paragraphs, a page break, then enough paragraphs to run over several pages.
const initial: QuoinBlock[] = [
  ...Array.from({ length: 3 }, (_, at) => paragraph(at)),
  { id: 'break', type: 'PAGE_BREAK', data: {} },
  ...Array.from({ length: 22 }, (_, at) => paragraph(at + 3)),
];

const extensions = [
  pageExtension({
    header: { content: 'Running head' },
    footer: { content: 'First foot', pages: 'first' },
    blockAside: (block) => (block.id === 'p5' ? 'Note' : null),
  }),
];

function PageHarness() {
  const [blocks, setBlocks] = useState(initial);
  window.__quoin = { blocks: () => blocks, changes: 0 };
  return <BlockCanvas blocks={blocks} onChange={setBlocks} blockTypes={coreBlocks} extensions={extensions} />;
}

createRoot(document.getElementById('root')!).render(<PageHarness />);
