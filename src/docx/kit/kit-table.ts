import { type DocxContext, TWIPS_PER_PIXEL } from '../docx-context';
import { gapXml } from '../gap-xml';
import { NO_BORDERS } from '../table-xml';
import { xmlElement } from '../xml';
import { type DocxCell, type DocxPart, type DocxRow, type DocxTableStyle, type KitScope, type KitWrite, newPart, partWrites } from './kit-types';
import { flag, hexColor, oneOf, positive, twips } from './kit-values';

// Word leaves 108 twips of margin on each side of the text of a cell.
const CELL_MARGINS = 216;
const MAX_COLUMNS = 63;
const SIDES = ['top', 'left', 'bottom', 'right'] as const;
const EDGES = ['top', 'bottom', 'start', 'end'] as const;

type Side = (typeof SIDES)[number];
type Borders = Partial<Record<(typeof EDGES)[number], string>>;
type Cell = { readonly writes: KitWrite[]; readonly span: number; readonly valign?: string; readonly borders: Borders };
type Row = { readonly cells: Cell[]; readonly minHeight?: number; readonly keepTogether: boolean };
type Direction = KitScope['direction'];

const borderColor = (value: unknown, name: string) => (value === true ? 'auto' : hexColor(value, name));

function cellOf(cell: DocxCell, owner: object): Cell {
  const span = cell.span ?? 1;
  if (!Number.isInteger(span) || span < 1) throw new TypeError('DocxKit: a span is a whole number from 1.');
  const borders = cell.borders ?? {};
  return {
    writes: partWrites(cell.parts, owner),
    span,
    valign: oneOf(cell.valign, ['top', 'center', 'bottom'], 'valign'),
    borders: Object.fromEntries(EDGES.flatMap((edge) => (borders[edge] === undefined ? [] : [[edge, borderColor(borders[edge], edge)]]))),
  };
}

function rowOf(row: DocxRow, owner: object, columns: number): Row {
  if (!Array.isArray(row.cells)) throw new TypeError('DocxKit: a row holds a list of cells.');
  const cells = row.cells.map((cell) => cellOf(cell, owner));
  if (cells.reduce((sum, { span }) => sum + span, 0) > columns) {
    throw new TypeError('DocxKit: the cells of a row take more columns than the table has.');
  }
  return { cells, minHeight: twips(row.minHeight, 'minHeight'), keepTogether: flag(row.keepTogether) === true };
}

// Each column ends where its share of the whole ends, so the columns add up to the table.
function gridOf(widths: readonly number[], total: number): number[] {
  const whole = widths.reduce((sum, width) => sum + width, 0);
  let before = 0;
  let edge = 0;
  return widths.map((width) => {
    before += width;
    const start = edge;
    edge = Math.round((total * before) / whole);
    return edge - start;
  });
}

// Word places a table by its own direction, so left is the start of a right to left table as of a left to right one.
const tableJustification = (align: 'start' | 'center' | 'end'): string => ({ start: 'left', center: 'center', end: 'right' })[align];

// Word reads a cell's left and right borders as its start and end in a right to left table.
function bordersXml(borders: Borders): string {
  const sides: Partial<Record<Side, string>> = { top: borders.top, left: borders.start, bottom: borders.bottom, right: borders.end };
  const inner = SIDES.map((side) => {
    const color = sides[side];
    return color === undefined ? '' : xmlElement(`w:${side}`, { 'w:val': 'single', 'w:sz': 8, 'w:space': 0, 'w:color': color });
  }).join('');
  return inner === '' ? '' : xmlElement('w:tcBorders', {}, inner);
}

function cellXml(cell: Cell, width: number, direction: Direction): string {
  const inner = { direction, width: Math.max(0, width - CELL_MARGINS) / TWIPS_PER_PIXEL };
  const content = cell.writes.map((write) => write(inner)).join('');
  const props =
    xmlElement('w:tcW', { 'w:w': width, 'w:type': 'dxa' }) +
    (cell.span > 1 ? xmlElement('w:gridSpan', { 'w:val': cell.span }) : '') +
    bordersXml(cell.borders) +
    (cell.valign === undefined ? '' : xmlElement('w:vAlign', { 'w:val': cell.valign }));
  const last = content === '' || content.endsWith('</w:tbl>') ? gapXml(1) : '';
  return xmlElement('w:tc', {}, xmlElement('w:tcPr', {}, props) + content + last);
}

function rowXml(row: Row, grid: readonly number[], direction: Direction): string {
  const used = row.cells.reduce((sum, { span }) => sum + span, 0);
  const cells = used < grid.length ? [...row.cells, { writes: [], span: grid.length - used, borders: {} }] : row.cells;
  let column = 0;
  const written = cells.map((cell) => {
    const width = grid.slice(column, column + cell.span).reduce((sum, part) => sum + part, 0);
    column += cell.span;
    return cellXml(cell, width, direction);
  });
  const props =
    (row.keepTogether ? xmlElement('w:cantSplit') : '') +
    (row.minHeight === undefined ? '' : xmlElement('w:trHeight', { 'w:val': row.minHeight, 'w:hRule': 'atLeast' }));
  return xmlElement('w:tr', {}, (props && xmlElement('w:trPr', {}, props)) + written.join(''));
}

/** A table on a fixed grid, borderless but for the borders of its cells, as wide as asked down to the width it has. */
export function kitTable(rows: readonly DocxRow[], style: DocxTableStyle, ctx: DocxContext, owner: object): DocxPart {
  const widths = Array.isArray(style?.widths) ? style.widths.map((width) => positive(width, 'a width')) : [];
  if (widths.length === 0 || widths.length > MAX_COLUMNS) throw new TypeError(`DocxKit: a table has from 1 to ${MAX_COLUMNS} widths.`);
  const width = style.width === undefined ? undefined : positive(style.width, 'width');
  const align = oneOf(style.align, ['start', 'center', 'end'], 'align');
  const direction = oneOf(style.direction, ['ltr', 'rtl'], 'direction');
  if (!Array.isArray(rows)) throw new TypeError('DocxKit: a table holds a list of rows.');
  const checked = rows.map((row) => rowOf(row, owner, widths.length));
  return newPart(owner, (scope) => {
    const total = Math.round(Math.min(width ?? scope.width, scope.width) * TWIPS_PER_PIXEL);
    const own = direction ?? scope.direction ?? 'ltr';
    const rtl = own === 'rtl';
    const cellDirection = ctx.rtl || rtl ? own : undefined;
    const grid = gridOf(widths, total);
    const jc = align === undefined ? undefined : tableJustification(align);
    const props =
      (rtl ? xmlElement('w:bidiVisual') : '') +
      xmlElement('w:tblW', { 'w:w': total, 'w:type': 'dxa' }) +
      (jc === undefined ? '' : xmlElement('w:jc', { 'w:val': jc })) +
      NO_BORDERS +
      xmlElement('w:tblLayout', { 'w:type': 'fixed' });
    const columns = grid.map((column) => xmlElement('w:gridCol', { 'w:w': column })).join('');
    const body = checked.map((row) => rowXml(row, grid, cellDirection)).join('');
    const table = xmlElement('w:tblPr', {}, props) + xmlElement('w:tblGrid', {}, columns) + body;
    return checked.length === 0 ? '' : xmlElement('w:tbl', {}, table);
  });
}
