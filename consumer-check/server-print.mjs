import { format } from 'node:util';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { QuoinPrint, defineBlock } from 'quoin-editor/print';

const errors = [];
console.error = (...args) => errors.push(format(...args));

if (typeof window !== 'undefined' || typeof document !== 'undefined') errors.push('This process has a DOM.');

const blocks = [
  { id: 'title', type: 'MARKDOWN', data: { markdown: '# Printed from a server' } },
  { id: 'chart', type: 'CHART', data: { points: 3 } },
];
const blockTypes = [
  defineBlock({
    type: 'CHART',
    label: 'Chart',
    icon: () => null,
    preview: () => createElement('canvas'),
    print: ({ data }) => createElement('output', null, data.points),
  }),
];

const html = renderToString(
  createElement(QuoinPrint, { blocks, blockTypes, pageSize: 'letter', header: { content: 'Head' }, dir: 'rtl' }),
);
for (const part of [
  '@page{size:612pt 792pt;margin:0}',
  '<div class="quoin-print" dir="rtl" data-page="letter"',
  'data-pages="every"',
  '<h1 id="h-title" data-quoin-print="whole">Printed from a server</h1>',
  '<div data-type="CHART" data-quoin-print="whole"><output>3</output></div>',
]) {
  if (!html.includes(part)) errors.push(`QuoinPrint wrote no ${part} in\n${html}`);
}
if (errors.length > 0) {
  process.stderr.write(`${errors.join('\n\n')}\n`);
  process.exit(1);
}
