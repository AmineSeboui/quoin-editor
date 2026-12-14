import ts from 'typescript';
import { physicalCss } from './physical-inline.mjs';

const SIDE =
  /^(?:left|right|(?:margin|padding|scrollMargin|scrollPadding)(?:Left|Right)|border(?:Left|Right)(?:Width|Style|Color)?|border(?:Top|Bottom)(?:Left|Right)Radius)$/;
const ALIGNED = /^(?:textAlign|float|cssFloat|clear)$/;
const LEFT_OR_RIGHT = /^(?:left|right)$/;
const EITHER = new Set([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken]);

const camel = (name) => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
const physical = (name, value) =>
  SIDE.test(camel(name)) || (ALIGNED.test(camel(name)) && value !== undefined && LEFT_OR_RIGHT.test(value.trim()));

const textOf = (node) => (node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : undefined);
const cssTextOf = (node) =>
  node && ts.isTemplateExpression(node) ? node.head.text + node.templateSpans.map((span) => `0${span.literal.text}`).join('') : textOf(node);
const nameOf = (node) => (ts.isIdentifier(node) ? node.text : textOf(node));
const typeName = (name) => (ts.isIdentifier(name) ? name.text : name.right.text);
const isStyleType = (type) => type !== undefined && ts.isTypeReferenceNode(type) && typeName(type.typeName) === 'CSSProperties';
const isStyle = (node) => ts.isPropertyAccessExpression(node) && node.name.text === 'style';
const isAnchor = (node) =>
  ts.isJsxAttribute(node) ||
  ts.isPropertyAssignment(node) ||
  ts.isClassElement(node) ||
  ts.isBlock(node.parent) ||
  ts.isSourceFile(node.parent) ||
  ts.isModuleBlock(node.parent) ||
  ts.isCaseOrDefaultClause(node.parent);
const anchorOf = (node) => (node.parent === undefined || isAnchor(node) ? node : anchorOf(node.parent));
const method = (call, name) => ts.isPropertyAccessExpression(call.expression) && call.expression.name.text === name;

/** The object literals an expression can evaluate to, looking through parentheses, casts and conditionals. */
function literals(node) {
  if (node === undefined) return [];
  if (ts.isObjectLiteralExpression(node)) return [node];
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node)) {
    return literals(node.expression);
  }
  if (ts.isTypeAssertionExpression(node) || ts.isJsxExpression(node)) return literals(node.expression);
  if (ts.isConditionalExpression(node)) return [...literals(node.whenTrue), ...literals(node.whenFalse)];
  if (ts.isBinaryExpression(node) && EITHER.has(node.operatorToken.kind)) return [...literals(node.left), ...literals(node.right)];
  return [];
}

function returned(fn) {
  if (!fn.body) return [];
  if (!ts.isBlock(fn.body)) return literals(fn.body);
  const found = [];
  const visit = (node) => {
    if (ts.isFunctionLike(node)) return;
    if (ts.isReturnStatement(node)) found.push(...literals(node.expression));
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(fn.body, visit);
  return found;
}

const keysOf = (object) =>
  object.properties.flatMap((property) => {
    if (ts.isShorthandPropertyAssignment(property)) return physical(property.name.text) ? [property.name.text] : [];
    if (!ts.isPropertyAssignment(property)) return [];
    const name = nameOf(property.name);
    return name !== undefined && physical(name, textOf(property.initializer)) ? [name] : [];
  });

const declared = (css) =>
  (css ?? '')
    .split(';')
    .filter((declaration) => physicalCss(declaration))
    .map((declaration) => declaration.split(':')[0].trim());

/** The objects a node hands to a style, and the physical properties it sets on an element's style directly. */
function styleOf(node) {
  if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === 'style') return { objects: literals(node.initializer) };
  if (ts.isPropertyAssignment(node) && nameOf(node.name) === 'style') return { objects: literals(node.initializer) };
  if (ts.isVariableDeclaration(node) && isStyleType(node.type)) return { objects: literals(node.initializer) };
  if (ts.isFunctionLike(node) && isStyleType(node.type)) return { objects: returned(node) };
  if ((ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) && isStyleType(node.type)) return { objects: literals(node.expression) };
  if (ts.isCallExpression(node)) {
    const [first, second] = node.arguments;
    if (method(node, 'assign') && first && isStyle(first)) return { objects: node.arguments.slice(1).flatMap(literals) };
    if (method(node, 'setProperty') && isStyle(node.expression.expression) && textOf(first) !== undefined) {
      return { keys: physical(textOf(first), textOf(second)) ? [textOf(first)] : [] };
    }
    if (method(node, 'setAttribute') && textOf(first) === 'style') return { keys: declared(cssTextOf(second)) };
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    const target = node.left;
    if (!(ts.isPropertyAccessExpression(target) || ts.isElementAccessExpression(target)) || !isStyle(target.expression)) return {};
    const name = ts.isPropertyAccessExpression(target) ? target.name.text : textOf(target.argumentExpression);
    if (name === 'cssText') return { keys: declared(cssTextOf(node.right)) };
    return { keys: name !== undefined && physical(name, textOf(node.right)) ? [name] : [] };
  }
  return {};
}

/**
 * The physical inline properties a source file sets through a style, keyed by the line a `physical:` reason has to sit
 * above: where the statement that sets the style starts, or the JSX attribute or the property that holds it.
 */
export function physicalStyles(text, path) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lineOf = (node) => source.getLineAndCharacterOfPosition(anchorOf(node).getStart(source)).line;
  const seen = new Set();
  const found = new Map();
  const add = (node, keys) => {
    if (keys.length > 0) found.set(lineOf(node), [...(found.get(lineOf(node)) ?? []), ...keys]);
  };
  const visit = (node) => {
    const { objects = [], keys } = styleOf(node);
    for (const object of objects.filter((object) => !seen.has(object))) {
      seen.add(object);
      add(object, keysOf(object));
    }
    if (keys) add(node, keys);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}
