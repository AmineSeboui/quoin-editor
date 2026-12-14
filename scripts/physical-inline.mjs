const PROPERTY =
  /^\s*(?:(?:margin|padding|border|scroll-margin|scroll-padding)-(?:left|right)\b|(?:left|right)\s*:|border-(?:top|bottom)-(?:left|right)-radius\b|(?:text-align|float|clear)\s*:\s*(?:left|right)\b)/;

// A side or a spacing class takes a value, which keeps words such as right-click and the w:left of Word's XML out.
const VALUE = String.raw`(?:\d+(?:\.\d+)?(?:\/\d+)?|px|auto|full|\[[^\]\s]+\]|\([^)\s]+\))`;
const UTILITY = [
  String.raw`-?(?:left|right|[mp][lr]|scroll-[mp][lr])-${VALUE}`,
  String.raw`(?:border-[lr]|rounded-(?:[lr]|[tb][lr]))(?:-[\w./\[\]()-]+)?`,
  String.raw`(?:text|float|clear)-(?:left|right)`,
].join('|');
const CLASS = new RegExp(
  String.raw`(?<![^\s'"\x60{(,])((?:[^\s'"\x60{}:]+:)*)!?(?:${UTILITY})!?(?![^\s'"\x60},;)])`,
  'g',
);
const TURNED = /(?:^|:)(?:rtl|ltr):/;
const COMMENT_LINE = /^\s*(?:\*|\/\*|\{\/\*)/;

const REASON = /physical:\s*\S/;

const code = (line) => (COMMENT_LINE.test(line) ? '' : line.replace(/\/\*.*?\*\//g, '').replace(/(^|\s)\/\/.*$/, '$1'));

/** The physical inline Tailwind classes on a line of source, leaving out those under an rtl: or ltr: variant. */
export const physicalClasses = (line) =>
  [...code(line).matchAll(CLASS)].filter(([, variants]) => !TURNED.test(variants)).map(([token]) => token);

/** Whether a line of a stylesheet sets a physical inline property, or applies a physical class. */
export const physicalCss = (line) => PROPERTY.test(line) || (/@apply\b/.test(line) && physicalClasses(line).length > 0);

/**
 * The indexes of the physical lines with no `physical: <why>` on them or on the line above, and of the lines a reason
 * above excuses although they are not physical.
 */
export function unexcused(lines, isPhysical) {
  const offenders = [];
  const spent = [];
  lines.forEach((line, index) => {
    const own = REASON.test(line);
    const excused = own || REASON.test(lines[index - 1] ?? '');
    if (isPhysical(line, index)) {
      if (!excused) offenders.push(index);
    } else if (excused && !own) spent.push(index);
  });
  return { offenders, spent };
}
