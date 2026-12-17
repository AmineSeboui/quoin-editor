import { imageFormat } from '../../export/image-size';
import type { DocxContext } from '../docx-context';
import { pictureXml } from '../drawing-xml';
import { runsXml } from '../runs-xml';
import { type DocxInline, type DocxPicture, newInline } from './kit-types';
import { positive } from './kit-values';

const KINDS = ['png', 'jpeg'];

/** The picture, stored once per export, drawn down to the width of where it is placed; its alt text when it is no PNG or JPEG. */
export function kitPicture(picture: DocxPicture, ctx: DocxContext, owner: object): DocxInline {
  const size = { width: positive(picture.width, 'width'), height: positive(picture.height, 'height') };
  if (!(picture.data instanceof Uint8Array)) throw new TypeError('DocxKit: a picture holds its bytes in a Uint8Array.');
  const alt = typeof picture.alt === 'string' ? picture.alt : '';
  const format = imageFormat(picture.data);
  if (format === null || !KINDS.includes(format.extension)) {
    return newInline(owner, (scope) => runsXml([{ kind: 'text', text: alt, marks: [] }], ctx, {}, {}, scope.direction === 'rtl'));
  }
  const place = ctx.embed({ ...format, data: picture.data });
  return newInline(owner, (scope) => pictureXml(place, size, alt, ctx.drawingId(), scope.width));
}
