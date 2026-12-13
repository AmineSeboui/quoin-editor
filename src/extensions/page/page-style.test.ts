import { pageGeometry } from '../../page/page-geometry';
import { pageCss, paperOf, sheetSize } from './page-style';

describe('the page style', () => {
  it('measures the paper in pixels, an inch being 96', () => {
    const paper = paperOf(pageGeometry('letter', 72));
    expect(paper).toEqual({ width: 816, height: 1056, top: 96, right: 96, bottom: 96, left: 96 });
    expect(sheetSize(paper)).toEqual({ pitch: 1080, content: 864 });
  });

  it('sizes the canvas to its pages and pushes each block that starts a page down to its text', () => {
    const layout = { starts: [{ id: 'b', page: 1, shift: 300 }], pages: 2, placed: new Map() };
    expect(pageCss('7', pageGeometry('letter', 72), layout)).toBe(
      '.quoin-editor[data-quoin-page="7"]{box-sizing:border-box;width:816px;padding:96px 96px 0 96px;' +
        'min-height:2136px;isolation:isolate}' +
        '.quoin-editor[data-quoin-page="7"]>[data-quoin-page-start="1"]{margin-block-start:300px}' +
        '@page{size:612pt 792pt;margin:0}' +
        '@media print{body{margin:0}.quoin-editor[data-quoin-page="7"]{min-height:0}' +
        '.quoin-editor[data-quoin-page="7"]>[data-quoin-page-start]{break-before:page;margin-block-start:96px}}',
    );
  });
});
