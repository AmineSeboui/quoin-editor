import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BlockCanvas, coreBlocks, type QuoinBlock } from 'quoin-editor';
import { columnsExtension } from 'quoin-editor/columns';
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

const marker = (id: string, type: string): QuoinBlock => ({ id, type, data: {} });

const inColumn = (at: number): QuoinBlock => ({
  id: `c${at}`,
  type: 'MARKDOWN',
  data: { markdown: `Start${100 + at}x ${WORDS.split(' ').slice(10).join(' ')} End${100 + at}x` },
});

// Two columns of four paragraphs each, taller than the room left on the page they would start on, shorter than a page.
const columns: QuoinBlock[] = [
  marker('columns', 'COLUMNS'),
  ...Array.from({ length: 4 }, (_, at) => inColumn(at)),
  marker('column', 'COLUMN_BREAK'),
  ...Array.from({ length: 4 }, (_, at) => inColumn(at + 4)),
  marker('columns-end', 'COLUMNS_END'),
];

// Three paragraphs, a page break, then enough paragraphs to run over several pages, a group of columns among them.
const initial: QuoinBlock[] = [
  ...Array.from({ length: 3 }, (_, at) => paragraph(at)),
  { id: 'break', type: 'PAGE_BREAK', data: {} },
  ...Array.from({ length: 4 }, (_, at) => paragraph(at + 3)),
  ...columns,
  ...Array.from({ length: 18 }, (_, at) => paragraph(at + 7)),
];

const extensions = [
  pageExtension({
    header: { content: 'Running head' },
    footer: { content: 'First foot', pages: 'first' },
    blockAside: (block) => (block.id === 'p5' ? 'Note' : block.id === 'c5' ? 'Side' : null),
  }),
  columnsExtension(),
];

function PageHarness() {
  const [blocks, setBlocks] = useState(initial);
  window.__quoin = { blocks: () => blocks, changes: 0 };
  return <BlockCanvas blocks={blocks} onChange={setBlocks} blockTypes={coreBlocks} extensions={extensions} />;
}

createRoot(document.getElementById('root')!).render(<PageHarness />);
